/**
 * Send signed transactions and wait for them, by polling. web3.js's own
 * confirmTransaction can throw outside its promise when an RPC limits
 * requests, which would take the keeper down with it. One status call covers
 * the whole batch, so five swaps cost no more requests than one.
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Rate limits and dropped connections pass. Anything else is a real answer. */
const passing = (e) => /429|too many requests|fetch failed|failed to fetch|load failed|network|timeout|50[234]/i.test(String(e?.message ?? e));

/**
 * @param items [{ raw, signature }]
 * @param onEach (index, error | null) once per transaction, as it settles
 */
async function sendBatch(connection, items, lastValidBlockHeight, onEach, { every = 2000, maxTries = 120 } = {}) {
  const open = new Map(items.map((x, i) => [i, { ...x, sent: false }]));
  const finish = (i, error) => {
    open.delete(i);
    onEach(i, error);
  };
  const push = async (i, x) => {
    try {
      await connection.sendRawTransaction(x.raw, { maxRetries: 3, skipPreflight: x.sent });
      x.sent = true;
    } catch (e) {
      /* A refused resend says nothing about the first send. */
      if (!x.sent && !passing(e)) finish(i, e);
    }
  };
  const check = async () => {
    const ids = [...open.keys()];
    const { value } = await connection.getSignatureStatuses(ids.map((i) => open.get(i).signature));
    value.forEach((st, n) => {
      const i = ids[n];
      if (st?.err) finish(i, new Error(`transaction ${open.get(i).signature} failed: ${JSON.stringify(st.err)}`));
      else if (st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized") finish(i, null);
    });
  };

  for (const [i, x] of open) await push(i, x);
  for (let n = 1; open.size && n <= maxTries; n++) {
    await sleep(every);
    try {
      if (open.size) await check();
      if (!open.size || n % 3) continue;
      if ((await connection.getBlockHeight("confirmed")) > lastValidBlockHeight) {
        /* One last look: some may have landed in the final blocks. */
        await sleep(every);
        await check();
        for (const [i, x] of open) finish(i, new Error(`transaction ${x.signature} expired`));
        return;
      }
      for (const [i, x] of open) await push(i, x);
    } catch (e) {
      if (!passing(e)) console.error(`status check: ${e.message}`);
    }
  }
  for (const [i, x] of open) finish(i, new Error(`could not confirm ${x.signature}`));
}

/** One transaction. @returns its signature, or throws. */
async function sendAndWait(connection, raw, signature, lastValidBlockHeight, options) {
  let failed = null;
  await sendBatch(connection, [{ raw, signature }], lastValidBlockHeight, (_, e) => (failed = e), { every: 1500, ...options });
  if (failed) throw failed;
  return signature;
}

module.exports = { sendAndWait, sendBatch };
