import { buildRegionalSongTitleIndex, gameTranslations, songNameCounterpart, isRemovedSong } from "./src/songs/regional-title-index.mjs?v=20261213-removed-song-filter-v1";

const $ = (selector, root = document) => root.querySelector(selector);
const DATA_REPOS = {
  jp: "sekai-master-db-diff",
  tw: "sekai-master-db-tc-diff",
  en: "sekai-master-db-en-diff",
  kr: "sekai-master-db-kr-diff",
  cn: "sekai-master-db-cn-diff",
};
const REGION_NAMES = { jp: "日服", tw: "台服", en: "國際服", kr: "韓服", cn: "簡中服" };
let loadVersion = 0;
const STORAGE = {
  favorites: "pjskSongFavorites",
  playlists: "pjskSongPlaylists",
};
const difficultyNames = { easy: "EASY", normal: "NORMAL", hard: "HARD", expert: "EXPERT", master: "MASTER", append: "APPEND" };
const state = { songs: [], difficulties: [], chartsBySong: new Map(), mvBySong: new Map(), mvDataLoaded: false, mvLoadError: "", searchAliasesByBundle: new Map(), regionalNamesByBundle: new Map(), jpMusicIdByBundle: new Map(), searchAliasesReady: false, favorites: new Set(), playlists: [], filter: "all", randomId: null, playlistFilterIds: null };
const songTitleCollator = new Intl.Collator("ja");
let sharedPlaylist=null;
let sharedPlaylistApplied=false;
function encodePlaylist(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value)); let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
}
function decodePlaylist(value) { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value), char => char.charCodeAt(0)))); }
async function copyPlaylistLink(url){try{await navigator.clipboard.writeText(url);window.PJSEKAI?.toast("歌單分享連結已複製")}catch{const input=document.createElement("textarea");input.value=url;input.style.position="fixed";input.style.opacity="0";document.body.append(input);input.select();const ok=document.execCommand("copy");input.remove();window.PJSEKAI?.toast(ok?"歌單分享連結已複製":"無法複製分享連結")}}
function applySharedPlaylist(region) {
  if (!sharedPlaylist || sharedPlaylistApplied || sharedPlaylist.region !== region) return;
  const ids = [...new Set(sharedPlaylist.songIds.filter(id => isValidSongId(id)).map(Number).filter(id => state.songs.some(song => Number(song.id) === id)))];
  if (!ids.length) { sharedPlaylistApplied = true; window.PJSEKAI?.toast("分享歌單沒有目前伺服器可用的歌曲"); return; }
  if (!window.confirm("要將分享歌單「" + String(sharedPlaylist.name || "未命名歌單").slice(0, 32) + "」加入我的歌單嗎？")) { sharedPlaylistApplied = true; return; }
  const base = ("分享 " + String(sharedPlaylist.name || "歌單")).slice(0, 32);
  let name = base, suffix = 2;
  const exists = candidate => state.playlists.some(item => String(item?.name || "").toLocaleLowerCase() === candidate.toLocaleLowerCase());
  while (exists(name)) { const tag = " " + suffix++; name = base.slice(0, Math.max(0, 32 - tag.length)).trimEnd() + tag; }
  state.playlists.push({ name, songIds: ids }); sharedPlaylistApplied = true;
  writeStorage(STORAGE.playlists, state.playlists); renderPlaylists(); updateOverview(); window.PJSEKAI?.toast("分享歌單已加入");
}

let songsLoaded = false;
let searchTimer = 0;
const SONGS_PER_RENDER = 60;
let renderedSongLimit = SONGS_PER_RENDER;
let loadMoreButton = null;
const SONG_VIEW_KEY = "pjskSongViewV1";
const SONG_CACHE_DB = "pjsk-song-catalogue";
const SONG_CACHE_STORE = "regional-data";
const SONG_CACHE_TTL = 6 * 60 * 60 * 1000;

let songCacheDbPromise = null;
function openSongCache() {
  if (!("indexedDB" in window)) return Promise.resolve(null);
  if (songCacheDbPromise) return songCacheDbPromise;
  songCacheDbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(SONG_CACHE_DB, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(SONG_CACHE_STORE)) {
          request.result.createObjectStore(SONG_CACHE_STORE);
        }
      };
      request.onsuccess = () => { const db = request.result; db.onversionchange = () => { db.close(); songCacheDbPromise = null; }; resolve(db); };
      request.onerror = () => { songCacheDbPromise = null; resolve(null); };
      request.onblocked = () => { songCacheDbPromise = null; resolve(null); };
    } catch { resolve(null); }
  });
}
async function readSongCache(region) {
  const db = await openSongCache();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const request = db.transaction(SONG_CACHE_STORE, "readonly").objectStore(SONG_CACHE_STORE).get(region);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}
async function writeSongCache(region, songs, charts) {
  const db = await openSongCache();
  if (!db) return;
  await new Promise((resolve) => {
    try {
      const transaction = db.transaction(SONG_CACHE_STORE, "readwrite");
      transaction.objectStore(SONG_CACHE_STORE).put({ songs, charts, savedAt: Date.now() }, region);
      transaction.oncomplete = resolve;
      transaction.onerror = resolve;
      transaction.onabort = resolve;
    } catch { resolve(); }
  });
}
async function clearLegacySongSearchCaches() {
  // Remove every older title-index cache (including community translations)
  // immediately, regardless of which page the user opens first.
  const db = await openSongCache();
  if (!db) return;
  await new Promise((resolve) => {
    try {
      const transaction = db.transaction(SONG_CACHE_STORE, "readwrite");
      const store = transaction.objectStore(SONG_CACHE_STORE);
      const request = store.getAllKeys();
      request.onsuccess = () => {
        for (const key of request.result || []) {
          if (typeof key === "string" && key.startsWith("search-aliases-") && key !== "search-aliases-v7") {
            store.delete(key);
          }
        }
      };
      transaction.oncomplete = resolve;
      transaction.onerror = resolve;
      transaction.onabort = resolve;
    } catch { resolve(); }
  });
}
const legacySongCacheCleanupPromise = clearLegacySongSearchCaches();
const rawSavedSongView = readStorage(SONG_VIEW_KEY, {});
const savedSongView = rawSavedSongView && typeof rawSavedSongView === "object" && !Array.isArray(rawSavedSongView) ? rawSavedSongView : {};
function saveSongView() {
  writeStorage(SONG_VIEW_KEY, {
    difficulty: $("#songDifficulty").value,
    level: $("#songLevel").value,
    sort: $("#songSort").value,
    filter: state.filter,
    randomId: state.randomId,
    playlistFilterIds: state.playlistFilterIds ? [...state.playlistFilterIds] : null,
  });
}

function readStorage(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return value ?? fallback;
  } catch { return fallback; }
}
function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { window.PJSEKAI?.toast("瀏覽器無法儲存資料"); return false; }
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function getCharts(songId) {
  return state.chartsBySong.get(Number(songId)) || [];
}
function isValidSongId(value) {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return false;
  if (typeof value !== "number" && typeof value !== "string") return false;
  if (typeof value === "string" && !/^\d+$/.test(value.trim())) return false;
  return Number.isSafeInteger(Number(value)) && Number(value) > 0;
}
function isValidPublishedAt(value) {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return false;
  if (typeof value !== "number" && typeof value !== "string") return false;
  if (typeof value === "string" && !/^\d+(?:\.\d+)?$/.test(value.trim())) return false;
  const timestamp = Number(value);
  return Number.isFinite(timestamp) && timestamp > 0 && timestamp <= Date.now();
}
function createTimeoutSignal(ms) {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") return AbortSignal.timeout(ms);
  const controller = new AbortController();
  window.setTimeout(() => controller.abort(new DOMException("Request timed out", "TimeoutError")), ms);
  return controller.signal;
}

const CHART_SVG_API = "https://pjsekai-player-api.a0983439343.workers.dev/api/chart-svg/";
const CHART_SCORE_API = "https://pjsekai-player-api.a0983439343.workers.dev/api/chart/";
const SUS_RENDERER_MODULE = "https://esm.sh/sekai-sus2img@1.0.0";
let susRendererPromise = null;
let chartViewerModal = null;
let chartRenderRequest = 0;
let chartSvgObjectUrl = null;
const chartSpriteDataUrlCache = new Map();

async function fetchChartSus(region, musicId, difficulty, jpMusicId = null) {
  const url = new URL(CHART_SCORE_API + region + "/" + String(Number(musicId)) + "/" + difficulty);
  if (Number.isSafeInteger(Number(jpMusicId)) && Number(jpMusicId) > 0) {
    url.searchParams.set("jpMusicId", String(Number(jpMusicId)));
  }
  const response = await fetch(url, { cache: "force-cache", signal: createTimeoutSignal(25000) });
  if (!response.ok) {
    let detail = "";
    try { detail = (await response.json()).error || ""; } catch {}
    throw new Error(response.status === 404
      ? "這個伺服器目前沒有這首歌的完整譜面資料"
      : "完整譜面來源暫時無法使用（HTTP " + response.status + (detail ? " · " + detail : "") + "）");
  }
  const susText = await response.text();
  if (!susText || !/#BPM[0-9A-Z]{2}:/i.test(susText) || !/^#\d{3}[1-9a-z][0-9a-z]{1,2}:/im.test(susText)) {
    throw new Error("譜面來源回傳的內容不是有效的完整 SUS 資料");
  }
  return susText;
}

async function renderSusChartSvg(susText, song, chart, difficulty) {
  if (!susRendererPromise) {
    susRendererPromise = import(SUS_RENDERER_MODULE).then(module => {
      if (typeof module.renderSusToSvg !== "function") throw new Error("SUS 譜面繪製模組缺少 renderSusToSvg");
      return module;
    }).catch(error => {
      susRendererPromise = null;
      throw error;
    });
  }
  const renderer = await susRendererPromise;
  const result = await renderer.renderSusToSvg({
    sus: susText,
    title: String(song.title || ""),
    artist: String(song.composer || ""),
    difficulty: difficulty.toUpperCase(),
    playlevel: String(chart.playLevel ?? ""),
    pixel: 240,
    skin: "custom01",
    isOfficial: true,
  }, { assetOrigin: "https://raw.githubusercontent.com/watagashi-uni/Uni-PJSK-Viewer-Frontend/a1096b85df8bdae7dee7c9ac4889ad81d78f8ba1/public" });
  if (!result?.svgText || !/<svg\b/i.test(result.svgText)) throw new Error("SUS 譜面繪製器沒有產生有效 SVG");
  if (typeof result.url === "string" && result.url.startsWith("blob:")) URL.revokeObjectURL(result.url);
  return result.svgText;
}

async function fetchChartSvg(musicId, difficulty) {
  const url = CHART_SVG_API + String(Number(musicId)) + "/" + difficulty;
  const response = await fetch(url, { cache: "force-cache", signal: createTimeoutSignal(25000) });
  if (!response.ok) {
    let detail = "";
    try { detail = (await response.json()).error || ""; } catch {}
    throw new Error(response.status === 404
      ? "這首歌目前沒有可用的完整譜面"
      : "外部譜面備援暫時無法使用（HTTP " + response.status + (detail ? " · " + detail : "") + "）");
  }
  const svgText = await response.text();
  if (!svgText || !/<svg\b/i.test(svgText)) throw new Error("外部譜面服務回傳了無效的 SVG");
  return svgText;
}

const SDVX_MUSIC_LIST_URL = "https://sekai-master-db-diff.github.io/sekai-master-db-diff/musics.json";
const SDVX_DIFFICULTY_CODES = {
  easy: "ez", normal: "nm", hard: "hd", expert: "exp", master: "mst", append: "apd"
};
let sdvxMusicOrdinalPromise = null;

// This is the same publishedAt-order mapping used by established PJSK chart-preview
// tooling: sort the JP master music list, then use the 1-based position as sdvx.in's ID.
async function getSdvxMusicOrdinal(jpMusicId) {
  if (!sdvxMusicOrdinalPromise) {
    sdvxMusicOrdinalPromise = fetch(SDVX_MUSIC_LIST_URL, {
      cache: "force-cache",
      signal: createTimeoutSignal(20000)
    }).then(response => {
      if (!response.ok) throw new Error("sdvx.in 歌曲對照資料載入失敗（HTTP " + response.status + "）");
      return response.json();
    }).then(musics => {
      if (!Array.isArray(musics) || !musics.length) throw new Error("日服歌曲清單格式不正確");
      const ordered = musics.map((music, originalIndex) => ({ music, originalIndex }));
      ordered.sort((a, b) => {
        const left = a.music?.publishedAt;
        const right = b.music?.publishedAt;
        if (typeof left === "number" && typeof right === "number" && left !== right) return left - right;
        const leftText = String(left ?? "");
        const rightText = String(right ?? "");
        const compared = leftText.localeCompare(rightText);
        return compared || a.originalIndex - b.originalIndex;
      });
      const byMusicId = new Map();
      ordered.forEach(({ music }, index) => {
        const id = Number(music?.id);
        if (Number.isSafeInteger(id) && id > 0) byMusicId.set(id, index + 1);
      });
      return byMusicId;
    }).catch(error => {
      sdvxMusicOrdinalPromise = null;
      throw error;
    });
  }
  const ordinalByMusicId = await sdvxMusicOrdinalPromise;
  const ordinal = ordinalByMusicId.get(Number(jpMusicId));
  if (!Number.isSafeInteger(ordinal) || ordinal <= 0) {
    throw new Error("找不到這首歌對應的 sdvx.in 譜面編號");
  }
  return ordinal;
}

async function mountSdvxChart(jpMusicId, difficulty, target, requestId) {
  const difficultyCode = SDVX_DIFFICULTY_CODES[difficulty];
  if (!difficultyCode) throw new Error("sdvx.in 不支援這個譜面難度");
  const ordinal = await getSdvxMusicOrdinal(jpMusicId);
  if (requestId !== chartRenderRequest) return false;
  const fileId = String(ordinal).padStart(4, "0");
  const base = "https://sdvx.in/prsk/";
  const urls = [
    base + "bg/" + fileId + "bg.png",
    base + "obj/data" + fileId + difficultyCode + ".png",
    base + "bg/" + fileId + "bar.png"
  ];
  const layers = await Promise.all(urls.map(url => new Promise((resolve, reject) => {
    const image = new Image();
    image.alt = "";
    image.draggable = false;
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("sdvx.in 沒有提供這首歌的 " + difficultyNames[difficulty] + " 譜面圖"));
    image.src = url;
  })));
  if (requestId !== chartRenderRequest) return false;
  const width = layers[0].naturalWidth;
  const height = layers[0].naturalHeight;
  if (!width || !height || layers.some(image => image.naturalWidth !== width || image.naturalHeight !== height)) {
    throw new Error("sdvx.in 譜面圖層尺寸不一致，無法正確合成");
  }
  const stack = document.createElement("div");
  stack.className = "song-chart-image song-chart-sdvx-stack";
  stack.dataset.chartWidth = String(width);
  stack.dataset.chartHeight = String(height);
  stack.dataset.chartRenderMode = "sdvx-in-raster-fallback";
  stack.style.cssText = "position:absolute;left:0;top:0;width:" + width + "px;height:" + height + "px;transform-origin:0 0;will-change:transform;overflow:hidden;background:#fff;";
  layers.forEach(image => {
    image.style.cssText = "position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none;object-fit:fill;pointer-events:none;";
    stack.append(image);
  });
  target.replaceChildren(stack);
  console.info("[PJSK chart]", { renderer: "sdvx.in raster fallback", musicId: jpMusicId, ordinal, difficulty });
  return true;
}

const chartViewportState = {
  scale: 1, fitScale: 1, minScale: 0.08, maxScale: 6,
  x: 0, y: 0, pointers: new Map(), pinchDistance: 0, pinchScale: 1,
  pinchAnchor: null, dragging: false, lastPoint: null, svgWidth: 0, svgHeight: 0
};
function chartViewportElements() {
  return {
    wrap: $("#songChartContentWrap", chartViewerModal),
    content: $("#songChartContent", chartViewerModal),
    svg: $("#songChartContent > .song-chart-image", chartViewerModal),
  };
}
function updateChartViewport() {
  if (!chartViewerModal || chartViewerModal.hidden) return;
  const { svg } = chartViewportElements();
  if (!svg) return;
  const state = chartViewportState;
  // Apply the target transform in the same frame as the input event.
  // No easing/RAF catch-up: wheel and pinch must track the user's fingers.
  svg.style.transform = "translate3d(" + state.x + "px," + state.y + "px,0) scale(" + state.scale + ")";
}
function fitChartToViewport() {
  const { wrap, content, svg } = chartViewportElements();
  if (!wrap || !content || !svg) return;
  const width = Number(svg.dataset.chartWidth) || svg.naturalWidth;
  const height = Number(svg.dataset.chartHeight) || svg.naturalHeight;
  if (!width || !height) return;
  chartViewportState.svgWidth = width;
  chartViewportState.svgHeight = height;
  const availableWidth = Math.max(80, wrap.clientWidth - 24);
  const fitScale = Math.min(1, availableWidth / width);
  chartViewportState.fitScale = fitScale;
  chartViewportState.minScale = Math.min(0.08, fitScale);
  chartViewportState.maxScale = 6;
  chartViewportState.scale = fitScale;
  chartViewportState.x = (wrap.clientWidth - width * fitScale) / 2;
  chartViewportState.y = Math.max(12, (wrap.clientHeight - height * fitScale) / 2);
  content.style.width = "100%";
  content.style.height = "100%";
  content.style.position = "relative";
  content.style.overflow = "visible";
  content.style.minWidth = "0";
  content.style.minHeight = "0";
  updateChartViewport();
}
function zoomChartAt(nextScale, clientX, clientY) {
  const { wrap } = chartViewportElements();
  if (!wrap || !chartViewportState.svgWidth) return;
  const rect = wrap.getBoundingClientRect();
  const px = clientX == null ? wrap.clientWidth / 2 : clientX - rect.left;
  const py = clientY == null ? wrap.clientHeight / 2 : clientY - rect.top;
  const oldScale = chartViewportState.scale;
  const scale = Math.max(chartViewportState.minScale, Math.min(chartViewportState.maxScale, nextScale));
  const anchorX = Math.max(0, Math.min(chartViewportState.svgWidth, (px - chartViewportState.x) / oldScale));
  const anchorY = Math.max(0, Math.min(chartViewportState.svgHeight, (py - chartViewportState.y) / oldScale));
  chartViewportState.x = px - anchorX * scale;
  chartViewportState.y = py - anchorY * scale;
  chartViewportState.scale = scale;
  updateChartViewport();
}
function setupChartViewport() {
  if (!chartViewerModal) return;
  const { wrap } = chartViewportElements();
  if (!wrap || wrap.dataset.zoomReady === "true") return;
  wrap.dataset.zoomReady = "true";
  wrap.addEventListener("wheel", event => {
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? wrap.clientHeight : 1;
    const delta = Math.max(-240, Math.min(240, event.deltaY * unit));
    zoomChartAt(chartViewportState.scale * Math.exp(-delta * 0.0015), event.clientX, event.clientY);
  }, { passive: false });
  wrap.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = wrap.getBoundingClientRect();
        event.preventDefault();
    wrap.setPointerCapture?.(event.pointerId);
    chartViewportState.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (chartViewportState.pointers.size === 1) {
      chartViewportState.dragging = true;
      chartViewportState.lastPoint = { x: event.clientX, y: event.clientY };
    } else if (chartViewportState.pointers.size === 2) {
      const points = [...chartViewportState.pointers.values()];
      chartViewportState.pinchDistance = Math.max(1, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y));
      chartViewportState.pinchScale = chartViewportState.scale;
      const midpoint = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      chartViewportState.pinchAnchor = {
        x: Math.max(0, Math.min(chartViewportState.svgWidth, (midpoint.x - rect.left - chartViewportState.x) / chartViewportState.scale)),
        y: Math.max(0, Math.min(chartViewportState.svgHeight, (midpoint.y - rect.top - chartViewportState.y) / chartViewportState.scale))
      };
    }
  });
  wrap.addEventListener("pointermove", event => {
    if (!chartViewportState.pointers.has(event.pointerId)) return;
    event.preventDefault();
    chartViewportState.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (chartViewportState.pointers.size >= 2) {
      const points = [...chartViewportState.pointers.values()];
      const distance = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
      const midpoint = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      const anchor = chartViewportState.pinchAnchor;
      if (anchor && chartViewportState.pinchDistance > 0) {
        const scale = Math.max(chartViewportState.minScale, Math.min(chartViewportState.maxScale,
          chartViewportState.pinchScale * distance / chartViewportState.pinchDistance));
        chartViewportState.scale = scale;
        const rect = wrap.getBoundingClientRect();
        chartViewportState.x = midpoint.x - rect.left - anchor.x * scale;
        chartViewportState.y = midpoint.y - rect.top - anchor.y * scale;
        updateChartViewport();
      }
      return;
    }
    if (chartViewportState.dragging && chartViewportState.lastPoint) {
      chartViewportState.x += event.clientX - chartViewportState.lastPoint.x;
      chartViewportState.y += event.clientY - chartViewportState.lastPoint.y;
      chartViewportState.lastPoint = { x: event.clientX, y: event.clientY };
      updateChartViewport();
    }
  });
  const endPointer = event => {
    chartViewportState.pointers.delete(event.pointerId);
    const points = [...chartViewportState.pointers.values()];
    if (points.length >= 2) {
      chartViewportState.pinchDistance = Math.max(1, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y));
      chartViewportState.pinchScale = chartViewportState.scale;
      const rect = wrap.getBoundingClientRect();
      const midpoint = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      chartViewportState.pinchAnchor = {
        x: Math.max(0, Math.min(chartViewportState.svgWidth, (midpoint.x - rect.left - chartViewportState.x) / chartViewportState.scale)),
        y: Math.max(0, Math.min(chartViewportState.svgHeight, (midpoint.y - rect.top - chartViewportState.y) / chartViewportState.scale))
      };
      chartViewportState.dragging = false;
    } else {
      chartViewportState.pinchDistance = 0; chartViewportState.pinchAnchor = null;
      chartViewportState.dragging = points.length === 1;
      chartViewportState.lastPoint = points[0] || null;
    }
  };
  wrap.addEventListener("pointerup", endPointer);
  wrap.addEventListener("pointercancel", endPointer);
  window.addEventListener("resize", () => {
    if (!chartViewerModal || chartViewerModal.hidden) return;
    if (Math.abs(chartViewportState.scale - chartViewportState.fitScale) < 0.015) requestAnimationFrame(fitChartToViewport);
  });
}

function ensureChartViewerModal() {
  if (chartViewerModal) return chartViewerModal;
  chartViewerModal = document.createElement("div");
  chartViewerModal.className = "song-chart-modal";
  chartViewerModal.hidden = true;
  chartViewerModal.innerHTML =
    '<section class="song-chart-dialog" role="dialog" aria-modal="true" aria-label="歌曲譜面">' +
      '<button class="song-chart-exit" type="button" aria-label="退出譜面" title="退出譜面">×</button>' +
      '<div class="song-chart-content-wrap" id="songChartContentWrap">' +
        '<div class="song-chart-loading" id="songChartLoading">正在載入譜面…</div>' +
        '<div class="song-chart-content" id="songChartContent" hidden></div>' +
      '</div>' +
    '</section>';
  document.body.append(chartViewerModal);
  $(".song-chart-exit", chartViewerModal).addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    closeChartViewer();
  });
  setupChartViewport();
  chartViewerModal.addEventListener("click", event => {
    if (event.target === chartViewerModal) closeChartViewer();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && chartViewerModal && !chartViewerModal.hidden) closeChartViewer();
  });
  return chartViewerModal;
}
let chartCloseTimer = 0;
let chartCloseListener = null;
function clearChartCloseState() {
  if (chartCloseTimer) clearTimeout(chartCloseTimer);
  chartCloseTimer = 0;
  if (chartViewerModal && chartCloseListener) chartViewerModal.removeEventListener("animationend", chartCloseListener);
  chartCloseListener = null;
}
function closeChartViewer() {
  if (!chartViewerModal || chartViewerModal.hidden || chartViewerModal.classList.contains("is-closing")) return;
  chartRenderRequest += 1;
  document.body.classList.remove("song-chart-open");
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true; clearChartCloseState();
    if (!chartViewerModal) return;
    chartViewerModal.hidden = true;
    chartViewerModal.classList.remove("is-closing", "is-opening");
    $("#songChartContent", chartViewerModal).replaceChildren();
    if (chartSvgObjectUrl) URL.revokeObjectURL(chartSvgObjectUrl);
    chartSvgObjectUrl = null;
  };
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return finish();
  chartViewerModal.classList.remove("is-opening");
  chartViewerModal.classList.add("is-closing");
  chartCloseListener = event => { if (event.target === chartViewerModal && event.animationName === "ui-backdrop-out") finish(); };
  chartViewerModal.addEventListener("animationend", chartCloseListener);
  chartCloseTimer = window.setTimeout(finish, 600);
}

// Fetch the selected server's official SUS chart and render it into one
// complete SVG before sanitizing and mounting the finished chart image.
async function mountChartSvg(svgText, target, requestId, renderMode = "sus-to-svg-complete-chart") {
  const allowedHosts = new Set([
    "raw.githubusercontent.com", "asset3.pjsekai.moe", "storage.sekai.best",
    "storage.pjsk.moe", "storage.exmeaning.com", "charts-new.unipjsk.com",
    "viewer.unipjsk.com", "pjsk.moe"
  ]);
  let safeSvg = String(svgText || "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject\s*>/gi, "")
    .replace(/\s+on[a-z][\w:-]*\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  safeSvg = safeSvg.replace(/\s+(href|xlink:href)\s*=\s*(["'])(.*?)\2/gi, (attribute, name, quote, rawValue) => {
    const value = rawValue.trim();
    if (value.startsWith("#") || /^data:image\/(?:png|jpeg|webp|gif|svg\+xml);/i.test(value)) return attribute;
    try {
      const url = new URL(value, location.href);
      return url.protocol === "https:" && allowedHosts.has(url.hostname) ? attribute : "";
    } catch { return ""; }
  });
  if (requestId !== chartRenderRequest) return false;
  const parsed = new DOMParser().parseFromString(safeSvg, "image/svg+xml");
  const root = parsed.documentElement;
  if (!root || root.localName !== "svg" || parsed.querySelector("parsererror")) throw new Error("外部譜面 SVG 格式不正確");
  const viewBox = (root.getAttribute("viewBox") || "").trim().split(/[ ,]+/).map(Number);
  const width = Number.parseFloat(root.getAttribute("width")) || viewBox[2] || 0;
  const height = Number.parseFloat(root.getAttribute("height")) || viewBox[3] || 0;
  if (!width || !height) throw new Error("外部譜面 SVG 缺少有效尺寸");
  if (!root.hasAttribute("viewBox")) root.setAttribute("viewBox", [0, 0, width, height].join(" "));
  root.querySelectorAll("image").forEach(node => {
    const href = node.getAttribute("href") || node.getAttributeNS("http://www.w3.org/1999/xlink", "href") || "";
    if (/chara_rip/i.test(href)) node.remove();
  });
  const remoteUrls = new Set([...root.querySelectorAll("image")]
    .map(node => node.getAttribute("href") || node.getAttributeNS("http://www.w3.org/1999/xlink", "href") || "")
    .filter(url => /^https:\/\//i.test(url)));
  const assets = await Promise.all([...remoteUrls].map(async url => {
    let data = chartSpriteDataUrlCache.get(url);
    if (!data) {
      const response = await fetch(url, { mode: "cors", cache: "force-cache", signal: createTimeoutSignal(15000) });
      if (!response.ok) throw new Error("譜面音符素材載入失敗（HTTP " + response.status + "）");
      const blob = await response.blob();
      data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error || new Error("音符素材讀取失敗"));
        reader.readAsDataURL(blob);
      });
      chartSpriteDataUrlCache.set(url, data);
    }
    return { url, data };
  }));
  if (requestId !== chartRenderRequest) return false;
  for (const asset of assets) {
    root.querySelectorAll("image").forEach(node => {
      const href = node.getAttribute("href") || node.getAttributeNS("http://www.w3.org/1999/xlink", "href");
      if (href === asset.url) {
        node.setAttribute("href", asset.data);
        node.removeAttributeNS("http://www.w3.org/1999/xlink", "href");
      }
    });
  }
  const svgUrl = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], {
    type: "image/svg+xml;charset=utf-8"
  }));
  const image = new Image();
  image.className = "song-chart-image";
  image.alt = "完整歌曲譜面";
  image.draggable = false;
  image.decoding = "async";
  image.dataset.chartWidth = String(width);
  image.dataset.chartHeight = String(height);
  image.dataset.chartRenderMode = renderMode;
  image.src = svgUrl;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(svgUrl);
    throw new Error("外部完整譜面 SVG 無法解碼");
  }
  if (requestId !== chartRenderRequest) {
    URL.revokeObjectURL(svgUrl);
    return false;
  }
  if (chartSvgObjectUrl) URL.revokeObjectURL(chartSvgObjectUrl);
  chartSvgObjectUrl = svgUrl;
  image.style.cssText = "position:absolute;left:0;top:0;display:block;width:" + width + "px;height:" + height + "px;max-width:none;transform-origin:0 0;will-change:transform;user-select:none;-webkit-user-drag:none;";
  target.replaceChildren(image);
  console.info("[PJSK chart]", { renderer: "SUS to SVG", width, height, embeddedSprites: assets.length });
  return true;
}
async function openChartViewer(song, chart) {
  const modal = ensureChartViewerModal();
  clearChartCloseState();
  const requestId = ++chartRenderRequest;
  const loading = $("#songChartLoading", modal);
  const content = $("#songChartContent", modal);
  const difficulty = String(chart.musicDifficulty || "").toLowerCase();
  if (!difficultyNames[difficulty]) return window.PJSEKAI?.toast("這個難度目前沒有可用的譜面資料");
  content.hidden = true;
  content.replaceChildren();
  if (chartSvgObjectUrl) URL.revokeObjectURL(chartSvgObjectUrl);
  chartSvgObjectUrl = null;
  loading.hidden = false;
  loading.textContent = "正在取得完整譜面…";
  modal.classList.remove("is-closing", "is-opening");
  modal.hidden = false;
  document.body.classList.add("song-chart-open");
  if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    void modal.offsetWidth;
    modal.classList.add("is-opening");
    modal.addEventListener("animationend", event => {
      if (event.target === modal && event.animationName === "ui-backdrop-in") modal.classList.remove("is-opening");
    }, { once: true });
  }
  try {
    const region = $("#songRegion").value;
    const regionalMusicId = Number(song.id);
    if (!Number.isSafeInteger(regionalMusicId) || regionalMusicId <= 0) {
      throw new Error("這首歌缺少有效的本服歌曲 ID");
    }
    let jpMusicId = region === "jp" ? regionalMusicId : null;
    if (region !== "jp" && song.assetbundleName) {
      if (!state.searchAliasesReady) await loadSongSearchAliases();
      jpMusicId = state.jpMusicIdByBundle.get(String(song.assetbundleName).trim()) || null;
    }

    let mounted = false;
    try {
      const susText = await fetchChartSus(region, regionalMusicId, difficulty, jpMusicId);
      if (requestId !== chartRenderRequest) return;
      loading.textContent = "正在解析並繪製完整譜面…";
      const svgText = await renderSusChartSvg(susText, song, chart, difficulty);
      if (requestId !== chartRenderRequest) return;
      loading.textContent = "正在載入完整譜面圖像…";
      mounted = await mountChartSvg(svgText, content, requestId, "sus-to-svg-complete-chart");
      if (!mounted || requestId !== chartRenderRequest) return;
    } catch (susError) {
      if (requestId !== chartRenderRequest) return;
      if (!jpMusicId) throw susError;
      loading.textContent = "本服 SUS 譜面或音符素材無法使用，正在嘗試日服 SVG 備援…";
      try {
        const fallbackSvg = await fetchChartSvg(jpMusicId, difficulty);
        if (requestId !== chartRenderRequest) return;
        mounted = await mountChartSvg(fallbackSvg, content, requestId, "moesekai-svg-fallback");
      } catch (svgFallbackError) {
        if (requestId !== chartRenderRequest) return;
        loading.textContent = "日服 SVG 備援無法使用，正在改用 sdvx.in 譜面資料…";
        mounted = await mountSdvxChart(jpMusicId, difficulty, content, requestId);
      }
      if (!mounted || requestId !== chartRenderRequest) return;
    }
    content.hidden = false;
    loading.hidden = true;
    requestAnimationFrame(fitChartToViewport);
  } catch (error) {
    if (requestId !== chartRenderRequest) return;
    loading.hidden = false;
    loading.textContent = error?.message || "完整譜面載入失敗，請稍後再試。";
  }
}

function indexCharts(charts) {
  const grouped = new Map();
  for (const chart of charts) {
    const key = Number(chart.musicId);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(chart);
  }
  const order = ["easy", "normal", "hard", "expert", "master", "append"];
  for (const entries of grouped.values()) entries.sort((a, b) => order.indexOf(a.musicDifficulty) - order.indexOf(b.musicDifficulty));
  state.chartsBySong = grouped;
}
function updateOverview() {
  $("#songTotal").textContent = state.songs.length.toLocaleString("zh-TW");
  $("#songFavoriteTotal").textContent = state.favorites.size.toLocaleString("zh-TW");
  $("#songPlaylistTotal").textContent = state.playlists.length.toLocaleString("zh-TW");
}
const SONG_SEARCH_VARIANTS = {
  "樱":"桜","买":"買","乐":"楽","发":"発","气":"気","图":"図","关":"関","变":"変","铁":"鉄","广":"広","实":"実","对":"対","龙":"竜","战":"戦","边":"辺","泽":"沢","丰":"豊","压":"圧","处":"処","传":"伝","转":"転","续":"続","读":"読","卖":"売","浓":"濃","驿":"駅","剑":"剣","艺":"芸","证":"証","团":"団","权":"権","恶":"悪","从":"従","两":"両","专":"専","险":"険","随":"随","恋":"恋","泪":"涙","丝":"糸","经":"経","济":"済","净":"浄","滨":"浜","圆":"円","价":"価","齿":"歯","颜":"顔","欢":"歓","岁":"歳","绿":"緑",
  "櫻":"桜","樂":"楽","國":"国","學":"学","體":"体","會":"会","發":"発","氣":"気","圖":"図","關":"関","應":"応","變":"変","鐵":"鉄","廣":"広","點":"点","實":"実","對":"対","來":"来","萬":"万","與":"与","龍":"竜","戰":"戦","聲":"声","邊":"辺","澤":"沢","豐":"豊","壓":"圧","寫":"写","畫":"画","處":"処","傳":"伝","轉":"転","續":"続","讀":"読","賣":"売","驛":"駅","劍":"剣","藝":"芸","證":"証","團":"団","權":"権","惡":"悪","從":"従","區":"区","兩":"両","參":"参","專":"専","舊":"旧","號":"号","醫":"医","險":"険","隨":"随","戀":"恋","淚":"涙","絲":"糸","經":"経","濟":"済","濃":"濃","淨":"浄","濱":"浜","圓":"円","價":"価","齒":"歯","顏":"顔","歡":"歓","歲":"歳","麵":"麺","黃":"黄","黑":"黒","靑":"青","綠":"緑"
};
function normalizeSongSearchText(value) {
  return String(value || "").normalize("NFKC").toLocaleLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, "")
    .replace(/[\u3400-\u9fff]/g, char => SONG_SEARCH_VARIANTS[char] || char);
}
let songSearchAliasPromise = null;
let songSearchAliasRetryAfter = 0;
async function loadSongSearchAliases() {
  if (state.searchAliasesReady) return true;
  if (songSearchAliasPromise) return songSearchAliasPromise;
  if (Date.now() < songSearchAliasRetryAfter) return false;
  songSearchAliasPromise = (async () => {
    const regions = Object.keys(DATA_REPOS);
    // Purge every legacy title-index cache before reading the official-only index.
    await legacySongCacheCleanupPromise;
    const cached = await readSongCache("search-aliases-v7");
    let catalogues = null;
    const hasAllRegions = items => Array.isArray(items) &&
      new Set(items.map(item => item?.region)).size === regions.length &&
      regions.every(region => items.some(item => item?.region === region && Array.isArray(item.songs)));
    if (cached && hasAllRegions(cached.songs) &&
        Date.now() - Number(cached.savedAt || 0) < SONG_CACHE_TTL) {
      catalogues = cached.songs;
    } else {
      // Cross-server matching is only reliable when every official regional
      // catalogue is present. Never mark a partial index as ready.
      catalogues = await Promise.all(regions.map(async region => {
        const response = await fetch("https://sekai-world.github.io/" + DATA_REPOS[region] + "/musics.json", {
          cache: "force-cache", signal: createTimeoutSignal(15000)
        });
        if (!response.ok) throw new Error(REGION_NAMES[region] + "遊戲歌曲資料暫時無法載入");
        const songs = await response.json();
        if (!Array.isArray(songs)) throw new Error(REGION_NAMES[region] + "遊戲歌曲資料格式不正確");
        return { region, songs };
      }));
      await writeSongCache("search-aliases-v7", catalogues, []);
    }
    const regionalIndex = buildRegionalSongTitleIndex(catalogues);
    const aliases = new Map();
    const jpMusicIdByBundle = new Map();
    for (const [bundle, entry] of regionalIndex) {
      const values = new Set();
      for (const value of entry.aliases) {
        const normalized = normalizeSongSearchText(value);
        if (normalized) values.add(normalized);
      }
      aliases.set(bundle, values);
      if (entry.jpMusicId != null) jpMusicIdByBundle.set(bundle, entry.jpMusicId);
    }
    state.jpMusicIdByBundle = jpMusicIdByBundle;
    state.regionalNamesByBundle = regionalIndex;
    state.searchAliasesByBundle = aliases;
    state.searchAliasesReady = true;
    return true;
  })().catch(error => {
    console.warn("[PJSK song search] five-server game-title index unavailable:", error);
    songSearchAliasRetryAfter = Date.now() + 30000;
    return false;
  }).finally(() => { songSearchAliasPromise = null; });
  return songSearchAliasPromise;
}
function visibleSongs() {
  const query = normalizeSongSearchText($("#songSearch").value.trim());
  const difficulty = $("#songDifficulty").value;
  const levelRange = $("#songLevel").value;
  const [minLevel, maxLevel] = levelRange ? levelRange.split("-").map(Number) : [0, 99];
  const matchingLevels = new Map();
  let list = state.songs.filter((song) => {
    const charts = getCharts(song.id);
    const matchingCharts = charts.filter((chart) =>
      (!difficulty || chart.musicDifficulty === difficulty) &&
      (!levelRange || (Number(chart.playLevel) >= minLevel && Number(chart.playLevel) <= maxLevel))
    );
    const titleAliases = state.searchAliasesByBundle.get(String(song.assetbundleName || "").trim());
    // The selected server's translation stays searchable even if the five-server index fails to load.
    const searchableFields = [song.title, song.pronunciation, song.lyricist, song.composer, song.arranger, ...gameTranslations(song)].map(normalizeSongSearchText);
    const matchesQuery = !query || searchableFields.some(value => value.includes(query)) || [...(titleAliases || [])].some(value => value.includes(query));
    if (matchingCharts.length) matchingLevels.set(Number(song.id), Math.max(...matchingCharts.map(chart => Number(chart.playLevel) || 0)));
    const matchesDifficulty = !difficulty || charts.some((chart) => chart.musicDifficulty === difficulty);
    const matchesLevel = matchingCharts.length > 0;
    const matchesFavorite = state.filter !== "favorites" || state.favorites.has(song.id);
    const matchesPlaylist = !state.playlistFilterIds || state.playlistFilterIds.has(Number(song.id));
    return matchesQuery && matchesDifficulty && matchesLevel && matchesFavorite && matchesPlaylist;
  });
  const sort = $("#songSort").value;
  if (sort === "newest") list.sort((a, b) => (Number(b.publishedAt) || 0) - (Number(a.publishedAt) || 0) || songTitleCollator.compare(a.title, b.title));
  else if (sort === "level-desc" || sort === "level-asc") {
    const direction = sort === "level-desc" ? -1 : 1;
    list.sort((a, b) => direction * ((matchingLevels.get(Number(a.id)) || 0) - (matchingLevels.get(Number(b.id)) || 0)) || songTitleCollator.compare(a.title, b.title) || Number(a.id) - Number(b.id));
  } else list.sort((a, b) => songTitleCollator.compare(a.title, b.title));
  if (state.randomId !== null) list = list.filter(song => Number(song.id) === state.randomId);
  return list;
}
const MV_DATABASE_URL = "https://raw.githubusercontent.com/aed424904/pjsk-2dmv-database/main/output/database_v2.json";
const MV_DURATION_DIRECTORY_URL = "https://api.github.com/repos/aed424904/pjsk-2dmv-database/contents/fetch_youtube_playlist?ref=main";
async function loadMvDurationSources(signal) {
  const response = await fetch(MV_DURATION_DIRECTORY_URL, { cache: "no-cache", signal });
  if (!response.ok) throw new Error("MV 時長檔案清單暫時無法載入");
  const files = await response.json();
  if (!Array.isArray(files)) throw new Error("MV 時長檔案清單格式不正確");
  const selected = ["playlist_official_2dmv_", "playlist_commissioned_original_mv_"]
    .map(prefix => files.filter(file => file?.type === "file" && file.name?.startsWith(prefix) && file.name.endsWith(".json")).sort((a,b) => b.name.localeCompare(a.name))[0]).filter(Boolean);
  return Promise.allSettled(selected.map(async file => {
    const result = await fetch(file.download_url, { cache: "force-cache", signal });
    if (!result.ok) throw new Error("MV 時長資料暫時無法載入");
    return result.json();
  }));
}
const mvLoadPromises = new Map();
function normalizeMvUrl(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0] || "";
      return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? "https://www.youtube.com/watch?v=" + id : null;
    }
    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) {
      const id = url.searchParams.get("v") || "";
      return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? "https://www.youtube.com/watch?v=" + id : null;
    }
    if (host === "nico.ms") return /^\/[A-Za-z0-9]+$/.test(url.pathname) ? "https://nico.ms" + url.pathname : null;
    if (host === "www.nicovideo.jp" || host === "nicovideo.jp") {
      return /^\/watch\/[A-Za-z0-9]+$/.test(url.pathname) ? "https://www.nicovideo.jp" + url.pathname : null;
    }
  } catch {}
  return null;
}
function formatMvDuration(seconds) {
  const total = Math.floor(Number(seconds));
  if (!Number.isFinite(total) || total <= 0) return "";
  return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
}
function getYoutubeVideoId(value) {
  const normalized = normalizeMvUrl(value);
  if (!normalized) return "";
  try { return new URL(normalized).searchParams.get("v") || ""; }
  catch { return ""; }
}
function addMvEntry(grouped, songId, video) {
  if (!Number.isInteger(songId) || !video?.url) return;
  const existing = grouped.get(songId) || [];
  if (!existing.some((item) => item.url === video.url)) existing.push(video);
  grouped.set(songId, existing);
}
async function loadMvDatabase(region = $("#songRegion").value) {
  if (mvLoadPromises.has(region)) {
    const cached = await mvLoadPromises.get(region);
    if (region === $("#songRegion").value) {
      if (cached instanceof Map) {
        state.mvBySong = cached;
        state.mvDataLoaded = true;
        state.mvLoadError = "";
        if (songsLoaded) renderSongs();
      } else {
        state.mvDataLoaded = false;
      }
    }
    return cached instanceof Map ? cached.size : 0;
  }
  const task = (async () => {
    const grouped = new Map();
    const repo = DATA_REPOS[region] || DATA_REPOS.tw;
    const dataRoot = "https://sekai-world.github.io/" + repo;
    const mvSignal = createTimeoutSignal(15000);
    const [mainResults, durationResults] = await Promise.all([
      Promise.allSettled([
        fetch(MV_DATABASE_URL, { cache: "force-cache", signal: mvSignal }).then(response => { if (!response.ok) throw new Error("2DMV 資料來源暫時無法連線"); return response.json(); }),
        fetch(dataRoot + "/musicOriginals.json", { cache: "force-cache", signal: mvSignal }).then(response => { if (!response.ok) throw new Error("官方歌曲原曲資料暫時無法連線"); return response.json(); }),
      ]),
      loadMvDurationSources(createTimeoutSignal(5000)).catch(() => []),
    ]);
    const [playlistResult, originalsResult] = mainResults;
    const playlistAvailable = playlistResult.status === "fulfilled" && Array.isArray(playlistResult.value?.songs);
    const originalsAvailable = originalsResult.status === "fulfilled" && Array.isArray(originalsResult.value);
    if (!playlistAvailable && !originalsAvailable) throw new Error("MV 影片索引與官方原曲資料都無法載入");
    const durationByVideoId = new Map();
    for (const result of durationResults) {
      if (result.status !== "fulfilled" || !Array.isArray(result.value?.videos)) continue;
      for (const video of result.value.videos) {
        const seconds = Number(video.duration);
        if (video.videoId && Number.isFinite(seconds) && seconds > 0) {
          durationByVideoId.set(video.videoId, seconds);
        }
      }
    }
    if (playlistResult.status === "fulfilled" && Array.isArray(playlistResult.value?.songs)) {
      for (const entry of playlistResult.value.songs) {
        const jpSongId = Number(entry.sekaiMusicId);
        if (!Number.isSafeInteger(jpSongId) || jpSongId <= 0 || !Array.isArray(entry.videos)) continue;
        // Keep community MV records under their JP music IDs. The renderer joins
        // those IDs to the selected server's local ID through assetbundleName.
        const songId = jpSongId;
        for (const video of entry.videos) {
          if (!["official_2dmv", "original_mv"].includes(video.type)) continue;
          const url = normalizeMvUrl(video.url || (video.videoId ? "https://youtu.be/" + video.videoId : ""));
          if (!url) continue;
          const videoId = video.videoId || getYoutubeVideoId(url);
          addMvEntry(grouped, songId, {
            type: video.type, version: video.version, title: video.title || "",
            url, videoId, duration: durationByVideoId.get(videoId) || null,
            source: "community-video-index",
          });
        }
      }
    }
    if (originalsResult.status === "fulfilled" && Array.isArray(originalsResult.value)) {
      for (const entry of originalsResult.value) {
        const songId = Number(entry.musicId);
        const url = normalizeMvUrl(entry.videoLink);
        if (!Number.isInteger(songId) || !url) continue;
        const videoId = getYoutubeVideoId(url);
        addMvEntry(grouped, songId, {
          type: "original_mv", version: { label: "原曲 MV" }, title: "",
          url, videoId, duration: durationByVideoId.get(videoId) || null,
          source: "official-master-data",
        });
      }
    }
    if (region !== $("#songRegion").value) return grouped;
    state.mvBySong = grouped;
    state.mvDataLoaded = true;
    state.mvLoadError = "";
    if (songsLoaded) renderSongs();
    return grouped;
  })().catch((error) => {
    if (region === $("#songRegion").value) {
      state.mvDataLoaded = false;
      state.mvLoadError = error?.message || "MV 資料暫時無法載入";
      if (songsLoaded) renderSongs();
    }
    mvLoadPromises.delete(region);
    return null;
  });
  mvLoadPromises.set(region, task);
  return task;
}
function getSongMvVideos(song) {
  const localVideos = state.mvBySong.get(Number(song.id)) || [];
  const jpMusicId = state.jpMusicIdByBundle.get(String(song.assetbundleName || "").trim());
  const jpVideos = jpMusicId ? state.mvBySong.get(Number(jpMusicId)) || [] : [];
  return [...new Map([...localVideos, ...jpVideos].map(video => [video.url, video])).values()];
}
function renderSongMv(song) {
  const videos = getSongMvVideos(song);
  if (!videos.length && !state.mvDataLoaded) {
    return state.mvLoadError
      ? '<div class="song-mv-section"><span class="song-mv-unavailable">MV 資料載入失敗</span><button type="button" class="song-mv-retry" data-action="mv-retry">重新載入</button></div>'
      : '<div class="song-mv-section"><span class="song-mv-unavailable">正在載入 MV 資料……</span></div>';
  }
  if (!videos.length) return '<div class="song-mv-section"><span class="song-mv-unavailable">尚未找到可用的 MV 連結</span></div>';
  const links = videos.map((video) => {
    const url = normalizeMvUrl(video.url);
    if (!url) return "";
    const label = video.version?.label || (video.type === "original_mv" ? "原曲 MV" : "遊戲 MV");
    const typeLabel = video.type === "original_mv" ? "本家" : "遊戲 MV";
    const title = video.title || song.title;
    const duration = formatMvDuration(video.duration);
    const detail = duration ? typeLabel + " · " + duration : typeLabel;
    return '<a class="song-mv-version" href="' + escapeHTML(url) + '" target="_blank" rel="noopener noreferrer" aria-label="觀看 ' + escapeHTML(title) + '（' + escapeHTML(label) + (duration ? "，" + duration : "") + '）">' + escapeHTML(label) + '<small>' + escapeHTML(detail) + '</small></a>';
  }).filter(Boolean).join("");
  if (!links) return '<div class="song-mv-section"><span class="song-mv-unavailable">尚未找到可用的 MV 連結</span></div>';
  return '<div class="song-mv-section"><div class="song-mv-versions">' + links + '</div></div>';
}

function renderSongs() {
  const songs = visibleSongs();
  const visibleBatch = songs.slice(0, renderedSongLimit);
  const region = $("#songRegion").value;
  $("#songList").innerHTML = visibleBatch.map((song) => {
    const allCharts = getCharts(song.id);
    const levelRange = $("#songLevel").value;
    const difficulty = $("#songDifficulty").value;
    const [minLevel, maxLevel] = levelRange ? levelRange.split("-").map(Number) : [0, 99];
    const charts = allCharts.filter((chart) =>
      (!difficulty || chart.musicDifficulty === difficulty) &&
      (!levelRange || (Number(chart.playLevel) >= minLevel && Number(chart.playLevel) <= maxLevel))
    );
    const chartMarkup = charts.map((chart) => {
      const difficulty = String(chart.musicDifficulty || "").toLowerCase();
      return '<button type="button" class="song-difficulty difficulty-' + escapeHTML(difficulty) + '" data-action="chart" data-chart-difficulty="' + escapeHTML(difficulty) + '" aria-label="開啟 ' + escapeHTML(difficultyNames[difficulty] || difficulty) + ' ' + escapeHTML(chart.playLevel) + '">' + escapeHTML(difficultyNames[difficulty] || difficulty.toUpperCase()) + ' <strong>' + escapeHTML(chart.playLevel) + '</strong></button>';
    }).join("");
    const songVideos = getSongMvVideos(song);
    const primaryMv = songVideos.find((video) => video.type === "official_2dmv" && formatMvDuration(video.duration)) || songVideos.find((video) => formatMvDuration(video.duration));
    const duration = formatMvDuration(primaryMv?.duration);
    const meta = (song.composer || song.lyricist || "作曲者未提供") + (duration ? "　MV " + duration : "");
    const counterpart = songNameCounterpart(song, region, state.regionalNamesByBundle.get(String(song.assetbundleName || "").trim()));
    // translate="no" keeps the interface translator from rewriting official game names.
    const counterpartMarkup = counterpart
      ? '<div class="song-card-meta song-card-counterpart"><span class="song-card-counterpart-label">' + escapeHTML(counterpart.label) + '</span><span class="notranslate" translate="no" lang="' + escapeHTML(counterpart.lang) + '">' + escapeHTML(counterpart.text) + '</span></div>'
      : "";
    return '<article class="song-card" data-song-id="' + song.id + '">' +
      '<div class="song-card-head"><div><h3 class="notranslate" translate="no">' + escapeHTML(song.title) + '</h3>' + counterpartMarkup + '<div class="song-card-meta">' + escapeHTML(meta) + '</div></div>' +
      '<button class="song-favorite" type="button" data-action="favorite" aria-pressed="' + state.favorites.has(song.id) + '">' + (state.favorites.has(song.id) ? "已收藏" : "收藏") + '</button></div>' + renderSongMv(song) +
      '<div class="song-difficulties">' + chartMarkup + '</div>' +
      '<div class="song-playlist-controls"><select class="song-playlist-target" data-role="playlist-target" aria-label="選擇歌單">' + state.playlists.map((playlist, index) => '<option value="' + index + '">' + escapeHTML(playlist.name) + '</option>').join("") + '</select>' + '<button class="song-playlist-add" type="button" data-action="playlist-add">加入歌單</button></div></article>';
  }).join("");
  $("#songEmpty").hidden = songs.length > 0;
  if (!loadMoreButton) {
    loadMoreButton = document.createElement("button");
    loadMoreButton.type = "button";
    loadMoreButton.className = "song-load-more";
    loadMoreButton.addEventListener("click", () => {
      renderedSongLimit += SONGS_PER_RENDER;
      renderSongs();
    });
    $("#songList").insertAdjacentElement("afterend", loadMoreButton);
  }
  const remaining = Math.max(0, songs.length - visibleBatch.length);
  loadMoreButton.hidden = remaining === 0;
  loadMoreButton.textContent = remaining ? "載入更多歌曲（還有 " + remaining.toLocaleString("zh-TW") + " 首）" : "";
  $("#songDataStatus").textContent = "顯示 " + visibleBatch.length.toLocaleString("zh-TW") + " / " + songs.length.toLocaleString("zh-TW") + " 首歌曲 伺服器 " + (REGION_NAMES[$("#songRegion").value] || REGION_NAMES.tw) + (state.mvLoadError ? " · MV 資料載入失敗，可重試" : "");
  updateOverview();
  renderPlaylists();
}
function renderPlaylists() {
  $("#songPlaylistList").innerHTML = state.playlists.map((playlist, index) =>
    '<article class="song-playlist"><strong>' + escapeHTML(playlist.name) + '</strong><small>' + playlist.songIds.length + ' 首歌曲</small><div class="song-playlist-actions"><button type="button" data-playlist-action="view" data-playlist-index="' + index + '">查看歌單</button><button type="button" data-playlist-action="share" data-playlist-index="' + index + '">分享歌單</button><button type="button" data-playlist-action="remove" data-playlist-index="' + index + '">刪除歌單</button></div></article>'
  ).join("") || '<div class="songs-empty">尚未建立歌單</div>';
}
function syncSongFilterButtons() {
  const activeButtonId = state.randomId !== null
    ? "songRandom"
    : state.filter === "favorites"
      ? "songShowFavorites"
      : state.filter === "all"
        ? "songShowAll"
        : null;
  ["songShowAll", "songShowFavorites", "songRandom"].forEach((id) => {
    $("#" + id).classList.toggle("active", id === activeButtonId);
  });
}
function setFilter(filter) {
  renderedSongLimit = SONGS_PER_RENDER;
  state.filter = filter;
  state.randomId = null;
  state.playlistFilterIds = null;
  syncSongFilterButtons();
  saveSongView();
  renderSongs();
}
function applySongCatalogue(songs, charts, { applyShared = true } = {}) {
  state.songs = songs.filter(song => song && song.title && !song.isFullLength && !isRemovedSong(song) &&
    isValidSongId(song.id) && isValidPublishedAt(song.publishedAt));
  const availableSongIds = new Set(state.songs.map((song) => Number(song.id)));
  state.difficulties = charts.filter((chart) =>
    isValidSongId(chart.musicId) && availableSongIds.has(Number(chart.musicId)) && chart.musicDifficulty
  );
  indexCharts(state.difficulties);
  songsLoaded = true;
  if (applyShared) applySharedPlaylist($("#songRegion").value);
  renderedSongLimit = SONGS_PER_RENDER;
  renderSongs();
}

async function loadSongs(region = $("#songRegion").value) {
  const status = $("#songDataStatus");
  const version = ++loadVersion;
  const repo = DATA_REPOS[region] || DATA_REPOS.tw;
  const dataRoot = "https://sekai-world.github.io/" + repo;
  status.textContent = "正在載入" + REGION_NAMES[region] + "歌曲資料";
  const cached = await readSongCache(region);
  if (version !== loadVersion) return;
  if (cached && Array.isArray(cached.songs) && Array.isArray(cached.charts)) {
    const fresh = Date.now() - Number(cached.savedAt || 0) < SONG_CACHE_TTL;
    applySongCatalogue(cached.songs, cached.charts, { applyShared: fresh });
    status.textContent = REGION_NAMES[region] + "歌曲資料已從本機快取載入 共 " +
      state.songs.length.toLocaleString("zh-TW") + " 首";
    if (fresh) return;
    status.textContent += " 正在背景檢查更新";
  }
  try {
    const catalogueSignal = createTimeoutSignal(15000);
    const [songsResponse, chartsResponse] = await Promise.all([
      fetch(dataRoot + "/musics.json", { signal: catalogueSignal }),
      fetch(dataRoot + "/musicDifficulties.json", { signal: catalogueSignal }),
    ]);
    if (!songsResponse.ok || !chartsResponse.ok) throw new Error("歌曲資料來源暫時無法連線");
    const [songs, charts] = await Promise.all([songsResponse.json(), chartsResponse.json()]);
    if (version !== loadVersion) return;
    if (!Array.isArray(songs) || !Array.isArray(charts)) throw new Error("歌曲資料格式不正確");
    await writeSongCache(region, songs, charts);
    if (version !== loadVersion) return;
    applySongCatalogue(songs, charts);
    status.textContent = REGION_NAMES[region] + "歌曲資料已更新 共 " +
      state.songs.length.toLocaleString("zh-TW") + " 首";
  } catch (error) {
    if (version !== loadVersion) return;
    if (cached && songsLoaded) {
      status.textContent = REGION_NAMES[region] + "目前使用已儲存的歌曲資料 更新失敗";
      return;
    }
    songsLoaded = false;
    status.textContent = REGION_NAMES[region] + " " + error.message + " 請稍後重新整理";
    $("#songTotal").textContent = "載入失敗";
  }
}
const storedSongRegion = readStorage("pjskSongRegion", "tw");
$("#songRegion").value = Object.hasOwn(DATA_REPOS, storedSongRegion) ? storedSongRegion : "tw";
try {
  const encodedPlaylist = new URLSearchParams(location.search).get("playlist");
  if (encodedPlaylist) {
    const payload = decodePlaylist(encodedPlaylist);
    if (payload && DATA_REPOS[payload.region] && Array.isArray(payload.songIds) && payload.songIds.length <= 1000) {
      sharedPlaylist = { name: String(payload.name || "分享歌單").slice(0, 32), songIds: payload.songIds.filter(isValidSongId), region: payload.region };
      $("#songRegion").value = payload.region;
    }
  }
} catch { sharedPlaylist = null; }
// Keep search text for this browser tab only: survives refresh, clears when the tab is closed.
try { $("#songSearch").value = sessionStorage.getItem("pjskSongSearchSession") || ""; }
catch { $("#songSearch").value = ""; }
$("#songDifficulty").value = savedSongView.difficulty || "";
$("#songLevel").value = savedSongView.level || "";
$("#songSort").value = savedSongView.sort || "title";
state.playlistFilterIds = Array.isArray(savedSongView.playlistFilterIds) ? new Set(savedSongView.playlistFilterIds.filter(id => isValidSongId(id)).map(Number)) : null;
state.filter = ["all", "favorites"].includes(savedSongView.filter)
  ? savedSongView.filter
  : savedSongView.filter === "playlist" && state.playlistFilterIds
    ? "playlist"
    : "all";
state.randomId = isValidSongId(savedSongView.randomId) ? Number(savedSongView.randomId) : null;
syncSongFilterButtons();
window.PJSEKAI?.syncServerSelect?.($("#songRegion"));
$("#songRegion").addEventListener("change", () => {
  writeStorage("pjskSongRegion", $("#songRegion").value);
  state.randomId = null;
  state.mvBySong = new Map();
  state.mvDataLoaded = false;
  state.mvLoadError = "";
  syncSongFilterButtons();
  songsLoaded = false;
  const region = $("#songRegion").value;
  loadSongs(region).then(() => loadMvDatabase(region));
  if (!state.searchAliasesReady) loadSongSearchAliases().then(ready => { if (ready) renderSongs(); });
});
const storedFavorites = readStorage(STORAGE.favorites, []);
state.favorites = new Set(Array.isArray(storedFavorites) ? storedFavorites.filter(id => isValidSongId(id)).map(Number) : []);
const storedPlaylists = readStorage(STORAGE.playlists, []);
state.playlists = Array.isArray(storedPlaylists) ? storedPlaylists.filter(item => item && typeof item === "object" && !Array.isArray(item) && typeof item.name === "string" && Array.isArray(item.songIds)).map(item => ({ name: item.name.slice(0,32), songIds: [...new Set(item.songIds.filter(id => isValidSongId(id)).map(Number))] })) : [];

$("#songSearch").addEventListener("input", () => {
  try { sessionStorage.setItem("pjskSongSearchSession", $("#songSearch").value); } catch {}
  if ($("#songSearch").value.trim() && !state.searchAliasesReady) loadSongSearchAliases().then(ready => {
    if (ready && $("#songSearch").value.trim()) { renderedSongLimit = SONGS_PER_RENDER; renderSongs(); }
  });
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    renderedSongLimit = SONGS_PER_RENDER;
    state.randomId = null;
    syncSongFilterButtons();
    saveSongView();
    renderSongs();
  }, 100);
});
["songDifficulty", "songLevel", "songSort"].forEach((id) => $("#" + id).addEventListener("change", () => { renderedSongLimit = SONGS_PER_RENDER; state.randomId = null; syncSongFilterButtons(); saveSongView(); renderSongs(); }));
$("#songShowAll").addEventListener("click", () => setFilter("all"));
$("#songShowFavorites").addEventListener("click", () => setFilter("favorites"));

$("#songRandom").addEventListener("click", () => {
  state.randomId = null;
  const songs = visibleSongs();
  if (!songs.length) {
    syncSongFilterButtons();
    return window.PJSEKAI?.toast("目前條件沒有可抽選的歌曲");
  }
  state.randomId = songs[Math.floor(Math.random() * songs.length)].id;
  syncSongFilterButtons();
  saveSongView();
  renderSongs();
  $("#songList").scrollIntoView({ behavior: "smooth", block: "start" });
});
$("#songList").addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "mv-retry") {
    const region = $("#songRegion").value;
    state.mvLoadError = "";
    mvLoadPromises.delete(region);
    renderSongs();
    loadMvDatabase(region);
    return;
  }
  const card = button.closest("[data-song-id]");
  const songId = Number(card?.dataset.songId);
  if (!songId) return;
  if (button.dataset.action === "chart") {
    const difficulty = button.dataset.chartDifficulty;
    const chart = getCharts(songId).find((item) => String(item.musicDifficulty).toLowerCase() === difficulty);
    const song = state.songs.find((item) => Number(item.id) === songId);
    if (song && chart) openChartViewer(song, chart);
    return;
  }
  if (button.dataset.action === "favorite") {
    if (state.favorites.has(songId)) state.favorites.delete(songId);
    else state.favorites.add(songId);
    writeStorage(STORAGE.favorites, [...state.favorites]);
    if (state.filter === "favorites") renderSongs();
    else { button.textContent = state.favorites.has(songId) ? "已收藏" : "收藏"; button.setAttribute("aria-pressed", String(state.favorites.has(songId))); updateOverview(); }
  }
  if (button.dataset.action === "playlist-add") {
    if (!state.playlists.length) return window.PJSEKAI?.toast("請先建立歌單");
    const target = Number($("select[data-role=playlist-target]", card).value);
    const playlist = state.playlists[target];
    if (!playlist) return window.PJSEKAI?.toast("請先建立歌單");
    if (!playlist.songIds.includes(songId)) playlist.songIds.push(songId);
    writeStorage(STORAGE.playlists, state.playlists);
    renderPlaylists();
    window.PJSEKAI?.toast("已加入 " + playlist.name);
  }
});

$("#songPlaylistForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("#songPlaylistName");
  const name = input.value.trim();
  if (!name) return;
  if (name.length > 32) return window.PJSEKAI?.toast("歌單名稱最多 32 個字");
  if (state.playlists.some(playlist => String(playlist?.name || "").toLocaleLowerCase() === name.toLocaleLowerCase())) return window.PJSEKAI?.toast("這個歌單名稱已經存在");
  state.playlists.push({ name, songIds: [] });
  writeStorage(STORAGE.playlists, state.playlists);
  input.value = "";
  renderSongs();
});
$("#songPlaylistList").addEventListener("click", (event) => {
  const button = event.target.closest("[data-playlist-action]");
  if (!button) return;
  const index = Number(button.dataset.playlistIndex);
  const playlist = state.playlists[index];
  if (!playlist) return;
  if (button.dataset.playlistAction === "share") {
    const url = new URL(location.href);
    url.search = "";
    url.hash = "songs";
    url.searchParams.set("playlist", encodePlaylist({ name: playlist.name, songIds: playlist.songIds, region: $("#songRegion").value }));
    copyPlaylistLink(url.toString());
    return;
  }
  if (button.dataset.playlistAction === "remove") {
    const wasActivePlaylist = state.filter === "playlist";
    state.playlists.splice(index, 1);
    writeStorage(STORAGE.playlists, state.playlists);
    if (wasActivePlaylist) { state.filter = "all"; state.playlistFilterIds = null; syncSongFilterButtons(); saveSongView(); }
    renderSongs();
  } else {
    renderedSongLimit = SONGS_PER_RENDER;
    state.playlistFilterIds = new Set(playlist.songIds.map(Number));
    state.filter = "playlist";
    state.randomId = null;
    saveSongView();
    syncSongFilterButtons();
    renderSongs();
    $("#songList").scrollIntoView({ behavior: "smooth", block: "start" });
  }
});
window.PJSEKAI = { ...(window.PJSEKAI || {}), refreshCloudSongData: () => {
  const cloudFavorites = readStorage(STORAGE.favorites, []);
  state.favorites = new Set(Array.isArray(cloudFavorites) ? cloudFavorites.filter(id => isValidSongId(id)).map(Number) : []);
  const cloudPlaylists = readStorage(STORAGE.playlists, []);
  state.playlists = Array.isArray(cloudPlaylists) ? cloudPlaylists.filter(item => item && typeof item === "object" && !Array.isArray(item) && typeof item.name === "string" && Array.isArray(item.songIds)).map(item => ({ name: item.name.slice(0,32), songIds: [...new Set(item.songIds.filter(id => isValidSongId(id)).map(Number))] })) : [];
  const requestedRegion = readStorage("pjskSongRegion", "tw");
  const cloudRegion = Object.hasOwn(DATA_REPOS, requestedRegion) ? requestedRegion : "tw";
  const rawCloudView = readStorage(SONG_VIEW_KEY, {});
  const cloudView = rawCloudView && typeof rawCloudView === "object" && !Array.isArray(rawCloudView) ? rawCloudView : {};
  $("#songDifficulty").value = cloudView.difficulty || "";
  $("#songLevel").value = cloudView.level || "";
  $("#songSort").value = cloudView.sort || "title";
  state.playlistFilterIds = Array.isArray(cloudView.playlistFilterIds) ? new Set(cloudView.playlistFilterIds.filter(id => isValidSongId(id)).map(Number)) : null;
  state.filter = ["all", "favorites"].includes(cloudView.filter)
    ? cloudView.filter
    : cloudView.filter === "playlist" && state.playlistFilterIds
      ? "playlist"
      : "all";
  state.randomId = isValidSongId(cloudView.randomId) ? Number(cloudView.randomId) : null;
  syncSongFilterButtons();
  if (cloudRegion !== $("#songRegion").value) {
    $("#songRegion").value = cloudRegion;
    window.PJSEKAI?.syncServerSelect?.($("#songRegion"));
    state.mvBySong = new Map(); state.mvDataLoaded = false; state.mvLoadError = "";
    songsLoaded = false;
  }
  if (document.querySelector('.page.active[data-page="songs"]')) {
    if (!songsLoaded) loadSongs(cloudRegion).then(() => loadMvDatabase(cloudRegion));
    else loadMvDatabase(cloudRegion);
    if (!state.searchAliasesReady) loadSongSearchAliases().then(ready => { if (ready) renderSongs(); });
    if (songsLoaded) renderSongs();
  }
} };

function ensureSongsLoaded() {
  const region = $("#songRegion").value;
  const catalogue = songsLoaded ? Promise.resolve() : loadSongs(region);
  catalogue.then(() => loadMvDatabase(region));
  if (!state.searchAliasesReady) loadSongSearchAliases().then(ready => { if (ready && songsLoaded) renderSongs(); });
}
window.addEventListener("pjsekai:pagechange", (event) => {
  if (event.detail?.page === "songs") {
    renderedSongLimit = SONGS_PER_RENDER;
    saveSongView();
    if (songsLoaded) renderSongs();
    ensureSongsLoaded();
  }
});
if (document.querySelector('.page.active[data-page="songs"]')) ensureSongsLoaded();
