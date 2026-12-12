/**
 * Builds a minimal cross-server search index keyed by shared assetbundleName.
 * Only searchable aliases and the JP music ID are retained; display titles are
 * already supplied by the selected server's own music catalogue.
 */
export function buildRegionalSongTitleIndex(catalogues, titleDictionaries = []) {
  const index = new Map();
  const jpBundleById = new Map();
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
        const id = String(Number(song.id));
        if (!jpBundleById.has(id)) jpBundleById.set(id, bundle);
        if (entry.jpMusicId == null) entry.jpMusicId = Number(song.id);
      }
    }
  }

  // Community localized dictionaries are keyed by JP music ID.
  for (const dictionary of titleDictionaries || []) {
    const titles = dictionary?.titles;
    if (!titles || typeof titles !== "object" || Array.isArray(titles)) continue;
    for (const [musicId, rawTitle] of Object.entries(titles)) {
      if (!validId(musicId)) continue;
      const bundle = jpBundleById.get(String(Number(musicId)));
      const title = String(rawTitle || "").trim();
      const entry = bundle ? index.get(bundle) : null;
      if (entry && title) entry.aliases.add(title);
    }
  }
  return index;
}
