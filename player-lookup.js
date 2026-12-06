import { REGION_LABELS } from "./src/data/regions.mjs";
import { createCloudflarePlayerProvider } from "./src/data/cloudflare-player.mjs";
import { extractPlayerIdentity, extractPlayerPower } from "./src/data/player-profile-fields.mjs?v=20261115-uid-precision-fix1";
import { importPublicMusicResults } from "./src/data/song-record-import.mjs";

const provider = createCloudflarePlayerProvider();
const $ = (selector) => document.querySelector(selector);
const status = $("#playerLookupStatus");
const results = $("#playerLookupResults");
const button = $("#playerLookupButton");
let lookupGeneration = 0;

function allObjects(root) {
  const output = [];
  const seen = new WeakSet();
  const stack = [root];
  while (stack.length && output.length < 500) {
    const item = stack.pop();
    if (!item || typeof item !== "object" || seen.has(item)) continue;
    seen.add(item);
    output.push(item);
    for (const value of Object.values(item)) if (value && typeof value === "object") stack.push(value);
  }
  return output;
}
function getValue(objects, keys) {
  for (const object of objects) for (const key of keys) {
    const value = object?.[key];
    if (value !== undefined && value !== null && value !== "" && typeof value !== "object") return value;
  }
  return null;
}
function getArray(objects, keys) {
  for (const object of objects) for (const key of keys) {
    if (Array.isArray(object?.[key]) && object[key].length) return object[key];
  }
  return [];
}
function createNode(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}
function sourceUrlFor(result) {
  const uid = encodeURIComponent(String(result.uid || ""));
  const region = encodeURIComponent(String(result.region || ""));
  switch (String(result.source || "").toLowerCase()) {
    case "hisekai":
      return "https://api.hisekai.org/tw/user/" + uid + "/profile";
    case "haruki public":
      return "https://toolbox-api-direct.haruki.seiunx.com/public/" + region + "/suite/" + uid
        + "?key=userGamedata%2CuserDecks%2CuserCharacters%2CuserChallengeLiveSoloStages%2CuserChallengeLiveSoloResults%2CuserChallengeLiveSoloHighScoreRewards%2CuserBonds%2CuserMaterials%2CuserAreas%2CuserMysekaiFixtureGameCharacterPerformanceBonuses%2CuserMysekaiGates%2Cupload_time";
    case "haruki":
      return "https://public-api.haruki.seiunx.com/sekai-api/v5/api/" + region + "/user/" + uid + "/profile";
    case "exmeaning":
      return "https://seka-api.exmeaning.com/api/" + region + "/user/" + uid + "/profile";
    case "cloudflare player api":
    default:
      return "https://pjsekai-player-api.a0983439343.workers.dev/api/" + region + "/user/" + uid + "/profile";
  }
}

const CHARACTER_NAMES = [
  "星乃一歌", "天馬咲希", "望月穗波", "日野森志步",
  "花里實乃理", "桐谷遙", "桃井愛莉", "日野森雫",
  "小豆澤心羽", "白石杏", "東雲彰人", "青柳冬彌",
  "天馬司", "鳳笑夢", "草薙寧寧", "神代類",
  "宵崎奏", "朝比奈真冬", "東雲繪名", "曉山瑞希",
  "初音未來", "鏡音鈴", "鏡音連", "巡音流歌", "MEIKO", "KAITO"
];
const PLAYER_SNAPSHOT_KEY = "pjskPlayerSnapshotsV1";
function renderCharacterRankMatrix(characters) {
  const ranks = new Map();
  for (const character of characters) {
    const characterId = Number(character?.characterId ?? character?.gameCharacterId);
    const rank = character?.characterRank ?? character?.character_rank ?? character?.rank;
    if (Number.isInteger(characterId) && characterId >= 1 && characterId <= 26 && rank != null && Number.isFinite(Number(rank))) {
      ranks.set(characterId, Math.max(Number(rank), ranks.get(characterId) || 0));
    }
  }
  const section = createNode("section", "player-character-ranks");
  section.append(createNode("h3", "", "26 位角色 CR"));
  section.append(createNode("p", "player-empty-note", "只顯示公開資料來源實際提供的角色 Rank 缺少的角色會標示未提供"));
  const grid = createNode("div", "character-rank-grid");
  CHARACTER_NAMES.forEach((name, index) => {
    const rank = ranks.get(index + 1);
    const item = createNode("div", "character-rank-item" + (rank == null ? " is-unavailable" : ""));
    item.append(createNode("strong", "", name));
    item.append(createNode("span", "", rank == null ? "未提供" : "CR " + rank));
    grid.append(item);
  });
  section.append(grid);
  return section;
}
function savePlayerSnapshot(result, identity, level, power, characters) {
  const account = String(result.region) + ":" + String(result.uid);
  const capturedAt = new Date().toISOString();
  const day = capturedAt.slice(0, 10);
  let snapshots = [];
  try {
    const saved = JSON.parse(localStorage.getItem(PLAYER_SNAPSHOT_KEY) || "[]");
    if (Array.isArray(saved)) snapshots = saved;
  } catch {}
  const snapshot = {
    account,
    uid: String(result.uid),
    region: String(result.region),
    name: identity.name,
    level: level == null ? null : Number(level),
    power: power == null ? null : Number(power),
    characterCount: characters.length,
    capturedAt
  };
  if (!result.cached) {
    const sameDay = snapshots.findIndex(item => item.account === account && String(item.capturedAt || "").slice(0, 10) === day);
    if (sameDay >= 0) snapshots[sameDay] = snapshot;
    else snapshots.unshift(snapshot);
    snapshots.sort((a, b) => String(b.capturedAt).localeCompare(String(a.capturedAt)));
    snapshots = snapshots.slice(0, 1000);
    try { localStorage.setItem(PLAYER_SNAPSHOT_KEY, JSON.stringify(snapshots)); } catch {}
  }
  const history = snapshots.filter(item => item.account === account).slice(0, 12);
  const section = createNode("section", "player-snapshot-history");
  section.append(createNode("h3", "", "玩家成長快照"));
  section.append(createNode("p", "player-empty-note", result.cached ? "目前顯示快取資料 不會將快取誤記為新的成長快照" : "每個帳號每天保留一筆本機快照 從首次查詢開始累積 不會補造過去資料"));
  const list = createNode("div", "player-team-list");
  if (history.length < 2) {
    list.append(createNode("div", "player-team-row", "目前只有首次快照 後續日期再次查詢後就能比較變化"));
  } else {
    history.forEach((item, index) => {
      const previous = history[index + 1];
      const levelDelta = previous && item.level != null && previous.level != null ? item.level - previous.level : null;
      const powerDelta = previous && item.power != null && previous.power != null ? item.power - previous.power : null;
      const details = [
        item.level == null ? "等級未提供" : "Lv." + item.level + (levelDelta == null ? "" : " (" + (levelDelta >= 0 ? "+" : "") + levelDelta + ")"),
        item.power == null ? "綜合力未提供" : Number(item.power).toLocaleString() + (powerDelta == null ? "" : " (" + (powerDelta >= 0 ? "+" : "") + Number(powerDelta).toLocaleString() + ")")
      ].join("　");
      const row = createNode("div", "player-team-row");
      row.append(createNode("span", "", new Date(item.capturedAt).toLocaleDateString()), createNode("span", "", details));
      list.append(row);
    });
  }
  section.append(list);
  const years = new Map();
  snapshots.filter(item => item.account === account).forEach(item => {
    const year = String(item.capturedAt || "").slice(0, 4);
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(item);
  });
  if (years.size) {
    section.append(createNode("h4", "", "年度成長回顧"));
    const yearList = createNode("div", "player-year-summary");
    [...years.entries()].sort((a, b) => b[0].localeCompare(a[0])).forEach(([year, items]) => {
      const ordered = [...items].sort((a, b) => String(a.capturedAt).localeCompare(String(b.capturedAt)));
      const first = ordered[0];
      const latest = ordered[ordered.length - 1];
      const powerValues = ordered.map(item => item.power).filter(value => Number.isFinite(value));
      const powerChange = first.power != null && latest.power != null ? latest.power - first.power : null;
      const levelChange = first.level != null && latest.level != null ? latest.level - first.level : null;
      const row = createNode("div", "player-year-row");
      const summary = [
        "追蹤 " + items.length + " 天",
        levelChange == null ? "等級資料不足" : "等級 " + (levelChange >= 0 ? "+" : "") + levelChange,
        powerChange == null ? "綜合力資料不足" : "綜合力 " + (powerChange >= 0 ? "+" : "") + powerChange.toLocaleString(),
        powerValues.length ? "最高 " + Math.max(...powerValues).toLocaleString() : "最高綜合力未提供"
      ].join("　");
      row.append(createNode("strong", "", year), createNode("span", "", summary));
      yearList.append(row);
    });
    section.append(yearList);
  }
  return section;
}

function renderProfile(result) {
  const objects = allObjects(result.data);
  const identity = extractPlayerIdentity(result.data, result.uid);
  const root = result.data && typeof result.data === "object" ? result.data : {};
  const gameData = root.userGamedata || root.user_gamedata || root.user || root;
  const profileData = root.userProfile || root.user_profile || root.profile || {};
  const scoped = [gameData, profileData, root];
  const name = identity.name;
  const uid = identity.uid;
  const level = identity.level;
  const power = extractPlayerPower(root);
  const bio = getValue(scoped, ["bio", "introduction", "profileComment"]);
  const team = getArray(objects, ["userDecks", "team", "teamMembers", "team_members", "mainTeam", "main_team"]);
  const characters = getArray(objects, ["userCharacters", "characters", "user_cards"]);

  results.replaceChildren();
  const card = createNode("section", "player-result-card");
  const header = createNode("div", "player-result-head");
  const heading = createNode("div");
  heading.append(createNode("div", "msk-card-kicker", "公開玩家資料"));
  heading.append(createNode("h2", "", name));
  heading.append(createNode("p", "", "UID " + uid));
  const sourceUrl = sourceUrlFor(result);
  const sourceLink = createNode("a", "player-source-pill", "資料來源 " + result.source + " " + result.region.toUpperCase());
  if (sourceUrl) {
    sourceLink.href = sourceUrl;
    sourceLink.target = "_blank";
    sourceLink.rel = "noopener noreferrer";
    sourceLink.setAttribute("aria-label", "在新分頁開啟 " + result.source + " 玩家資料來源");
  } else {
    sourceLink.removeAttribute("href");
    sourceLink.setAttribute("aria-disabled", "true");
  }
  header.append(heading, sourceLink);
  card.append(header);
  const stats = createNode("div", "player-stat-grid");
  for (const [label, value] of [
    ["玩家等級", level == null ? "未提供" : level],
    ["綜合力", power == null ? "未提供" : Number(power).toLocaleString()],
    ["公開角色資料", characters.length ? characters.length + " 筆" : "未提供"],
  ]) {
    const item = createNode("div", "player-stat");
    item.append(createNode("small", "", label), createNode("strong", "", value));
    stats.append(item);
  }
  card.append(stats);
  if (characters.length) card.append(renderCharacterRankMatrix(characters));
  card.append(savePlayerSnapshot(result, identity, level, power, characters));
  if (bio) card.append(createNode("p", "player-status", bio));
  if (team.length) {
    card.append(createNode("h3", "", "公開隊伍資料"));
    const list = createNode("div", "player-team-list");
    team.slice(0, 6).forEach((member, index) => {
      const title = member?.name || member?.deckName || member?.characterName || member?.character_name || "隊伍 " + (member?.deckId ?? index + 1);
      const value = member?.talent ?? member?.power ?? member?.cardPower ?? (member?.leader ? "隊長卡片 " + member.leader : "");
      const row = createNode("div", "player-team-row");
      row.append(createNode("span", "", title), createNode("span", "", value === "" ? "" : typeof value === "number" ? "戰力 " + value.toLocaleString() : String(value)));
      list.append(row);
    });
    card.append(list);
  } else card.append(createNode("div", "player-empty-note", "資料來源沒有提供可辨識的隊伍資料 這不代表玩家沒有隊伍"));
  if (!level && !power && !team.length && !characters.length) {
    card.append(createNode("div", "player-empty-note", "已取得公開資料 但沒有找到可顯示的玩家欄位 請稍後再試"));
  }
  card.append(createNode("p", "player-status", "資料來源 " + result.source + " " + (REGION_LABELS[result.region] || result.region) + " " + new Date(result.fetchedAt).toLocaleString().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + (result.cached ? " 快取資料" : " 最新查詢")));
  const recordImport = createNode("div", "player-record-import");
  const recordImportButton = createNode("button", "player-record-import-button", "重新同步歌曲最佳成績");
  recordImportButton.type = "button";
  const recordImportStatus = createNode("p", "player-record-import-status", "玩家資料載入後會自動同步公開歌曲最佳成績。");
  const syncMusicRecords = async () => {
    recordImportButton.disabled = true;
    recordImportStatus.textContent = "正在讀取 Haruki 公開歌曲成績……";
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 25000);
    try {
      let existing = {};
      try { existing = JSON.parse(localStorage.getItem("pjskSongRecords") || "{}") || {}; } catch {}
      const endpoint = "https://pjsekai-player-api.a0983439343.workers.dev/api/" +
        encodeURIComponent(result.region) + "/user/" + encodeURIComponent(result.uid) + "/music-results";
      let response;
      try {
        response = await fetch(endpoint, {
          headers: { Accept: "application/json" },
          cache: "no-store",
          credentials: "omit",
          signal: controller.signal
        });
      } catch (error) {
        if (error?.name === "AbortError") throw new Error("歌曲成績代理 API 連線逾時，請稍後再試");
        throw new Error("無法連線到網站歌曲成績 API：" + (error?.message || "未知錯誤"));
      }
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error("歌曲成績 API 回傳的內容不是有效 JSON");
      }
      if (!response.ok && response.status !== 404) {
        if (response.status === 403) throw new Error("Haruki 暫時拒絕公開歌曲成績請求");
        if (response.status === 429) throw new Error("Haruki 查詢次數過多，請稍後再試");
        if (response.status >= 500) throw new Error("歌曲成績上游服務暫時無法使用（" + response.status + "）");
        throw new Error("歌曲成績 API 回應錯誤：" + response.status);
      }
      let imported = response.ok
        ? importPublicMusicResults(payload, existing, Date.now(), result.region)
        : { records: existing, imported: 0, skipped: 0, available: false };
      if (!imported.imported) {
        const profileFallback = importPublicMusicResults(result.data, existing, Date.now(), result.region);
        if (profileFallback.imported) imported = profileFallback;
      }
      if (!imported.imported) {
        if (response.status === 404 && payload?.error === "MUSIC_RESULTS_NOT_AVAILABLE") {
          throw new Error("Haruki 沒有提供這個玩家的公開歌曲成績；請確認已上傳遊戲資料並開啟 Suite 公開 API");
        }
        if (response.status === 404) {
          throw new Error("Haruki 找不到這個玩家的公開歌曲成績資料");
        }
        throw new Error(imported.available
          ? "Haruki 有回傳資料，但其中沒有可辨識的 Clear、Full Combo 或 All Perfect 成績"
          : "目前取得的資料沒有歌曲成績；請先將遊戲資料上傳至 Haruki，並開啟 Suite 公開 API");
      }
      localStorage.setItem("pjskSongRecords", JSON.stringify(imported.records));
      window.PJSEKAI?.refreshCloudSongData?.();
      window.dispatchEvent(new CustomEvent("pjsk:song-records-imported", { detail: { imported: imported.imported, skipped: imported.skipped, region: result.region } }));
      recordImportStatus.textContent = "已同步 " + imported.imported + " 筆歌曲難度成績，略過 " + imported.skipped + " 筆無效資料。";
      window.PJSEKAI?.toast?.("歌曲最佳成績同步完成");
    } catch (error) {
      recordImportStatus.textContent = "同步失敗：" + error.message;
    } finally {
      window.clearTimeout(timeoutId);
      recordImportButton.disabled = false;
    }
  };
  recordImportButton.addEventListener("click", syncMusicRecords);
  recordImport.append(recordImportButton, recordImportStatus);
  card.append(recordImport);
  results.append(card);
  syncMusicRecords();
  window.dispatchEvent(new CustomEvent("pjsk:player-loaded", { detail: result }));
  window.dispatchEvent(new CustomEvent("pjsekai:player-loaded", { detail: result }));
}
const PLAYER_LOOKUP_CACHE_PREFIX = "pjskPlayerLookupCacheV3:";

function lookupCacheKey(uid, region) {
  return PLAYER_LOOKUP_CACHE_PREFIX + region + ":" + uid;
}
function readLookupCache(uid, region) {
  try {
    const saved = JSON.parse(localStorage.getItem(lookupCacheKey(uid, region)) || "null");
    if (!saved?.profile?.data || typeof saved.profile.data !== "object") return null;
    return {
      profile: { ...saved.profile, cached: true },
    };
  } catch { return null; }
}
function saveLookupCache(uid, region, profile) {
  try {
    localStorage.setItem(lookupCacheKey(uid, region), JSON.stringify({
      profile: {
        data: profile.data,
        uid: profile.uid,
        region: profile.region,
        source: profile.source,
        fetchedAt: profile.fetchedAt,
      },
      savedAt: Date.now(),
    }));
  } catch {
    // Storage quota or serialization errors must not break player lookup.
  }
}


function messageFor(error) {
  if (error?.code === "UID_INVALID") return "UID 格式錯誤 請只輸入數字";
  if (error?.code === "UPSTREAM_HTTP_ERROR") {
    if (error.details?.status === 409) return "這個 UID 在多個伺服器找到資料 暫時無法自動判斷伺服器";
    if (error.details?.status === 503) return "部分伺服器暫時無法查詢 請稍後再試";
    if (error.details?.status === 404) return "找不到這個玩家 請確認 UID";
    if (error.details?.status === 403) return "這個玩家沒有開放公開資料";
    if (error.details?.status === 429) return "查詢太頻繁 請稍後再試";
    return "資料來源暫時無法查詢 狀態碼 " + error.details?.status;
  }
  if (error?.code === "REQUEST_TIMEOUT") return "資料來源回應逾時 請稍後再試";
  if (error?.code === "NETWORK_ERROR") return "目前無法連線到資料來源 請稍後再試";
  if (error?.code === "UPSTREAM_INVALID_JSON") return "資料來源格式異常 暫時無法讀取";
  return "查詢失敗 " + (error?.message || "未知錯誤");
}
async function lookup(rawUid, requestedRegion = "auto") {
  const generation = ++lookupGeneration;
  const uid = String(rawUid ?? "").trim();
  const region = ["jp", "tw", "en", "kr", "cn"].includes(requestedRegion) ? requestedRegion : "auto";
  try { localStorage.setItem("pjskLastPlayerLookup", JSON.stringify({ uid, region })); } catch {}
  const input = $("#playerUid");
  if (input) input.value = uid;
  const regionSelect = $("#playerRegion");
  if (regionSelect) {
    regionSelect.value = region;
    regionSelect.dispatchEvent(new Event("change", { bubbles: true }));
  }
  if (button) { button.disabled = true; button.textContent = "查詢中"; }
  if (status) status.textContent = region === "auto" ? "正在自動檢查五個伺服器的公開資料" : "正在查詢" + ({jp:"日服",tw:"台服",en:"國際服",kr:"韓服",cn:"簡中服"}[region]) + "公開資料";
  const saved = readLookupCache(uid, region);
  if (saved) {
    renderProfile(saved.profile);
    if (status) status.textContent = "已還原上次查詢資料 正在背景更新";
  } else {
    results?.replaceChildren();
    if (status) status.textContent = region === "auto" ? "正在自動檢查五個伺服器的公開資料" : "正在查詢指定伺服器的公開資料";
  }
  try {
    const result = region === "auto" ? await provider.getProfileAuto(uid) : await provider.getProfile(uid, region);
    renderProfile(result);
    saveLookupCache(uid, region, result);
    if (status) status.textContent = "查詢完成 以下為資料來源提供的公開內容";
    window.PJSEKAI?.toast(result.cached ? "已載入快取玩家資料" : "玩家資料已載入");
  } catch (error) {
    if (saved) {
      if (status) status.textContent = "已保留上次查詢資料 本次更新失敗 " + messageFor(error);
    } else {
      if (status) status.textContent = messageFor(error);
      window.PJSEKAI?.toast(messageFor(error));
    }
  } finally {
    if (button) { button.disabled = false; button.textContent = "查詢公開資料"; }
  }
}
$("#playerLookupForm")?.addEventListener("submit", (event) => {
  event.preventDefault();
  lookup($("#playerUid")?.value, $("#playerRegion")?.value || "auto");
});
$("#homePlayerLookup")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const uid = $("#homePlayerUid")?.value;
  $("#playerUid").value = uid;
  window.PJSEKAI?.go("profile");
  lookup(uid);
});


// Restore the last result from the local cache only. A page refresh must not
// start another upstream player lookup; users can refresh data deliberately
// by submitting the lookup form again.
try {
  const savedLookup = JSON.parse(localStorage.getItem("pjskLastPlayerLookup") || "null");
  if (savedLookup && /^[0-9]{1,20}$/.test(String(savedLookup.uid || ""))) {
    const uid = String(savedLookup.uid);
    $("#playerUid").value = uid;
    $("#homePlayerUid").value = uid;
    const savedRegion = ["auto", "jp", "tw", "en", "kr", "cn"].includes(savedLookup.region) ? savedLookup.region : "auto";
    if ($("#playerRegion")) {
      $("#playerRegion").value = savedRegion;
      $("#playerRegion").dispatchEvent(new Event("change", { bubbles: true }));
    }
    const cached = readLookupCache(uid, savedRegion);
    if (cached) {
      renderProfile(cached.profile);
      if (status) status.textContent = "已還原上次查詢的玩家資料";
    } else if (status) {
      status.textContent = "已還原上次查詢的 UID 按下查詢即可取得最新資料";
    }
  }
} catch {}

window.PJSEKAI_LOOKUP = lookup;
