import { loadHonorCatalog } from "./src/data/game-achievements.mjs";
const $ = (selector) => document.querySelector(selector);
const regionSelect = $("#honorSearchRegion"), queryInput = $("#honorSearchInput");
const status = $("#honorSearchStatus"), results = $("#honorSearchResults"), button = $("#honorSearchButton");
const cache = new Map();
let currentItems = [], requestId = 0;
const REGION_LABELS = { jp: "日服", tw: "台服", en: "國際服", kr: "韓服", cn: "簡中服" };
function node(tag, className, value) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (value !== undefined) el.textContent = String(value);
  return el;
}
async function getItems(region) {
  if (cache.has(region)) return cache.get(region);
  const catalog = await loadHonorCatalog(region);
  const groups = new Map(catalog.honorGroups.map(item => [Number(item.id), item.name]));
  const words = new Map(catalog.bondsHonorWords.map(item => [Number(item.id), item]));
  const items = [
    ...catalog.honors.map(item => ({ id: Number(item.id), name: item.name || "稱號 #" + item.id, group: groups.get(Number(item.groupId)) || "一般稱號", maxLevel: Array.isArray(item.levels) ? item.levels.length : 1, type: "一般稱號" })),
    ...catalog.bondsHonors.map(item => ({ id: Number(item.id), name: words.get(Number(item.id))?.name || item.name || "羈絆稱號 #" + item.id, group: "羈絆稱號", maxLevel: Array.isArray(item.levels) ? item.levels.length : 1, type: "羈絆稱號" }))
  ];
  cache.set(region, items);
  return items;
}
function render() {
  const query = queryInput.value.trim().toLocaleLowerCase();
  results.replaceChildren();
  if (!query) { status.textContent = "輸入稱號名稱即可搜尋，包含一般稱號與羈絆稱號"; return; }
  const matched = currentItems.filter(item => item.name.toLocaleLowerCase().includes(query) || item.group.toLocaleLowerCase().includes(query) || item.type.toLocaleLowerCase().includes(query) || String(item.id).includes(query)).slice(0, 100);
  status.textContent = matched.length ? "找到 " + matched.length + " 個符合項目" + (matched.length === 100 ? "（最多顯示 100 筆）" : "") : "沒有找到符合的稱號";
  const list = node("div", "honor-search-list");
  for (const item of matched) {
    const row = node("article", "honor-search-item"), main = node("div", "honor-search-main");
    main.append(node("strong", "honor-search-name", item.name));
    main.append(node("span", "honor-search-meta", item.group + " · " + item.type + " · " + REGION_LABELS[regionSelect.value] + " · ID " + item.id));
    row.append(main, node("span", "honor-search-level", "Lv. 1–" + item.maxLevel));
    list.append(row);
  }
  results.append(list);
}
async function loadRegion() {
  const id = ++requestId, region = regionSelect.value;
  button.disabled = true; queryInput.disabled = true;
  status.textContent = "正在載入" + REGION_LABELS[region] + "稱號資料……";
  results.replaceChildren();
  try {
    currentItems = await getItems(region);
    if (id !== requestId) return;
    queryInput.disabled = false; render(); queryInput.focus();
  } catch (error) {
    if (id !== requestId) return;
    currentItems = []; status.textContent = "稱號資料載入失敗，請稍後再試（" + (error?.message || "未知錯誤") + "）";
  } finally { if (id === requestId) button.disabled = false; }
}
queryInput?.addEventListener("input", render);
button?.addEventListener("click", loadRegion);
regionSelect?.addEventListener("change", loadRegion);
if (regionSelect && queryInput && results && status && button) loadRegion();
