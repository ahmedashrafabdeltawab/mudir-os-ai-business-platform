/* ── UI primitives ────────────────────────────────────────────────────────────
   Formatting, icons, and the overlay surfaces (modal, drawer, popover, toast,
   command palette). Everything renders to an HTML string and is wired by event
   delegation on `data-act`, so a view can be re-rendered wholesale without
   leaking listeners.
   ─────────────────────────────────────────────────────────────────────────── */
(function (global) {
  "use strict";

  var t = global.I18n.t;
  var esc = global.Charts.esc;

  /* ── Formatting ────────────────────────────────────────────────────────── */

  /** Money is stored in piastres. Never a float — docs/00 D12. */
  function money(minor, opts) {
    opts = opts || {};
    var units = minor / 100;
    var loc = global.I18n.getLocale();
    var digits = opts.compact ? 0 : (units % 1 === 0 ? 0 : 2);
    var body;
    if (opts.compact && Math.abs(units) >= 1000) {
      body = global.Charts.abbrev(units);
    } else {
      body = units.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    }
    // Western digits in both locales (D11); the currency word follows the locale.
    return loc === "ar" ? body + " ج.م" : "EGP " + body;
  }

  function num(n, digits) {
    return Number(n).toLocaleString("en-US", {
      minimumFractionDigits: digits || 0, maximumFractionDigits: digits === undefined ? 0 : digits
    });
  }

  function pct(n, digits) {
    var v = num(n, digits === undefined ? 1 : digits);
    return global.I18n.getLocale() === "ar" ? v + "٪" : v + "%";
  }

  /** `now` is passed in, never read from the clock during render — D51. */
  function relative(minutesAgo, now) {
    var loc = global.I18n.getLocale();
    if (minutesAgo === null || minutesAgo === undefined) return "—";
    var m = Math.max(0, Math.round(minutesAgo));
    if (m < 1) return loc === "ar" ? "الآن" : "just now";
    if (m < 60) return loc === "ar" ? "منذ " + m + " دقيقة" : m + "m ago";
    var hrs = Math.round(m / 60);
    if (hrs < 24) return loc === "ar" ? "منذ " + hrs + " ساعة" : hrs + "h ago";
    var days = Math.round(hrs / 24);
    if (days === 1) return t("common.yesterday");
    if (days < 30) return loc === "ar" ? "منذ " + days + " يوم" : days + "d ago";
    var months = Math.round(days / 30);
    return loc === "ar" ? "منذ " + months + " شهر" : months + "mo ago";
  }

  var MONTHS = {
    en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
  };

  function shortDate(d) {
    var loc = global.I18n.getLocale();
    return d.getUTCDate() + " " + MONTHS[loc][d.getUTCMonth()];
  }

  function monthLabel(d) {
    var loc = global.I18n.getLocale();
    return MONTHS[loc][d.getUTCMonth()];
  }

  /** Pick the locale variant of a {en, ar} value; pass through plain strings. */
  function tx(value) {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value;
    return value[global.I18n.getLocale()] !== undefined ? value[global.I18n.getLocale()] : value.en;
  }

  /* ── Icons ─────────────────────────────────────────────────────────────── */
  var PATHS = {
    dashboard: "M3 10.5 12 3l9 7.5M5 9.5V20h5v-5h4v5h5V9.5",
    analytics: "M4 20V10M10 20V4M16 20v-7M22 20H2",
    insights: "M12 3a6 6 0 0 0-3.6 10.8V17h7.2v-3.2A6 6 0 0 0 12 3ZM9.6 20h4.8",
    support: "M21 12a8 8 0 1 1-3.2-6.4M21 5v4h-4",
    chat: "M21 11.5a8 8 0 0 1-11.6 7.1L3 20.5l1.9-6.4A8 8 0 1 1 21 11.5Z",
    crm: "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8",
    assistant: "m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z",
    knowledge: "M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 0 4 22V4.5ZM8 7h8M8 11h8",
    automation: "M12 2v3m0 14v3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M2 12h3m14 0h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z",
    marketplace: "M3 9h18l-1.4 10.2a2 2 0 0 1-2 1.8H6.4a2 2 0 0 1-2-1.8L3 9Zm3 0V6a6 6 0 0 1 12 0v3",
    ads: "M3 10v4h3l5 4V6l-5 4H3Zm13-2a5 5 0 0 1 0 8m2.5-11a9 9 0 0 1 0 14",
    employees: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9a8 8 0 0 1 16 0",
    integrations: "M9 3v6M15 3v6M6 9h12v4a6 6 0 0 1-12 0V9Zm6 10v3",
    alerts: "M18 8.5a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 14.5 18 8.5ZM10.3 20a2 2 0 0 0 3.4 0",
    prompts: "M4 5h16M4 10h10M4 15h13M4 20h7",
    settings: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8.4-2.1.1-1.4-.1-1.4 2-1.5-2-3.4-2.3 1a7.6 7.6 0 0 0-2.4-1.4L15.3 2h-4l-.4 2.3a7.6 7.6 0 0 0-2.4 1.4l-2.3-1-2 3.4 2 1.5-.1 1.4.1 1.4-2 1.5 2 3.4 2.3-1c.7.6 1.5 1.1 2.4 1.4l.4 2.3h4l.4-2.3c.9-.3 1.7-.8 2.4-1.4l2.3 1 2-3.4-2-1.5Z",
    health: "M22 12h-4l-3 8L9 4l-3 8H2",
    search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.3-4.3",
    bell: "M18 8.5a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 14.5 18 8.5ZM10.3 20a2 2 0 0 0 3.4 0",
    sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-14v2m0 14v2M4.2 4.2l1.4 1.4m12.8 12.8 1.4 1.4M3 12h2m14 0h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
    moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z",
    globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z",
    menu: "M4 6h16M4 12h16M4 18h16",
    close: "M6 6l12 12M18 6 6 18",
    chevronDown: "m6 9 6 6 6-6",
    chevronEnd: "m9 6 6 6-6 6",
    chevronStart: "m15 6-6 6 6 6",
    check: "m5 13 4 4L19 7",
    plus: "M12 5v14M5 12h14",
    minus: "M5 12h14",
    filter: "M3 5h18l-7 8v6l-4 2v-8L3 5Z",
    download: "M12 3v12m0 0 4-4m-4 4-4-4M4 19h16",
    upload: "M12 21V9m0 0 4 4M12 9l-4 4M4 5h16",
    refresh: "M20 11a8 8 0 1 0-1.5 5.5M20 5v6h-6",
    play: "M7 4.5v15l13-7.5-13-7.5Z",
    pause: "M8 4.5v15M16 4.5v15",
    alert: "M12 3 2 20h20L12 3Zm0 6v5m0 3v.5",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v.5m0 3.5v5",
    ok: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-4-9 3 3 5-5",
    doc: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Zm0 0v5h5",
    inbox: "M3 13h4l2 3h6l2-3h4M3 13 5.5 5h13L21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6Z",
    send: "M4 12 20 4l-8 16-2-6-6-2Z",
    external: "M14 4h6v6M20 4l-8 8M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5",
    trend: "m3 16 5-5 4 3 8-8M15 6h6v6",
    trendDown: "m3 8 5 5 4-3 8 8M15 18h6v-6",
    user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
    logout: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h11",
    help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2.2-11a2.3 2.3 0 1 1 3 2.2c-.5.2-.8.7-.8 1.3v.5m0 3v.5",
    sparkle: "m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z",
    building: "M4 21V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15M14 10h4a2 2 0 0 1 2 2v9M3 21h18M8 8v.5M8 12v.5M8 16v.5",
    shield: "M12 3 4 6v6c0 4.5 3.2 8.3 8 9 4.8-.7 8-4.5 8-9V6l-8-3Zm-3 9 2 2 4-4",
    lock: "M6 11h12v9a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-9Zm2 0V7a4 4 0 1 1 8 0v4",
    card: "M2 8h20M2 6.5A2.5 2.5 0 0 1 4.5 4h15A2.5 2.5 0 0 1 22 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17.5v-11ZM6 15h4",
    palette: "M12 21a9 9 0 1 1 0-18c5 0 9 3.6 9 8 0 2.2-1.8 3.5-4 3.5h-1.8c-1.2 0-2.2 1-2.2 2.2 0 .6.2 1 .5 1.5.3.4.5.6.5 1 0 1-.9 1.8-2 1.8ZM7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm4-3a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm4.5 2a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
    grid: "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
    list: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v5l3 2",
    target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0-3a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
    money: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm2.5-11.5c0-1-1.1-1.8-2.5-1.8s-2.5.8-2.5 1.8 1.1 1.5 2.5 1.8 2.5.8 2.5 1.9-1.1 1.8-2.5 1.8-2.5-.8-2.5-1.8M12 6v1.7m0 8.6V18"
  };

  function icon(name, size, cls) {
    var d = PATHS[name] || PATHS.info;
    return '<svg class="ico ' + (cls || "") + '" width="' + (size || 18) + '" height="' + (size || 18) +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>';
  }

  /* ── Small components ──────────────────────────────────────────────────── */

  function delta(value, opts) {
    opts = opts || {};
    var lowerBetter = !!opts.lowerBetter;
    var up = value > 0.05, down = value < -0.05;
    var good = lowerBetter ? down : up;
    var bad = lowerBetter ? up : down;
    var tone = good ? "up" : bad ? "down" : "flat";
    var arrow = up ? "▲" : down ? "▼" : "■";
    return '<span class="delta" data-tone="' + tone + '">' + arrow + " " + pct(Math.abs(value)) + "</span>";
  }

  /** The product's signature control: a confidence level that always says what
   *  it is based on. docs/05 §4. */
  function confidence(level, basedOn) {
    var tone = level === "high" ? "success" : level === "medium" ? "info" : level === "low" ? "warning" : "neutral";
    var title = t("conf.explain." + level, { n: num(basedOn || 0) });
    return '<span class="badge" data-tone="' + tone + '" title="' + esc(title) + '">' +
      '<span class="dot"></span>' + esc(t("conf." + level)) + "</span>";
  }

  function statusBadge(status) {
    var map = {
      active: ["success", t("auto.active")],
      paused: ["neutral", t("auto.paused")],
      blocked: ["warning", t("auto.blocked")],
      failing: ["danger", t("auto.failing")],
      connected: ["success", t("int.connected")],
      error: ["danger", t("int.error")],
      disconnected: ["neutral", t("int.notConnected")],
      ready: ["success", t("knowledge.status.ready")],
      processing: ["info", t("knowledge.status.processing")],
      failed: ["danger", t("knowledge.status.failed")],
      open: ["danger", t("alerts.open")],
      acknowledged: ["warning", t("alerts.acknowledged")],
      resolved: ["success", t("alerts.resolved")]
    };
    var m = map[status] || ["neutral", status];
    return '<span class="badge" data-tone="' + m[0] + '"><span class="dot"></span>' + esc(m[1]) + "</span>";
  }

  function citationChip(doc, page, index) {
    return '<button type="button" class="citation" data-act="citation" data-doc="' + esc(doc) + '" data-page="' + page + '">' +
      "📄 " + esc(doc) + " · " + (global.I18n.getLocale() === "ar" ? "ص " : "p.") + page +
      (index !== undefined ? "" : "") + "</button>";
  }

  /* ── State blocks ──────────────────────────────────────────────────────── */

  function loadingBlock(kind) {
    if (kind === "stats") {
      return '<div class="grid grid--4">' + Array(4).join().split(",").concat([""]).slice(0, 4)
        .map(function () { return '<div class="skeleton sk-stat"></div>'; }).join("") + "</div>";
    }
    if (kind === "table") {
      var rows = "";
      for (var i = 0; i < 8; i++) rows += '<div class="skeleton sk-line" style="inline-size:' + (72 + (i % 4) * 7) + '%"></div>';
      return '<div class="card card--pad"><div class="skeleton sk-title"></div>' + rows + "</div>";
    }
    return '<div class="card card--pad"><div class="skeleton sk-title"></div><div class="skeleton sk-chart"></div></div>';
  }

  function emptyBlock(opts) {
    opts = opts || {};
    return '<div class="state" data-kind="empty">' +
      '<span class="state__icon">' + icon(opts.icon || "inbox", 22) + "</span>" +
      "<h3>" + esc(opts.title || t("errors.emptyTitle")) + "</h3>" +
      "<p>" + esc(opts.body || t("errors.emptyDescription")) + "</p>" +
      (opts.actionLabel ? '<button class="btn btn--secondary btn--sm mt-2" data-act="' + esc(opts.action) + '">' + esc(opts.actionLabel) + "</button>" : "") +
      "</div>";
  }

  function errorBlock(opts) {
    opts = opts || {};
    return '<div class="state" data-kind="error">' +
      '<span class="state__icon">' + icon("alert", 22) + "</span>" +
      "<h3>" + esc(opts.title || t("errors.genericTitle")) + "</h3>" +
      "<p>" + esc(opts.body || t("errors.genericDescription")) + "</p>" +
      '<button class="btn btn--secondary btn--sm mt-2" data-act="' + esc(opts.action || "retry") + '">' +
      icon("refresh", 15) + esc(t("common.retry")) + "</button>" +
      '<span class="ref">' + esc(t("common.reference")) + ": " + esc(opts.ref || "req_8f21c40d") + "</span>" +
      "</div>";
  }

  /* ── Overlays ──────────────────────────────────────────────────────────── */
  var overlayHost = null;
  var lastFocus = null;

  function host() {
    if (!overlayHost) {
      overlayHost = document.createElement("div");
      overlayHost.id = "overlay-host";
      document.body.appendChild(overlayHost);
    }
    return overlayHost;
  }

  function trapFocus(container) {
    var sel = 'a[href],button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])';
    container.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      var items = Array.prototype.filter.call(container.querySelectorAll(sel), function (el) {
        return el.offsetParent !== null;
      });
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  function closeOverlay() {
    host().innerHTML = "";
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) { lastFocus.focus(); lastFocus = null; }
  }

  function openModal(opts) {
    lastFocus = document.activeElement;
    var h = host();
    h.innerHTML =
      '<div class="overlay" data-act="overlay-bg" role="presentation">' +
      '<div class="modal' + (opts.wide ? " modal--wide" : "") + '" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
      '<div class="modal__head"><div style="flex:1 1 auto;min-width:0">' +
      '<h2 id="modal-title">' + esc(opts.title) + "</h2>" +
      (opts.subtitle ? "<p>" + esc(opts.subtitle) + "</p>" : "") +
      '</div><button class="icon-btn" data-act="close-overlay" aria-label="' + esc(t("common.close")) + '">' + icon("close", 18) + "</button></div>" +
      '<div class="modal__body">' + opts.body + "</div>" +
      (opts.footer ? '<div class="modal__foot">' + opts.footer + "</div>" : "") +
      "</div></div>";
    document.body.style.overflow = "hidden";
    var dialog = h.querySelector(".modal");
    trapFocus(dialog);
    var focusTarget = dialog.querySelector("[data-autofocus]") || dialog.querySelector("button,input,select,textarea");
    if (focusTarget) focusTarget.focus();
    if (opts.onMount) opts.onMount(dialog);
  }

  function openDrawer(opts) {
    lastFocus = document.activeElement;
    var h = host();
    h.innerHTML =
      '<div class="drawer-overlay" data-act="overlay-bg" role="presentation"></div>' +
      '<aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">' +
      '<div class="drawer__head"><div style="flex:1 1 auto;min-width:0">' +
      '<h2 id="drawer-title" style="font-size:16px;font-weight:640">' + esc(opts.title) + "</h2>" +
      (opts.subtitle ? '<p class="small muted mt-2">' + esc(opts.subtitle) + "</p>" : "") +
      '</div><button class="icon-btn" data-act="close-overlay" aria-label="' + esc(t("common.close")) + '">' + icon("close", 18) + "</button></div>" +
      '<div class="drawer__body">' + opts.body + "</div>" +
      (opts.footer ? '<div class="drawer__foot">' + opts.footer + "</div>" : "") +
      "</aside>";
    document.body.style.overflow = "hidden";
    var drawer = h.querySelector(".drawer");
    trapFocus(drawer);
    var ft = drawer.querySelector("[data-autofocus]") || drawer.querySelector("button");
    if (ft) ft.focus();
    if (opts.onMount) opts.onMount(drawer);
  }

  /* ── Popover ───────────────────────────────────────────────────────────── */
  var popoverHost = null;

  function closePopover() {
    if (popoverHost) { popoverHost.remove(); popoverHost = null; }
    document.querySelectorAll('[aria-expanded="true"]').forEach(function (el) {
      if (el.hasAttribute("data-popover-trigger")) el.setAttribute("aria-expanded", "false");
    });
  }

  function openPopover(trigger, html, opts) {
    opts = opts || {};
    closePopover();
    popoverHost = document.createElement("div");
    popoverHost.className = "popover";
    popoverHost.setAttribute("role", "menu");
    popoverHost.innerHTML = html;
    document.body.appendChild(popoverHost);

    var r = trigger.getBoundingClientRect();
    var pw = popoverHost.offsetWidth, ph = popoverHost.offsetHeight;
    var rtl = document.documentElement.getAttribute("dir") === "rtl";
    var top = r.bottom + 6;
    if (top + ph > window.innerHeight - 8) top = Math.max(8, r.top - ph - 6);
    var left = opts.align === "start"
      ? (rtl ? r.right - pw : r.left)
      : (rtl ? r.left : r.right - pw);
    left = Math.min(window.innerWidth - pw - 8, Math.max(8, left));
    popoverHost.style.top = top + "px";
    popoverHost.style.left = left + "px";

    trigger.setAttribute("aria-expanded", "true");
    trigger.setAttribute("data-popover-trigger", "");
    var first = popoverHost.querySelector("button,a,input");
    if (first && opts.focus !== false) first.focus();
  }

  /* ── Toasts ────────────────────────────────────────────────────────────── */
  var toastHost = null;
  var toastSeq = 0;

  function toast(opts) {
    if (!toastHost) {
      toastHost = document.createElement("div");
      toastHost.className = "toasts";
      toastHost.setAttribute("role", "status");
      toastHost.setAttribute("aria-live", "polite");
      document.body.appendChild(toastHost);
    }
    toastSeq += 1;
    var id = "toast-" + toastSeq;
    var tone = opts.tone || "success";
    var ic = tone === "danger" ? "alert" : tone === "info" ? "info" : "ok";
    var node = document.createElement("div");
    node.className = "toast";
    node.id = id;
    node.setAttribute("data-tone", tone);
    node.innerHTML = '<span class="toast__icon">' + icon(ic, 18) + "</span>" +
      '<div style="flex:1 1 auto;min-width:0"><b>' + esc(opts.title) + "</b>" +
      (opts.body ? "<p>" + esc(opts.body) + "</p>" : "") + "</div>" +
      '<button class="icon-btn" style="inline-size:26px;block-size:26px" data-act="dismiss-toast" data-id="' + id +
      '" aria-label="' + esc(t("common.close")) + '">' + icon("close", 14) + "</button>";
    toastHost.appendChild(node);
    setTimeout(function () {
      var el = document.getElementById(id);
      if (el) el.remove();
    }, opts.duration || 4200);
  }

  global.UI = {
    money: money, num: num, pct: pct, relative: relative, shortDate: shortDate, monthLabel: monthLabel,
    tx: tx, icon: icon, delta: delta, confidence: confidence, statusBadge: statusBadge, citationChip: citationChip,
    loadingBlock: loadingBlock, emptyBlock: emptyBlock, errorBlock: errorBlock,
    openModal: openModal, openDrawer: openDrawer, closeOverlay: closeOverlay,
    openPopover: openPopover, closePopover: closePopover, toast: toast, esc: esc
  };
})(window);
