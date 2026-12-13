import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
const js = await readFile(new URL("../../songs.js", import.meta.url), "utf8");
const css = await readFile(new URL("../../songs.css", import.meta.url), "utf8");
const themeCss = await readFile(new URL("../../sekai-themes.css", import.meta.url), "utf8");

assert.match(html, /data-page="songs"/, "song management route exists");
assert.match(html, /data-go="songs"/, "song navigation tab exists");
assert.match(html, /id="songSearch"/, "song search exists");
assert.match(html, /id="songRegion"/, "five-server song data selector exists");
for (const [region, label] of [["jp","日服"],["tw","台服"],["en","國際服"],["kr","韓服"],["cn","簡中服"]]) assert.match(html, new RegExp(`<option value="${region}"[^>]*>[^<]*${label}</option>`), `${label} song database is selectable`);
assert.match(html, /id="songDifficulty"/, "difficulty filter exists");
assert.match(html, /id="songLevel"/, "level filter exists");
assert.match(html, /<option value="33-36">33 至 36<\/option>/, "level filter separates levels 33 through 36");
assert.match(html, /<option value="37-99">37 以上<\/option>/, "level filter includes a separate 37+ range");
assert.match(html, /id="songRandom"/, "random song action exists");
assert.match(html, /id="songPlaylistForm"/, "playlist creation exists");
assert.match(html, /id="songList"/, "song results container exists");
assert.match(html, /src="songs\.js(?:\?[^"]*)?"/, "song manager module is loaded");
assert.match(js, /sekai-master-db-tc-diff/, "Traditional Chinese server data source is configured");
assert.match(js, /SONG_CACHE_DB/, "song catalogue is cached in IndexedDB across page refreshes");
assert.match(js, /if \(fresh\) return;/, "fresh local song data skips repeat network downloads");
assert.match(js, /SONG_CACHE_DB/, "song catalogue is cached in IndexedDB across page refreshes");
assert.match(js, /if \(fresh\) return;/, "fresh local song data skips repeat network downloads");
assert.match(js, /sekai-master-db-en-diff/, "English server data source is configured");
assert.match(js, /sekai-master-db-kr-diff/, "Korean server data source is configured");
assert.match(js, /sekai-master-db-cn-diff/, "Simplified Chinese server data source is configured");
assert.match(js, /loadSongSearchAliases/, "song search loads multilingual title aliases from the five regional catalogues");
assert.match(js, /assetbundleName/, "cross-region song aliases are joined by the verified unique jacket asset key");
assert.doesNotMatch(js, /music_titles\.json|sekai-i18n/, "community translation dictionaries are not used as song-title aliases");
assert.match(js, /search-aliases-v7/, "official five-server game-title catalogues use a clean versioned cache after excluding removed songs");
assert.match(js, /async function clearLegacySongSearchCaches\(\)/, "legacy song search caches can be deleted from IndexedDB");
assert.match(js, /store\.getAllKeys\(\)/, "legacy cleanup discovers every stored title-index cache version");
assert.match(js, /key\.startsWith\("search-aliases-"\).*key !== "search-aliases-v7"/, "every obsolete title-index cache is deleted while preserving the official cache");
assert.match(js, /const legacySongCacheCleanupPromise = clearLegacySongSearchCaches\(\)/, "legacy caches are purged immediately when the song module starts");
assert.match(js, /await legacySongCacheCleanupPromise/, "official title index waits for legacy cache cleanup to finish");
assert.match(js, /hasAllRegions/, "the search index is not marked ready unless all five regional catalogues are present");
assert.match(js, /normalizeSongSearchText/, "song search normalizes Unicode and common Traditional/Japanese character variants");
assert.match(js, /titleAliases/, "search matches translated titles while displaying the selected server's song record");
assert.match(js, /\.\.\.gameTranslations\(song\)/, "the selected server's in-game translation is searchable without the five-server index");
assert.match(js, /songNameCounterpart\(song, region/, "song cards show the official counterpart name");
assert.match(js, /class="notranslate" translate="no"/, "the interface translator cannot rewrite official song names");
assert.match(css, /\.song-card-counterpart/, "the counterpart name has its own card styling");
assert.match(js, /!isRemovedSong\(song\)/, "removed official songs are excluded from the selectable catalogue");
const regionalTitleIndex = await readFile(new URL("../../src/songs/regional-title-index.mjs", import.meta.url), "utf8");
assert.match(regionalTitleIndex, /entry\.aliases\.add\(title\)/, "each regional game's own master title is added to search aliases");
assert.match(regionalTitleIndex, /entry\.aliases\.add\(pronunciation\)/, "each regional game's own pronunciation is searchable");
assert.doesNotMatch(regionalTitleIndex, /Community localized dictionaries|music_titles\.json/, "the search index has no community translation dictionary path");
assert.doesNotMatch(regionalTitleIndex, /localizedTitlesByRegion|titlesByRegion/, "unused per-region title payloads are not retained in memory");
assert.ok(js.includes('"/musics.json"'), "song list endpoint is configured");
assert.match(js, /musicDifficulties\.json/, "chart difficulty data source is configured");
assert.ok(js.includes("CHART_SCORE_API") && js.includes("api/chart/"), "complete regional SUS data is requested through the existing Worker proxy");
assert.match(js, /fetchChartSus\(region, regionalMusicId, difficulty, jpMusicId\)/, "song difficulty clicks request the selected server's own song ID");
assert.match(js, /renderSusToSvg/, "regional SUS data is rendered into a complete SVG in the browser");
assert.match(js, /jpMusicId = state\.jpMusicIdByBundle\.get/, "a verified Japanese counterpart is passed only as a fallback ID");
assert.doesNotMatch(js, /chart-renderer\.js|pjsekai_scores_rs|renderProjectSekaiChart|fetchChartScore\(/, "the old local renderer and SUS-to-WASM path are removed");
assert.doesNotMatch(js, /vertical-12-lane-svg-chart-lazy-segments|sentenceJoinOverlap|renderChartSegment/, "the custom SVG segment rearrangement is removed");
assert.match(js, /image\.dataset\.chartRenderMode = renderMode/, "the chart renderer records whether SUS or the SVG fallback was mounted");
assert.match(js, /mountChartSvg\(fallbackSvg, content, requestId, "moesekai-svg-fallback"\)/, "missing SUS charts or sprites fall back to the verified SVG source");
assert.match(js, /await image\.decode\(\)/, "the viewer waits for the complete upstream chart image to decode");
assert.match(js, /renderer: "SUS to SVG"/, "the SUS renderer is identified in diagnostics");
assert.match(js, /svg\.style\.transform = "translate3d\("/, "chart transforms are applied directly without an intermediate display state");
assert.match(js, /Math\.exp\(-delta \* 0\.0015\)/, "mouse wheel zoom scales smoothly according to wheel delta");
assert.match(js, /Math\.max\(0, Math\.min\(chartViewportState\.svgHeight/, "pinch anchors are clamped to the actual chart bounds");
assert.match(js, /Math\.max\(12, \(wrap\.clientHeight - height \* fitScale\) \/ 2\)/, "short wide charts are centered in the viewer instead of stuck at the top");
assert.doesNotMatch(js.slice(js.indexOf("function updateChartViewport()"), js.indexOf("function fitChartToViewport()")), /requestAnimationFrame|0\.42|0\.82|1\.22/, "chart zoom does not interpolate through delayed animation frames");

assert.match(css, /song-chart-content-wrap/, "the full chart has its own scrollable in-page viewer");
assert.match(js, /localStorage/, "personal data persists locally");
assert.match(js, /window\.addEventListener\("pjsekai:pagechange"/, "song data loads only when the song page is opened");
assert.doesNotMatch(js, /\nloadSongs\(\);\s*$/, "song data is not fetched unconditionally during startup");
assert.match(js, /fetch\(dataRoot \+ "\/musics\.json", \{ signal: catalogueSignal \}\)/, "song catalogue uses normal browser HTTP caching with bounded requests");
const catalogueLoader = js.slice(js.indexOf("async function loadSongs("), js.indexOf('const storedSongRegion'));
assert.doesNotMatch(catalogueLoader, /cache:\s*"no-cache"/, "song catalogue does not force network revalidation on every refresh");
assert.match(js, /matchingLevels/, "level sorting uses the charts that match the current difficulty and level filters");
assert.doesNotMatch(js, /maxLevelBySong/, "the unused global maximum-level index is removed");
assert.match(js, /pjskSongViewV1/, "song filter preferences persist locally");
assert.doesNotMatch(js, /search:\s*\$\("#songSearch"\)\.value/, "temporary song search text is not saved");
assert.match(js, /sessionStorage\.getItem\("pjskSongSearchSession"\)/, "song search is restored for the current tab after refresh");
assert.match(js, /sessionStorage\.setItem\("pjskSongSearchSession", \$\("#songSearch"\)\.value\)/, "song search is saved only for the current tab");
assert.doesNotMatch(js.slice(js.indexOf('window.addEventListener("pjsekai:pagechange"')), /songSearch.*value = ""/, "switching pages does not clear the current tab search");
assert.match(js, /pjskSongFavorites/, "favorite list has a dedicated storage key");
assert.match(js, /pjskSongPlaylists/, "playlists have a dedicated storage key");
assert.match(css, /\.song-card/, "song cards have dedicated styling");
assert.match(css, /column-gap:18px/, "song cards have clear horizontal spacing");
assert.match(css, /row-gap:18px/, "song cards have clear vertical spacing");
assert.match(css, /min-height:34px/, "difficulty chips have enough height and breathing room");
assert.match(css, /gap:9px 10px/, "difficulty chips have clear spacing and wrap instead of crowding");
assert.match(css, /minmax\(min\(100%,380px\),1fr\)/, "song cards avoid becoming too narrow");

assert.doesNotMatch(themeCss, /\.song-difficulty:nth-child\(/, "difficulty colors are not assigned by badge position");
assert.match(themeCss, /\.page\[data-page="songs"\] \.song-card[\s\S]*?var\(--unit-panel-strong\)/, "song cards inherit the selected unit theme");
for (const unit of ["virtual-singer","leo-need","more-more-jump","vivid-bad-squad","wonderlands-showtime","nightcord"]) {
  assert.ok(themeCss.includes('body[data-sekai-theme="' + unit + '"] .page[data-page="songs"] .song-card'), unit + " has a matching song-card treatment");
}
for (const difficulty of ["easy","normal","hard","expert","master","append"]) {
  assert.ok(themeCss.includes('option[value="' + difficulty + '"]'), difficulty + " difficulty option uses its game color");
}
assert.match(css, /@media\(max-width:640px\)/, "song manager has mobile styling");
console.log("Song management UI smoke tests passed.");


assert.match(js, /difficulty-' \+ escapeHTML\(difficulty\)/, "difficulty badge class is safely derived from each chart's own difficulty");
assert.match(js, /const matchingCharts = charts\.filter/, "level filter checks charts against the selected range");
assert.match(js, /const allCharts = getCharts/, "filtered cards use a separate chart list");
for (const difficulty of ["easy","normal","hard","expert","master","append"]) {
  assert.match(css, new RegExp("\\.song-difficulty\\.difficulty-" + difficulty), difficulty + " badge uses its Project SEKAI palette");
}
assert.match(css, /position-area:block-end span-inline/, "native song selectors open below their controls");
assert.match(css, /position-try-fallbacks:flip-block/, "native song selectors can flip when there is not enough room below");

const youtubeSource = await readFile(new URL("../../songs.js", import.meta.url), "utf8");
assert.match(youtubeSource, /youtube\.com\/watch\?v=/, "matched MV versions link directly to their YouTube videos");
assert.match(youtubeSource, /musicOriginals\.json/, "selected server official master data supplies original MV links");
assert.match(youtubeSource, /official-master-data/, "official master data entries are merged into the MV index");
assert.match(youtubeSource, /const cached = await mvLoadPromises\.get\(region\)/, "switching back to a previously loaded server restores its own MV index");
assert.match(youtubeSource, /normalizeMvUrl/, "YouTube and NicoNico official video URLs are validated before rendering");
assert.match(youtubeSource, /尚未找到可用的 MV 連結/, "missing links are not incorrectly described as songs with no MV");
assert.doesNotMatch(youtubeSource, /youtube\.com\/results\?search_query=/, "song cards never send users to YouTube search results");
assert.doesNotMatch(youtubeSource, /youtube-nocookie\.com\/embed\//, "MV links open the direct video page instead of an embedded search/player flow");


const filterSync = js.slice(js.indexOf("function syncSongFilterButtons()"), js.indexOf("function setFilter("));
assert.match(filterSync, /classList\.toggle\("active", id === activeButtonId\)/, "exactly the selected song filter button receives the active class");
assert.match(js, /\$\("#songRandom"\)\.addEventListener\("click"/, "random selection has a dedicated click handler");
assert.match(js, /state\.randomId = null;[\s\S]*?const songs = visibleSongs\(\)/, "repeated random selections start from the full currently filtered song list");
assert.match(js, /syncSongFilterButtons\(\);[\s\S]*?saveSongView\(\);[\s\S]*?renderSongs\(\);/, "random selection synchronizes button state before rendering");

assert.ok(js.includes("raw.githubusercontent.com"), "the upstream note sprite host is allowed for inlining");
assert.ok(js.includes("renderSusToSvg") && js.includes("fetchChartSus"), "the chart display renders the fetched full SUS data");
assert.ok(css.includes(".song-chart-content svg,.song-chart-content img{display:block;width:auto;height:auto;max-width:none}"), "the complete chart image retains its intrinsic dimensions");
assert.ok(js.includes("(!difficulty || chart.musicDifficulty === difficulty)"), "song cards apply the selected difficulty even without a level range");
assert.ok(js.includes('savedSongView.filter === "playlist" && state.playlistFilterIds'), "playlist filter is restored consistently after refresh");
assert.ok(js.includes('cloudView.filter === "playlist" && state.playlistFilterIds'), "cloud-restored playlist filter keeps the playlist active state");
assert.ok(js.includes("if (!playlistAvailable && !originalsAvailable)"), "MV loading distinguishes unavailable sources from a valid empty index");
assert.ok(js.includes('data-action="mv-retry"'), "failed MV data requests expose a retry action");
assert.ok(js.includes('state.mvBySong = new Map();') && js.includes('state.mvDataLoaded = false;'), "switching servers clears the previous server MV index");
const lyricsJs = await readFile(new URL("../../song-lyrics.js", import.meta.url), "utf8");
assert.ok(lyricsJs.includes("let openLyricsGeneration = 0"), "lyrics requests share a generation token across songs");
assert.ok(lyricsJs.includes("requestId !== openLyricsGeneration"), "stale song lyric requests cannot overwrite a newer song");
assert.ok(lyricsJs.includes('addEventListener("close", () => { openLyricsGeneration += 1; })'), "closing the lyrics dialog invalidates pending requests");
const gameToolsJs = await readFile(new URL("../../game-tools.js", import.meta.url), "utf8");
assert.ok(!gameToolsJs.includes("到歌曲頁按下「記錄這次遊玩」"), "play history no longer points to a song-page action that does not exist");


assert.match(js, /const fitScale = Math\.min\(1, availableWidth \/ width\)/, "the complete upstream chart fits the viewport width");
const chartMount = js.slice(js.indexOf("async function mountChartSvg("), js.indexOf("\nasync function openChartViewer("));
assert.ok(chartMount.includes("new DOMParser()") && chartMount.includes("allowedHosts"), "external SVG is sanitized and restricted to trusted image hosts");
assert.doesNotMatch(chartMount, /sentenceJoinOverlap|segmentSvg|renderChartSegment/, "the upstream full chart is not cut into custom segments");
const lyricsAvailabilitySource = await readFile(new URL("../../song-lyrics.js", import.meta.url), "utf8");
assert.match(lyricsAvailabilitySource, /function hasReadableLyrics\(doc, id\)/, "lyric detail files must be verified against the requested song ID");
assert.match(lyricsAvailabilitySource, /entry\.state === "complete" \|\| entry\.state === "game_only"/, "only indexed complete or game-only songs expose lyric buttons");
assert.match(lyricsAvailabilitySource, /if \(entry\.state\) \{[\s\S]*?setCardLyricsAvailability\(card, false\)/, "known unavailable lyric states show a no-lyrics label");
assert.match(lyricsAvailabilitySource, /if \(!entry\) \{[\s\S]*?setCardLyricsAvailability\(card, false\)/, "songs absent from the lyric index do not expose a lyric button");
assert.match(lyricsAvailabilitySource, /verifyLegacyEntry\(id\)/, "legacy index rows are checked against their actual detail file before showing a button");
assert.ok(lyricsAvailabilitySource.includes("if (response.status === 404) return false;"), "legacy lyrics are marked missing only when the detail endpoint confirms 404");
assert.ok(lyricsAvailabilitySource.includes("if (value !== null) state.availability.set(id, value);"), "temporary legacy lyrics lookup failures are not cached as missing");
assert.ok(lyricsAvailabilitySource.includes("if (available !== null && card.isConnected"), "temporary legacy lookup failures keep the retryable unknown state");
assert.match(lyricsAvailabilitySource, /label\.textContent = "沒有收錄歌詞"/, "songs without lyrics are labelled clearly instead of showing a dead action");
assert.match(lyricsAvailabilitySource, /if \(!hasReadableLyrics\(doc, id\)\)/, "opening a lyric file validates that it contains readable lines for the same song");
assert.match(lyricsAvailabilitySource, /if \(available && currentButton\) return/, "lyrics MutationObserver does not recreate existing buttons in a loop");

assert.match(js, /createTimeoutSignal\(15000\)/, "song catalogue requests have a finite timeout with a browser fallback");
assert.match(js, /createTimeoutSignal\(25000\)/, "SUS and legacy SVG requests have finite timeouts");
assert.match(js, /const mvSignal = createTimeoutSignal\(15000\)/, "MV source requests have a finite timeout with a browser fallback");

const translatorSource = lyricsJs;
assert.match(translatorSource, /translateWithOnlineService/, "lyrics use direct online translation without a browser AI model");
assert.match(translatorSource, /translate\.googleapis\.com/, "online translation requests use the hosted translation service");
assert.match(translatorSource, /createLyricsTimeoutSignal\(15000\)/, "online translation requests have a finite timeout with a browser fallback");
assert.match(translatorSource, /typeof AbortSignal\.timeout === "function"/, "lyrics translation uses the native timeout API when supported");
assert.match(translatorSource, /Google 線上翻譯/, "the active translation engine is labelled clearly");
assert.match(translatorSource, /online-translation-v1/, "online translation uses a fresh cache namespace");
assert.doesNotMatch(translatorSource, /self\.Translator|Translator\.create|Translator\.availability|BROWSER_TRANSLATOR_LANGUAGES/, "lyrics never initialize or download a browser translation model");
assert.match(translatorSource, /translation\.lines/, "translated lines and the translation engine are cached together");

assert.match(js, /function isValidSongId\(value\)/, "stored song IDs share strict validation");
assert.match(js, /typeof value === "boolean"/, "boolean IDs cannot coerce into valid numeric IDs");
assert.match(js, /base\.slice\(0, Math\.max\(0, 32 - tag\.length\)\)/, "long shared playlist names reserve room for the numeric suffix");
assert.match(js, /const jpMusicId = state\.jpMusicIdByBundle/, "MV rendering joins local and Japanese song identities");
assert.match(js, /MV_DURATION_DIRECTORY_URL/, "MV duration data discovers the latest upstream file instead of pinning timestamped names");
const variantSource = js.match(/const SONG_SEARCH_VARIANTS = \{([\s\S]*?)\};/)?.[1] || "";
const variantKeys = [...variantSource.matchAll(/"([^"]+)":/g)].map(match => match[1]);
assert.equal(new Set(variantKeys).size, variantKeys.length, "song search variants contain no duplicate keys");
assert.match(variantSource, /"樱":"桜"/, "simplified Chinese song titles normalize to Japanese-compatible characters");
assert.match(variantSource, /"买":"買"/, "simplified Chinese 买 normalizes to Japanese 買");
assert.match(variantSource, /"浓":"濃"/, "simplified Chinese 浓 normalizes to Japanese 濃");

assert.match(js, /function isValidPublishedAt\(value\)/, "null, blank and boolean publication timestamps are rejected");
