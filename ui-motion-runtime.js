/* Motion runtime: animate list-item changes only; disclosure containers own their
   own entrance/exit motion. Never attach AutoAnimate to a page/panel whose
   children are replaced wholesale by render functions. */
(async () => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches) return;

  try {
    const { autoAnimate } = await import("https://cdn.jsdelivr.net/npm/@formkit/auto-animate@0.11.0/index.mjs");
    window.__uiMotionAutoAnimateLoaded = typeof autoAnimate === "function";
    // Only stable list hosts are eligible. Broad containers such as #gtPanel,
    // .player-workspace-panel and .honor-search-panel also contain disclosure
    // surfaces and are frequently rebuilt; animating both levels caused the
    // same reveal to appear to run twice.
    const targets = [
      ".community-feed",
      ".community-comments",
      "#songPlaylistList",
      ".gt-cards",
      ".gt-saved-teams",
      ".saved-player-list",
      ".player-history-list",
      ".honor-search-list"
    ];
    const selector = targets.join(",");
    const attach = root => {
      if (!root) return;
      if (root.matches?.(selector)) attachOne(root);
      root.querySelectorAll?.(selector).forEach(attachOne);
    };
    const attachOne = el => {
      if (el.dataset.autoMotionReady === "1") return;
      el.dataset.autoMotionReady = "1";
      autoAnimate(el, {
        duration: 220,
        easing: "cubic-bezier(.22,.78,.24,1)",
        disrespectUserMotionPreference: false
      });
    };

    attach(document);
    new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1) attach(node);
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (error) {
    window.__uiMotionAutoAnimateLoaded = false;
    console.warn("[ui-motion] AutoAnimate unavailable; native CSS motion remains active.", error);
  }
})();
