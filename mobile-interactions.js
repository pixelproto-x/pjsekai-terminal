/* Touch-first navigation and compact controls for phone layouts. */
(() => {
  const mobile = window.matchMedia("(max-width: 640px)");
  const routes = [
    { id: "home", label: "首頁", icon: "⌂" },
    { id: "songs", label: "歌曲", icon: "♫" },
    { id: "dojo", label: "練習室", icon: "◉" },
    { id: "profile", label: "玩家", icon: "⌕" }
  ];
  const moreRoutes = [
    { id: "game-tools", label: "遊戲工具", icon: "✦", description: "卡片、稱號與隊伍工具" },
    { id: "settings", label: "設定", icon: "⚙", description: "主題、語言與介面外觀" }
  ];

  const nav = document.createElement("nav");
  nav.className = "mobile-nav";
  nav.setAttribute("aria-label", "手機主要導覽");
  nav.innerHTML = routes.map(item =>
    '<button class="mobile-nav-item" type="button" data-mobile-go="' + item.id +
    '" aria-label="' + item.label + '"><span class="mobile-nav-icon" aria-hidden="true">' +
    item.icon + '</span><span>' + item.label + '</span></button>'
  ).join("") +
  '<button class="mobile-nav-item mobile-nav-more" type="button" aria-expanded="false" aria-controls="mobileMoreSheet">' +
  '<span class="mobile-nav-icon" aria-hidden="true">•••</span><span>更多</span></button>';

  const overlay = document.createElement("div");
  overlay.className = "mobile-more-overlay";
  overlay.hidden = true;
  overlay.innerHTML =
    '<section class="mobile-more-sheet" id="mobileMoreSheet" role="dialog" aria-modal="true" aria-labelledby="mobileMoreTitle">' +
    '<div class="mobile-sheet-handle" aria-hidden="true"></div>' +
    '<div class="mobile-sheet-heading"><div><span>SEKAI MENU</span><h2 id="mobileMoreTitle">更多功能</h2></div>' +
    '<button type="button" class="mobile-sheet-close" aria-label="關閉選單">×</button></div>' +
    '<div class="mobile-more-links">' +
    moreRoutes.map(item =>
      '<button type="button" class="mobile-more-link" data-mobile-go="' + item.id + '">' +
      '<span class="mobile-more-link-icon" aria-hidden="true">' + item.icon + '</span>' +
      '<span><strong>' + item.label + '</strong><small>' + item.description + '</small></span><span aria-hidden="true">›</span></button>'
    ).join("") +
    '</div></section>';

  document.body.append(nav, overlay);

  const moreButton = nav.querySelector(".mobile-nav-more");
  const closeButton = overlay.querySelector(".mobile-sheet-close");
  let lastFocused = null;
  let lockedScrollY = 0;

  function closeMore() {
    if (overlay.hidden || overlay.classList.contains("is-closing")) return;
    moreButton.setAttribute("aria-expanded", "false");
    document.documentElement.classList.remove("mobile-sheet-locked");
    document.body.classList.remove("mobile-sheet-open");
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";
    window.scrollTo({ top: lockedScrollY, left: 0, behavior: "instant" });
    if (lastFocused?.isConnected) lastFocused.focus();

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      overlay.hidden = true;
      return;
    }

    overlay.classList.add("is-closing");
    const finishClose = event => {
      if (event.target !== overlay || event.animationName !== "ui-backdrop-out") return;
      overlay.removeEventListener("animationend", finishClose);
      overlay.hidden = true;
      overlay.classList.remove("is-closing");
    };
    overlay.addEventListener("animationend", finishClose);
  }

  function openMore() {
    if (!overlay.hidden) return;
    lastFocused = document.activeElement;
    lockedScrollY = window.scrollY;
    document.documentElement.classList.add("mobile-sheet-locked");
    document.body.classList.add("mobile-sheet-open");
    document.body.style.position = "fixed";
    document.body.style.top = "-" + lockedScrollY + "px";
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
    overlay.classList.remove("is-closing");
    overlay.hidden = false;
    moreButton.setAttribute("aria-expanded", "true");
    closeButton.focus();
  }

  function syncNavigation(route = document.querySelector(".page.active")?.dataset.page || "home") {
    nav.querySelectorAll("[data-mobile-go]").forEach(button => {
      const active = button.dataset.mobileGo === route;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    const inMore = moreRoutes.some(item => item.id === route);
    moreButton.classList.toggle("active", inMore);
    moreButton.setAttribute("aria-expanded", String(!overlay.hidden));
    overlay.querySelectorAll("[data-mobile-go]").forEach(button => {
      const active = button.dataset.mobileGo === route;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
  }

  nav.addEventListener("click", event => {
    const button = event.target.closest("[data-mobile-go]");
    if (button) {
      window.PJSEKAI?.go(button.dataset.mobileGo);
      closeMore();
      syncNavigation(button.dataset.mobileGo);
    } else if (event.target.closest(".mobile-nav-more")) {
      if (overlay.hidden) openMore();
      else closeMore();
    }
  });

  // Lock the page behind the sheet, but keep the sheet itself scrollable when
  // its content exceeds the available height. Stop scroll chaining at its edges.
  let lastTouchY = null;
  document.addEventListener("touchstart", event => {
    if (!overlay.hidden && event.touches.length) lastTouchY = event.touches[0].clientY;
  }, { passive: true, capture: true });
  document.addEventListener("touchmove", event => {
    if (overlay.hidden) return;
    const sheet = event.target instanceof Element ? event.target.closest(".mobile-more-sheet") : null;
    const touchY = event.touches[0]?.clientY;
    const deltaY = Number.isFinite(touchY) && Number.isFinite(lastTouchY) ? lastTouchY - touchY : 0;
    if (sheet && sheet.scrollHeight > sheet.clientHeight + 1) {
      const atTop = sheet.scrollTop <= 0;
      const atBottom = sheet.scrollTop + sheet.clientHeight >= sheet.scrollHeight - 1;
      if (deltaY === 0 || (deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) {
        lastTouchY = touchY ?? lastTouchY;
        return;
      }
    }
    event.preventDefault();
    if (Number.isFinite(touchY)) lastTouchY = touchY;
  }, { passive: false, capture: true });
  document.addEventListener("touchend", () => { lastTouchY = null; }, { passive: true, capture: true });
  document.addEventListener("touchcancel", () => { lastTouchY = null; }, { passive: true, capture: true });
  document.addEventListener("wheel", event => {
    if (overlay.hidden) return;
    const sheet = event.target instanceof Element ? event.target.closest(".mobile-more-sheet") : null;
    if (sheet && sheet.scrollHeight > sheet.clientHeight + 1) {
      const atTop = sheet.scrollTop <= 0;
      const atBottom = sheet.scrollTop + sheet.clientHeight >= sheet.scrollHeight - 1;
      if ((event.deltaY < 0 && !atTop) || (event.deltaY > 0 && !atBottom)) return;
    }
    event.preventDefault();
  }, { passive: false, capture: true });

  overlay.addEventListener("click", event => {
    if (event.target === overlay || event.target.closest(".mobile-sheet-close")) {
      closeMore();
      return;
    }
    const button = event.target.closest("[data-mobile-go]");
    if (button) {
      window.PJSEKAI?.go(button.dataset.mobileGo);
      closeMore();
      syncNavigation(button.dataset.mobileGo);
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMore();
  });
  window.addEventListener("pjsekai:pagechange", event => syncNavigation(event.detail?.page));
  window.addEventListener("hashchange", () => syncNavigation(location.hash.slice(1)));
  mobile.addEventListener?.("change", () => closeMore());
  syncNavigation();

  // Keep search immediately available; put secondary song controls behind one clear action.
  const toolbar = document.querySelector(".songs-toolbar");
  if (toolbar && !toolbar.querySelector(".mobile-filter-toggle")) {
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "mobile-filter-toggle";
    toggle.setAttribute("aria-expanded", "false");
    toggle.innerHTML = '<span aria-hidden="true">☷</span><span>篩選與排序</span><span class="mobile-filter-chevron" aria-hidden="true">⌄</span>';
    const search = toolbar.querySelector(".songs-search");
    if (search) search.insertAdjacentElement("afterend", toggle);
    else toolbar.prepend(toggle);
    let closingTimer = 0;
    const filterLabels = [...toolbar.querySelectorAll(":scope > label:not(.songs-search)")];
    const animateFilters = opening => {
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      const frames = opening
        ? [
            { opacity: 0, transform: "translateY(-10px) scaleY(.96)", clipPath: "inset(0 0 100% 0)" },
            { opacity: 1, transform: "translateY(0) scaleY(1)", clipPath: "inset(0 0 0 0)" }
          ]
        : [
            { opacity: 1, transform: "translateY(0) scaleY(1)", clipPath: "inset(0 0 0 0)" },
            { opacity: 0, transform: "translateY(-8px) scaleY(.96)", clipPath: "inset(0 0 100% 0)" }
          ];
      filterLabels.forEach((label, index) => {
        label.getAnimations().forEach(animation => animation.cancel());
        label.animate(frames, {
          duration: 340,
          delay: index * 35,
          easing: "cubic-bezier(.2,.82,.25,1)",
          fill: "both"
        });
      });
    };
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      if (expanded) {
        toolbar.classList.add("mobile-filters-closing");
        toggle.setAttribute("aria-expanded", "false");
        toggle.querySelector("span:nth-child(2)").textContent = "篩選與排序";
        animateFilters(false);
        window.clearTimeout(closingTimer);
        closingTimer = window.setTimeout(() => {
          toolbar.classList.remove("mobile-filters-open", "mobile-filters-closing");
        }, 500);
      } else {
        window.clearTimeout(closingTimer);
        toolbar.classList.remove("mobile-filters-closing");
        toolbar.classList.add("mobile-filters-open");
        animateFilters(true);
        toggle.setAttribute("aria-expanded", "true");
        toggle.querySelector("span:nth-child(2)").textContent = "收起篩選";
      }
    });
  }
})();
