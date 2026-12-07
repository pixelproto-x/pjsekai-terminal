/* Motion runtime: AutoAnimate for DOM list changes + native reversible disclosures. */
(async () => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches) return;

  // AutoAnimate is pinned to a tested release. The page remains functional if
  // the optional animation module cannot be reached (e.g. offline/CDN blocked).
  try {
    const { autoAnimate } = await import("https://cdn.jsdelivr.net/npm/@formkit/auto-animate@0.11.0/index.mjs");
    window.__uiMotionAutoAnimateLoaded = typeof autoAnimate === "function";
    const targets = [
      "#gtPanel", ".player-workspace-panel", ".honor-search-panel",
      "#playerLookupResults", "#honorSearchResults", ".honor-search-list",
      ".saved-player-list", ".player-history-list", "#playerCompareResult",
      ".community-feed", ".community-comments", "#songPlaylistList",
      ".gt-cards", ".gt-saved-teams"
    ];
    const attach = root => {
      targets.forEach(selector => {
        root.querySelectorAll?.(selector).forEach(el => {
          if (el.dataset.autoMotionReady === "1") return;
          el.dataset.autoMotionReady = "1";
          autoAnimate(el, { duration: 220, easing: "cubic-bezier(.22,.78,.24,1)", disrespectUserMotionPreference: false });
        });
      });
    };
    attach(document);
    new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1) {
            if (node.matches?.(targets.join(","))) attach(node.parentElement || document);
            attach(node);
          }
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (error) {
    window.__uiMotionAutoAnimateLoaded = false;
    console.warn("[ui-motion] AutoAnimate unavailable; native CSS motion remains active.", error);
  }
})();
