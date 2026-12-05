import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("team and card collection links can be shared and imported without a backend", async () => {
  const gameTools = await read("../../game-tools.js");
  assert.match(gameTools, /data-share-team/);
  assert.match(gameTools, /data-share-favorites/);
  assert.match(gameTools, /function encodeShared/);
  assert.match(gameTools, /function readSharedImport/);
  assert.match(gameTools, /applySharedImport\(\)/);
  assert.match(gameTools, /url\.hash="game-tools"/);
});

test("song playlists can be shared and imported with region validation", async () => {
  const songs = await read("../../songs.js");
  assert.match(songs, /data-playlist-action="share"/);
  assert.match(songs, /function encodePlaylist/);
  assert.match(songs, /function applySharedPlaylist/);
  assert.match(songs, /DATA_REPOS\[payload\.region\]/);
  assert.match(songs, /window\.confirm\("要將分享歌單/);
  assert.match(songs, /url\.hash = "songs"/);
});

test("player pages and progress snapshots retain static share links", async () => {
  const workspace = await read("../../player-workspace.js");
  const records = await read("../../records.js");\n  const html = await read("../../index.html");
  assert.match(workspace, /function shareUrl\(player\)/);
  assert.match(workspace, /function encodeComparison/);
  assert.match(workspace, /data-share-comparison/);
  assert.match(workspace, /renderSharedComparison/);\n  assert.match(html, /sharedRoute[\\s\\S]*?if \(!sharedRoute && saved/);
  assert.match(records, /progress/);
  assert.match(records, /分享挑戰進度|progressShare/);
});
