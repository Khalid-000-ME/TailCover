/**
 * State on disk: JSON files under DATA_DIR, shared by the keeper and the
 * server. Writes are atomic, and changes to one file take turns through a lock.
 */
const fs = require("node:fs");
const path = require("node:path");
const { CONFIG } = require("../config/runtime.cjs");

const file = (...p) => path.join(CONFIG.dataDir, ...p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readJson(f, fallback) {
  try {
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch (e) {
    /* A damaged file must stop us: treating it as empty would erase it. */
    if (e.code === "ENOENT") return fallback;
    throw new Error(`${f}: ${e.message}`);
  }
}

function writeJson(f, value) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n");
  fs.renameSync(tmp, f);
}

const held = new Set();
process.on("exit", () => held.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

/** Run `fn` while no other process or request holds `name`. */
async function withLock(name, fn, { waitMs = 15_000, staleMs = 180_000 } = {}) {
  const dir = file(".locks", name.replace(/[^\w.-]/g, "_"));
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const until = Date.now() + waitMs;
  for (;;) {
    try {
      fs.mkdirSync(dir);
      break;
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      const age = Date.now() - (fs.statSync(dir, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
      if (age > staleMs) fs.rmSync(dir, { recursive: true, force: true });
      else if (Date.now() > until) throw new Error(`${name} is busy, try again shortly`);
      else await sleep(60);
    }
  }
  held.add(dir);
  const beat = setInterval(() => fs.existsSync(dir) && fs.utimesSync(dir, new Date(), new Date()), 20_000);
  beat.unref?.();
  try {
    return await fn();
  } finally {
    clearInterval(beat);
    held.delete(dir);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/* ---- epochs ---- */
const EPOCHS = () => file("epochs.json");
const loadEpochs = () => readJson(EPOCHS(), []);
const getEpoch = (id) => loadEpochs().find((e) => e.epochId === id);

/** Change one epoch. `fn` gets the stored copy and may edit it in place. */
const updateEpoch = (id, fn) =>
  withLock("epochs", () => {
    const all = loadEpochs();
    const e = all.find((x) => x.epochId === id);
    if (!e) throw new Error(`no epoch ${id}`);
    fn(e);
    writeJson(EPOCHS(), all);
    return e;
  });
const addEpoch = (epoch) => withLock("epochs", () => writeJson(EPOCHS(), [...loadEpochs(), epoch]));

/** The epoch a buyer joins: the newest one still open for this token. */
const currentEpoch = (mint, now = Date.now()) =>
  loadEpochs()
    .filter((e) => e.mint === mint && !e.demo && e.status === "open" && Date.parse(e.expiresAt) > now)
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt))[0];

/* ---- covered tokens and requests ---- */
const loadCovered = () => readJson(file("covered-tokens.json"), []);
const loadRequests = () => readJson(file("runtime", "requests.json"), {});
const requestToken = (mint) =>
  withLock("requests", () => writeJson(file("runtime", "requests.json"), { ...loadRequests(), [mint]: Date.now() }));

module.exports = {
  file, readJson, writeJson, withLock, loadEpochs, getEpoch, updateEpoch, addEpoch, currentEpoch,
  loadCovered, loadRequests, requestToken,
};
