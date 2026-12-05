import { PROGRESS_STORAGE_KEY, createProgressState, normalizeGoal, updateGoalProgress, summarizeProgress, validateProgressBackup } from "./src/data/progress-center.mjs";
import { loadHonorCatalog, extractPlayerHonorRows, buildHonorCollection } from "./src/data/game-achievements.mjs";
import { createCloudflarePlayerProvider } from "./src/data/cloudflare-player.mjs";

const $ = (selector) => document.querySelector(selector);
const categoryNames = { song: "歌曲", card: "卡片與角色", event: "活動", player: "玩家資料", other: "其他" };
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
};
let state = createProgressState(read(PROGRESS_STORAGE_KEY, {}));
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const id = () => crypto.randomUUID();
function persist() {
  try { localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state)); return true; }
  catch { $("#progressDataStatus").textContent = "瀏覽器儲存空間不足，請先匯出備份或刪除部分資料。"; return false; }
}
function addActivity(title, delta = 0) {
  state.activity.unshift({ id: id(), title: String(title).slice(0, 100), delta, at: new Date().toISOString() });
  state.activity = state.activity.slice(0, 200);
}
function externalData() {
  return {
    songRecords: read("pjskSongRecords", {}),
    savedPlayers: read("pjskSavedPlayersV2", []),
    cardFavorites: Object.values(read("pjskGameToolsV2", {}).regions || {}).flatMap((region) => Array.isArray(region.favorites) ? region.favorites : [])
  };
}
function renderOverview() {
  const summary = summarizeProgress(state, externalData());
  $("#progressGoalTotal").textContent = summary.goals;
  $("#progressCompletedTotal").textContent = summary.completed;
  $("#progressSongRecordTotal").textContent = summary.songRecords;
  $("#progressPlayerTotal").textContent = summary.favorites;
}
function renderGoals() {
  const root = $("#progressGoalList");
  if (!state.goals.length) {
    root.innerHTML = '<div class="progress-empty">目前沒有挑戰，建立第一個目標開始追蹤</div>';
    return;
  }
  root.innerHTML = state.goals.map((goal) => {
    const complete = goal.progress >= goal.target;
    const percent = Math.min(100, Math.round(goal.progress / goal.target * 100));
    return '<article class="progress-goal-card' + (complete ? ' is-complete' : '') + '" data-goal-id="' + escape(goal.id) + '">' +
      '<div class="progress-goal-top"><div><h3>' + escape(goal.title) + '</h3><div class="progress-goal-meta">' + escape(categoryNames[goal.category] || categoryNames.other) + (goal.unit ? ' · ' + escape(goal.unit) : '') + '</div></div>' +
      '<strong class="progress-goal-value">' + goal.progress.toLocaleString() + ' / ' + goal.target.toLocaleString() + '</strong></div>' +
      '<div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="' + goal.target + '" aria-valuenow="' + goal.progress + '"><span style="width:' + percent + '%"></span></div>' +
      '<div class="progress-goal-actions"><button type="button" data-goal-action="minus">−1</button><button type="button" data-goal-action="plus">+1</button><button type="button" data-goal-action="plus-five">+5</button>' +
      (complete ? '<button type="button" data-goal-action="reopen">重新開啟</button>' : '<button type="button" data-goal-action="complete">完成</button>') +
      '<button type="button" data-goal-action="delete">刪除</button></div></article>';
  }).join("");
}
function renderAchievements() {
  const root = $("#progressAchievements");
  if (!root) return;
  if (currentHonorCollection) {
    renderGameHonorCollection(currentHonorCollection);
    return;
  }
  root.innerHTML = '<div class="progress-empty">遊戲稱號尚未同步 請輸入玩家 UID 後同步</div>';
  $("#progressAchievementCount").textContent = "尚未同步";
}
function renderGameHonorCollection(collection) {
  const root = $("#progressAchievements");
  const ownedOnly = $("#progressAchievementOwnedOnly")?.checked === true;
  const items = ownedOnly ? collection.items.filter(item => item.level > 0) : collection.items;
  $("#progressAchievementCount").textContent = collection.owned + " / " + collection.total + " 種已取得";
  if (!items.length) {
    root.innerHTML = '<div class="progress-empty">目前沒有符合條件的稱號</div>';
    return;
  }
  root.innerHTML = items.map(item =>
    '<article class="progress-achievement' + (item.level > 0 ? ' is-unlocked' : '') + '">' +
      '<strong>' + escape(item.name) + '</strong>' +
      '<span>' + escape(item.group) + ' · ' + escape(item.type === "bonds" ? "羈絆稱號" : "遊戲稱號") + '</span>' +
      '<small>' + (item.level === null ? "玩家資料未提供" : item.level > 0 ? "已取得 · Lv." + item.level + " / " + item.maxLevel : "尚未取得") + '</small>' +
    '</article>'
  ).join("");
}
function renderActivity() {
  const root = $("#progressActivityList");
  if (!state.activity.length) {
    root.innerHTML = '<div class="progress-empty">完成挑戰或更新進度後，這裡會顯示最近紀錄</div>';
    return;
  }
  root.innerHTML = state.activity.slice(0, 30).map((entry) =>
    '<div class="progress-activity-row"><strong>' + escape(entry.title) + '</strong><small>' + escape(new Date(entry.at).toLocaleString()) + '</small></div>'
  ).join("");
}
function renderPlayHistory() {
  const root = $("#playHistoryList");
  if (!root) return;
  const entries = read("pjskSongPlayHistoryV1", []);
  if (!Array.isArray(entries) || !entries.length) {
    root.innerHTML = '<div class="progress-empty">尚未新增單次遊玩紀錄 前往歌曲頁選擇難度與結果後按記錄這次遊玩</div>';
    return;
  }
  const regions = { jp: "日服", tw: "台服", en: "國際服", kr: "韓服", cn: "簡中服" };
  const difficulties = { easy: "EASY", normal: "NORMAL", hard: "HARD", expert: "EXPERT", master: "MASTER", append: "APPEND" };
  const results = { clear: "Clear", fc: "Full Combo", ap: "All Perfect" };
  root.innerHTML = entries.slice(-100).reverse().map((entry) =>
    '<article class="progress-play-history-row" data-play-history-id="' + escape(entry.id) + '">' +
      '<div><strong>' + escape(entry.songTitle || "未命名歌曲") + '</strong><span>' +
      escape(regions[entry.region] || entry.region || "未知伺服器") + ' · ' +
      escape(difficulties[entry.difficulty] || entry.difficulty || "未知難度") +
      (Number(entry.level) > 0 ? ' Lv.' + Number(entry.level) : '') + ' · ' +
      escape(results[entry.result] || entry.result || "未設定") + '</span><small>' +
      escape(new Date(entry.playedAt).toLocaleString()) + '</small></div>' +
      '<button type="button" data-play-history-delete>刪除</button></article>'
  ).join("");
}

const achievementUid = $("#progressAchievementUid");
const achievementRegion = $("#progressAchievementRegion");
const achievementStatus = $("#progressAchievementStatus");
const achievementSyncButton = $("#progressAchievementSync");
let currentHonorCollection = null;

function restoreAchievementLookup() {
  try {
    const saved = JSON.parse(localStorage.getItem("pjskLastPlayerLookup") || "null");
    if (!saved || !/^[0-9]{1,20}$/.test(String(saved.uid || ""))) return;
    if (achievementUid && !achievementUid.value) achievementUid.value = String(saved.uid);
    if (achievementRegion && ["jp", "tw", "en", "kr", "cn"].includes(saved.region)) achievementRegion.value = saved.region;
  } catch {}
}

async function syncGameAchievements() {
  const uid = String(achievementUid?.value || "").trim();
  const region = String(achievementRegion?.value || "tw");
  if (!/^[0-9]{1,20}$/.test(uid)) {
    achievementStatus.textContent = "請輸入有效的玩家 UID。";
    return;
  }
  achievementSyncButton.disabled = true;
  achievementStatus.textContent = "正在取得玩家稱號與遊戲稱號資料……";
  try {
    const provider = createCloudflarePlayerProvider();
    const [profile, catalog] = await Promise.all([
      provider.getProfile(uid, region, { timeoutMs: 45000 }),
      loadHonorCatalog(region)
    ]);
    const playerRows = extractPlayerHonorRows(profile.data);
    if (!playerRows.hasHonorData) {
      throw new Error("目前玩家資料來源沒有回傳 userHonors／userBondsHonors，無法確認已取得的稱號。");
    }
    currentHonorCollection = buildHonorCollection(catalog, playerRows);
    renderGameHonorCollection(currentHonorCollection);
    achievementStatus.textContent = "已同步 " + region.toUpperCase() + " 玩家 " + uid + " 的稱號資料。遊戲目錄 " + currentHonorCollection.total + " 種，已確認 " + currentHonorCollection.confirmed + " 種狀態，已取得 " + currentHonorCollection.owned + " 種。資料來源：" + (profile.source || "公開玩家資料 API") + " 與 Sekai Master DB。";
    try {
      localStorage.setItem("pjskLastPlayerLookup", JSON.stringify({ uid, region }));
    } catch {}
  } catch (error) {
    achievementStatus.textContent = "同步失敗：" + error.message;
  } finally {
    achievementSyncButton.disabled = false;
  }
}

achievementSyncButton?.addEventListener("click", syncGameAchievements);
$("#progressAchievementOwnedOnly")?.addEventListener("change", () => {
  if (currentHonorCollection) renderGameHonorCollection(currentHonorCollection);
});
restoreAchievementLookup();

function render() {
  renderOverview();
  renderGoals();
  renderAchievements();
  renderActivity();
  renderPlayHistory();
}
$("#progressGoalForm")?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (state.goals.length >= 100) { window.PJSEKAI?.toast("最多建立 100 個挑戰"); return; }
  try {
    const goal = normalizeGoal({
      title: $("#progressGoalTitle").value,
      category: $("#progressGoalCategory").value,
      target: $("#progressGoalTarget").value,
      unit: $("#progressGoalUnit").value
    });
    state.goals.unshift(goal);
    addActivity("建立挑戰：" + goal.title);
    if (!persist()) return;
    event.target.reset();
    $("#progressGoalTarget").value = "1";
    render();
  } catch (error) { window.PJSEKAI?.toast(error.message); }
});
$("#progressGoalList")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-goal-action]");
  const card = button?.closest("[data-goal-id]");
  if (!button || !card) return;
  const goal = state.goals.find((item) => item.id === card.dataset.goalId);
  if (!goal) return;
  const action = button.dataset.goalAction;
  if (action === "delete") {
    state.goals = state.goals.filter((item) => item.id !== goal.id);
    addActivity("刪除挑戰：" + goal.title);
  } else {
    const delta = action === "minus" ? -1 : action === "plus-five" ? 5 : action === "plus" ? 1 : action === "complete" ? goal.target : action === "reopen" ? -goal.target : 0;
    const updated = updateGoalProgress(goal, delta);
    state.goals = state.goals.map((item) => item.id === goal.id ? updated : item);
    addActivity((updated.progress >= updated.target ? "完成挑戰：" : "更新挑戰：") + goal.title + "（" + updated.progress + "/" + updated.target + "）", delta);
  }
  if (persist()) render();
});
$("#progressClearHistory")?.addEventListener("click", () => {
  state.activity = [];
  if (persist()) renderActivity();
});
$("#playHistoryList")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-play-history-delete]");
  const row = button?.closest("[data-play-history-id]");
  if (!row) return;
  const entries = read("pjskSongPlayHistoryV1", []);
  if (!Array.isArray(entries)) return;
  const next = entries.filter((entry) => String(entry.id) !== row.dataset.playHistoryId);
  try {
    localStorage.setItem("pjskSongPlayHistoryV1", JSON.stringify(next));
    renderPlayHistory();
  } catch {
    $("#progressDataStatus").textContent = "無法更新遊玩紀錄，請檢查瀏覽器儲存空間。";
  }
});
$("#playHistoryClear")?.addEventListener("click", () => {
  const entries = read("pjskSongPlayHistoryV1", []);
  if (!Array.isArray(entries) || !entries.length) return;
  if (!window.confirm("確定要清除全部逐場遊玩紀錄嗎？")) return;
  localStorage.removeItem("pjskSongPlayHistoryV1");
  renderPlayHistory();
});
$("#progressExport")?.addEventListener("click", () => {
  const backup = { ...state, songPlayHistory: read("pjskSongPlayHistoryV1", []) };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pjsekai-progress-backup.json";
  link.click();
  URL.revokeObjectURL(url);
  $("#progressDataStatus").textContent = "備份檔已產生。";
});
$("#progressImport")?.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    const imported = validateProgressBackup(raw);
    if (Array.isArray(raw.songPlayHistory)) {
      const allowedRegions = ["jp", "tw", "en", "kr", "cn"];
      const allowedDifficulties = ["easy", "normal", "hard", "expert", "master", "append"];
      const allowedResults = ["clear", "fc", "ap"];
      const entries = raw.songPlayHistory.filter((entry) =>
        entry && typeof entry === "object" &&
        typeof entry.id === "string" &&
        typeof entry.songTitle === "string" &&
        Number.isInteger(Number(entry.songId)) &&
        allowedRegions.includes(entry.region) &&
        allowedDifficulties.includes(entry.difficulty) &&
        allowedResults.includes(entry.result) &&
        Number.isFinite(Date.parse(entry.playedAt))
      ).slice(-1000);
      localStorage.setItem("pjskSongPlayHistoryV1", JSON.stringify(entries));
    }
    state = imported;
    if (persist()) {
      render();
      $("#progressDataStatus").textContent = "備份匯入完成。";
    }
  } catch (error) {
    $("#progressDataStatus").textContent = error.message || "無法讀取備份檔。";
  } finally { event.target.value = ""; }
});
$("#progressShare")?.addEventListener("click", async () => {
  const payload = {
    title: "我的世界計畫挑戰進度",
    goals: state.goals.map(({ title, category, target, progress, unit }) => ({ title, category, target, progress, unit }))
  };
  const url = new URL(location.href);
  url.search = "";
  url.hash = "records";
  url.searchParams.set("progress", btoa(unescape(encodeURIComponent(JSON.stringify(payload)))));
  const shareText = url.toString();
  try {
    if (navigator.share) await navigator.share({ title: payload.title, url: shareText });
    else {
      await navigator.clipboard.writeText(shareText);
      $("#progressDataStatus").textContent = "分享連結已複製。";
    }
  } catch (error) {
    if (error.name !== "AbortError") $("#progressDataStatus").textContent = "無法分享，請改用匯出備份。";
  }
});
const sharedProgress = new URLSearchParams(location.search).get("progress");
if (sharedProgress) {
  try {
    const binary = atob(sharedProgress);
    const encoded = Array.from(binary, (character) => "%" + character.charCodeAt(0).toString(16).padStart(2, "0")).join("");
    const payload = JSON.parse(decodeURIComponent(encoded));
    if (payload && Array.isArray(payload.goals)) {
      $("#progressDataStatus").textContent = "這是分享檢視，內容不會覆蓋你的個人資料：" + payload.goals.slice(0, 100).map((goal) => String(goal.title || "未命名") + " " + Number(goal.progress || 0) + "/" + Number(goal.target || 0)).join(" · ");
    }
  } catch { $("#progressDataStatus").textContent = "分享連結內容無法讀取。"; }
}
window.addEventListener("pjsk:player-loaded", render);
window.addEventListener("pjsk:play-history-updated", renderPlayHistory);
window.addEventListener("pjsk:cloud-data-applied", () => {
  state = createProgressState(read(PROGRESS_STORAGE_KEY, {}));
  render();
  renderPlayHistory();
});
render();
