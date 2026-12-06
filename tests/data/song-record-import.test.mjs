import test from "node:test";
import assert from "node:assert/strict";
import { importPublicMusicResults } from "../../src/data/song-record-import.mjs";

test("imports clear, full-combo and all-perfect chart records", () => {
  const result = importPublicMusicResults([
    { musicId: 1, musicDifficultyType: "easy", playResult: "clear", highScore: 1000 },
    { musicId: 2, musicDifficultyType: "master", fullComboFlg: true, highScore: 2000 },
    { musicId: 3, musicDifficultyType: "append", fullPerfectFlg: true, highScore: 3000 },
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
    { musicId: 1, musicDifficultyType: "expert", playResult: "clear", highScore: 500 },
  ], { "1:expert": { status: "ap", score: 900, note: "local" } }, 2000);
  assert.equal(result.records["1:expert"].status, "ap");
  assert.equal(result.records["1:expert"].score, 900);
  assert.equal(result.records["1:expert"].note, "local");
});

test("supports numeric difficulty enums and nested payload wrappers", () => {
  const result = importPublicMusicResults({
    data: {
      userMusicResults: [
        { musicId: 44, musicDifficultyType: 5, fullComboFlg: true },
      ],
    },
  });
  assert.equal(result.records["44:master"].status, "fc");
});

test("imports legacy userMusics and difficulty status records", () => {
  const result = importPublicMusicResults({
    userMusics: [
      {
        musicId: 51,
        userMusicDifficultyStatuses: [
          { musicDifficultyType: "expert", playResult: "full_combo" },
          { musicDifficultyType: "master", fullPerfectFlg: true },
        ],
      },
    ],
  });
  assert.equal(result.records["51:expert"].status, "fc");
  assert.equal(result.records["51:master"].status, "ap");
});

test("does not invent clear results for unknown or incomplete statuses", () => {
  const result = importPublicMusicResults([
    { musicId: 5, musicDifficultyType: "master", playResult: "not_clear" },
    { musicId: 6, musicDifficultyType: "expert" },
  ]);
  assert.equal(result.imported, 0);
  assert.equal(result.skipped, 2);
  assert.deepEqual(result.records, {});
});

test("keeps imported records isolated by server", () => {
  const result = importPublicMusicResults([
    { musicId: 17, musicDifficultyType: "master", fullPerfectFlg: true },
  ], {}, 3000, "jp");
  assert.equal(result.records["jp:17:master"].status, "ap");
  const tw = importPublicMusicResults([
    { musicId: 17, musicDifficultyType: "master", fullComboFlg: true },
  ], result.records, 4000, "tw");
  assert.equal(tw.records["jp:17:master"].status, "ap");
  assert.equal(tw.records["tw:17:master"].status, "fc");
});

test("imports the Cloudflare Worker music-results response shape", () => {
  const result = importPublicMusicResults({
    data: [
      { musicId: 71, musicDifficultyType: "master", fullComboFlg: true, highScore: 7100 },
      { musicId: 72, musicDifficultyType: "append", fullPerfectFlg: true, highScore: 7200 },
    ],
  }, {}, 5678, "tw");
  assert.equal(result.imported, 2);
  assert.equal(result.records["tw:71:master"].status, "fc");
  assert.equal(result.records["tw:72:append"].status, "ap");
  assert.equal(result.records["tw:72:append"].score, 7200);
});
