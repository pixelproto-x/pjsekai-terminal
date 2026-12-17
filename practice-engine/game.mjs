import {
  ChartSession,
  convertSekaiSus,
  VisualTimeMap,
  NoteOperateType,
  NoteSimulateJudgement
} from "./engine.bundle.js";

const $ = selector => document.querySelector(selector);
const REGION = {
  jp: "sekai-master-db-diff",
  tw: "sekai-master-db-tc-diff",
  en: "sekai-master-db-en-diff",
  kr: "sekai-master-db-kr-diff",
  cn: "sekai-master-db-cn-diff"
};
const CHART_API = "https://pjsekai-player-api.a0983439343.workers.dev/api/chart/";
const ASSET_REGION = { jp: "jp", tw: "tc", en: "en", kr: "kr", cn: "cn" };
const DIFFS = ["easy", "normal", "hard", "expert", "master", "append"];
const audio = $("#audio");
const canvas = $("#stage");
const ctx = canvas.getContext("2d", { alpha: false });
const JUDGEMENT_NAMES = {
  [NoteSimulateJudgement.Miss]: "MISS",
  [NoteSimulateJudgement.Bad]: "BAD",
  [NoteSimulateJudgement.Good]: "GOOD",
  [NoteSimulateJudgement.Great]: "GREAT",
  [NoteSimulateJudgement.Perfect]: "PERFECT",
  [NoteSimulateJudgement.Just]: "PERFECT"
};
const state = {
  region: "tw",
  songs: [],
  charts: [],
  vocals: [],
  jpMusicIdByBundle: new Map(),
  song: null,
  chart: null,
  document: null,
  session: null,
  visualMap: null,
  noteById: new Map(),
  running: false,
  speed: 7,
  counts: { PERFECT: 0, GREAT: 0, GOOD: 0, BAD: 0, MISS: 0 },
  pointers: new Map(),
  feedback: "",
  feedbackUntil: 0,
  raf: 0,
  lastSnapshot: null,
  audioDiagnostics: []
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const chartTime = () => audio.currentTime * 1000 - (state.document?.bgmOffsetMs || 0);
const status = message => { $("#status").textContent = message; };

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function updateHud(snapshot = state.lastSnapshot) {
  if (!snapshot) return;
  $("#score").textContent = Number(snapshot.score || 0).toLocaleString();
  $("#combo").textContent = String(snapshot.combo || 0);
  $("#judgement").textContent = state.feedback || "READY";
  $("#judgement").className = "judgement " + state.feedback.toLowerCase();
}

function recordJudgement(event) {
  const name = JUDGEMENT_NAMES[event.judgement] || "MISS";
  state.counts[name] = (state.counts[name] || 0) + 1;
  state.feedback = name;
  state.feedbackUntil = performance.now() + 500;
  updateHud();
}

function laneAt(clientX) {
  const rect = canvas.getBoundingClientRect();
  return clamp(((clientX - rect.left) / Math.max(1, rect.width)) * 24 - 0.5, 0, 23.999);
}

function currentSession() {
  if (!state.session || !state.running) return null;
  return state.session;
}

function handlePointerDown(event) {
  const session = currentSession();
  if (!session) return;
  const lane = laneAt(event.clientX);
  const now = chartTime();
  const pointer = {
    lane,
    x: event.clientX,
    y: event.clientY,
    lastX: event.clientX,
    lastY: event.clientY,
    lastAt: performance.now(),
    dx: 0,
    dy: 0,
    velocity: 0
  };
  state.pointers.set(event.pointerId, pointer);
  try { canvas.setPointerCapture(event.pointerId); } catch {}
  session.tap(lane, now, event.pointerId);
  state.lastSnapshot = session.updateReusable(now);
  updateHud(state.lastSnapshot);
}

function handlePointerMove(event) {
  const session = currentSession();
  const pointer = state.pointers.get(event.pointerId);
  if (!session || !pointer) return;
  const nowPerf = performance.now();
  const deltaMs = Math.max(1, nowPerf - pointer.lastAt);
  const dx = event.clientX - pointer.lastX;
  const dy = event.clientY - pointer.lastY;
  const lane = laneAt(event.clientX);
  pointer.dx = dx;
  pointer.dy = dy;
  pointer.velocity = Math.hypot(dx, dy) / deltaMs;
  pointer.lane = lane;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.lastX = event.clientX;
  pointer.lastY = event.clientY;
  pointer.lastAt = nowPerf;

  session.trace(lane, chartTime(), event.pointerId);
  if (pointer.velocity >= 0.35) {
    session.flick(lane, { dx, dy }, chartTime(), event.pointerId);
  }
  state.lastSnapshot = session.updateReusable(chartTime());
  updateHud(state.lastSnapshot);
}

function handlePointerUp(event) {
  const session = currentSession();
  const pointer = state.pointers.get(event.pointerId);
  if (session && pointer) {
    const lane = laneAt(event.clientX);
    if (pointer.velocity >= 0.35) {
      session.flick(lane, { dx: pointer.dx, dy: pointer.dy }, chartTime(), event.pointerId);
    }
    session.release(lane, chartTime(), event.pointerId);
    session.cancel(event.pointerId);
    state.lastSnapshot = session.updateReusable(chartTime());
    updateHud(state.lastSnapshot);
  } else if (session) {
    session.cancel(event.pointerId);
  }
  state.pointers.delete(event.pointerId);
}

function noteCenterX(note, width) {
  return ((note.pos + note.size / 2) / 24) * width;
}

function drawSlideLines(nowVisual, hitY, topY, pxPerMs, width) {
  const chart = state.document?.chart;
  if (!chart) return;
  for (const line of chart.lines) {
    if (line.kind !== "long") continue;
    const points = line.noteIds
      .map(id => state.noteById.get(id))
      .filter(note => note && note.sekai?.kind !== "attach")
      .sort((a, b) => a.timeMs - b.timeMs);
    if (points.length < 2) continue;
    ctx.strokeStyle = line.critical ? "#f59bb5" : "#4de0b5";
    ctx.globalAlpha = 0.62;
    ctx.lineWidth = Math.max(5, width / 95);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach((note, index) => {
      const visual = state.visualMap.toScaledTimeMs(note.timeMs);
      const x = noteCenterX(note, width);
      const y = hitY - (visual - nowVisual) * pxPerMs;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawNote(note, nowVisual, hitY, topY, pxPerMs, width) {
  if (!note.visible || state.lastSnapshot?.noteState?.isProcessed(note.id)) return;
  const visual = state.visualMap.toScaledTimeMs(note.timeMs);
  const delta = visual - nowVisual;
  const y = hitY - delta * pxPerMs;
  if (y < topY - 28 || y > hitY + 80) return;

  const left = (note.pos / 24) * width;
  const noteWidth = Math.max(8, (note.size / 24) * width);
  const center = left + noteWidth / 2;
  const kind = note.sekai?.kind;
  const flick = note.operateType === NoteOperateType.Flick ||
    note.operateType === NoteOperateType.SlideEndFlick;
  const trace = note.operateType === NoteOperateType.Trace ||
    note.operateType === NoteOperateType.SlideBeginTrace ||
    note.operateType === NoteOperateType.SlideConnectionTrace ||
    note.operateType === NoteOperateType.SlideEndTrace;

  ctx.fillStyle = note.critical ? "#ff8aa8" : flick ? "#ffd36b" : trace ? "#a9e6a5" :
    kind?.startsWith("slide") ? "#65e3c1" : "#f4f7ff";

  if (kind === "slide-tick") {
    ctx.beginPath();
    ctx.arc(center, y, Math.max(3, noteWidth * 0.12), 0, Math.PI * 2);
    ctx.fill();
  } else if (flick) {
    const radius = Math.max(7, Math.min(noteWidth * 0.55, 16));
    ctx.beginPath();
    ctx.moveTo(center, y - radius);
    ctx.lineTo(center + radius, y);
    ctx.lineTo(center, y + radius);
    ctx.lineTo(center - radius, y);
    ctx.closePath();
    ctx.fill();
    const direction = note.sekai?.direction || "up";
    ctx.strokeStyle = "#18233b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (direction === "left") {
      ctx.moveTo(center + radius * 0.45, y);
      ctx.lineTo(center - radius * 0.4, y);
    } else if (direction === "right") {
      ctx.moveTo(center - radius * 0.45, y);
      ctx.lineTo(center + radius * 0.4, y);
    } else {
      ctx.moveTo(center, y + radius * 0.45);
      ctx.lineTo(center, y - radius * 0.4);
    }
    ctx.stroke();
  } else {
    const height = trace ? 4 : Math.max(8, Math.min(18, noteWidth * 0.28));
    ctx.beginPath();
    ctx.roundRect(left, y - height / 2, noteWidth, height, Math.min(8, height / 2));
    ctx.fill();
  }
}

function draw(now, snapshot) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  ctx.fillStyle = "#0b1020";
  ctx.fillRect(0, 0, width, height);
  const hitY = height * 0.84;
  const topY = height * 0.06;
  const laneWidth = width / 12;
  for (let lane = 0; lane <= 12; lane++) {
    const x = lane * laneWidth;
    ctx.strokeStyle = lane === 0 || lane === 12 ? "#4c5b7a" : "#273450";
    ctx.lineWidth = lane === 0 || lane === 12 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x, height * 0.94);
    ctx.stroke();
  }
  ctx.fillStyle = "#8a9cbd";
  ctx.font = "12px system-ui";
  ctx.textAlign = "center";
  for (let lane = 0; lane < 12; lane++) {
    ctx.fillText(String(lane + 1), lane * laneWidth + laneWidth / 2, height * 0.965);
  }
  ctx.strokeStyle = "#dce8ff";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, hitY);
  ctx.lineTo(width, hitY);
  ctx.stroke();

  const nowVisual = state.visualMap ? state.visualMap.toScaledTimeMs(now) : now;
  const visibleAheadMs = 4200 * (7 / state.speed);
  const pxPerMs = (hitY - topY) / visibleAheadMs;
  drawSlideLines(nowVisual, hitY, topY, pxPerMs, width);
  for (const note of (state.document?.chart.notes || [])) {
    drawNote(note, nowVisual, hitY, topY, pxPerMs, width);
  }
  if (state.feedback && state.feedbackUntil > performance.now()) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(state.feedback, width / 2, height * 0.68);
  }
  canvas.dataset.chartTimeMs = String(snapshot?.timeMs ?? now);
}

function frame() {
  if (!state.running || !state.session) return;
  const now = chartTime();
  state.lastSnapshot = state.session.updateReusable(now);
  updateHud(state.lastSnapshot);
  draw(now, state.lastSnapshot);
  if (audio.ended) {
    finishGame();
    return;
  }
  state.raf = requestAnimationFrame(frame);
}

function finishGame() {
  if (!state.running || !state.session) return;
  const snapshot = state.session.finish(chartTime());
  state.lastSnapshot = snapshot;
  updateHud(snapshot);
  state.running = false;
  cancelAnimationFrame(state.raf);
  audio.pause();
  $("#result").hidden = false;
  $("#resultSummary").textContent =
    "分數 " + Number(snapshot.score || 0).toLocaleString() +
    " · MAX COMBO " + snapshot.maxCombo +
    " · PERFECT " + state.counts.PERFECT +
    " · GREAT " + state.counts.GREAT +
    " · GOOD " + state.counts.GOOD +
    " · BAD " + state.counts.BAD +
    " · MISS " + state.counts.MISS;
  $("#start").disabled = false;
  status("演奏完成");
}

function resetGame() {
  state.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, BAD: 0, MISS: 0 };
  state.pointers.clear();
  state.feedback = "";
  state.feedbackUntil = 0;
  if (state.session) {
    audio.currentTime = 0;
    state.lastSnapshot = state.session.reset(-(state.document?.bgmOffsetMs || 0));
    updateHud(state.lastSnapshot);
  }
  $("#result").hidden = true;
  draw(chartTime(), state.lastSnapshot);
}

async function loadCatalog() {
  state.region = $("#region").value;
  const root = "https://sekai-world.github.io/" + REGION[state.region];
  status("正在載入歌曲與難度資料…");
  const request = async name => {
    const response = await fetch(root + "/" + name + ".json", {
      cache: "no-cache",
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error(name + " 載入失敗 HTTP " + response.status);
    const value = await response.json();
    if (!Array.isArray(value)) throw new Error(name + " 資料格式不正確");
    return value;
  };
  const [songs, difficulties, vocals, jpSongs] = await Promise.all([
    request("musics"),
    request("musicDifficulties"),
    request("musicVocals"),
    state.region === "jp" ? Promise.resolve(null) : fetch(
      "https://sekai-world.github.io/sekai-master-db-diff/musics.json",
      { cache: "no-cache", signal: AbortSignal.timeout(20000) }
    ).then(response => {
      if (!response.ok) throw new Error("日服歌曲索引載入失敗 HTTP " + response.status);
      return response.json();
    })
  ]);
  state.songs = songs.filter(song => song && song.title && !song.isFullLength);
  state.charts = difficulties;
  state.vocals = vocals;
  state.jpMusicIdByBundle = new Map(
    (jpSongs || songs).filter(song => song?.assetbundleName)
      .map(song => [String(song.assetbundleName), Number(song.id)])
  );
  renderSongOptions();
  status("歌曲資料已載入 " + state.songs.length + " 首");
}

function renderSongOptions() {
  const query = $("#search").value.trim().toLocaleLowerCase();
  const matches = state.songs.filter(song =>
    !query ||
    String(song.title).toLocaleLowerCase().includes(query) ||
    String(song.composer || "").toLocaleLowerCase().includes(query)
  ).slice(0, 300);
  $("#song").innerHTML = matches.map(song =>
    '<option value="' + song.id + '">' + escapeHtml(song.title) + " · " +
    escapeHtml(song.composer || "") + "</option>"
  ).join("");
  $("#song").disabled = !matches.length;
  renderDifficulties();
}

function renderDifficulties() {
  const id = Number($("#song").value);
  const list = state.charts.filter(chart => Number(chart.musicId) === id);
  $("#difficulty").innerHTML = DIFFS.filter(difficulty =>
    list.some(chart => chart.musicDifficulty === difficulty)
  ).map(difficulty => {
    const chart = list.find(item => item.musicDifficulty === difficulty);
    return '<option value="' + difficulty + '">' + difficulty.toUpperCase() +
      " · Lv." + chart.playLevel + "</option>";
  }).join("");
  renderVocals();
}

function syncLoadButton() {
  $("#load").disabled = !state.songs.length || !$("#song").value ||
    !$("#difficulty").value || !$("#vocal").value;
}

function renderVocals() {
  const id = Number($("#song").value);
  const list = state.vocals.filter(vocal =>
    Number(vocal.musicId) === id && vocal.assetbundleName
  );
  const order = ["original_song", "sekai", "virtual_singer", "another_vocal", "streaming_live", "instrumental"];
  list.sort((a, b) =>
    (order.indexOf(a.musicVocalType) < 0 ? 99 : order.indexOf(a.musicVocalType)) -
    (order.indexOf(b.musicVocalType) < 0 ? 99 : order.indexOf(b.musicVocalType)) ||
    a.seq - b.seq
  );
  $("#vocal").innerHTML = list.map(vocal =>
    '<option value="' + escapeHtml(vocal.assetbundleName) + '">' +
    escapeHtml(vocal.caption || vocal.musicVocalType) + " · " +
    escapeHtml(vocal.assetbundleName) + "</option>"
  ).join("");
  syncLoadButton();
}

async function waitForAudio(url, format) {
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  return new Promise(resolve => {
    let settled = false;
    const finish = ready => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      audio.removeEventListener("canplay", onReady);
      audio.removeEventListener("error", onError);
      resolve({
        ready,
        url,
        format,
        errorCode: audio.error?.code ?? null,
        errorMessage: audio.error?.message || "",
        networkState: audio.networkState,
        readyState: audio.readyState
      });
    };
    const onReady = () => finish(true);
    const onError = () => finish(false);
    const timeout = setTimeout(() => finish(false), 12000);
    audio.addEventListener("canplay", onReady, { once: true });
    audio.addEventListener("error", onError, { once: true });
    audio.src = url;
    audio.preload = "auto";
    audio.load();
  });
}

async function prepareGame() {
  const song = state.songs.find(item => Number(item.id) === Number($("#song").value));
  const chart = state.charts.find(item =>
    Number(item.musicId) === Number(song?.id) &&
    item.musicDifficulty === $("#difficulty").value
  );
  const vocal = state.vocals.find(item =>
    Number(item.musicId) === Number(song?.id) &&
    item.assetbundleName === $("#vocal").value
  );
  if (!song || !chart || !vocal) throw new Error("歌曲、難度或音源資料不完整");

  $("#load").disabled = true;
  $("#start").disabled = true;
  status("正在取得 " + state.region.toUpperCase() + " 官方 SUS 譜面…");
  const chartUrl = new URL(CHART_API + state.region + "/" + song.id + "/" + chart.musicDifficulty);
  const jpMusicId = state.jpMusicIdByBundle.get(String(song.assetbundleName || ""));
  if (jpMusicId && state.region !== "jp") chartUrl.searchParams.set("jpMusicId", String(jpMusicId));
  const response = await fetch(chartUrl, {
    cache: "force-cache",
    signal: AbortSignal.timeout(25000)
  });
  if (!response.ok) {
    let detail = "";
    try { detail = (await response.json()).error || ""; } catch {}
    throw new Error("譜面取得失敗 HTTP " + response.status + (detail ? " · " + detail : ""));
  }
  const sus = await response.text();
  if (!sus || !/#BPM[0-9A-Z]{2}:/i.test(sus)) {
    throw new Error("譜面來源沒有回傳有效 SUS");
  }

  status("使用 Project SEKAI SUS adapter 解析完整譜面…");
  const document = convertSekaiSus(sus, { sourceUrl: chartUrl.href });
  const playable = document.chart.notes.filter(note => note.judged);
  if (!playable.length) throw new Error("SUS 解析後沒有可判定的音符");

  const bundle = vocal.assetbundleName;
  const assetRegion = ASSET_REGION[state.region];
  let audioReady = false;
  state.audioDiagnostics = [];
  // Regional asset buckets contain region-exclusive music; shared songs can
  // be absent there and remain in the JP bucket. Prefer the selected region,
  // then fall back to JP for shared vocal bundles.
  const assetRegions = [...new Set([assetRegion, ...(state.region === "jp" ? [] : ["jp"])])];
  for (const regionCode of assetRegions) {
    for (const format of ["mp3", "wav", "flac"]) {
      const url = "https://storage.sekai.best/sekai-" + regionCode +
        "-assets/music/long/" + bundle + "/" + bundle + "." + format;
      const result = await waitForAudio(url, format);
      state.audioDiagnostics.push({ ...result, regionCode });
      if (result.ready) {
        audioReady = true;
        break;
      }
    }
    if (audioReady) break;
  }
  if (!audioReady) {
    const detail = state.audioDiagnostics.map(item =>
      item.regionCode + "/" + item.format + ": code=" + item.errorCode +
      ", network=" + item.networkState +
      ", ready=" + item.readyState +
      (item.errorMessage ? ", " + item.errorMessage : "") +
      ", url=" + item.url
    ).join(" | ");
    throw new Error("官方音源無法載入（" + bundle + "）： " + detail);
  }

  const session = new ChartSession(document.chart, { mode: "play", assistLevel: 0 });
  session.on("judgement", recordJudgement);
  state.song = song;
  state.chart = chart;
  state.document = document;
  state.session = session;
  state.visualMap = new VisualTimeMap(document.chart.timeScaleChanges);
  state.noteById = new Map(document.chart.notes.map(note => [note.id, note]));
  state.lastSnapshot = session.snapshot();
  $("#loadedTitle").textContent =
    song.title + " · " + chart.musicDifficulty.toUpperCase() + " Lv." + chart.playLevel;
  $("#start").disabled = false;
  status("準備完成：" + playable.length + " 個判定音符，官方音源已載入");
  resetGame();
}

async function startGame() {
  if (!state.session) return;
  resetGame();
  await audio.play();
  state.running = true;
  $("#start").disabled = true;
  status("遊玩中 · Cassiopeia 判定核心");
  state.raf = requestAnimationFrame(frame);
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(rect.width * ratio));
  canvas.height = Math.max(1, Math.round(rect.height * ratio));
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  draw(chartTime(), state.lastSnapshot);
}

$("#region").addEventListener("change", () => {
  $("#load").disabled = true;
  $("#start").disabled = true;
  state.songs = [];
  state.charts = [];
  state.vocals = [];
  state.session = null;
  state.document = null;
  state.visualMap = null;
  $("#song").innerHTML = "";
  $("#difficulty").innerHTML = "";
  $("#vocal").innerHTML = "";
  loadCatalog()
    .then(syncLoadButton)
    .catch(error => {
      status("歌曲資料載入失敗：" + error.message);
      syncLoadButton();
    });
});
$("#search").addEventListener("input", renderSongOptions);
$("#song").addEventListener("change", renderDifficulties);
$("#load").addEventListener("click", () => {
  prepareGame()
    .catch(error => {
      status("準備失敗：" + (error.message || "歌曲準備失敗"));
      $("#start").disabled = true;
    })
    .finally(syncLoadButton);
});
$("#start").addEventListener("click", () =>
  startGame().catch(error => status("無法開始播放：" + error.message))
);
$("#speed").addEventListener("input", () => {
  state.speed = Number($("#speed").value);
  $("#speedValue").textContent = state.speed.toFixed(1);
  draw(chartTime(), state.lastSnapshot);
});
canvas.addEventListener("pointerdown", handlePointerDown);
canvas.addEventListener("pointermove", handlePointerMove);
canvas.addEventListener("pointerup", handlePointerUp);
canvas.addEventListener("pointercancel", event => {
  state.session?.cancel(event.pointerId);
  state.pointers.delete(event.pointerId);
});
window.addEventListener("resize", resize);
audio.addEventListener("ended", finishGame);
state.speed = Number($("#speed").value);
$("#speedValue").textContent = state.speed.toFixed(1);
resize();

if (new URLSearchParams(location.search).get("test") === "1") {
  Object.defineProperty(window, "__PJSK_TEST__", {
    value: {
      loaded: () => Boolean(state.document && state.session),
      audioReady: () => audio.readyState >= 3,
      audioTime: () => audio.currentTime,
      chartTime: () => chartTime(),
      offset: () => state.document?.bgmOffsetMs ?? 0,
      combo: () => state.lastSnapshot?.combo ?? 0,
      score: () => state.lastSnapshot?.score ?? 0,
      counts: () => ({ ...state.counts }),
      pointerCount: () => state.pointers.size,
      selected: () => ({
        region: state.region,
        songId: state.song?.id ?? Number($("#song").value),
        songTitle: state.song?.title ?? "",
        vocalBundle: $("#vocal").value
      }),
      audioDiagnostics: () => state.audioDiagnostics.map(item => ({ ...item })),
      notes: () => state.document?.chart.notes
        .filter(note => note.sekai?.kind === "tap" && note.judged)
        .map(note => ({
          id: note.id,
          timeMs: note.timeMs,
          pos: note.pos,
          size: note.size,
          processed: state.lastSnapshot?.noteState?.isProcessed(note.id) ?? false
        })) ?? []
    },
    configurable: false
  });
}

loadCatalog()
  .then(() => {
    syncLoadButton();
    status("歌曲資料已載入 " + state.songs.length + " 首");
  })
  .catch(error => {
    syncLoadButton();
    status("歌曲資料載入失敗：" + error.message);
  });
