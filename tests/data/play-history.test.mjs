import assert from "node:assert/strict";
import { test } from "node:test";
import { createPlayHistoryStore, STORAGE_KEY } from "../../src/data/play-history.mjs";

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); }
  };
}

const sample = {
  region: "tw",
  songId: 12,
  songTitle: "Test Song",
  difficulty: "expert",
  level: 28,
  result: "fc",
  playedAt: "2026-12-06T02:00:00.000Z"
};

test("play history creates and persists a valid single-play record", () => {
  const storage = createStorage();
  const store = createPlayHistoryStore(storage, () => "record-1");
  const result = store.add(sample);
  assert.equal(result.ok, true);
  assert.equal(result.record.id, "record-1");
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).length, 1);
  assert.equal(store.read()[0].songTitle, "Test Song");
  const withoutLevel = store.add({ ...sample, songId: 13, level: null });
  assert.equal(withoutLevel.record.level, null);
});

test("play history updates and deletes individual records", () => {
  const storage = createStorage();
  const store = createPlayHistoryStore(storage, () => "record-1");
  store.add(sample);
  const updated = store.update("record-1", { result: "ap", difficulty: "master", level: 31 });
  assert.equal(updated.ok, true);
  assert.equal(store.read()[0].result, "ap");
  assert.equal(store.read()[0].difficulty, "master");
  store.update("record-1", { level: null });
  assert.equal(store.read()[0].level, null);
  assert.equal(store.remove("record-1").ok, true);
  assert.deepEqual(store.read(), []);
});

test("play history filters by region, song title, and result and summarizes counts", () => {
  const storage = createStorage();
  const store = createPlayHistoryStore(storage, (() => { let id = 0; return () => "record-" + ++id; })());
  store.add(sample);
  store.add({ ...sample, region: "jp", result: "ap", playedAt: "2026-12-06T03:00:00.000Z" });
  assert.equal(store.list({ region: "tw", query: "test", result: "fc" }).length, 1);
  assert.equal(store.list({ region: "jp" })[0].result, "ap");
  assert.deepEqual(store.summarize({ region: "tw" }), { total: 1, clear: 0, fc: 1, ap: 0 });
});

test("play history rejects invalid records and ignores malformed stored rows", () => {
  const storage = createStorage({ [STORAGE_KEY]: JSON.stringify([{ ...sample, id: "bad", result: "miss" }]) });
  const store = createPlayHistoryStore(storage, () => "record-1");
  assert.equal(store.read().length, 0);
  assert.equal(store.add({ ...sample, result: "miss" }).error, "INVALID_RECORD");
});
