const WASM_BASE = new URL("./vendor/pjsekai-scores-rs/", import.meta.url);
let rendererModulePromise = null;

const CHART_STYLE = `
.bar-count-flag { stroke: #606b7b; }
.bar-count-text { fill: #606b7b; }
.event-flag { stroke: #a34a4a; }
.event-text { fill: #737b89; }
.lyric-text { fill: #606b7b; }
.tick-text { fill: #222b3b; }
.tick-line { stroke: #b7bfcc; }
.title, .subtitle { fill: #172033; }
`;

async function loadRendererModule() {
  if (!rendererModulePromise) {
    const moduleUrl = new URL("pjsekai_scores_rs.js", WASM_BASE).href;
    const wasmUrl = new URL("pjsekai_scores_rs_bg.wasm", WASM_BASE).href;
    rendererModulePromise = import(/* @vite-ignore */ moduleUrl)
      .then(async (module) => {
        await module.default({ module_or_path: wasmUrl });
        return module;
      })
      .catch((error) => {
        rendererModulePromise = null;
        throw new Error("譜面繪製引擎載入失敗：" + (error?.message || "無法載入 WebAssembly"));
      });
  }
  return rendererModulePromise;
}

export async function renderProjectSekaiChart({ susText, title, difficulty, playLevel, musicId }) {
  const module = await loadRendererModule();
  const score = module.Score.fromSus(susText);
  const drawing = new module.Drawing();
  try {
    score.setMetaField("title", String(title || ""));
    score.setMetaField("difficulty", String(difficulty || ""));
    score.setMetaField("playlevel", String(playLevel ?? ""));
    score.setMetaField("songid", String(musicId ?? ""));
    drawing.setNoteHost("https://charts-new.unipjsk.com/moe/notes_new/custom01");
    drawing.setNoteAssetExtension("png");
    drawing.setGenerator("pjsekai-terminal");
    drawing.setStyleSheet(CHART_STYLE);
    return drawing.svg(score);
  } finally {
    drawing.free();
    score.free();
  }
}
