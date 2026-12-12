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
assert.ok(js.includes('"/musics.json"'), "song list endpoint is configured");
assert.match(js, /musicDifficulties\.json/, "chart difficulty data source is configured");
const chartRendererJs = await readFile(new URL("../../chart-renderer.js", import.meta.url), "utf8");
assert.ok(js.includes('/api/chart/" + selectedAssetRegion'), "official SUS chart files are fetched through the same-origin Worker proxy and use Worker-resolved mirror fallback");
assert.match(js, /renderer\.renderProjectSekaiChart/, "song difficulty clicks use the in-site chart renderer");
assert.doesNotMatch(js, /sdvx\.in|viewer\.php|song-chart-frame-wrap iframe/, "the chart viewer does not embed the external chart website");
assert.match(chartRendererJs, /Score\.fromSus/, "the renderer parses official SUS data in the browser");
assert.match(chartRendererJs, /drawing\.svg\(score\)/, "the renderer creates the full chart as SVG");
assert.match(css, /song-chart-content-wrap/, "the full chart has its own scrollable in-page viewer");
assert.match(js, /localStorage/, "personal data persists locally");
assert.match(js, /window\.addEventListener\("pjsekai:pagechange"/, "song data loads only when the song page is opened");
assert.doesNotMatch(js, /\nloadSongs\(\);\s*$/, "song data is not fetched unconditionally during startup");
assert.match(js, /fetch\(dataRoot \+ "\/musics\.json", \{ signal: catalogueSignal \}\)/, "song catalogue uses normal browser HTTP caching with bounded requests");
assert.doesNotMatch(js, /cache:\s*"no-cache"/, "song catalogue does not force network revalidation on every refresh");
assert.match(js, /maxLevelBySong/, "chart maximum levels are indexed once instead of recalculated during sorting");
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

assert.ok(chartRendererJs.includes("https://raw.githubusercontent.com/StarMoe-org/Moesekai/main/web/public/notes_new/custom01"), "chart note sprites use the verified Moesekai public mirror instead of the retired unipjsk CDN");
assert.ok(js.includes("raw.githubusercontent.com"), "inline chart SVG sanitizer permits the exact note sprite host");
assert.ok(js.includes("Moesekai (pjsk.moe)"), "chart viewer credits the public note sprite source");

assert.ok(css.includes(".song-chart-content{width:max-content;min-width:100%"), "long charts keep their natural full-size width inside the scrollable viewer");
assert.ok(css.includes(".song-chart-content svg,.song-chart-content img{display:block;width:auto;height:auto;max-width:none}"), "full-size chart image layers are not shrunk to fit the modal width");

assert.ok(js.includes("fetchChartScore(song.id, difficulty, region)") && !js.includes("fetchChartPng") && !js.includes("sekai-music-charts/"), "the chart viewer uses SUS/SVG data instead of horizontal pre-rendered PNG sheets");
assert.ok(js.includes("/api/chart-svg/"), "unavailable SUS charts fall back to the Moesekai SVG Worker proxy");

assert.ok(chartRendererJs.includes("\nconst NOTE_ASSET_HOST ="), "note asset host must be a live module constant, not commented text");
assert.ok(chartRendererJs.includes("drawing.laneWidth = lane") && chartRendererJs.includes("drawing.noteSize = 18 * scale") && chartRendererJs.includes("drawing.timeHeight = 240 * scale"), "the twelve-lane chart scales its lane, note and time dimensions together");
assert.ok(js.includes("(viewportWidth * 0.9 - 80) / 12"), "the twelve lanes are sized to use most of the available screen width");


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


assert.match(js, /const fitScale = Math\.min\(1, availableWidth \/ width\)/, "opening a chart fits every lane across the viewer without shrinking its full height");
const chartMount = js.slice(js.indexOf("async function mountChartSvg("), js.indexOf("\nasync function openChartViewer("));
assert.ok(chartMount.includes("new DOMParser()"), "chart SVG is parsed and sanitized before display");
assert.ok(chartMount.includes("allowedHosts"), "external SVG assets remain restricted to known HTTPS hosts");
assert.ok(chartMount.includes("vertical-12-lane-svg-chart-lazy-segments"), "the chart is rebuilt as one full-width 12-lane vertical chart with lazy-loaded segments");
assert.ok(chartMount.includes("dataset.chartLaneCount = \"12\""), "the chart retains all twelve gameplay lanes");
assert.ok(chartMount.includes('segment.setAttribute("x", "0")') && chartMount.includes("sentenceJoinOverlap"), "sentence panels are stacked vertically with their time padding joined");
assert.ok(chartMount.includes("serializer.serializeToString(segmentSvg)") && chartMount.includes('image.loading = "lazy"'), "twelve-lane sentence images are rendered independently and lazy-loaded");
assert.doesNotMatch(chartMount, /independent-svg-segments-chart-only|backgroundNodes|renderChartSegment\(item, requestId\)/, "charts are not shown as separate horizontal strips");
assert.doesNotMatch(js, /song-chart-header|song-chart-hint|song-chart-footer|data-chart-zoom=/, "chart-only viewer contains no title, help text, credits, or zoom toolbar");
assert.match(css, /\.song-chart-dialog\{[^}]*width:100vw;[^}]*height:100dvh/, "chart-only viewer fills the entire viewport");
assert.ok(js.includes('wrap.addEventListener("wheel"') && js.includes('wrap.addEventListener("pointerdown"'), "zoom and pan remain available through gestures without extra controls");

assert.doesNotMatch(js, /new Worker\(new URL\("\.\/chart-render-worker\.js/, "SVG decoding does not use the unsupported worker bitmap path");
assert.match(js, /vertical-12-lane-svg-chart-lazy-segments/, "SVG sentence panels are assembled into a vertical twelve-lane chart with lazy image loading");
assert.doesNotMatch(js, /canvas\.toBlob|svgToPngUrl/, "chart sections do not trigger main-thread canvas rasterization or PNG encoding");
assert.ok(js.includes("serializer.serializeToString(segmentSvg)"), "each complete chart sentence is rendered without slicing its SVG internals");
assert.ok(html.includes("songs.js?v=20261212-12-lane-vertical-chart-v4"), "the browser loads the twelve-lane vertical chart renderer");
assert.match(js, /releaseChartTiles\(\)/, "chart tile resources are released when the viewer closes");
assert.match(js, /will-change:transform/, "chart pan and zoom use a compositor-promoted image layer");
assert.match(js, /svg\.style\.transform = "translate3d\(/, "chart movement does not redraw the full chart into Canvas");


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

assert.match(js, /AbortSignal\.timeout\(15000\)/, "song catalogue requests cannot remain pending forever");

assert.match(js, /AbortSignal\.timeout\(12000\)/, "primary chart requests have a finite timeout");
assert.match(js, /AbortSignal\.timeout\(25000\)/, "SVG chart fallback requests have a finite timeout");
assert.match(js, /const mvSignal = AbortSignal\.timeout\(15000\)/, "MV source requests have a finite timeout");
