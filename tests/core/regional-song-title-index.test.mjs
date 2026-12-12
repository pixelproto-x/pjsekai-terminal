import test from "node:test";
import assert from "node:assert/strict";
import { buildRegionalSongTitleIndex } from "../../src/songs/regional-title-index.mjs";

const catalogues = [
  { region: "jp", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }] },
  { region: "tw", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }] },
  { region: "en", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ROKI", pronunciation: "roki" }] },
  { region: "kr", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }] },
  { region: "cn", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }] },
];

test("keeps each server's own in-game title under the shared song identity", () => {
  const index = buildRegionalSongTitleIndex(catalogues);
  const entry = index.get("jacket_s_002");

  assert.deepEqual(Object.keys(entry.titlesByRegion).sort(), ["cn", "en", "jp", "kr", "tw"]);
  assert.equal(entry.titlesByRegion.jp.title, "ロキ");
  assert.equal(entry.titlesByRegion.tw.title, "ロキ");
  assert.equal(entry.titlesByRegion.en.title, "ROKI");
  assert.equal(entry.titlesByRegion.kr.title, "ロキ");
  assert.equal(entry.titlesByRegion.cn.title, "ロキ");
  assert.ok(entry.aliases.has("ROKI"));
  assert.ok(entry.aliases.has("ロキ"));
});

test("matches shared songs by asset bundle identity rather than regional numeric IDs", () => {
  const index = buildRegionalSongTitleIndex([
    { region: "jp", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ" }] },
    { region: "en", songs: [{ id: 9002, assetbundleName: "jacket_s_002", title: "ROKI" }] },
  ]);

  assert.equal(index.size, 1);
  assert.deepEqual(Object.keys(index.get("jacket_s_002").titlesByRegion).sort(), ["en", "jp"]);
});

test("ignores malformed catalogues and songs without a shared identity", () => {
  const index = buildRegionalSongTitleIndex([
    null,
    { region: "tw", songs: [{ id: 1, title: "missing bundle" }, null] },
  ]);
  assert.equal(index.size, 0);
});
