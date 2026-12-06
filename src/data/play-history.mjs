const STORAGE_KEY = "pjskSongPlayHistoryV1";
const RESULTS = new Set(["clear", "fc", "ap"]);
const DIFFICULTIES = new Set(["easy", "normal", "hard", "expert", "master", "append"]);

function normalizeLevel(value) {
  if (value === null || value === undefined || value === "") return null;
  const level = Number(value);
  return Number.isFinite(level) ? level : null;
}

function parseEntries(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(item => item && typeof item === "object" && !Array.isArray(item)).map(item => ({
    ...item,
    id: String(item.id || ""),
    region: String(item.region || "tw"),
    songId: Number(item.songId),
    songTitle: String(item.songTitle || ""),
    difficulty: String(item.difficulty || "").toLowerCase(),
    level: normalizeLevel(item.level),
    result: String(item.result || "").toLowerCase(),
    playedAt: String(item.playedAt || "")
  })).filter(item => item.id && Number.isInteger(item.songId) && item.songId > 0 && DIFFICULTIES.has(item.difficulty) && RESULTS.has(item.result) && Number.isFinite(Date.parse(item.playedAt)));
}

export function createPlayHistoryStore(storage = globalThis.localStorage, makeId = () => globalThis.crypto.randomUUID()) {
  const read = () => {
    try {
      return parseEntries(JSON.parse(storage?.getItem(STORAGE_KEY) || "[]"));
    } catch {
      return [];
    }
  };

  const write = entries => {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-1000)));
      return true;
    } catch {
      return false;
    }
  };

  const add = entry => {
    const record = {
      id: String(entry.id || makeId()),
      region: String(entry.region || "tw"),
      songId: Number(entry.songId),
      songTitle: String(entry.songTitle || ""),
      difficulty: String(entry.difficulty || "").toLowerCase(),
      level: normalizeLevel(entry.level),
      result: String(entry.result || "").toLowerCase(),
      playedAt: String(entry.playedAt || new Date().toISOString())
    };
    if (!record.songTitle || !Number.isInteger(record.songId) || record.songId <= 0 || !DIFFICULTIES.has(record.difficulty) || !RESULTS.has(record.result) || !Number.isFinite(Date.parse(record.playedAt))) {
      return { ok: false, error: "INVALID_RECORD" };
    }
    const entries = read();
    entries.push(record);
    return write(entries) ? { ok: true, record } : { ok: false, error: "STORAGE_FAILED" };
  };

  const update = (id, changes) => {
    const entries = read();
    const index = entries.findIndex(item => item.id === String(id));
    if (index < 0) return { ok: false, error: "NOT_FOUND" };
    const current = entries[index];
    const result = {
      ...current,
      ...changes,
      id: current.id,
      region: String(changes.region ?? current.region),
      songId: Number(changes.songId ?? current.songId),
      songTitle: String(changes.songTitle ?? current.songTitle),
      difficulty: String(changes.difficulty ?? current.difficulty).toLowerCase(),
      level: normalizeLevel(Object.prototype.hasOwnProperty.call(changes, "level") ? changes.level : current.level),
      result: String(changes.result ?? current.result).toLowerCase(),
      playedAt: String(changes.playedAt ?? current.playedAt)
    };
    if (!result.songTitle || !Number.isInteger(result.songId) || result.songId <= 0 || !DIFFICULTIES.has(result.difficulty) || !RESULTS.has(result.result) || !Number.isFinite(Date.parse(result.playedAt))) {
      return { ok: false, error: "INVALID_RECORD" };
    }
    entries[index] = result;
    return write(entries) ? { ok: true, record: result } : { ok: false, error: "STORAGE_FAILED" };
  };

  const remove = id => {
    const entries = read();
    const next = entries.filter(item => item.id !== String(id));
    if (next.length === entries.length) return { ok: false, error: "NOT_FOUND" };
    return write(next) ? { ok: true } : { ok: false, error: "STORAGE_FAILED" };
  };

  const list = ({ region, query = "", result = "all" } = {}) => {
    const q = String(query).trim().toLocaleLowerCase();
    return read().filter(item =>
      (!region || item.region === region) &&
      (!q || item.songTitle.toLocaleLowerCase().includes(q)) &&
      (result === "all" || item.result === result)
    ).sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt));
  };

  const summarize = ({ region } = {}) => {
    const entries = read().filter(item => !region || item.region === region);
    return {
      total: entries.length,
      clear: entries.filter(item => item.result === "clear").length,
      fc: entries.filter(item => item.result === "fc").length,
      ap: entries.filter(item => item.result === "ap").length
    };
  };

  return { read, add, update, remove, list, summarize };
}

export { STORAGE_KEY, RESULTS, DIFFICULTIES };
