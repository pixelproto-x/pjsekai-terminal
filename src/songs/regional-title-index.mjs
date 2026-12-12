/**
 * Cross-server song identity is the shared assetbundleName.
 * Server master-data titles remain separate; localized dictionary titles are search aliases.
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
        entry = { titlesByRegion: Object.create(null), localizedTitlesByRegion: Object.create(null), aliases: new Set(), jpMusicId: null };
        index.set(bundle, entry);
      }
      const title = String(song.title || "").trim();
      const pronunciation = String(song.pronunciation || "").trim();
      const previous = entry.titlesByRegion[region];
      if (!previous || (!previous.title && title) || (!previous.pronunciation && pronunciation)) {
        entry.titlesByRegion[region] = { title: title || previous?.title || "", pronunciation: pronunciation || previous?.pronunciation || "" };
      }
      if (title) entry.aliases.add(title);
      if (pronunciation) entry.aliases.add(pronunciation);
      if (region === "jp" && validId(song.id)) {
        const id = String(Number(song.id));
        if (!jpBundleById.has(id)) jpBundleById.set(id, bundle);
        if (entry.jpMusicId == null) entry.jpMusicId = Number(song.id);
      }
    }
  }
  for (const dictionary of titleDictionaries || []) {
    const region = String(dictionary?.region || "").trim();
    const titles = dictionary?.titles;
    if (!region || !titles || typeof titles !== "object" || Array.isArray(titles)) continue;
    for (const [musicId, rawTitle] of Object.entries(titles)) {
      if (!validId(musicId)) continue;
      const bundle = jpBundleById.get(String(Number(musicId)));
      const title = String(rawTitle || "").trim();
      const entry = bundle ? index.get(bundle) : null;
      if (!entry || !title) continue;
      if (!entry.localizedTitlesByRegion[region]) entry.localizedTitlesByRegion[region] = title;
      entry.aliases.add(title);
    }
  }
  return index;
}
