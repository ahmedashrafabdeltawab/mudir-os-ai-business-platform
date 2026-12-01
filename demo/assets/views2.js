/* ── Views, part 2 ────────────────────────────────────────────────────────────
   Knowledge · Automations · Marketplace · Ads planner · AI staff ·
   Connections · Alerts · AI behaviour · Settings · System health
   ─────────────────────────────────────────────────────────────────────────── */
(function (global) {
  "use strict";

  var t = global.I18n.t;
  var U = global.UI, C = global.Charts, D = global.Demo, V = global.Views;
  var esc = U.esc, tx = U.tx;
  var pageHead = V.pageHead;

  /* ══ Knowledge ═════════════════════════════════════════════════════════ */
  V.knowledge = {
    render: function (s) {
      var st = s.knowledge;
      var head = pageHead(t("knowledge.title"), t("knowledge.subtitle"),
        '<div class="segmented" role="group">' +
        [["grid", U.icon("grid", 15)], ["list", U.icon("list", 15)]].map(function (v) {
          return '<button data-act="kb-view" data-value="' + v[0] + '" aria-pressed="' + (st.view === v[0]) +
            '" aria-label="' + v[0] + '">' + v[1] + "</button>";
        }).join("") + "</div>" +
        '<button class="btn btn--primary btn--sm" data-act="kb-upload">' + U.icon("upload", 15) + esc(t("knowledge.upload")) + "</button>");

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var docs = D.documents.concat(st.extra);
      if (st.query) {
        var q = st.query.toLowerCase();
        docs = docs.filter(function (d) { return tx(d.title).toLowerCase().indexOf(q) !== -1; });
      }
      if (s.demoState === "empty") docs = [];

      var answered = D.questions.filter(function (x) { return x.answered === "yes"; }).length;
      var coverage = Math.round((answered / D.questions.length) * 100);

      var summary = '<div class="grid grid--3 section">' +
        '<div class="card stat"><span class="stat__label">' + esc(t("knowledge.coverage")) + "</span>" +
        '<div class="row" style="gap:14px">' + C.ring({ value: coverage, display: coverage + "%", size: 64, thickness: 7, ariaLabel: t("knowledge.coverage") }) +
        '<span class="small muted">' + esc(answered + " / " + D.questions.length) + "</span></div></div>" +
        '<div class="card stat"><span class="stat__label">' + esc(t("knowledge.title")) + '</span><span class="stat__value">' + U.num(docs.length) + "</span>" +
        '<span class="stat__foot">' + esc(D.documents.reduce(function (a, d) { return a + d.pages; }, 0) + " " + t("knowledge.pages", { n: "" }).trim()) + "</span></div>" +
        '<div class="card stat"><span class="stat__label">' + esc(t("knowledge.gaps")) + '</span><span class="stat__value" style="color:var(--danger)">' +
        U.num(D.questions.filter(function (x) { return x.answered !== "yes"; }).length) + "</span>" +
        '<button class="btn btn--ghost btn--sm" style="align-self:flex-start;padding-inline:0" data-act="kb-gaps">' + esc(t("common.details")) + "</button></div>" +
        "</div>";

      var searchRow = '<div class="card__head"><div class="topbar__search" style="max-inline-size:340px">' + U.icon("search", 15) +
        '<input class="input" style="border:0;background:transparent;block-size:auto;padding:0" placeholder="' +
        esc(t("knowledge.searchPlaceholder")) + '" value="' + esc(st.query) + '" data-act="kb-search" aria-label="' + esc(t("common.search")) + '">' +
        '</div><div class="spacer"></div><span class="small subtle">' + U.num(docs.length) + " " + esc(t("common.results")) + "</span></div>";

      var body;
      if (!docs.length) {
        body = U.emptyBlock({
          icon: "knowledge",
          title: s.demoState === "empty" ? t("errors.emptyTitle") : t("errors.noMatchTitle"),
          body: s.demoState === "empty" ? t("knowledge.uploadHint") : t("errors.noMatchDescription"),
          action: "kb-upload", actionLabel: t("knowledge.upload")
        });
      } else if (st.view === "grid") {
        body = '<div class="card__body"><div class="grid grid--3">' + docs.map(function (d) {
          return '<button class="tile" data-act="open-doc" data-id="' + d.id + '" style="text-align:start">' +
            '<div class="tile__top"><span class="tile__logo">' + ({ pdf: "📕", docx: "📘", xlsx: "📗" }[d.type] || "📄") + "</span>" +
            '<div style="min-width:0;flex:1 1 auto"><h3>' + esc(tx(d.title)) + "</h3>" +
            '<p class="small subtle">' + esc(t("knowledge.pages", { n: d.pages })) + " · " + esc(U.relative(d.daysAgo * 1440)) + "</p></div></div>" +
            '<div class="tile__foot">' + U.statusBadge(d.status) +
            '<span class="spacer" style="flex:1 1 auto"></span><span class="small subtle">' +
            U.num(d.uses) + " " + esc(global.I18n.getLocale() === "ar" ? "استخدام" : "uses") + "</span></div></button>";
        }).join("") + "</div></div>";
      } else {
        body = '<div class="card__body card__body--flush"><div class="table-wrap"><table class="data"><thead><tr>' +
          "<th>" + esc(t("knowledge.title")) + "</th><th>" + esc(global.I18n.getLocale() === "ar" ? "الحالة" : "Status") + "</th>" +
          '<th class="num">' + esc(global.I18n.getLocale() === "ar" ? "الصفحات" : "Pages") + "</th>" +
          '<th class="num">' + esc(global.I18n.getLocale() === "ar" ? "الاستخدام" : "Uses") + "</th>" +
          "<th>" + esc(global.I18n.getLocale() === "ar" ? "آخر تحديث" : "Updated") + "</th></tr></thead><tbody>" +
          docs.map(function (d) {
            return '<tr data-act="open-doc" data-id="' + d.id + '" style="cursor:pointer">' +
              '<td><div class="cellname"><span>' + ({ pdf: "📕", docx: "📘", xlsx: "📗" }[d.type] || "📄") + "</span><b>" + esc(tx(d.title)) + "</b></div></td>" +
              "<td>" + U.statusBadge(d.status) + '</td><td class="num tnum">' + d.pages + '</td><td class="num tnum">' + U.num(d.uses) + "</td>" +
              '<td class="subtle">' + esc(U.relative(d.daysAgo * 1440)) + "</td></tr>";
          }).join("") + "</tbody></table></div></div>";
      }

      return head + summary + '<div class="card">' + searchRow + body + "</div>";
    }
  };

  /* ══ Automations ═══════════════════════════════════════════════════════ */
  V.automation = {
    render: function (s) {
      var st = s.automation;
      var items = D.automations.map(function (a) {
        var override = st.overrides[a.id];
        return override ? Object.assign({}, a, { status: override }) : a;
      });

      var counts = { active: 0, paused: 0, blocked: 0, failing: 0 };
      items.forEach(function (a) { counts[a.status] = (counts[a.status] || 0) + 1; });

      var head = pageHead(t("auto.title"), t("auto.subtitle"),
        '<button class="btn btn--secondary btn--sm" data-act="goto" data-route="#/marketplace">' +
        U.icon("marketplace", 15) + esc(t("auto.browse")) + "</button>" +
        '<button class="btn btn--secondary btn--sm" data-act="refresh">' + U.icon("refresh", 15) + esc(t("common.refresh")) + "</button>");

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var strip = '<div class="row section" style="gap:8px">' +
        [["all", t("common.all"), items.length, "neutral"],
         ["active", t("auto.active"), counts.active, "success"],
         ["paused", t("auto.paused"), counts.paused, "neutral"],
         ["blocked", t("auto.blocked"), counts.blocked, "warning"],
         ["failing", t("auto.failing"), counts.failing, "danger"]
        ].map(function (f) {
          return '<button class="chip" data-act="auto-filter" data-value="' + f[0] + '" aria-pressed="' + (st.filter === f[0]) + '">' +
            esc(f[1]) + ' <b class="tnum">' + f[2] + "</b></button>";
        }).join("") + "</div>";

      var list = st.filter === "all" ? items : items.filter(function (a) { return a.status === st.filter; });
      if (st.query) {
        var q = st.query.toLowerCase();
        list = list.filter(function (a) { return tx(a.name).toLowerCase().indexOf(q) !== -1; });
      }
      if (s.demoState === "empty") list = [];

      var searchRow = '<div class="card__head"><div class="topbar__search" style="max-inline-size:340px">' + U.icon("search", 15) +
        '<input class="input" style="border:0;background:transparent;block-size:auto;padding:0" placeholder="' +
        esc(t("market.searchPlaceholder")) + '" value="' + esc(st.query) + '" data-act="auto-search" aria-label="' + esc(t("common.search")) + '"></div></div>';

      var body = list.length
        ? '<div class="card__body stack" style="gap:10px">' + list.map(function (a) {
            var tone = a.status === "failing" ? "danger" : a.status === "blocked" ? "warning" : a.status === "paused" ? "neutral" : "success";
            return '<article class="insight" style="align-items:flex-start">' +
              '<span class="insight__icon" style="background:var(--' + (tone === "neutral" ? "surface-sunken" : tone + "-soft") +
              ');color:var(--' + (tone === "neutral" ? "fg-muted" : tone + "-fg") + ')">' + U.icon("automation", 16) + "</span>" +
              '<div class="insight__body"><div class="row" style="gap:8px">' +
              "<b>" + esc(tx(a.name)) + "</b>" + U.statusBadge(a.status) +
              (a.critical ? '<span class="badge" data-tone="neutral">' + esc(global.I18n.getLocale() === "ar" ? "حرجة" : "Critical") + "</span>" : "") +
              "</div><p>" + esc(tx(a.desc)) + "</p>" +
              '<div class="row mt-2 small subtle" style="gap:14px">' +
              "<span>" + U.icon("clock", 13) + " " + esc(tx(a.schedule)) + "</span>" +
              "<span>" + esc(t("auto.lastRun")) + ": " + esc(U.relative(a.lastRunMin)) + "</span>" +
              "<span>" + esc(t("auto.successRate")) + ": " + U.pct(a.success) + "</span>" +
              "</div>" +
              (a.status === "failing" ? '<div class="callout mt-3" data-tone="danger">' + U.icon("alert", 15) + "<span>" + esc(tx(a.error)) + "</span></div>" : "") +
              (a.status === "blocked" ? '<div class="callout mt-3" data-tone="warning">' + U.icon("alert", 15) + "<span>" +
                esc(t("auto.blockedReason")) + " — " + esc(tx(a.blockedBy)) + "</span></div>" : "") +
              '<div class="insight__acts">' +
              '<button class="btn btn--secondary btn--sm" data-act="auto-detail" data-id="' + a.id + '">' + esc(t("common.details")) + "</button>" +
              '<button class="btn btn--secondary btn--sm" data-act="auto-test" data-id="' + a.id + '">' + U.icon("play", 14) + esc(t("auto.testRun")) + "</button>" +
              (a.status === "blocked"
                ? '<button class="btn btn--ghost btn--sm" data-act="goto" data-route="#/integrations">' + esc(t("auto.fix")) + "</button>"
                : '<button class="btn btn--ghost btn--sm" data-act="auto-toggle" data-id="' + a.id + '">' +
                  (a.status === "paused" ? U.icon("play", 14) + esc(t("auto.resume")) : U.icon("pause", 14) + esc(t("auto.pause"))) + "</button>") +
              "</div></div></article>";
          }).join("") + "</div>"
        : U.emptyBlock({
            icon: "automation",
            title: s.demoState === "empty" ? t("errors.emptyTitle") : t("errors.noMatchTitle"),
            body: s.demoState === "empty" ? t("errors.emptyDescription") : t("errors.noMatchDescription"),
            action: "auto-clear", actionLabel: t("errors.clearFilters")
          });

      return head + strip + '<div class="card">' + searchRow + body + "</div>";
    }
  };

  /* ══ Marketplace ═══════════════════════════════════════════════════════ */
  V.marketplace = {
    render: function (s) {
      var st = s.marketplace;
      var head = pageHead(t("market.title"), t("market.subtitle"),
        '<div class="topbar__search" style="max-inline-size:280px">' + U.icon("search", 15) +
        '<input class="input" style="border:0;background:transparent;block-size:auto;padding:0" placeholder="' +
        esc(t("market.searchPlaceholder")) + '" value="' + esc(st.query) + '" data-act="market-search" aria-label="' + esc(t("common.search")) + '"></div>');

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var cats = '<div class="row section">' + D.marketCategories.map(function (c) {
        return '<button class="chip" data-act="market-cat" data-value="' + c.key + '" aria-pressed="' + (st.cat === c.key) + '">' + esc(tx(c.label)) + "</button>";
      }).join("") + "</div>";

      var list = D.templates.filter(function (x) {
        if (st.cat !== "all" && x.cat !== st.cat) return false;
        if (!st.query) return true;
        return tx(x.name).toLowerCase().indexOf(st.query.toLowerCase()) !== -1;
      });
      if (s.demoState === "empty") list = [];

      if (!list.length) {
        return head + cats + '<div class="card">' + U.emptyBlock({
          icon: "marketplace", title: t("errors.noMatchTitle"), body: t("errors.noMatchDescription"),
          action: "market-clear", actionLabel: t("errors.clearFilters")
        }) + "</div>";
      }

      return head + cats + '<div class="grid grid--3">' + list.map(function (x) {
        var installed = x.installed || st.installed.indexOf(x.id) !== -1;
        var busy = st.installing === x.id;
        return '<article class="tile">' +
          '<div class="tile__top"><span class="tile__logo">' + x.icon + "</span>" +
          '<div style="min-width:0;flex:1 1 auto"><h3>' + esc(tx(x.name)) + "</h3>" +
          '<p class="small subtle">' + U.num(x.installs) + " " + esc(global.I18n.getLocale() === "ar" ? "شركة تستخدمها" : "companies use this") + "</p></div></div>" +
          "<p>" + esc(tx(x.desc)) + "</p>" +
          (x.needs.length ? '<div class="row" style="gap:5px"><span class="small subtle">' + esc(t("market.requires")) + ":</span>" +
            x.needs.map(function (n) { return '<span class="badge" data-tone="neutral">' + esc(n) + "</span>"; }).join("") + "</div>" : "") +
          '<div class="tile__foot">' +
          (installed
            ? '<span class="badge" data-tone="success">' + U.icon("check", 13) + esc(t("market.installed")) + "</span>"
            : '<button class="btn btn--primary btn--sm" data-act="market-install" data-id="' + x.id + '"' + (busy ? " disabled" : "") + ">" +
              (busy ? '<span class="spinner"></span>' + esc(t("market.installing")) : U.icon("plus", 14) + esc(t("market.install"))) + "</button>") +
          '<span class="spacer" style="flex:1 1 auto"></span>' +
          '<button class="btn btn--ghost btn--sm" data-act="market-detail" data-id="' + x.id + '">' + esc(t("common.details")) + "</button>" +
          "</div></article>";
      }).join("") + "</div>";
    }
  };

  /* ══ Ads planner ═══════════════════════════════════════════════════════ */
  V.ads = {
    render: function (s) {
      var st = s.ads;
      var head = pageHead(t("ads.title"), t("ads.subtitle"));

      if (s.demoState === "loading") return head + U.loadingBlock("chart");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var objective = D.adObjectives.filter(function (o) { return o.key === st.objective; })[0];
      var enoughHistory = objective.history >= 30;

      var form =
        '<div class="card"><div class="card__head"><h2>' + esc(t("ads.forecast")) + "</h2></div>" +
        '<div class="card__body stack" style="gap:14px">' +
        '<div class="field"><label for="ad-objective">' + esc(t("ads.objective")) + "</label>" +
        '<select class="select" id="ad-objective" data-act="ads-objective">' +
        D.adObjectives.map(function (o) {
          return '<option value="' + o.key + '"' + (st.objective === o.key ? " selected" : "") + ">" + esc(tx(o.label)) + "</option>";
        }).join("") + "</select>" +
        '<span class="desc">' + esc(global.I18n.getLocale() === "ar"
          ? objective.history + " يوماً من النتائج السابقة لهذا الهدف"
          : objective.history + " days of past results for this objective") + "</span></div>" +

        '<div class="field"><label for="ad-budget">' + esc(t("ads.budget")) + " (EGP)</label>" +
        '<input class="input" id="ad-budget" type="number" min="50" step="50" value="' + st.budget + '" data-act="ads-budget">' +
        (st.budget < 50 ? '<span class="err">' + esc(global.I18n.getLocale() === "ar" ? "أقل ميزانية ٥٠ جنيه" : "Minimum budget is EGP 50") + "</span>" : "") +
        "</div>" +

        '<div class="field"><label for="ad-days">' + esc(t("ads.duration")) + "</label>" +
        '<input class="input" id="ad-days" type="number" min="1" max="90" value="' + st.days + '" data-act="ads-days"></div>' +

        '<div class="field"><label for="ad-creative">' + esc(t("ads.creative")) + "</label>" +
        '<textarea class="textarea" id="ad-creative" data-act="ads-creative">' + esc(st.creative) + "</textarea></div>" +

        '<button class="btn btn--primary btn--block" data-act="ads-run">' + U.icon("target", 15) + esc(t("ads.runForecast")) + "</button>" +
        "</div></div>";

      var policyFail = /guarantee|100%|أضمن|مضمون/i.test(st.creative);
      var rules = D.adPolicyRules.map(function (r, i) {
        var ok = i === 1 ? !policyFail : r.ok;
        return '<div class="row" style="gap:8px;padding-block:5px">' +
          '<span style="color:var(--' + (ok ? "success" : "danger") + ')">' + U.icon(ok ? "ok" : "alert", 15) + "</span>" +
          "<span>" + esc(tx(r.label)) + '</span><span class="spacer" style="flex:1 1 auto"></span>' +
          '<span class="mono subtle">' + esc(r.id) + "</span></div>";
      }).join("");

      var policyCard =
        '<div class="card"><div class="card__head"><h2>' + esc(t("ads.policy")) + "</h2>" +
        '<div class="spacer"></div>' + (policyFail
          ? '<span class="badge" data-tone="danger">' + esc(t("ads.policyFail")) + "</span>"
          : '<span class="badge" data-tone="success">' + esc(t("ads.policyPass")) + "</span>") + "</div>" +
        '<div class="card__body">' + rules +
        (policyFail ? '<div class="callout mt-3" data-tone="danger">' + U.icon("alert", 15) + "<span>" +
          esc(global.I18n.getLocale() === "ar"
            ? "«أضمن» و«١٠٠٪» ادعاء نتيجة مطلقة. احذفها وسيمر الإعلان."
            : "“Guarantee” and “100%” are absolute results claims. Remove them and this passes.") +
          "</span></div>" : "") +
        '<p class="small subtle mt-3">' + esc(global.I18n.getLocale() === "ar"
          ? "كل قاعدة مأخوذة من سياسات ميتا المنشورة، ولها رقم يمكنك مراجعته."
          : "Every rule comes from Meta's published policies and carries a reference you can check.") + "</p>" +
        "</div></div>";

      var resultCard;
      if (!enoughHistory) {
        // The product principle that matters most here (D9): no number at all is
        // the correct answer when the history cannot support one.
        resultCard =
          '<div class="card"><div class="card__head"><h2>' + esc(t("ads.expected")) + '</h2><div class="spacer"></div>' +
          U.confidence("insufficient", objective.history) + "</div>" +
          '<div class="card__body"><div class="callout" data-tone="warning">' + U.icon("info", 16) +
          "<span>" + esc(t("ads.insufficientBody")) + "</span></div>" +
          '<p class="small subtle mt-3">' + esc(global.I18n.getLocale() === "ar"
            ? "لن نعرض متوسط السوق كأنه توقعك — هذا بالضبط ما تم بناء هذه الأداة لمنعه."
            : "We will not show you a market average dressed up as your forecast. Preventing exactly that is why this tool exists.") +
          "</p></div></div>";
      } else {
        var spend = st.budget * st.days;
        var seedRnd = D.mulberry32(st.budget + st.days * 7 + objective.history);
        var cpl = 22 + seedRnd() * 10;
        var leadsMid = Math.round(spend / cpl);
        var lo = Math.round(leadsMid * 0.72), hi = Math.round(leadsMid * 1.34);
        var conf = objective.history >= 120 ? "high" : objective.history >= 60 ? "medium" : "low";

        var days = [], p50 = [], p10 = [], p90 = [];
        for (var i = 0; i < st.days; i++) {
          days.push(String(i + 1));
          var ramp = Math.min(1, 0.55 + i * 0.06);
          var base = (leadsMid / st.days) * ramp;
          p50.push(Math.max(0, base));
          p10.push(Math.max(0, base * 0.7));
          p90.push(base * 1.36);
        }

        resultCard =
          '<div class="card"><div class="card__head"><h2>' + esc(t("ads.expected")) + '</h2><div class="spacer"></div>' +
          U.confidence(conf, objective.history) + "</div>" +
          '<div class="card__body">' +
          '<div class="grid grid--3" style="gap:12px">' +
          [[t("ads.leadsOut"), U.num(leadsMid), lo + " – " + hi],
           [t("ads.cpl"), U.money(Math.round(cpl * 100)), U.money(Math.round(cpl * 0.78 * 100)) + " – " + U.money(Math.round(cpl * 1.3 * 100))],
           [t("ads.reach"), C.abbrev(spend * 38), C.abbrev(spend * 28) + " – " + C.abbrev(spend * 51)]
          ].map(function (r) {
            return '<div class="card stat" style="box-shadow:none"><span class="stat__label">' + esc(r[0]) + "</span>" +
              '<span class="stat__value" style="font-size:24px">' + esc(r[1]) + "</span>" +
              '<span class="stat__foot">' + esc(t("ads.range")) + ": " + esc(r[2]) + "</span></div>";
          }).join("") + "</div>" +
          '<div class="mt-4">' +
          V.line({
            series: [{ key: "p50", label: t("ads.leadsOut"), values: p50, colour: "var(--chart-1)", format: function (v) { return U.num(v, 1); } }],
            band: { low: p10, high: p90, colour: "var(--chart-1)" },
            labels: days, rtl: s.locale === "ar", height: 200, title: t("ads.expected")
          }) +
          '<p class="small subtle mt-2">' + esc(global.I18n.getLocale() === "ar"
            ? "المنطقة المظللة هي النطاق المرجّح، والخط هو الأرجح. الغموض مرسوم، لا مذكور في حاشية."
            : "The shaded band is the likely range and the line is the most likely path. Uncertainty is drawn, not hidden in a footnote.") + "</p>" +
          "</div>" +
          '<h3 class="mt-4" style="font-size:13px;font-weight:640">' + esc(t("ads.drivers")) + "</h3>" +
          '<div class="mt-2">' + C.barList([
            { label: global.I18n.getLocale() === "ar" ? "الميزانية اليومية" : "Daily budget", value: 42, display: "42%" },
            { label: global.I18n.getLocale() === "ar" ? "أداء آخر ٣٠ يوماً" : "Last 30 days' performance", value: 27, display: "27%" },
            { label: global.I18n.getLocale() === "ar" ? "الموسم" : "Season", value: 18, display: "18%" },
            { label: global.I18n.getLocale() === "ar" ? "جودة نص الإعلان" : "Ad text quality", value: 13, display: "13%" }
          ], { title: t("ads.drivers") }) + "</div>" +
          "</div></div>";
      }

      return head + '<div class="grid grid--1-2">' + form + '<div class="stack">' + resultCard + policyCard + "</div></div>";
    },
    mount: V.mountCharts
  };

  /* ══ AI staff ══════════════════════════════════════════════════════════ */
  V.employees = {
    render: function (s) {
      var st = s.employees;
      var head = pageHead(t("emp.title"), t("emp.subtitle"));

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";
      if (s.demoState === "empty") return head + '<div class="card">' + U.emptyBlock({ icon: "employees" }) + "</div>";

      var cards = '<div class="grid grid--2">' + D.employees.map(function (e) {
        var autonomy = st.autonomy[e.id] || e.autonomy;
        return '<article class="card card--pad stack" style="gap:12px">' +
          '<div class="row" style="gap:12px;flex-wrap:nowrap">' +
          '<span class="tile__logo" style="inline-size:42px;block-size:42px;font-size:19px">' + e.icon + "</span>" +
          '<div style="min-width:0;flex:1 1 auto"><b style="font-size:14.5px">' + esc(tx(e.name)) + "</b>" +
          '<div class="small subtle">' + esc(t(e.roleKey)) + "</div></div>" +
          '<span class="badge" data-tone="' + (autonomy === "auto" ? "success" : autonomy === "approve" ? "info" : "neutral") + '">' +
          esc(t("emp.autonomy." + autonomy)) + "</span></div>" +
          '<p class="small muted">' + esc(tx(e.desc)) + "</p>" +
          '<div class="row" style="gap:24px">' +
          '<div><div class="small subtle">' + esc(t("emp.handled")) + '</div><b class="tnum" style="font-size:17px">' + U.num(e.handled) + "</b></div>" +
          '<div><div class="small subtle">' + esc(t("emp.accuracy")) + '</div><b class="tnum" style="font-size:17px">' + U.pct(e.accuracy, 0) + "</b></div>" +
          "</div>" +
          '<div class="field"><label for="aut-' + e.id + '">' + esc(t("emp.autonomy")) + "</label>" +
          '<select class="select" id="aut-' + e.id + '" data-act="emp-autonomy" data-id="' + e.id + '">' +
          ["suggest", "approve", "auto"].map(function (a) {
            return '<option value="' + a + '"' + (autonomy === a ? " selected" : "") + ">" + esc(t("emp.autonomy." + a)) + "</option>";
          }).join("") + "</select>" +
          '<span class="desc">' + esc(global.I18n.getLocale() === "ar"
            ? "كل موظف ذكي يبدأ عند «يقترح فقط». أنت من يرفع المستوى."
            : "Every AI employee starts at “suggests only”. Raising the level is your decision.") + "</span></div>" +
          '<button class="btn btn--secondary btn--sm" data-act="emp-detail" data-id="' + e.id + '">' + esc(t("emp.activity")) + "</button>" +
          "</article>";
      }).join("") + "</div>";

      var activity = '<div class="card section"><div class="card__head"><h2>' + esc(t("emp.activity")) + "</h2></div>" +
        '<div class="card__body"><div class="progress-steps">' +
        D.employeeActivity.map(function (a, i) {
          var emp = D.employees.filter(function (e) { return e.id === a.who; })[0];
          var tone = a.tone === "warn" ? "warning" : a.tone === "pending" ? "info" : "success";
          return '<div class="step"><div class="step__rail">' +
            '<span class="step__bullet" style="background:var(--' + tone + '-soft);color:var(--' + tone + '-fg)">' + emp.icon + "</span>" +
            (i < D.employeeActivity.length - 1 ? '<span class="step__line"></span>' : "") + "</div>" +
            '<div class="step__body"><b>' + esc(tx(emp.name)) + "</b>" +
            '<p>' + esc(tx(a.text)) + '</p><p class="subtle">' + esc(U.relative(a.minutesAgo)) + "</p></div></div>";
        }).join("") + "</div></div></div>";

      return head + cards + activity;
    }
  };

  /* ══ Connections ═══════════════════════════════════════════════════════ */
  V.integrations = {
    render: function (s) {
      var st = s.integrations;
      var head = pageHead(t("int.title"), t("int.subtitle"));

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var items = D.connectors.map(function (c) {
        var o = st.overrides[c.id];
        return o ? Object.assign({}, c, { status: o, syncMin: o === "connected" ? 0 : c.syncMin }) : c;
      });
      if (s.demoState === "empty") items = [];

      var connected = items.filter(function (c) { return c.status === "connected"; }).length;
      var summary = '<div class="grid grid--3 section">' +
        '<div class="card stat"><span class="stat__label">' + esc(t("int.connected")) + '</span><span class="stat__value">' + connected + " / " + items.length + "</span></div>" +
        '<div class="card stat"><span class="stat__label">' + esc(t("nav.automation")) + '</span><span class="stat__value">' +
        items.filter(function (c) { return c.status === "connected"; }).reduce(function (a, c) { return a + c.unlocks; }, 0) + "</span>" +
        '<span class="stat__foot">' + esc(global.I18n.getLocale() === "ar" ? "أتمتة مفعّلة بهذه الاتصالات" : "automations these connections enable") + "</span></div>" +
        '<div class="card stat"><span class="stat__label">' + esc(t("int.error")) + '</span><span class="stat__value" style="color:var(--danger)">' +
        items.filter(function (c) { return c.status === "error"; }).length + "</span></div>" +
        "</div>";

      if (!items.length) return head + '<div class="card">' + U.emptyBlock({ icon: "integrations" }) + "</div>";

      return head + summary + '<div class="grid grid--3">' + items.map(function (c) {
        var busy = st.connecting === c.id;
        return '<article class="tile">' +
          '<div class="tile__top"><span class="tile__logo">' + c.icon + "</span>" +
          '<div style="min-width:0;flex:1 1 auto"><h3>' + esc(tx(c.name)) + "</h3>" +
          '<p class="small subtle">' + esc(tx(c.cat)) + "</p></div>" + U.statusBadge(c.status) + "</div>" +
          "<p>" + esc(t("int.unlocks", { n: c.unlocks })) + "</p>" +
          (c.status === "connected" ? '<p class="small subtle">' + esc(t("int.lastSync", { when: U.relative(c.syncMin) })) + "</p>" : "") +
          (c.status === "error" ? '<div class="callout" data-tone="danger">' + U.icon("alert", 15) + "<span>" +
            esc(global.I18n.getLocale() === "ar" ? "انتهت صلاحية الإذن. أعد الربط لاستئناف العمل." : "Access expired. Reconnect to resume.") + "</span></div>" : "") +
          '<div class="tile__foot">' +
          (c.status === "connected"
            ? '<button class="btn btn--ghost btn--sm" data-act="int-disconnect" data-id="' + c.id + '">' + esc(t("int.disconnect")) + "</button>"
            : '<button class="btn btn--primary btn--sm" data-act="int-connect" data-id="' + c.id + '"' + (busy ? " disabled" : "") + ">" +
              (busy ? '<span class="spinner"></span>' : U.icon("plus", 14)) +
              esc(c.status === "error" ? t("int.reconnect") : t("int.connect")) + "</button>") +
          "</div></article>";
      }).join("") + "</div>";
    }
  };

  /* ══ Alerts ════════════════════════════════════════════════════════════ */
  V.alerts = {
    render: function (s) {
      var st = s.alerts;
      var head = pageHead(t("alerts.title"), t("alerts.subtitle"),
        '<div class="row">' +
        [["all", t("common.all")], ["open", t("alerts.open")], ["acknowledged", t("alerts.acknowledged")], ["resolved", t("alerts.resolved")]]
          .map(function (f) {
            return '<button class="chip" data-act="alert-filter" data-value="' + f[0] + '" aria-pressed="' + (st.filter === f[0]) + '">' + esc(f[1]) + "</button>";
          }).join("") + "</div>");

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var items = D.alerts.map(function (a) {
        var o = st.overrides[a.id];
        return o ? Object.assign({}, a, { status: o }) : a;
      });
      var list = st.filter === "all" ? items : items.filter(function (a) { return a.status === st.filter; });
      if (s.demoState === "empty") list = [];

      if (!list.length) {
        return head + '<div class="card">' + U.emptyBlock({
          icon: "ok", title: t("alerts.allClear"), body: t("alerts.allClearBody")
        }) + "</div>";
      }

      var order = { critical: 0, high: 1, medium: 2, low: 3 };
      list = list.slice().sort(function (a, b) { return order[a.severity] - order[b.severity]; });

      return head + '<div class="stack">' + list.map(function (a) {
        var tone = a.severity === "critical" ? "danger" : a.severity === "high" ? "warning" : a.severity === "medium" ? "info" : "neutral";
        return '<article class="insight" style="align-items:flex-start">' +
          '<span class="insight__icon" style="background:var(--' + (tone === "neutral" ? "surface-sunken" : tone + "-soft") +
          ');color:var(--' + (tone === "neutral" ? "fg-muted" : tone + "-fg") + ')">' + U.icon("alert", 16) + "</span>" +
          '<div class="insight__body"><div class="row" style="gap:8px">' +
          "<b>" + esc(tx(a.title)) + "</b>" +
          '<span class="badge" data-tone="' + tone + '">' + esc(t("alerts.severity." + a.severity)) + "</span>" +
          U.statusBadge(a.status) +
          '<span class="spacer" style="flex:1 1 auto"></span><span class="small subtle">' + esc(U.relative(a.minutesAgo)) + "</span></div>" +
          "<p>" + esc(tx(a.body)) + "</p>" +
          '<p class="small subtle mt-2">' + esc(tx(a.source)) + "</p>" +
          '<div class="insight__acts">' +
          (a.action ? '<button class="btn btn--secondary btn--sm" data-act="goto" data-route="' + a.route + '">' + esc(tx(a.action)) + "</button>" : "") +
          (a.status === "open" ? '<button class="btn btn--ghost btn--sm" data-act="alert-ack" data-id="' + a.id + '">' + esc(t("alerts.acknowledge")) + "</button>" : "") +
          (a.status !== "resolved" ? '<button class="btn btn--ghost btn--sm" data-act="alert-resolve" data-id="' + a.id + '">' + esc(t("alerts.resolve")) + "</button>" : "") +
          "</div></div></article>";
      }).join("") + "</div>";
    }
  };

  /* ══ AI behaviour ══════════════════════════════════════════════════════ */
  V.prompts = {
    render: function (s) {
      var st = s.prompts;
      var head = pageHead(t("prompts.title"), t("prompts.subtitle"),
        '<span class="badge" data-tone="neutral">' + esc(t("prompts.version", { n: st.version })) + "</span>" +
        '<button class="btn btn--primary btn--sm" data-act="prompts-publish">' + esc(t("prompts.publish")) + "</button>");

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var editor =
        '<div class="card"><div class="card__head"><h2>' + esc(t("prompts.tone")) + "</h2></div>" +
        '<div class="card__body stack" style="gap:16px">' +
        '<div class="field"><label for="tone">' + esc(t("prompts.tone")) + "</label>" +
        '<select class="select" id="tone" data-act="prompts-tone">' +
        [["egyptian", t("prompts.tone.egyptian")], ["formal", t("prompts.tone.formal")], ["english", t("prompts.tone.english")]].map(function (o) {
          return '<option value="' + o[0] + '"' + (st.tone === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>";
        }).join("") + "</select></div>" +

        '<div class="field"><label for="rules">' + esc(t("prompts.rules")) + "</label>" +
        '<textarea class="textarea" id="rules" style="min-block-size:130px" data-act="prompts-rules">' + esc(st.rules) + "</textarea></div>" +

        '<div class="field"><label for="never">' + esc(t("prompts.never")) + "</label>" +
        '<textarea class="textarea" id="never" style="min-block-size:110px" data-act="prompts-never">' + esc(st.never) + "</textarea>" +
        '<span class="desc">' + esc(global.I18n.getLocale() === "ar"
          ? "هذه القيود تُطبَّق دائماً، حتى لو طلب العميل غير ذلك."
          : "These limits always apply, even if a customer asks otherwise.") + "</span></div>" +
        "</div></div>";

      var sampleReply = st.tone === "english"
        ? "Yes, we deliver to Alexandria in 2–3 working days for EGP 60. Delivery is free above EGP 1,000."
        : st.tone === "formal"
          ? "نعم، نقوم بالتوصيل إلى الإسكندرية خلال يومين إلى ثلاثة أيام عمل مقابل ٦٠ جنيهاً، والتوصيل مجاني للطلبات التي تتجاوز ١٠٠٠ جنيه."
          : "أيوه، بنوصّل لإسكندرية في يومين لتلاتة أيام عمل بـ٦٠ جنيه، والتوصيل مجاني فوق ١٠٠٠ جنيه.";

      var preview =
        '<div class="card"><div class="card__head"><h2>' + esc(t("prompts.preview")) + '</h2><div class="spacer"></div>' +
        '<span class="small subtle">' + esc(t("prompts.previewHelp")) + "</span></div>" +
        '<div class="card__body">' +
        '<div class="bubble bubble--in" style="max-inline-size:100%">' +
        esc(global.I18n.getLocale() === "ar" ? "بتوصلوا إسكندرية؟" : "Do you deliver to Alexandria?") + "</div>" +
        '<div class="bubble bubble--out mt-3" style="max-inline-size:100%">' + esc(sampleReply) + "</div>" +
        '<div class="row mt-3" style="gap:6px">' + U.confidence("high", 46) +
        U.citationChip(tx({ en: "Shipping & Delivery", ar: "الشحن والتوصيل" }), 1) + "</div>" +
        "</div></div>";

      var history =
        '<div class="card section"><div class="card__head"><h2>' + esc(t("prompts.history")) + "</h2></div>" +
        '<div class="card__body card__body--flush"><div class="table-wrap"><table class="data"><thead><tr>' +
        "<th>" + esc(t("prompts.version", { n: "" }).replace(/\s*$/, "")) + "</th>" +
        "<th>" + esc(global.I18n.getLocale() === "ar" ? "التغيير" : "Change") + "</th>" +
        "<th>" + esc(global.I18n.getLocale() === "ar" ? "بواسطة" : "By") + "</th>" +
        "<th>" + esc(global.I18n.getLocale() === "ar" ? "متى" : "When") + "</th></tr></thead><tbody>" +
        [[st.version, { en: "Current", ar: "الحالي" }, "Ahmed Ashraf", 0],
         [st.version - 1, { en: "Added instalment refusal wording", ar: "أضاف صياغة رفض التقسيط" }, "Nour Hassan", 2880],
         [st.version - 2, { en: "Switched to Egyptian dialect", ar: "التحويل للهجة المصرية" }, "Ahmed Ashraf", 12960]
        ].filter(function (r) { return r[0] > 0; }).map(function (r) {
          return "<tr><td>" + esc(t("prompts.version", { n: r[0] })) + "</td><td>" + esc(tx(r[1])) + "</td><td>" + esc(r[2]) +
            '</td><td class="subtle">' + esc(U.relative(r[3])) + "</td></tr>";
        }).join("") + "</tbody></table></div></div></div>";

      return head + '<div class="grid grid--2">' + editor + preview + "</div>" + history;
    }
  };

  /* ══ Settings ══════════════════════════════════════════════════════════ */
  V.settings = {
    render: function (s) {
      var st = s.settings;
      var tabs = [["company", t("settings.tab.company")], ["branding", t("settings.tab.branding")],
                  ["localisation", t("settings.tab.localisation")], ["team", t("settings.tab.team")],
                  ["billing", t("settings.tab.billing")], ["security", t("settings.tab.security")]];

      var head = pageHead(t("settings.title"), t("settings.subtitle"),
        '<button class="btn btn--primary btn--sm" data-act="settings-save">' + esc(t("common.save")) + "</button>");

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var tabsHtml = '<div class="tabs" role="tablist">' + tabs.map(function (x) {
        return '<button role="tab" data-act="settings-tab" data-value="' + x[0] + '" aria-selected="' + (st.tab === x[0]) + '">' + esc(x[1]) + "</button>";
      }).join("") + "</div>";

      var panel = "";
      if (st.tab === "company") {
        panel = '<div class="grid grid--2" style="gap:16px">' +
          '<div class="field"><label for="s-name">' + esc(t("settings.companyName")) + '</label><input class="input" id="s-name" value="' + esc(tx(s.org.name)) + '"></div>' +
          '<div class="field"><label for="s-ind">' + esc(t("settings.industry")) + '</label><input class="input" id="s-ind" value="' + esc(tx(s.org.industry)) + '"></div>' +
          '<div class="field"><label for="s-tz">' + esc(t("settings.timezone")) + '</label><select class="select" id="s-tz"><option>Africa/Cairo</option><option>Asia/Riyadh</option><option>Asia/Dubai</option></select></div>' +
          '<div class="field"><label for="s-cur">' + esc(t("settings.currency")) + '</label><select class="select" id="s-cur"><option>EGP — ' +
          esc(global.I18n.getLocale() === "ar" ? "جنيه مصري" : "Egyptian Pound") + "</option><option>USD</option><option>SAR</option></select></div>" +
          "</div>" +
          '<div class="callout mt-4">' + U.icon("shield", 16) + "<span>" + esc(t("settings.dataResidency")) + ": " +
          esc(global.I18n.getLocale() === "ar" ? "مصر — لا تغادر بياناتك البلد." : "Egypt — your data never leaves the country.") + "</span></div>";
      } else if (st.tab === "branding") {
        panel = '<div class="grid grid--2" style="gap:16px">' +
          '<div class="field"><label for="s-colour">' + esc(t("settings.primaryColour")) + "</label>" +
          '<div class="row" style="gap:10px">' +
          ["#3b6fd4", "#0e9488", "#7c3aed", "#d97706", "#dc2626"].map(function (c) {
            return '<button class="icon-btn" data-act="brand-colour" data-value="' + c + '" style="background:' + c +
              ';border:2px solid ' + (st.brand === c ? "var(--fg)" : "transparent") + '" aria-label="' + c + '"></button>';
          }).join("") + "</div>" +
          '<span class="desc">' + U.icon("check", 13) + " " + esc(t("settings.contrastOk")) + "</span></div>" +
          '<div class="field"><label>' + esc(global.I18n.getLocale() === "ar" ? "معاينة" : "Preview") + "</label>" +
          '<div class="card card--pad" style="background:var(--surface-sunken)">' +
          '<button class="btn btn--primary btn--sm" style="background:' + st.brand + ';color:#fff">' +
          esc(global.I18n.getLocale() === "ar" ? "زر أساسي" : "Primary button") + "</button>" +
          '<p class="small muted mt-2">' + esc(global.I18n.getLocale() === "ar"
            ? "نتحقق من التباين عند الحفظ. لو اللون غير مقروء نقترح بديلاً."
            : "Contrast is validated on save. If a colour is unreadable we suggest an accessible pairing.") + "</p></div></div>" +
          "</div>";
      } else if (st.tab === "localisation") {
        panel = '<div class="grid grid--2" style="gap:16px">' +
          '<div class="field"><label for="s-loc">' + esc(t("locale.label")) + "</label>" +
          '<select class="select" id="s-loc" data-act="set-locale-select"><option value="en"' + (s.locale === "en" ? " selected" : "") +
          '>English</option><option value="ar"' + (s.locale === "ar" ? " selected" : "") + ">العربية</option></select></div>" +
          '<div class="field"><label for="s-num">' + esc(t("settings.numerals")) + "</label>" +
          '<select class="select" id="s-num"><option>' + esc(t("settings.numerals.western")) + "</option><option>" + esc(t("settings.numerals.eastern")) + "</option></select>" +
          '<span class="desc">' + esc(global.I18n.getLocale() === "ar"
            ? "الأرقام الغربية هي العرف في الأعمال المصرية، وهي أسهل قراءة في الجداول."
            : "Western numerals are the Egyptian business norm and scan better in dense tables.") + "</span></div>" +
          '<div class="field"><label>' + esc(t("theme.label")) + "</label>" +
          '<div class="segmented"><button data-act="set-theme" data-value="light" aria-pressed="' + (s.theme === "light") + '">' + esc(t("theme.light")) + "</button>" +
          '<button data-act="set-theme" data-value="dark" aria-pressed="' + (s.theme === "dark") + '">' + esc(t("theme.dark")) + "</button></div></div>" +
          "</div>";
      } else if (st.tab === "team") {
        panel = '<div class="row" style="justify-content:flex-end;margin-block-end:12px">' +
          '<button class="btn btn--secondary btn--sm" data-act="invite">' + U.icon("plus", 15) + esc(t("settings.invite")) + "</button></div>" +
          '<div class="table-wrap"><table class="data"><thead><tr><th>' + esc(t("crm.name")) + "</th><th>" + esc(t("settings.role")) +
          "</th><th>" + esc(t("settings.lastActive")) + "</th><th></th></tr></thead><tbody>" +
          D.team.map(function (m) {
            return '<tr><td><div class="cellname"><span class="avatar" style="inline-size:26px;block-size:26px;font-size:10px">' + esc(m.initials) + "</span>" +
              "<span><b>" + esc(tx(m.name)) + "</b><small>" + esc(m.email) + "</small></span></div></td>" +
              '<td><span class="badge" data-tone="neutral">' + esc(tx(m.role)) + "</span></td>" +
              '<td class="subtle">' + esc(U.relative(m.lastActiveMin)) + "</td>" +
              '<td class="num"><button class="btn btn--ghost btn--sm" data-act="member-menu">⋯</button></td></tr>';
          }).join("") + "</tbody></table></div>";
      } else if (st.tab === "billing") {
        panel = '<div class="grid grid--2" style="gap:16px">' +
          '<div class="card card--pad"><div class="small muted">' + esc(t("settings.plan")) + "</div>" +
          '<div class="row" style="gap:10px;margin-block-start:6px"><b style="font-size:22px">' + esc(s.org.plan) + "</b>" +
          '<span class="badge" data-tone="success">' + esc(global.I18n.getLocale() === "ar" ? "نشط" : "Active") + "</span></div>" +
          '<p class="small muted mt-2">' + esc(t("settings.seats", { used: 5, total: 15 })) + "</p>" +
          '<div class="goal-bar mt-2"><i style="inline-size:33%"></i></div></div>' +
          '<div class="card card--pad"><div class="small muted">' + esc(global.I18n.getLocale() === "ar" ? "الفاتورة القادمة" : "Next invoice") + "</div>" +
          '<div class="row" style="gap:10px;margin-block-start:6px"><b style="font-size:22px">' + U.money(1200000) + "</b></div>" +
          '<p class="small muted mt-2">1 ' + esc(U.monthLabel(new Date(Date.UTC(2026, 8, 1)))) + " 2026</p>" +
          '<button class="btn btn--secondary btn--sm mt-3" data-act="billing-manage">' + U.icon("card", 15) +
          esc(global.I18n.getLocale() === "ar" ? "إدارة الدفع" : "Manage payment") + "</button></div>" +
          "</div>";
      } else {
        panel = '<div class="stack" style="gap:16px">' +
          '<div class="row" style="justify-content:space-between;padding:14px;border:1px solid var(--border);border-radius:var(--radius-md)">' +
          '<div style="min-width:0"><b>' + esc(t("settings.twoFactor")) + '</b><p class="small muted">' + esc(t("settings.twoFactorHelp")) + "</p></div>" +
          '<button class="switch" role="switch" aria-checked="' + st.twoFactor + '" data-act="toggle-2fa" aria-label="' + esc(t("settings.twoFactor")) + '"></button></div>' +
          '<div class="card card--pad"><b>' + esc(t("settings.sessions")) + "</b>" +
          '<div class="mt-3 stack" style="gap:8px">' +
          [["Chrome · Windows", "Cairo, EG", 0], ["Safari · iPhone", "Cairo, EG", 180], ["Edge · Windows", "Giza, EG", 4320]].map(function (r) {
            return '<div class="row" style="justify-content:space-between"><span>' + esc(r[0]) + '</span><span class="small subtle">' +
              esc(r[1]) + " · " + esc(U.relative(r[2])) + "</span></div>";
          }).join("") + "</div></div>" +
          '<div class="callout">' + U.icon("lock", 16) + "<span>" +
          esc(global.I18n.getLocale() === "ar"
            ? "كل تغيير في الإعدادات يُسجَّل في سجل نشاط لا يمكن تعديله أو حذفه."
            : "Every settings change is written to an activity record that cannot be edited or deleted.") + "</span></div>" +
          "</div>";
      }

      return head + '<div class="card">' + tabsHtml + '<div class="card__body">' + panel + "</div></div>";
    }
  };

  /* ══ System health ═════════════════════════════════════════════════════ */
  V.health = {
    render: function (s) {
      var head = pageHead(t("health.title"), t("health.subtitle"),
        '<span class="badge" data-tone="success"><span class="dot dot--live"></span>' + esc(t("connection.live")) + "</span>" +
        '<button class="btn btn--secondary btn--sm" data-act="refresh">' + U.icon("refresh", 15) + esc(t("common.refresh")) + "</button>");

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") {
        return head + '<div class="card">' + U.errorBlock({
          title: global.I18n.getLocale() === "ar" ? "تعذّر تحميل حالة النظام" : "Could not load system health",
          body: global.I18n.getLocale() === "ar"
            ? "خدمة الفحص نفسها غير متاحة، وهذا يعني عادةً أن التطبيق متوقف."
            : "The health service itself is unreachable. That usually means the application is down."
        }) + "</div>";
      }

      var comps = D.healthComponents;
      var down = comps.filter(function (c) { return c.status === "down" && c.critical; }).length;
      var degraded = comps.filter(function (c) { return c.status === "degraded" || c.status === "down"; }).length;
      var overall = down ? "down" : degraded ? "degraded" : "ok";
      var score = Math.round((comps.filter(function (c) { return c.status === "ok"; }).length / comps.length) * 100);

      var banner = '<div class="card card--pad section" style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">' +
        C.ring({ value: score, display: String(score), caption: t("health.statusOk"), size: 96, ariaLabel: t("health.title") }) +
        '<div style="flex:1 1 260px;min-width:0">' +
        '<b style="font-size:17px">' + esc(t("health." + (overall === "ok" ? "overallOk" : overall === "degraded" ? "overallDegraded" : "overallDown"))) + "</b>" +
        '<p class="small muted mt-2">' + esc(t("health.lastChecked", { time: U.relative(0) })) + "</p>" +
        '<p class="small subtle mt-2">' + esc(t("health.notConfiguredNote")) + "</p></div>" +
        '<div class="row" style="gap:20px">' +
        [["ok", t("health.statusOk")], ["degraded", t("health.statusDegraded")], ["down", t("health.statusDown")], ["not_configured", t("health.statusNotConfigured")]]
          .map(function (x) {
            var n = comps.filter(function (c) { return c.status === x[0]; }).length;
            return '<div style="text-align:center"><b class="tnum" style="font-size:20px">' + n + "</b>" +
              '<div class="small subtle row" style="gap:5px;justify-content:center"><span class="status-dot" data-s="' + x[0] + '"></span>' + esc(x[1]) + "</div></div>";
          }).join("") + "</div></div>";

      var cats = ["platform", "data", "processing", "external"];
      var sections = cats.map(function (cat) {
        var inCat = comps.filter(function (c) { return c.category === cat; });
        if (!inCat.length) return "";
        return '<div class="card section"><div class="card__head"><h2>' + esc(t("health.category" + cat.charAt(0).toUpperCase() + cat.slice(1))) + "</h2>" +
          '<div class="spacer"></div><span class="small subtle">' + inCat.length + "</span></div>" +
          '<div class="card__body"><div class="health-grid">' + inCat.map(function (c) {
            var label = D.healthLabels[c.key] ? tx(D.healthLabels[c.key]) : c.labelKey;
            var statusText = t("health.status" + (c.status === "ok" ? "Ok" : c.status === "degraded" ? "Degraded" : c.status === "down" ? "Down" : "NotConfigured"));
            return '<div class="health-item"><span class="status-dot" data-s="' + c.status + '"></span>' +
              '<div class="meta"><b>' + esc(label) + "</b><span>" + esc(statusText) +
              (c.status !== "not_configured" ? " · " + esc(t("health.responseTime")) + " " + c.latency_ms + "ms" : "") + "</span></div>" +
              (c.critical ? '<span class="badge" data-tone="neutral">' + esc(global.I18n.getLocale() === "ar" ? "حرج" : "Critical") + "</span>" : "") +
              "</div>";
          }).join("") + "</div></div></div>";
      }).join("");

      var uptime = '<div class="card section"><div class="card__head"><h2>' + esc(t("health.uptime")) + "</h2></div>" +
        '<div class="card__body">' + C.barList(comps.filter(function (c) { return c.uptime !== null; }).map(function (c) {
          return {
            label: D.healthLabels[c.key] ? tx(D.healthLabels[c.key]) : c.key,
            value: c.uptime, display: c.uptime.toFixed(2) + "%",
            colour: c.uptime >= 99.9 ? "var(--success)" : c.uptime >= 99 ? "var(--warning)" : "var(--danger)"
          };
        }), { title: t("health.uptime") }) + "</div></div>";

      return head + banner + sections + uptime;
    }
  };
})(window);
