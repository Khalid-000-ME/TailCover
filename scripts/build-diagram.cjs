#!/usr/bin/env node
/** Write docs/architecture.svg and public/architecture.svg, with the real brand marks inlined. */
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, "public/brands", f));
const gecko = `data:image/png;base64,${read("coingecko.png").toString("base64")}`;
const solana = `data:image/svg+xml;base64,${read("solana.svg").toString("base64")}`;

const box = (x, y, w, t, s, o = {}) =>
  `<g transform="translate(${x},${y})"><rect width="${w}" height="64" fill="#fff" stroke="${o.hot ? "#d9481f" : "#2a2a2a"}" stroke-width="1.5"/>${o.img ? `<image href="${o.img}" x="14" y="18" width="28" height="28"/>` : ""}<text x="${o.img ? 54 : 16}" y="28" font-size="13.500" fill="#111">${t}</text><text x="${o.img ? 54 : 16}" y="47" font-size="11" fill="#666">${s}</text></g>`;
const group = (x, y, w, h, t) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#9a9a9a" stroke-dasharray="4 4"/><text x="${x + 12}" y="${y + 22}" font-size="11" fill="#666">${t}</text>`;
const line = (d, label, lx, ly, hot) => `<path d="${d}" fill="none" stroke="${hot ? "#d9481f" : "#2a2a2a"}" stroke-width="1.5" marker-end="url(#${hot ? "h" : "a"})"/>${label ? `<text x="${lx}" y="${ly}" font-size="10.500" fill="${hot ? "#d9481f" : "#555"}">${label}</text>` : ""}`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 560" font-family="'JetBrains Mono','Geist Mono',ui-monospace,SFMono-Regular,Menlo,monospace">
<defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0L8,4L0,8Z" fill="#2a2a2a"/></marker><marker id="h" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0L8,4L0,8Z" fill="#d9481f"/></marker></defs>
<rect width="1120" height="560" fill="#faf9f7"/>
${group(30, 40, 220, 220, "BROWSER")}
${box(50, 80, 180, "Web app", "quote, buy, collect")}
${box(50, 172, 180, "Wallet", "burner or Phantom", { hot: 1 })}
${group(340, 40, 300, 220, "NEXT.JS SERVER")}
${box(360, 80, 260, "Quote", "model, live pools, 15% guard")}
${box(360, 172, 260, "Desk", "checks offer, co-signs", { hot: 1 })}
${group(340, 320, 300, 200, "KEEPER")}
${box(360, 356, 260, "Readings", "hourly, hashed, validated")}
${box(360, 436, 260, "Epochs", "open, rebalance, settle")}
${group(760, 40, 330, 310, "SOLANA DEVNET")}
${box(780, 80, 290, "pm-AMM", "5 markets per token epoch", { img: solana })}
${box(780, 172, 290, "SPL tokens", "YES, NO, test USDC", { img: solana, hot: 1 })}
${box(780, 264, 290, "Memo", "reading and settlement hashes", { img: solana })}
${box(780, 420, 290, "CoinGecko onchain API", "pools, tokens, candles, trades", { img: gecko })}
${line("M230,112H352", "mint, amount", 246, 104)}
${line("M230,192H352", "signed offer", 246, 184, 1)}
${line("M620,112H772", "pool state", 650, 104)}
${line("M620,204H772", "YES for USDC", 648, 196, 1)}
${line("M620,372H700V296H772", "hash", 706, 336)}
${line("M780,440H660V400H628", "all pools", 672, 432)}
${line("M780,466H725V128H772", "", 0, 0)}
${line("M490,420V428", "", 0, 0)}
</svg>`;
/* Epochs reaches pm-AMM; CoinGecko reaches the quote through the server. */
const fixed = svg.replace(line("M780,466H725V128H772", "", 0, 0), line("M620,468H730V140H772", "create, resolve", 636, 488)).replace(line("M490,420V428", "", 0, 0), line("M925,484V540H310V128H352", "pools, candles, trades", 700, 534));
for (const out of ["docs/architecture.svg", "public/architecture.svg"]) fs.writeFileSync(path.join(root, out), fixed);
