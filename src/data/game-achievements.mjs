const MASTER_REPOSITORIES = Object.freeze({
  jp: "sekai-master-db-diff",
  tw: "sekai-master-db-tc-diff",
  en: "sekai-master-db-en-diff",
  kr: "sekai-master-db-kr-diff",
  cn: "sekai-master-db-cn-diff"
});

const MASTER_BASE = "https://sekai-world.github.io/";

async function fetchArray(url, fetchImpl, timeoutMs) {
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error("MASTER_DATA_HTTP_" + response.status);
  const data = await response.json();
  if (!Array.isArray(data)) throw new TypeError("MASTER_DATA_INVALID");
  return data;
}

export async function loadHonorCatalog(region, fetchImpl = fetch, { timeoutMs = 15000 } = {}) {
  const repository = MASTER_REPOSITORIES[region];
  if (!repository) throw new RangeError("REGION_UNSUPPORTED");
  const base = MASTER_BASE + repository + "/";
  const [honors, honorGroups, bondsHonors, bondsHonorWords] = await Promise.all([
    fetchArray(base + "honors.json", fetchImpl, timeoutMs),
    fetchArray(base + "honorGroups.json", fetchImpl, timeoutMs),
    fetchArray(base + "bondsHonors.json", fetchImpl, timeoutMs),
    fetchArray(base + "bondsHonorWords.json", fetchImpl, timeoutMs)
  ]);
  return { honors, honorGroups, bondsHonors, bondsHonorWords };
}

function collectArrays(root, keys) {
  const found = new Map();
  const seen = new WeakSet();
  const stack = [root];
  while (stack.length) {
    const value = stack.pop();
    if (!value || typeof value !== "object" || seen.has(value)) continue;
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) if (item && typeof item === "object") stack.push(item);
      continue;
    }
    for (const [key, child] of Object.entries(value)) {
      if (keys.includes(key) && Array.isArray(child)) found.set(key, child);
      if (child && typeof child === "object") stack.push(child);
    }
  }
  return found;
}

export function extractPlayerHonorRows(profile) {
  const arrays = collectArrays(profile, ["userHonors", "userBondsHonors"]);
  return {
    honors: arrays.get("userHonors") || [],
    bondsHonors: arrays.get("userBondsHonors") || [],
    hasNormalHonorData: arrays.has("userHonors"),
    hasBondsHonorData: arrays.has("userBondsHonors"),
    hasHonorData: arrays.has("userHonors") || arrays.has("userBondsHonors")
  };
}

export function buildHonorCollection(catalog, playerRows) {
  const bondWords = new Map(catalog.bondsHonorWords.map(item => [Number(item.id), item]));
  const groups = new Map(catalog.honorGroups.map(item => [Number(item.id), item]));
  const ownedNormal = new Map();
  const ownedBonds = new Map();

  for (const row of playerRows.honors) {
    const id = Number(row.honorId ?? row.id);
    if (!Number.isInteger(id)) continue;
    const level = Math.max(1, Number(row.level ?? row.honorLevel ?? 1) || 1);
    ownedNormal.set(id, Math.max(level, ownedNormal.get(id) || 0));
  }

  for (const row of playerRows.bondsHonors) {
    const id = Number(row.bondsHonorId ?? row.honorId ?? row.id);
    if (!Number.isInteger(id)) continue;
    const level = Math.max(1, Number(row.level ?? row.honorLevel ?? 1) || 1);
    ownedBonds.set(id, Math.max(level, ownedBonds.get(id) || 0));
  }

  const normalItems = catalog.honors.map(item => ({
    id: Number(item.id),
    name: item.name || "稱號 #" + item.id,
    group: groups.get(Number(item.groupId))?.name || "一般稱號",
    rarity: item.honorRarity || "",
    level: playerRows.hasNormalHonorData ? ownedNormal.get(Number(item.id)) || 0 : null,
    maxLevel: Array.isArray(item.levels) ? item.levels.length : 1,
    type: "honor"
  }));
  const bondsItems = catalog.bondsHonors.map(item => {
    const words = bondWords.get(Number(item.id));
    return {
      id: Number(item.id),
      name: words?.name || item.name || "羈絆稱號 #" + item.id,
      group: "羈絆稱號",
      rarity: item.honorRarity || "",
      level: playerRows.hasBondsHonorData ? ownedBonds.get(Number(item.id)) || 0 : null,
      maxLevel: Array.isArray(item.levels) ? item.levels.length : 1,
      type: "bonds"
    };
  });
  const items = [...normalItems, ...bondsItems].sort((a, b) =>
    Number(b.level > 0) - Number(a.level > 0) || a.name.localeCompare(b.name, "zh-Hant")
  );
  return {
    items,
    owned: items.filter(item => item.level > 0).length,
    confirmed: items.filter(item => item.level !== null).length,
    total: items.length,
    ownedLevels: items.reduce((sum, item) => sum + item.level, 0),
    totalLevels: items.reduce((sum, item) => sum + item.maxLevel, 0)
  };
}
