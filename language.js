(() => {
  "use strict";

  const STORAGE_KEY = "pjskInterfaceLanguage";
  const SOURCE_LANGUAGE = "zh-TW";
  const languages = [
    ["af", "Afrikaans"], ["sq", "Shqip"], ["am", "አማርኛ"], ["ar", "العربية"],
    ["hy", "Հայերեն"], ["az", "Azərbaycanca"], ["eu", "Euskara"], ["be", "Беларуская"],
    ["bn", "বাংলা"], ["bs", "Bosanski"], ["bg", "Български"], ["ca", "Català"],
    ["zh-CN", "简体中文"], ["zh-TW", "繁體中文"], ["hr", "Hrvatski"], ["cs", "Čeština"],
    ["da", "Dansk"], ["nl", "Nederlands"], ["en", "English"], ["et", "Eesti"],
    ["fi", "Suomi"], ["fr", "Français"], ["gl", "Galego"], ["ka", "ქართული"],
    ["de", "Deutsch"], ["el", "Ελληνικά"], ["gu", "ગુજરાતી"], ["he", "עברית"],
    ["hi", "हिन्दी"], ["hu", "Magyar"], ["is", "Íslenska"], ["id", "Bahasa Indonesia"],
    ["ga", "Gaeilge"], ["it", "Italiano"], ["ja", "日本語"], ["jv", "Basa Jawa"],
    ["kn", "ಕನ್ನಡ"], ["kk", "Қазақша"], ["km", "ខ្មែរ"], ["ko", "한국어"],
    ["lo", "ລາວ"], ["lv", "Latviešu"], ["lt", "Lietuvių"], ["mk", "Македонски"],
    ["ms", "Bahasa Melayu"], ["ml", "മലയാളം"], ["mr", "मराठी"], ["mn", "Монгол"],
    ["my", "မြန်မာ"], ["ne", "नेपाली"], ["no", "Norsk"], ["fa", "فارسی"],
    ["pl", "Polski"], ["pt", "Português"], ["pa", "ਪੰਜਾਬੀ"], ["ro", "Română"],
    ["ru", "Русский"], ["sr", "Српски"], ["si", "සිංහල"], ["sk", "Slovenčina"],
    ["sl", "Slovenščina"], ["es", "Español"], ["sw", "Kiswahili"], ["sv", "Svenska"],
    ["tl", "Filipino"], ["ta", "தமிழ்"], ["te", "తెలుగు"], ["th", "ไทย"],
    ["tr", "Türkçe"], ["uk", "Українська"], ["ur", "اردو"], ["uz", "O‘zbekcha"],
    ["vi", "Tiếng Việt"], ["cy", "Cymraeg"], ["yi", "ייִדיש"], ["zu", "isiZulu"]
  ];
  const supported = new Map(languages.map(([code, name]) => [code, name]));
  const translateCodes = languages.map(([code]) => code).filter((code) => code !== SOURCE_LANGUAGE);
  const root = document.documentElement;

  function detectBrowserLanguage() {
    const preferences = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || SOURCE_LANGUAGE];
    for (const preference of preferences) {
      const normalized = String(preference).replace("_", "-").toLowerCase();
      if (normalized.startsWith("zh-")) {
        if (/(hant|tw|hk|mo)/i.test(normalized)) return "zh-TW";
        if (/(hans|cn|sg)/i.test(normalized)) return "zh-CN";
      }
      const base = normalized.split("-")[0];
      if (supported.has(base)) return base;
    }
    return SOURCE_LANGUAGE;
  }

  function readPreference() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "auto" || supported.has(saved)) return saved;
      localStorage.setItem(STORAGE_KEY, "auto");
    } catch {}
    return "auto";
  }

  function writeTranslateCookie(language) {
    const value = language === SOURCE_LANGUAGE ? "" : "/" + SOURCE_LANGUAGE + "/" + language;
    const expires = "; expires=" + (language === SOURCE_LANGUAGE ? "Thu, 01 Jan 1970 00:00:00 GMT" : "Fri, 31 Dec 9999 23:59:59 GMT");
    document.cookie = "googtrans=" + value + "; path=/" + expires + "; SameSite=Lax";
  }

  function effectiveLanguage(value) {
    return value === "auto" ? detectBrowserLanguage() : value;
  }

  const preference = readPreference();
  const activeLanguage = effectiveLanguage(preference);
  root.lang = activeLanguage;
  root.dataset.interfaceLanguage = activeLanguage;
  writeTranslateCookie(activeLanguage);

  let styledSelectSequence = 0;

  function enhanceStyledSelect(select) {
    if (!(select instanceof HTMLSelectElement) || select.multiple || select.size > 1) return null;
    if (["homePlayerRegion", "playerRegion", "songRegion"].includes(select.id)) return null;
    if (select.closest(".server-picker") || select.dataset.styledSelect === "true") return select.closest(".styled-select") || null;

    select.dataset.styledSelect = "true";
    const wrapper = document.createElement("div");
    wrapper.className = "styled-select";
    wrapper.dataset.styledSelectFor = select.id || "select";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "styled-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", select.getAttribute("aria-label") || select.labels?.[0]?.textContent?.trim() || "選擇項目");
    const menu = document.createElement("div");
    menu.className = "styled-select-menu";
    menu.id = "styled-select-menu-" + (++styledSelectSequence);
    menu.setAttribute("role", "listbox");
    menu.hidden = true;
    trigger.setAttribute("aria-controls", menu.id);

    const parent = select.parentNode;
    if (!parent) {
      delete select.dataset.styledSelect;
      return null;
    }
    parent.insertBefore(wrapper, select);
    wrapper.append(select, trigger);
    wrapper.append(menu);
    select.classList.add("styled-select-native");
    select.tabIndex = -1;
    select.setAttribute("aria-hidden", "true");

    let closeAnimationHandler = null;
    const close = (restoreFocus = false) => {
      if (menu.hidden || menu.classList.contains("is-closing")) return;
      trigger.setAttribute("aria-expanded", "false");
      wrapper.classList.remove("is-open");
      menu.classList.remove("is-entering");
      if (restoreFocus && trigger.isConnected) trigger.focus({ preventScroll: true });
      const finish = () => {
        if (closeAnimationHandler) {
          menu.removeEventListener("animationend", closeAnimationHandler);
          closeAnimationHandler = null;
        }
        menu.hidden = true;
        menu.classList.remove("is-closing");
        if (menu.parentNode !== wrapper) wrapper.append(menu);
      };
      closeAnimationHandler = event => {
        if (event.target === menu && event.animationName === "ui-dropdown-out") finish();
      };
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        finish();
        return;
      }
      menu.classList.add("is-closing");
      menu.addEventListener("animationend", closeAnimationHandler);
    };

    const refresh = () => {
      const selected = select.selectedOptions[0];
      trigger.textContent = selected?.textContent?.trim() || "請選擇";
      trigger.disabled = select.disabled;
      menu.replaceChildren();
      [...select.options].forEach((option) => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "styled-select-option" + (option.value === select.value ? " is-selected" : "");
        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", option.value === select.value ? "true" : "false");
        item.disabled = option.disabled || Boolean(option.parentElement?.disabled);
        item.textContent = option.textContent.trim();
        item.addEventListener("click", () => {
          if (item.disabled) return;
          select.value = option.value;
          select.dispatchEvent(new Event("input", { bubbles: true }));
          select.dispatchEvent(new Event("change", { bubbles: true }));
          refresh();
          close(true);
        });
        menu.append(item);
      });
    };

    trigger.addEventListener("click", () => {
      // A just-closed menu remains unhidden until its exit animation ends.
      // Treat that state as closed so an immediate second tap can reopen it.
      const opening = menu.hidden || menu.classList.contains("is-closing");
      document.querySelectorAll(".styled-select.is-open").forEach((other) => {
        if (other !== wrapper) other._closeStyledSelect?.();
      });
      if (!opening) {
        close();
        return;
      }
      if (closeAnimationHandler) {
        menu.removeEventListener("animationend", closeAnimationHandler);
        closeAnimationHandler = null;
      }
      refresh();
      menu.classList.remove("is-closing");
      menu.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      wrapper.classList.add("is-open");
      wrapper.append(menu);
      menu.classList.remove("is-entering");
      if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        void menu.offsetWidth;
        menu.classList.add("is-entering");
        menu.addEventListener("animationend", event => {
          if (event.target === menu && event.animationName === "ui-dropdown-in") menu.classList.remove("is-entering");
        }, { once: true });
      }
    });

    document.addEventListener("click", (event) => {
      if (!wrapper.contains(event.target) && !menu.contains(event.target)) close();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && wrapper.classList.contains("is-open")) {
        event.preventDefault();
        close(true);
      }
    });
    select.addEventListener("change", refresh);

    wrapper._refreshStyledSelect = refresh;
    wrapper._closeStyledSelect = close;
    refresh();
    return wrapper;
  }

  function refreshStyledSelect(select) {
    const element = typeof select === "string" ? document.querySelector(select) : select;
    element?.closest(".styled-select")?._refreshStyledSelect?.();
  }

  function enhanceSelectTree(rootNode = document) {
    if (rootNode instanceof HTMLSelectElement) {
      enhanceStyledSelect(rootNode);
      return;
    }
    rootNode.querySelectorAll?.("select").forEach(enhanceStyledSelect);
  }

  window.enhanceStyledSelect = enhanceStyledSelect;
  window.refreshStyledSelect = refreshStyledSelect;

  function initializeSelector() {
    const select = document.getElementById("interfaceLanguageSelect");
    const status = document.getElementById("interfaceLanguageStatus");
    if (!select) return;
    for (const [code, name] of languages) {
      const option = document.createElement("option");
      option.value = code;
      option.textContent = name;
      select.append(option);
    }
    select.value = preference;
    enhanceStyledSelect(select);
    enhanceStyledSelect(document.getElementById("anniversaryCoverSelect"));
    if (status) {
      const name = activeLanguage === SOURCE_LANGUAGE ? "繁體中文" : supported.get(activeLanguage);
      status.textContent = preference === "auto"
        ? "已依瀏覽器語言設定 " + name + " 翻譯由 Google 翻譯提供"
        : "目前使用 " + name + " 翻譯由 Google 翻譯提供";
    }
    select.addEventListener("change", () => {
      const next = select.value === "auto" || supported.has(select.value) ? select.value : "auto";
      try { localStorage.setItem(STORAGE_KEY, next); } catch {}
      writeTranslateCookie(effectiveLanguage(next));
      location.reload();
    });
  }

  window.googleTranslateElementInit = function googleTranslateElementInit() {
    if (!window.google?.translate?.TranslateElement) return;
    new window.google.translate.TranslateElement({
      pageLanguage: SOURCE_LANGUAGE,
      includedLanguages: translateCodes.join(","),
      autoDisplay: false,
      layout: window.google.translate.TranslateElement.InlineLayout.SIMPLE
    }, "google_translate_element");
  };

  initializeSelector();
  enhanceSelectTree(document);
  window.addEventListener("pjsk:cloud-data-applied", () => {
    const next = localStorage.getItem(STORAGE_KEY) || "auto";
    if (next === preference) return;
    writeTranslateCookie(effectiveLanguage(next));
    location.reload();
  });

  const selectObserver = new MutationObserver((records) => {
    for (const record of records) {
      if (record.target instanceof HTMLSelectElement) {
        refreshStyledSelect(record.target);
      }
      record.addedNodes.forEach((node) => {
        if (node instanceof Element) enhanceSelectTree(node);
      });
    }
  });

  selectObserver.observe(document.documentElement, { childList: true, subtree: true });

  let translateScriptPromise = null;
  function loadGoogleTranslate() {
    if (window.google?.translate?.TranslateElement) return Promise.resolve();
    if (translateScriptPromise) return translateScriptPromise;
    translateScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
      script.async = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Google Translate unavailable"));
      document.head.append(script);
    }).catch(() => {
      translateScriptPromise = null;
      const status = document.getElementById("interfaceLanguageStatus");
      if (status) status.textContent = "翻譯服務暫時無法載入 請稍後再試 繁體中文仍可正常使用";
    });
    return translateScriptPromise;
  }

  const languageSelect = document.getElementById("interfaceLanguageSelect");
  languageSelect?.addEventListener("focus", loadGoogleTranslate, { once: true });
  languageSelect?.addEventListener("pointerdown", loadGoogleTranslate, { once: true });
  if (activeLanguage !== SOURCE_LANGUAGE) loadGoogleTranslate();
})();
