import test from "node:test";
import assert from "node:assert/strict";
import { importPublicMusicResults } from "../../src/data/song-record-import.mjs";

test("imports clear, full-combo and all-perfect chart records", () => {
  const result = importPublicMusicResults([
    { musicId: 1, musicDifficulty: "easy", playCount: 3, playResult: "clear", highScore: 1000 },
    { musicId: 2, musicDifficulty: "master", playCount: 8, fullComboFlg: true, highScore: 2000 },
    { musicId: 3, musicDifficulty: "append", playCount: 4, allPerfectFlg: 1, highScore: 3000 },
  ], {}, 1234);
  assert.equal(result.imported, 3);
  assert.equal(result.records["1:easy"].status, "clear");
  assert.equal(result.records["2:master"].status, "fc");
  assert.equal(result.records["3:append"].status, "ap");
  assert.equal(result.records["3:append"].score, 3000);
  assert.equal(result.records["3:append"].importedAt, 1234);
});

test("merges public results without downgrading a locally saved better record", () => {
  const result = importPublicMusicResults([
    { musicId: 1, musicDifficulty: "expert", playCount: 2, playResult: "clear", highScore: 500 },
  ], { "1:expert": { status: "ap", score: 900, note: "local" } }, 2000);
  assert.equal(result.records["1:expert"].status, "ap");
  assert.equal(result.records["1:expert"].score, 900);
  assert.equal(result.records["1:expert"].note, "local");
  assert.equal(result.records["1:expert"].playCount, 2);
});

test("supports nested profile payloads and numeric difficulty enums", () => {
  const result = importPublicMusicResults({
    data: {
      user: {
        userMusicResults: [
          { musicId: 44, musicDifficulty: 5, playCount: 1, fullComboFlg: true },
        ],
      },
    },
  });
  assert.equal(result.records["44:master"].status, "fc");
});

test("skips malformed and never-played rows without inventing records", () => {
  const result = importPublicMusicResults([
    { musicId: 0, musicDifficulty: "master", playCount: 1 },
    { musicId: 5, musicDifficulty: "unknown", playCount: 1 },
    { musicId: 6, musicDifficulty: "expert", playCount: 0 },
  ]);
  assert.equal(result.imported, 0);
  assert.equal(result.skipped, 3);
  assert.deepEqual(result.records, {});
  assert.equal(result.available, true);
});

test("returns unavailable when the public profile has no music result collection", () => {
  const result = importPublicMusicResults({ userGamedata: { userId: "123" } });
  assert.equal(result.available, false);
  assert.equal(result.imported, 0);
});

test("keeps imported records isolated by server", () => {
  const result = importPublicMusicResults([
    { musicId: 17, musicDifficulty: "master", playCount: 2, allPerfectFlg: true },
  ], {}, 3000, "jp");
  assert.equal(result.records["jp:17:master"].status, "ap");
  assert.equal(result.records["17:master"], undefined);
  const tw = importPublicMusicResults([
    { musicId: 17, musicDifficulty: "master", playCount: 1, fullComboFlg: true },
  ], result.records, 4000, "tw");
  assert.equal(tw.records["jp:17:master"].status, "ap");
  assert.equal(tw.records["tw:17:master"].status, "fc");
});
