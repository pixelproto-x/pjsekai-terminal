const $ = (selector, root = document) => root.querySelector(selector);
const status = $("#dojoStatus");
const canvas = $("#dojoCanvas");
const context = canvas.getContext("2d");
const STORAGE_KEY = "pjskDojoSettingsV1";
const OFFSET_KEY = "pjskApOffsetV1";
const LANES = 12;
let chart = null;
let notes = [];
let animationFrame = 0;
let playbackStartedAt = 0;
let playbackPosition = 0;
let lastFrame = 0;
let tapTimes = [];
let clickTimer = 0;
let audioContext = null;
let beatSchedule = [];
let beatIndex = 0;
let metronomeActive = false;

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
function number(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}
function normalizeNotes(data) {
  const source = Array.isArray(data) ? data : data?.notes || data?.note_list || data?.noteList || data?.chart?.notes;
  if (!Array.isArray(source)) throw new Error("找不到譜面 notes 陣列");
  const rawTimes = source.map(note => number(note.time ?? note.t)).filter(time => time >= 0);
  const maxRawTime = rawTimes.reduce((max, time) => Math.max(max, time), 0);
  const timeScale = maxRawTime > 1000 ? 1000 : 1;
  let minRawLane = Infinity;
  let maxRawLane = -Infinity;
  for (const note of source) {
    const lane = number(note.lane ?? note.position ?? note.x, 1);
    minRawLane = Math.min(minRawLane, lane);
    maxRawLane = Math.max(maxRawLane, lane);
  }
  const zeroBasedLanes = minRawLane >= 0 && maxRawLane <= 11;
  const normalized = source.map((note, index) => {
    const time = number(note.time ?? note.t) / timeScale;
    const rawLane = number(note.lane ?? note.position ?? note.x, 1);
    const lane = rawLane + (zeroBasedLanes ? 1 : 0);
    const width = Math.max(1, Math.min(LANES, number(note.width, 1)));
    return { time, lane: Math.max(1, Math.min(LANES, lane)), width, type: String(note.type ?? "tap"), index };
  }).filter(note => note.time >= 0).sort((a, b) => a.time - b.time);
  if (!normalized.length) throw new Error("譜面沒有可分析的音符");
  return normalized;
}
function analyze(list) {
  const duration = Math.max(1, list[list.length - 1].time);
  const bins = new Map();
  for (const note of list) {
    const second = Math.floor(note.time);
    bins.set(second, (bins.get(second) || 0) + 1);
  }
  let peak = 0;
  for (let second = 0; second <= duration; second++) {
    const count = (bins.get(second) || 0) + (bins.get(second + 1) || 0);
    peak = Math.max(peak, count);
  }
  const sectionCounts = new Map();
  for (const note of list) {
    const start = Math.floor(note.time / 10) * 10;
    sectionCounts.set(start, (sectionCounts.get(start) || 0) + 1);
  }
  const laneCounts = Array(LANES).fill(0);
  for (const note of list) laneCounts[note.lane - 1]++;
  const sections = [];
  for (let start = 0; start < duration; start += 10) {
    const count = sectionCounts.get(start) || 0;
    sections.push({ start, end: Math.min(duration, start + 10), count, nps: count / Math.min(10, duration - start) });
  }
  return { duration, peak, average: list.length / duration, sections, laneCounts };
}
function setStatus(message) {
  if (status) status.textContent = message;
}
function renderAnalysis() {
  const result = analyze(notes);
  $("#dojoNoteCount").textContent = notes.length.toLocaleString("zh-TW");
  $("#dojoDuration").textContent = result.duration.toFixed(1) + " 秒";
  $("#dojoAverageNps").textContent = result.average.toFixed(2);
  $("#dojoPeakNps").textContent = result.peak.toFixed(0);
  $("#dojoLaneHeatmap").innerHTML = result.laneCounts.map((count, index) => '<div class="dojo-lane-cell"><span>Lane ' + (index + 1) + '</span><strong>' + count + '</strong><i style="width:' + (count / Math.max(1, ...result.laneCounts) * 100) + '%"></i></div>').join("");
  $("#dojoSections").innerHTML = result.sections.map(section =>
    '<button type="button" class="dojo-section" data-start="' + section.start + '" data-end="' + section.end + '"><strong>' + section.start.toFixed(0) + '–' + section.end.toFixed(0) + ' 秒</strong><span>' + section.count + ' notes · ' + section.nps.toFixed(2) + ' NPS</span></button>'
  ).join("");
  $("#dojoStart").max = String(result.duration);
  $("#dojoEnd").max = String(result.duration);
  $("#dojoEnd").value = String(Math.min(result.duration, 10));
  $("#dojoStart").value = "0";
  playbackPosition = 0;
  drawChart(0);
}
function lanePosition(lane) {
  const mirrored = $("#dojoMirror").checked ? LANES + 1 - lane : lane;
  return (mirrored - 0.5) / LANES;
}
function drawChart(position) {
  if (!canvas || !context) return;
  const width = canvas.width;
  const height = canvas.height;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "rgba(18,22,38,.94)";
  context.fillRect(0, 0, width, height);
  const laneWidth = width / LANES;
  for (let lane = 0; lane <= LANES; lane++) {
    context.strokeStyle = lane % 2 ? "rgba(255,255,255,.07)" : "rgba(255,255,255,.15)";
    context.beginPath();
    context.moveTo(lane * laneWidth, 0);
    context.lineTo(lane * laneWidth, height);
    context.stroke();
  }
  const speed = Math.max(.25, number($("#dojoSpeed").value, 1));
  const windowSeconds = 5 / speed;
  for (const note of notes) {
    const delta = note.time - position;
    if (delta < -0.2 || delta > windowSeconds) continue;
    const y = height - delta / windowSeconds * height;
    const x = lanePosition(note.lane) * width;
    const w = Math.max(laneWidth * note.width * .82, laneWidth * .65);
    context.fillStyle = note.type.toLowerCase().includes("hold") || note.type === "2" ? "#72d9f2" : "#ff7bb5";
    context.beginPath();
    context.roundRect(x - w / 2, y - 9, w, 18, 7);
    context.fill();
  }
  context.fillStyle = "rgba(255,255,255,.8)";
  context.font = "16px sans-serif";
  context.fillText(position.toFixed(2) + "s", 14, 24);
}
function stopPlayback() {
  cancelAnimationFrame(animationFrame);
  animationFrame = 0;
  if (lastFrame) playbackPosition += (performance.now() - lastFrame) / 1000 * Math.max(.25, number($("#dojoSpeed").value, 1));
  lastFrame = 0;
  $("#dojoPlay").textContent = "開始練習";
}
function tick(now) {
  if (!lastFrame) lastFrame = now;
  const delta = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  playbackPosition += delta * Math.max(.25, number($("#dojoSpeed").value, 1));
  const end = number($("#dojoEnd").value, 10);
  const start = number($("#dojoStart").value, 0);
  if (playbackPosition > end) playbackPosition = start;
  drawChart(playbackPosition);
  animationFrame = requestAnimationFrame(tick);
}
function togglePlayback() {
  if (!notes.length) { setStatus("請先匯入譜面 JSON"); return; }
  if (animationFrame) {
    stopPlayback();
    return;
  }
  if (playbackPosition < number($("#dojoStart").value, 0) || playbackPosition >= number($("#dojoEnd").value, 10)) playbackPosition = number($("#dojoStart").value, 0);
  $("#dojoPlay").textContent = "暫停練習";
  lastFrame = 0;
  animationFrame = requestAnimationFrame(tick);
}
$("#dojoFile")?.addEventListener("change", async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    notes = normalizeNotes(data);
    chart = data;
    renderAnalysis();
    setStatus("已載入 " + file.name + "，完成 " + notes.length + " 個音符分析。此工具使用匯入的譜面，不會連線或修改遊戲。");
  } catch (error) {
    notes = [];
    setStatus(error.message || "譜面格式無法辨識");
  } finally { event.target.value = ""; }
});
$("#dojoPlay")?.addEventListener("click", togglePlayback);
$("#dojoStop")?.addEventListener("click", () => {
  stopPlayback();
  playbackPosition = number($("#dojoStart").value, 0);
  drawChart(playbackPosition);
});
$("#dojoMirror")?.addEventListener("change", () => {
  write(STORAGE_KEY, { speed: $("#dojoSpeed").value, mirror: $("#dojoMirror").checked });
  drawChart(playbackPosition);
});
$("#dojoSpeed")?.addEventListener("change", () => write(STORAGE_KEY, { speed: $("#dojoSpeed").value, mirror: $("#dojoMirror").checked }));
$("#dojoSections")?.addEventListener("click", event => {
  const button = event.target.closest("[data-start]");
  if (!button) return;
  $("#dojoStart").value = button.dataset.start;
  $("#dojoEnd").value = button.dataset.end;
  playbackPosition = number(button.dataset.start);
  drawChart(playbackPosition);
});
$("#dojoApplyRange")?.addEventListener("click", () => {
  const start = number($("#dojoStart").value, -1);
  const end = number($("#dojoEnd").value, -1);
  if (start < 0 || end <= start) { setStatus("結束時間必須大於開始時間"); return; }
  playbackPosition = start;
  drawChart(playbackPosition);
});
function scheduleBeat(time) {
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.frequency.value = beatIndex % 4 === 0 ? 1100 : 760;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(0.18, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(time);
  oscillator.stop(time + 0.06);
}
function stopMetronome() {
  metronomeActive = false;
  clearInterval(clickTimer);
  $("#dojoMetronomeStart").textContent = "開始節拍校準";
}
$("#dojoMetronomeStart")?.addEventListener("click", async () => {
  if (metronomeActive) { stopMetronome(); return; }
  const bpm = Math.max(40, Math.min(240, number($("#dojoBpm").value, 120)));
  try {
    audioContext ||= new AudioContext();
    await audioContext.resume();
  } catch {
    setStatus("瀏覽器無法啟用節拍音訊");
    return;
  }
  tapTimes = [];
  beatSchedule = [];
  beatIndex = 0;
  metronomeActive = true;
  $("#dojoTap").disabled = false;
  $("#dojoTapCount").textContent = "0 / 16";
  $("#dojoOffsetResult").textContent = "請跟著節拍點擊下方按鈕";
  $("#dojoMetronomeStart").textContent = "停止校準";
  const interval = 60000 / bpm;
  let nextBeat = audioContext.currentTime + 0.35;
  for (let i = 0; i < 20; i++) {
    beatSchedule.push(nextBeat);
    nextBeat += interval / 1000;
  }
  clickTimer = setInterval(() => {
    if (!metronomeActive || beatIndex >= beatSchedule.length) {
      if (beatIndex >= beatSchedule.length) stopMetronome();
      return;
    }
    const target = beatSchedule[beatIndex];
    if (audioContext.currentTime >= target - 0.015) {
      scheduleBeat(target);
      beatIndex++;
    }
  }, 8);
});
$("#dojoTap")?.addEventListener("click", () => {
  if (!metronomeActive || !audioContext) return;
  tapTimes.push(audioContext.currentTime);
  $("#dojoTapCount").textContent = tapTimes.length + " / 16";
  if (tapTimes.length >= 16) {
    const expected = beatSchedule.slice(0, 16);
    const errors = tapTimes.map((time, index) => (time - expected[index]) * 1000);
    const sorted = [...errors].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const mean = errors.reduce((sum, value) => sum + value, 0) / errors.length;
    $("#dojoOffsetResult").textContent = "中位數 " + median.toFixed(1) + " ms；平均 " + mean.toFixed(1) + " ms。正值代表你的點擊偏晚，負值代表偏早。";
    write(OFFSET_KEY, { bpm: number($("#dojoBpm").value, 120), medianMs: median, meanMs: mean, measuredAt: new Date().toISOString() });
    $("#dojoTap").disabled = true;
    stopMetronome();
  }
});
$("#dojoUseOffset")?.addEventListener("click", () => {
  const saved = read(OFFSET_KEY, null);
  if (!saved) { $("#dojoOffsetResult").textContent = "尚未完成節拍校準"; return; }
  $("#dojoOffsetSaved").textContent = "最近測量：" + saved.medianMs.toFixed(1) + " ms（" + new Date(saved.measuredAt).toLocaleString() + "）。這是個人點擊偏差參考值，請在遊戲內自行測試正負方向。";
});
const settings = read(STORAGE_KEY, {});
if (settings.speed) $("#dojoSpeed").value = settings.speed;
if (settings.mirror != null) $("#dojoMirror").checked = Boolean(settings.mirror);
const savedOffset = read(OFFSET_KEY, null);
if (savedOffset) $("#dojoOffsetSaved").textContent = "上次測量：" + savedOffset.medianMs.toFixed(1) + " ms";
drawChart(0);

const boostMultipliers = [1, 5, 10, 15, 20, 25, 27, 29, 31, 33, 35];
function calculateEventPoints() {
  const mode = $("#epMode").value;
  const rate = Math.max(1, number($("#epRate").value, 100));
  const score = Math.max(0, number($("#epScore").value));
  const power = Math.max(1, number($("#epPower").value, 1));
  const bonus = Math.max(0, number($("#epBonus").value));
  const boost = Math.max(0, Math.min(10, Math.floor(number($("#epBoost").value))));
  const multiplier = boostMultipliers[boost];
  const cooperative = mode === "multi" || mode === "cheerful";
  const scorePart = cooperative
    ? Math.floor((score + 0.075 * power * 5) / 17000) + 123
    : 100 + Math.floor(score / 20000);
  const rawBaseEp = Math.floor(scorePart * rate / 100 * (1 + bonus / 100));
  const life = Math.max(0, Math.min(1000, number($("#epLife").value, 800)));
  const lifeRate = Math.min(135, Math.max(125, 115 + life / 50));
  const baseEp = mode === "cheerful" ? Math.floor(rawBaseEp * lifeRate / 100) : rawBaseEp;
  const epPerRun = baseEp * multiplier;
  const current = Math.max(0, number($("#epCurrent").value));
  const target = Math.max(0, number($("#epTarget").value));
  const remaining = Math.max(0, target - current);
  const runs = epPerRun > 0 ? Math.ceil(remaining / epPerRun) : Infinity;
  const secondsPerRun = Math.max(1, number($("#epSongSeconds").value, 150)) + Math.max(0, number($("#epInterval").value, 15));
  const totalSeconds = Number.isFinite(runs) ? runs * secondsPerRun : Infinity;
  const hours = totalSeconds / 3600;
  const stamina = Math.max(0, Math.min(10, number($("#epStamina").value)));
  const energyNeeded = Number.isFinite(runs) ? runs * boost : Infinity;
  const naturalRecovery = Number.isFinite(hours) ? hours * 2 : Infinity;
  const extraEnergy = Number.isFinite(energyNeeded) ? Math.max(0, Math.ceil(energyNeeded - stamina - naturalRecovery)) : Infinity;
  const format = value => Number.isFinite(value) ? Math.round(value).toLocaleString("zh-TW") : "無法估算";
  const timeText = Number.isFinite(totalSeconds)
    ? Math.floor(totalSeconds / 86400) + " 天 " + Math.floor(totalSeconds % 86400 / 3600) + " 小時 " + Math.floor(totalSeconds % 3600 / 60) + " 分"
    : "無法估算";
  $("#epResult").textContent = "單場約 " + format(epPerRun) + " EP｜還差 " + format(remaining) + " EP｜約需 " + format(runs) + " 場｜連續遊玩時間約 " + timeText + "｜扣除估算自然回復後仍需補充約 " + format(extraEnergy) + " 點體力。自然回復以每小時 2 點估算，未計入道具、等級升級或體力溢出。";
}
$("#epCalculate")?.addEventListener("click", calculateEventPoints);
for (const id of ["epMode", "epRate", "epScore", "epPower", "epBonus", "epBoost", "epSongSeconds", "epInterval", "epCurrent", "epTarget", "epStamina", "epLife"]) {
  $("#" + id)?.addEventListener("change", calculateEventPoints);
}
calculateEventPoints();

const RECOVERY_KEY = "pjskNextStaminaRecoveryV1";
function toLocalInputValue(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
const recoveryInput = $("#epNextRecovery");
if (recoveryInput) {
  const savedRecovery = read(RECOVERY_KEY, null);
  const defaultRecovery = new Date(Date.now() + 30 * 60000);
  recoveryInput.value = savedRecovery && Number.isFinite(new Date(savedRecovery).getTime()) ? toLocalInputValue(new Date(savedRecovery)) : toLocalInputValue(defaultRecovery);
  recoveryInput.addEventListener("change", () => {
    write(RECOVERY_KEY, recoveryInput.value);
    updateStaminaCountdown();
  });
}
function updateStaminaCountdown() {
  const output = $("#epStaminaCountdown");
  if (!output || !recoveryInput?.value) return;
  const target = new Date(recoveryInput.value).getTime();
  if (!Number.isFinite(target)) { output.textContent = "請設定有效的回復時間"; return; }
  const remaining = target - Date.now();
  if (remaining <= 0) { output.textContent = "已到達設定的自然回復時間 請依遊戲內實際體力確認"; return; }
  const seconds = Math.floor(remaining / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  const rest = seconds % 60;
  output.textContent = "距離設定的下次自然回復還有 " + String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0") + ":" + String(rest).padStart(2, "0");
}
updateStaminaCountdown();
setInterval(updateStaminaCountdown, 1000);
window.addEventListener("pjsk:cloud-data-applied", () => {
  const settings = read(STORAGE_KEY, {});
  if (settings.speed) $("#dojoSpeed").value = settings.speed;
  if (settings.mirror != null) $("#dojoMirror").checked = Boolean(settings.mirror);
  const savedOffset = read(OFFSET_KEY, null);
  $("#dojoOffsetSaved").textContent = savedOffset
    ? "上次測量：" + savedOffset.medianMs.toFixed(1) + " ms"
    : "尚未完成節拍校準";
  const savedRecovery = read(RECOVERY_KEY, null);
  if (recoveryInput && savedRecovery) recoveryInput.value = savedRecovery;
  drawChart(playbackPosition);
  updateStaminaCountdown();
});
