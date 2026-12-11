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
  playHistory: "pjskSongPlayHistoryV1",
};
const difficultyNames = { easy: "EASY", normal: "NORMAL", hard: "HARD", expert: "EXPERT", master: "MASTER", append: "APPEND" };
const state = { songs: [], difficulties: [], chartsBySong: new Map(), maxLevelBySong: new Map(), mvBySong: new Map(), mvDataLoaded: false, mvLoadError: "", favorites: new Set(), playlists: [], filter: "all", randomId: null, playlistFilterIds: null };
const songTitleCollator = new Intl.Collator("ja");
let sharedPlaylist=null;
let sharedPlaylistApplied=false;
function encodePlaylist(value){return btoa(unescape(encodeURIComponent(JSON.stringify(value))))}
function decodePlaylist(value){const binary=atob(value);const encoded=Array.from(binary,c=>"%"+c.charCodeAt(0).toString(16).padStart(2,"0")).join("");return JSON.parse(decodeURIComponent(encoded))}
async function copyPlaylistLink(url){try{await navigator.clipboard.writeText(url);window.PJSEKAI?.toast("歌單分享連結已複製")}catch{const input=document.createElement("textarea");input.value=url;input.style.position="fixed";input.style.opacity="0";document.body.append(input);input.select();const ok=document.execCommand("copy");input.remove();window.PJSEKAI?.toast(ok?"歌單分享連結已複製":"無法複製分享連結")}}
function applySharedPlaylist(region){if(!sharedPlaylist||sharedPlaylistApplied||sharedPlaylist.region!==region)return;sharedPlaylistApplied=true;const ids=[...new Set(sharedPlaylist.songIds.map(Number).filter(id=>state.songs.some(song=>Number(song.id)===id)))];if(!ids.length){window.PJSEKAI?.toast("分享歌單沒有目前伺服器可用的歌曲");return}if(!window.confirm("要將分享歌單「"+String(sharedPlaylist.name||"未命名歌單").slice(0,32)+"」加入我的歌單嗎？"))return;let name=("分享 "+String(sharedPlaylist.name||"歌單")).slice(0,32);let suffix=2;while(state.playlists.some(item=>item.name.toLowerCase()===name.toLowerCase()))name=("分享 "+String(sharedPlaylist.name||"歌單")+" "+suffix++).slice(0,32);state.playlists.push({name,songIds:ids});writeStorage(STORAGE.playlists,state.playlists);renderPlaylists();updateOverview();window.PJSEKAI?.toast("分享歌單已加入")}

let songsLoaded = false;
let searchTimer = 0;
const SONGS_PER_RENDER = 60;
let renderedSongLimit = SONGS_PER_RENDER;
let loadMoreButton = null;
const SONG_VIEW_KEY = "pjskSongViewV1";
const SONG_CACHE_DB = "pjsk-song-catalogue";
const SONG_CACHE_STORE = "regional-data";
const SONG_CACHE_TTL = 6 * 60 * 60 * 1000;

function openSongCache() {
  if (!("indexedDB" in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(SONG_CACHE_DB, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(SONG_CACHE_STORE)) {
          request.result.createObjectStore(SONG_CACHE_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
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
const savedSongView = readStorage(SONG_VIEW_KEY, {});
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

const SCORE_ASSET_REGIONS = { jp: "jp", tw: "tw", en: "en", kr: "kr", cn: "cn" };
let chartViewerModal = null;
let chartRenderRequest = 0;
let chartSvgObjectUrl = null;
let chartTileObjectUrls = [];
let chartTileObserver = null;
const chartSpriteDataUrlCache = new Map();
const chartScorePromises = new Map();
const CHART_RENDERER_MODULE = "./chart-renderer.js?v=20261209-note-render-fallback-v11";

const CHART_PNG_REGIONS = { jp: "jp", tw: "tc", en: "en", kr: "kr", cn: "cn" };
async function fetchChartPng(musicId, difficulty, region, requestId) {
  const selected = CHART_PNG_REGIONS[region] || "jp";
  const candidates = [...new Set([selected, "jp"])];
  if (requestId !== chartRenderRequest) return null;
  const paddedMusicId = String(Number(musicId)).padStart(4, "0");
  const attempts = candidates.map(assetRegion => {
    const url = "https://storage.sekai.best/sekai-music-charts/" + assetRegion + "/" + paddedMusicId + "/" + difficulty + ".png";
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = "high";
    image.alt = "完整歌曲譜面";
    image.draggable = false;
    const task = new Promise((resolve, reject) => {
      let settled = false;
      const timeoutId = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        image.src = "";
        reject(new Error("PNG 譜面載入逾時"));
      }, 5000);
      image.onload = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        if (image.naturalWidth && image.naturalHeight) resolve({ image, url, assetRegion, sourceType: "png" });
        else reject(new Error("PNG 譜面尺寸無效"));
      };
      image.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        reject(new Error("PNG 譜面載入失敗"));
      };
      image.src = url;
    });
    return { image, task };
  });
  try {
    const winner = await Promise.any(attempts.map(attempt => attempt.task));
    if (requestId !== chartRenderRequest) {
      attempts.forEach(attempt => { if (attempt.image !== winner.image) attempt.image.src = ""; });
      return null;
    }
    attempts.forEach(attempt => { if (attempt.image !== winner.image) attempt.image.src = ""; });
    await winner.image.decode().catch(() => {});
    if (!winner.image.naturalWidth || !winner.image.naturalHeight) return null;
    return winner;
  } catch {
    attempts.forEach(attempt => { attempt.image.src = ""; });
    return null;
  }
}
function mountChartPng(chart, target, requestId) {
  if (!chart?.image || requestId !== chartRenderRequest) return false;
  const width = chart.image.naturalWidth;
  const height = chart.image.naturalHeight;
  // The pre-rendered PNG contains a separate metadata footer beneath
  // the note field (jacket, difficulty and title). Clip only that bottom band.
  const chartOnlyHeight = Math.max(1, Math.round(height * 0.86));
  const stack = document.createElement("div");
  stack.className = "song-chart-raster-stack";
  stack.dataset.chartRasterWidth = String(width);
  stack.dataset.chartRasterHeight = String(chartOnlyHeight);
  stack.dataset.chartRenderMode = "prebuilt-png-chart-only";
  stack.style.cssText = "position:absolute;left:0;top:0;width:" + width + "px;height:" + chartOnlyHeight + "px;transform-origin:0 0;will-change:transform;contain:strict;overflow:hidden;background:#fff;";
  chart.image.width = width;
  chart.image.height = height;
  chart.image.style.cssText = "position:absolute;left:0;top:0;width:" + width + "px;height:" + height + "px;max-width:none;";
  stack.append(chart.image);
  target.replaceChildren(stack);
  return true;
}
async function fetchChartSvgFallback(musicId, difficulty, selectedAssetRegion) {
  const url = "https://pjsekai-player-api.a0983439343.workers.dev/api/chart-svg/" + String(Number(musicId)) + "/" + difficulty;
  try {
    const response = await fetch(url, { cache: "force-cache", signal: AbortSignal.timeout(25000) });
    if (!response.ok) return null;
    const svgText = await response.text();
    if (!svgText || !svgText.includes("<svg")) return null;
    return {
      svgText,
      sourceType: "svg",
      assetRegion: selectedAssetRegion,
      assetHost: response.headers.get("x-chart-source-host") || "pjsk.moe",
      url,
    };
  } catch {
    return null;
  }
}

async function fetchChartScore(musicId, difficulty, region) {
  const key = region + ":" + Number(musicId) + ":" + difficulty;
  if (chartScorePromises.has(key)) return chartScorePromises.get(key);
  const task = (async () => {
    const selectedAssetRegion = SCORE_ASSET_REGIONS[region] || "jp";
    const paddedMusicId = String(Number(musicId)).padStart(4, "0");
    const url = "https://pjsekai-player-api.a0983439343.workers.dev/api/chart/" + selectedAssetRegion + "/" + paddedMusicId + "/" + difficulty;
    let response;
    try {
      response = await fetch(url, { cache: "force-cache", signal: AbortSignal.timeout(12000) });
    } catch {
      const fallback = await fetchChartSvgFallback(musicId, difficulty, selectedAssetRegion);
      if (fallback) return fallback;
      throw new Error("SUS 譜面來源連線失敗，而且 SVG 備援也無法取得");
    }
    if (!response.ok) {
      const fallback = await fetchChartSvgFallback(musicId, difficulty, selectedAssetRegion);
      if (fallback) return fallback;
      let detail = "";
      try {
        const payload = await response.json();
        detail = payload.error === "CHART_NOT_FOUND"
          ? "公開 SUS 鏡像與 SVG 備援都沒有這個難度的譜面"
          : payload.error || "";
      } catch {}
      throw new Error("找不到這首歌的公開譜面檔。" + (detail ? "（" + detail + "）" : "（HTTP " + response.status + "）"));
    }
    const susText = await response.text();
    if (!susText || (!susText.includes("#BPM") && !susText.includes("#00002"))) {
      const fallback = await fetchChartSvgFallback(musicId, difficulty, selectedAssetRegion);
      if (fallback) return fallback;
      throw new Error("譜面來源回傳的內容不是有效的 SUS 檔");
    }
    return {
      susText,
      assetRegion: response.headers.get("x-chart-source-region") || selectedAssetRegion,
      assetHost: response.headers.get("x-chart-source-host") || "",
      url,
    };
  })().catch((error) => {
    chartScorePromises.delete(key);
    throw error;
  });
  chartScorePromises.set(key, task);
  return task;
}

const chartViewportState = { scale: 1, fitScale: 1, minScale: 0.08, maxScale: 6, x: 0, y: 0, displayScale: 1, displayX: 0, displayY: 0, pointers: new Map(), pinchDistance: 0, pinchScale: 1, pinchMidpoint: null, pinchAnchor: null, dragging: false, lastPoint: null, svgWidth: 0, svgHeight: 0, rasterScale: 1, wrapLeft: 0, wrapTop: 0, frameId: 0 };
function chartViewportElements() {
  return {
    wrap: $("#songChartContentWrap", chartViewerModal),
    content: $("#songChartContent", chartViewerModal),
    svg: $("#songChartContent > .song-chart-raster-stack", chartViewerModal),
    zoom: $("#songChartZoom", chartViewerModal),
  };
}
function updateChartViewport() {
  if (!chartViewerModal || chartViewportState.frameId) return;
  chartViewportState.frameId = requestAnimationFrame(() => {
    chartViewportState.frameId = 0;
    if (!chartViewerModal || chartViewerModal.hidden) return;
    const { svg, zoom } = chartViewportElements();
    if (!svg) return;

    // Pointer events can arrive in large bursts when the user pinches quickly.
    // Keep the target transform exact, but ease the compositor transform toward
    // it with a bounded per-frame scale change so a fast gesture cannot snap.
    const state = chartViewportState;
    const scaleRatio = state.scale / Math.max(0.0001, state.displayScale);
    const boundedRatio = Math.max(0.82, Math.min(1.22, scaleRatio));
    state.displayScale *= boundedRatio;
    if (Math.abs(state.scale - state.displayScale) < 0.0008) state.displayScale = state.scale;

    const positionEase = 0.42;
    state.displayX += (state.x - state.displayX) * positionEase;
    state.displayY += (state.y - state.displayY) * positionEase;
    if (Math.abs(state.x - state.displayX) < 0.08) state.displayX = state.x;
    if (Math.abs(state.y - state.displayY) < 0.08) state.displayY = state.y;

    // Let the browser compositor move the already-decoded chart image layer.
    // No canvas redraw or full-chart rasterization occurs during a gesture.
    svg.style.transform = "translate3d(" + state.displayX + "px," + state.displayY + "px,0) scale(" + state.displayScale + ") scaleY(1.5)";
    if (zoom) zoom.textContent = Math.round(state.displayScale * 100) + "%";

    if (Math.abs(state.scale - state.displayScale) >= 0.0008 ||
        Math.abs(state.x - state.displayX) >= 0.08 ||
        Math.abs(state.y - state.displayY) >= 0.08) {
      updateChartViewport();
    }
  });
}
function fitChartToViewport() {
  const { wrap, content, svg } = chartViewportElements();
  if (!wrap || !content || !svg) return;
  const viewBox = (svg.getAttribute("viewBox") || "").trim().split(/[ ,]+/).map(Number);
  const width = Number(svg.dataset.chartRasterWidth) || Number(svg.getAttribute("width")) || viewBox[2] || svg.getBBox().width;
  const height = Number(svg.dataset.chartRasterHeight) || Number(svg.getAttribute("height")) || viewBox[3] || svg.getBBox().height;
  if (!width || !height) return;
  chartViewportState.svgWidth = width;
  chartViewportState.svgHeight = height;
  const wrapRect = wrap.getBoundingClientRect();
  chartViewportState.wrapLeft = wrapRect.left;
  chartViewportState.wrapTop = wrapRect.top;
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.style.width = width + "px";
  svg.style.height = height + "px";
  const inset = 24;
  const availableWidth = Math.max(80, wrap.clientWidth - inset);
  // Fit every lane across the viewport first. Keep the full chart height
  // navigable by dragging instead of shrinking it into an unreadable thumbnail.
  const fitScale = Math.min(1, availableWidth / width);
  chartViewportState.fitScale = fitScale;
  chartViewportState.minScale = Math.min(0.08, fitScale);
  chartViewportState.maxScale = 6;
  chartViewportState.scale = fitScale;
  chartViewportState.x = (wrap.clientWidth - width * fitScale) / 2;
  chartViewportState.y = 12;
  chartViewportState.displayScale = fitScale;
  chartViewportState.displayX = chartViewportState.x;
  chartViewportState.displayY = chartViewportState.y;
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
  const px = clientX == null ? wrap.clientWidth / 2 : clientX - chartViewportState.wrapLeft;
  const py = clientY == null ? wrap.clientHeight / 2 : clientY - chartViewportState.wrapTop;
  const oldScale = chartViewportState.scale;
  const scale = Math.max(chartViewportState.minScale, Math.min(chartViewportState.maxScale, nextScale));
  const ratio = scale / oldScale;
  chartViewportState.x = px - (px - chartViewportState.x) * ratio;
  chartViewportState.y = py - (py - chartViewportState.y) * ratio;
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
    zoomChartAt(chartViewportState.scale * (event.deltaY < 0 ? 1.12 : 0.89), event.clientX, event.clientY);
  }, { passive: false });
  wrap.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = wrap.getBoundingClientRect();
    chartViewportState.wrapLeft = rect.left;
    chartViewportState.wrapTop = rect.top;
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
      chartViewportState.pinchMidpoint = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      const localX = chartViewportState.pinchMidpoint.x - chartViewportState.wrapLeft;
      const localY = chartViewportState.pinchMidpoint.y - chartViewportState.wrapTop;
      chartViewportState.pinchAnchor = {
        // The rendered chart is additionally stretched 1.5x vertically.
        // Convert the touch point using the actual rendered Y scale or the
        // zoom center drifts vertically, most noticeably during fast pinches.
        x: (localX - chartViewportState.x) / chartViewportState.scale,
        y: (localY - chartViewportState.y) / (chartViewportState.scale * 1.5)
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
        // Always derive from the gesture's initial distance and scale.
        // Incremental updates drift when the scale hits min/max, causing
        // both pinch-in and pinch-out to jump on the next pointer frame.
        const scale = Math.max(
          chartViewportState.minScale,
          Math.min(chartViewportState.maxScale,
            chartViewportState.pinchScale * distance / chartViewportState.pinchDistance)
        );
        const localX = midpoint.x - chartViewportState.wrapLeft;
        const localY = midpoint.y - chartViewportState.wrapTop;
        chartViewportState.scale = scale;
        chartViewportState.x = localX - anchor.x * scale;
        chartViewportState.y = localY - anchor.y * scale * 1.5;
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
    if (chartViewportState.pointers.size < 2) {
      chartViewportState.pinchDistance = 0;
      chartViewportState.pinchMidpoint = null;
      chartViewportState.pinchAnchor = null;
    }
    if (!chartViewportState.pointers.size) {
      chartViewportState.dragging = false;
      chartViewportState.lastPoint = null;
    } else {
      const point = [...chartViewportState.pointers.values()][0];
      chartViewportState.lastPoint = point;
    }
  };
  wrap.addEventListener("pointerup", endPointer);
  wrap.addEventListener("pointercancel", endPointer);
  window.addEventListener("resize", () => {
    if (!chartViewerModal || chartViewerModal.hidden) return;
    const wasAtFit = Math.abs(chartViewportState.scale - chartViewportState.fitScale) < 0.015;
    if (wasAtFit) requestAnimationFrame(fitChartToViewport);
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
  $(".song-chart-exit", chartViewerModal).addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    closeChartViewer();
  });
  setupChartViewport();
  chartViewerModal.addEventListener("click", (event) => {
    if (event.target === chartViewerModal) closeChartViewer();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && chartViewerModal && !chartViewerModal.hidden) closeChartViewer();
  });
  return chartViewerModal;
}

function closeChartViewer() {
  if (!chartViewerModal || chartViewerModal.hidden || chartViewerModal.classList.contains("is-closing")) return;
  chartRenderRequest += 1;
  releaseChartTiles();
  document.body.classList.remove("song-chart-open");
  const finish = () => {
    chartViewerModal?.removeEventListener("animationend", onEnd);
    if (!chartViewerModal) return;
    chartViewerModal.hidden = true;
    chartViewerModal.classList.remove("is-closing");
    $("#songChartContent", chartViewerModal).replaceChildren();
    if (chartSvgObjectUrl) URL.revokeObjectURL(chartSvgObjectUrl);
    chartSvgObjectUrl = null;
  };
  const onEnd = event => {
    if (event.target === chartViewerModal && event.animationName === "ui-backdrop-out") finish();
  };
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    finish();
    return;
  }
  chartViewerModal.classList.remove("is-opening");
  chartViewerModal.classList.add("is-closing");
  chartViewerModal.addEventListener("animationend", onEnd);
}

// Attribution retained in source (not displayed in the chart-only viewer): Moesekai (pjsk.moe).
// Source metadata kept out of the UI: "Moesekai SVG 備援" and note-count metadata are intentionally not rendered in chart-only view.
// Keep this renderer benchmarked against real high-density charts in browser CI.
function releaseChartTiles() {
  chartTileObserver?.disconnect();
  chartTileObserver = null;
  chartTileObjectUrls.forEach(url => URL.revokeObjectURL(url));
  chartTileObjectUrls = [];
}
function createChartSegmentImage(item, requestId) {
  if (requestId !== chartRenderRequest) return null;
  // Keep each sentence as its own SVG image. The browser rasterizes these small
  // independent images asynchronously; avoid a full-size Canvas + PNG encode
  // on the main thread, which duplicates pixel buffers and blocks interaction.
  const url = URL.createObjectURL(new Blob([item.svgText], { type: "image/svg+xml;charset=utf-8" }));
  chartTileObjectUrls.push(url);
  return url;
}
async function renderChartSegment(item, requestId) {
  if (item.rendered || item.rendering) return;
  item.rendering = true;
  try {
    if (requestId !== chartRenderRequest) return;
    const url = createChartSegmentImage(item, requestId);
    if (!url || requestId !== chartRenderRequest) return;
    const output = new Image();
    output.alt = "歌曲譜面區段";
    output.draggable = false;
    output.decoding = "async";
    output.src = url;
    output.style.cssText = "position:absolute;left:" + item.x + "px;top:" + item.y + "px;width:" + item.width + "px;height:" + item.height + "px;max-width:none;";
    item.stack.append(output);
    item.rendered = true;
    item.placeholder.remove();
  } catch (error) {
    item.placeholder.textContent = "此段譜面載入失敗：" + (error?.message || "未知錯誤");
    item.placeholder.dataset.renderError = "true";
  } finally {
    item.rendering = false;
  }
}
async function mountChartSvg(svgText, target, requestId) {
  const startedAt = performance.now();
  const allowedHosts = new Set(["asset3.pjsekai.moe","storage.sekai.best","storage.pjsk.moe","storage.exmeaning.com","raw.githubusercontent.com","charts-new.unipjsk.com","viewer.unipjsk.com"]);
  let safeSvg = String(svgText || "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject\s*>/gi, "")
    .replace(/\s+on[a-z][\w:-]*\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  safeSvg = safeSvg.replace(/\s+(href|xlink:href)\s*=\s*(["'])(.*?)\2/gi, (attribute, name, quote, rawValue) => {
    const value = rawValue.trim();
    if (value.startsWith("#") || /^data:image\/(?:png|jpeg|webp|gif);/i.test(value)) return attribute;
    try {
      const url = new URL(value, location.href);
      return url.protocol === "https:" && allowedHosts.has(url.hostname) ? attribute : "";
    } catch { return ""; }
  });
  if (requestId !== chartRenderRequest) return false;
  const parsed = new DOMParser().parseFromString(safeSvg, "image/svg+xml");
  const root = parsed.documentElement;
  if (!root || root.localName !== "svg" || parsed.querySelector("parsererror")) throw new Error("譜面繪製結果格式不正確");
  const viewBox = (root.getAttribute("viewBox") || "").trim().split(/[ ,]+/).map(Number);
  const width = Number.parseFloat(root.getAttribute("width")) || viewBox[2] || 0;
  const height = Number.parseFloat(root.getAttribute("height")) || viewBox[3] || 0;
  if (!width || !height) throw new Error("譜面尺寸資料不正確");
  const rootViewBox = viewBox.length === 4 && viewBox.every(Number.isFinite) ? viewBox : [0, 0, width, height];
  // Some upstream SUS/SVG payloads still contain retired character-thumbnail URLs.
  // They are not chart-note sprites; requesting them produces a guaranteed 403/NoSuchKey
  // (and a misleading CORS error). Drop only these obsolete decorative images.
  root.querySelectorAll("image").forEach(node => {
    const href = node.getAttribute("href") || node.getAttributeNS("http://www.w3.org/1999/xlink", "href") || "";
    if (/\/thumbnail\/chara_rip\//i.test(href) || /chara_rip/i.test(href)) node.remove();
  });
  const remoteUrls = new Set([...root.querySelectorAll("image")].map(node => node.getAttribute("href") || node.getAttributeNS("http://www.w3.org/1999/xlink", "href") || "").filter(url => /^https:\/\//i.test(url)));
  const assets = await Promise.all([...remoteUrls].map(async url => {
    let data = chartSpriteDataUrlCache.get(url);
    if (!data) {
      const response = await fetch(url, { mode: "cors", cache: "force-cache", signal: AbortSignal.timeout(15000) });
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
  const serializer = new XMLSerializer();
  const svgNS = "http://www.w3.org/2000/svg";
  const defs = root.querySelector(":scope > defs");
  const segments = [...root.children].filter(node => node.namespaceURI === svgNS && node.localName === "svg" && node.hasAttribute("x") && node.hasAttribute("y") && node.hasAttribute("width") && node.hasAttribute("height"));
  // The chart renderer places each note-field segment in its own nested SVG.
  // The jacket/title/difficulty footer is rendered outside these segments.
  // Use the furthest segment edge as the exact chart boundary instead of a
  // guessed percentage, so long charts keep every note while footer disappears.
  const segmentBottom = segments.reduce((bottom, node) => {
    const y = Number(node.getAttribute("y")) || 0;
    const h = Number(node.getAttribute("height")) || 0;
    return Math.max(bottom, y + h);
  }, 0);
  const chartOnlyHeight = segmentBottom > rootViewBox[1]
    ? Math.min(rootViewBox[3], Math.max(1, segmentBottom - rootViewBox[1]))
    : Math.max(1, Math.round(rootViewBox[3] * 0.86));
  const chartViewBox = [rootViewBox[0], rootViewBox[1], rootViewBox[2], chartOnlyHeight];
  root.setAttribute("viewBox", chartViewBox.join(" "));
  root.setAttribute("height", String(chartOnlyHeight));
  const stack = document.createElement("div");
  stack.className = "song-chart-raster-stack";
  stack.dataset.chartRasterWidth = String(width);
  stack.dataset.chartRasterHeight = String(chartOnlyHeight);
  stack.dataset.chartRenderMode = segments.length > 1 ? "independent-svg-segments-chart-only" : "single-svg-image-chart-only";
  stack.style.cssText = "position:absolute;left:0;top:0;width:" + width + "px;height:" + chartOnlyHeight + "px;transform-origin:0 0;will-change:transform;contain:strict;overflow:hidden;background:#fff;";
  target.replaceChildren(stack);
  const makeSvg = (w, h, children, box) => {
    const standalone = parsed.createElementNS(svgNS, "svg");
    standalone.setAttribute("xmlns", svgNS);
    standalone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
    standalone.setAttribute("width", String(w));
    standalone.setAttribute("height", String(h));
    standalone.setAttribute("viewBox", box.join(" "));
    standalone.setAttribute("preserveAspectRatio", "none");
    if (defs) standalone.append(defs.cloneNode(true));
    children.forEach(node => standalone.append(node.cloneNode(true)));
    return serializer.serializeToString(standalone);
  };
  if (segments.length > 1) {
    const segmentSet = new Set(segments);
    const backgroundNodes = [...root.children].filter(node => node !== defs && !segmentSet.has(node));
    const backgroundSvg = makeSvg(width, chartOnlyHeight, backgroundNodes, chartViewBox);
    const backgroundUrl = URL.createObjectURL(new Blob([backgroundSvg], { type: "image/svg+xml;charset=utf-8" }));
    chartTileObjectUrls.push(backgroundUrl);
    const background = new Image();
    background.alt = "";
    background.draggable = false;
    background.src = backgroundUrl;
    background.style.cssText = "position:absolute;inset:0;width:" + width + "px;height:" + chartOnlyHeight + "px;max-width:none;";
    stack.append(background);
    const items = segments.map((segment, index) => {
      const x = Number(segment.getAttribute("x")) || 0;
      const y = Number(segment.getAttribute("y")) || 0;
      const segmentWidth = Number(segment.getAttribute("width"));
      const segmentHeight = Number(segment.getAttribute("height"));
      const copy = segment.cloneNode(true);
      copy.setAttribute("x", "0");
      copy.setAttribute("y", "0");
      const svg = makeSvg(segmentWidth, segmentHeight, [copy], [0, 0, segmentWidth, segmentHeight]);
      const placeholder = document.createElement("div");
      placeholder.className = "song-chart-raster-tile";
      placeholder.dataset.segmentIndex = String(index);
      placeholder.style.cssText = "position:absolute;left:" + x + "px;top:" + y + "px;width:" + segmentWidth + "px;height:" + segmentHeight + "px;overflow:hidden;background:transparent;";
      stack.append(placeholder);
      return { x, y, width: segmentWidth, height: segmentHeight, svgText: svg, placeholder, stack, rendered: false, rendering: false };
    });
    const wrap = chartViewportElements().wrap;
    if (typeof IntersectionObserver === "function" && wrap) {
      chartTileObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const item = items[Number(entry.target.dataset.segmentIndex)];
          if (item) void renderChartSegment(item, requestId);
        }
      }, { root: wrap, rootMargin: "900px 0px" });
      items.forEach(item => chartTileObserver.observe(item.placeholder));
    } else {
      for (const item of items.slice(0, 2)) await renderChartSegment(item, requestId);
    }
  } else {
    const singleSvg = serializer.serializeToString(root);
    const url = URL.createObjectURL(new Blob([singleSvg], { type: "image/svg+xml;charset=utf-8" }));
    chartTileObjectUrls.push(url);
    const image = new Image();
    image.alt = "完整歌曲譜面";
    image.draggable = false;
    image.decoding = "async";
    image.src = url;
    image.style.cssText = "display:block;width:" + width + "px;height:" + height + "px;max-width:none;";
    stack.append(image);
  }
  console.info("[PJSK chart performance]", {
    bytes: new TextEncoder().encode(svgText).length,
    rasterWidth: width,
    rasterHeight: height,
    segmentCount: segments.length,
    embeddedAssets: assets.length,
    setupMs: Math.round(performance.now() - startedAt),
    renderMode: segments.length > 1 ? "independent-svg-segments" : "single-svg-image",
  });
  return true;
}
async function openChartViewer(song, chart) {
  const modal = ensureChartViewerModal();
  const requestId = ++chartRenderRequest;
  releaseChartTiles();
  const loading = $("#songChartLoading", modal);
  const content = $("#songChartContent", modal);
  const difficulty = String(chart.musicDifficulty || "").toLowerCase();
  if (!difficultyNames[difficulty]) return window.PJSEKAI?.toast("這個難度目前沒有可用的譜面資料");
  content.hidden = true;
  content.replaceChildren();
  if (chartSvgObjectUrl) URL.revokeObjectURL(chartSvgObjectUrl);
  chartSvgObjectUrl = null;
  loading.hidden = false;
  loading.textContent = "正在取得官方譜面資料…";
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
    // Sekai Viewer publishes pre-rendered chart PNGs on its asset CDN.
    // Prefer those static images to bypass SVG parsing, sprite fetches and
    // client-side rasterization; keep the existing SVG/SUS route as fallback.
    let score = await fetchChartPng(song.id, difficulty, region, requestId);
    if (requestId !== chartRenderRequest) return;
    let mounted = false;
    if (score?.sourceType === "png") {
      mounted = mountChartPng(score, content, requestId);
    } else {
      // fetchChartScore already attempts the Worker SVG mirror when the SUS
      // endpoint is unavailable. Do not request that same fallback twice.
      loading.textContent = "正在取得官方譜面資料…";
      score = await fetchChartScore(song.id, difficulty, region);
      if (requestId !== chartRenderRequest) return;
      loading.textContent = "正在準備譜面畫面…";
      let svgText = score.svgText || "";
      if (!svgText) {
        loading.textContent = "正在繪製備援譜面…";
        const renderer = await import(CHART_RENDERER_MODULE);
        svgText = await renderer.renderProjectSekaiChart({
          susText: score.susText,
          title: song.title,
          difficulty,
          playLevel: chart.playLevel,
          musicId: song.id,
        });
      }
      if (requestId !== chartRenderRequest) return;
      mounted = await mountChartSvg(svgText, content, requestId);
    }
    if (!mounted || requestId !== chartRenderRequest) return;
    content.hidden = false;
    loading.hidden = true;
    requestAnimationFrame(() => fitChartToViewport());
  } catch (error) {
    if (requestId !== chartRenderRequest) return;
    loading.hidden = false;
    loading.textContent = error?.message || "譜面載入或繪製失敗，請稍後再試。";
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
  state.maxLevelBySong = new Map();
  for (const [songId, entries] of grouped) {
    entries.sort((a, b) => order.indexOf(a.musicDifficulty) - order.indexOf(b.musicDifficulty));
    state.maxLevelBySong.set(songId, entries.reduce((max, chart) => Math.max(max, Number(chart.playLevel) || 0), 0));
  }
  state.chartsBySong = grouped;
}
function updateOverview() {
  $("#songTotal").textContent = state.songs.length.toLocaleString("zh-TW");
  $("#songFavoriteTotal").textContent = state.favorites.size.toLocaleString("zh-TW");
  $("#songPlaylistTotal").textContent = state.playlists.length.toLocaleString("zh-TW");
}
function visibleSongs() {
  const query = $("#songSearch").value.trim().toLocaleLowerCase();
  const difficulty = $("#songDifficulty").value;
  const levelRange = $("#songLevel").value;
  const [minLevel, maxLevel] = levelRange ? levelRange.split("-").map(Number) : [0, 99];
  let list = state.songs.filter((song) => {
    const charts = getCharts(song.id);
    const matchingCharts = charts.filter((chart) =>
      (!difficulty || chart.musicDifficulty === difficulty) &&
      (!levelRange || (Number(chart.playLevel) >= minLevel && Number(chart.playLevel) <= maxLevel))
    );
    const matchesQuery = !query || [song.title, song.lyricist, song.composer, song.arranger].some((value) => String(value || "").toLocaleLowerCase().includes(query));
    const matchesDifficulty = !difficulty || charts.some((chart) => chart.musicDifficulty === difficulty);
    const matchesLevel = matchingCharts.length > 0;
    const matchesFavorite = state.filter !== "favorites" || state.favorites.has(song.id);
    const matchesPlaylist = !state.playlistFilterIds || state.playlistFilterIds.has(song.id);
    return matchesQuery && matchesDifficulty && matchesLevel && matchesFavorite && matchesPlaylist;
  });
  const sort = $("#songSort").value;
  if (sort === "newest") list.sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0));
  else if (sort === "level-desc" || sort === "level-asc") {
    const direction = sort === "level-desc" ? -1 : 1;
    list.sort((a, b) => direction * ((state.maxLevelBySong.get(Number(a.id)) || 0) - (state.maxLevelBySong.get(Number(b.id)) || 0)));
  } else list.sort((a, b) => songTitleCollator.compare(a.title, b.title));
  if (state.randomId !== null) list = list.filter((song) => song.id === state.randomId);
  return list;
}
const MV_DATABASE_URL = "https://raw.githubusercontent.com/aed424904/pjsk-2dmv-database/main/output/database_v2.json";
const MV_DURATION_SOURCE_URLS = [
  "https://raw.githubusercontent.com/aed424904/pjsk-2dmv-database/main/fetch_youtube_playlist/playlist_official_2dmv_20261206_054532.json",
  "https://raw.githubusercontent.com/aed424904/pjsk-2dmv-database/main/fetch_youtube_playlist/playlist_commissioned_original_mv_20261206_054533.json",
];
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
    const mvSignal = AbortSignal.timeout(15000);
    const [playlistResult, originalsResult, officialDurationResult, originalDurationResult] = await Promise.allSettled([
      fetch(MV_DATABASE_URL, { cache: "force-cache", signal: mvSignal }).then((response) => {
        if (!response.ok) throw new Error("2DMV 資料來源暫時無法連線");
        return response.json();
      }),
      fetch(dataRoot + "/musicOriginals.json", { cache: "force-cache", signal: mvSignal }).then((response) => {
        if (!response.ok) throw new Error("官方歌曲原曲資料暫時無法連線");
        return response.json();
      }),
      ...MV_DURATION_SOURCE_URLS.map((url) => fetch(url, { cache: "force-cache", signal: mvSignal }).then((response) => {
        if (!response.ok) throw new Error("MV 時長資料暫時無法連線");
        return response.json();
      })),
    ]);
    const playlistAvailable = playlistResult.status === "fulfilled" && Array.isArray(playlistResult.value?.songs);
    const originalsAvailable = originalsResult.status === "fulfilled" && Array.isArray(originalsResult.value);
    if (!playlistAvailable && !originalsAvailable) throw new Error("MV 影片索引與官方原曲資料都無法載入");
    const durationByVideoId = new Map();
    for (const result of [officialDurationResult, originalDurationResult]) {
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
        const songId = Number(entry.sekaiMusicId);
        if (!Number.isInteger(songId) || !Array.isArray(entry.videos)) continue;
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
      if (songsLoaded) {
        $("#songDataStatus").textContent = "MV 資料暫時無法載入，可點擊歌曲卡片中的重試按鈕。";
        renderSongs();
      }
    }
    mvLoadPromises.delete(region);
    return null;
  });
  mvLoadPromises.set(region, task);
  return task;
}
function renderSongMv(song) {
  const videos = state.mvBySong.get(Number(song.id)) || [];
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
    const songVideos = state.mvBySong.get(Number(song.id)) || [];
    const primaryMv = songVideos.find((video) => video.type === "official_2dmv" && formatMvDuration(video.duration)) || songVideos.find((video) => formatMvDuration(video.duration));
    const duration = formatMvDuration(primaryMv?.duration);
    const meta = (song.composer || song.lyricist || "作曲者未提供") + (duration ? "　MV " + duration : "");
    return '<article class="song-card" data-song-id="' + song.id + '">' +
      '<div class="song-card-head"><div><h3>' + escapeHTML(song.title) + '</h3><div class="song-card-meta">' + escapeHTML(meta) + '</div></div>' +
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
  $("#songDataStatus").textContent = "顯示 " + visibleBatch.length.toLocaleString("zh-TW") + " / " + songs.length.toLocaleString("zh-TW") + " 首歌曲 伺服器 " + REGION_NAMES[$("#songRegion").value];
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
function applySongCatalogue(songs, charts) {
  const now = Date.now();
  state.songs = songs.filter((song) =>
    song.title && !song.isFullLength &&
    Number.isInteger(Number(song.id)) &&
    Number.isFinite(Number(song.publishedAt)) &&
    Number(song.publishedAt) <= now
  );
  const availableSongIds = new Set(state.songs.map((song) => Number(song.id)));
  state.difficulties = charts.filter((chart) =>
    availableSongIds.has(Number(chart.musicId)) && chart.musicDifficulty
  );
  indexCharts(state.difficulties);
  songsLoaded = true;
  applySharedPlaylist($("#songRegion").value);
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
    applySongCatalogue(cached.songs, cached.charts);
    const fresh = Date.now() - Number(cached.savedAt || 0) < SONG_CACHE_TTL;
    status.textContent = REGION_NAMES[region] + "歌曲資料已從本機快取載入 共 " +
      state.songs.length.toLocaleString("zh-TW") + " 首";
    if (fresh) return;
    status.textContent += " 正在背景檢查更新";
  }
  try {
    const catalogueSignal = AbortSignal.timeout(15000);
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
$("#songRegion").value = readStorage("pjskSongRegion", "tw");
try {
  const encodedPlaylist = new URLSearchParams(location.search).get("playlist");
  if (encodedPlaylist) {
    const payload = decodePlaylist(encodedPlaylist);
    if (payload && DATA_REPOS[payload.region] && Array.isArray(payload.songIds) && payload.songIds.length <= 1000) {
      sharedPlaylist = { name: String(payload.name || "分享歌單").slice(0, 32), songIds: payload.songIds, region: payload.region };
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
state.playlistFilterIds = Array.isArray(savedSongView.playlistFilterIds) ? new Set(savedSongView.playlistFilterIds) : null;
state.filter = ["all", "favorites"].includes(savedSongView.filter)
  ? savedSongView.filter
  : savedSongView.filter === "playlist" && state.playlistFilterIds
    ? "playlist"
    : "all";
state.randomId = Number.isFinite(Number(savedSongView.randomId)) && savedSongView.randomId !== null ? Number(savedSongView.randomId) : null;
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
  loadSongs($("#songRegion").value);
  loadMvDatabase($("#songRegion").value);
});
state.favorites = new Set(readStorage(STORAGE.favorites, []));

state.playlists = readStorage(STORAGE.playlists, []);

$("#songSearch").addEventListener("input", () => {
  try { sessionStorage.setItem("pjskSongSearchSession", $("#songSearch").value); } catch {}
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
    renderSongs();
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
  if (state.playlists.some((playlist) => playlist.name.toLocaleLowerCase() === name.toLocaleLowerCase())) return window.PJSEKAI?.toast("這個歌單名稱已經存在");
  state.playlists.push({ name, songIds: [] });
  writeStorage(STORAGE.playlists, state.playlists);
  input.value = "";
  renderSongs();
  updateOverview();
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
    state.playlists.splice(index, 1);
    writeStorage(STORAGE.playlists, state.playlists);
    renderSongs();
    updateOverview();
  } else {
    state.playlistFilterIds = new Set(playlist.songIds);
    state.filter = "playlist";
    state.randomId = null;
    saveSongView();
    syncSongFilterButtons();
    renderSongs();
    $("#songList").scrollIntoView({ behavior: "smooth", block: "start" });
  }
});
window.PJSEKAI = { ...(window.PJSEKAI || {}), refreshCloudSongData: () => {
  state.favorites = new Set(readStorage(STORAGE.favorites, []));

  state.playlists = readStorage(STORAGE.playlists, []);
  const cloudRegion = readStorage("pjskSongRegion", "tw");
  const cloudView = readStorage(SONG_VIEW_KEY, {});
  $("#songDifficulty").value = cloudView.difficulty || "";
  $("#songLevel").value = cloudView.level || "";
  $("#songSort").value = cloudView.sort || "title";
  state.playlistFilterIds = Array.isArray(cloudView.playlistFilterIds) ? new Set(cloudView.playlistFilterIds) : null;
  state.filter = ["all", "favorites"].includes(cloudView.filter)
    ? cloudView.filter
    : cloudView.filter === "playlist" && state.playlistFilterIds
      ? "playlist"
      : "all";
  state.randomId = Number.isFinite(Number(cloudView.randomId)) && cloudView.randomId !== null ? Number(cloudView.randomId) : null;
  syncSongFilterButtons();
  if (cloudRegion !== $("#songRegion").value) {
    $("#songRegion").value = cloudRegion;
    window.PJSEKAI?.syncServerSelect?.($("#songRegion"));
    songsLoaded = false;
  }
  if (document.querySelector('.page.active[data-page="songs"]')) {
    if (!songsLoaded) loadSongs(cloudRegion);
    else renderSongs();
  }
} };

function ensureSongsLoaded() {
  loadMvDatabase($("#songRegion").value);
  if (!songsLoaded) loadSongs($("#songRegion").value);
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
