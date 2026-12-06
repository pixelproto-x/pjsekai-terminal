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

function findMusicResults(value) {
  if (Array.isArray(value)) return value;
  const seen = new WeakSet();
  const stack = [value];
  while (stack.length) {
    const current = stack.pop();
    if (!current || typeof current !== "object" || seen.has(current)) continue;
    seen.add(current);
    if (Array.isArray(current.userMusicResults)) return current.userMusicResults;
    for (const child of Object.values(current)) {
      if (child && typeof child === "object") stack.push(child);
    }
  }
  return [];
}

export function importPublicMusicResults(profile, existing = {}, now = Date.now(), region = "") {
  const source = findMusicResults(profile);
  const records = { ...existing };
  let imported = 0;
  let skipped = 0;
  for (const item of source) {
    const musicId = Math.floor(Number(item?.musicId ?? item?.music_id));
    const difficulty = difficultyName(item?.musicDifficulty ?? item?.music_difficulty ?? item?.difficulty);
    if (!Number.isSafeInteger(musicId) || musicId < 1 || !difficulty) {
      skipped += 1;
      continue;
    }
    const playCount = Math.max(0, Math.floor(Number(item?.playCount ?? item?.play_count) || 0));
    if (!playCount) {
      skipped += 1;
      continue;
    }
    const resultName = String(item?.playResult ?? item?.play_result ?? "").toLowerCase();
    const status = flag(item?.allPerfectFlg ?? item?.allPerfect ?? item?.all_perfect) || resultName.includes("all_perfect") || resultName === "ap"
      ? "ap"
      : flag(item?.fullComboFlg ?? item?.fullCombo ?? item?.full_combo) || resultName.includes("full_combo") || resultName === "fc"
        ? "fc" : "clear";
    const key = region ? region + ":" + musicId + ":" + difficulty : musicId + ":" + difficulty;
    const previous = records[key] || {};
    const previousRank = STATUS_RANK[previous.status] || 0;
    const nextRank = STATUS_RANK[status] || 0;
    records[key] = {
      ...previous,
      status: nextRank >= previousRank ? status : previous.status,
      score: Math.max(Number(previous.score) || 0, Number(item?.highScore ?? item?.high_score ?? item?.score) || 0),
      playCount: Math.max(Number(previous.playCount) || 0, playCount),
      source: "Haruki public profile",
      importedAt: now,
      updatedAt: now
    };
    imported += 1;
  }
  return { records, imported, skipped, available: source.length > 0 };
}
