/**
 * Builds a cross-server song-title index from each server's own master data.
 * assetbundleName is the shared song identity; regional numeric IDs can differ.
 */
export function buildRegionalSongTitleIndex(catalogues) {
  const index = new Map();

  for (const catalogue of catalogues || []) {
    const region = String(catalogue?.region || "");
    if (!region || !Array.isArray(catalogue?.songs)) continue;

    for (const song of catalogue.songs) {
      const key = String(song?.assetbundleName || "").trim();
      if (!key) continue;

      let entry = index.get(key);
      if (!entry) {
        entry = {
          titlesByRegion: Object.create(null),
          aliases: new Set(),
        };
        index.set(key, entry);
      }

      const title = String(song?.title || "").trim();
      const pronunciation = String(song?.pronunciation || "").trim();
      entry.titlesByRegion[region] = { title, pronunciation };

      if (title) entry.aliases.add(title);
      if (pronunciation) entry.aliases.add(pronunciation);
    }
  }

  return index;
}
