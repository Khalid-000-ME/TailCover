/**
 * Send a signed transaction and wait for it, by polling. web3.js's own
 * confirmTransaction can throw outside its promise when an RPC limits
 * requests, which would take the keeper down with it.
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Rate limits and dropped connections pass. Anything else is a real answer. */
const passing = (e) => /429|too many requests|fetch failed|failed to fetch|network|timeout|50[234]/i.test(String(e?.message ?? e));

/** @returns the signature once confirmed. Throws if it failed or its blockhash expired. */
async function sendAndWait(connection, raw, signature, lastValidBlockHeight, { every = 1500 } = {}) {
  const push = (skipPreflight) => connection.sendRawTransaction(raw, { maxRetries: 3, skipPreflight });
  for (let i = 0; ; i++) {
    try {
      await push(false);
      break;
    } catch (e) {
      if (!passing(e) || i >= 6) throw e;
      await sleep(every * (i + 1));
    }
  }
  const landed = async () => {
    const st = (await connection.getSignatureStatuses([signature])).value[0];
    if (st?.err) throw Object.assign(new Error(`transaction ${signature} failed: ${JSON.stringify(st.err)}`), { onChain: true });
    return st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized";
  };
  for (let i = 1; ; i++) {
    await sleep(every);
    try {
      if (await landed()) return signature;
      if (i % 4 === 0) {
        if ((await connection.getBlockHeight("confirmed")) > lastValidBlockHeight) {
          /* One last look: it may have landed in the final blocks. */
          await sleep(every);
          if (await landed()) return signature;
          throw Object.assign(new Error(`transaction ${signature} expired`), { onChain: true });
        }
        await push(true).catch(() => {});
      }
    } catch (e) {
      if (e.onChain) throw e;
      if (i > 120) throw new Error(`could not confirm ${signature}: ${e.message}`);
    }
  }
}

module.exports = { sendAndWait };
