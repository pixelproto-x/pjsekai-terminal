export const ALLOWED_ORIGIN = "https://pixelproto-x.github.io";
export const REGIONS = Object.freeze(["jp", "tw", "en", "kr", "cn"]);

export function parseProfilePath(pathname) {
  const match = pathname.match(/^\/api\/(auto|jp|tw|en|kr|cn)\/user\/(\d{1,20})\/profile$/);
  if (!match) return null;
  return { region: match[1], uid: match[2] };
}

export function parseChartPath(pathname) {
  const parts = String(pathname).split("/");
  if (parts.length !== 6 || parts[1] !== "api" || parts[2] !== "chart") return null;
  const [, , , region, rawMusicId, difficulty] = parts;
  if (!REGIONS.includes(region) || !/^\d{1,6}$/.test(rawMusicId) ||
      !["easy", "normal", "hard", "expert", "master", "append"].includes(difficulty) ||
      Number(rawMusicId) < 1) return null;
  return { region, musicId: String(Number(rawMusicId)).padStart(4, "0"), difficulty };
}
