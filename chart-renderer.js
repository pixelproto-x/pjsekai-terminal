import init, { Drawing, Score } from "./vendor/pjsekai-scores-rs/pjsekai_scores_rs.js";

const WASM_URL = new URL("./vendor/pjsekai-scores-rs/pjsekai_scores_rs_bg.wasm", import.meta.url);
// Public note sprites mirrored by Moesekai; unlike the retired charts-new host,
// these exact PNG assets are versioned in a public repository.
const NOTE_ASSET_HOST = "https://raw.githubusercontent.com/StarMoe-org/Moesekai/main/web/public/notes_new/custom01";

let initialized = null;

async function loadRenderer() {
  if (!initialized) {
    initialized = init({ module_or_path: WASM_URL }).catch((error) => {
      initialized = null;
      throw new Error("本機譜面繪圖引擎載入失敗：" + (error?.message || "WASM 初始化失敗"));
    });
  }
  return initialized;
}

export async function renderProjectSekaiChart({ susText, title, difficulty, playLevel, musicId, laneWidth = 48 }) {
  if (typeof susText !== "string" || !susText.trim()) {
    throw new Error("沒有取得有效的 SUS 譜面內容");
  }

  await loadRenderer();

  let score;
  let drawing;
  try {
    score = Score.fromSus(susText);
    if (title) score.setMetaField("title", String(title));
    if (difficulty) score.setMetaField("difficulty", String(difficulty).toUpperCase());
    if (playLevel != null) score.setMetaField("playlevel", String(playLevel));
    if (musicId != null) score.setMetaField("musicId", String(musicId));

    drawing = new Drawing();
    drawing.setNoteHost(NOTE_ASSET_HOST);
    drawing.setNoteAssetExtension("png");
    drawing.setGenerator("pjsekai-terminal");
    drawing.setSkill(false);
    const lane = Math.max(18, Math.min(96, Number(laneWidth) || 48));
    const scale = lane / 16;
    drawing.laneWidth = lane;
    drawing.lanePadding = lane * 2.5;
    drawing.timePadding = lane * 2;
    drawing.noteSize = lane * 1.125;
    drawing.timeHeight = lane * 15;
    drawing.flickHeight = lane * 1.5;
    drawing.metaSize = lane * 12;
    drawing.tickLength = lane * 1.5;
    drawing.tick2Length = lane * 0.5;

    const svg = drawing.svg(score);
    if (typeof svg !== "string" || !svg.includes("<svg")) {
      throw new Error("繪圖引擎沒有產生有效的 SVG");
    }
    return svg;
  } catch (error) {
    throw new Error("SUS 譜面解析或繪製失敗：" + (error?.message || "未知錯誤"));
  } finally {
    drawing?.free();
    score?.free();
  }
}
