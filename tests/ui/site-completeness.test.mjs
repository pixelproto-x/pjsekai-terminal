import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

const html = await read("../../index.html");
const app = await read("../../app-shell.js");
const accountSync = await read("../../account-sync.js");
const mobileCss = await read("../../mobile-interactions.css");
const lookup = await read("../../player-lookup.js");
const workspace = await read("../../player-workspace.js");
const songs = await read("../../songs.js");
const songsMobile = await read("../../songs-mobile.js");
const gameTools = await read("../../game-tools.js");
const dojo = await read("../../dojo.js");
const practiceHtml = await read("../../practice-engine/index.html");
const practice = await read("../../practice-engine/game.mjs");
const language = await read("../../language.js");
const worker = await read("../../workers/player-api/wrangler.toml");
const roadmap = await read("../../docs/REFACTOR_ROADMAP.md");

test("all seven current pages and navigation entries are present", () => {
  for (const page of ["home", "songs", "game-tools", "profile", "settings", "dojo", "community"]) {
    assert.match(html, new RegExp('data-page="' + page + '"'));
    assert.match(html, new RegExp('data-go="' + page + '"'));
  }
  for (const script of ["app-shell.js", "player-lookup.js", "player-workspace.js", "songs.js", "account-sync.js", "language.js"]) {
    assert.ok(html.includes(script), script + " is loaded globally");
  }
  for (const source of ["./game-tools.js?v=20261213-review-fixes-v1", "./dojo.js?v=20261217-browser-engine-v2"]) {
    assert.ok(app.includes(source), source + " is loaded only on its page");
  }
  assert.match(app, /function go\(route/);
  assert.match(app, /pjsekai:pagechange/);
  assert.match(gameTools, /document\.readyState\s*===\s*["']loading["']/,
    "lazy game-tools module initializes even when DOMContentLoaded has already fired");
  assert.match(gameTools, /else\s*\{\s*init\(\);\s*\}/,
    "late game-tools module executes its initializer immediately");
});

test("Google cloud account requests have a finite timeout", () => {
  assert.ok(accountSync.includes("signal: AbortSignal.timeout(15000)"),
    "a stalled account API cannot leave login or cloud sync pending forever");
  assert.ok(html.includes("account-sync.js?v=20261213-review-fixes-v1"),
    "the browser loads the account-sync timeout fix instead of a cached version");
});

test("mobile More sheet close animation has a matching CSS animation end event", () => {
  assert.match(html, /mobile-interactions\.css\?v=20261211-more-sheet-close-animation-v1/,
    "mobile stylesheet cache key changes when the close animation is fixed");
  assert.match(mobileCss, /\.mobile-more-overlay\.is-closing\s*\{[^}]*animation:\s*ui-backdrop-out/,
    "closing overlay runs the animation that mobile-interactions.js waits for");
  assert.match(mobileCss, /@keyframes\s+ui-backdrop-out\s*\{/,
    "the close animation is defined and can emit animationend");
  assert.match(mobileCss, /\.mobile-more-overlay\[hidden\]\s*\{\s*display:\s*none\s*!important/,
    "the overlay is removed from layout after the close animation completes");
});

test("player lookup supports automatic and all five server routes", () => {
  for (const region of ["jp", "tw", "en", "kr", "cn"]) assert.ok(lookup.includes(region));
  assert.match(lookup, /getProfileAuto/);
  assert.match(lookup, /saveLookupCache/);
  assert.match(lookup, /if \(generation !== lookupGeneration\) return;/,
    "stale overlapping player lookups cannot overwrite a newer result");
  assert.match(lookup, /generation === lookupGeneration && button/,
    "an older lookup cannot re-enable the button while a newer lookup is pending");
  assert.match(lookup, /pjsk:player-loaded/);
  assert.match(html, /id="homePlayerLookup"/);
  assert.match(html, /id="playerLookupForm"/);
});

test("player workspace supports saved players, search, filters, history and comparisons", () => {
  for (const key of ["pjskSavedPlayersV2", "pjskPlayerHistoryV1", "playerWorkspaceSearch", "playerWorkspaceTag", "playerWorkspaceFavorite", "playerCompareButton"]) {
    assert.ok(workspace.includes(key), key + " is wired");
  }
  assert.match(workspace, /case "favorite"/);
  assert.match(workspace, /case "share"/);
  assert.match(workspace, /case "remove"/);
  assert.match(workspace, /renderSharedComparison\(\)/);
});

test("song manager supports five servers, filtering, records, favorites and playlists", () => {
  for (const region of ["jp", "tw", "en", "kr", "cn"]) assert.ok(songs.includes(region));
  for (const key of ["songSearch", "songDifficulty", "songLevel", "songSort", "songRandom", "pjskSongFavorites", "pjskSongPlaylists"]) {
    assert.ok(songs.includes(key), key + " is wired");
  }
  assert.match(songs, /data-playlist-action="share"/);
  assert.match(songs, /applySharedPlaylist\(\$\("#songRegion"\)\.value\)/);
  assert.ok(songsMobile.includes("window.matchMedia('(max-width: 640px)')"));
  assert.ok(songsMobile.includes("if (!mobileQuery.matches)"));
});

test("game database uses only reachable card image hosts", () => {
  assert.match(gameTools, /https:\/\/storage\.sekai\.best/);
  assert.match(gameTools, /https:\/\/storage\.exmeaning\.com/);
  assert.doesNotMatch(gameTools, /dnaroma\.eu|sekai-res\.dnaroma\.eu|minio\.dnaroma\.eu/);
});

test("settings expose six themes, language selection and opacity controls", () => {
  for (const theme of ["virtual-singer", "leo-need", "more-more-jump", "vivid-bad-squad", "wonderlands-showtime", "nightcord"]) {
    assert.ok(language.includes(theme) || html.includes(theme), theme + " theme exists");
  }
  assert.match(html, /id="interfaceLanguageSelect"/);
  assert.match(html, /id="anniversaryCoverSelect"/);
  assert.match(html, /id="opacityRange"/);
  assert.match(html, /data-opacity="48"/);
});

test("player honors remain available and per-song FC/AP records are removed", () => {
  assert.match(gameTools, /player-honors/);
  assert.match(gameTools, /遊戲稱號與羈絆稱號/);
  assert.doesNotMatch(songs, /pjskSongRecords|Full Combo|All Perfect|record-status|record-difficulty/);
  assert.match(html, /data-page="game-tools"/);
  assert.match(html, /data-page="songs"/);
});

test("free architecture does not require paid Cloudflare products", () => {
  assert.match(roadmap, /Workers Free/);
  assert.match(roadmap, /D1 Free/);
  assert.doesNotMatch(worker, /durable_objects|containers|paid/i);
});


test("practice room provides native gameplay, chart analysis, modifiers and calibration", () => {
  for (const key of ["dojoBrowserEngineFrame", "dojoFile", "dojoNoteCount", "dojoDuration", "dojoAverageNps", "dojoPeakNps", "dojoLaneHeatmap", "dojoSections", "dojoStart", "dojoEnd", "dojoMetronomeStart", "dojoTap"]) {
    assert.ok(html.includes('id="' + key + '"'), key + " exists");
  }
  for (const key of ["normalizeNotes", "analyze", "updateRangeStatus", "scheduleBeat", "pjskApOffsetV1"]) {
    assert.ok(dojo.includes(key), key + " is implemented");
  }
  for (const key of ["mirror", "sudden", "hidden", "loopA", "loopB", "localAudio", "fullscreen"]) {
    assert.ok(practiceHtml.includes('id="' + key + '"'), key + " exists in the browser player");
  }
  for (const key of ["ChartSession", "convertSekaiSus", "handlePointerDown", "handlePointerMove", "handlePointerUp", "state.loop", "state.localAudioFile"]) {
    assert.ok(practice.includes(key), key + " is implemented in the native engine");
  }
});

test("player lookup records local snapshots and renders all 26 character ranks without inventing missing values", () => {
  assert.match(lookup, /CHARACTER_NAMES = \[/);
  assert.match(lookup, /PLAYER_SNAPSHOT_KEY = "pjskPlayerSnapshotsV1"/);
  assert.match(lookup, /renderCharacterRankMatrix\(characters\)/);
  assert.match(lookup, /未提供/);
  assert.match(lookup, /savePlayerSnapshot\(result/);
  assert.match(lookup, /snapshots\.slice\(0, 1000\)/);
  assert.match(lookup, /年度成長回顧/);
  assert.match(lookup, /player-year-summary/);
});

test("card catalogue supports before and after special training artwork previews", () => {
  assert.match(gameTools, /card_after_training\.webp/);
  assert.match(gameTools, /data-training-preview/);
  assert.match(gameTools, /查看未特訓/);
  assert.match(gameTools, /查看特訓後/);
});

test("game tools includes full owned-card collection and trained card art preview", () => {
  assert.match(gameTools, /ownedCards:new Set\(\)/);
  assert.match(gameTools, /\["collection","持有圖鑑"\]/);
  assert.match(gameTools, /data-collection-more/);
  assert.match(gameTools, /data-owned=/);
  assert.match(gameTools, /card_after_training\.webp/);
});

const dataAudit = await read("../../docs/DATA_SOURCE_AUDIT.md");

test("HTML and project audit documents do not contain escaped newline artifacts", () => {
  assert.doesNotMatch(html, /\\n/, "HTML uses real line breaks between elements");
  assert.doesNotMatch(roadmap, /\\n/, "roadmap uses real Markdown line breaks");
  assert.doesNotMatch(dataAudit, /\\n/, "data audit uses real Markdown line breaks");
});

test("honor search lists individual honors and takes the type from their group", () => {
  assert.match(gameTools, /s\.honors=\(c\.datasets\.honors\|\|\[\]\)/);
  assert.match(gameTools, /honorGroups\.get\(Number\(h\.groupId\)\)\?\.honorType/);
});
