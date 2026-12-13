import test from "node:test";
import assert from "node:assert/strict";
import {
  buildScanTargets,
  classifyFailure,
  isValidPublishedAt,
  isValidSus,
  uniqueJpBundleMap,
} from "./scan-five-server-charts.mjs";

test("SUS validation accepts short structurally valid scores without arbitrary length limits", () => {
  assert.equal(isValidSus("#BPM01:120\n#00012:01"), true);
  assert.equal(isValidSus("#00012:01"), false);
  assert.equal(isValidSus("#BPM01:120"), false);
  assert.equal(isValidSus("not a SUS score"), false);
  assert.equal(isValidSus(null), false);
});

test("published song timestamps match the website's visibility rules", () => {
  assert.equal(isValidPublishedAt(1000, 2000), true);
  assert.equal(isValidPublishedAt("1000", 2000), true);
  assert.equal(isValidPublishedAt(2001, 2000), false);
  assert.equal(isValidPublishedAt(0, 2000), false);
  assert.equal(isValidPublishedAt(null, 2000), false);
  assert.equal(isValidPublishedAt("not-a-timestamp", 2000), false);
});

test("Japanese bundle mapping is used only when the ID is unambiguous", () => {
  const map = uniqueJpBundleMap([
    { id: 10, assetbundleName: "unique" },
    { id: 11, assetbundleName: "unique", isFullLength: true },
    { id: 20, assetbundleName: "duplicate" },
    { id: 21, assetbundleName: "duplicate" },
    { id: 30, assetbundleName: "same-id" },
    { id: 30, assetbundleName: "same-id" },
    { id: 0, assetbundleName: "invalid" },
  ]);
  assert.equal(map.get("unique"), 10);
  assert.equal(map.has("duplicate"), false);
  assert.equal(map.get("same-id"), 30);
  assert.equal(map.has("invalid"), false);
});

test("scan targets exactly match visible published non-full-length, non-removed songs", () => {
  const now = 2000;
  const songs = [
    { id: 1, title: "Visible", assetbundleName: "shared", publishedAt: 1000 },
    { id: 2, title: "Future", assetbundleName: "future", publishedAt: 2001 },
    { id: 3, title: "Full length", assetbundleName: "full", publishedAt: 1000, isFullLength: true },
    { id: 4, title: "No timestamp", assetbundleName: "no-date" },
    { id: 5, title: "", assetbundleName: "no-title", publishedAt: 1000 },
    { id: 6, title: "Removed song 241", assetbundleName: "jacket_s_241", publishedAt: 1000 },
    { id: 7, title: "Removed song 290", assetbundleName: "jacket_s_290", publishedAt: 1000 },
  ];
  const difficulties = [
    { musicId: 1, musicDifficulty: "easy" },
    { musicId: 1, musicDifficulty: "easy" },
    { musicId: 2, musicDifficulty: "master" },
    { musicId: 3, musicDifficulty: "master" },
    { musicId: 4, musicDifficulty: "expert" },
    { musicId: 5, musicDifficulty: "hard" },
    { musicId: 6, musicDifficulty: "master" },
    { musicId: 7, musicDifficulty: "expert" },
    { musicId: 999, musicDifficulty: "easy" },
    { musicId: 1, musicDifficulty: "custom" },
  ];
  const targets = buildScanTargets("tw", songs, difficulties, new Map([["shared", 77]]), now);
  assert.deepEqual(targets, [{
    region: "tw",
    musicId: 1,
    difficulty: "easy",
    title: "Visible",
    jpMusicId: 77,
  }]);
});

test("failure classification preserves upstream HTTP causes", () => {
  assert.equal(classifyFailure({ status: 404, error: "CHART_NOT_FOUND" }), "來源沒有譜面（404）");
  assert.equal(classifyFailure({ status: 502, error: "CHART_SOURCE_UNAVAILABLE: storage.sekai.best: HTTP 403" }), "來源拒絕存取（403）");
  assert.equal(classifyFailure({ status: 502, error: "CHART_SOURCE_UNAVAILABLE: storage.pjsk.moe: timeout" }), "逾時／網路錯誤");
  assert.equal(classifyFailure({ status: 502, error: "CHART_SOURCE_UNAVAILABLE: invalid SUS payload" }), "無效 SUS");
  assert.equal(classifyFailure({ status: 502, error: "upstream unavailable" }), "Worker／上游錯誤（5xx）");
});
