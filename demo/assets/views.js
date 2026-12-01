/* ── Views, part 1 ────────────────────────────────────────────────────────────
   Dashboard · Analytics · Insights · Conversations · Customers · Assistant

   Each view is `{ render(state) -> html, mount?(root, state) }`. Rendering is
   pure string building; anything interactive is wired by `data-act` delegation
   in app.js, so re-rendering a view never leaks a listener.
   ─────────────────────────────────────────────────────────────────────────── */
(function (global) {
  "use strict";

  var t = global.I18n.t;
  var U = global.UI, C = global.Charts, D = global.Demo;
  var esc = U.esc, tx = U.tx;

  /* Line charts need their config at hover time; keep it beside the DOM id. */
  var lineRegistry = {};
  function line(cfg) {
    var html = C.lineChart(cfg);
    var m = html.match(/data-id="(chart-\d+)"/);
    if (m) lineRegistry[m[1]] = cfg;
    return html;
  }
  function mountCharts(root) { C.mountLineCharts(root, lineRegistry); }

  var V = {
    line: line,
    mountCharts: mountCharts,
    registry: lineRegistry
  };

  /* ── Shared building blocks ────────────────────────────────────────────── */

  function pageHead(title, subtitle, actions) {
    return '<div class="page-head"><div class="page-head__text">' +
      "<h1>" + esc(title) + "</h1>" +
      (subtitle ? "<p>" + esc(subtitle) + "</p>" : "") +
      '</div><div class="page-head__actions">' + (actions || "") + "</div></div>";
  }
  V.pageHead = pageHead;

  function rangeControls(state, opts) {
    opts = opts || {};
    var ranges = [7, 30, 90, 365];
    var html = '<select class="select" style="inline-size:auto" data-act="set-range" aria-label="' + esc(t("common.filter")) + '">';
    ranges.forEach(function (r) {
      html += '<option value="' + r + '"' + (state.range === r ? " selected" : "") + ">" + esc(t("range." + r)) + "</option>";
    });
    html += "</select>";
    if (opts.compare) {
      html += '<select class="select" style="inline-size:auto" data-act="set-compare" aria-label="' + esc(t("compare.prev")) + '">';
      [["prev", "compare.prev"], ["year", "compare.year"], ["none", "compare.none"]].forEach(function (c) {
        html += '<option value="' + c[0] + '"' + (state.compare === c[0] ? " selected" : "") + ">" + esc(t(c[1])) + "</option>";
      });
      html += "</select>";
    }
    return html;
  }
  V.rangeControls = rangeControls;

  /** Aggregate a daily series to the requested grain so a 365-day view is not
   *  365 unreadable points. */
  function bucket(daily, grain) {
    if (grain === "day") return daily.map(function (p) { return { date: p.date, value: p.value }; });
    var size = grain === "week" ? 7 : 30;
    var out = [];
    for (var i = 0; i < daily.length; i += size) {
      var chunk = daily.slice(i, i + size);
      out.push({
        date: chunk[chunk.length - 1].date,
        value: chunk.reduce(function (a, p) { return a + p.value; }, 0)
      });
    }
    return out;
  }
  V.bucket = bucket;

  function labelsFor(points, grain) {
    return points.map(function (p) { return grain === "month" ? U.monthLabel(p.date) : U.shortDate(p.date); });
  }
  V.labelsFor = labelsFor;

  function grainFor(range) { return range <= 30 ? "day" : range <= 90 ? "week" : "month"; }
  V.grainFor = grainFor;

  function periodTotals(seriesData, range) {
    var cur = D.slice(seriesData, range);
    // Clamped at zero: a negative start index makes `slice` count from the end
    // and silently return the wrong window rather than an empty one.
    var prevStart = Math.max(0, seriesData.length - range * 2);
    var prev = seriesData.slice(prevStart, seriesData.length - range);
    var curSum = D.sum(cur, "value");
    var prevSum = D.sum(prev, "value");
    // No prior period means no comparison — reporting one would be a fabricated
    // number, which is the one thing this product does not do.
    var change = prev.length < range || prevSum === 0
      ? 0
      : ((curSum - prevSum) / prevSum) * 100;
    return { cur: curSum, prev: prevSum, change: change, comparable: prev.length >= range && prevSum > 0, points: cur };
  }
  V.periodTotals = periodTotals;

  function statCard(cfg) {
    return '<div class="card stat">' +
      '<span class="stat__label">' + esc(cfg.label) + "</span>" +
      '<span class="stat__value">' + esc(cfg.value) + "</span>" +
      '<div class="stat__row">' + U.delta(cfg.change, { lowerBetter: cfg.lowerBetter }) +
      '<span class="stat__foot">' + esc(t("kpi.vsPrev")) + "</span>" +
      '<span style="margin-inline-start:auto">' + C.sparkline(cfg.spark, { colour: cfg.colour, rtl: cfg.rtl }) + "</span>" +
      "</div>" +
      (cfg.goal !== undefined
        ? '<div class="goal-bar"><i style="inline-size:' + Math.min(100, cfg.goal) + '%"></i></div>' +
          '<span class="stat__foot">' + esc(t("kpi.goal", { pct: Math.round(cfg.goal) })) + "</span>"
        : "") +
      "</div>";
  }
  V.statCard = statCard;

  function ringCard(label, value, display, caption) {
    return '<div class="card stat" style="align-items:center;text-align:center">' +
      '<span class="stat__label" style="justify-content:center">' + esc(label) + "</span>" +
      C.ring({ value: value, display: display, caption: caption, ariaLabel: label }) +
      "</div>";
  }
  V.ringCard = ringCard;

  function insightCard(ins, compact) {
    var toneIcon = ins.tone === "success" ? "trend" : ins.tone === "warning" ? "alert" : "info";
    var bg = ins.tone === "success" ? "var(--success-soft)" : ins.tone === "warning" ? "var(--warning-soft)" : "var(--info-soft)";
    var fg = ins.tone === "success" ? "var(--success-fg)" : ins.tone === "warning" ? "var(--warning-fg)" : "var(--info-fg)";
    return '<article class="insight" data-insight="' + ins.id + '">' +
      '<span class="insight__icon" style="background:' + bg + ";color:" + fg + '">' + U.icon(toneIcon, 16) + "</span>" +
      '<div class="insight__body"><b>' + esc(tx(ins.title)) + "</b>" +
      "<p>" + esc(tx(ins.body)) + "</p>" +
      (compact ? "" :
        '<p class="small subtle mt-2">' + esc(t("insight.basedOn", {
          n: U.num(ins.evidence.records), from: ins.evidence.from, to: ins.evidence.to
        })) + "</p>") +
      '<div class="insight__acts">' +
      '<button class="btn btn--secondary btn--sm" data-act="insight-evidence" data-id="' + ins.id + '">' +
      U.icon("search", 14) + esc(t("insight.evidence")) + "</button>" +
      (ins.id === "ins_2"
        ? '<button class="btn btn--ghost btn--sm" data-act="goto" data-route="#/knowledge">' + esc(t("insight.addKnowledge")) + "</button>"
        : "") +
      '<button class="btn btn--ghost btn--sm" data-act="insight-dismiss" data-id="' + ins.id + '">' + esc(t("common.dismiss")) + "</button>" +
      "</div></div></article>";
  }
  V.insightCard = insightCard;

  /* ══ Dashboard ═════════════════════════════════════════════════════════ */
  V.dashboard = {
    render: function (s) {
      var st = s.dashboard;
      if (s.demoState === "loading") return pageHead(t("nav.dashboard"), "") + U.loadingBlock("stats") + '<div class="section">' + U.loadingBlock("chart") + "</div>";
      if (s.demoState === "error") return pageHead(t("nav.dashboard"), "") + '<div class="card">' + U.errorBlock({}) + "</div>";

      var org = tx(s.org.name);
      var head = pageHead(
        t("dash.greeting", { name: tx(D.user.name) }),
        t("dash.subtitle", { org: org }),
        rangeControls(st, { compare: true }) +
        '<button class="btn btn--secondary btn--sm" data-act="export">' + U.icon("download", 15) + esc(t("common.export")) + "</button>"
      );

      if (s.demoState === "empty") {
        return head + '<div class="card">' + U.emptyBlock({
          icon: "grid",
          title: t("errors.emptyTitle"),
          body: t("dash.subtitle", { org: org }) + " " + t("errors.emptyDescription"),
          action: "goto-integrations",
          actionLabel: t("nav.integrations")
        }) + "</div>";
      }

      var range = st.range;
      var rev = periodTotals(D.metrics.revenue, range);
      var lead = periodTotals(D.metrics.leads, range);
      var msg = periodTotals(D.metrics.messages, range);
      var ord = periodTotals(D.metrics.orders, range);
      var conv = (ord.cur / Math.max(1, lead.cur)) * 100;
      var convPrev = (ord.prev / Math.max(1, lead.prev)) * 100;

      var rtl = s.locale === "ar";
      var sparkOf = function (p) { return p.points.slice(-14).map(function (x) { return x.value; }); };

      var stats = '<div class="grid grid--4">' +
        statCard({ label: t("kpi.revenue"), value: U.money(rev.cur * 100, { compact: true }), change: rev.change, spark: sparkOf(rev), colour: "var(--chart-1)", goal: 96, rtl: rtl }) +
        statCard({ label: t("kpi.leads"), value: U.num(lead.cur), change: lead.change, spark: sparkOf(lead), colour: "var(--chart-2)", rtl: rtl }) +
        statCard({ label: t("kpi.messages"), value: U.num(msg.cur), change: msg.change, spark: sparkOf(msg), colour: "var(--chart-6)", rtl: rtl }) +
        statCard({ label: t("kpi.conversion"), value: U.pct(conv), change: ((conv - convPrev) / convPrev) * 100, spark: sparkOf(ord), colour: "var(--chart-4)", rtl: rtl }) +
        "</div>";

      var rings = '<div class="grid grid--4 section">' +
        ringCard(t("kpi.happiness"), 88, "4.4", "/ 5") +
        ringCard(t("kpi.automationHealth"), 94, "94", t("health.statusOk")) +
        ringCard(t("kpi.aiHealth"), 88, "88", t("health.statusOk")) +
        ringCard(t("kpi.growth"), 74, "17%", t("kpi.vsPrev")) +
        "</div>";

      var grain = grainFor(range);
      var revPts = bucket(rev.points, grain);
      var leadPts = bucket(lead.points, grain);
      var prevRevPts = bucket(D.metrics.revenue.slice(D.metrics.revenue.length - range * 2, D.metrics.revenue.length - range), grain);

      var seriesList = [
        { key: "revenue", label: t("kpi.revenue"), values: revPts.map(function (p) { return p.value; }), colour: "var(--chart-1)", fill: true, format: function (v) { return U.money(v * 100, { compact: true }); } },
        { key: "leads", label: t("kpi.leads"), values: leadPts.map(function (p) { return p.value; }), colour: "var(--chart-2)", axis: "right", format: U.num }
      ];
      if (st.compare !== "none") {
        seriesList.push({
          key: "prev", label: t("compare.prev"), dashed: true,
          values: prevRevPts.map(function (p) { return p.value; }),
          colour: "var(--chart-1)", format: function (v) { return U.money(v * 100, { compact: true }); }
        });
      }

      var mainChart =
        '<div class="card"><div class="card__head"><h2>' + esc(t("chart.revenueLeads")) + "</h2>" +
        '<div class="spacer"></div><div class="legend">' +
        seriesList.map(function (sr) {
          return '<button data-act="toggle-series" data-key="' + sr.key + '" aria-pressed="true">' +
            '<span class="sw" style="background:' + sr.colour + '"></span>' + esc(sr.label) + "</button>";
        }).join("") +
        '</div></div><div class="card__body">' +
        line({
          series: seriesList.filter(function (sr) { return st.hidden.indexOf(sr.key) === -1; }),
          labels: labelsFor(revPts, grain), rtl: rtl, height: 250,
          title: t("chart.revenueLeads"), xLabel: t("range." + range)
        }) +
        "</div></div>";

      var insightsPanel =
        '<div class="card"><div class="card__head"><h2>' + U.icon("sparkle", 16) + " " + esc(t("chart.noticed")) + "</h2>" +
        '<div class="spacer"></div><button class="btn btn--ghost btn--sm" data-act="goto" data-route="#/insights">' + esc(t("common.viewAll")) + "</button></div>" +
        '<div class="card__body stack" style="gap:10px">' +
        D.insights.filter(function (i) { return s.dismissed.indexOf(i.id) === -1; }).slice(0, 3).map(function (i) { return insightCard(i, true); }).join("") +
        (D.insights.filter(function (i) { return s.dismissed.indexOf(i.id) === -1; }).length === 0
          ? U.emptyBlock({ icon: "sparkle", title: t("errors.emptyTitle"), body: t("errors.emptyDescription") }) : "") +
        "</div></div>";

      var channelDonut =
        '<div class="card"><div class="card__head"><h2>' + esc(t("chart.channels")) + '</h2></div>' +
        '<div class="card__body" style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">' +
        C.donut({
          slices: D.channels.map(function (c) { return { label: tx(c.name), value: c.share, colour: c.colour }; }),
          centreValue: U.num(msg.cur), centreLabel: t("kpi.messages"), title: t("chart.channels"),
          ariaLabel: t("chart.channels")
        }) +
        '<div style="flex:1 1 160px;min-width:0">' +
        D.channels.map(function (c) {
          return '<div class="row" style="justify-content:space-between;padding-block:5px">' +
            '<span class="row" style="gap:7px"><span class="dot" style="background:' + c.colour + '"></span>' + esc(tx(c.name)) + "</span>" +
            '<b class="tnum">' + U.pct(c.share, 0) + "</b></div>";
        }).join("") +
        "</div></div></div>";

      var funnelCard =
        '<div class="card"><div class="card__head"><h2>' + esc(t("chart.funnel")) + '</h2><div class="spacer"></div>' +
        '<button class="btn btn--ghost btn--sm" data-act="goto" data-route="#/crm">' + esc(t("common.details")) + "</button></div>" +
        '<div class="card__body">' +
        C.funnel(D.funnel.map(function (f) { return { label: t(f.labelKey), count: f.count }; }), { title: t("chart.funnel"), ariaLabel: t("chart.funnel") }) +
        "</div></div>";

      return head + stats + rings +
        '<div class="grid grid--2-1 section">' + mainChart + insightsPanel + "</div>" +
        '<div class="grid grid--2 section">' + channelDonut + funnelCard + "</div>";
    },
    mount: mountCharts
  };

  /* ══ Analytics ═════════════════════════════════════════════════════════ */
  V.analytics = {
    render: function (s) {
      var st = s.analytics;
      if (s.demoState === "loading") return pageHead(t("analytics.title"), t("analytics.subtitle")) + U.loadingBlock("chart");
      if (s.demoState === "error") return pageHead(t("analytics.title"), t("analytics.subtitle")) + '<div class="card">' + U.errorBlock({}) + "</div>";

      var head = pageHead(t("analytics.title"), t("analytics.subtitle"),
        '<div class="segmented" role="group" aria-label="' + esc(t("common.filter")) + '">' +
        ["day", "week", "month"].map(function (g) {
          return '<button data-act="set-grain" data-grain="' + g + '" aria-pressed="' + (st.grain === g) + '">' + esc(t("grain." + g)) + "</button>";
        }).join("") + "</div>" +
        rangeControls(st, { compare: true }) +
        '<button class="btn btn--secondary btn--sm" data-act="export">' + U.icon("download", 15) + esc(t("common.export")) + "</button>");

      if (s.demoState === "empty") {
        return head + '<div class="card">' + U.emptyBlock({ icon: "analytics", title: t("chart.noData"), body: t("errors.emptyDescription") }) + "</div>";
      }

      var rtl = s.locale === "ar";
      var range = st.range;
      var rev = periodTotals(D.metrics.revenue, range);
      var lead = periodTotals(D.metrics.leads, range);
      var msg = periodTotals(D.metrics.messages, range);
      var ord = periodTotals(D.metrics.orders, range);
      var reply = periodTotals(D.metrics.replyMin, range);

      var strip = '<div class="card card--pad section" style="display:flex;gap:26px;flex-wrap:wrap">' +
        [[t("kpi.messages"), U.num(msg.cur), msg.change, false],
         [t("kpi.revenue"), U.money(rev.cur * 100, { compact: true }), rev.change, false],
         [t("kpi.leads"), U.num(lead.cur), lead.change, false],
         [t("kpi.conversion"), U.pct((ord.cur / Math.max(1, lead.cur)) * 100), 2.1, false],
         [t("support.firstReply"), Math.round(reply.cur / range) + "m", reply.change, true]
        ].map(function (r) {
          return '<div style="min-width:0"><div class="small muted">' + esc(r[0]) + "</div>" +
            '<div class="row" style="gap:8px;margin-block-start:2px"><b style="font-size:19px" class="tnum">' + esc(r[1]) + "</b>" +
            U.delta(r[2], { lowerBetter: r[3] }) + "</div></div>";
        }).join("") + "</div>";

      var grain = st.grain;
      var revPts = bucket(rev.points, grain);
      var msgPts = bucket(msg.points, grain);
      var leadPts = bucket(lead.points, grain);
      var all = [
        { key: "revenue", label: t("kpi.revenue"), values: revPts.map(function (p) { return p.value; }), colour: "var(--chart-1)", fill: true, format: function (v) { return U.money(v * 100, { compact: true }); } },
        { key: "messages", label: t("kpi.messages"), values: msgPts.map(function (p) { return p.value; }), colour: "var(--chart-2)", axis: "right", format: U.num },
        { key: "leads", label: t("kpi.leads"), values: leadPts.map(function (p) { return p.value; }), colour: "var(--chart-4)", axis: "right", format: U.num }
      ];

      var mainChart =
        '<div class="card section"><div class="card__head"><h2>' + esc(t("analytics.title")) + "</h2>" +
        '<div class="spacer"></div><div class="legend" aria-label="' + esc(t("analytics.seriesToggle")) + '">' +
        all.map(function (sr) {
          var on = st.hidden.indexOf(sr.key) === -1;
          return '<button data-act="toggle-series" data-key="' + sr.key + '" aria-pressed="' + on + '">' +
            '<span class="sw" style="background:' + sr.colour + '"></span>' + esc(sr.label) + "</button>";
        }).join("") + "</div></div>" +
        '<div class="card__body">' +
        line({
          series: all.filter(function (sr) { return st.hidden.indexOf(sr.key) === -1; }),
          labels: labelsFor(revPts, grain), rtl: rtl, height: 280, title: t("analytics.title")
        }) + "</div></div>";

      // Response time by hour — Africa/Cairo. The evening spike is the point.
      var hours = [];
      var hourVals = [];
      var rnd = D.mulberry32(4242);
      for (var hI = 0; hI < 24; hI++) {
        hours.push(String(hI).padStart(2, "0"));
        var base = hI >= 20 || hI < 2 ? 38 : hI >= 9 && hI <= 17 ? 6 : 14;
        hourVals.push(Math.round(base * (0.85 + rnd() * 0.3)));
      }

      var byHour =
        '<div class="card"><div class="card__head"><h2>' + esc(t("chart.responseByHour")) + '</h2>' +
        '<div class="spacer"></div><span class="small subtle">Africa/Cairo</span></div>' +
        '<div class="card__body">' +
        C.barChart({
          values: hourVals, labels: hours, rtl: rtl, height: 170, title: t("chart.responseByHour"),
          format: function (v) { return v + " min"; },
          colourAt: function (i, v) { return v >= 30 ? "var(--danger)" : v >= 15 ? "var(--warning)" : "var(--chart-2)"; }
        }) +
        '<div class="callout mt-3" data-tone="warning">' + U.icon("alert", 15) +
        "<span>" + esc(global.I18n.getLocale() === "ar"
          ? "الفترة ٢٠:٠٠–٢٣:٠٠ متوسطها ٤١ دقيقة — ستة أضعاف نهارك."
          : "20:00–23:00 averages 41 minutes — six times your daytime.") + "</span></div>" +
        "</div></div>";

      var topQuestions =
        '<div class="card"><div class="card__head"><h2>' + esc(t("chart.topQuestions")) + "</h2></div>" +
        '<div class="card__body card__body--flush"><div class="table-wrap"><table class="data"><thead><tr>' +
        "<th>" + esc(global.I18n.getLocale() === "ar" ? "السؤال" : "Question") + "</th>" +
        '<th class="num">' + esc(global.I18n.getLocale() === "ar" ? "مرة" : "Times") + "</th>" +
        "<th></th></tr></thead><tbody>" +
        D.questions.map(function (q) {
          var mark = q.answered === "yes" ? '<span class="badge" data-tone="success">✓</span>'
            : q.answered === "partial" ? '<span class="badge" data-tone="warning">⚠</span>'
            : '<span class="badge" data-tone="danger">✕</span>';
          return "<tr><td>" + esc(tx(q.q)) + '</td><td class="num tnum">' + U.num(q.count) + "</td><td>" + mark + "</td></tr>";
        }).join("") + "</tbody></table></div></div></div>";

      var topProducts =
        '<div class="card"><div class="card__head"><h2>' + esc(t("chart.topProducts")) + "</h2></div>" +
        '<div class="card__body">' +
        C.barList(D.products.map(function (p) {
          return { label: tx(p.name), value: p.revenue, display: U.money(p.revenue, { compact: true }) };
        }), { title: t("chart.topProducts") }) + "</div></div>";

      var campaignsCard =
        '<div class="card"><div class="card__head"><h2>' + esc(t("chart.campaigns")) + '</h2><div class="spacer"></div>' +
        '<button class="btn btn--ghost btn--sm" data-act="goto" data-route="#/ads">' + esc(t("nav.adsPredictor")) + "</button></div>" +
        '<div class="card__body card__body--flush"><div class="table-wrap"><table class="data"><thead><tr>' +
        "<th>" + esc(global.I18n.getLocale() === "ar" ? "الحملة" : "Campaign") + "</th>" +
        '<th class="num">' + esc(global.I18n.getLocale() === "ar" ? "الإنفاق" : "Spend") + "</th>" +
        '<th class="num">' + esc(t("ads.roas")) + "</th></tr></thead><tbody>" +
        D.campaigns.map(function (c) {
          return "<tr><td>" + esc(tx(c.name)) + '</td><td class="num tnum">' + U.money(c.spend, { compact: true }) + "</td>" +
            '<td class="num"><span class="badge" data-tone="' + (c.roas >= 2.5 ? "success" : "danger") + '">' + c.roas.toFixed(1) + "×</span></td></tr>";
        }).join("") + "</tbody></table></div></div></div>";

      var recs =
        '<div class="section"><h2 style="font-size:16px;font-weight:640;margin-block-end:12px">' + esc(t("analytics.recommendations")) + "</h2>" +
        '<div class="stack" style="gap:10px">' +
        D.insights.filter(function (i) { return i.tone === "warning" && s.dismissed.indexOf(i.id) === -1; }).map(function (i) { return insightCard(i); }).join("") +
        "</div></div>";

      return head + strip + mainChart +
        '<div class="grid grid--2 section">' + byHour + topQuestions + "</div>" +
        '<div class="grid grid--2 section">' + topProducts + campaignsCard + "</div>" +
        recs;
    },
    mount: mountCharts
  };

  /* ══ Insights ══════════════════════════════════════════════════════════ */
  V.insights = {
    render: function (s) {
      var head = pageHead(t("insight.title"), t("insight.subtitle"),
        '<div class="row">' +
        [["all", t("common.all")], ["critical", t("alerts.severity.critical")], ["high", t("alerts.severity.high")], ["medium", t("alerts.severity.medium")]]
          .map(function (f) {
            return '<button class="chip" data-act="insight-filter" data-value="' + f[0] + '" aria-pressed="' + (s.insights.filter === f[0]) + '">' + esc(f[1]) + "</button>";
          }).join("") + "</div>");

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var list = D.insights.filter(function (i) {
        if (s.dismissed.indexOf(i.id) !== -1) return false;
        if (s.insights.filter === "all") return true;
        return i.severity === s.insights.filter;
      });

      if (s.demoState === "empty" || !list.length) {
        return head + '<div class="card">' + U.emptyBlock({
          icon: "sparkle",
          title: s.demoState === "empty" ? t("errors.emptyTitle") : t("errors.noMatchTitle"),
          body: s.demoState === "empty" ? t("errors.emptyDescription") : t("errors.noMatchDescription"),
          action: "insight-clear", actionLabel: t("errors.clearFilters")
        }) + "</div>";
      }

      return head + '<div class="stack">' + list.map(function (i) { return insightCard(i); }).join("") + "</div>";
    }
  };

  /* ══ Conversations ═════════════════════════════════════════════════════ */
  function channelIcon(key) {
    return { whatsapp: "🟢", instagram: "📷", messenger: "💬", email: "✉️" }[key] || "💬";
  }

  V.support = {
    render: function (s) {
      var st = s.support;
      var filters = [["all", t("support.filterAll")], ["unassigned", t("support.filterUnassigned")],
                     ["mine", t("support.filterMine")], ["waiting", t("support.filterWaiting")], ["closed", t("support.filterClosed")]];

      var head = pageHead(t("support.title"), t("support.subtitle"),
        '<div class="row">' + filters.map(function (f) {
          return '<button class="chip" data-act="support-filter" data-value="' + f[0] + '" aria-pressed="' + (st.filter === f[0]) + '">' + esc(f[1]) + "</button>";
        }).join("") + "</div>");

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var list = D.conversations.filter(function (c) {
        if (st.filter !== "all" && c.status !== st.filter) return false;
        if (!st.query) return true;
        var q = st.query.toLowerCase();
        return tx(c.name).toLowerCase().indexOf(q) !== -1 || tx(c.preview).toLowerCase().indexOf(q) !== -1;
      });

      if (s.demoState === "empty") list = [];

      var searchBar =
        '<div class="card__head"><div class="topbar__search" style="max-inline-size:none;flex:1 1 auto">' +
        U.icon("search", 15) +
        '<input class="input" style="border:0;background:transparent;block-size:auto;padding:0" ' +
        'placeholder="' + esc(t("support.searchPlaceholder")) + '" value="' + esc(st.query) + '" data-act="support-search" aria-label="' + esc(t("common.search")) + '">' +
        "</div></div>";

      var listHtml = list.length
        ? list.map(function (c) {
            return '<button class="conv-item" data-act="open-conv" data-id="' + c.id + '" aria-current="' + (st.selected === c.id) + '">' +
              '<span class="avatar" style="background:var(--surface-sunken);color:var(--fg-muted)">' + channelIcon(c.channel) + "</span>" +
              '<span class="body"><span class="top"><b>' + esc(tx(c.name)) + "</b>" +
              "<time>" + esc(U.relative(c.minutesAgo)) + "</time></span>" +
              '<span class="prev">' + esc(tx(c.preview)) + "</span>" +
              '<span class="row mt-2" style="gap:5px">' + U.statusBadge(c.status === "closed" ? "resolved" : c.status === "waiting" ? "open" : "acknowledged") +
              (c.unread ? '<span class="badge" data-tone="primary">' + (global.I18n.getLocale() === "ar" ? "جديد" : "New") + "</span>" : "") +
              "</span></span></button>";
          }).join("")
        : U.emptyBlock({ icon: "inbox", title: t("errors.noMatchTitle"), body: t("errors.noMatchDescription"), action: "support-clear", actionLabel: t("errors.clearFilters") });

      var conv = list.filter(function (c) { return c.id === st.selected; })[0] || list[0];
      var threadHtml;

      if (!conv) {
        threadHtml = U.emptyBlock({ icon: "chat", title: t("support.noSelection"), body: t("support.noSelectionHelp") });
      } else {
        var msgs = conv.messages.map(function (m) {
          return '<div class="bubble bubble--' + m.from + '">' + esc(tx(m.text)) +
            "<time>" + esc(U.relative(-m.at)) + "</time></div>";
        }).join("");

        var panel;
        if (conv.refusal) {
          panel = '<div class="refusal"><div class="row" style="gap:8px;margin-block-end:6px">' + U.icon("alert", 16) +
            "<b>" + esc(t("support.refusalTitle")) + "</b></div>" +
            "<p>" + esc(t("support.refusalBody")) + "</p>" +
            '<div class="row mt-3"><button class="btn btn--secondary btn--sm" data-act="goto" data-route="#/knowledge">' +
            esc(t("insight.addKnowledge")) + "</button>" +
            '<button class="btn btn--ghost btn--sm" data-act="focus-composer">' + esc(t("support.replyPlaceholder")) + "</button></div></div>";
        } else if (conv.suggestion) {
          panel = '<div class="suggestion"><div class="suggestion__head">' + U.icon("sparkle", 15) +
            "<b>" + esc(t("support.aiSuggestion")) + '</b><span class="spacer" style="flex:1 1 auto"></span>' +
            U.confidence(conv.suggestion.confidence, conv.suggestion.basedOn) + "</div>" +
            "<p>" + esc(tx(conv.suggestion.text)) + "</p>" +
            '<div class="suggestion__cites">' + conv.suggestion.citations.map(function (c) {
              return U.citationChip(tx(c.doc), c.page);
            }).join("") + "</div>" +
            '<div class="suggestion__acts">' +
            '<button class="btn btn--primary btn--sm" data-act="send-suggestion" data-id="' + conv.id + '">' +
            U.icon("send", 14, "ico--dir") + esc(t("support.sendReply")) + "</button>" +
            '<button class="btn btn--secondary btn--sm" data-act="edit-suggestion" data-id="' + conv.id + '">' + esc(t("support.editReply")) + "</button>" +
            '<button class="btn btn--ghost btn--sm" data-act="discard-suggestion">' + esc(t("support.discard")) + "</button>" +
            "</div></div>";
        } else {
          panel = "";
        }

        threadHtml =
          '<div class="thread"><div class="thread__head">' +
          '<span class="avatar">' + esc(tx(conv.name).slice(0, 1)) + "</span>" +
          '<div style="min-width:0;flex:1 1 auto"><b style="font-size:14px">' + esc(tx(conv.name)) + "</b>" +
          '<div class="small subtle"><bdi>' + esc(conv.phone) + "</bdi> · " + channelIcon(conv.channel) + " " + esc(conv.channel) + "</div></div>" +
          '<button class="btn btn--secondary btn--sm" data-act="assign-conv" data-id="' + conv.id + '">' + esc(t("support.assign")) + "</button>" +
          '<button class="btn btn--ghost btn--sm" data-act="resolve-conv" data-id="' + conv.id + '">' + esc(t("support.resolve")) + "</button>" +
          "</div>" +
          '<div class="thread__body">' + msgs + "</div>" +
          '<div class="thread__composer">' + panel +
          '<div class="row mt-3" style="flex-wrap:nowrap;gap:8px">' +
          '<input class="input" id="composer" placeholder="' + esc(t("support.replyPlaceholder")) + '" aria-label="' + esc(t("support.replyPlaceholder")) + '">' +
          '<button class="btn btn--primary" data-act="send-manual" data-id="' + conv.id + '">' + U.icon("send", 15, "ico--dir") + "</button>" +
          "</div></div></div>";
      }

      return head + '<div class="card"><div class="inbox">' +
        '<div class="inbox__list">' + searchBar + listHtml + "</div>" +
        "<div>" + threadHtml + "</div>" +
        "</div></div>";
    }
  };

  /* ══ Customers (CRM) ═══════════════════════════════════════════════════ */
  V.crm = {
    render: function (s) {
      var st = s.crm;
      var head = pageHead(t("crm.title"), t("crm.subtitle"),
        '<div class="segmented" role="group">' +
        [["pipeline", t("crm.pipeline")], ["contacts", t("crm.contacts")]].map(function (v) {
          return '<button data-act="crm-view" data-value="' + v[0] + '" aria-pressed="' + (st.view === v[0]) + '">' + esc(v[1]) + "</button>";
        }).join("") + "</div>" +
        '<button class="btn btn--primary btn--sm" data-act="new-deal">' + U.icon("plus", 15) + esc(t("crm.newDeal")) + "</button>");

      if (s.demoState === "loading") return head + U.loadingBlock("table");
      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var rows = D.contacts.concat(s.crm.extra);
      if (st.query) {
        var q = st.query.toLowerCase();
        rows = rows.filter(function (c) {
          return tx(c.name).toLowerCase().indexOf(q) !== -1 ||
            tx(c.company).toLowerCase().indexOf(q) !== -1 ||
            c.phone.indexOf(q) !== -1;
        });
      }
      if (st.stageFilter !== "all") rows = rows.filter(function (c) { return c.stage === st.stageFilter; });
      if (s.demoState === "empty") rows = [];

      var totalValue = rows.reduce(function (a, c) { return a + c.value; }, 0);
      var weighted = rows.reduce(function (a, c) {
        var st2 = D.stages.filter(function (x) { return x.key === c.stage; })[0];
        return a + c.value * (st2 ? st2.prob : 0.2);
      }, 0);

      var summary = '<div class="grid grid--4 section">' +
        '<div class="card stat"><span class="stat__label">' + esc(t("crm.totalPipeline")) + '</span><span class="stat__value">' + U.money(totalValue, { compact: true }) + "</span></div>" +
        '<div class="card stat"><span class="stat__label">' + esc(t("crm.weighted")) + '</span><span class="stat__value">' + U.money(weighted, { compact: true }) + "</span></div>" +
        '<div class="card stat"><span class="stat__label">' + esc(t("crm.contacts")) + '</span><span class="stat__value">' + U.num(rows.length) + "</span></div>" +
        '<div class="card stat"><span class="stat__label">' + esc(t("kpi.conversion")) + '</span><span class="stat__value">' + U.pct(12.6) + "</span></div>" +
        "</div>";

      var searchRow =
        '<div class="card__head"><div class="topbar__search" style="max-inline-size:340px">' + U.icon("search", 15) +
        '<input class="input" style="border:0;background:transparent;block-size:auto;padding:0" placeholder="' +
        esc(t("crm.searchPlaceholder")) + '" value="' + esc(st.query) + '" data-act="crm-search" aria-label="' + esc(t("common.search")) + '">' +
        '</div><div class="spacer"></div>' +
        '<select class="select" style="inline-size:auto" data-act="crm-stage" aria-label="' + esc(t("crm.stage")) + '">' +
        '<option value="all"' + (st.stageFilter === "all" ? " selected" : "") + ">" + esc(t("common.all")) + "</option>" +
        D.stages.map(function (x) {
          return '<option value="' + x.key + '"' + (st.stageFilter === x.key ? " selected" : "") + ">" + esc(t(x.labelKey)) + "</option>";
        }).join("") + "</select>" +
        '<button class="btn btn--secondary btn--sm" data-act="export">' + U.icon("download", 15) + esc(t("common.export")) + "</button></div>";

      var body;
      if (!rows.length) {
        body = U.emptyBlock({
          icon: "crm",
          title: s.demoState === "empty" ? t("errors.emptyTitle") : t("errors.noMatchTitle"),
          body: s.demoState === "empty" ? t("errors.emptyDescription") : t("errors.noMatchDescription"),
          action: "crm-clear", actionLabel: t("errors.clearFilters")
        });
      } else if (st.view === "pipeline") {
        body = '<div class="card__body"><div class="kanban">' + D.stages.map(function (stage) {
          var inStage = rows.filter(function (c) { return c.stage === stage.key; });
          var stageTotal = inStage.reduce(function (a, c) { return a + c.value; }, 0);
          return '<div class="kanban__col"><div class="kanban__head">' +
            '<span class="dot" style="background:var(--chart-' + ((D.stages.indexOf(stage) % 6) + 1) + ')"></span>' +
            "<b>" + esc(t(stage.labelKey)) + '</b><span class="count">' + inStage.length + " · " + U.money(stageTotal, { compact: true }) + "</span></div>" +
            '<div class="kanban__list">' +
            (inStage.length ? inStage.slice(0, 6).map(function (c) {
              return '<button class="deal-card" data-act="open-deal" data-id="' + c.id + '">' +
                "<b>" + esc(tx(c.company)) + "</b>" +
                '<div class="small subtle">' + esc(tx(c.name)) + "</div>" +
                '<div class="amt">' + U.money(c.value, { compact: true }) + "</div>" +
                '<div class="meta"><span class="avatar" style="inline-size:18px;block-size:18px;font-size:9px">' + esc(c.initials) + "</span>" +
                "<span>" + esc(U.relative(c.daysAgo * 1440)) + "</span></div></button>";
            }).join("") : '<p class="small subtle" style="padding:8px">' + esc(t("common.none")) + "</p>") +
            (inStage.length > 6 ? '<button class="btn btn--ghost btn--sm" data-act="crm-stage-more" data-value="' + stage.key + '">+' + (inStage.length - 6) + "</button>" : "") +
            "</div></div>";
        }).join("") + "</div></div>";
      } else {
        var sorted = rows.slice().sort(function (a, b) {
          var dir = st.sortDir === "asc" ? 1 : -1;
          if (st.sortKey === "value") return (a.value - b.value) * dir;
          if (st.sortKey === "name") return tx(a.name).localeCompare(tx(b.name)) * dir;
          return (a.daysAgo - b.daysAgo) * dir;
        });
        var start = st.page * st.pageSize;
        var pageRows = sorted.slice(start, start + st.pageSize);
        function th(key, label, numeric) {
          var active = st.sortKey === key;
          return '<th class="sortable' + (numeric ? " num" : "") + '" data-act="crm-sort" data-key="' + key + '"' +
            (active ? ' aria-sort="' + (st.sortDir === "asc" ? "ascending" : "descending") + '"' : "") + ">" +
            esc(label) + '<span class="sort-ind">' + (active ? (st.sortDir === "asc" ? "↑" : "↓") : "↕") + "</span></th>";
        }
        body = '<div class="card__body card__body--flush"><div class="table-wrap"><table class="data"><thead><tr>' +
          th("name", t("crm.name")) + "<th>" + esc(t("crm.company")) + "</th>" +
          "<th>" + esc(t("crm.stage")) + "</th>" + th("value", t("crm.value"), true) +
          "<th>" + esc(t("crm.owner")) + "</th>" + th("recent", t("crm.lastTouch")) +
          "<th></th></tr></thead><tbody>" +
          pageRows.map(function (c) {
            var stage = D.stages.filter(function (x) { return x.key === c.stage; })[0];
            return '<tr data-act="open-deal" data-id="' + c.id + '" style="cursor:pointer">' +
              '<td><div class="cellname"><span class="avatar" style="inline-size:26px;block-size:26px;font-size:10px">' + esc(c.initials) + "</span>" +
              "<span><b>" + esc(tx(c.name)) + "</b><small><bdi>" + esc(c.phone) + "</bdi></small></span></div></td>" +
              "<td>" + esc(tx(c.company)) + '<br><small class="subtle">' + esc(tx(c.city)) + "</small></td>" +
              '<td><span class="badge" data-tone="' + (c.stage === "won" ? "success" : c.stage === "lead" ? "neutral" : "info") + '">' + esc(t(stage.labelKey)) + "</span></td>" +
              '<td class="num tnum">' + U.money(c.value, { compact: true }) + "</td>" +
              "<td>" + esc(tx(c.owner)) + "</td>" +
              '<td class="subtle">' + esc(U.relative(c.daysAgo * 1440)) + "</td>" +
              '<td class="num"><span class="subtle">' + U.icon("chevronEnd", 15, "ico--dir") + "</span></td></tr>";
          }).join("") + "</tbody></table></div></div>" +
          '<div class="card__foot"><div class="pagination">' +
          "<span>" + esc(t("common.showing")) + " " + (start + 1) + "–" + Math.min(sorted.length, start + st.pageSize) + " " + esc(t("common.of")) + " " + sorted.length + "</span>" +
          '<div class="spacer"></div>' +
          '<button class="btn btn--secondary btn--sm" data-act="crm-page" data-dir="-1"' + (st.page === 0 ? " disabled" : "") + ">" + esc(t("common.previous")) + "</button>" +
          '<button class="btn btn--secondary btn--sm" data-act="crm-page" data-dir="1"' +
          (start + st.pageSize >= sorted.length ? " disabled" : "") + ">" + esc(t("common.next")) + "</button>" +
          "</div></div>";
      }

      return head + summary + '<div class="card">' + searchRow + body + "</div>";
    }
  };

  /* ══ Assistant ═════════════════════════════════════════════════════════ */
  V.assistant = {
    render: function (s) {
      var st = s.assistant;
      var head = pageHead(t("assistant.title"), t("assistant.subtitle"),
        '<button class="btn btn--secondary btn--sm" data-act="assistant-new">' + U.icon("plus", 15) + esc(t("assistant.newChat")) + "</button>");

      if (s.demoState === "error") return head + '<div class="card">' + U.errorBlock({}) + "</div>";

      var body;
      if (!st.messages.length) {
        body =
          '<div class="state" style="padding-block:64px">' +
          '<span class="state__icon" style="background:var(--primary-soft);color:var(--primary)">' + U.icon("sparkle", 24) + "</span>" +
          "<h3>" + esc(t("assistant.title")) + "</h3><p>" + esc(t("assistant.subtitle")) + "</p>" +
          '<div class="row mt-4" style="justify-content:center;max-inline-size:640px">' +
          D.assistantSuggestions.map(function (q) {
            return '<button class="chip" data-act="assistant-ask" data-q="' + esc(tx(q)) + '">' + esc(tx(q)) + "</button>";
          }).join("") + "</div></div>";
      } else {
        body = st.messages.map(function (m) {
          if (m.role === "user") {
            return '<div class="msg msg--user"><span class="msg__av">' + esc(D.user.initials) + "</span>" +
              '<div class="msg__content"><p>' + esc(m.text) + "</p></div></div>";
          }
          if (m.pending) {
            return '<div class="msg msg--ai"><span class="msg__av">م</span><div class="msg__content">' +
              '<p class="muted row" style="gap:8px"><span class="spinner"></span>' + esc(t("assistant.thinking")) + "</p></div></div>";
          }
          if (m.refuse) {
            return '<div class="msg msg--ai"><span class="msg__av">م</span><div class="msg__content">' +
              '<div class="refusal"><div class="row" style="gap:8px;margin-block-end:6px">' + U.icon("alert", 16) +
              "<b>" + esc(t("conf.insufficient")) + "</b></div><p>" + esc(t("assistant.refusal")) + "</p>" +
              '<div class="row mt-3"><button class="btn btn--secondary btn--sm" data-act="goto" data-route="#/knowledge">' +
              esc(t("insight.addKnowledge")) + "</button></div></div></div></div>";
          }
          return '<div class="msg msg--ai"><span class="msg__av">م</span><div class="msg__content">' +
            m.paras.map(function (p) { return "<p>" + esc(p) + (m.streaming ? '<span class="caret"></span>' : "") + "</p>"; }).join("") +
            (m.streaming ? "" :
              '<div class="row mt-3" style="gap:6px">' + U.confidence(m.confidence, m.basedOn) +
              m.citations.map(function (c) { return U.citationChip(tx(c.doc), c.page); }).join("") + "</div>") +
            "</div></div>";
        }).join("");
      }

      return head + '<div class="card"><div class="chat">' +
        '<div class="chat__scroll" id="chat-scroll">' + body + "</div>" +
        '<div class="thread__composer"><div class="row" style="flex-wrap:nowrap;gap:8px">' +
        '<input class="input" id="assistant-input" placeholder="' + esc(t("assistant.placeholder")) +
        '" aria-label="' + esc(t("assistant.placeholder")) + '"' + (st.busy ? " disabled" : "") + ">" +
        '<button class="btn btn--primary" data-act="assistant-send"' + (st.busy ? " disabled" : "") + ">" +
        U.icon("send", 15, "ico--dir") + esc(t("assistant.send")) + "</button></div></div>" +
        "</div></div>";
    },
    mount: function (root) {
      var scroll = root.querySelector("#chat-scroll");
      if (scroll) scroll.scrollTop = scroll.scrollHeight;
    }
  };

  global.Views = V;
})(window);
