let rendererModulePromise = null;

async function loadRendererModule() {
  if (!rendererModulePromise) {
    rendererModulePromise = import("https://esm.sh/sekai-sus2img@1.0.0?bundle")
      .then((module) => {
        if (typeof module.renderSusToSvg !== "function") {
          throw new Error("sekai-sus2img 沒有提供 renderSusToSvg");
        }
        return module;
      })
      .catch((error) => {
        rendererModulePromise = null;
        throw new Error("SUS 譜面繪圖套件載入失敗：" + (error?.message || "無法載入 sekai-sus2img"));
      });
  }
  return rendererModulePromise;
}

export async function renderProjectSekaiChart({ susText, title, difficulty, playLevel, musicId }) {
  const module = await loadRendererModule();
  const result = await module.renderSusToSvg(
    {
      sus: susText,
      title: String(title || ""),
      difficulty: String(difficulty || "").toUpperCase(),
      playlevel: String(playLevel ?? ""),
      songId: String(musicId ?? ""),
      skin: "custom01",
      isOfficial: true,
      pixel: 240,
    },
    {
      // 官方公開 Viewer 提供與套件相容的 static/notes_new/custom01 素材目錄。
      assetOrigin: "https://viewer.unipjsk.com",
    },
  );
  if (!result || typeof result.svgText !== "string" || !result.svgText.startsWith("<svg")) {
    throw new Error("sekai-sus2img 沒有產生有效的 SVG 譜面");
  }
  return result.svgText;
}
