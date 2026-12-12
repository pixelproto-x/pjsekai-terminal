/**
 * Builds a cross-server song-title index using assetbundleName as the shared identity.
 * Master-data titles are retained per server. Sekai-World i18n song_titles are
 * search-only aliases keyed by JP music ID; they never replace the displayed title.
 */
export function buildRegionalSongTitleIndex(catalogues, titleDictionaries = []) {
  const index = new Map();
  const jpBundleById = new Map();
  for (const catalogue of catalogues || []) {
    const region = String(catalogue?.region || "");
    if (!region || !Array.isArray(catalogue?.songs)) continue;
    for (const song of catalogue.songs) {
      const key = String(song?.assetbundleName || "").trim();
      if (!key) continue;
      let entry = index.get(key);
      if (!entry) {
        entry = { titlesByRegion: Object.create(null), localizedTitlesByRegion: Object.create(null), aliases: new Set() };
        index.set(key, entry);
      }
      const title = String(song?.title || "").trim();
      const pronunciation = String(song?.pronunciation || "").trim();
      entry.titlesByRegion[region] = { title, pronunciation };
      if (title) entry.aliases.add(title);
      if (pronunciation) entry.aliases.add(pronunciation);
      if (region === "jp" && Number.isInteger(Number(song?.id))) jpBundleById.set(String(Number(song.id)), key);
    }
  }
  // Localized dictionaries use JP music IDs, not regional IDs.
  for (const dictionary of titleDictionaries || []) {
    const region = String(dictionary?.region || "");
    const titles = dictionary?.titles;
    if (!region || !titles || typeof titles !== "object" || Array.isArray(titles)) continue;
    for (const [musicId, rawTitle] of Object.entries(titles)) {
      const bundle = jpBundleById.get(String(Number(musicId)));
      const title = String(rawTitle || "").trim();
      const entry = bundle ? index.get(bundle) : null;
      if (!entry || !title) continue;
      entry.localizedTitlesByRegion[region] = title;
      entry.aliases.add(title);
    }
  }
  return index;
}
