/**
 * Builds a minimal cross-server search index keyed by shared assetbundleName.
 * Only searchable aliases and the JP music ID are retained; display titles are
 * already supplied by the selected server's own music catalogue. Every alias
 * comes directly from one of the five regional game master databases.
 */
export function buildRegionalSongTitleIndex(catalogues) {
  const index = new Map();
  const validId = value => value !== null && value !== undefined && value !== "" &&
    (typeof value === "number" || /^\d+$/.test(String(value).trim())) &&
    Number.isSafeInteger(Number(value)) && Number(value) > 0;

  for (const catalogue of catalogues || []) {
    const region = String(catalogue?.region || "").trim();
    if (!region || !Array.isArray(catalogue?.songs)) continue;
    for (const song of catalogue.songs) {
      if (!song || song.isFullLength) continue;
      const bundle = String(song.assetbundleName || "").trim();
      if (!bundle) continue;
      let entry = index.get(bundle);
      if (!entry) {
        entry = { aliases: new Set(), jpMusicId: null };
        index.set(bundle, entry);
      }
      const title = String(song.title || "").trim();
      const pronunciation = String(song.pronunciation || "").trim();
      if (title) entry.aliases.add(title);
      if (pronunciation) entry.aliases.add(pronunciation);
      if (region === "jp" && validId(song.id)) {
        if (entry.jpMusicId == null) entry.jpMusicId = Number(song.id);
      }
    }
  }

  return index;
}
