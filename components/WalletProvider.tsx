"use client";

/**
 * The browser wallet: a keypair kept in localStorage, so nobody needs an
 * extension to try a devnet app. DEVNET ONLY. Phantom can be used instead.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import bs58 from "bs58";
import type { Transaction } from "@solana/web3.js";
import { api } from "@/lib/fetcher";
import { sendBatch } from "@/lib/confirm.cjs";

const KEY = "tailcover-burner";
const RPC = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";

type Phantom = { isPhantom?: boolean; connect: (o?: { onlyIfTrusted: boolean }) => Promise<{ publicKey: { toBase58(): string } }>; signTransaction: (tx: Transaction) => Promise<Transaction>; disconnect: () => Promise<void> };
const phantom = () => (window as unknown as { phantom?: { solana?: Phantom } }).phantom?.solana;

type Batch = { txs: { k: number; tx: string }[]; blockhash: string; lastValidBlockHeight: number };
export type TxState = "waiting" | "sending" | "done" | "failed";
type Wallet = {
  address: string | null; kind: "browser" | "phantom"; sol: number | null; usdc: number | null;
  refresh: () => Promise<void>;
  /** Ask the app for devnet SOL and test USDC. */
  fund: () => Promise<void>;
  /** Sign a transaction the server built, without sending it. */
  sign: (base64: string) => Promise<string>;
  /** Sign and send a batch. Resolves with the signature of each step that landed. */
  sendAll: (b: Batch, onState: (k: number, s: TxState, sig?: string) => void) => Promise<Record<number, string>>;
  exportKey: () => string | null; usePhantom: () => Promise<void>; useBrowser: () => void;
};

const Ctx = createContext<Wallet | null>(null);
export function useWallet() {
  const w = useContext(Ctx);
  if (!w) throw new Error("useWallet needs WalletProvider");
  return w;
}

const web3 = () => import("@solana/web3.js");
const toBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const toB64 = (b: Uint8Array) => btoa(Array.from(b, (x) => String.fromCharCode(x)).join(""));

export function WalletProvider({ children }: { children: ReactNode }) {
  const secret = useRef<Uint8Array | null>(null);
  const [burner, setBurner] = useState<string | null>(null);
  const [phantomAddress, setPhantom] = useState<string | null>(null);
  const [balance, setBalance] = useState<{ of: string; sol: number; usdc: number } | null>(null);
  const address = phantomAddress ?? burner;

  useEffect(() => {
    (async () => {
      try {
        const saved = localStorage.getItem(KEY);
        if (saved) secret.current = bs58.decode(saved);
      } catch {
        /* unreadable entry: replaced below */
      }
      if (secret.current?.length !== 64) {
        const { Keypair } = await web3();
        secret.current = Keypair.generate().secretKey;
        try {
          localStorage.setItem(KEY, bs58.encode(secret.current));
        } catch {
          /* storage blocked: the wallet lasts as long as this tab */
        }
      }
      setBurner(bs58.encode(secret.current.slice(32)));
    })();
  }, []);

  const refresh = useCallback(async () => {
    if (!address) return;
    const b = await api<{ sol: number; usdc: number }>(`/api/balance?wallet=${address}`).catch(() => null);
    if (b) setBalance({ of: address, ...b });
  }, [address]);

  const value = useMemo<Wallet>(() => {
    const signTx = async (b64: string) => {
      const { Transaction, Keypair } = await web3();
      const tx = Transaction.from(toBytes(b64) as Buffer);
      if (phantomAddress) return phantom()!.signTransaction(tx);
      if (!secret.current) throw new Error("No wallet yet.");
      tx.partialSign(Keypair.fromSecretKey(secret.current));
      return tx;
    };
    const mine = balance?.of === address ? balance : null;
    return {
      address, kind: phantomAddress ? "phantom" : "browser", sol: mine?.sol ?? null, usdc: mine?.usdc ?? null, refresh,
      fund: async () => {
        await api("/api/fund", { wallet: address });
        await refresh();
      },
      sign: async (b64) => toB64((await signTx(b64)).serialize({ requireAllSignatures: false })),
      sendAll: async ({ txs, lastValidBlockHeight }, onState) => {
        const { Connection, Transaction } = await web3();
        const c = new Connection(RPC, { commitment: "confirmed", disableRetryOnRateLimit: true });
        const items: { k: number; raw: Uint8Array; signature: string }[] = [];
        for (const t of txs) {
          const raw = (await signTx(t.tx)).serialize();
          items.push({ k: t.k, raw, signature: bs58.encode(Transaction.from(raw).signature!) });
          onState(t.k, "sending");
        }
        const landed: Record<number, string> = {};
        await sendBatch(c, items, lastValidBlockHeight, (i: number, error: Error | null) => {
          const { k, signature } = items[i];
          if (error) console.error(`step ${k}`, error);
          else landed[k] = signature;
          onState(k, error ? "failed" : "done", error ? undefined : signature);
        });
        await refresh();
        return landed;
      },
      exportKey: () => (secret.current ? bs58.encode(secret.current) : null),
      usePhantom: async () => {
        const p = phantom();
        if (!p) throw new Error("Phantom isn't installed in this browser.");
        setPhantom((await p.connect()).publicKey.toBase58());
      },
      useBrowser: () => setPhantom(null),
    };
  }, [address, phantomAddress, balance, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
