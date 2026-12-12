const BASE = "https://translation.exmeaning.com/files/translation/lyrics";
const state = { index: null, indexPromise: null, cache: new Map(), generated: new Map(), availability: new Map(), availabilityPromises: new Map() };
let openLyricsGeneration = 0;
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

async function loadIndex() {
  if (state.index) return state.index;
  if (state.indexPromise) return state.indexPromise;
  state.indexPromise = fetch(BASE + "/index.json", { cache: "force-cache" }).then(r => {
    if (!r.ok) throw new Error("歌詞索引載入失敗（HTTP " + r.status + "）");
    return r.json();
  }).then(data => {
    if (!data || !Array.isArray(data.songs)) throw new Error("歌詞索引格式不正確");
    state.index = data;
    updateButtons();
    updateStatus();
    return data;
  }).catch(error => {
    state.indexPromise = null;
    updateStatus(error.message);
    throw error;
  });
  return state.indexPromise;
}

function updateStatus(error = "") {
  if (!document.querySelector('.page[data-page="songs"]')) return;
  let el = document.getElementById("songLyricsStatus");
  if (!el) {
    el = document.createElement("p");
    el.id = "songLyricsStatus";
    el.className = "song-lyrics-status";
    document.getElementById("songDataStatus")?.insertAdjacentElement("afterend", el);
  }
  if (error) el.textContent = "玩家歌詞資料暫時無法載入：" + error;
  else if (state.index) {
    const count = state.index.songs.filter(s => ["complete","game_only"].includes(s.state)).length;
    el.textContent = "玩家歌詞資料庫：已收錄 " + count.toLocaleString("zh-TW") + " 首可讀歌詞";
  } else el.textContent = "正在載入玩家歌詞資料……";
}

function hasReadableLyrics(doc, id) {
  if (!doc || Number(doc.musicId) !== Number(id)) return false;
  if (Array.isArray(doc.lines) && doc.lines.length > 0) return true;
  return Array.isArray(doc.renditions) && doc.renditions.some(r =>
    ["full", "game"].some(version => Array.isArray(r?.[version]?.lines) && r[version].lines.length > 0)
  );
}

function setCardLyricsAvailability(card, available) {
  const currentButton = card.querySelector("[data-song-lyrics-open]");
  const currentStatus = card.querySelector("[data-song-lyrics-status]");
  if (available && currentButton) return;
  if (!available && currentStatus) return;
  currentButton?.remove();
  currentStatus?.remove();
  const id = Number(card.dataset.songId);
  if (available) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "song-lyrics-open";
    button.dataset.songLyricsOpen = String(id);
    button.textContent = "查看歌詞";
    const target = card.querySelector(".song-playlist-controls");
    if (target) target.insertAdjacentElement("beforebegin", button);
    else card.append(button);
  } else {
    const label = document.createElement("span");
    label.className = "song-lyrics-unavailable";
    label.dataset.songLyricsStatus = "missing";
    label.textContent = "沒有收錄歌詞";
    const target = card.querySelector(".song-playlist-controls");
    if (target) target.insertAdjacentElement("beforebegin", label);
    else card.append(label);
  }
}

async function verifyLegacyEntry(id) {
  if (state.availability.has(id)) return state.availability.get(id);
  if (state.availabilityPromises.has(id)) return state.availabilityPromises.get(id);
  const pending = (async () => {
    try {
      const response = await fetch(BASE + "/music_" + encodeURIComponent(id) + ".json", { cache: "force-cache" });
      if (response.status === 404) return false;
      if (!response.ok) throw new Error("歌詞檔案暫時無法確認（HTTP " + response.status + "）");
      const doc = await response.json();
      if (!hasReadableLyrics(doc, id)) return false;
      state.cache.set(id, doc);
      return true;
    } catch {
      // A network/5xx failure is unknown, not proof that the song has no lyrics.
      return null;
    }
  })().then(value => {
    if (value !== null) state.availability.set(id, value);
    state.availabilityPromises.delete(id);
    return value;
  });
  state.availabilityPromises.set(id, pending);
  return pending;
}

function updateButtons() {
  const list = document.getElementById("songList");
  if (!list || !state.index) return;
  const entries = new Map(state.index.songs.map(entry => [Number(entry.musicId), entry]));
  list.querySelectorAll(".song-card[data-song-id]").forEach(card => {
    const id = Number(card.dataset.songId);
    if (!Number.isSafeInteger(id) || id <= 0) return;
    const entry = entries.get(id);
    if (!entry) {
      state.availability.set(id, false);
      setCardLyricsAvailability(card, false);
      return;
    }
    if (entry.state === "complete" || entry.state === "game_only") {
      state.availability.set(id, true);
      setCardLyricsAvailability(card, true);
      return;
    }
    if (entry.state) {
      state.availability.set(id, false);
      setCardLyricsAvailability(card, false);
      return;
    }
    // Legacy index rows have no state field; verify their actual detail file.
    const cached = state.availability.get(id);
    if (cached === true) { setCardLyricsAvailability(card, true); return; }
    if (cached === false) { setCardLyricsAvailability(card, false); return; }
    if (!card.dataset.lyricsChecking) {
      card.dataset.lyricsChecking = "1";
      verifyLegacyEntry(id).then(available => {
        card.dataset.lyricsChecking = "";
        if (available !== null && card.isConnected && Number(card.dataset.songId) === id) {
          setCardLyricsAvailability(card, available);
        }
      });
    }
  });
}

function renditionsOf(doc) {
  return doc.version >= 3 && Array.isArray(doc.renditions)
    ? [...doc.renditions].sort((a,b) => (a.key === "sekai" ? -1 : b.key === "sekai" ? 1 : 0))
    : [];
}
function makeDialog() {
  let d = document.getElementById("songLyricsDialog");
  if (d) return d;
  d = document.createElement("dialog");
  d.id = "songLyricsDialog";
  d.className = "song-lyrics-dialog";
  d.innerHTML = '<div class="song-lyrics-dialog-head"><div><span class="kicker">COMMUNITY LYRICS</span><h2 id="songLyricsTitle">玩家歌詞翻譯</h2></div><button type="button" class="song-lyrics-close" aria-label="關閉">×</button></div><div id="songLyricsContent" class="song-lyrics-content"></div>';
  document.body.append(d);
  d.querySelector(".song-lyrics-close").addEventListener("click", () => d.close());
  d.addEventListener("click", e => { if (e.target === d) d.close(); });
  d.addEventListener("close", () => { openLyricsGeneration += 1; });
  return d;
}
function creditsOf(doc, rendition) {
  const source = doc.version <= 2 ? (doc.attributions || []) : (rendition?.provenance || []);
  const unique = new Map();
  source.forEach(item => {
    if (item?.revisionUrl && !unique.has(item.revisionUrl)) unique.set(item.revisionUrl, item);
  });
  const credit = rendition?.translationCredits || doc.translationCredits || {};
  return { sources: [...unique.values()], translator: credit.translation || "", proofreader: credit.proofreading || "" };
}

const MACHINE_TRANSLATION_CACHE = "pjskLyricsMachineTranslationV1";
const LOCALE_LABELS = {
  "ja-JP": "日文原文",
  "zh-CN": "簡體中文翻譯",
  "zh-TW": "繁體中文翻譯",
  "en-US": "英文翻譯",
  "ko-KR": "韓文翻譯",
};
function translationCacheKey(doc, rendition, version, locale, editionKey) {
  return ["browser-ai-v2", doc.musicId, doc.revision || 0, rendition?.key || "", version, editionKey || "", locale].join(":");
}
function readMachineTranslationCache(key) {
  try {
    const cache = JSON.parse(localStorage.getItem(MACHINE_TRANSLATION_CACHE) || "{}");
    return cache[key] || null;
  } catch { return null; }
}
function writeMachineTranslationCache(key, value) {
  try {
    const cache = JSON.parse(localStorage.getItem(MACHINE_TRANSLATION_CACHE) || "{}");
    cache[key] = value;
    const entries = Object.entries(cache);
    if (entries.length > 120) {
      for (const [oldKey] of entries.slice(0, entries.length - 120)) delete cache[oldKey];
    }
    localStorage.setItem(MACHINE_TRANSLATION_CACHE, JSON.stringify(cache));
  } catch {}
}
const BROWSER_TRANSLATOR_LANGUAGES = {
  "ja-JP": "ja",
  "zh-CN": "zh",
  "zh-TW": "zh-Hant",
  "en-US": "en",
  "ko-KR": "ko",
};
const browserTranslatorInstances = new Map();

async function getBrowserTranslator(sourceLocale, targetLocale) {
  const sourceLanguage = BROWSER_TRANSLATOR_LANGUAGES[sourceLocale];
  const targetLanguage = BROWSER_TRANSLATOR_LANGUAGES[targetLocale];
  if (!sourceLanguage || !targetLanguage || sourceLanguage === targetLanguage) {
    throw new Error("目前瀏覽器翻譯不支援這組語言");
  }
  if (!("Translator" in self) || typeof self.Translator?.create !== "function") {
    throw new Error("此瀏覽器沒有內建裝置端翻譯功能");
  }
  const key = sourceLanguage + ":" + targetLanguage;
  if (browserTranslatorInstances.has(key)) return browserTranslatorInstances.get(key);
  const options = { sourceLanguage, targetLanguage };
  const availability = await self.Translator.availability(options);
  if (availability === "unavailable") throw new Error("這組語言的裝置端翻譯模型目前不可用");
  const translator = await self.Translator.create(options);
  browserTranslatorInstances.set(key, translator);
  return translator;
}

async function translateWithBrowserAI(sourceTexts, locale, sourceLocale) {
  const translator = await getBrowserTranslator(sourceLocale, locale);
  const translated = [];
  for (let index = 0; index < sourceTexts.length; index += 4) {
    const batch = sourceTexts.slice(index, index + 4);
    const joined = batch.join("\n");
    const usage = typeof translator.measureInputUsage === "function"
      ? await translator.measureInputUsage(joined)
      : 0;
    if (translator.inputQuota && usage > translator.inputQuota) {
      for (const line of batch) translated.push(await translator.translate(line));
      continue;
    }
    const result = await translator.translate(joined);
    const lines = String(result || "").split(/\r?\n/);
    if (lines.length !== batch.length || lines.some(line => !line.trim())) {
      for (const line of batch) translated.push(await translator.translate(line));
    } else {
      translated.push(...lines);
    }
  }
  if (translated.length !== sourceTexts.length || translated.some(value => !String(value || "").trim())) {
    throw new Error("裝置端翻譯未能完整保留逐句內容");
  }
  return translated;
}

async function translateWithGoogleFallback(sourceTexts, locale, sourceLocale) {
  const target = locale === "zh-CN" ? "zh-CN" : locale === "zh-TW" ? "zh-TW" : locale === "en-US" ? "en" : "ko";
  const source = sourceLocale === "zh-CN" ? "zh-CN" : "ja";
  const translateBatch = async texts => {
    const url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" + encodeURIComponent(source) + "&tl=" + encodeURIComponent(target) + "&dt=t&q=" + encodeURIComponent(texts.join("\n"));
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error("備援翻譯服務暫時無法使用（HTTP " + response.status + "）");
    const data = await response.json();
    const result = Array.isArray(data?.[0]) ? data[0].map(part => part?.[0] || "").join("") : "";
    const lines = result.split(/\r?\n/);
    if (lines.length !== texts.length || lines.some(value => !value.trim())) throw new Error("備援翻譯未能保留逐句對應");
    return lines;
  };
  try { return await translateBatch(sourceTexts); }
  catch {
    const result = [];
    for (let index = 0; index < sourceTexts.length; index += 4) {
      const batch = sourceTexts.slice(index, index + 4);
      const translated = await Promise.all(batch.map(async value => {
        const url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" + encodeURIComponent(source) + "&tl=" + encodeURIComponent(target) + "&dt=t&q=" + encodeURIComponent(value);
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) throw new Error("備援翻譯服務暫時無法使用");
        const data = await response.json();
        return Array.isArray(data?.[0]) ? data[0].map(part => part?.[0] || "").join("") : "";
      }));
      result.push(...translated);
    }
    if (result.length !== sourceTexts.length || result.some(value => !value.trim())) throw new Error("備援翻譯未能完成逐句翻譯");
    return result;
  }
}

async function translateLyricsLines(lines, locale, sourceLocale) {
  const sourceTexts = lines.map(line => String(sourceLocale === "zh-CN" ? line["zh-CN"] || "" : line.japanese || ""));
  if (sourceTexts.some(value => !value.trim())) throw new Error("部分歌詞缺少可翻譯的原文");
  try {
    return { lines: await translateWithBrowserAI(sourceTexts, locale, sourceLocale), engine: "Chrome 裝置端 AI" };
  } catch (browserError) {
    console.info("[PJSK lyrics] 裝置端翻譯不可用，改用備援：", browserError.message);
    return { lines: await translateWithGoogleFallback(sourceTexts, locale, sourceLocale), engine: "Google 備援翻譯" };
  }
}

function renderDocument(doc, entry, serverLocale, requestId) {
  const dialog = makeDialog();
  dialog.querySelector("#songLyricsTitle").textContent = entry?.title?.["zh-CN"] || entry?.title?.["ja-JP"] || "玩家歌詞翻譯";
  const renditions = renditionsOf(doc);
  const hasRenditionVersion = (rendition, version) => Array.isArray(rendition?.[version]?.lines) && rendition[version].lines.length > 0;
  const availableVersions = doc.version >= 3
    ? ["full", "game"].filter(version => renditions.some(r => hasRenditionVersion(r, version)))
    : ["full"];
  const initialVersion = availableVersions.includes("full") ? "full" : (availableVersions[0] || "full");
  const first = renditions.find(r => hasRenditionVersion(r, initialVersion)) || renditions[0] || null;
  const editions = doc.version === 4 ? (doc.translationEditions || []) : [];
  const defaultEdition = editions.find(e => e.key === doc.defaultTranslationEditionKey) || editions[0] || null;
  let renderGeneration = 0;

  const render = selection => {
    const generation = ++renderGeneration;
    if (requestId !== openLyricsGeneration || !dialog.open) return;
    const requestedVersion = availableVersions.includes(selection.version) ? selection.version : initialVersion;
    const requestedRendition = renditions.find(r => r.key === selection.rendition);
    const rendition = requestedRendition && hasRenditionVersion(requestedRendition, requestedVersion)
      ? requestedRendition
      : (renditions.find(r => hasRenditionVersion(r, requestedVersion)) || first);
    const version = doc.version >= 3 ? requestedVersion : "full";
    const edition = editions.find(e => e.key === selection.edition) || defaultEdition;
    const lines = doc.version <= 2 ? (doc.lines || []) : (rendition?.[version]?.lines || []);
    const editionTranslations = edition?.renditions?.find(r => r.renditionKey === rendition?.key)?.[version]?.translations || [];
    const nativeLocales = doc.version === 4
      ? (editionTranslations.some(t => String(t || "").trim()) ? ["zh-CN"] : [])
      : ["zh-CN", "en-US", "zh-TW", "ko-KR"].filter(locale => lines.some(line => String(line[locale] || "").trim()));
    const locale = serverLocale || "zh-TW";
    const cacheKey = translationCacheKey(doc, rendition, version, locale, edition?.key || "");
    const generated = state.generated.get(cacheKey) || readMachineTranslationCache(cacheKey);
    const nativeLineTexts = doc.version === 4 ? (locale === "zh-CN" ? editionTranslations : []) : lines.map(line => line[locale] || "");
    const needsMachineTranslation = locale !== "ja-JP" && (nativeLineTexts.length !== lines.length || nativeLineTexts.some(value => !String(value || "").trim()));
    const machineLines = Array.isArray(generated?.lines) ? generated.lines : null;
    const lineHtml = lines.map((line, i) => {
      const nativeText = locale === "ja-JP" ? "" : doc.version === 4
        ? (locale === "zh-CN" ? (editionTranslations[i] || "") : "")
        : (line[locale] || "");
      const translated = nativeText || machineLines?.[i] || "";
      const pending = needsMachineTranslation && !machineLines && !generated?.error;
      const failed = needsMachineTranslation && !machineLines && generated?.error;
      const translationMarkup = translated
        ? '<p class="song-lyrics-translation">' + esc(translated) + '</p>'
        : pending
          ? '<p class="song-lyrics-translation song-lyrics-pending">正在產生翻譯……</p>'
          : failed
            ? '<p class="song-lyrics-translation song-lyrics-pending">翻譯暫時失敗 <button type="button" data-lyrics-retry>重試</button></p>'
            : '';
      return '<div class="song-lyrics-line' + (line.stanzaBreakBefore ? ' is-stanza' : '') + '"><p class="song-lyrics-japanese">' + esc(line.japanese) + '</p>' + translationMarkup + '</div>';
    }).join("");

    const controls = [];
    if (renditions.length > 1) controls.push('<label>演唱版本（不同歌手配置）<select data-lyrics-control="rendition">' + renditions.map(r => '<option value="' + esc(r.key) + '"' + (r.key === rendition?.key ? " selected" : "") + (!hasRenditionVersion(r, version) ? " disabled" : "") + '>' + esc(r.label) + '</option>').join("") + '</select></label>');
    if (editions.length > 1) controls.push('<label>翻譯版本<select data-lyrics-control="edition">' + editions.map(e => '<option value="' + esc(e.key) + '"' + (e.key === edition?.key ? " selected" : "") + '>' + esc(e.label) + '</option>').join("") + '</select></label>');
    if (doc.version >= 3 && availableVersions.length > 1) controls.push('<label>歌詞版本<select data-lyrics-control="version"><option value="full"' + (version === "full" ? " selected" : "") + '>完整版</option><option value="game"' + (version === "game" ? " selected" : "") + '>遊戲版</option></select></label>');
    const versionNotice = doc.version >= 3 && availableVersions.length === 1
      ? (availableVersions[0] === "full"
        ? '<p class="song-lyrics-version-notice">目前資料庫只收錄完整版歌詞。</p>'
        : '<p class="song-lyrics-version-notice">目前資料庫只收錄遊戲版歌詞，尚未提供完整版。</p>')
      : "";


    const credits = creditsOf(doc, rendition);
    const sourceHtml = credits.sources.map(source => '<a href="' + esc(source.revisionUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(source.title || "歌詞來源") + '</a>' + (source.licenseName ? ' <small>' + esc(source.licenseName) + '</small>' : '')).join("、");
    const translator = [credits.translator && "翻譯：" + esc(credits.translator), credits.proofreader && "校對：" + esc(credits.proofreader)].filter(Boolean).join("　");
    dialog.querySelector("#songLyricsContent").innerHTML =
      '<div class="song-lyrics-controls">' + controls.join("") + '</div>' + versionNotice +
      (lineHtml || '<p class="song-lyrics-empty">這個版本沒有可顯示的歌詞。</p>') +
      '<footer class="song-lyrics-attribution"><div>資料來源：' + (sourceHtml || "玩家整理資料庫") + '</div>' +
      (translator ? '<div>' + translator + '</div>' : '') +
      (needsMachineTranslation ? '<div>自動翻譯引擎：' + esc(generated?.engine || "正在選擇翻譯引擎") + '；非官方翻譯，僅供參考。</div>' : '<div>玩家社群整理的歌詞與翻譯，並非遊戲官方翻譯。</div>') +
      '</footer>';

    dialog.querySelectorAll("[data-lyrics-control]").forEach(control => {
      control.addEventListener("change", () => render({ ...selection, [control.dataset.lyricsControl]: control.value }));
    });
    dialog.querySelector("[data-lyrics-retry]")?.addEventListener("click", () => {
      state.generated.delete(cacheKey);
      render(selection);
    });

    if (needsMachineTranslation && !machineLines && !generated?.error) {
      const useChineseSource = locale === "zh-TW" && (doc.version === 4
        ? editionTranslations.length === lines.length && editionTranslations.every(value => String(value || "").trim())
        : lines.every(line => String(line["zh-CN"] || "").trim()));
      const sourceLocale = useChineseSource ? "zh-CN" : "ja-JP";
      const sourceLines = locale === "zh-TW" && doc.version === 4 && editionTranslations.length
        ? lines.map((line, i) => ({ ...line, "zh-CN": editionTranslations[i] || "" }))
        : lines;
      translateLyricsLines(sourceLines, locale, sourceLocale).then(translation => {
        if (generation !== renderGeneration || requestId !== openLyricsGeneration || !dialog.open) return;
        const result = { lines: translation.lines, engine: translation.engine, generatedAt: new Date().toISOString() };
        state.generated.set(cacheKey, result);
        writeMachineTranslationCache(cacheKey, result);
        render(selection);
      }).catch(error => {
        if (generation !== renderGeneration || requestId !== openLyricsGeneration || !dialog.open) return;
        state.generated.set(cacheKey, { error: error.message || "translation failed" });
        render(selection);
      });
    }
  };

  render({ rendition: first?.key || "", edition: defaultEdition?.key || "", version: initialVersion, locale: serverLocale });
  if (!dialog.open) dialog.showModal();
}
async function openLyrics(id) {
  const requestId = ++openLyricsGeneration;
  const dialog = makeDialog();
  dialog.querySelector("#songLyricsTitle").textContent = "正在載入歌詞……";
  dialog.querySelector("#songLyricsContent").textContent = "正在連線至玩家歌詞資料庫……";
  if (!dialog.open) dialog.showModal();
  try {
    // The index is advisory metadata, not a gate: a published detail file may
    // be available even when its index entry is absent or stale.
    const index = await loadIndex().catch(() => ({ songs: [] }));
    if (requestId !== openLyricsGeneration) return;
    const entry = index.songs.find(s => Number(s.musicId) === id) || null;
    let doc = state.cache.get(id);
    if (!doc) {
      const response = await fetch(BASE + "/music_" + encodeURIComponent(id) + ".json", { cache: "force-cache" });
      if (!response.ok) {
        const error = new Error("歌詞內容載入失敗（HTTP " + response.status + "）");
        error.status = response.status;
        throw error;
      }
      doc = await response.json();
      if (!hasReadableLyrics(doc, id)) {
        state.availability.set(id, false);
        const card = document.querySelector('.song-card[data-song-id="' + id + '"]');
        if (card) setCardLyricsAvailability(card, false);
        throw new Error("這首歌目前尚未收錄可讀歌詞；資料庫沒有對應的歌詞內容。");
      }
      state.cache.set(id, doc);
    }
    if (requestId !== openLyricsGeneration) return;
    const server = document.querySelector("#songRegion")?.value || "tw";
    const serverLocale = ({ jp: "ja-JP", tw: "zh-TW", en: "en-US", kr: "ko-KR", cn: "zh-CN" })[server] || "zh-TW";
    renderDocument(doc, entry, serverLocale, requestId);
  } catch (error) {
    if (requestId !== openLyricsGeneration) return;
    if (error.status === 404) {
      state.availability.set(id, false);
      const card = document.querySelector('.song-card[data-song-id="' + id + '"]');
      if (card) setCardLyricsAvailability(card, false);
    }
    dialog.querySelector("#songLyricsTitle").textContent = "歌詞載入失敗";
    dialog.querySelector("#songLyricsContent").textContent =
      error.message || "歌詞暫時無法載入，請稍後再試。";
  }
}

document.getElementById("songList")?.addEventListener("click", event => {
  const button = event.target.closest("[data-song-lyrics-open]");
  if (button) openLyrics(Number(button.dataset.songLyricsOpen));
});
const songList = document.getElementById("songList");
if (songList && "MutationObserver" in window) new MutationObserver(updateButtons).observe(songList, { childList: true, subtree: true });
updateButtons();
loadIndex().catch(() => {});
window.addEventListener("pjsekai:pagechange", event => {
  if (event.detail?.page === "songs") { updateStatus(); loadIndex().then(updateButtons).catch(() => {}); }
});
