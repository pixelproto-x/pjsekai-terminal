import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";

const gameTools = await readFile(new URL("../../game-tools.js", import.meta.url), "utf8");
const songs = await readFile(new URL("../../songs.js", import.meta.url), "utf8");
const accountSync = await readFile(new URL("../../account-sync.js", import.meta.url), "utf8");

test("game tools exposes a complete single-play history manager", () => {
  for (const selector of ["gtPlayHistoryForm", "gtPlaySong", "gtPlayDifficulty", "gtPlayResult", "gtPlayTime", "data-play-edit", "data-play-delete"]) {
    assert.ok(gameTools.includes(selector), selector + " is available in the game tools play history");
  }
  assert.ok(gameTools.includes("playHistory.add(entry)"));
  assert.ok(gameTools.includes("playHistory.update(s.recordEditingId,entry)"));
  assert.ok(gameTools.includes("playHistory.remove(deletePlay.dataset.playDelete)"));
  assert.ok(gameTools.includes("playHistory.list({region:s.region,query:s.recordQuery,result:s.recordResultFilter})"));
  assert.doesNotMatch(gameTools, /gt-record-difficulties|gt-record-difficulty/);
});

test("song cards and game tools share the same persistent play history store", () => {
  assert.match(songs, /createPlayHistoryStore/);
  assert.ok(songs.includes("playHistoryStore.add("));
  assert.match(gameTools, /createPlayHistoryStore/);
  assert.ok(accountSync.includes('"pjskSongPlayHistoryV1"'));
});
