/* ── Application shell ────────────────────────────────────────────────────────
   Router, state, and every interaction. One delegated click handler on the
   document reads `data-act`, so views can be re-rendered wholesale without
   unbinding anything.

   Direction and theme are applied to <html> before first paint (see the inline
   bootstrap in dashboard.html) — the same reasoning as D48 in the real app: a
   `useEffect` that flips `dir` is a visible layout jump on every load.
   ─────────────────────────────────────────────────────────────────────────── */
(function (global) {
  "use strict";

  var t = global.I18n.t;
  var U = global.UI, C = global.Charts, D = global.Demo, V = global.Views;
  var esc = U.esc, tx = U.tx;

  /* ── State ─────────────────────────────────────────────────────────────── */
  var state = {
    route: "dashboard",
    locale: "en",
    theme: "light",
    collapsed: false,
    mobileNav: false,
    demoState: "ready",
    org: D.orgs[0],
    dismissed: [],
    readNotifications: [],

    dashboard: { range: 30, compare: "prev", hidden: [] },
    analytics: { range: 90, compare: "prev", grain: "week", hidden: [] },
    insights: { filter: "all" },
    support: { filter: "all", query: "", selected: "c1" },
    crm: { view: "pipeline", query: "", stageFilter: "all", sortKey: "value", sortDir: "desc", page: 0, pageSize: 12, extra: [] },
    assistant: { messages: [], busy: false },
    knowledge: { view: "grid", query: "", extra: [] },
    automation: { filter: "all", query: "", overrides: {} },
    marketplace: { cat: "all", query: "", installed: [], installing: null },
    ads: { objective: "leads", budget: 500, days: 14, creative: "Try our Vitamin C serum — visibly brighter skin in 4 weeks.", ran: 0 },
    employees: { autonomy: {} },
    integrations: { overrides: {}, connecting: null },
    alerts: { filter: "all", overrides: {} },
    prompts: {
      tone: "egyptian", version: 7,
      rules: "Answer only from the company documents.\nAlways give the price with the currency.\nIf a customer asks for a discount, offer the current published offer and nothing more.\nHand over to a person when a customer is upset.",
      never: "Never invent a price, a delivery date or a stock figure.\nNever promise a refund without a manager.\nNever share another customer's details."
    },
    settings: { tab: "company", brand: "#3b6fd4", twoFactor: true }
  };
  global.__state = state;

  /* ── Navigation ────────────────────────────────────────────────────────── */
  var NAV = [
    { section: "nav.sectionMain", items: [
      { key: "dashboard", icon: "dashboard", label: "nav.dashboard" },
      { key: "analytics", icon: "analytics", label: "nav.analytics" },
      { key: "insights", icon: "insights", label: "nav.insights", badge: function () { return D.insights.filter(function (i) { return state.dismissed.indexOf(i.id) === -1; }).length; }, tone: "neutral" }
    ] },
    { section: "nav.sectionWork", items: [
      { key: "support", icon: "support", label: "nav.support", badge: function () { return D.conversations.filter(function (c) { return c.unread; }).length; } },
      { key: "crm", icon: "crm", label: "nav.crm" },
      { key: "assistant", icon: "assistant", label: "nav.assistant" },
      { key: "knowledge", icon: "knowledge", label: "nav.knowledge" }
    ] },
    { section: "nav.sectionGrowth", items: [
      { key: "automation", icon: "automation", label: "nav.automation" },
      { key: "marketplace", icon: "marketplace", label: "nav.marketplace" },
      { key: "ads", icon: "ads", label: "nav.adsPredictor" },
      { key: "employees", icon: "employees", label: "nav.employees" }
    ] },
    { section: "nav.sectionSystem", items: [
      { key: "integrations", icon: "integrations", label: "nav.integrations" },
      { key: "alerts", icon: "alerts", label: "nav.alerts", badge: function () {
        return D.alerts.filter(function (a) { return (state.alerts.overrides[a.id] || a.status) === "open"; }).length;
      } },
      { key: "prompts", icon: "prompts", label: "nav.prompts" },
      { key: "settings", icon: "settings", label: "nav.settings" }
    ] }
  ];

  var ROUTES = {};
  NAV.forEach(function (g) { g.items.forEach(function (i) { ROUTES[i.key] = true; }); });
  ROUTES.health = true;

  /* ── Persistence ───────────────────────────────────────────────────────── */
  function save() {
    try {
      localStorage.setItem("mudir-demo", JSON.stringify({
        locale: state.locale, theme: state.theme, collapsed: state.collapsed, org: state.org.id
      }));
    } catch (e) { /* private mode — the demo still works, it just forgets */ }
  }

  function load() {
    try {
      var raw = localStorage.getItem("mudir-demo");
      if (!raw) return;
      var v = JSON.parse(raw);
      if (v.locale) state.locale = v.locale;
      if (v.theme) state.theme = v.theme;
      if (typeof v.collapsed === "boolean") state.collapsed = v.collapsed;
      if (v.org) {
        var found = D.orgs.filter(function (o) { return o.id === v.org; })[0];
        if (found) state.org = found;
      }
    } catch (e) { /* ignore malformed state rather than blocking the page */ }
  }

  function applyDocument() {
    var html = document.documentElement;
    html.setAttribute("lang", state.locale);
    html.setAttribute("dir", state.locale === "ar" ? "rtl" : "ltr");
    html.setAttribute("data-theme", state.theme);
    global.I18n.setLocale(state.locale);
    document.title = t("app.name") + " · " + t("app.tagline");
  }

  /* ── Shell ─────────────────────────────────────────────────────────────── */
  function renderSidebar() {
    var html = '<div class="sidebar__brand">' +
      '<span class="brand-mark" aria-hidden="true">' + (state.locale === "ar" ? "م" : "M") + "</span>" +
      '<span class="brand-text"><b>' + esc(t("app.name")) + "</b><span>" + esc(t("app.tagline")) + "</span></span>" +
      "</div>" +
      '<nav class="sidebar__nav" aria-label="' + esc(t("nav.primary")) + '">';

    NAV.forEach(function (group) {
      html += '<div class="nav-section">' + esc(t(group.section)) + "</div>";
      group.items.forEach(function (item) {
        var n = item.badge ? item.badge() : 0;
        html += '<button class="nav-item" data-act="goto" data-route="#/' + item.key + '"' +
          (state.route === item.key ? ' aria-current="page"' : "") +
          ' title="' + esc(t(item.label)) + '">' +
          U.icon(item.icon, 18) +
          '<span class="label">' + esc(t(item.label)) + "</span>" +
          (n > 0 ? '<span class="nav-badge"' + (item.tone ? ' data-tone="' + item.tone + '"' : "") + ">" + n + "</span>" : "") +
          "</button>";
      });
    });

    html += "</nav>" +
      '<div class="sidebar__foot">' +
      '<button class="health-widget" data-act="goto" data-route="#/health" title="' + esc(t("nav.health")) + '">' +
      C.ring({ value: 88, display: "88", size: 40, thickness: 5, ariaLabel: t("nav.health") }) +
      '<span class="meta"><b>' + esc(t("nav.health")) + "</b><span>" + esc(t("health.overallOk")) + "</span></span>" +
      "</button>" +
      '<button class="nav-item mt-2" data-act="toggle-collapse" title="' + esc(state.collapsed ? t("nav.expand") : t("nav.collapse")) + '">' +
      U.icon(state.collapsed ? "chevronEnd" : "chevronStart", 18, "ico--dir") +
      '<span class="label">' + esc(state.collapsed ? t("nav.expand") : t("nav.collapse")) + "</span></button>" +
      "</div>";
    return html;
  }

  function renderTopbar() {
    var unread = D.notifications.filter(function (n) { return n.unread && state.readNotifications.indexOf(n.id) === -1; }).length;
    return '<button class="icon-btn mobile-only" data-act="toggle-mobile-nav" aria-label="' + esc(t("nav.openMenu")) +
      '" id="mobile-nav-btn">' + U.icon("menu", 20) + "</button>" +
      '<button class="org-switch" data-act="org-menu" aria-haspopup="menu" aria-expanded="false">' +
      '<span class="org-avatar">' + esc(state.org.initials) + "</span>" +
      '<span class="name">' + esc(tx(state.org.name)) + "</span>" + U.icon("chevronDown", 15) + "</button>" +
      '<button class="topbar__search" data-act="open-palette" aria-label="' + esc(t("topbar.searchHint")) + '">' +
      U.icon("search", 16) + "<span>" + esc(t("topbar.searchHint")) + '</span><span class="hint">Ctrl K</span></button>' +
      '<div class="spacer"></div>' +
      '<span class="badge" data-tone="success" title="' + esc(t("connection.liveDescription")) + '">' +
      '<span class="dot dot--live"></span>' + esc(t("connection.live")) + "</span>" +
      '<button class="icon-btn" data-act="notifications" aria-haspopup="menu" aria-expanded="false" aria-label="' + esc(t("topbar.notifications")) + '">' +
      U.icon("bell", 19) + (unread ? '<span class="dot"></span>' : "") + "</button>" +
      '<button class="icon-btn" data-act="toggle-theme" aria-label="' + esc(t("theme.label")) + '" title="' + esc(t("theme.label")) + '">' +
      U.icon(state.theme === "dark" ? "sun" : "moon", 19) + "</button>" +
      '<button class="icon-btn" data-act="toggle-locale" aria-label="' + esc(t("locale.label")) + '" title="' + esc(t("locale.label")) + '">' +
      U.icon("globe", 19) + "</button>" +
      '<button class="avatar" data-act="account-menu" aria-haspopup="menu" aria-expanded="false" aria-label="' + esc(t("topbar.account")) + '">' +
      esc(D.user.initials) + "</button>";
  }

  function renderBanner() {
    var states = [["ready", t("demo.state.ready")], ["loading", t("demo.state.loading")], ["empty", t("demo.state.empty")], ["error", t("demo.state.error")]];
    return U.icon("info", 15) + "<b>" + esc(t("demo.banner")) + "</b><span>" + esc(t("demo.explain")) + "</span>" +
      '<span class="spacer"></span>' +
      '<span class="demo-banner__states"><span>' + esc(t("demo.state")) + ":</span>" +
      '<span class="segmented">' + states.map(function (s) {
        return '<button data-act="demo-state" data-value="' + s[0] + '" aria-pressed="' + (state.demoState === s[0]) + '">' + esc(s[1]) + "</button>";
      }).join("") + "</span></span>";
  }

  function renderShell() {
    var app = document.getElementById("app");
    app.setAttribute("data-collapsed", String(state.collapsed));
    app.setAttribute("data-mobile-nav", String(state.mobileNav));
    document.getElementById("demo-banner").innerHTML = renderBanner();
    document.getElementById("sidebar").innerHTML = renderSidebar();
    document.getElementById("topbar").innerHTML = renderTopbar();
    var scrim = document.getElementById("nav-scrim");
    scrim.className = state.mobileNav ? "nav-scrim" : "";
    scrim.hidden = !state.mobileNav;
  }

  /* ── Render ────────────────────────────────────────────────────────────── */
  var rendering = false;

  function render() {
    if (rendering) return;
    rendering = true;
    applyDocument();
    renderShell();

    var view = V[state.route] || V.dashboard;
    var host = document.getElementById("view");
    try {
      host.innerHTML = view.render(state);
    } catch (err) {
      host.innerHTML = '<div class="card">' + U.errorBlock({ ref: "render_" + state.route }) + "</div>";
      if (global.console) console.error("[mudir-demo] view failed:", state.route, err);
    }
    if (view.mount) {
      try { view.mount(host, state); } catch (err2) { if (global.console) console.error("[mudir-demo] mount failed:", state.route, err2); }
    }
    host.scrollTop = 0;
    rendering = false;
  }

  /* ── Router ────────────────────────────────────────────────────────────── */
  function readHash() {
    var h = (location.hash || "#/dashboard").replace(/^#\/?/, "");
    return ROUTES[h] ? h : "dashboard";
  }

  function onHashChange() {
    var next = readHash();
    if (next !== state.route) {
      state.route = next;
      state.mobileNav = false;
    }
    render();
  }

  function goto(route) {
    if (location.hash === route) { onHashChange(); return; }
    location.hash = route;
  }

  /* ── Overlays: evidence, drawers, modals ───────────────────────────────── */
  function showEvidence(id) {
    var ins = D.insights.filter(function (i) { return i.id === id; })[0];
    if (!ins) return;
    var rnd = D.mulberry32(id.length * 37);
    var rows = "";
    for (var i = 0; i < 8; i++) {
      var c = D.contacts[Math.floor(rnd() * D.contacts.length)];
      rows += "<tr><td>" + esc(tx(c.name)) + "</td><td>" + esc(tx(c.company)) + '</td><td class="num tnum">' +
        U.money(c.value, { compact: true }) + '</td><td class="subtle">' + esc(U.relative(c.daysAgo * 1440)) + "</td></tr>";
    }
    U.openModal({
      wide: true,
      title: tx(ins.title),
      subtitle: t("insight.basedOn", { n: U.num(ins.evidence.records), from: ins.evidence.from, to: ins.evidence.to }),
      body: "<p>" + esc(tx(ins.body)) + "</p>" +
        '<div class="callout mt-3">' + U.icon("info", 16) + "<span>" +
        esc(state.locale === "ar"
          ? "كل رقم في هذه الرؤية مأخوذ من السجلات التالية. لا شيء مُقدَّر."
          : "Every figure in this insight comes from the records below. Nothing is estimated.") + "</span></div>" +
        '<div class="table-wrap mt-4"><table class="data"><thead><tr><th>' + esc(t("crm.name")) + "</th><th>" +
        esc(t("crm.company")) + '</th><th class="num">' + esc(t("crm.value")) + "</th><th>" + esc(t("crm.lastTouch")) +
        "</th></tr></thead><tbody>" + rows + "</tbody></table></div>",
      footer: '<span class="small subtle">' + esc(t("insight.basedOn", { n: U.num(ins.evidence.records), from: ins.evidence.from, to: ins.evidence.to })) +
        '</span><span class="spacer"></span><button class="btn btn--secondary" data-act="export">' + esc(t("common.export")) +
        '</button><button class="btn btn--primary" data-act="close-overlay">' + esc(t("common.close")) + "</button>"
    });
  }

  function showDeal(id) {
    var c = D.contacts.concat(state.crm.extra).filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    var stage = D.stages.filter(function (x) { return x.key === c.stage; })[0];
    U.openDrawer({
      title: tx(c.company),
      subtitle: tx(c.name) + " · " + tx(c.city),
      body: '<div class="row" style="gap:8px;margin-block-end:16px">' +
        '<span class="badge" data-tone="info">' + esc(t(stage.labelKey)) + "</span>" +
        c.tags.map(function (g) { return '<span class="badge" data-tone="neutral">' + esc(g) + "</span>"; }).join("") + "</div>" +
        '<dl class="kv">' +
        "<dt>" + esc(t("crm.value")) + "</dt><dd>" + U.money(c.value) + "</dd>" +
        "<dt>" + esc(t("crm.owner")) + "</dt><dd>" + esc(tx(c.owner)) + "</dd>" +
        "<dt>" + esc(t("crm.phone")) + "</dt><dd><bdi>" + esc(c.phone) + "</bdi></dd>" +
        "<dt>" + esc(t("crm.source")) + "</dt><dd>" + esc(tx(c.source.name)) + "</dd>" +
        "<dt>" + esc(t("crm.lastTouch")) + "</dt><dd>" + esc(U.relative(c.daysAgo * 1440)) + "</dd>" +
        "</dl>" +
        '<h3 class="mt-4" style="font-size:13px;font-weight:640">' + esc(t("crm.stage")) + "</h3>" +
        '<div class="mt-2 progress-steps">' + D.stages.map(function (st2, i) {
          var reached = D.stages.indexOf(stage) >= i;
          return '<div class="step"><div class="step__rail">' +
            '<span class="step__bullet" style="background:' + (reached ? "var(--primary)" : "var(--surface-sunken)") +
            ";color:" + (reached ? "var(--primary-fg)" : "var(--fg-subtle)") + '">' + (reached ? "✓" : i + 1) + "</span>" +
            (i < D.stages.length - 1 ? '<span class="step__line"></span>' : "") + "</div>" +
            '<div class="step__body"><b>' + esc(t(st2.labelKey)) + '</b><p>' +
            esc(state.locale === "ar" ? "احتمال الإغلاق " + Math.round(st2.prob * 100) + "٪" : Math.round(st2.prob * 100) + "% likely to close") +
            "</p></div></div>";
        }).join("") + "</div>",
      footer: '<button class="btn btn--primary" data-act="deal-advance" data-id="' + c.id + '">' +
        esc(state.locale === "ar" ? "انقل للمرحلة التالية" : "Move to next stage") + "</button>" +
        '<button class="btn btn--secondary" data-act="goto" data-route="#/support">' + esc(t("nav.support")) + "</button>"
    });
  }

  function showDoc(id) {
    var d = D.documents.concat(state.knowledge.extra).filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var body;
    if (d.status === "failed") {
      body = '<div class="callout" data-tone="danger">' + U.icon("alert", 16) + "<span>" +
        esc(state.locale === "ar"
          ? "هذا الملف صور ممسوحة بدون نص، فلا يمكن قراءته كما هو. ارفع نسخة نصية، أو فعّل قراءة الصور."
          : "This file is scanned images with no text, so it cannot be read as-is. Upload a text version, or turn on image reading.") +
        "</span></div>";
    } else if (d.status === "processing") {
      body = '<div class="row" style="gap:10px"><span class="spinner"></span><span>' + esc(t("knowledge.status.processing")) + "</span></div>" +
        '<div class="goal-bar mt-3"><i style="inline-size:62%"></i></div>';
    } else {
      body = '<div class="callout">' + U.icon("info", 16) + "<span>" +
        esc(state.locale === "ar"
          ? "هذا المستند مستخدم في " + U.num(d.uses) + " إجابة. كل إجابة تذكره كمصدر."
          : "This document was used in " + U.num(d.uses) + " answers. Every one of them cites it.") + "</span></div>" +
        '<h3 class="mt-4" style="font-size:13px;font-weight:640">' +
        esc(state.locale === "ar" ? "مقتطف" : "Extract") + "</h3>" +
        '<div class="card card--pad mt-2" style="background:var(--surface-sunken)"><p class="small">' +
        esc(state.locale === "ar"
          ? "التوصيل داخل القاهرة والجيزة خلال يوم إلى يومين عمل بـ٤٠ جنيه. التوصيل للإسكندرية والمحافظات خلال يومين إلى ثلاثة أيام عمل بـ٦٠ جنيه. التوصيل مجاني للطلبات فوق ١٠٠٠ جنيه."
          : "Delivery inside Cairo and Giza takes 1–2 working days for EGP 40. Alexandria and the governorates take 2–3 working days for EGP 60. Delivery is free on orders above EGP 1,000.") +
        "</p></div>";
    }
    U.openDrawer({
      title: tx(d.title),
      subtitle: t("knowledge.pages", { n: d.pages }) + " · " + t("knowledge.updated", { when: U.relative(d.daysAgo * 1440) }),
      body: '<div class="row" style="margin-block-end:16px">' + U.statusBadge(d.status) + "</div>" + body,
      footer: '<button class="btn btn--secondary" data-act="close-overlay">' + esc(t("common.close")) + "</button>" +
        (d.status === "failed" ? '<button class="btn btn--primary" data-act="kb-upload">' + esc(t("knowledge.upload")) + "</button>" : "")
    });
  }

  function showAutomation(id) {
    var a = D.automations.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    var status = state.automation.overrides[a.id] || a.status;
    U.openDrawer({
      title: tx(a.name),
      subtitle: tx(a.category) + " · " + tx(a.schedule),
      body: '<div class="row" style="gap:8px;margin-block-end:16px">' + U.statusBadge(status) + "</div>" +
        "<p>" + esc(tx(a.desc)) + "</p>" +
        '<dl class="kv mt-4">' +
        "<dt>" + esc(t("auto.schedule")) + "</dt><dd>" + esc(tx(a.schedule)) + "</dd>" +
        "<dt>" + esc(t("auto.lastRun")) + "</dt><dd>" + esc(U.relative(a.lastRunMin)) + "</dd>" +
        "<dt>" + esc(t("auto.successRate")) + "</dt><dd>" + U.pct(a.success) + "</dd>" +
        "<dt>" + esc(state.locale === "ar" ? "تشغيلات ٢٤ ساعة" : "Runs in 24h") + "</dt><dd>" + U.num(a.runs24) + "</dd>" +
        "</dl>" +
        '<h3 class="mt-4" style="font-size:13px;font-weight:640">' + esc(t("auto.runs")) + "</h3>" +
        '<div class="table-wrap mt-2"><table class="data"><tbody>' +
        D.runLog.slice(0, 10).map(function (r) {
          var tone = r.result === "ok" ? "success" : r.result === "warn" ? "warning" : "danger";
          return '<tr><td><span class="badge" data-tone="' + tone + '">' + r.result + "</span></td>" +
            "<td>" + esc(tx(r.summary)) + '</td><td class="num tnum subtle">' + r.durationMs + "ms</td>" +
            '<td class="subtle nowrap">' + esc(U.relative(r.minutesAgo)) + "</td></tr>";
        }).join("") + "</tbody></table></div>",
      footer: '<button class="btn btn--primary" data-act="auto-test" data-id="' + a.id + '">' + U.icon("play", 15) + esc(t("auto.testRun")) + "</button>" +
        '<button class="btn btn--secondary" data-act="auto-toggle" data-id="' + a.id + '">' +
        esc(status === "paused" ? t("auto.resume") : t("auto.pause")) + "</button>"
    });
  }

  function showTestRun(id) {
    var a = D.automations.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    U.openModal({
      title: t("auto.testRun") + " — " + tx(a.name),
      subtitle: t("auto.testRunHelp"),
      body: '<div class="progress-steps">' +
        [[state.locale === "ar" ? "استلام رسالة تجريبية" : "Received a test message", "ok"],
         [state.locale === "ar" ? "قراءة المستندات" : "Read your documents", "ok"],
         [state.locale === "ar" ? "تجهيز الرد" : "Prepared a reply", "ok"],
         [state.locale === "ar" ? "إرسال إلى واتساب" : "Send to WhatsApp", "captured"]
        ].map(function (s, i, arr) {
          var captured = s[1] === "captured";
          return '<div class="step"><div class="step__rail"><span class="step__bullet" style="background:var(--' +
            (captured ? "warning" : "success") + '-soft);color:var(--' + (captured ? "warning" : "success") + '-fg)">' +
            (captured ? "⏸" : "✓") + "</span>" +
            (i < arr.length - 1 ? '<span class="step__line"></span>' : "") + "</div>" +
            '<div class="step__body"><b>' + esc(s[0]) + "</b>" +
            (captured ? '<p><span class="badge" data-tone="warning">' + esc(t("auto.captured")) + "</span></p>" : "") + "</div></div>";
        }).join("") + "</div>" +
        '<h3 class="mt-4" style="font-size:13px;font-weight:640">' +
        esc(state.locale === "ar" ? "ما كان سيُرسل" : "What would have been sent") + "</h3>" +
        '<div class="bubble bubble--out mt-2" style="max-inline-size:100%">' +
        esc(state.locale === "ar"
          ? "أهلاً بحضرتك! سيروم فيتامين سي متوفر ٣٠ مل بـ٣٠٠ جنيه، والتوصيل لإسكندرية يومين لتلاتة أيام بـ٦٠ جنيه."
          : "Hello! The Vitamin C serum is available in 30ml at EGP 300, and delivery to Alexandria takes 2–3 days for EGP 60.") +
        "</div>" +
        '<div class="callout mt-3" data-tone="success">' + U.icon("shield", 16) + "<span>" +
        esc(state.locale === "ar"
          ? "لم تُرسل أي رسالة حقيقية. الخطوات الخارجة تُستبدل تلقائياً بخطوات التقاط — الأمر ليس اختيار المؤلف."
          : "No real message was sent. Outgoing steps are swapped for capture steps automatically — it is not left to the automation's author.") +
        "</span></div>",
      footer: '<span class="spacer"></span><button class="btn btn--primary" data-act="close-overlay">' + esc(t("common.done")) + "</button>"
    });
  }

  function showTemplate(id) {
    var x = D.templates.filter(function (y) { return y.id === id; })[0];
    if (!x) return;
    var installed = x.installed || state.marketplace.installed.indexOf(x.id) !== -1;
    U.openModal({
      title: tx(x.name),
      subtitle: tx(D.marketCategories.filter(function (c) { return c.key === x.cat; })[0].label),
      body: "<p>" + esc(tx(x.desc)) + "</p>" +
        '<dl class="kv mt-4">' +
        "<dt>" + esc(t("market.requires")) + "</dt><dd>" + (x.needs.length ? x.needs.map(esc).join(", ") : esc(t("common.none"))) + "</dd>" +
        "<dt>" + esc(state.locale === "ar" ? "تستخدمها" : "In use by") + "</dt><dd>" + U.num(x.installs) + " " +
        esc(state.locale === "ar" ? "شركة" : "companies") + "</dd>" +
        "</dl>" +
        '<div class="callout mt-4">' + U.icon("info", 16) + "<span>" +
        esc(state.locale === "ar"
          ? "التركيب لا يحتاج أي إعداد تقني. لو الاتصال المطلوب غير موجود، تُركَّب الأتمتة محجوبة وتعمل من نفسها فور الربط."
          : "Installing needs no technical setup. If a required connection is missing, it installs blocked and turns itself on the moment you connect.") +
        "</span></div>",
      footer: '<span class="spacer"></span><button class="btn btn--secondary" data-act="close-overlay">' + esc(t("common.cancel")) + "</button>" +
        (installed
          ? '<span class="badge" data-tone="success">' + esc(t("market.installed")) + "</span>"
          : '<button class="btn btn--primary" data-act="market-install" data-id="' + x.id + '">' + esc(t("market.install")) + "</button>")
    });
  }

  function showConnect(id) {
    var c = D.connectors.filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    U.openModal({
      title: t("int.connect") + " — " + tx(c.name),
      subtitle: t("int.connectHelp", { name: tx(c.name) }),
      body: '<div class="callout">' + U.icon("shield", 16) + "<span>" +
        esc(state.locale === "ar"
          ? "لا نطلب كلمة مرورك أبداً. الموافقة تتم على موقع الخدمة نفسه، ويمكنك سحبها في أي وقت."
          : "We never ask for your password. You approve on the provider's own site, and you can withdraw access at any time.") +
        "</span></div>" +
        '<p class="mt-4">' + esc(t("int.unlocks", { n: c.unlocks })) + "</p>" +
        '<div class="mt-2 row" style="gap:6px">' +
        D.templates.filter(function (x) { return x.needs.indexOf(tx(c.name)) !== -1 || x.needs.indexOf(c.name.en) !== -1; })
          .slice(0, 4).map(function (x) { return '<span class="badge" data-tone="neutral">' + x.icon + " " + esc(tx(x.name)) + "</span>"; }).join("") +
        "</div>",
      footer: '<span class="spacer"></span><button class="btn btn--secondary" data-act="close-overlay">' + esc(t("common.cancel")) + "</button>" +
        '<button class="btn btn--primary" data-act="int-confirm" data-id="' + c.id + '">' + U.icon("external", 15) + esc(t("int.connect")) + "</button>"
    });
  }

  function showUpload() {
    U.openModal({
      title: t("knowledge.upload"),
      subtitle: t("knowledge.uploadHint"),
      body: '<div class="state" style="border:2px dashed var(--border-strong);border-radius:var(--radius-lg);padding:40px 20px">' +
        '<span class="state__icon">' + U.icon("upload", 22) + "</span>" +
        "<h3>" + esc(t("knowledge.dropHere")) + "</h3>" +
        '<button class="btn btn--secondary btn--sm mt-2" data-act="kb-choose" data-autofocus>' + esc(t("knowledge.chooseFiles")) + "</button>" +
        "</div>" +
        '<div class="callout mt-4">' + U.icon("info", 16) + "<span>" +
        esc(state.locale === "ar"
          ? "المستند يُقرأ خلال دقائق، وبعدها يبدأ الذكاء الاصطناعي في الإجابة منه — ويذكره كمصدر في كل إجابة."
          : "A document is read within minutes. After that the AI answers from it and cites it in every answer.") +
        "</span></div>",
      footer: '<span class="spacer"></span><button class="btn btn--secondary" data-act="close-overlay">' + esc(t("common.cancel")) + "</button>"
    });
  }

  function showNewDeal() {
    U.openModal({
      title: t("crm.newDeal"),
      body: '<div class="stack" style="gap:14px">' +
        '<div class="field"><label for="nd-company">' + esc(t("crm.company")) + '</label><input class="input" id="nd-company" data-autofocus></div>' +
        '<div class="field"><label for="nd-name">' + esc(t("crm.name")) + '</label><input class="input" id="nd-name"></div>' +
        '<div class="field"><label for="nd-value">' + esc(t("crm.value")) + ' (EGP)</label><input class="input" id="nd-value" type="number" value="25000"></div>' +
        '<div class="field"><label for="nd-stage">' + esc(t("crm.stage")) + '</label><select class="select" id="nd-stage">' +
        D.stages.map(function (s) { return '<option value="' + s.key + '">' + esc(t(s.labelKey)) + "</option>"; }).join("") + "</select></div>" +
        '<div class="field" id="nd-error" hidden><span class="err"></span></div>' +
        "</div>",
      footer: '<span class="spacer"></span><button class="btn btn--secondary" data-act="close-overlay">' + esc(t("common.cancel")) + "</button>" +
        '<button class="btn btn--primary" data-act="deal-create">' + esc(t("common.save")) + "</button>"
    });
  }

  function showEmployee(id) {
    var e = D.employees.filter(function (x) { return x.id === id; })[0];
    if (!e) return;
    var acts = D.employeeActivity.filter(function (a) { return a.who === id; });
    U.openDrawer({
      title: tx(e.name),
      subtitle: t(e.roleKey),
      body: "<p>" + esc(tx(e.desc)) + "</p>" +
        '<dl class="kv mt-4"><dt>' + esc(t("emp.handled")) + "</dt><dd>" + U.num(e.handled) + "</dd>" +
        "<dt>" + esc(t("emp.accuracy")) + "</dt><dd>" + U.pct(e.accuracy, 0) + "</dd>" +
        "<dt>" + esc(t("emp.autonomy")) + "</dt><dd>" + esc(t("emp.autonomy." + (state.employees.autonomy[id] || e.autonomy))) + "</dd></dl>" +
        '<h3 class="mt-4" style="font-size:13px;font-weight:640">' + esc(t("emp.activity")) + "</h3>" +
        (acts.length
          ? '<div class="mt-2 stack" style="gap:8px">' + acts.map(function (a) {
              return '<div class="card card--pad" style="padding:12px"><p class="small">' + esc(tx(a.text)) + "</p>" +
                '<p class="small subtle mt-2">' + esc(U.relative(a.minutesAgo)) + "</p></div>";
            }).join("") + "</div>"
          : U.emptyBlock({ icon: "clock" })),
      footer: '<button class="btn btn--secondary" data-act="close-overlay">' + esc(t("common.close")) + "</button>"
    });
  }

  function showGaps() {
    var gaps = D.questions.filter(function (q) { return q.answered !== "yes"; });
    U.openModal({
      title: t("knowledge.gaps"),
      subtitle: state.locale === "ar"
        ? "أسئلة سألها عملاء ولم يجد الذكاء الاصطناعي إجابتها في مستنداتك."
        : "Questions customers asked that the AI could not answer from your documents.",
      body: '<div class="table-wrap"><table class="data"><thead><tr><th>' +
        esc(state.locale === "ar" ? "السؤال" : "Question") + '</th><th class="num">' +
        esc(state.locale === "ar" ? "مرة" : "Times") + "</th><th></th></tr></thead><tbody>" +
        gaps.map(function (q) {
          return "<tr><td>" + esc(tx(q.q)) + '</td><td class="num tnum">' + U.num(q.count) + "</td>" +
            '<td class="num"><button class="btn btn--ghost btn--sm" data-act="kb-upload">' + esc(t("insight.addKnowledge")) + "</button></td></tr>";
        }).join("") + "</tbody></table></div>",
      footer: '<span class="spacer"></span><button class="btn btn--primary" data-act="kb-upload">' + esc(t("knowledge.upload")) + "</button>"
    });
  }

  /* ── Command palette ───────────────────────────────────────────────────── */
  var paletteOpen = false;

  function paletteItems(query) {
    var q = (query || "").toLowerCase();
    var groups = [];

    var navItems = [];
    NAV.forEach(function (g) {
      g.items.forEach(function (i) {
        navItems.push({ label: t(i.label), icon: i.icon, act: "goto", route: "#/" + i.key });
      });
    });
    navItems.push({ label: t("nav.health"), icon: "health", act: "goto", route: "#/health" });
    groups.push({ title: t("palette.groupNavigate"), items: navItems });

    groups.push({ title: t("palette.groupActions"), items: [
      { label: t("palette.toggleTheme"), icon: state.theme === "dark" ? "sun" : "moon", act: "toggle-theme" },
      { label: t("palette.toggleLocale"), icon: "globe", act: "toggle-locale" },
      { label: t("knowledge.upload"), icon: "upload", act: "kb-upload" },
      { label: t("crm.newDeal"), icon: "plus", act: "new-deal" },
      { label: t("auto.browse"), icon: "marketplace", act: "goto", route: "#/marketplace" }
    ] });

    groups.push({ title: t("palette.groupCompanies"), items: D.orgs.map(function (o) {
      return { label: tx(o.name), icon: "building", act: "switch-org", value: o.id };
    }) });

    if (!q) return groups;
    return groups.map(function (g) {
      return { title: g.title, items: g.items.filter(function (i) { return i.label.toLowerCase().indexOf(q) !== -1; }) };
    }).filter(function (g) { return g.items.length; });
  }

  function renderPalette(query) {
    var groups = paletteItems(query);
    var flat = [];
    var html = "";
    groups.forEach(function (g) {
      html += '<div class="popover__title">' + esc(g.title) + "</div>";
      g.items.forEach(function (i) {
        var idx = flat.length;
        flat.push(i);
        html += '<button class="menu-item" data-act="' + i.act + '"' +
          (i.route ? ' data-route="' + i.route + '"' : "") +
          (i.value ? ' data-value="' + i.value + '"' : "") +
          ' data-pal="' + idx + '"' + (idx === 0 ? ' data-active="true"' : "") + ">" +
          U.icon(i.icon, 16) + "<span>" + esc(i.label) + "</span></button>";
      });
    });
    if (!flat.length) html = '<div class="state" style="padding:32px"><p>' + esc(t("palette.empty")) + "</p></div>";
    return html;
  }

  function openPalette() {
    paletteOpen = true;
    var h = document.getElementById("palette-host");
    h.innerHTML = '<div class="palette-overlay" data-act="overlay-bg">' +
      '<div class="palette" role="dialog" aria-modal="true" aria-label="' + esc(t("palette.open")) + '">' +
      '<div class="palette__input">' + U.icon("search", 18) +
      '<input id="palette-input" placeholder="' + esc(t("palette.placeholder")) + '" aria-label="' + esc(t("palette.placeholder")) + '" autocomplete="off">' +
      '<span class="hint" style="font-size:11px;border:1px solid var(--border-strong);border-radius:5px;padding:1px 5px">Esc</span></div>' +
      '<div class="palette__list" id="palette-list">' + renderPalette("") + "</div>" +
      "</div></div>";
    var input = document.getElementById("palette-input");
    input.focus();
    input.addEventListener("input", function () {
      document.getElementById("palette-list").innerHTML = renderPalette(input.value);
    });
  }

  function closePalette() {
    paletteOpen = false;
    document.getElementById("palette-host").innerHTML = "";
  }

  function movePaletteSelection(dir) {
    var list = document.getElementById("palette-list");
    if (!list) return;
    var items = list.querySelectorAll("[data-pal]");
    if (!items.length) return;
    var current = list.querySelector('[data-active="true"]');
    var idx = current ? parseInt(current.getAttribute("data-pal"), 10) : -1;
    var next = Math.min(items.length - 1, Math.max(0, idx + dir));
    items.forEach(function (el) { el.removeAttribute("data-active"); });
    items[next].setAttribute("data-active", "true");
    items[next].scrollIntoView({ block: "nearest" });
  }

  /* ── Assistant streaming ───────────────────────────────────────────────── */
  function assistantAsk(question) {
    var st = state.assistant;
    st.messages.push({ role: "user", text: question });
    st.busy = true;
    render();

    var refuse = /instalment|تقسيط|قسط/i.test(question);
    var answer = refuse ? D.assistantAnswers.refusal : D.assistantAnswers.default;

    setTimeout(function () {
      if (refuse) {
        st.messages.push({ role: "ai", refuse: true });
        st.busy = false;
        render();
        return;
      }
      var full = answer.paras[state.locale] || answer.paras.en;
      var msg = { role: "ai", paras: [""], streaming: true, confidence: answer.confidence, basedOn: answer.basedOn, citations: answer.citations };
      st.messages.push(msg);
      render();

      var pi = 0, ci = 0;
      var timer = setInterval(function () {
        if (pi >= full.length) {
          clearInterval(timer);
          msg.streaming = false;
          st.busy = false;
          render();
          return;
        }
        ci += 3;
        msg.paras[pi] = full[pi].slice(0, ci);
        if (ci >= full[pi].length) { pi += 1; ci = 0; if (pi < full.length) msg.paras.push(""); }
        render();
      }, 24);
    }, 620);
  }

  /* ── Actions ───────────────────────────────────────────────────────────── */
  var ACTIONS = {
    "goto": function (el) { goto(el.getAttribute("data-route")); U.closeOverlay(); closePalette(); U.closePopover(); },
    "goto-integrations": function () { goto("#/integrations"); },
    "toggle-collapse": function () { state.collapsed = !state.collapsed; save(); render(); },
    "toggle-mobile-nav": function () { state.mobileNav = !state.mobileNav; render(); },
    "close-mobile-nav": function () { state.mobileNav = false; render(); },
    "toggle-theme": function () {
      state.theme = state.theme === "dark" ? "light" : "dark"; save(); closePalette(); U.closePopover(); render();
    },
    "set-theme": function (el) { state.theme = el.getAttribute("data-value"); save(); render(); },
    "toggle-locale": function () {
      state.locale = state.locale === "ar" ? "en" : "ar"; save(); closePalette(); U.closePopover(); render();
    },
    "set-locale-select": function (el) { state.locale = el.value; save(); render(); },
    "demo-state": function (el) { state.demoState = el.getAttribute("data-value"); render(); },
    "open-palette": function () { openPalette(); },
    "close-overlay": function () { U.closeOverlay(); },
    "overlay-bg": function (el, ev) {
      if (ev.target === el) {
        if (paletteOpen) closePalette(); else U.closeOverlay();
      }
    },
    "dismiss-toast": function (el) { var n = document.getElementById(el.getAttribute("data-id")); if (n) n.remove(); },
    "refresh": function () {
      U.toast({ title: t("common.refresh"), body: t("connection.liveDescription"), tone: "info" });
      render();
    },
    "export": function () {
      U.toast({ title: t("common.export"), body: state.locale === "ar" ? "الملف جاهز للتنزيل." : "Your file is ready to download." });
    },

    "notifications": function (el) {
      var items = D.notifications;
      var html = '<div class="popover__title">' + esc(t("topbar.notifications")) + "</div>" +
        (items.length ? items.map(function (n) {
          var unread = n.unread && state.readNotifications.indexOf(n.id) === -1;
          return '<button class="menu-item" data-act="open-notification" data-id="' + n.id + '" data-route="' + n.route + '">' +
            "<span>" + n.icon + "</span><span style=\"min-width:0\"><span>" + esc(tx(n.text)) + "</span><br>" +
            '<small>' + esc(U.relative(n.minutesAgo)) + "</small></span>" +
            (unread ? '<span class="spacer"></span><span class="dot" style="background:var(--primary)"></span>' : "") + "</button>";
        }).join("") : '<div class="state" style="padding:24px"><p>' + esc(t("topbar.noNotifications")) + "</p></div>") +
        '<div class="menu-sep"></div><button class="menu-item" data-act="mark-all-read">' + U.icon("check", 16) +
        "<span>" + esc(t("topbar.markAllRead")) + "</span></button>";
      U.openPopover(el, html);
    },
    "open-notification": function (el) {
      var id = el.getAttribute("data-id");
      if (state.readNotifications.indexOf(id) === -1) state.readNotifications.push(id);
      U.closePopover();
      goto(el.getAttribute("data-route"));
    },
    "mark-all-read": function () {
      D.notifications.forEach(function (n) { if (state.readNotifications.indexOf(n.id) === -1) state.readNotifications.push(n.id); });
      U.closePopover();
      render();
    },

    "org-menu": function (el) {
      var html = '<div class="popover__title">' + esc(t("org.switch")) + "</div>" +
        D.orgs.map(function (o) {
          return '<button class="menu-item" data-act="switch-org" data-value="' + o.id + '">' +
            '<span class="org-avatar">' + esc(o.initials) + "</span><span>" + esc(tx(o.name)) + "<br><small>" + esc(tx(o.industry)) + "</small></span>" +
            (o.id === state.org.id ? '<span class="spacer"></span>' + U.icon("check", 16) : "") + "</button>";
        }).join("") +
        '<div class="menu-sep"></div><button class="menu-item" data-act="create-org">' + U.icon("plus", 16) +
        "<span>" + esc(t("org.create")) + "</span></button>";
      U.openPopover(el, html, { align: "start" });
    },
    "switch-org": function (el) {
      var id = el.getAttribute("data-value");
      var org = D.orgs.filter(function (o) { return o.id === id; })[0];
      if (org) {
        state.org = org;
        save();
        U.closePopover();
        closePalette();
        // Every cached view is discarded on switch — a customer must never see
        // another company's numbers, not even for one frame (D52).
        U.toast({ title: t("org.current"), body: tx(org.name) });
        render();
      }
    },
    "create-org": function () {
      U.closePopover();
      U.openModal({
        title: t("org.create"),
        body: '<div class="field"><label for="org-name">' + esc(t("settings.companyName")) + '</label><input class="input" id="org-name" data-autofocus></div>',
        footer: '<span class="spacer"></span><button class="btn btn--secondary" data-act="close-overlay">' + esc(t("common.cancel")) +
          '</button><button class="btn btn--primary" data-act="close-overlay">' + esc(t("common.save")) + "</button>"
      });
    },

    "account-menu": function (el) {
      var html = '<div class="popover__title">' + esc(tx(D.user.full)) + "</div>" +
        '<button class="menu-item" data-act="noop">' + U.icon("user", 16) + "<span>" + esc(t("topbar.profile")) + "</span></button>" +
        '<button class="menu-item" data-act="goto" data-route="#/settings">' + U.icon("settings", 16) + "<span>" + esc(t("nav.settings")) + "</span></button>" +
        '<button class="menu-item" data-act="noop">' + U.icon("help", 16) + "<span>" + esc(t("topbar.help")) + "</span></button>" +
        '<div class="menu-sep"></div>' +
        '<button class="menu-item" data-act="sign-out">' + U.icon("logout", 16, "ico--dir") + "<span>" + esc(t("topbar.signOut")) + "</span></button>";
      U.openPopover(el, html);
    },
    "sign-out": function () {
      U.closePopover();
      U.toast({ title: t("topbar.signOut"), body: t("demo.explain"), tone: "info" });
    },
    "noop": function () { U.closePopover(); },

    /* Dashboard / analytics */
    "set-range": function (el) {
      var st = state[state.route] || state.dashboard;
      st.range = parseInt(el.value, 10);
      render();
    },
    "set-compare": function (el) {
      var st = state[state.route] || state.dashboard;
      st.compare = el.value;
      render();
    },
    "set-grain": function (el) { state.analytics.grain = el.getAttribute("data-grain"); render(); },
    "toggle-series": function (el) {
      var st = state[state.route];
      var key = el.getAttribute("data-key");
      var i = st.hidden.indexOf(key);
      if (i === -1) st.hidden.push(key); else st.hidden.splice(i, 1);
      render();
    },

    /* Insights */
    "insight-evidence": function (el) { showEvidence(el.getAttribute("data-id")); },
    "insight-dismiss": function (el) {
      state.dismissed.push(el.getAttribute("data-id"));
      U.toast({ title: t("insight.dismissed"), tone: "info" });
      render();
    },
    "insight-filter": function (el) { state.insights.filter = el.getAttribute("data-value"); render(); },
    "insight-clear": function () { state.insights.filter = "all"; state.dismissed = []; render(); },

    /* Conversations */
    "support-filter": function (el) { state.support.filter = el.getAttribute("data-value"); render(); },
    "support-clear": function () { state.support.filter = "all"; state.support.query = ""; render(); },
    "open-conv": function (el) { state.support.selected = el.getAttribute("data-id"); render(); },
    "send-suggestion": function (el) {
      var conv = D.conversations.filter(function (c) { return c.id === el.getAttribute("data-id"); })[0];
      if (conv && conv.suggestion) {
        conv.messages.push({ from: "out", at: 0, text: conv.suggestion.text });
        conv.suggestion = null;
        conv.unread = false;
        conv.status = "mine";
      }
      U.toast({ title: t("support.sent") });
      render();
    },
    "edit-suggestion": function (el) {
      var conv = D.conversations.filter(function (c) { return c.id === el.getAttribute("data-id"); })[0];
      var input = document.getElementById("composer");
      if (conv && conv.suggestion && input) { input.value = tx(conv.suggestion.text); input.focus(); }
    },
    "discard-suggestion": function () {
      var conv = D.conversations.filter(function (c) { return c.id === state.support.selected; })[0];
      if (conv) conv.suggestion = null;
      render();
    },
    "focus-composer": function () { var i = document.getElementById("composer"); if (i) i.focus(); },
    "send-manual": function (el) {
      var input = document.getElementById("composer");
      if (!input || !input.value.trim()) {
        U.toast({ title: t("support.replyPlaceholder"), tone: "info" });
        return;
      }
      var conv = D.conversations.filter(function (c) { return c.id === el.getAttribute("data-id"); })[0];
      if (conv) {
        conv.messages.push({ from: "out", at: 0, text: { en: input.value, ar: input.value } });
        conv.unread = false;
      }
      U.toast({ title: t("support.sent") });
      render();
    },
    "assign-conv": function (el) {
      var conv = D.conversations.filter(function (c) { return c.id === el.getAttribute("data-id"); })[0];
      if (conv) { conv.status = "mine"; conv.assignee = D.user.name; }
      U.toast({ title: t("support.assign"), body: tx(D.user.full) });
      render();
    },
    "resolve-conv": function (el) {
      var conv = D.conversations.filter(function (c) { return c.id === el.getAttribute("data-id"); })[0];
      if (conv) { conv.status = "closed"; conv.unread = false; }
      U.toast({ title: t("alerts.resolved") });
      render();
    },
    "citation": function (el) {
      U.openModal({
        title: el.getAttribute("data-doc"),
        subtitle: (state.locale === "ar" ? "صفحة " : "Page ") + el.getAttribute("data-page"),
        body: '<div class="callout">' + U.icon("info", 16) + "<span>" +
          esc(state.locale === "ar"
            ? "هذا هو النص الذي بُنيت عليه الإجابة، بالضبط كما هو في مستندك."
            : "This is the passage the answer came from, exactly as it appears in your document.") + "</span></div>" +
          '<div class="card card--pad mt-3" style="background:var(--surface-sunken)"><p>' +
          esc(state.locale === "ar"
            ? "التوصيل للإسكندرية والمحافظات خلال يومين إلى ثلاثة أيام عمل بـ٦٠ جنيه. التوصيل مجاني للطلبات فوق ١٠٠٠ جنيه."
            : "Alexandria and the governorates take 2–3 working days for EGP 60. Delivery is free on orders above EGP 1,000.") +
          "</p></div>",
        footer: '<span class="spacer"></span><button class="btn btn--primary" data-act="close-overlay">' + esc(t("common.close")) + "</button>"
      });
    },

    /* CRM */
    "crm-view": function (el) { state.crm.view = el.getAttribute("data-value"); state.crm.page = 0; render(); },
    "crm-stage": function (el) { state.crm.stageFilter = el.value; state.crm.page = 0; render(); },
    "crm-stage-more": function (el) { state.crm.view = "contacts"; state.crm.stageFilter = el.getAttribute("data-value"); render(); },
    "crm-clear": function () { state.crm.query = ""; state.crm.stageFilter = "all"; state.crm.page = 0; render(); },
    "crm-sort": function (el) {
      var key = el.getAttribute("data-key");
      if (state.crm.sortKey === key) state.crm.sortDir = state.crm.sortDir === "asc" ? "desc" : "asc";
      else { state.crm.sortKey = key; state.crm.sortDir = "desc"; }
      render();
    },
    "crm-page": function (el) {
      state.crm.page = Math.max(0, state.crm.page + parseInt(el.getAttribute("data-dir"), 10));
      render();
    },
    "open-deal": function (el) { showDeal(el.getAttribute("data-id")); },
    "new-deal": function () { U.closePopover(); closePalette(); showNewDeal(); },
    "deal-create": function () {
      var company = document.getElementById("nd-company");
      var name = document.getElementById("nd-name");
      var value = document.getElementById("nd-value");
      var stage = document.getElementById("nd-stage");
      var errBox = document.getElementById("nd-error");
      if (!company.value.trim()) {
        company.setAttribute("aria-invalid", "true");
        errBox.hidden = false;
        errBox.querySelector(".err").textContent = state.locale === "ar"
          ? "اسم الشركة مطلوب — بدونه لا يمكن ربط الصفقة بأي عميل."
          : "A company name is required — without it the deal cannot be linked to a customer.";
        company.focus();
        return;
      }
      var id = "ct_new_" + state.crm.extra.length;
      state.crm.extra.push({
        id: id,
        name: { en: name.value || "—", ar: name.value || "—" },
        initials: (company.value[0] || "?").toUpperCase(),
        company: { en: company.value, ar: company.value },
        city: D.contacts[0].city,
        phone: "+20 100 000 0000",
        stage: stage.value,
        value: Math.max(0, parseInt(value.value, 10) || 0) * 100,
        owner: D.user.name,
        source: D.channels[0],
        daysAgo: 0,
        tags: []
      });
      U.closeOverlay();
      U.toast({ title: t("crm.dealCreated"), body: company.value });
      render();
    },
    "deal-advance": function (el) {
      var all = D.contacts.concat(state.crm.extra);
      var c = all.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0];
      if (!c) return;
      var i = D.stages.map(function (s) { return s.key; }).indexOf(c.stage);
      if (i < D.stages.length - 1) c.stage = D.stages[i + 1].key;
      U.closeOverlay();
      U.toast({ title: t("crm.moved", { stage: t(D.stages.filter(function (s) { return s.key === c.stage; })[0].labelKey) }) });
      render();
    },

    /* Assistant */
    "assistant-send": function () {
      var input = document.getElementById("assistant-input");
      if (!input || !input.value.trim() || state.assistant.busy) return;
      var q = input.value.trim();
      input.value = "";
      assistantAsk(q);
    },
    "assistant-ask": function (el) { assistantAsk(el.getAttribute("data-q")); },
    "assistant-new": function () { state.assistant.messages = []; state.assistant.busy = false; render(); },

    /* Knowledge */
    "kb-view": function (el) { state.knowledge.view = el.getAttribute("data-value"); render(); },
    "kb-clear": function () { state.knowledge.query = ""; render(); },
    "kb-upload": function () { U.closeOverlay(); closePalette(); U.closePopover(); showUpload(); },
    "kb-choose": function () {
      var n = state.knowledge.extra.length + 1;
      state.knowledge.extra.push({
        id: "dnew" + n, title: { en: "Instalment Options.pdf", ar: "أنظمة التقسيط.pdf" },
        type: "pdf", pages: 3, status: "processing", daysAgo: 0, uses: 0, lang: "ar"
      });
      U.closeOverlay();
      U.toast({ title: t("knowledge.uploaded") });
      render();
    },
    "kb-gaps": function () { showGaps(); },
    "open-doc": function (el) { showDoc(el.getAttribute("data-id")); },

    /* Automations */
    "auto-filter": function (el) { state.automation.filter = el.getAttribute("data-value"); render(); },
    "auto-clear": function () { state.automation.filter = "all"; state.automation.query = ""; render(); },
    "auto-detail": function (el) { showAutomation(el.getAttribute("data-id")); },
    "auto-test": function (el) { U.closeOverlay(); showTestRun(el.getAttribute("data-id")); },
    "auto-toggle": function (el) {
      var id = el.getAttribute("data-id");
      var a = D.automations.filter(function (x) { return x.id === id; })[0];
      var current = state.automation.overrides[id] || a.status;
      var next = current === "paused" ? "active" : "paused";
      state.automation.overrides[id] = next;
      U.closeOverlay();
      U.toast({ title: next === "paused" ? t("auto.paused.toast") : t("auto.resumed.toast"), body: tx(a.name) });
      render();
    },

    /* Marketplace */
    "market-cat": function (el) { state.marketplace.cat = el.getAttribute("data-value"); render(); },
    "market-clear": function () { state.marketplace.cat = "all"; state.marketplace.query = ""; render(); },
    "market-detail": function (el) { showTemplate(el.getAttribute("data-id")); },
    "market-install": function (el) {
      var id = el.getAttribute("data-id");
      var x = D.templates.filter(function (y) { return y.id === id; })[0];
      U.closeOverlay();
      state.marketplace.installing = id;
      render();
      setTimeout(function () {
        state.marketplace.installing = null;
        if (state.marketplace.installed.indexOf(id) === -1) state.marketplace.installed.push(id);
        U.toast({ title: t("market.installedToast", { name: tx(x.name) }) });
        render();
      }, 900);
    },

    /* Ads */
    "ads-objective": function (el) { state.ads.objective = el.value; render(); },
    "ads-budget": function (el) { state.ads.budget = parseInt(el.value, 10) || 0; render(); },
    "ads-days": function (el) { state.ads.days = Math.max(1, parseInt(el.value, 10) || 1); render(); },
    "ads-run": function () {
      state.ads.ran += 1;
      U.toast({ title: t("ads.recompute") });
      render();
    },

    /* Employees */
    "emp-autonomy": function (el) {
      state.employees.autonomy[el.getAttribute("data-id")] = el.value;
      U.toast({ title: t("emp.changed"), body: t("emp.autonomy." + el.value) });
      render();
    },
    "emp-detail": function (el) { showEmployee(el.getAttribute("data-id")); },

    /* Connections */
    "int-connect": function (el) { showConnect(el.getAttribute("data-id")); },
    "int-confirm": function (el) {
      var id = el.getAttribute("data-id");
      var c = D.connectors.filter(function (x) { return x.id === id; })[0];
      U.closeOverlay();
      state.integrations.connecting = id;
      render();
      setTimeout(function () {
        state.integrations.connecting = null;
        state.integrations.overrides[id] = "connected";
        U.toast({ title: t("int.connectedToast", { name: tx(c.name) }), body: t("int.unlocks", { n: c.unlocks }) });
        render();
      }, 1000);
    },
    "int-disconnect": function (el) {
      var id = el.getAttribute("data-id");
      var c = D.connectors.filter(function (x) { return x.id === id; })[0];
      U.openModal({
        title: t("int.disconnect") + " — " + tx(c.name),
        body: "<p>" + esc(state.locale === "ar"
          ? "سيتوقف " + c.unlocks + " أتمتة تعتمد على هذا الاتصال حتى تعيد ربطه."
          : c.unlocks + " automations that rely on this connection will stop until you reconnect it.") + "</p>",
        footer: '<span class="spacer"></span><button class="btn btn--secondary" data-act="close-overlay">' + esc(t("common.cancel")) +
          '</button><button class="btn btn--danger" data-act="int-disconnect-confirm" data-id="' + id + '">' + esc(t("int.disconnect")) + "</button>"
      });
    },
    "int-disconnect-confirm": function (el) {
      state.integrations.overrides[el.getAttribute("data-id")] = "disconnected";
      U.closeOverlay();
      render();
    },

    /* Alerts */
    "alert-filter": function (el) { state.alerts.filter = el.getAttribute("data-value"); render(); },
    "alert-ack": function (el) {
      state.alerts.overrides[el.getAttribute("data-id")] = "acknowledged";
      U.toast({ title: t("alerts.acknowledged") });
      render();
    },
    "alert-resolve": function (el) {
      state.alerts.overrides[el.getAttribute("data-id")] = "resolved";
      U.toast({ title: t("alerts.resolved") });
      render();
    },

    /* AI behaviour */
    "prompts-tone": function (el) { state.prompts.tone = el.value; render(); },
    "prompts-publish": function () {
      state.prompts.version += 1;
      U.toast({ title: t("prompts.published"), body: t("prompts.version", { n: state.prompts.version }) });
      render();
    },

    /* Settings */
    "settings-tab": function (el) { state.settings.tab = el.getAttribute("data-value"); render(); },
    "settings-save": function () { U.toast({ title: t("settings.savedToast") }); },
    "brand-colour": function (el) { state.settings.brand = el.getAttribute("data-value"); render(); },
    "toggle-2fa": function () {
      state.settings.twoFactor = !state.settings.twoFactor;
      U.toast({ title: t("settings.twoFactor"), body: state.settings.twoFactor ? t("common.yes") : t("common.no"), tone: "info" });
      render();
    },
    "invite": function () {
      U.openModal({
        title: t("settings.invite"),
        body: '<div class="stack" style="gap:14px">' +
          '<div class="field"><label for="inv-email">' + esc(state.locale === "ar" ? "البريد الإلكتروني" : "Email address") +
          '</label><input class="input" id="inv-email" type="email" data-autofocus></div>' +
          '<div class="field"><label for="inv-role">' + esc(t("settings.role")) + '</label><select class="select" id="inv-role">' +
          D.team.slice(1).map(function (m) { return "<option>" + esc(tx(m.role)) + "</option>"; }).join("") + "</select></div></div>",
        footer: '<span class="spacer"></span><button class="btn btn--secondary" data-act="close-overlay">' + esc(t("common.cancel")) +
          '</button><button class="btn btn--primary" data-act="close-overlay">' + esc(t("settings.invite")) + "</button>"
      });
    },
    "member-menu": function (el) {
      U.openPopover(el, '<button class="menu-item" data-act="noop">' + U.icon("user", 16) + "<span>" + esc(t("topbar.profile")) +
        '</span></button><button class="menu-item" data-act="noop">' + U.icon("settings", 16) + "<span>" + esc(t("settings.role")) + "</span></button>");
    },
    "billing-manage": function () {
      U.toast({ title: t("settings.plan"), body: state.locale === "ar" ? "ستُفتح صفحة الدفع الآمنة." : "The secure payment page opens here.", tone: "info" });
    },
    "retry": function () { state.demoState = "ready"; render(); }
  };

  /* ── Delegation ────────────────────────────────────────────────────────── */
  document.addEventListener("click", function (ev) {
    var el = ev.target.closest ? ev.target.closest("[data-act]") : null;

    // A click anywhere else dismisses an open popover.
    if (!el || el.getAttribute("data-act") === "overlay-bg") {
      var inPop = ev.target.closest && ev.target.closest(".popover");
      if (!inPop) U.closePopover();
    }
    if (!el) {
      if (ev.target.classList && ev.target.classList.contains("nav-scrim")) {
        state.mobileNav = false; render();
      }
      return;
    }
    var act = el.getAttribute("data-act");
    var fn = ACTIONS[act];
    if (!fn) return;
    if (el.tagName === "SELECT" || el.tagName === "INPUT" || el.tagName === "TEXTAREA") return;
    ev.preventDefault();
    fn(el, ev);
  });

  document.addEventListener("change", function (ev) {
    var el = ev.target.closest ? ev.target.closest("[data-act]") : null;
    if (!el) return;
    if (el.tagName !== "SELECT" && el.type !== "checkbox") return;
    var fn = ACTIONS[el.getAttribute("data-act")];
    if (fn) fn(el, ev);
  });

  // Text inputs update state without a re-render per keystroke — the value is
  // re-read on the next render, so the caret never jumps.
  var typingTimer = null;
  document.addEventListener("input", function (ev) {
    var el = ev.target.closest ? ev.target.closest("[data-act]") : null;
    if (!el) return;
    var act = el.getAttribute("data-act");
    var map = {
      "support-search": function () { state.support.query = el.value; },
      "crm-search": function () { state.crm.query = el.value; state.crm.page = 0; },
      "kb-search": function () { state.knowledge.query = el.value; },
      "auto-search": function () { state.automation.query = el.value; },
      "market-search": function () { state.marketplace.query = el.value; },
      "ads-budget": function () { state.ads.budget = parseInt(el.value, 10) || 0; },
      "ads-days": function () { state.ads.days = Math.max(1, parseInt(el.value, 10) || 1); },
      "ads-creative": function () { state.ads.creative = el.value; },
      "prompts-rules": function () { state.prompts.rules = el.value; },
      "prompts-never": function () { state.prompts.never = el.value; }
    };
    if (!map[act]) return;
    map[act]();
    clearTimeout(typingTimer);
    var caret = el.selectionStart;
    var id = el.id;
    var actAttr = act;
    typingTimer = setTimeout(function () {
      render();
      var again = document.querySelector('[data-act="' + actAttr + '"]' + (id ? "#" + id : ""));
      if (again && again.focus) {
        again.focus();
        if (again.setSelectionRange && caret !== null && again.type !== "number") {
          try { again.setSelectionRange(caret, caret); } catch (e) { /* number inputs refuse */ }
        }
      }
    }, 280);
  });

  document.addEventListener("keydown", function (ev) {
    var key = ev.key;
    if ((ev.metaKey || ev.ctrlKey) && (key === "k" || key === "K")) {
      ev.preventDefault();
      if (paletteOpen) closePalette(); else openPalette();
      return;
    }
    if (key === "Escape") {
      if (paletteOpen) { closePalette(); return; }
      U.closePopover();
      U.closeOverlay();
      if (state.mobileNav) { state.mobileNav = false; render(); }
      return;
    }
    if (paletteOpen) {
      if (key === "ArrowDown") { ev.preventDefault(); movePaletteSelection(1); }
      else if (key === "ArrowUp") { ev.preventDefault(); movePaletteSelection(-1); }
      else if (key === "Enter") {
        var active = document.querySelector('#palette-list [data-active="true"]');
        if (active) { ev.preventDefault(); active.click(); }
      }
      return;
    }
    if (key === "Enter") {
      var target = ev.target;
      if (target.id === "assistant-input") { ev.preventDefault(); ACTIONS["assistant-send"](); }
      if (target.id === "composer") {
        ev.preventDefault();
        var btn = document.querySelector('[data-act="send-manual"]');
        if (btn) btn.click();
      }
    }
  });

  window.addEventListener("hashchange", onHashChange);

  /* ── Self-test ─────────────────────────────────────────────────────────── */
  /* `dashboard.html?selftest=1` renders every route in both locales and every
     demo state, and reports what threw. A demo that 404s a nav item in front of
     a customer is the one failure mode worth automating away. */
  function selfTest() {
    var failures = [];
    var routes = Object.keys(ROUTES);
    var probe = document.createElement("div");
    ["en", "ar"].forEach(function (loc) {
      state.locale = loc;
      global.I18n.setLocale(loc);
      ["ready", "loading", "empty", "error"].forEach(function (ds) {
        state.demoState = ds;
        routes.forEach(function (r) {
          var view = V[r];
          if (!view) { failures.push("missing view: " + r); return; }
          try {
            probe.innerHTML = view.render(state);
            if (view.mount) view.mount(probe, state);
          } catch (err) {
            failures.push(loc + "/" + ds + "/" + r + ": " + err.message);
          }
        });
      });
    });
    var missing = global.I18n.missingKeys();
    if (missing.length) failures.push("i18n keys missing: " + missing.join(", "));

    state.locale = "en"; state.demoState = "ready";
    global.I18n.setLocale("en");
    var result = { routes: routes.length, checks: routes.length * 8, failures: failures };
    global.__selftest = result;
    if (global.console) {
      if (failures.length) console.error("[mudir-demo] SELFTEST FAILED", result);
      else console.log("[mudir-demo] SELFTEST PASSED — " + result.checks + " view renders, 0 failures");
    }
    return result;
  }
  global.__runSelfTest = selfTest;

  /* ── Boot ──────────────────────────────────────────────────────────────── */
  load();
  state.route = readHash();
  applyDocument();
  render();

  if (/[?&]selftest=1/.test(location.search)) selfTest();
})(window);
