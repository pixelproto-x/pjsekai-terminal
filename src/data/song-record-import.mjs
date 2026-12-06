const DIFFICULTIES = ["easy", "normal", "hard", "expert", "master", "append"];
const STATUS_RANK = { clear: 1, fc: 2, ap: 3 };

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
  if (flag(item?.fullPerfectFlg ?? item?.allPerfectFlg ?? item?.allPerfect ?? item?.all_perfect)
    || ["full_perfect", "all_perfect", "ap"].includes(name)) return "ap";
  if (flag(item?.fullComboFlg ?? item?.fullCombo ?? item?.full_combo)
    || ["full_combo", "fc"].includes(name)) return "fc";
  if (["clear", "c"].includes(name)) return "clear";
  return "";
}

function collectResults(value, output = [], fallbackMusicId = null, fallbackDifficulty = "") {
  if (!value || typeof value !== "object") return output;
  if (Array.isArray(value)) {
    for (const item of value) collectResults(item, output, fallbackMusicId, fallbackDifficulty);
    return output;
  }

  const musicId = value.musicId ?? value.music_id ?? fallbackMusicId;
  const difficulty = value.musicDifficultyType ?? value.musicDifficulty ?? value.music_difficulty ?? value.difficulty ?? fallbackDifficulty;

  if (Array.isArray(value.userMusicResults)) {
    for (const item of value.userMusicResults) {
      if (item && typeof item === "object") output.push({
        ...item,
        musicId: item.musicId ?? item.music_id ?? musicId,
        musicDifficultyType: item.musicDifficultyType ?? item.musicDifficulty ?? item.music_difficulty ?? item.difficulty ?? difficulty
      });
    }
  }

  if (Array.isArray(value.userMusicDifficultyStatuses)) {
    for (const item of value.userMusicDifficultyStatuses) {
      if (!item || typeof item !== "object") continue;
      const statusItem = {
        ...item,
        musicId: item.musicId ?? item.music_id ?? musicId,
        musicDifficultyType: item.musicDifficultyType ?? item.musicDifficulty ?? item.music_difficulty ?? item.difficulty ?? difficulty
      };
      output.push(statusItem);
      collectResults(item, output, statusItem.musicId, statusItem.musicDifficultyType);
    }
  }

  if (Array.isArray(value.userMusics)) {
    for (const item of value.userMusics) collectResults(item, output);
  }

  for (const [key, child] of Object.entries(value)) {
    if (key === "userMusicResults" || key === "userMusicDifficultyStatuses" || key === "userMusics") continue;
    if (child && typeof child === "object") collectResults(child, output, fallbackMusicId, fallbackDifficulty);
  }

  return output;
}

export function importPublicMusicResults(profile, existing = {}, now = Date.now(), region = "") {
  const source = Array.isArray(profile) ? profile : Array.isArray(profile?.data) ? profile.data : collectResults(profile);
  const records = { ...existing };
  let imported = 0;
  let skipped = 0;

  for (const item of source) {
    const musicId = Math.floor(Number(item?.musicId ?? item?.music_id));
    const difficulty = difficultyName(item?.musicDifficultyType ?? item?.musicDifficulty ?? item?.music_difficulty ?? item?.difficulty);
    const status = resultStatus(item);

    if (!Number.isSafeInteger(musicId) || musicId < 1 || !difficulty || !status) {
      skipped += 1;
      continue;
    }

    const playCount = Math.max(0, Math.floor(Number(item?.playCount ?? item?.play_count) || 0));
    const key = region ? region + ":" + musicId + ":" + difficulty : musicId + ":" + difficulty;
    const previous = records[key] || {};
    const previousRank = STATUS_RANK[previous.status] || 0;
    const nextRank = STATUS_RANK[status] || 0;

    records[key] = {
      ...previous,
      status: nextRank >= previousRank ? status : previous.status,
      score: Math.max(Number(previous.score) || 0, Number(item?.highScore ?? item?.high_score ?? item?.score) || 0),
      playCount: Math.max(Number(previous.playCount) || 0, playCount),
      source: "Haruki public Suite",
      importedAt: now,
      updatedAt: now
    };
    imported += 1;
  }

  return { records, imported, skipped, available: source.length > 0 };
}
