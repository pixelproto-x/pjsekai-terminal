import {
  ChartSession,
  convertSekaiSus,
  VisualTimeMap,
  NoteOperateType,
  NoteSimulateJudgement
} from "./engine.bundle.js?v=20261226-pjsk-core-v1";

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
const haneokaStage = $("#haneokaStage");
const mmwFrame = $("#mmwPreview");
const legacyTestMode = new URLSearchParams(location.search).get("legacy") === "1";
const MOESEKAI_PREVIEW_URL = "https://pjsk.moe/zh-tw/chart-preview/";
const MOESEKAI_ASSET_ORIGIN = "https://storage.pjsk.moe";
const ctx = canvas.getContext("2d", { alpha: false });
const JUDGEMENT_NAMES = {
  [NoteSimulateJudgement.Miss]: "MISS",
  [NoteSimulateJudgement.Bad]: "BAD",
  [NoteSimulateJudgement.Good]: "GOOD",
  [NoteSimulateJudgement.Great]: "GREAT",
  [NoteSimulateJudgement.Perfect]: "PERFECT",
  [NoteSimulateJudgement.Just]: "PERFECT"
};
const SETTINGS_KEY = "pjskDojoSettingsV1";
function readPracticeSettings() {
  try {
    const value = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}
const savedSettings = readPracticeSettings();
function persistPracticeSettings() {
  const settings = {
    ...readPracticeSettings(),
    speed: state.speed.toFixed(1),
    mirror: state.mirror,
    sudden: state.sudden,
    hidden: state.hidden,
    loopA: Number(state.loop.a || 0).toFixed(1),
    loopB: Number(state.loop.b || 0).toFixed(1),
    loopEnabled: state.loop.enabled === true,
    musicVolume: state.musicVolume,
    noteSoundEnabled: state.noteSoundEnabled,
    noteSoundVolume: state.noteSoundVolume,
    effects: state.effects,
    judgementOffsetMs: state.judgementOffsetMs,
    totalPower: state.totalPower,
    feverEnabled: state.feverEnabled
  };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    state.settingsStorageError = null;
    return settings;
  } catch (error) {
    state.settingsStorageError = error?.message || String(error);
    return null;
  }
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const state = {
  region: "tw",
  songs: [],
  charts: [],
  vocals: [],
  jpMusicIdByBundle: new Map(),
  song: null,
  chart: null,
  document: null,
  susText: "",
  mmwPreviewOpen: false,
  haneokaPlayer: null,
  haneokaGeneration: 0,
  haneokaTime: 0,
  haneokaDuration: 0,
  haneokaMaxCombo: 0,
  haneokaLoopJumping: false,
  session: null,
  visualMap: null,
  noteById: new Map(),
  slideLines: [],
  renderNotes: [],
  renderedNoteCount: 0,
  running: false,
  paused: false,
  speed: clamp(Number(savedSettings.speed) || 7, 1, 12),
  musicVolume: clamp(Number(savedSettings.musicVolume ?? 80), 0, 100),
  noteSoundEnabled: savedSettings.noteSoundEnabled !== false,
  noteSoundVolume: clamp(Number(savedSettings.noteSoundVolume ?? 70), 0, 100),
  effects: savedSettings.effects !== false,
  judgementOffsetMs: clamp(Number(savedSettings.judgementOffsetMs) || 0, -250, 250),
  totalPower: clamp(Number(savedSettings.totalPower) || 0, 0, 1_000_000),
  feverEnabled: savedSettings.feverEnabled === true,
  feedbackTiming: "",
  lastHaneokaJudgement: null,
  haneokaOptionsApplied: null,
  haneokaOptionsQueue: Promise.resolve(),
  counts: { PERFECT: 0, GREAT: 0, GOOD: 0, BAD: 0, MISS: 0 },
  pointers: new Map(),
  feedback: "",
  feedbackUntil: 0,
  raf: 0,
  lastSnapshot: null,
  audioDiagnostics: [],
  mirror: savedSettings.mirror === true,
  sudden: savedSettings.sudden === true,
  hidden: savedSettings.hidden === true,
  loop: {
    a: Math.max(0, Number(savedSettings.loopA) || 0),
    b: Math.max(0, Number(savedSettings.loopB) || 0),
    enabled: savedSettings.loopEnabled === true && Number(savedSettings.loopB) > Number(savedSettings.loopA)
  },
  localAudioFile: null,
  localAudioUrl: null,
  lastPointer: null,
  settingsStorageError: null
};
persistPracticeSettings();

const chartTime = () => (state.haneokaPlayer
  ? state.haneokaPlayer.snapshot.time * 1000
  : audio.currentTime * 1000) - (state.document?.bgmOffsetMs || 0);
const status = message => { $("#status").textContent = message; };
if (!legacyTestMode) {
  canvas.hidden = true;
  haneokaStage.hidden = false;
  haneokaStage.textContent = "載入歌曲後將啟動 3D 實戰舞台";
  $("#sudden").disabled = true;
  $("#hidden").disabled = true;
  $("#sudden").closest("label").title = "目前 3D 引擎不支援 Sudden";
  $("#hidden").closest("label").title = "目前 3D 引擎不支援 Hidden";
}

async function disposeHaneokaPlayer() {
  state.haneokaGeneration++;
  const player = state.haneokaPlayer;
  state.haneokaPlayer = null;
  if (player) await player.dispose();
}

function updateHaneokaHud(result = {}) {
  if (result.score != null) $("#score").textContent = Number(result.score).toLocaleString();
  if (result.combo != null) $("#combo").textContent = String(result.combo);
  if (state.feedback) {
    $("#judgement").textContent = state.feedback +
      (state.feedbackTiming ? " · " + state.feedbackTiming : "");
    $("#judgement").className = "judgement " + state.feedback.toLowerCase();
  }
}

function applyHaneokaOptions() {
  const player = state.haneokaPlayer;
  if (!player || legacyTestMode) return;
  const options = {
    volume: state.musicVolume / 100,
    noteSoundEnabled: state.noteSoundEnabled,
    noteSoundVolume: state.noteSoundVolume / 100,
    settings: {
      effects: state.effects,
      showFastSlow: false,
      showPerfectFastSlow: false,
      showJudgeOffsetMs: false,
      judgeResultPosition: "none"
    }
  };
  state.haneokaOptionsQueue = state.haneokaOptionsQueue
    .catch(() => {})
    .then(async () => {
      if (state.haneokaPlayer !== player) return;
      await player.setOptions(options);
      if (state.haneokaPlayer === player) {
        state.haneokaOptionsApplied = { ...options, settings: { ...options.settings } };
      }
    })
    .catch(error => status("套用音效／特效設定失敗：" + error.message));
}

function formatJudgementTiming(diffMs) {
  if (!Number.isFinite(Number(diffMs))) return "";
  const value = Number(diffMs);
  if (value === 0) return "EXACT";
  return (value < 0 ? "FAST " : "LATE ") + Math.abs(Math.round(value)) + "ms";
}

function recordHaneokaJudgement(result = {}) {
  const noteId = result.note?.id;
  const judgedAtMs = result.judgedAtMs;
  state.lastHaneokaJudgement = {
    noteId: Number.isSafeInteger(noteId) ? noteId : null,
    judgedAtMs: Number.isFinite(judgedAtMs) ? judgedAtMs : null,
    diffMs: Number.isFinite(result.diffMs) ? result.diffMs : null
  };
  if (state.lastHaneokaJudgement.noteId === null ||
      state.lastHaneokaJudgement.judgedAtMs === null) {
    status("3D 引擎回報的判定事件缺少音符 ID／時間（僅供診斷）。");
    return;
  }
  // Raw pointer input is judged by the local Project SEKAI session.
  // Keep renderer judgements for diagnostics only to avoid double-counting.
}

async function mountHaneokaPractice(chartDocument) {
  await disposeHaneokaPlayer();
  const generation = state.haneokaGeneration;
  const audioUrl = state.localAudioUrl ||
    state.audioDiagnostics.find(item => item.ready)?.url;
  if (!audioUrl) throw new Error("找不到已驗證的音源，無法啟動 3D 練習引擎");

  status("正在載入 Haneoka Three.js 3D 實戰引擎…");
  const sdk = await Promise.race([
    import("https://haneoka.org/embed/cassiopeia.js"),
    new Promise((_, reject) => setTimeout(() => reject(new Error("Haneoka SDK 載入逾時")), 25000))
  ]);
  if (generation !== state.haneokaGeneration) return;
  status("Haneoka SDK 已載入，正在建立 3D 場景…");
  const server = "intl";
  haneokaStage.replaceChildren();
  const player = sdk.mountChart(haneokaStage, {
    document: {
      chart: chartDocument.chart,
      audio: audioUrl,
      bgmOffsetMs: chartDocument.bgmOffsetMs || 0
    },
    theme: sdk.haneokaChartTheme({ server }),
    server,
    locale: "zh-TW",
    mode: "play",
    volume: state.musicVolume / 100,
    rate: 1,
    noteSoundEnabled: state.noteSoundEnabled,
    noteSoundVolume: state.noteSoundVolume / 100,
    skin: { currentQuality: 2 },
    settings: {
      noteSpeed: state.speed,
      mirror: state.mirror,
      effects: state.effects,
      showFastSlow: false,
      showPerfectFastSlow: false,
      showJudgeOffsetMs: false,
      judgeResultPosition: "none",
      showJudgementLine: true,
      graphicsQuality: 2
    },
    loadTimeoutMs: 30000,
    onEvent(event) {
      if (generation !== state.haneokaGeneration) return;
      if (event.type === "load") {
        const detail = event.event?.type || event.event?.name || "資源";
        status("載入 3D 舞台：" + detail);
      }
      if (event.type === "error") {
        status("3D 引擎錯誤：" + (event.error?.message || String(event.error)));
      } else if (event.type === "player" && event.name === "judgement") {
        recordHaneokaJudgement(event.args?.[0] || {});
      } else if (event.type === "player" && event.name === "timeupdate") {
        const value = event.args?.[0];
        const seconds = typeof value === "number" ? value : Number(value?.time ?? player.snapshot.time);
        state.haneokaTime = Number.isFinite(seconds) ? seconds : player.snapshot.time;
        state.haneokaDuration = player.snapshot.duration || state.haneokaDuration;
        if (state.session) {
          state.lastSnapshot = state.session.update(
            state.haneokaTime * 1000 - (state.document?.bgmOffsetMs || 0)
          );
          updateHaneokaHud({ score: state.lastSnapshot.score, combo: state.lastSnapshot.combo });
        }
        if (state.haneokaDuration > 0 && state.haneokaTime >= state.haneokaDuration - 0.08 && state.running) {
          finishGame();
          return;
        }
        if (state.loop.enabled && state.loop.b > state.loop.a &&
            state.haneokaTime >= state.loop.b && !state.haneokaLoopJumping) {
          state.haneokaLoopJumping = true;
          player.seek(state.loop.a);
          state.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, BAD: 0, MISS: 0 };
          state.feedback = "";
          state.feedbackTiming = "";
          state.haneokaMaxCombo = 0;
          state.lastSnapshot = state.session?.reset(
            state.loop.a * 1000 - (state.document?.bgmOffsetMs || 0)
          ) ?? state.lastSnapshot;
          updateHaneokaHud({ score: state.lastSnapshot?.score ?? 0, combo: 0 });
          setTimeout(() => { state.haneokaLoopJumping = false; }, 300);
        }
      } else if (event.type === "state") {
        state.haneokaTime = event.snapshot?.time || 0;
        state.haneokaDuration = event.snapshot?.duration || state.haneokaDuration;
      }
    }
  });
  state.haneokaPlayer = player;
  state.haneokaOptionsApplied = {
    volume: state.musicVolume / 100,
    noteSoundEnabled: state.noteSoundEnabled,
    noteSoundVolume: state.noteSoundVolume / 100,
    settings: {
      effects: state.effects,
      showFastSlow: false,
      showPerfectFastSlow: false,
      showJudgeOffsetMs: false,
      judgeResultPosition: "none"
    }
  };
  status("3D 場景已建立，正在載入舞台素材與音源…");
  await Promise.race([
    player.ready,
    new Promise((_, reject) => setTimeout(() => reject(new Error("Haneoka 3D 素材載入逾時")), 45000))
  ]);
  if (generation !== state.haneokaGeneration || state.haneokaPlayer !== player) {
    await player.dispose();
    return;
  }
  canvas.hidden = true;
  haneokaStage.hidden = false;
  $("#laneHint").hidden = true;
  status("3D 實戰舞台已載入：可直接觸控／滑鼠操作音符");
}

function buildMoesekaiPreviewUrl() {
  const song = state.song;
  const chart = state.chart;
  const vocal = state.vocals.find(item =>
    Number(item.musicId) === Number(song?.id) &&
    item.assetbundleName === $("#vocal").value
  );
  if (!song || !chart || !vocal?.assetbundleName) return "";

  const chartRegion = ASSET_REGION[state.region] || "jp";
  const officialAudio = state.audioDiagnostics.find(item =>
    item.ready && item.regionCode !== "local"
  );
  const audioRegion = officialAudio?.regionCode || chartRegion;
  const audioFormat = ["mp3", "wav", "flac"].includes(officialAudio?.format)
    ? officialAudio.format
    : "mp3";
  const assetBase = region => MOESEKAI_ASSET_ORIGIN + "/sekai-" + region + "-assets";
  const musicId = String(song.id).padStart(4, "0");
  const susUrl = assetBase(chartRegion) +
    "/music/music_score/" + musicId + "_01/" + chart.musicDifficulty + ".txt";
  const bundle = vocal.assetbundleName;
  const bgmUrl = assetBase(audioRegion) +
    "/music/long/" + bundle + "/" + bundle + "." + audioFormat;
  const coverBundle = song.assetbundleName;
  const coverUrl = coverBundle
    ? assetBase(chartRegion) + "/music/jacket/" + coverBundle + "/" + coverBundle + ".webp"
    : "";

  const url = new URL(MOESEKAI_PREVIEW_URL);
  url.searchParams.set("sus", susUrl);
  url.searchParams.set("bgm", bgmUrl);
  url.searchParams.set("title", song.title || "");
  url.searchParams.set("difficulty", chart.musicDifficulty.toUpperCase());
  if (coverUrl) url.searchParams.set("cover", coverUrl);
  for (const key of ["composer", "lyricist", "arranger"]) {
    if (song[key]) url.searchParams.set(key, song[key]);
  }
  if (vocal.caption || vocal.musicVocalType) {
    url.searchParams.set("vocal", vocal.caption || vocal.musicVocalType);
  }
  return url.href;
}

function setMmwPreviewOpen(open) {
  if (open && !state.susText) {
    status("請先載入歌曲與譜面，再開啟 3D 譜面預覽。");
    return;
  }
  state.mmwPreviewOpen = open;
  canvas.hidden = open;
  mmwFrame.hidden = !open;
  $("#laneHint").hidden = open;
  $("#mmwToggle").textContent = open ? "返回實戰操作畫面" : "開啟 PJSK 3D 譜面";
  if (!open) {
    mmwFrame.src = "about:blank";
    return;
  }

  const previewUrl = buildMoesekaiPreviewUrl();
  if (!previewUrl) {
    state.mmwPreviewOpen = false;
    canvas.hidden = false;
    mmwFrame.hidden = true;
    $("#laneHint").hidden = false;
    $("#mmwToggle").textContent = "開啟 PJSK 3D 譜面";
    status("無法建立 3D 預覽網址：歌曲或音源資料不完整。");
    return;
  }
  mmwFrame.src = previewUrl;
  status("正在載入 Moesekai 的 MikuMikuWorld 3D 譜面預覽；請在預覽器內按播放。此預覽不取代原本的實戰判定。");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function updateHud(snapshot = state.lastSnapshot) {
  if (!snapshot) return;
  $("#score").textContent = Number(snapshot.score || 0).toLocaleString();
  $("#combo").textContent = String(snapshot.combo || 0);
  $("#judgement").textContent = state.feedback
    ? state.feedback + (state.feedbackTiming ? " · " + state.feedbackTiming : "")
    : "READY";
  $("#judgement").className = "judgement " + state.feedback.toLowerCase();
}

function recordJudgement(event) {
  const name = JUDGEMENT_NAMES[event.judgement] || "MISS";
  state.counts[name] = (state.counts[name] || 0) + 1;
  state.feedback = name;
  state.feedbackTiming = formatJudgementTiming(event.diffMs);
  state.feedbackUntil = performance.now() + 500;
  state.lastSnapshot = state.session?.snapshot() ?? state.lastSnapshot;
  if (state.haneokaPlayer && !legacyTestMode) {
    state.haneokaMaxCombo = Math.max(state.haneokaMaxCombo, event.maxCombo);
    updateHaneokaHud({ score: event.score, combo: event.combo });
  } else updateHud();
}

function laneAt(clientX, clientY, surface = canvas) {
  const rect = surface.getBoundingClientRect();
  const height = Math.max(1, rect.height);
  const y = clientY == null ? rect.top + height * 0.84 : clientY;
  const localY = clamp((y - rect.top) / height, 0, 1);
  const topY = 0.06;
  const hitY = 0.84;
  const depth = clamp((localY - topY) / (hitY - topY), 0, 1);
  // Cassiopeia's native touch mapper uses the judgement span horizontally;
  // its lane coordinate is 0..23 and does not vary with touch Y.
  const perspective = surface === haneokaStage ? 1 : 0.72 + 0.28 * depth;
  const center = rect.left + rect.width / 2;
  const playableWidth = rect.width * perspective;
  const position = (clientX - (center - playableWidth / 2)) / Math.max(1, playableWidth);
  const lane = surface === haneokaStage ? position * 23 : position * 24 - 0.5;
  return clamp(state.mirror ? 23 - lane : lane, 0, 23);
}

function flickVector(dx, dy) {
  return { dx: state.mirror ? -dx : dx, dy };
}

function currentSession() {
  if (!state.session || !state.running) return null;
  return state.session;
}

function inputSurface(event) {
  if (legacyTestMode) return canvas;
  return event.target instanceof Node && haneokaStage.contains(event.target)
    ? haneokaStage
    : null;
}

function handlePointerDown(event) {
  const surface = inputSurface(event);
  if (!surface) return;
  const session = currentSession();
  if (!session) return;
  const lane = laneAt(event.clientX, event.clientY, surface);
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
  const captureTarget = event.target instanceof Element && typeof event.target.setPointerCapture === "function"
    ? event.target
    : surface;
  try { captureTarget.setPointerCapture(event.pointerId); } catch {}
  const judgement = session.tap(lane, now, event.pointerId);
  state.lastPointer = { lane, timeMs: now, noteId: judgement?.note?.id ?? null, judgement: judgement?.judgement ?? null };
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
  const surface = inputSurface(event);
  if (!surface) return;
  const lane = laneAt(event.clientX, event.clientY, surface);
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
    session.flick(lane, flickVector(dx, dy), chartTime(), event.pointerId);
  }
  state.lastSnapshot = session.updateReusable(chartTime());
  updateHud(state.lastSnapshot);
}

function handlePointerUp(event) {
  const session = currentSession();
  const pointer = state.pointers.get(event.pointerId);
  if (session && pointer) {
    const surface = inputSurface(event);
    if (!surface) return;
    const lane = laneAt(event.clientX, event.clientY, surface);
    if (pointer.velocity >= 0.35) {
      session.flick(lane, flickVector(pointer.dx, pointer.dy), chartTime(), event.pointerId);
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

function perspectiveAtY(y, height, topY, hitY) {
  const depth = clamp((y - topY) / Math.max(1, hitY - topY), 0, 1);
  return 0.72 + 0.28 * depth;
}

function projectLaneX(laneX, y, width, height, topY, hitY) {
  const scale = perspectiveAtY(y, height, topY, hitY);
  return width / 2 + (laneX - width / 2) * scale;
}

function noteCenterX(note, width, y, height, topY, hitY) {
  const pos = state.mirror ? 24 - note.pos - note.size : note.pos;
  const center = ((pos + note.size / 2) / 24) * width;
  return projectLaneX(center, y, width, height, topY, hitY);
}

function drawSlideLines(nowVisual, hitY, topY, pxPerMs, width) {
  if (!state.visualMap) return;
  for (const line of state.slideLines) {
    const points = line.points;
    if (points.length < 2) continue;
    ctx.strokeStyle = line.critical ? "#f59bb5" : "#4de0b5";
    ctx.globalAlpha = 0.62;
    ctx.lineWidth = Math.max(5, width / 95);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach((note, index) => {
      const visual = state.visualMap.toScaledTimeMs(note.timeMs);
      const y = hitY - (visual - nowVisual) * pxPerMs;
      const x = noteCenterX(note, width, y, canvas.clientHeight, topY, hitY);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawNote(note, nowVisual, hitY, topY, pxPerMs, width) {
  if (!note.visible || state.lastSnapshot?.noteState?.isProcessed(note.id)) return;
  const visual = state.visualMap.toScaledTimeMs(note.timeMs);
  const delta = visual - nowVisual;
  const y = hitY - delta * pxPerMs;
  if (y < topY - 28 || y > hitY + 80) return;

  const pos = state.mirror ? 24 - note.pos - note.size : note.pos;
  const perspective = perspectiveAtY(y, canvas.clientHeight, topY, hitY);
  const leftAtJudgement = (pos / 24) * width;
  const widthAtJudgement = (note.size / 24) * width;
  const left = projectLaneX(leftAtJudgement, y, width, canvas.clientHeight, topY, hitY);
  const noteWidth = Math.max(6, widthAtJudgement * perspective);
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
    let direction = note.sekai?.direction || "up";
    if (state.mirror) direction = direction === "left" ? "right" : direction === "right" ? "left" : direction;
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
  const topScale = 0.72;
  const topLeft = width * (1 - topScale) / 2;
  const topRight = width - topLeft;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topLeft, topY);
  ctx.lineTo(topRight, topY);
  ctx.lineTo(width, hitY);
  ctx.lineTo(0, hitY);
  ctx.closePath();
  const fieldGradient = ctx.createLinearGradient(0, topY, 0, hitY);
  fieldGradient.addColorStop(0, "#111a2d");
  fieldGradient.addColorStop(1, "#0b1020");
  ctx.fillStyle = fieldGradient;
  ctx.fill();
  ctx.clip();
  for (let lane = 0; lane <= 12; lane++) {
    const bottomX = lane * width / 12;
    const topX = topLeft + lane * (topRight - topLeft) / 12;
    ctx.strokeStyle = lane === 0 || lane === 12 ? "#7185aa" : "#34435f";
    ctx.lineWidth = lane === 0 || lane === 12 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(bottomX, hitY);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "#7185aa";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(topLeft, topY);
  ctx.lineTo(0, hitY);
  ctx.moveTo(topRight, topY);
  ctx.lineTo(width, hitY);
  ctx.stroke();
  ctx.fillStyle = "#8a9cbd";
  ctx.font = "12px system-ui";
  ctx.textAlign = "center";
  for (let lane = 0; lane < 12; lane++) {
    ctx.fillText(String(lane + 1), lane * (width / 12) + (width / 12) / 2, height * 0.965);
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
  const visibleTop = state.sudden ? hitY - (hitY - topY) * 0.48 : topY;
  const visibleBottom = state.hidden ? hitY - 34 : hitY + 80;
  const minVisual = nowVisual - 80 / pxPerMs;
  const maxVisual = nowVisual + (hitY - (topY - 28)) / pxPerMs;
  const notes = state.renderNotes;
  let low = 0;
  let high = notes.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (notes[middle].visualTime < minVisual) low = middle + 1;
    else high = middle;
  }
  const firstVisible = low;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(projectLaneX(0, visibleTop, width, height, topY, hitY), visibleTop);
  ctx.lineTo(projectLaneX(width, visibleTop, width, height, topY, hitY), visibleTop);
  ctx.lineTo(width, Math.min(visibleBottom, hitY + 80));
  ctx.lineTo(0, Math.min(visibleBottom, hitY + 80));
  ctx.closePath();
  ctx.clip();
  drawSlideLines(nowVisual, hitY, topY, pxPerMs, width);
  let lastVisible = firstVisible;
  while (lastVisible < notes.length && notes[lastVisible].visualTime <= maxVisual) {
    drawNote(notes[lastVisible].note, nowVisual, hitY, topY, pxPerMs, width);
    lastVisible++;
  }
  state.renderedNoteCount = lastVisible - firstVisible;
  ctx.restore();
  if (state.feedback && state.feedbackUntil > performance.now()) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(state.feedback, width / 2, height * 0.68);
  }
  canvas.dataset.chartTimeMs = String(snapshot?.timeMs ?? now);
}

function resetLoopPass() {
  if (!state.session) return;
  state.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, BAD: 0, MISS: 0 };
  state.pointers.clear();
  state.lastPointer = null;
  state.feedback = "";
  state.feedbackTiming = "";
  state.feedbackUntil = 0;
  state.lastSnapshot = state.session.reset(chartTime());
  updateHud(state.lastSnapshot);
}

function frame() {
  if (!state.running || !state.session) return;
  if (state.loop.enabled && state.loop.b > state.loop.a && audio.currentTime >= state.loop.b) {
    audio.currentTime = state.loop.a;
    resetLoopPass();
  }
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
  if (state.haneokaPlayer && !legacyTestMode) {
    state.running = false;
    state.paused = false;
    state.haneokaPlayer.pause();
    state.lastSnapshot = state.session.finish(chartTime());
    updateHaneokaHud({ score: state.lastSnapshot.score, combo: state.lastSnapshot.combo });
    $("#result").hidden = false;
    $("#resultSummary").textContent =
      "分數 " + Number(state.lastSnapshot.score || 0).toLocaleString() +
      " · MAX COMBO " + state.lastSnapshot.maxCombo +
      " · PERFECT " + state.counts.PERFECT +
      " · GREAT " + state.counts.GREAT +
      " · GOOD " + state.counts.GOOD +
      " · BAD " + state.counts.BAD +
      " · MISS " + state.counts.MISS;
    $("#start").disabled = false;
    $("#start").textContent = "重新遊玩";
    status("演奏完成");
    return;
  }
  const snapshot = state.session.finish(chartTime());
  state.lastSnapshot = snapshot;
  updateHud(snapshot);
  state.running = false;
  state.paused = false;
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
  $("#start").textContent = "重新遊玩";
  status("演奏完成");
}

function resetGame() {
  state.paused = false;
  state.haneokaMaxCombo = 0;
  state.haneokaLoopJumping = false;
  $("#start").textContent = "開始遊玩";
  state.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, BAD: 0, MISS: 0 };
  state.pointers.clear();
  state.feedback = "";
  state.feedbackTiming = "";
  state.feedbackUntil = 0;
  state.lastHaneokaJudgement = null;
  if (state.session) {
    const startSeconds = state.loop.enabled ? state.loop.a : 0;
    if (state.haneokaPlayer && !legacyTestMode) state.haneokaPlayer.seek(startSeconds);
    else audio.currentTime = startSeconds;
    state.lastSnapshot = state.session.reset(startSeconds * 1000 - (state.document?.bgmOffsetMs || 0));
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
  if (!legacyTestMode) await disposeHaneokaPlayer();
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
  if (state.localAudioUrl) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    URL.revokeObjectURL(state.localAudioUrl);
    state.localAudioUrl = null;
  }
  if (state.localAudioFile) {
    state.localAudioUrl = URL.createObjectURL(state.localAudioFile);
    const result = await waitForAudio(state.localAudioUrl, "local");
    state.audioDiagnostics.push({ ...result, regionCode: "local" });
    audioReady = result.ready;
    if (!audioReady) throw new Error("本機音源無法解碼，請換一個瀏覽器支援的音訊檔案");
  } else {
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
  }

  state.susText = sus;
  const session = new ChartSession(document.chart, {
    mode: "play",
    assistLevel: 0,
    judgementOffsetMs: state.judgementOffsetMs,
    totalPower: state.totalPower,
    musicLevel: Number(chart.playLevel) || 5,
    feverEnabled: state.feverEnabled
  });
  session.on("judgement", recordJudgement);
  state.song = song;
  state.chart = chart;
  state.document = document;
  state.session = session;
  if (!legacyTestMode) await mountHaneokaPractice(document);
  state.visualMap = new VisualTimeMap(document.chart.timeScaleChanges);
  state.noteById = new Map(document.chart.notes.map(note => [note.id, note]));
  state.renderNotes = document.chart.notes
    .map(note => ({ note, visualTime: state.visualMap.toScaledTimeMs(note.timeMs) }))
    .sort((a, b) => a.visualTime - b.visualTime);
  state.slideLines = document.chart.lines
    .filter(line => line.kind === "long")
    .map(line => ({
      critical: line.critical,
      points: line.noteIds
        .map(id => state.noteById.get(id))
        .filter(note => note && note.sekai?.kind !== "attach")
        .sort((a, b) => a.timeMs - b.timeMs)
    }))
    .filter(line => line.points.length >= 2);
  state.lastSnapshot = session.snapshot();
  syncLoopControls();
  $("#loadedTitle").textContent =
    song.title + " · " + chart.musicDifficulty.toUpperCase() + " Lv." + chart.playLevel;
  $("#start").disabled = false;
  $("#start").textContent = "開始遊玩";
  status((legacyTestMode ? "準備完成" : "3D 實戰舞台已載入 · 準備完成") + "：" + playable.length + " 個判定音符，" + (state.localAudioFile ? "本機音源" : "官方音源") + "已載入");
  resetGame();
}

async function startGame() {
  if (!state.session) return;
  if (!legacyTestMode && state.haneokaPlayer) {
    if (state.running) {
      state.haneokaPlayer.pause();
      state.running = false;
      state.paused = true;
      $("#start").textContent = "繼續遊玩";
      status("已暫停");
      return;
    }
    if (!state.paused) resetGame();
    await state.haneokaPlayer.play();
    state.running = true;
    state.paused = false;
    $("#start").disabled = false;
    $("#start").textContent = "暫停遊玩";
    status("3D 實戰遊玩中 · Cassiopeia 判定核心");
    return;
  }
  if (state.running) {
    state.running = false;
    state.paused = true;
    cancelAnimationFrame(state.raf);
    audio.pause();
    $("#start").disabled = false;
    $("#start").textContent = "繼續遊玩";
    status("已暫停");
    return;
  }
  if (!state.paused) resetGame();
  await audio.play();
  state.running = true;
  state.paused = false;
  $("#start").disabled = false;
  $("#start").textContent = "暫停遊玩";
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
  void disposeHaneokaPlayer().catch(() => {});
  haneokaStage.hidden = true;
  canvas.hidden = !legacyTestMode;
  state.session = null;
  state.document = null;
  state.visualMap = null;
  state.renderNotes = [];
  state.renderedNoteCount = 0;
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
  state.speed = clamp(Number($("#speed").value) || 7, 1, 12);
  $("#speed").value = state.speed.toFixed(1);
  $("#speedValue").textContent = state.speed.toFixed(1);
  persistPracticeSettings();
  if (state.haneokaPlayer && !legacyTestMode) {
    state.haneokaPlayer.setOptions({ settings: { noteSpeed: state.speed } })
      .then(() => {
        if (state.haneokaOptionsApplied) state.haneokaOptionsApplied.settings.noteSpeed = state.speed;
      })
      .catch(error => status("套用速度失敗：" + error.message));
  } else draw(chartTime(), state.lastSnapshot);
});
$("#speed").addEventListener("change", persistPracticeSettings);

function syncTimingControls() {
  $("#judgementOffset").value = String(state.judgementOffsetMs);
}
function syncScoreControls() {
  $("#totalPower").value = state.totalPower > 0 ? String(state.totalPower) : "";
}
$("#totalPower").addEventListener("change", () => {
  const value = Number($("#totalPower").value);
  state.totalPower = Number.isFinite(value) ? clamp(Math.round(value), 0, 1_000_000) : 0;
  syncScoreControls();
  persistPracticeSettings();
  if (state.session) {
    state.lastSnapshot = state.session.setScoringConfig({
      totalPower: state.totalPower,
      musicLevel: Number(state.chart?.playLevel) || 5,
      feverEnabled: state.feverEnabled
    });
    if (state.haneokaPlayer && !legacyTestMode)
      updateHaneokaHud({ score: state.lastSnapshot.score, combo: state.lastSnapshot.combo });
    else updateHud(state.lastSnapshot);
  }
  status(state.totalPower > 0
    ? "PJSK Solo 基礎分數已啟用（未計角色技能；多人 FEVER 可另外勾選）"
    : "目前顯示標準化練習分數");
});
$("#feverEnabled").addEventListener("change", () => {
  state.feverEnabled = $("#feverEnabled").checked;
  persistPracticeSettings();
  if (state.session) {
    state.lastSnapshot = state.session.setScoringConfig({ feverEnabled: state.feverEnabled });
    if (state.haneokaPlayer && !legacyTestMode)
      updateHaneokaHud({ score: state.lastSnapshot.score, combo: state.lastSnapshot.combo });
    else updateHud(state.lastSnapshot);
  }
  status(state.feverEnabled
    ? "多人 FEVER ×1.5 已啟用（只套用譜面 FEVER 區段）"
    : "多人 FEVER 加成已停用");
});
$("#judgementOffset").addEventListener("change", () => {
  const value = Number($("#judgementOffset").value);
  if (!Number.isFinite(value)) {
    syncTimingControls();
    return;
  }
  state.judgementOffsetMs = clamp(Math.round(value), -250, 250);
  state.session?.setOffset(state.judgementOffsetMs);
  syncTimingControls();
  persistPracticeSettings();
  applyHaneokaOptions();
  status("判定調整已設為 " + state.judgementOffsetMs + " ms");
});

function syncAudioControls() {
  $("#musicVolume").value = String(state.musicVolume);
  $("#musicVolumeValue").textContent = state.musicVolume + "%";
  $("#noteSoundEnabled").checked = state.noteSoundEnabled;
  $("#noteSoundVolume").value = String(state.noteSoundVolume);
  $("#noteSoundVolumeValue").textContent = state.noteSoundVolume + "%";
  $("#effects").checked = state.effects;
}
$("#musicVolume").addEventListener("input", () => {
  state.musicVolume = clamp(Number($("#musicVolume").value) || 0, 0, 100);
  $("#musicVolumeValue").textContent = state.musicVolume + "%";
  persistPracticeSettings();
  applyHaneokaOptions();
});
$("#noteSoundEnabled").addEventListener("change", () => {
  state.noteSoundEnabled = $("#noteSoundEnabled").checked;
  persistPracticeSettings();
  applyHaneokaOptions();
});
$("#noteSoundVolume").addEventListener("input", () => {
  state.noteSoundVolume = clamp(Number($("#noteSoundVolume").value) || 0, 0, 100);
  $("#noteSoundVolumeValue").textContent = state.noteSoundVolume + "%";
  persistPracticeSettings();
  applyHaneokaOptions();
});
$("#effects").addEventListener("change", () => {
  state.effects = $("#effects").checked;
  persistPracticeSettings();
  applyHaneokaOptions();
});

function syncLoopControls() {
  const a = Number($("#loopA").value);
  const b = Number($("#loopB").value);
  const valid = Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b > a;
  $("#loopToggle").disabled = !(state.session || state.haneokaPlayer) || (!state.loop.enabled && !valid);
  $("#loopToggle").textContent = state.loop.enabled ? "停用循環" : "啟用循環";
}

function setLoopPoint(which) {
  if (!state.session || !Number.isFinite(audio.currentTime)) {
    status("請先載入歌曲與音源，再設定循環點。");
    return;
  }
  const currentTime = state.haneokaPlayer && !legacyTestMode
    ? state.haneokaPlayer.snapshot.time
    : audio.currentTime;
  const value = Math.max(0, Number(currentTime.toFixed(1)));
  $(which === "a" ? "#loopA" : "#loopB").value = value.toFixed(1);
  state.loop[which] = value;
  persistPracticeSettings();
  syncLoopControls();
  status("已設定循環 " + which.toUpperCase() + "：" + value.toFixed(1) + " 秒");
}

$("#mirror").addEventListener("change", () => {
  state.mirror = $("#mirror").checked;
  persistPracticeSettings();
  if (state.haneokaPlayer && !legacyTestMode) {
    state.haneokaPlayer.setOptions({ settings: { mirror: state.mirror } })
      .catch(error => status("套用 Mirror 失敗：" + error.message));
  } else draw(chartTime(), state.lastSnapshot);
});
$("#sudden").addEventListener("change", () => {
  state.sudden = $("#sudden").checked;
  persistPracticeSettings();
  draw(chartTime(), state.lastSnapshot);
});
$("#hidden").addEventListener("change", () => {
  state.hidden = $("#hidden").checked;
  persistPracticeSettings();
  draw(chartTime(), state.lastSnapshot);
});
$("#setLoopA").addEventListener("click", () => setLoopPoint("a"));
$("#setLoopB").addEventListener("click", () => setLoopPoint("b"));
$("#loopA").addEventListener("input", () => {
  state.loop.a = Math.max(0, Number($("#loopA").value) || 0);
  persistPracticeSettings();
  syncLoopControls();
});
$("#loopB").addEventListener("input", () => {
  state.loop.b = Math.max(0, Number($("#loopB").value) || 0);
  persistPracticeSettings();
  syncLoopControls();
});
$("#loopToggle").addEventListener("click", () => {
  if (state.loop.enabled) state.loop.enabled = false;
  else {
    state.loop.a = Math.max(0, Number($("#loopA").value) || 0);
    state.loop.b = Math.max(0, Number($("#loopB").value) || 0);
    if (state.loop.b <= state.loop.a) {
      status("循環 B 必須大於循環 A。");
      return;
    }
    state.loop.enabled = true;
    if (state.haneokaPlayer && !legacyTestMode) state.haneokaPlayer.seek(state.loop.a);
    else audio.currentTime = state.loop.a;
  }
  persistPracticeSettings();
  syncLoopControls();
  status(state.loop.enabled ? "A–B 循環已啟用" : "A–B 循環已停用");
});
$("#clearLoop").addEventListener("click", () => {
  state.loop = { a: 0, b: 0, enabled: false };
  $("#loopA").value = "0";
  $("#loopB").value = "";
  persistPracticeSettings();
  syncLoopControls();
  status("已清除 A–B 循環");
});
$("#localAudio").addEventListener("change", () => {
  state.localAudioFile = $("#localAudio").files?.[0] || null;
  if (state.session) {
    prepareGame().catch(error => status("音源切換失敗：" + error.message)).finally(syncLoadButton);
  } else {
    status(state.localAudioFile ? "已選取本機音源，載入歌曲時會使用它。" : "已清除本機音源，將使用官方音源。");
  }
});
$("#mmwToggle").hidden = !legacyTestMode;
if (legacyTestMode) {
  $("#mmwToggle").hidden = false;
  $("#mmwToggle").addEventListener("click", () => setMmwPreviewOpen(!state.mmwPreviewOpen));
}
window.addEventListener("pagehide", () => { void disposeHaneokaPlayer().catch(() => {}); }, { once: true });

$("#fullscreen").addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $(".stage-wrap").requestFullscreen();
  } catch (error) {
    status("此瀏覽器或內嵌視窗不允許全螢幕：" + error.message);
  }
});
document.addEventListener("fullscreenchange", () => {
  $("#fullscreen").textContent = document.fullscreenElement ? "退出全螢幕" : "全螢幕";
  resize();
});
canvas.addEventListener("pointerdown", handlePointerDown);
canvas.addEventListener("pointermove", handlePointerMove);
canvas.addEventListener("pointerup", handlePointerUp);
canvas.addEventListener("pointercancel", event => {
  state.session?.cancel(event.pointerId);
  state.pointers.delete(event.pointerId);
});

// Capture at document level so the local PJSK session sees raw stage input
// even if the embedded renderer stops propagation on its canvas.
if (!legacyTestMode) {
  document.addEventListener("pointerdown", handlePointerDown, { capture: true });
  document.addEventListener("pointermove", handlePointerMove, { capture: true });
  document.addEventListener("pointerup", handlePointerUp, { capture: true });
  document.addEventListener("pointercancel", event => {
    if (!inputSurface(event)) return;
    state.session?.cancel(event.pointerId);
    state.pointers.delete(event.pointerId);
  }, { capture: true });
}
window.addEventListener("resize", resize);
audio.addEventListener("ended", finishGame);
state.speed = clamp(Number(savedSettings.speed) || Number($("#speed").value) || 7, 1, 12);
$("#speed").value = state.speed.toFixed(1);
$("#speedValue").textContent = state.speed.toFixed(1);
$("#loopA").value = state.loop.a.toFixed(1);
$("#loopB").value = state.loop.b > 0 ? state.loop.b.toFixed(1) : "";
$("#mirror").checked = state.mirror;
$("#sudden").checked = state.sudden;
$("#hidden").checked = state.hidden;
syncAudioControls();
syncTimingControls();
syncScoreControls();
$("#feverEnabled").checked = state.feverEnabled;
syncLoopControls();
resize();

if (new URLSearchParams(location.search).get("test") === "1") {
  Object.defineProperty(window, "__PJSK_TEST__", {
    value: {
      loaded: () => Boolean(state.document && state.session),
      haneokaReady: () => Boolean(state.haneokaPlayer?.snapshot.phase === "ready"),
      haneokaSnapshot: () => state.haneokaPlayer ? { ...state.haneokaPlayer.snapshot } : null,
      haneokaCounts: () => ({ ...state.counts }),
      lastHaneokaJudgement: () => state.lastHaneokaJudgement ? { ...state.lastHaneokaJudgement } : null,
      lastLocalJudgement: () => state.lastSnapshot?.lastJudgement ? {
        noteId: state.lastSnapshot.lastJudgement.note.id,
        diffMs: state.lastSnapshot.lastJudgement.diffMs,
        judgement: state.lastSnapshot.lastJudgement.judgement
      } : null,
      applyRendererJudgement: (noteId, judgedAtMs) => {
        recordHaneokaJudgement({
          note: { id: noteId },
          judgedAtMs,
          diffMs: judgedAtMs - (state.noteById.get(noteId)?.timeMs ?? judgedAtMs)
        });
        return state.session?.snapshot() ?? null;
      },
      formatJudgementTiming,
      timeline: () => ({
        skills: state.document?.chart.timeline.skills.map(item => ({ ...item })) ?? [],
        fever: state.document?.chart.timeline.fever.map(item => ({ ...item })) ?? []
      }),
      audioReady: () => audio.readyState >= 3,
      audioTime: () => audio.currentTime,
      chartTime: () => chartTime(),
      offset: () => state.document?.bgmOffsetMs ?? 0,
      combo: () => state.lastSnapshot?.combo ?? 0,
      score: () => state.lastSnapshot?.score ?? 0,
      counts: () => ({ ...state.counts }),
      pointerCount: () => state.pointers.size,
      laneAt: (clientX, clientY) => laneAt(clientX, clientY),
      laneAtStage: (clientX, clientY) => laneAt(clientX, clientY, haneokaStage),
      directPjskInput: () => !legacyTestMode,
      running: () => state.running,
      seekToChartTime: timeMs => {
        if (!state.haneokaPlayer || !state.session || !Number.isFinite(timeMs)) return false;
        const mediaTimeSec = (timeMs + (state.document?.bgmOffsetMs || 0)) / 1000;
        state.haneokaPlayer.seek(mediaTimeSec);
        state.haneokaTime = mediaTimeSec;
        state.lastSnapshot = state.session.reset(timeMs);
        return mediaTimeSec;
      },
      setHaneokaRate: rate => state.haneokaPlayer?.setOptions({ rate }),
      hasCandidate: (lane, timeMs) => state.session?.hasInputCandidate(lane, timeMs) ?? false,
      lastPointer: () => state.lastPointer ? { ...state.lastPointer } : null,
      storage: () => {
        try { return { origin: location.origin, value: localStorage.getItem(SETTINGS_KEY), error: state.settingsStorageError }; }
        catch (error) { return { origin: location.origin, value: null, error: error?.message || String(error) }; }
      },
      settings: () => ({
        mirror: state.mirror,
        sudden: state.sudden,
        hidden: state.hidden,
        speed: state.speed,
        musicVolume: state.musicVolume,
        noteSoundEnabled: state.noteSoundEnabled,
        noteSoundVolume: state.noteSoundVolume,
        effects: state.effects,
        judgementOffsetMs: state.judgementOffsetMs,
        totalPower: state.totalPower,
        musicLevel: Number(state.chart?.playLevel) || 5,
        feverEnabled: state.feverEnabled,
        feedbackTiming: state.feedbackTiming,
        lastHaneokaJudgement: state.lastHaneokaJudgement ? { ...state.lastHaneokaJudgement } : null,
        localSnapshot: state.lastSnapshot ? {
          score: state.lastSnapshot.score,
          combo: state.lastSnapshot.combo,
          maxCombo: state.lastSnapshot.maxCombo
        } : null,
        haneokaOptionsApplied: state.haneokaOptionsApplied ? {
          ...state.haneokaOptionsApplied,
          settings: { ...state.haneokaOptionsApplied.settings }
        } : null,
        loop: { ...state.loop },
        localAudio: Boolean(state.localAudioFile)
      }),
      stop: () => {
        state.running = false;
        cancelAnimationFrame(state.raf);
        audio.pause();
      },
      loopPass: resetLoopPass,
      selected: () => ({
        region: state.region,
        songId: state.song?.id ?? Number($("#song").value),
        songTitle: state.song?.title ?? "",
        vocalBundle: $("#vocal").value
      }),
      audioDiagnostics: () => state.audioDiagnostics.map(item => ({ ...item })),
      renderStats: () => ({ totalNotes: state.renderNotes.length, visibleCandidates: state.renderedNoteCount }),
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
