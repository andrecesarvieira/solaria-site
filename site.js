/* ==========================================================================
   Solaria Kingdom — Site Navigation, Trilingual Switcher & Progressive Fallbacks
   ========================================================================== */
(function () {
  "use strict";

  // 1. Conditional Popover API polyfill fallback (Modern Web Guidance)
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    var polyScript = document.createElement("script");
    polyScript.src = "https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js";
    polyScript.async = true;
    document.head.appendChild(polyScript);
  }

  var SUPPORTED = ["pt", "en", "es"];
  var HTML_LANG = { pt: "pt-BR", en: "en-US", es: "es-ES" };
  var NAV_LABELS = {
    pt: {
      home: "Início",
      privacy: "Privacidade",
      terms: "Termos de Uso",
      support: "Suporte",
      menu: "Menu",
      skip: "Pular para o conteúdo principal",
      navAria: "Principal",
      copied: "E-mail copiado!"
    },
    en: {
      home: "Home",
      privacy: "Privacy Policy",
      terms: "Terms of Use",
      support: "Support",
      menu: "Menu",
      skip: "Skip to main content",
      navAria: "Primary",
      copied: "Email copied!"
    },
    es: {
      home: "Inicio",
      privacy: "Privacidad",
      terms: "Términos de Uso",
      support: "Soporte",
      menu: "Menú",
      skip: "Saltar al contenido principal",
      navAria: "Principal",
      copied: "¡Correo copiado!"
    }
  };

  function normalizeLang(raw) {
    if (!raw) return null;
    var low = String(raw).toLowerCase().trim();
    if (low.indexOf("es") === 0) return "es";
    if (low.indexOf("en") === 0) return "en";
    if (low.indexOf("pt") === 0) return "pt";
    return null;
  }

  function detectInitialLang() {
    try {
      var params = new URLSearchParams(window.location.search);
      var fromQuery = normalizeLang(params.get("lang"));
      if (fromQuery) return fromQuery;
    } catch (_) {}

    try {
      var fromStore = normalizeLang(window.localStorage.getItem("solaria_site_lang"));
      if (fromStore) return fromStore;
    } catch (_) {}

    var fromNav = normalizeLang(navigator.language || "pt");
    return fromNav || "pt";
  }

  var currentLang = detectInitialLang();

  function updateInternalLinks(lang) {
    var anchors = document.querySelectorAll("a[data-keep-lang]");
    anchors.forEach(function (a) {
      var base = a.getAttribute("data-base-href");
      if (!base) {
        base = a.getAttribute("href") || "";
        a.setAttribute("data-base-href", base);
      }
      var parts = base.split("#");
      var pathOnly = parts[0].split("?")[0];
      var hash = parts.length > 1 ? "#" + parts[1] : "";
      a.setAttribute("href", pathOnly + "?lang=" + lang + hash);
    });
  }

  function applyLanguage(lang, persist) {
    if (SUPPORTED.indexOf(lang) === -1) lang = "pt";
    currentLang = lang;

    document.documentElement.lang = HTML_LANG[lang];

    // Toggle trilingual content panels
    document.querySelectorAll("[data-lang-panel]").forEach(function (panel) {
      var match = panel.getAttribute("data-lang-panel") === lang;
      panel.classList.toggle("is-active", match);
      panel.hidden = !match;
    });

    // Update page <title> from body data-title-{lang}
    var pageTitle = document.body.getAttribute("data-title-" + lang);
    if (pageTitle) {
      document.title = pageTitle;
    }

    // Update chrome strings (nav, skip link, menu label)
    var dict = NAV_LABELS[lang];
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      if (key && dict[key]) {
        el.textContent = dict[key];
      }
    });

    var navEl = document.querySelector(".site-nav");
    if (navEl) navEl.setAttribute("aria-label", dict.navAria);

    // Update language toggle buttons
    document.querySelectorAll(".lang-btn[data-lang]").forEach(function (btn) {
      var isSelected = btn.getAttribute("data-lang") === lang;
      btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
    });

    updateInternalLinks(lang);

    if (persist) {
      try {
        window.localStorage.setItem("solaria_site_lang", lang);
      } catch (_) {}
      try {
        var url = new URL(window.location.href);
        url.searchParams.set("lang", lang);
        window.history.replaceState(null, "", url.toString());
      } catch (_) {}
    }

    // Re-evaluate header inline fit when labels change length across languages
    if (typeof syncHeaderLayout === "function") {
      syncHeaderLayout(true);
    }
  }

  // 2. Responsive Navbar inline-vs-popover measurement (Modern Web Guidance Navbar)
  var header = document.querySelector(".site-header");
  var headerInner = document.querySelector(".header-inner");
  var menu = document.getElementById("site-menu");
  var lastCollapsedWidth = 0;

  function syncHeaderLayout(forceMeasure) {
    if (!header || !headerInner || !menu) return;

    var currentlyWide = header.classList.contains("is-wide");
    var currentW = headerInner.clientWidth;
    if (!currentlyWide && !forceMeasure && currentW <= lastCollapsedWidth) {
      return;
    }

    var wasOpen = false;
    try {
      wasOpen = menu.hasAttribute("popover") && menu.matches(":popover-open");
    } catch (_) {}

    header.classList.add("is-measuring");
    header.classList.add("is-wide");
    menu.removeAttribute("popover");

    var fitsInline = headerInner.scrollWidth <= headerInner.clientWidth + 1;

    if (!fitsInline) {
      header.classList.remove("is-wide");
      menu.setAttribute("popover", "auto");
      lastCollapsedWidth = currentW;
      if (wasOpen && typeof menu.showPopover === "function") {
        try {
          menu.showPopover();
        } catch (_) {}
      }
    } else {
      lastCollapsedWidth = 0;
    }

    window.requestAnimationFrame(function () {
      header.classList.remove("is-measuring");
    });
  }

  // Bind language buttons via addEventListener (zero inline onclick)
  document.querySelectorAll(".lang-btn[data-lang]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyLanguage(btn.getAttribute("data-lang"), true);
    });
  });

  // Bind optional copy-email buttons (support page)
  document.querySelectorAll("[data-copy-email]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var email = btn.getAttribute("data-copy-email");
      var statusId = btn.getAttribute("data-status-target");
      var statusEl = statusId ? document.getElementById(statusId) : null;
      if (!email) return;

      var done = function () {
        if (statusEl) {
          statusEl.textContent = NAV_LABELS[currentLang].copied;
        }
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(done).catch(done);
      } else {
        done();
      }
    });
  });

  applyLanguage(currentLang, false);

  if (header && headerInner && menu) {
    syncHeaderLayout(true);
    if (typeof ResizeObserver !== "undefined") {
      var ro = new ResizeObserver(function () {
        syncHeaderLayout(false);
      });
      ro.observe(headerInner);
      ro.observe(menu);
    } else {
      window.addEventListener("resize", function () {
        syncHeaderLayout(true);
      });
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        syncHeaderLayout(true);
      });
    }
  }
})();
