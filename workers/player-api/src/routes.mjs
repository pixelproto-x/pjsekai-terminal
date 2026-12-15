export const ALLOWED_ORIGIN = "https://pixelproto-x.github.io";
export const REGIONS = Object.freeze(["jp", "tw", "en", "kr", "cn"]);

export function parseProfilePath(pathname) {
  const match = pathname.match(/^\/api\/(auto|jp|tw|en|kr|cn)\/user\/(\d{1,20})\/profile$/);
  if (!match) return null;
  return { region: match[1], uid: match[2] };
}

// The highest song id in any region's master data is 11018 (cn). The cap leaves room to grow and keeps
// anyone from walking all six-digit ids through this Worker to pjsk.moe. Raise it if a region passes it.
export const MAX_MUSIC_ID = 20000;
const CHART_DIFFICULTIES = Object.freeze(["easy", "normal", "hard", "expert", "master", "append"]);

function validMusicId(raw) {
  return /^\d{1,6}$/.test(raw) && Number(raw) >= 1 && Number(raw) <= MAX_MUSIC_ID;
}

export function parseChartPath(pathname) {
  const parts = String(pathname).split("/");
  if (parts.length !== 6 || parts[1] !== "api" || parts[2] !== "chart") return null;
  const [, , , region, rawMusicId, difficulty] = parts;
  if (!REGIONS.includes(region) || !validMusicId(rawMusicId) || !CHART_DIFFICULTIES.includes(difficulty)) return null;
  return { region, musicId: String(Number(rawMusicId)).padStart(4, "0"), difficulty };
}

export function parseChartSvgPath(pathname) {
  const parts = String(pathname).split("/");
  if (parts.length !== 5 || parts[1] !== "api" || parts[2] !== "chart-svg") return null;
  const [, , , rawMusicId, difficulty] = parts;
  if (!validMusicId(rawMusicId) || !CHART_DIFFICULTIES.includes(difficulty)) return null;
  return { musicId: String(Number(rawMusicId)), difficulty };
}

// Chart routes also answer requests with no Origin (curl, the chart scan script, <img> loads), so a
// Referer that names another site is the only signal left to turn away hotlinking. A missing Referer
// is allowed on purpose, and the header is forgeable: this stops casual embedding, not a determined caller.
export function refererAllowed(request) {
  const referer = request.headers.get("Referer");
  if (!referer) return true;
  try { return new URL(referer).origin === ALLOWED_ORIGIN; } catch { return false; }
}
