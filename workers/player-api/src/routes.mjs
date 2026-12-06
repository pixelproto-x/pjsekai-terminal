export const ALLOWED_ORIGIN = "https://pixelproto-x.github.io";
export const REGIONS = Object.freeze(["jp", "tw", "en", "kr", "cn"]);

export function parseProfilePath(pathname) {
  const match = pathname.match(new RegExp("^/api/chart/(jp|tw|en|kr|cn)/([0-9]{1,6})/(easy|normal|hard|expert|master|append)$"));
  if (!match) return null;
  return { region: match[1], uid: match[2] };
}


export function parseChartPath(pathname) {
  const match = pathname.match(/^\\/api\\/chart\\/(jp|tw|en|kr|cn)\\/(\\d{1,6})\\/(easy|normal|hard|expert|master|append)$/);
  if (!match || Number(match[2]) < 1) return null;
  return { region: match[1], musicId: String(Number(match[2])).padStart(4, "0"), difficulty: match[3] };
}
