import test from "node:test";
import assert from "node:assert/strict";
import { buildRegionalSongTitleIndex } from "../../src/songs/regional-title-index.mjs";

const catalogues = [
  { region: "jp", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }, { id: 110, assetbundleName: "jacket_s_110", title: "千本桜" }] },
  { region: "tw", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }, { id: 110, assetbundleName: "jacket_s_110", title: "千本櫻" }] },
  { region: "en", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ROKI", pronunciation: "roki" }, { id: 110, assetbundleName: "jacket_s_110", title: "Senbonzakura" }] },
  { region: "kr", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }, { id: 110, assetbundleName: "jacket_s_110", title: "천본앵" }] },
  { region: "cn", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }, { id: 110, assetbundleName: "jacket_s_110", title: "千本樱" }] },
];

test("collects each server's master title and pronunciation as searchable aliases", () => {
  const index = buildRegionalSongTitleIndex(catalogues);
  const entry = index.get("jacket_s_002");
  assert.equal(entry.jpMusicId, 2);
  for (const alias of ["ロキ", "ろき", "ROKI", "roki"]) assert.ok(entry.aliases.has(alias));
  assert.equal("titlesByRegion" in entry, false);
  assert.equal("localizedTitlesByRegion" in entry, false);
  assert.ok(entry.aliases.has("ROKI"));
  assert.ok(entry.aliases.has("ロキ"));
});

test("uses each server's own in-game master title for cross-server search", () => {
  const index = buildRegionalSongTitleIndex(catalogues, [
    { region: "community", titles: { "110": "community-only translation" } },
  ]);
  const song = index.get("jacket_s_110");
  for (const title of ["千本桜", "千本櫻", "Senbonzakura", "천본앵", "千本樱"]) {
    assert.ok(song.aliases.has(title), "missing official regional master title: " + title);
  }
  assert.equal(song.jpMusicId, 110);
  assert.ok(!song.aliases.has("community-only translation"));
});

test("matches shared songs by asset bundle identity rather than regional numeric IDs", () => {
  const index = buildRegionalSongTitleIndex([
    { region: "jp", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ" }] },
    { region: "en", songs: [{ id: 9002, assetbundleName: "jacket_s_002", title: "ROKI" }] },
  ]);
  assert.equal(index.size, 1);
  assert.equal(index.get("jacket_s_002").jpMusicId, 2);
  assert.ok(index.get("jacket_s_002").aliases.has("ROKI"));
});

test("ignores malformed catalogues and songs without a shared identity", () => {
  const index = buildRegionalSongTitleIndex([
    null,
    { region: "tw", songs: [{ id: 1, title: "missing bundle" }, null] },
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
  ]);
  assert.equal(index.get("jacket_s_000").jpMusicId, null);
  assert.equal(index.get("jacket_s_001").jpMusicId, null);
  assert.equal(index.get("jacket_s_002").jpMusicId, null);
  assert.equal(index.get("jacket_s_003").jpMusicId, null);
  assert.equal(index.get("jacket_s_004").jpMusicId, null);
  assert.equal(index.get("jacket_s_004").aliases.size, 1);
  assert.equal(index.get("jacket_s_000").aliases.size, 1);
  assert.equal(index.has("jacket_s_111"), false);
  assert.ok(index.get("jacket_s_112").aliases.has("first valid title"));
  assert.ok(index.get("jacket_s_110").aliases.has("千本櫻"));
});
