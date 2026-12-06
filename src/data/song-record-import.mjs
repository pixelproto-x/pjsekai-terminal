const DIFFICULTIES = ["easy", "normal", "hard", "expert", "master", "append"];
const STATUS_RANK = Object.freeze({ clear: 1, fc: 2, ap: 3 });

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function flag(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function difficultyName(value) {
  if (Number.isInteger(Number(value)) && String(value).trim() !== "") {
    return DIFFICULTIES[Number(value) - 1] || "";
  }
  const name = String(value || "").toLowerCase().replace(/[^a-z]/g, "");
  return DIFFICULTIES.includes(name) ? name : "";
}

function resultStatus(item) {
  const name = String(item?.playResult ?? item?.play_result ?? "").toLowerCase();
  if ([item?.fullPerfectFlg, item?.allPerfectFlg, item?.allPerfect, item?.all_perfect].some(flag)
    || ["full_perfect", "all_perfect", "ap"].includes(name)) return "ap";
  if ([item?.fullComboFlg, item?.fullCombo, item?.full_combo].some(flag)
    || ["full_combo", "fc"].includes(name)) return "fc";
  if (["clear", "c"].includes(name)) return "clear";
  return "";
}

function resultIdentity(item, fallbackMusicId = null, fallbackDifficulty = "") {
  return {
    musicId: item?.musicId ?? item?.music_id ?? fallbackMusicId,
    difficulty: item?.musicDifficultyType ?? item?.musicDifficulty ?? item?.music_difficulty ?? item?.difficulty ?? fallbackDifficulty,
  };
}

function appendResult(output, item, fallbackMusicId = null, fallbackDifficulty = "") {
  if (!isObject(item)) return;
  const identity = resultIdentity(item, fallbackMusicId, fallbackDifficulty);
  output.push({
    ...item,
    musicId: identity.musicId,
    musicDifficultyType: identity.difficulty,
  });
}

// The modern endpoint may wrap userMusicResults in data/result/profile objects.
// Do not descend into legacy music/status collections here: those are fallback data.
function collectPrimary(value, output, fallbackMusicId = null, fallbackDifficulty = "", seen = new WeakSet()) {
  if (!value || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      if (isObject(item) && (
        item.musicId != null || item.music_id != null
        || item.musicDifficultyType != null || item.musicDifficulty != null || item.music_difficulty != null || item.difficulty != null
        || item.playResult != null || item.play_result != null
        || item.fullPerfectFlg != null || item.fullComboFlg != null
      )) {
        appendResult(output, item, fallbackMusicId, fallbackDifficulty);
      } else {
        collectPrimary(item, output, fallbackMusicId, fallbackDifficulty, seen);
      }
    }
    return;
  }

  const identity = resultIdentity(value, fallbackMusicId, fallbackDifficulty);
  if (Array.isArray(value.userMusicResults)) {
    for (const item of value.userMusicResults) appendResult(output, item, identity.musicId, identity.difficulty);
  }
  for (const [key, child] of Object.entries(value)) {
    if (["userMusicResults", "userMusics", "userMusicDifficultyStatuses"].includes(key)) continue;
    if (child && typeof child === "object") collectPrimary(child, output, identity.musicId, identity.difficulty, seen);
  }
}

function collectLegacy(value, output, seen = new WeakSet()) {
  if (!value || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) collectLegacy(item, output, seen);
    return;
  }
  if (Array.isArray(value.userMusics)) {
    for (const music of value.userMusics) {
      if (!isObject(music)) continue;
      const musicId = music.musicId ?? music.music_id;
      if (Array.isArray(music.userMusicResults)) {
        for (const item of music.userMusicResults) appendResult(output, item, musicId);
      }
      if (Array.isArray(music.userMusicDifficultyStatuses)) {
        for (const status of music.userMusicDifficultyStatuses) {
          if (!isObject(status)) continue;
          const difficulty = status.musicDifficultyType ?? status.musicDifficulty ?? status.music_difficulty ?? status.difficulty;
          appendResult(output, status, musicId, difficulty);
          if (Array.isArray(status.userMusicResults)) {
            for (const item of status.userMusicResults) appendResult(output, item, musicId, difficulty);
          }
        }
      }
    }
  }
  for (const [key, child] of Object.entries(value)) {
    if (key === "userMusics") continue;
    if (child && typeof child === "object") collectLegacy(child, output, seen);
  }
}

function validResult(item) {
  const musicId = Math.floor(Number(item?.musicId ?? item?.music_id));
  const difficulty = difficultyName(item?.musicDifficultyType ?? item?.musicDifficulty ?? item?.music_difficulty ?? item?.difficulty);
  const status = resultStatus(item);
  return Number.isSafeInteger(musicId) && musicId > 0 && Boolean(difficulty) && Boolean(status)
    ? { musicId, difficulty, status, item }
    : null;
}

function toChartMap(items) {
  const map = new Map();
  let skipped = 0;
  for (const item of items) {
    const parsed = validResult(item);
    if (!parsed) { skipped += 1; continue; }
    const key = parsed.musicId + ":" + parsed.difficulty;
    const previous = map.get(key);
    const score = Number(parsed.item?.highScore ?? parsed.item?.high_score ?? parsed.item?.score) || 0;
    const playCount = Math.max(0, Math.floor(Number(parsed.item?.playCount ?? parsed.item?.play_count) || 0));
    if (!previous) {
      map.set(key, { ...parsed, score, playCount });
    } else {
      map.set(key, {
        ...(STATUS_RANK[parsed.status] > STATUS_RANK[previous.status] ? parsed : previous),
        score: Math.max(previous.score, score),
        playCount: Math.max(previous.playCount, playCount),
      });
    }
  }
  return { map, skipped };
}

export function importPublicMusicResults(profile, existing = {}, now = Date.now(), region = "") {
  const primaryItems = [];
  const legacyItems = [];
  collectPrimary(profile, primaryItems);
  collectLegacy(profile, legacyItems);

  const primary = toChartMap(primaryItems);
  const legacy = toChartMap(legacyItems);
  const selected = new Map(primary.map);
  for (const [key, value] of legacy.map) {
    if (!selected.has(key)) selected.set(key, value);
  }

  const records = { ...existing };
  for (const [chartKey, parsed] of selected) {
    const key = region ? region + ":" + chartKey : chartKey;
    const previous = records[key] || {};
    const previousRank = STATUS_RANK[previous.status] || 0;
    const nextRank = STATUS_RANK[parsed.status] || 0;
    const scoreValues = [Number(previous.score) || 0, parsed.score || 0];
    const playCountValues = [Number(previous.playCount) || 0, parsed.playCount || 0];
    records[key] = {
      ...previous,
      status: nextRank >= previousRank ? parsed.status : previous.status,
      score: Math.max(...scoreValues),
      playCount: Math.max(...playCountValues),
      source: "Haruki public Suite",
      importedAt: now,
      updatedAt: now,
    };
  }

  return {
    records,
    imported: selected.size,
    skipped: primary.skipped + legacy.skipped,
    available: primaryItems.length > 0 || legacyItems.length > 0,
  };
}
