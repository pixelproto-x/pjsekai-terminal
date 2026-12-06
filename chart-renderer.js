const WASM_BASE = "https://cdn.jsdelivr.net/gh/watagashi-uni/Uni-PJSK-Viewer-Frontend@d6a179fdbd927a873fe442a5404a45db02448873/public/wasm/pjsekai-scores-rs/";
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
    rendererModulePromise = import(/* @vite-ignore */ WASM_BASE + "pjsekai_scores_rs.js")
      .then(async (module) => {
        await module.default(WASM_BASE + "pjsekai_scores_rs_bg.wasm");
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
    drawing.setNoteHost("https://asset3.pjsekai.moe/live/note/custom01");
    drawing.setNoteAssetExtension("png");
    drawing.setGenerator("pjsekai-terminal");
    drawing.setStyleSheet(CHART_STYLE);
    return drawing.svg(score);
  } finally {
    drawing.free();
    score.free();
  }
}
