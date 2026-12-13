import test from "node:test";
import assert from "node:assert/strict";
import { buildRegionalSongTitleIndex, gameTranslations, songNameCounterpart } from "../../src/songs/regional-title-index.mjs";

const catalogues = [
  { region: "jp", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }, { id: 110, assetbundleName: "jacket_s_110", title: "千本桜" }] },
  { region: "tw", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }, { id: 110, assetbundleName: "jacket_s_110", title: "千本桜" }] },
  { region: "en", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ROKI", pronunciation: "roki" }, { id: 110, assetbundleName: "jacket_s_110", title: "Senbonzakura" }] },
  { region: "kr", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }] },
  { region: "cn", songs: [{ id: 2, assetbundleName: "jacket_s_002", title: "ロキ", pronunciation: "ろき" }] },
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

test("uses only titles present in the five regional game master catalogues", () => {
  const index = buildRegionalSongTitleIndex(catalogues, [
    { region: "community", titles: { "110": "community-only translation" } },
  ]);
  const roki = index.get("jacket_s_002");
  for (const region of ["jp", "tw", "en", "kr", "cn"]) {
    const sourceSong = catalogues.find(item => item.region === region).songs.find(song => song.assetbundleName === "jacket_s_002");
    assert.ok(roki.aliases.has(sourceSong.title), "missing " + region + " master title");
  }
  const senbonzakura = index.get("jacket_s_110");
  for (const title of ["千本桜", "Senbonzakura"]) assert.ok(senbonzakura.aliases.has(title));
  assert.equal(senbonzakura.jpMusicId, 110);
  assert.ok(!senbonzakura.aliases.has("community-only translation"));
  assert.equal(catalogues.find(item => item.region === "kr").songs.some(song => song.assetbundleName === "jacket_s_110"), false);
  assert.equal(catalogues.find(item => item.region === "cn").songs.some(song => song.assetbundleName === "jacket_s_110"), false);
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
  assert.equal(index.get("jacket_s_112").jpMusicId, null, "ambiguous bundle IDs must never be used for chart fallback");
  assert.ok(index.get("jacket_s_110").aliases.has("千本桜"));
});

// Mirrors the real master data: TW/KR/CN keep the original `title` and put the
// in-game translation in `infos`; EN translates `title` and has no `infos`.
const teo = (region, title, translation) => ({
  region,
  songs: [{ id: 3, assetbundleName: "jacket_s_003", title, ...(translation ? { infos: [{ title: translation }] } : {}) }],
});
const teoCatalogues = [
  teo("jp", "テオ"),
  teo("tw", "テオ", "將手"),
  teo("en", "Teo"),
  teo("kr", "テオ", "테오"),
  teo("cn", "テオ", "将手"),
];
const counterpartFor = (region, catalogues = teoCatalogues) => {
  const song = catalogues.find(item => item.region === region).songs[0];
  return songNameCounterpart(song, region, buildRegionalSongTitleIndex(catalogues).get(song.assetbundleName));
};

test("makes the in-game translations stored in infos searchable", () => {
  const entry = buildRegionalSongTitleIndex(teoCatalogues).get("jacket_s_003");
  for (const alias of ["テオ", "將手", "Teo", "테오", "将手"]) assert.ok(entry.aliases.has(alias), "missing " + alias);
  assert.equal(entry.jpTitle, "テオ");
  assert.equal(entry.twTranslation, "將手");
});

test("shows each server's official counterpart name", () => {
  assert.deepEqual(counterpartFor("tw"), { label: "中譯", text: "將手", lang: "zh-Hant" });
  assert.deepEqual(counterpartFor("cn"), { label: "中譯", text: "将手", lang: "zh-Hans" });
  assert.deepEqual(counterpartFor("kr"), { label: "韓譯", text: "테오", lang: "ko" });
  assert.deepEqual(counterpartFor("en"), { label: "原名", text: "テオ", lang: "ja" });
  assert.deepEqual(counterpartFor("jp"), { label: "台服中譯", text: "將手", lang: "zh-Hant" });
});

test("shows the server's own translation before the five-server index is ready", () => {
  assert.equal(songNameCounterpart(teoCatalogues[1].songs[0], "tw", undefined).text, "將手");
  assert.equal(songNameCounterpart(teoCatalogues[2].songs[0], "en", undefined), null);
});

test("adds no second line when there is no different official name", () => {
  const same = [teo("jp", "Tell Your World"), teo("tw", "Tell Your World", "Tell Your World"), teo("en", "Tell Your World")];
  for (const region of ["jp", "tw", "en"]) assert.equal(counterpartFor(region, same), null);
  assert.equal(counterpartFor("tw", [teo("jp", "テオ"), teo("tw", "テオ")]), null);
  assert.equal(counterpartFor("jp", [teo("jp", "テオ")]), null);
});

test("falls back to the JP original when a server renames the title itself", () => {
  const renamed = [teo("jp", "とびだせ！わんだぴょい"), teo("cn", "冲吧！Wonderpyoi", "冲吧！Wonderpyoi")];
  assert.deepEqual(counterpartFor("cn", renamed), { label: "原名", text: "とびだせ！わんだぴょい", lang: "ja" });
});

test("ignores malformed translation blocks", () => {
  for (const infos of [undefined, null, "x", {}, [null], [{ title: "  " }], [{}]]) assert.deepEqual(gameTranslations({ infos }), []);
});
