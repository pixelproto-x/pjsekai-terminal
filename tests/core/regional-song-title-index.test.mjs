import test from "node:test";
import assert from "node:assert/strict";
import { buildRegionalSongTitleIndex } from "../../src/songs/regional-title-index.mjs";

const catalogues = [
  { region: "jp", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }, { id: 110, assetbundleName: "jacket_s_110", title: "千本桜" }] },
  { region: "tw", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }, { id: 110, assetbundleName: "jacket_s_110", title: "千本桜" }] },
  { region: "en", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ROKI", pronunciation: "roki" }] },
  { region: "kr", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }] },
  { region: "cn", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }] },
];

test("keeps each server's own master-data title under the shared song identity", () => {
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

test("resolves localized dictionary titles through JP IDs and shared bundle identity", () => {
  const index = buildRegionalSongTitleIndex(catalogues, [
    { region: "tw", titles: { "110": "千本櫻", "2": "ROKI" } },
    { region: "en", titles: { "110": "Thousands of Cherry Trees" } },
    { region: "kr", titles: { "110": "천본앵" } },
    { region: "cn", titles: { "110": "千本樱" } },
  ]);
  const song = index.get("jacket_s_110");
  assert.ok(song.aliases.has("千本櫻"));
  assert.ok(song.aliases.has("Thousands of Cherry Trees"));
  assert.ok(song.aliases.has("천본앵"));
  assert.ok(song.aliases.has("千本樱"));
  assert.equal(song.localizedTitlesByRegion.tw, "千本櫻");
  assert.equal(song.titlesByRegion.tw.title, "千本桜", "search aliases do not overwrite the selected server master title");
  assert.equal(index.get("jacket_s_002").localizedTitlesByRegion.tw, "ROKI");
});

test("matches shared songs by asset bundle identity rather than regional numeric IDs", () => {
  const index = buildRegionalSongTitleIndex([
    { region: "jp", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ" }] },
    { region: "en", songs: [{ id: 9002, assetbundleName: "jacket_s_002", title: "ROKI" }] },
  ]);
  assert.equal(index.size, 1);
  assert.deepEqual(Object.keys(index.get("jacket_s_002").titlesByRegion).sort(), ["en", "jp"]);
});

test("ignores malformed catalogues, dictionaries and songs without a shared identity", () => {
  const index = buildRegionalSongTitleIndex([
    null,
    { region: "tw", songs: [{ id: 1, title: "missing bundle" }, null] },
  ], [
    null,
    { region: "tw", titles: ["not", "an", "object"] },
    { region: "tw", titles: { "1": "unmapped title" } },
  ]);
  assert.equal(index.size, 0);
});


test("rejects null, empty, false and zero IDs and ignores full-length duplicate bundles", () => {
  const index = buildRegionalSongTitleIndex([
    { region: "jp", songs: [
      { id: null, assetbundleName: "jacket_s_000", title: "bad null" },
      { id: "", assetbundleName: "jacket_s_001", title: "bad empty" },
      { id: false, assetbundleName: "jacket_s_002", title: "bad false" },
      { id: true, assetbundleName: "jacket_s_004", title: "bad true" },
      { id: 0, assetbundleName: "jacket_s_003", title: "bad zero" },
      { id: 110, assetbundleName: "jacket_s_110", title: "千本桜" },
      { id: 111, assetbundleName: "jacket_s_111", title: "full length", isFullLength: true },
      { id: 112, assetbundleName: "jacket_s_112", title: "first valid title" },
      { id: 113, assetbundleName: "jacket_s_112", title: "" },
    ] },
  ], [
    { region: "tw", titles: { "0": "must not map", "1": "must not map", "": "must not map", "110": "千本櫻" } },
  ]);
  assert.equal(index.get("jacket_s_000").jpMusicId, null);
  assert.equal(index.get("jacket_s_001").jpMusicId, null);
  assert.equal(index.get("jacket_s_002").jpMusicId, null);
  assert.equal(index.get("jacket_s_003").jpMusicId, null);
  assert.equal(index.get("jacket_s_004").jpMusicId, null);
  assert.equal(index.get("jacket_s_004").localizedTitlesByRegion.tw, undefined);
  assert.equal(index.get("jacket_s_000").localizedTitlesByRegion.tw, undefined, "zero dictionary IDs cannot be mapped through invalid source IDs");
  assert.equal(index.has("jacket_s_111"), false);
  assert.equal(index.get("jacket_s_112").titlesByRegion.jp.title, "first valid title");
  assert.equal(index.get("jacket_s_110").localizedTitlesByRegion.tw, "千本櫻");
});
