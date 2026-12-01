/* ── Charts ───────────────────────────────────────────────────────────────────
   Hand-rolled SVG rather than a charting library: the demo has to open from a
   file:// URL with no network, and a strict CSP forbids a CDN. Every chart
   follows docs/05 §5 — horizontal grid lines only, no axis line, abbreviated
   Y ticks, series in --chart-1..6 order, and an accessible <table> alternative
   behind each one so a screen reader gets the numbers, not "graphic".

   RTL is handled by reversing the x order, not by transforming the SVG: a
   flipped canvas would mirror the digits inside it.
   ─────────────────────────────────────────────────────────────────────────── */
(function (global) {
  "use strict";

  var uid = 0;
  function nextId() { uid += 1; return "chart-" + uid; }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /** Abbreviated axis labels: 4.8M, 58k — docs/05 §5. */
  function abbrev(n) {
    var abs = Math.abs(n);
    if (abs >= 1e9) return (n / 1e9).toFixed(abs >= 1e10 ? 0 : 1).replace(/\.0$/, "") + "B";
    if (abs >= 1e6) return (n / 1e6).toFixed(abs >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M";
    if (abs >= 1e3) return (n / 1e3).toFixed(abs >= 1e4 ? 0 : 1).replace(/\.0$/, "") + "k";
    return String(Math.round(n * 10) / 10);
  }

  function niceCeil(v) {
    if (v <= 0) return 1;
    var mag = Math.pow(10, Math.floor(Math.log10(v)));
    var norm = v / mag;
    var step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
    return step * mag;
  }

  function accessibleTable(caption, headers, rows) {
    var html = '<table class="sr-only"><caption>' + esc(caption) + "</caption><thead><tr>";
    headers.forEach(function (h) { html += "<th>" + esc(h) + "</th>"; });
    html += "</tr></thead><tbody>";
    rows.forEach(function (r) {
      html += "<tr>";
      r.forEach(function (c) { html += "<td>" + esc(c) + "</td>"; });
      html += "</tr>";
    });
    return html + "</tbody></table>";
  }

  /* ── Sparkline ─────────────────────────────────────────────────────────── */
  function sparkline(values, opts) {
    opts = opts || {};
    var w = opts.width || 120, h = opts.height || 32, pad = 2;
    var vals = opts.rtl ? values.slice().reverse() : values;
    var max = Math.max.apply(null, vals), min = Math.min.apply(null, vals);
    var span = max - min || 1;
    var stepX = (w - pad * 2) / Math.max(1, vals.length - 1);
    var pts = vals.map(function (v, i) {
      return [pad + i * stepX, pad + (h - pad * 2) * (1 - (v - min) / span)];
    });
    var line = pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
    var area = line + " L" + pts[pts.length - 1][0].toFixed(1) + " " + h + " L" + pts[0][0].toFixed(1) + " " + h + " Z";
    var colour = opts.colour || "var(--chart-1)";
    var gid = nextId();
    return '<svg viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + colour + '" stop-opacity="0.22"/>' +
      '<stop offset="100%" stop-color="' + colour + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#' + gid + ')"/>' +
      '<path d="' + line + '" fill="none" stroke="' + colour + '" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/>' +
      "</svg>";
  }

  /* ── Line / area chart ─────────────────────────────────────────────────── */
  /**
   * series: [{ key, label, values:[n], colour, dashed?, axis?: 'left'|'right' }]
   * labels: [string] x-axis labels, same length as values
   */
  function lineChart(cfg) {
    var w = 100, h = cfg.height || 240;              // viewBox is 0..100 wide; SVG scales
    var padT = 12, padB = 22, padL = 0, padR = 0;
    var rtl = !!cfg.rtl;
    var visible = cfg.series.filter(function (s) { return s.hidden !== true; });
    var labels = rtl ? cfg.labels.slice().reverse() : cfg.labels;
    var n = cfg.labels.length;

    if (!n || !visible.length) {
      return '<div class="chart"><div class="state" style="min-block-size:' + h + 'px"><p>' + esc(cfg.emptyText || "No data") + "</p></div></div>";
    }

    var leftSeries = visible.filter(function (s) { return s.axis !== "right"; });
    var rightSeries = visible.filter(function (s) { return s.axis === "right"; });
    function maxOf(list) {
      var m = 0;
      list.forEach(function (s) { s.values.forEach(function (v) { if (v > m) m = v; }); });
      return niceCeil(m * 1.08) || 1;
    }
    var maxL = maxOf(leftSeries.length ? leftSeries : visible);
    var maxR = rightSeries.length ? maxOf(rightSeries) : maxL;

    var innerH = h - padT - padB;
    var stepX = (w - padL - padR) / Math.max(1, n - 1);

    function xAt(i) { var idx = rtl ? (n - 1 - i) : i; return padL + idx * stepX; }
    function yAt(v, right) { var mx = right ? maxR : maxL; return padT + innerH * (1 - v / mx); }

    var svg = "";
    // Horizontal grid only.
    var ticks = 4;
    for (var g = 0; g <= ticks; g++) {
      var y = padT + (innerH / ticks) * g;
      svg += '<line x1="0" y1="' + y.toFixed(2) + '" x2="' + w + '" y2="' + y.toFixed(2) +
        '" stroke="var(--border)" stroke-width="0.15" vector-effect="non-scaling-stroke"/>';
    }

    // Prediction band (p10–p90) drawn as a translucent fill — uncertainty is
    // drawn, never relegated to a footnote. docs/05 §5.
    if (cfg.band) {
      var top = [], bot = [];
      for (var b = 0; b < n; b++) {
        top.push(xAt(b).toFixed(2) + " " + yAt(cfg.band.high[b], cfg.band.axis === "right").toFixed(2));
        bot.push(xAt(n - 1 - b).toFixed(2) + " " + yAt(cfg.band.low[n - 1 - b], cfg.band.axis === "right").toFixed(2));
      }
      svg += '<path d="M' + top.join(" L") + " L" + bot.join(" L") + ' Z" fill="' + (cfg.band.colour || "var(--chart-1)") + '" opacity="0.14"/>';
    }

    visible.forEach(function (s) {
      var right = s.axis === "right";
      var d = "";
      for (var i = 0; i < n; i++) {
        d += (i ? " L" : "M") + xAt(i).toFixed(2) + " " + yAt(s.values[i], right).toFixed(2);
      }
      if (s.fill) {
        var base = padT + innerH;
        svg += '<path d="' + d + " L" + xAt(n - 1).toFixed(2) + " " + base + " L" + xAt(0).toFixed(2) + " " + base +
          ' Z" fill="' + s.colour + '" opacity="0.10"/>';
      }
      svg += '<path d="' + d + '" fill="none" stroke="' + s.colour + '" stroke-width="2" ' +
        'vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"' +
        (s.dashed ? ' stroke-dasharray="4 3" opacity="0.45"' : "") + "/>";
    });

    // X labels: first, middle, last only — dense axes are noise.
    var labelIdx = n <= 3 ? cfg.labels.map(function (_, i) { return i; }) : [0, Math.floor((n - 1) / 2), n - 1];
    labelIdx.forEach(function (i) {
      var anchor = i === 0 ? (rtl ? "end" : "start") : i === n - 1 ? (rtl ? "start" : "end") : "middle";
      svg += '<text x="' + xAt(i).toFixed(2) + '" y="' + (h - 6) + '" font-size="3.1" fill="var(--fg-subtle)" ' +
        'text-anchor="' + anchor + '">' + esc(cfg.labels[i]) + "</text>";
    });

    var id = nextId();
    var wrapper =
      '<div class="chart" data-chart="line" data-id="' + id + '" data-rtl="' + (rtl ? "1" : "0") + '" data-n="' + n + '">' +
      '<svg viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" style="block-size:' + h + 'px" role="img" ' +
      'aria-label="' + esc(cfg.ariaLabel || cfg.title || "chart") + '">' + svg +
      '<line class="cursor-line" x1="0" y1="' + padT + '" x2="0" y2="' + (padT + innerH) + '" stroke="var(--fg-subtle)" ' +
      'stroke-width="0.2" vector-effect="non-scaling-stroke" opacity="0"/>' +
      "</svg>" +
      '<div class="chart-tip" style="opacity:0;inset-block-start:0;inset-inline-start:0"></div>' +
      "</div>";

    // Y-axis scale note + accessible table.
    var head = [cfg.xLabel || "x"].concat(visible.map(function (s) { return s.label; }));
    var rows = [];
    for (var r = 0; r < n; r++) {
      rows.push([cfg.labels[r]].concat(visible.map(function (s) { return String(s.values[r]); })));
    }
    return wrapper + accessibleTable(cfg.title || "chart", head, rows);
  }

  /** Attach hover behaviour to every line chart inside `root`. */
  function mountLineCharts(root, registry) {
    root.querySelectorAll('[data-chart="line"]').forEach(function (el) {
      var cfg = registry[el.getAttribute("data-id")];
      if (!cfg) return;
      var svg = el.querySelector("svg");
      var tip = el.querySelector(".chart-tip");
      var cursor = el.querySelector(".cursor-line");
      var n = cfg.labels.length;
      var rtl = !!cfg.rtl;

      function hide() { tip.style.opacity = "0"; cursor.setAttribute("opacity", "0"); }

      function move(ev) {
        var rect = el.getBoundingClientRect();
        var x = (ev.clientX !== undefined ? ev.clientX : ev.touches[0].clientX) - rect.left;
        var frac = Math.min(1, Math.max(0, x / rect.width));
        var idx = Math.round(frac * (n - 1));
        var dataIdx = rtl ? (n - 1 - idx) : idx;
        var visible = cfg.series.filter(function (s) { return s.hidden !== true; });
        if (!visible.length) return;

        var html = "<b>" + esc(cfg.labels[dataIdx]) + "</b>";
        visible.forEach(function (s) {
          html += '<div class="r"><span class="sw" style="background:' + s.colour + '"></span>' +
            "<span>" + esc(s.label) + '</span><span class="v">' +
            esc(s.format ? s.format(s.values[dataIdx]) : abbrev(s.values[dataIdx])) + "</span></div>";
        });
        tip.innerHTML = html;
        tip.style.opacity = "1";

        var px = (idx / (n - 1)) * rect.width;
        var tw = tip.offsetWidth || 160;
        var left = Math.min(rect.width - tw - 4, Math.max(4, px - tw / 2));
        tip.style.insetInlineStart = "auto";
        tip.style.left = left + "px";
        tip.style.top = "8px";

        cursor.setAttribute("x1", ((idx / (n - 1)) * 100).toFixed(2));
        cursor.setAttribute("x2", ((idx / (n - 1)) * 100).toFixed(2));
        cursor.setAttribute("opacity", "0.5");
      }

      el.addEventListener("mousemove", move);
      el.addEventListener("mouseleave", hide);
      el.addEventListener("touchmove", function (e) { move(e); }, { passive: true });
      el.addEventListener("touchend", hide);
      svg.setAttribute("tabindex", "0");
      svg.addEventListener("focus", function () {
        var fake = { clientX: el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2 };
        move(fake);
      });
      svg.addEventListener("blur", hide);
    });
  }

  /* ── Bar chart ─────────────────────────────────────────────────────────── */
  function barChart(cfg) {
    var h = cfg.height || 180, w = 100, padT = 8, padB = 18;
    var vals = cfg.values;
    var labels = cfg.labels;
    var n = vals.length;
    if (!n) return '<div class="state" style="min-block-size:' + h + 'px"><p>' + esc(cfg.emptyText || "No data") + "</p></div>";
    var max = niceCeil(Math.max.apply(null, vals) * 1.08) || 1;
    var innerH = h - padT - padB;
    var slot = w / n;
    var bw = slot * 0.62;
    var svg = "";
    for (var g = 0; g <= 3; g++) {
      var y = padT + (innerH / 3) * g;
      svg += '<line x1="0" y1="' + y.toFixed(2) + '" x2="100" y2="' + y.toFixed(2) + '" stroke="var(--border)" stroke-width="0.15" vector-effect="non-scaling-stroke"/>';
    }
    for (var i = 0; i < n; i++) {
      var idx = cfg.rtl ? n - 1 - i : i;
      var v = vals[i];
      var bh = Math.max(0.4, (v / max) * innerH);
      var x = idx * slot + (slot - bw) / 2;
      var colour = cfg.colourAt ? cfg.colourAt(i, v) : (cfg.colour || "var(--chart-1)");
      svg += '<rect x="' + x.toFixed(2) + '" y="' + (padT + innerH - bh).toFixed(2) + '" width="' + bw.toFixed(2) +
        '" height="' + bh.toFixed(2) + '" rx="0.8" fill="' + colour + '"><title>' + esc(labels[i] + ": " + (cfg.format ? cfg.format(v) : v)) + "</title></rect>";
    }
    var every = Math.max(1, Math.ceil(n / 8));
    for (var j = 0; j < n; j += every) {
      var jd = cfg.rtl ? n - 1 - j : j;
      svg += '<text x="' + (jd * slot + slot / 2).toFixed(2) + '" y="' + (h - 5) + '" font-size="3" fill="var(--fg-subtle)" text-anchor="middle">' + esc(labels[j]) + "</text>";
    }
    return '<div class="chart"><svg viewBox="0 0 100 ' + h + '" preserveAspectRatio="none" style="block-size:' + h + 'px" role="img" aria-label="' +
      esc(cfg.ariaLabel || cfg.title || "chart") + '">' + svg + "</svg></div>" +
      accessibleTable(cfg.title || "chart", [cfg.xLabel || "x", cfg.yLabel || "value"], labels.map(function (l, i) { return [l, String(vals[i])]; }));
  }

  /* ── Donut ─────────────────────────────────────────────────────────────── */
  function donut(cfg) {
    var size = cfg.size || 168, r = size / 2 - 12, cx = size / 2, cy = size / 2, sw = cfg.thickness || 20;
    var total = cfg.slices.reduce(function (a, s) { return a + s.value; }, 0) || 1;
    var circ = 2 * Math.PI * r;
    var offset = 0;
    var svg = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="var(--surface-sunken)" stroke-width="' + sw + '"/>';
    cfg.slices.forEach(function (s) {
      var frac = s.value / total;
      var len = circ * frac;
      svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + s.colour +
        '" stroke-width="' + sw + '" stroke-dasharray="' + (len - 1.5).toFixed(2) + " " + (circ - len + 1.5).toFixed(2) +
        '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 ' + cx + " " + cy + ')" stroke-linecap="butt">' +
        "<title>" + esc(s.label + ": " + Math.round(frac * 100) + "%") + "</title></circle>";
      offset += len;
    });
    if (cfg.centreValue) {
      svg += '<text x="' + cx + '" y="' + (cy - 2) + '" text-anchor="middle" font-size="22" font-weight="650" fill="var(--fg)">' + esc(cfg.centreValue) + "</text>";
      svg += '<text x="' + cx + '" y="' + (cy + 15) + '" text-anchor="middle" font-size="11" fill="var(--fg-subtle)">' + esc(cfg.centreLabel || "") + "</text>";
    }
    return '<svg viewBox="0 0 ' + size + " " + size + '" width="' + size + '" height="' + size + '" role="img" aria-label="' +
      esc(cfg.ariaLabel || "donut chart") + '">' + svg + "</svg>" +
      accessibleTable(cfg.title || "donut", ["label", "value"], cfg.slices.map(function (s) { return [s.label, String(s.value)]; }));
  }

  /* ── Ring gauge (HealthRing) ───────────────────────────────────────────── */
  function ring(cfg) {
    var size = cfg.size || 92, sw = cfg.thickness || 8, r = size / 2 - sw / 2 - 1, cx = size / 2, cy = size / 2;
    var pct = Math.max(0, Math.min(100, cfg.value));
    var circ = 2 * Math.PI * r;
    var colour = cfg.colour || (pct >= 85 ? "var(--success)" : pct >= 70 ? "var(--warning)" : "var(--danger)");
    return '<svg viewBox="0 0 ' + size + " " + size + '" width="' + size + '" height="' + size + '" role="img" aria-label="' +
      esc((cfg.ariaLabel || "score") + ": " + cfg.display) + '">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="var(--surface-sunken)" stroke-width="' + sw + '"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + colour + '" stroke-width="' + sw +
      '" stroke-linecap="round" stroke-dasharray="' + ((circ * pct) / 100).toFixed(2) + " " + circ.toFixed(2) +
      '" transform="rotate(-90 ' + cx + " " + cy + ')"/>' +
      '<text x="' + cx + '" y="' + (cy + 2) + '" text-anchor="middle" font-size="' + (size / 4.2).toFixed(0) +
      '" font-weight="650" fill="var(--fg)">' + esc(cfg.display) + "</text>" +
      (cfg.caption ? '<text x="' + cx + '" y="' + (cy + size / 4.6) + '" text-anchor="middle" font-size="' + (size / 8.5).toFixed(0) +
        '" fill="var(--fg-subtle)">' + esc(cfg.caption) + "</text>" : "") +
      "</svg>";
  }

  /* ── Funnel ────────────────────────────────────────────────────────────── */
  function funnel(rows, opts) {
    opts = opts || {};
    var max = Math.max.apply(null, rows.map(function (r) { return r.count; })) || 1;
    var html = "";
    rows.forEach(function (r, i) {
      var pct = (r.count / max) * 100;
      var drop = i > 0 ? Math.round((1 - r.count / rows[i - 1].count) * 100) : null;
      html +=
        '<div class="bar-row">' +
        '<span class="lbl">' + esc(r.label) + "</span>" +
        '<span class="track"><i style="inline-size:' + pct.toFixed(1) + "%;background:var(--chart-" + ((i % 6) + 1) + ')"></i></span>' +
        '<span class="val">' + esc(String(r.count)) + "</span>" +
        (drop !== null ? '<span class="small subtle nowrap" style="inline-size:52px;text-align:end">−' + drop + "%</span>" : '<span style="inline-size:52px"></span>') +
        "</div>";
    });
    return '<div role="img" aria-label="' + esc(opts.ariaLabel || "funnel") + '">' + html + "</div>" +
      accessibleTable(opts.title || "funnel", ["stage", "count"], rows.map(function (r) { return [r.label, String(r.count)]; }));
  }

  /* ── Horizontal bar list ───────────────────────────────────────────────── */
  function barList(rows, opts) {
    opts = opts || {};
    var max = Math.max.apply(null, rows.map(function (r) { return r.value; })) || 1;
    var html = "";
    rows.forEach(function (r, i) {
      html +=
        '<div class="bar-row">' +
        '<span class="lbl" title="' + esc(r.label) + '">' + esc(r.label) + "</span>" +
        '<span class="track"><i style="inline-size:' + ((r.value / max) * 100).toFixed(1) + "%;background:" + (r.colour || "var(--chart-" + ((i % 6) + 1) + ")") + '"></i></span>' +
        '<span class="val">' + esc(r.display !== undefined ? r.display : r.value) + "</span>" +
        "</div>";
    });
    return '<div role="img" aria-label="' + esc(opts.ariaLabel || "bar chart") + '">' + html + "</div>" +
      accessibleTable(opts.title || "bars", ["label", "value"], rows.map(function (r) { return [r.label, String(r.display !== undefined ? r.display : r.value)]; }));
  }

  global.Charts = {
    sparkline: sparkline,
    lineChart: lineChart,
    mountLineCharts: mountLineCharts,
    barChart: barChart,
    donut: donut,
    ring: ring,
    funnel: funnel,
    barList: barList,
    abbrev: abbrev,
    nextId: nextId,
    esc: esc
  };
})(window);
