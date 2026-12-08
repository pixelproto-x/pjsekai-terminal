/* Single disclosure-motion controller.
   All expandable panels use one cancellable Web Animations height transition.
   CSS no longer animates these surfaces. */
(() => {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const active = new WeakMap();
  const duration = 240;
  const easing = "cubic-bezier(.2,.72,.25,1)";

  function finish(panel, animation, open, hideAfter = false) {
    if (active.get(panel) !== animation) return;
    active.delete(panel);
    panel.style.removeProperty("height");
    panel.style.removeProperty("overflow");
    panel.style.removeProperty("opacity");
    panel.style.removeProperty("display");
    if (hideAfter || !open) {
      panel.classList.remove("disclosure-motion-visible");
      if (panel.classList.contains("community-comments")) panel.hidden = true;
    }
    animation.cancel();
  }

  function animatePanel(panel, open, display = "grid", hideAfter = false) {
    if (!panel) return;
    const previous = active.get(panel);
    let interruptedHeight = null;
    let interruptedOpacity = null;
    if (previous) {
      interruptedHeight = Math.max(0, panel.getBoundingClientRect().height);
      interruptedOpacity = Number(getComputedStyle(panel).opacity);
      try { previous.cancel(); } catch {}
      active.delete(panel);
    }
    if (reduced) {
      panel.classList.toggle("disclosure-motion-visible", open);
      if (panel.classList.contains("community-comments")) panel.hidden = !open;
      return;
    }

    panel.hidden = false;
    panel.classList.add("disclosure-motion-visible");
    panel.style.display = display;
    const currentHeight = interruptedHeight ?? Math.max(0, panel.getBoundingClientRect().height);
    const targetHeight = open ? panel.scrollHeight : 0;
    const fromHeight = interruptedHeight ?? (open ? 0 : currentHeight);
    const fromOpacity = interruptedOpacity ?? (open ? 0 : 1);
    panel.style.overflow = "hidden";
    panel.style.height = fromHeight + "px";
    panel.style.opacity = String(fromOpacity);
    const animation = panel.animate([
      { height: fromHeight + "px", opacity: fromOpacity },
      { height: targetHeight + "px", opacity: open ? 1 : 0 }
    ], { duration: panel.classList.contains("community-comments") ? 170 : duration, easing, fill: "both" });
    active.set(panel, animation);
    animation.onfinish = () => finish(panel, animation, open, hideAfter);
    animation.oncancel = () => {};
  }

  function panelAfter(trigger, selector) {
    const sibling = trigger.nextElementSibling;
    if (sibling?.matches(selector)) return sibling;
    return trigger.closest(".accordion-wrap")?.querySelector(selector) ||
      trigger.parentElement?.querySelector(selector) || null;
  }

  function syncHomeCard(card, wasOpen) {
    const panel = panelAfter(card, ".home-accordion-panel");
    if (!panel) return;
    const open = card.classList.contains("home-card-expanded");
    if (open === wasOpen) return;
    animatePanel(panel, open, "grid");
  }

  function syncCatalogCard(card, wasOpen) {
    const panel = panelAfter(card, ".accordion-panel");
    if (!panel) return;
    const open = card.classList.contains("expanded");
    if (open === wasOpen) return;
    animatePanel(panel, open, "grid");
  }

  function syncToolbar(toolbar, wasOpen) {
    const open = toolbar.classList.contains("mobile-filters-open") &&
      !toolbar.classList.contains("mobile-filters-closing");
    if (open === wasOpen) return;
    toolbar.querySelectorAll(":scope > label:not(.songs-search)").forEach(label => {
      animatePanel(label, open, "flex");
    });
  }

  const observer = new MutationObserver(records => {
    const classChanges = new Map();
    const hiddenChanges = new Set();
    for (const record of records) {
      const node = record.target;
      if (!(node instanceof Element)) continue;
      if (record.attributeName === "class" && !classChanges.has(node)) classChanges.set(node, record.oldValue || "");
      if (record.attributeName === "hidden") hiddenChanges.add(node);
    }
    for (const [node, before] of classChanges) {
      if (node.matches(".app-card")) syncHomeCard(node, before.split(" ").includes("home-card-expanded"));
      else if (node.matches(".catalog-card")) syncCatalogCard(node, before.split(" ").includes("expanded"));
      else if (node.matches(".songs-toolbar")) {
        const oldClasses = before.split(" ");
        syncToolbar(node, oldClasses.includes("mobile-filters-open") && !oldClasses.includes("mobile-filters-closing"));
      }
      else if (node.matches(".community-comments")) {
        const wasClosing = before.split(" ").includes("is-closing");
        const isClosing = node.classList.contains("is-closing");
        if (isClosing && !wasClosing) animatePanel(node, false, "block", true);
        else if (wasClosing && !isClosing && !node.hidden) animatePanel(node, true, "block");
      }
    }
    for (const node of hiddenChanges) {
      if (node.matches(".community-comments") && !node.hidden) animatePanel(node, true, "block");
    }
  });
  observer.observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ["class", "hidden"]
  });
  window.__disclosureMotionReady = true;
})();
