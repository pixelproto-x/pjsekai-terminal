const BASE = "https://translation.exmeaning.com/files/translation/lyrics";
const state = { index: null, indexPromise: null, cache: new Map() };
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

function updateButtons() {
  const list = document.getElementById("songList");
  if (!list || !state.index) return;
  const ids = new Set(state.index.songs.filter(s => ["complete","game_only"].includes(s.state)).map(s => Number(s.musicId)));
  list.querySelectorAll(".song-card[data-song-id]").forEach(card => {
    const id = Number(card.dataset.songId);
    if (!ids.has(id) || card.querySelector("[data-song-lyrics-open]")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "song-lyrics-open";
    button.dataset.songLyricsOpen = String(id);
    button.textContent = "查看歌詞";
    const target = card.querySelector(".song-playlist-controls");
    if (target) target.insertAdjacentElement("beforebegin", button);
    else card.append(button);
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
function renderDocument(doc, entry) {
  const dialog = makeDialog();
  dialog.querySelector("#songLyricsTitle").textContent = entry?.title?.["zh-CN"] || entry?.title?.["ja-JP"] || "玩家歌詞翻譯";
  const renditions = renditionsOf(doc);
  const first = renditions[0] || null;
  const editions = doc.version === 4 ? (doc.translationEditions || []) : [];
  const defaultEdition = editions.find(e => e.key === doc.defaultTranslationEditionKey) || editions[0] || null;
  const initialVersion = doc.version >= 3 ? (first?.full ? "full" : "game") : "full";

  const render = selection => {
    const rendition = renditions.find(r => r.key === selection.rendition) || first;
    const version = doc.version >= 3 ? (rendition?.[selection.version] ? selection.version : (rendition?.full ? "full" : "game")) : "full";
    const edition = editions.find(e => e.key === selection.edition) || defaultEdition;
    const lines = doc.version <= 2 ? (doc.lines || []) : (rendition?.[version]?.lines || []);
    let locales = [];
    if (doc.version === 4) {
      const translated = edition?.renditions?.find(r => r.renditionKey === rendition?.key)?.[version]?.translations || [];
      if (translated.some(t => String(t || "").trim())) locales.push("zh-CN");
    } else {
      for (const locale of ["zh-CN","en-US"]) if (lines.some(line => String(line[locale] || "").trim())) locales.push(locale);
    }
    const locale = locales.includes(selection.locale) ? selection.locale : "ja-JP";
    const lineHtml = lines.map((line,i) => {
      const translated = locale === "ja-JP" ? "" : doc.version === 4
        ? (edition?.renditions?.find(r => r.renditionKey === rendition?.key)?.[version]?.translations?.[i] || "")
        : (line[locale] || "");
      return '<div class="song-lyrics-line' + (line.stanzaBreakBefore ? ' is-stanza' : '') + '"><p class="song-lyrics-japanese">' + esc(line.japanese) + '</p>' + (translated ? '<p class="song-lyrics-translation">' + esc(translated) + '</p>' : '') + '</div>';
    }).join("");
    const controls = [];
    if (renditions.length > 1) controls.push('<label>演唱版本<select data-lyrics-control="rendition">' + renditions.map(r => '<option value="' + esc(r.key) + '"' + (r.key === rendition?.key ? " selected" : "") + '>' + esc(r.label) + '</option>').join("") + '</select></label>');
    if (editions.length > 1) controls.push('<label>翻譯版本<select data-lyrics-control="edition">' + editions.map(e => '<option value="' + esc(e.key) + '"' + (e.key === edition?.key ? " selected" : "") + '>' + esc(e.label) + '</option>').join("") + '</select></label>');
    if (doc.version >= 3 && rendition?.full && rendition?.game) controls.push('<label>歌詞範圍<select data-lyrics-control="version"><option value="full"' + (version === "full" ? " selected" : "") + '>完整版</option><option value="game"' + (version === "game" ? " selected" : "") + '>遊戲版</option></select></label>');
    controls.push('<label>顯示語言<select data-lyrics-control="locale"><option value="ja-JP"' + (locale === "ja-JP" ? " selected" : "") + '>日文原文</option>' + locales.map(l => '<option value="' + l + '"' + (l === locale ? " selected" : "") + '>' + (l === "zh-CN" ? "簡體中文翻譯" : "英文翻譯") + '</option>').join("") + '</select></label>');
    const credits = creditsOf(doc, rendition);
    const sourceHtml = credits.sources.map(s => '<a href="' + esc(s.revisionUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title || "歌詞來源") + '</a>' + (s.licenseName ? ' <small>' + esc(s.licenseName) + '</small>' : '')).join("、");
    const translator = [credits.translator && "翻譯：" + esc(credits.translator), credits.proofreader && "校對：" + esc(credits.proofreader)].filter(Boolean).join("　");
    dialog.querySelector("#songLyricsContent").innerHTML =
      '<div class="song-lyrics-controls">' + controls.join("") + '</div>' +
      (lineHtml || '<p class="song-lyrics-empty">這個版本沒有可顯示的歌詞。</p>') +
      '<footer class="song-lyrics-attribution"><div>資料來源：' + (sourceHtml || "玩家整理資料庫") + '</div>' +
      (translator ? '<div>' + translator + '</div>' : '') +
      '<div>玩家社群整理的歌詞與翻譯，並非遊戲官方翻譯。</div></footer>';
    dialog.querySelectorAll("[data-lyrics-control]").forEach(control => {
      control.addEventListener("change", () => render({ ...selection, [control.dataset.lyricsControl]: control.value }));
    });
  };
  render({ rendition: first?.key || "", edition: defaultEdition?.key || "", version: initialVersion, locale: "zh-CN" });
  if (!dialog.open) dialog.showModal();
}
async function openLyrics(id) {
  const dialog = makeDialog();
  dialog.querySelector("#songLyricsTitle").textContent = "正在載入歌詞……";
  dialog.querySelector("#songLyricsContent").textContent = "正在連線至玩家歌詞資料庫……";
  if (!dialog.open) dialog.showModal();
  try {
    const index = await loadIndex();
    const entry = index.songs.find(s => Number(s.musicId) === id);
    if (!entry || !["complete","game_only"].includes(entry.state)) throw new Error("這首歌目前沒有已發布的完整歌詞資料");
    let doc = state.cache.get(id);
    if (!doc) {
      const response = await fetch(BASE + "/music_" + encodeURIComponent(id) + ".json", { cache: "force-cache" });
      if (!response.ok) throw new Error("歌詞內容載入失敗（HTTP " + response.status + "）");
      doc = await response.json();
      if (Number(doc.musicId) !== id || (!Array.isArray(doc.lines) && !Array.isArray(doc.renditions))) throw new Error("歌詞資料格式不正確");
      state.cache.set(id, doc);
    }
    renderDocument(doc, entry);
  } catch (error) {
    dialog.querySelector("#songLyricsTitle").textContent = "歌詞載入失敗";
    dialog.querySelector("#songLyricsContent").textContent = error.message || "無法載入玩家歌詞資料";
  }
}

document.getElementById("songList")?.addEventListener("click", event => {
  const button = event.target.closest("[data-song-lyrics-open]");
  if (button) openLyrics(Number(button.dataset.songLyricsOpen));
});
const songList = document.getElementById("songList");
if (songList && "MutationObserver" in window) new MutationObserver(updateButtons).observe(songList, { childList: true, subtree: true });
loadIndex().catch(() => {});
window.addEventListener("pjsekai:pagechange", event => {
  if (event.detail?.page === "songs") { updateStatus(); loadIndex().then(updateButtons).catch(() => {}); }
});
