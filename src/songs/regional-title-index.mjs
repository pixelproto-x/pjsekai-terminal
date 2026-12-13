/**
 * In-game translated names of a song. The TW, KR and CN databases keep the original
 * title and put the name players see in infos; EN translates title itself.
 */
export function gameTranslations(song) {
  return (Array.isArray(song?.infos) ? song.infos : [])
    .map(info => String(info?.title || "").trim())
    .filter(Boolean);
}
export const REMOVED_SONG_BUNDLES = new Set(["jacket_s_241", "jacket_s_290"]);
export function isRemovedSong(song) {
  return REMOVED_SONG_BUNDLES.has(String(song?.assetbundleName || "").trim());
}
const comparableName = value => String(value || "").normalize("NFKC").replace(/\s+/g, "").toLowerCase();
const TRANSLATION_STYLES = {
  tw: { label: "中譯", lang: "zh-Hant" },
  cn: { label: "中譯", lang: "zh-Hans" },
  kr: { label: "韓譯", lang: "ko" },
};
export function songNameCounterpart(song, region, entry) {
  const shown = comparableName(song?.title);
  const differing = (text, label, lang) => text && comparableName(text) !== shown ? { label, text, lang } : null;
  if (region === "jp") return differing(entry?.twTranslation, "台服中譯", "zh-Hant");
  const style = TRANSLATION_STYLES[region];
  return (style && differing(gameTranslations(song)[0], style.label, style.lang)) ||
    differing(entry?.jpTitle, "原名", "ja");
}
/** Builds the cross-server song title index keyed by shared assetbundleName. */
export function buildRegionalSongTitleIndex(catalogues) {
  const index = new Map();
  const validId = value => value !== null && value !== undefined && value !== "" &&
    (typeof value === "number" || /^\d+$/.test(String(value).trim())) &&
    Number.isSafeInteger(Number(value)) && Number(value) > 0;
  for (const catalogue of catalogues || []) {
    const region = String(catalogue?.region || "").trim();
    if (!region || !Array.isArray(catalogue?.songs)) continue;
    for (const song of catalogue.songs) {
      if (!song || song.isFullLength || isRemovedSong(song)) continue;
      const bundle = String(song.assetbundleName || "").trim();
      if (!bundle) continue;
      let entry = index.get(bundle);
      if (!entry) {
        entry = { aliases: new Set(), jpMusicIds: new Set(), jpMusicId: null, jpTitle: "", twTranslation: "" };
        index.set(bundle, entry);
      }
      const title = String(song.title || "").trim();
      const pronunciation = String(song.pronunciation || "").trim();
      if (title) entry.aliases.add(title);
      if (pronunciation) entry.aliases.add(pronunciation);
      const translations = gameTranslations(song);
      for (const translation of translations) entry.aliases.add(translation);
      if (region === "tw" && !entry.twTranslation) entry.twTranslation = translations[0] || "";
      if (region === "jp" && !entry.jpTitle) entry.jpTitle = title;
      if (region === "jp" && validId(song.id)) entry.jpMusicIds.add(Number(song.id));
    }
  }
  for (const entry of index.values()) {
    entry.jpMusicId = entry.jpMusicIds.size === 1 ? [...entry.jpMusicIds][0] : null;
    delete entry.jpMusicIds;
  }
  return index;
}
