import { loadHonorCatalog, extractPlayerHonorRows, buildHonorCollection } from "./src/data/game-achievements.mjs";
import { createCloudflarePlayerProvider } from "./src/data/cloudflare-player.mjs";

const $ = (selector) => document.querySelector(selector);
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const achievementUid = $("#progressAchievementUid");
const achievementRegion = $("#progressAchievementRegion");
const achievementStatus = $("#progressAchievementStatus");
const achievementSyncButton = $("#progressAchievementSync");
let currentHonorCollection = null;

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
$("#progressAchievements").innerHTML = '<div class="progress-empty">輸入玩家 UID 後同步遊戲稱號</div>';
$("#progressAchievementCount").textContent = "尚未同步";
