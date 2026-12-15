// Chart library: line over time (with the 2022-23 break marked) and choropleth map. Uses the global d3 (v7).
import { COLORS, FMT, tip, esc, isReport, divRamp } from "./core.js";

const d3 = window.d3;

/**
 * lineChart(el, opts)
 *  x: labels (years or flows), series: [{id, label, color, values, dash}], fmt: "count" | "pct" | "rate" | "ratio",
 *  selected: id to emphasise, breakAt: index of the first label after the break (2022-23 -> 4),
 *  breakLabel, ghost: {index, note} (a point that crosses the break: hollow, joined by dotted steps),
 *  yMin0: start y at 0 (default true for counts)
 */
export function lineChart(el, o) {
  el.innerHTML = "";
  // drop leading labels where no series has a value (e.g. a flow that cannot be computed)
  if (o.trimLead) {
    let k = 0;
    while (k < o.x.length - 1 && o.series.every((s) => s.values[k] == null)) k++;
    if (k) {
      o = { ...o, x: o.x.slice(k), series: o.series.map((s) => ({ ...s, values: s.values.slice(k) })),
        breakAt: o.breakAt != null ? o.breakAt - k : null, ghost: o.ghost ? { ...o.ghost, index: o.ghost.index - k } : null };
    }
  }
  o = trimTail(o);
  const ri = reportIndex(o);   // 2025-26 (from the UDISE+ report): reached by a dashed segment, drawn as a hollow point
  const W = Math.max(300, el.clientWidth);
  const narrow = W < 560;
  const H = narrow ? 260 : 320;
  const m = { top: 26, right: narrow ? 96 : 178, bottom: 30, left: narrow ? 44 : 56 };
  const f = FMT[o.fmt];
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
    .attr("aria-label", o.aria || "");
  const x = d3.scalePoint(o.x, [m.left, W - m.right]).padding(0.15);
  const all = o.series.flatMap((s) => s.values.filter((v) => v != null));
  let lo = d3.min(all), hi = d3.max(all);
  if (o.yMin0 !== false) lo = Math.min(0, lo);
  else lo = lo - (hi - lo) * 0.08;
  if (o.yMax) hi = Math.max(hi, o.yMax);
  const y = d3.scaleLinear([lo, hi * 1.06 || 1], [H - m.bottom, m.top]).nice(5);
  // a share never runs past 100% on the axis
  if ((o.fmt === "pct" || o.fmt === "rate") && hi <= 1 && y.domain()[1] > 1) y.domain([y.domain()[0], 1]);

  // grid + y axis
  const ticks = y.ticks(narrow ? 4 : 5);
  svg.append("g").selectAll("line").data(ticks).join("line").attr("class", "gridline")
    .attr("x1", m.left).attr("x2", W - m.right).attr("y1", (d) => y(d)).attr("y2", (d) => y(d));
  svg.append("g").attr("class", "axis").selectAll("text").data(ticks).join("text")
    .attr("x", m.left - 8).attr("y", (d) => y(d)).attr("dy", "0.32em").attr("text-anchor", "end").text((d) => f.axis(d));
  // x axis
  const xl = svg.append("g").attr("class", "axis");
  xl.selectAll("text").data(o.x).join("text").attr("x", (d) => x(d)).attr("y", H - m.bottom + 18)
    .attr("text-anchor", "middle").text(shortX(o));
  thinX(xl);

  // break marker
  if (o.breakAt != null && o.breakAt > 0 && o.breakAt < o.x.length) {
    const bx = (x(o.x[o.breakAt - 1]) + x(o.x[o.breakAt])) / 2;
    svg.append("line").attr("class", "breakline").attr("x1", bx).attr("x2", bx).attr("y1", m.top - 14).attr("y2", H - m.bottom);
    svg.append("text").attr("class", "breaklabel").attr("x", bx + 4).attr("y", m.top - 6).text(o.breakLabel || "Reporting change");
  }

  // a pair-of-years point that crosses the reporting change: a thin marker, as for years
  if (o.ghost && o.ghost.index > 0 && o.ghost.index < o.x.length) {
    const gx = x(o.x[o.ghost.index]);
    svg.append("line").attr("class", "breakline").attr("x1", gx).attr("x2", gx).attr("y1", m.top - 14).attr("y2", H - m.bottom);
    svg.append("text").attr("class", "breaklabel").attr("x", gx + 4).attr("y", m.top - 6).text(o.breakLabel || "Reporting change");
  }

  // lines: a line runs unbroken from its first value to its last. Steps between neighbouring comparable values are
  // solid; a step that skips a missing value, or touches a point that crosses the reporting change or the 2025-26
  // report figure, is dotted. Every line is joined across the 2022-23 reporting change (marked by the dashed rule);
  // o.split is no longer used to cut it.
  const sel = o.selected;
  const order = [...o.series].sort((a, b) => (a.id === sel) - (b.id === sel));
  const g = svg.append("g");
  const weak = (i) => (o.ghost && i === o.ghost.index) || i === ri;
  for (const s of order) {
    const emph = !sel || s.id === sel, sw = emph && sel ? 3 : 2, op = emph ? 1 : 0.35;
    const idx = s.values.map((v, i) => (v != null ? i : -1)).filter((i) => i >= 0);
    const P = (i) => [x(o.x[i]), y(s.values[i])];
    let run = [];
    const flush = () => {
      if (run.length === 1 && o.split && !weak(run[0])) g.append("circle").attr("cx", P(run[0])[0]).attr("cy", P(run[0])[1]).attr("r", 3).attr("fill", s.color).attr("opacity", op);
      if (run.length > 1) g.append("path").attr("d", d3.line()(run.map(P))).attr("fill", "none").attr("stroke", s.color)
        .attr("stroke-width", sw).attr("stroke-linejoin", "round").attr("stroke-linecap", "round")
        .attr("stroke-dasharray", s.dash ? "5 4" : null).attr("opacity", op);
      run = [];
    };
    for (let k = 0; k < idx.length; k++) {
      const a = idx[k - 1], b = idx[k];
      if (k === 0) { run = [b]; continue; }
      if (b === a + 1 && !weak(a) && !weak(b)) { run.push(b); continue; }
      flush();
      g.append("path").attr("d", d3.line()([P(a), P(b)])).attr("fill", "none").attr("stroke", s.color).attr("stroke-width", sw)
        .attr("stroke-dasharray", "2 4").attr("stroke-linecap", "round").attr("opacity", op);
      run = [b];
    }
    flush();
    // a line with a single value gets a dot so it doesn't vanish
    if (idx.length === 1 && !weak(idx[0])) g.append("circle").attr("cx", P(idx[0])[0]).attr("cy", P(idx[0])[1]).attr("r", 3.5).attr("fill", s.color).attr("opacity", op);
    if (o.ghost && s.values[o.ghost.index] != null) {
      g.append("circle").attr("cx", x(o.x[o.ghost.index])).attr("cy", y(s.values[o.ghost.index])).attr("r", 4)
        .attr("fill", "#fff").attr("stroke", s.color).attr("stroke-width", 1.5).attr("opacity", emph ? 0.9 : 0.3);
    }
  }

  // end labels (last non-null), pushed apart
  const ends = o.series.map((s) => {
    let i = s.values.length - 1; while (i >= 0 && s.values[i] == null) i--;
    return i < 0 ? null : { s, i, v: s.values[i], y: y(s.values[i]) };
  }).filter(Boolean).sort((a, b) => a.y - b.y);
  const gap = narrow ? 26 : 30;
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < gap) ends[k].y = ends[k - 1].y + gap;
  const over = ends.length ? ends[ends.length - 1].y - (H - m.bottom - 18) : 0;
  if (over > 0) ends.forEach((e) => (e.y -= over));
  for (const e of ends) {
    const emph = !sel || e.s.id === sel;
    const lx = x(o.x[e.i]) + 8;
    if (e.i === ri) g.append("circle").attr("cx", x(o.x[e.i])).attr("cy", y(e.v)).attr("r", 4).attr("fill", "#fff")
      .attr("stroke", e.s.color).attr("stroke-width", 2).attr("opacity", emph ? 1 : 0.4);
    else g.append("circle").attr("cx", x(o.x[e.i])).attr("cy", y(e.v)).attr("r", 4).attr("fill", e.s.color)
      .attr("stroke", "#fff").attr("stroke-width", 2).attr("opacity", emph ? 1 : 0.4);
    const t = g.append("text").attr("class", "endlabel").attr("x", lx).attr("y", e.y - 3).attr("opacity", emph ? 1 : 0.55);
    t.append("tspan").text(shorten(e.s.label, narrow ? 12 : 27));
    t.append("tspan").attr("class", "v").attr("x", lx).attr("dy", "1.15em").text(f.full(e.v));
  }

  // hover: crosshair + tooltip for all series at the nearest x
  const cross = svg.append("line").attr("class", "crosshair").attr("y1", m.top).attr("y2", H - m.bottom).attr("opacity", 0);
  const dots = svg.append("g");
  svg.append("rect").attr("x", m.left).attr("y", 0).attr("width", W - m.left - m.right + 20).attr("height", H)
    .attr("fill", "transparent").style("cursor", "crosshair")
    .on("pointermove", (ev) => {
      const [px] = d3.pointer(ev);
      const i = d3.minIndex(o.x, (d) => Math.abs(x(d) - px));
      const xi = x(o.x[i]);
      cross.attr("x1", xi).attr("x2", xi).attr("opacity", 1);
      const rows = o.series.map((s) => ({ s, v: s.values[i] })).filter((r) => r.v != null).sort((a, b) => b.v - a.v);
      dots.selectAll("circle").data(rows).join("circle").attr("cx", xi).attr("cy", (r) => y(r.v)).attr("r", 4.5)
        .attr("fill", (r) => (i === ri ? "#fff" : r.s.color)).attr("stroke", (r) => (i === ri ? r.s.color : "#fff")).attr("stroke-width", 2);
      const note = o.ghost && i === o.ghost.index ? `<div class="n">${esc(o.ghost.note)}</div>` :
        i === ri ? `<div class="n">2025-26: UDISE+ report</div>` :
        (o.breakAt != null && i === o.breakAt ? `<div class="n">First year after the reporting change</div>` : "");
      tip(`<div class="t">${esc(o.xLong ? o.xLong(o.x[i]) : o.x[i])}</div>` + (rows.length ? rows.map((r) =>
        `<div class="row"><span class="k"><i style="background:${r.s.color}"></i>${esc(r.s.label)}</span><span class="v">${f.full(r.v)}</span></div>`).join("")
        : `<div class="n">No data this year</div>`) + note, ev);
    })
    .on("pointerleave", () => { cross.attr("opacity", 0); dots.selectAll("*").remove(); tip(null); });
  if (ri != null) svg.attr("data-report", "1");
  return svg.node();
}

// drop trailing labels where no series has a value (2025-26 when the report has no figure for this measure)
function trimTail(o) {
  // a share a page derives from a missing value (undefined / x) is NaN: treat it as missing
  if (o.series.some((s) => s.values.some((v) => typeof v === "number" && !Number.isFinite(v))))
    o = { ...o, series: o.series.map((s) => ({ ...s, values: s.values.map((v) => (typeof v === "number" && !Number.isFinite(v) ? null : v)) })) };
  let n = o.x.length;
  while (n > 1 && o.series.every((s) => s.values[n - 1] == null)) n--;
  return n === o.x.length ? o : { ...o, x: o.x.slice(0, n), series: o.series.map((s) => ({ ...s, values: s.values.slice(0, n) })) };
}
function reportIndex(o) {
  const i = o.x.findIndex((d) => isReport(d));
  return i > 0 && o.series.some((s) => s.values[i] != null) ? i : null;
}

// x labels: a pair of years ("2023-24 to 2024-25") reads short as "23-24 to 24-25" unless the chart gives its own form
const PAIR = /^20(\d\d)-(\d\d) to 20(\d\d)-(\d\d)$/;
const shortX = (o) => (d) => (o.xShort ? o.xShort(d) : PAIR.test(d) ? d.replace(PAIR, "$1-$2 to $3-$4") : d);
// drop x labels that would touch: keep the first and the last, then each one that clears the label kept before it
// (width estimated from the monospace axis font, about 7px a character at 11.5px)
function thinX(sel) {
  const ns = sel.nodes(), ts = (ns[0]?.tagName === "text" ? ns : sel.selectAll("text").nodes()).filter((t) => t.textContent);
  if (ts.length < 3) return;
  const span = (t) => { const w = t.textContent.length * 7, c = +t.getAttribute("x"); return [c - w / 2, c + w / 2]; };
  const lastL = span(ts[ts.length - 1])[0];
  let prevR = span(ts[0])[1];
  for (let i = 1; i < ts.length - 1; i++) {
    const [l, r] = span(ts[i]);
    if (l > prevR + 8 && r < lastL - 8) prevR = r; else ts[i].textContent = "";
  }
}

// Row labels (monospace, 12.5px: about 7.6px a character). The left margin grows to fit the longest label, up to 42% of
// the chart; a label that still does not fit wraps to two lines where the row has room, otherwise it is cut with "…".
const CH = 7.6;
function leftFor(labels, W, min, pad = 8) {
  const need = (d3.max(labels, (l) => String(l ?? "").length) || 0) * CH + pad + 6;
  return Math.round(Math.max(min, Math.min(need, W * 0.42)));
}
function rowLabel(t, label, room, wrap) {
  const fit = Math.max(4, Math.floor((room - 4) / CH));
  label = String(label ?? "");
  if (label.length <= fit || !wrap || !label.includes(" ")) { t.text(shorten(label, fit)); return; }
  const w = label.split(" "); let cut = 1, best = Infinity;
  for (let j = 1; j < w.length; j++) {
    const a = w.slice(0, j).join(" ").length, b = w.slice(j).join(" ").length, d = Math.max(a, b);
    if (d < best) { best = d; cut = j; }
  }
  t.attr("dy", "-0.25em").append("tspan").text(shorten(w.slice(0, cut).join(" "), fit));
  t.append("tspan").attr("x", room).attr("dy", "1.15em").text(shorten(w.slice(cut).join(" "), fit));
}

function shorten(s, n) { return s.length > n ? s.slice(0, n - 1) + "…" : s; }

/**
 * choropleth(el, opts)
 *  features: GeoJSON features, idOf(f), nameOf(f), value(id) -> number|null, fmt, noteOf(f) -> string,
 *  onClick(id, f), extraOf(id) -> html line for the tooltip, highlight: id, label: legend title
 */
export function choropleth(el, o) {
  el.innerHTML = "";
  const W = Math.max(300, el.clientWidth);
  const H = Math.round(W * (W < 560 ? 1.05 : 0.82));
  const f = FMT[o.fmt];
  const fc = { type: "FeatureCollection", features: o.features };
  const proj = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], fc);
  const path = d3.geoPath(proj);
  const vals = o.features.map((ft) => o.value(o.idOf(ft))).filter((v) => v != null && !Number.isNaN(v));
  const ramp = o.diverging ? divRamp(o.diverging) : COLORS.seq;
  const bins = o.diverging ? divBins(vals, o.fmt) : quantBins(vals, o.fmt);
  const color = (v) => (v == null || Number.isNaN(v) ? COLORS.none : ramp[bins.index(v)]);
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", o.aria || "");
  const stateMap = o.features.length <= 40;
  svg.append("g").selectAll("path").data(o.features).join("path")
    .attr("class", o.onClick ? "state-path map-area" : "map-area").attr("d", path)
    .attr("fill", (ft) => color(o.value(o.idOf(ft))))
    // as on the home map: state maps drawn with graphite borders, district maps with thin white lines
    .attr("stroke", (ft) => (o.highlight && o.idOf(ft) === o.highlight ? COLORS.ink : stateMap ? "#141414" : "#fff"))
    .attr("stroke-width", (ft) => (o.highlight && o.idOf(ft) === o.highlight ? 2.4 : stateMap ? 0.6 : 0.35))
    .on("pointermove", (ev, ft) => {
      const id = o.idOf(ft), v = o.value(id), note = o.noteOf ? o.noteOf(ft, v) : "";
      tip(`<div class="t">${esc(o.nameOf(ft))}</div><div class="row"><span class="k">${esc(o.label || "")}</span><span class="v">${v == null ? (o.missing || "No data") : f.full(v)}</span></div>`
        + (o.extraOf ? o.extraOf(id) : "") + (note ? `<div class="n">${esc(note)}</div>` : "")
        + (o.onClick ? `<div class="n">${esc(o.clickHint || "Click to open")}</div>` : ""), ev);
    })
    .on("pointerleave", () => tip(null))
    .on("click", (ev, ft) => { tip(null); if (o.onClick && o.idOf(ft)) o.onClick(o.idOf(ft), ft); });
  // legend
  if (o.legendEl) {
    o.legendEl.innerHTML = bins.labels(f).map((lab, i) => `<span class="bin"><i style="background:${ramp[i]}"></i><span>${lab}</span></span>`).join("")
      + `<span class="brk"></span><span class="na"><i></i>${esc(o.missing || "No data")}</span>` + (o.legendNote ? `<span class="na">${o.legendNote}</span>` : "");
  }
  // the boundaries are used under CC BY 4.0, which asks for credit: a small line under every map
  d3.select(el).append("p").attr("class", "map-credit").text("Boundaries: Local Government Directory via bharatlas (CC BY 4.0).");
  return svg.node();
}

// five equal-count-ish bins with readable breaks
function quantBins(vals, fmt) {
  const n = COLORS.seq.length;
  if (!vals.length) return { index: () => 0, labels: () => [] };
  const q = d3.scaleQuantile(vals, d3.range(n));
  let cuts = q.quantiles();
  const step = fmt === "pct" || fmt === "rate" ? 0.01 : fmt === "ratio" ? 1 : niceStep(d3.max(vals));
  cuts = [...new Set(cuts.map((c) => Math.round(c / step) * step))];
  // a share cannot pass 100%, so a break rounded up to 100% (or past the highest value) would make an empty "100%+" bin
  cuts = cuts.filter((c) => c > d3.min(vals) && c < d3.max(vals) && !((fmt === "pct" || fmt === "rate") && c >= 1));
  const idx = (v) => { let i = 0; while (i < cuts.length && v >= cuts[i]) i++; return Math.min(i, n - 1); };
  const f = FMT[fmt];
  return {
    index: idx,
    labels: () => {
      const lo = d3.min(vals), hi = d3.max(vals);
      const edges = [lo, ...cuts, hi];
      return edges.slice(0, -1).map((e, i) => (i === 0 ? `< ${f.axis(edges[1] ?? hi)}` : i === edges.length - 2 ? `${f.axis(e)}+` : `${f.axis(e)} to ${f.axis(edges[i + 1])}`));
    },
  };
}
// five bins centred on zero (for change): fall a lot, fall, about the same, rise, rise a lot
function divBins(vals, fmt) {
  const f = FMT[fmt];
  const abs = vals.map(Math.abs).sort(d3.ascending);
  // shares and rates cut at +-2 points and a rounded 60th percentile; ratios (e.g. a PTR gap) at +-0.5 and a whole number
  const R = fmt === "ratio", b = R ? 0.5 : 0.02, step = R ? 1 : 0.05;
  let a = Math.round((d3.quantile(abs, 0.6) || step * 2) / step) * step;
  if (a <= b) a = step;
  const cuts = [-a, -b, b, a];
  const sgn = (v) => (v > 0 ? "+" : "") + (R ? f.full(v) : f.axis(v));
  return {
    index: (v) => { let i = 0; while (i < 4 && v >= cuts[i]) i++; return i; },
    labels: () => [`below ${sgn(-a)}`, `${sgn(-a)} to ${sgn(-b)}`, `${sgn(-b)} to ${sgn(b)}`, `${sgn(b)} to ${sgn(a)}`, `above ${sgn(a)}`],
  };
}
function niceStep(max) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, max))) - 1); return p; }

// ---------------------------------------------------------------- shared bits
function svgFor(el, W, H, aria) {
  el.innerHTML = "";
  return d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", aria || "");
}
function yAxis(svg, y, ticks, x1, x2, f) {
  svg.append("g").selectAll("line").data(ticks).join("line").attr("class", "gridline")
    .attr("x1", x1).attr("x2", x2).attr("y1", (d) => y(d)).attr("y2", (d) => y(d));
  svg.append("g").attr("class", "axis").selectAll("text").data(ticks).join("text")
    .attr("x", x1 - 8).attr("y", (d) => y(d)).attr("dy", "0.32em").attr("text-anchor", "end").text((d) => f.axis(d));
}
function fmtShare(s, d = 1) { return (s * 100).toFixed(d) + "%"; }

/**
 * barChart(el, opts): vertical bars, optionally stacked.
 *  x: labels, series: [{id, label, color, values}], fmt, xShort, breakAt (index of the first bar after the break),
 *  marks: {index: note} (tooltip note for a bar)
 */
export function barChart(el, o) {
  o = trimTail(o);
  const ri = reportIndex(o);
  const W = Math.max(300, el.clientWidth), narrow = W < 560, H = narrow ? 240 : 290;
  const m = { top: 26, right: 12, bottom: 30, left: narrow ? 44 : 56 };
  const f = FMT[o.fmt];
  const svg = svgFor(el, W, H, o.aria);
  const x = d3.scaleBand(o.x, [m.left, W - m.right]).padding(0.28);
  const tot = o.x.map((_, i) => d3.sum(o.series, (s) => s.values[i] || 0));
  const y = d3.scaleLinear([0, d3.max(tot) * 1.08 || 1], [H - m.bottom, m.top]).nice(5);
  yAxis(svg, y, y.ticks(narrow ? 4 : 5), m.left, W - m.right, f);
  thinX(svg.append("g").attr("class", "axis").selectAll("text").data(o.x).join("text").attr("x", (d) => x(d) + x.bandwidth() / 2)
    .attr("y", H - m.bottom + 18).attr("text-anchor", "middle").text(shortX(o)));
  if (o.breakAt != null) {
    const bx = (x(o.x[o.breakAt - 1]) + x.bandwidth() + x(o.x[o.breakAt])) / 2;
    svg.append("line").attr("class", "breakline").attr("x1", bx).attr("x2", bx).attr("y1", m.top - 14).attr("y2", H - m.bottom);
    svg.append("text").attr("class", "breaklabel").attr("x", bx + 4).attr("y", m.top - 6).text(o.breakLabel || "Reporting change");
  }
  const g = svg.append("g");
  o.x.forEach((lab, i) => {
    let acc = 0;
    o.series.forEach((s, k) => {
      const v = s.values[i] || 0;
      if (!v) return;
      const y0 = y(acc), y1 = y(acc + v);
      acc += v;
      const r = g.append("rect").attr("x", x(lab)).attr("width", x.bandwidth()).attr("y", y1).attr("height", Math.max(0, y0 - y1 - (k ? 2 : 0)))
        .attr("fill", s.color);
      if (i === ri) r.attr("fill-opacity", 0.45).attr("stroke", s.color).attr("stroke-width", 1.5).attr("stroke-dasharray", "3 2");
    });
    if (o.labels !== false && tot[i] && !narrow) g.append("text").attr("class", "barlabel").attr("x", x(lab) + x.bandwidth() / 2).attr("y", y(tot[i]) - 5)
      .attr("text-anchor", "middle").text(f.axis(tot[i]));
    g.append("rect").attr("x", x(lab) - (x.step() - x.bandwidth()) / 2).attr("width", x.step()).attr("y", m.top).attr("height", H - m.top - m.bottom)
      .attr("fill", "transparent").on("pointermove", (ev) => {
        const rows = o.series.filter((s) => s.values[i] != null);
        const note = o.marks && o.marks[i] ? `<div class="n">${esc(o.marks[i])}</div>` : i === ri ? `<div class="n">2025-26: UDISE+ report</div>` : "";
        tip(`<div class="t">${esc(o.xLong ? o.xLong(lab) : lab)}</div>` + rows.map((s) => `<div class="row"><span class="k"><i style="background:${s.color}"></i>${esc(s.label)}</span><span class="v">${f.full(s.values[i])}</span></div>`).join("")
          + (rows.length > 1 ? `<div class="row"><span class="k">Total</span><span class="v">${f.full(tot[i])}</span></div>` : "") + note, ev);
      }).on("pointerleave", () => tip(null));
  });
  if (ri != null) svg.attr("data-report", "1");
  return svg.node();
}

/**
 * stackRows(el, opts): one 100% bar per row (e.g. per year), split by keys.
 *  rows: [{label, values: [counts by key]}], keys: [{id, label, color}]; shares are computed per row.
 */
export function stackRows(el, o) {
  const W = Math.max(300, el.clientWidth), narrow = W < 560;
  const rowH = o.rowH || (narrow ? 26 : 30), gap = 10;
  const m = { top: 22, right: 8, bottom: 8, left: leftFor(o.rows.map((r) => r.label), W, o.labelW || (narrow ? 62 : 74)) };
  const H = m.top + o.rows.length * (rowH + gap) + m.bottom;
  const svg = svgFor(el, W, H, o.aria);
  const x = d3.scaleLinear([0, 1], [m.left, W - m.right]);
  svg.append("g").attr("class", "axis").selectAll("text").data([0, 0.25, 0.5, 0.75, 1]).join("text")
    .attr("x", (d) => x(d)).attr("y", 12).attr("text-anchor", (d) => (d === 0 ? "start" : d === 1 ? "end" : "middle")).text((d) => Math.round(d * 100) + "%");
  o.rows.forEach((r, i) => {
    const yy = m.top + i * (rowH + gap);
    const tot = d3.sum(r.values, (v) => v || 0);
    rowLabel(svg.append("text").attr("class", "axis rowlabel").attr("x", m.left - 8).attr("y", yy + rowH / 2).attr("dy", "0.32em").attr("text-anchor", "end"), r.label, m.left - 8, true);
    if (!tot) { svg.append("text").attr("class", "note-svg").attr("x", m.left).attr("y", yy + rowH / 2).attr("dy", "0.32em").text(r.empty || "No data"); return; }
    let acc = 0;
    o.keys.forEach((k, j) => {
      const v = r.values[j] || 0, s = v / tot;
      if (!v) return;
      const x0 = x(acc), x1 = x(acc + s);
      acc += s;
      svg.append("rect").attr("x", x0).attr("y", yy).attr("height", rowH).attr("width", Math.max(0.5, x1 - x0 - 2)).attr("fill", k.color)
        .on("pointermove", (ev) => tip(`<div class="t">${esc(r.label)}</div><div class="row"><span class="k"><i style="background:${k.color}"></i>${esc(k.label)}</span><span class="v">${fmtShare(s)}</span></div><div class="row"><span class="k">${esc(o.unit || "Number")}</span><span class="v">${FMT.count.full(v)}</span></div>`, ev))
        .on("pointerleave", () => tip(null));
      if (x1 - x0 > 40) svg.append("text").attr("class", "seglabel").attr("x", x0 + 5).attr("y", yy + rowH / 2).attr("dy", "0.32em")
        .attr("fill", d3.hsl(k.color).l > 0.62 ? "#14161c" : "#fff").style("pointer-events", "none").text(fmtShare(s, 0));
    });
  });
  return svg.node();
}

/**
 * dumbbell(el, opts): one row per item, a hollow dot for the start and a filled dot for the end value.
 *  rows: [{label, a, b}] or a section header {section: "Social Category"}, aLabel, bLabel, fmt, colorB,
 *  ref: {value, label} draws a reference line (e.g. all children) to compare each row against
 */
export function dumbbell(el, o) {
  const W = Math.max(300, el.clientWidth), narrow = W < 560;
  const rowH = 32, secH = 26, m = { top: o.ref ? 44 : 30, right: 24, bottom: 10, left: leftFor(o.rows.filter((r) => !r.section).map((r) => r.label), W, o.labelW || (narrow ? 70 : 90), 10) };
  const H = m.top + d3.sum(o.rows, (r) => (r.section ? secH : rowH)) + m.bottom;
  const f = FMT[o.fmt];
  const svg = svgFor(el, W, H, o.aria);
  const vals = o.rows.flatMap((r) => [r.a, r.b]).concat(o.ref ? [o.ref.value] : []).filter((v) => v != null);
  const x = d3.scaleLinear([o.min0 === false ? d3.min(vals) * 0.9 : 0, d3.max(vals) * 1.05 || 1], [m.left, W - m.right]).nice(4);
  const ticks = x.ticks(narrow ? 3 : 5);
  svg.append("g").selectAll("line").data(ticks).join("line").attr("class", "gridline").attr("x1", (d) => x(d)).attr("x2", (d) => x(d)).attr("y1", m.top - 6).attr("y2", H - m.bottom);
  thinX(svg.append("g").attr("class", "axis").selectAll("text").data(ticks).join("text").attr("x", (d) => x(d)).attr("y", m.top - 12).attr("text-anchor", "middle").text((d) => f.axis(d)));
  if (o.ref && o.ref.value != null) {
    svg.append("line").attr("x1", x(o.ref.value)).attr("x2", x(o.ref.value)).attr("y1", m.top - 4).attr("y2", H - m.bottom).attr("stroke", "#14161c").attr("stroke-dasharray", "4 3");
    svg.append("text").attr("class", "breaklabel").attr("x", x(o.ref.value)).attr("y", 12).attr("text-anchor", x(o.ref.value) > W * 0.7 ? "end" : "middle").text(`${o.ref.label} ${f.full(o.ref.value)}`);
  }
  const cB = o.colorB || "#1f5fbf";
  let yy0 = m.top;
  o.rows.forEach((r) => {
    if (r.section) {
      svg.append("text").attr("class", "axis sectionlabel").attr("x", 0).attr("y", yy0 + secH - 8).style("font-size", "12px").style("font-weight", 600).style("fill", COLORS.ink).text(r.section);
      yy0 += secH; return;
    }
    const yy = yy0 + rowH / 2; yy0 += rowH;
    rowLabel(svg.append("text").attr("class", "axis rowlabel").attr("x", m.left - 10).attr("y", yy).attr("dy", "0.32em").attr("text-anchor", "end"), r.label, m.left - 10, true);
    if (r.b == null) { svg.append("text").attr("class", "note-svg").attr("x", m.left + 4).attr("y", yy).attr("dy", "0.32em").text(r.note || "No data"); return; }
    if (r.a != null) {
      svg.append("line").attr("x1", x(r.a)).attr("x2", x(r.b)).attr("y1", yy).attr("y2", yy).attr("stroke", "#c5cad3").attr("stroke-width", 3);
      svg.append("circle").attr("cx", x(r.a)).attr("cy", yy).attr("r", 6).attr("fill", "#fff").attr("stroke", "#8a8a8a").attr("stroke-width", 2);
    }
    svg.append("circle").attr("cx", x(r.b)).attr("cy", yy).attr("r", 6.5).attr("fill", cB).attr("stroke", "#fff").attr("stroke-width", 1.5);
    // the value sits beside the filled (latest) dot, on the side away from the earlier dot
    const leftSide = r.a != null && r.b < r.a && x(r.b) - m.left > 40;
    svg.append("text").attr("class", "barlabel").attr("x", leftSide ? x(r.b) - 12 : x(Math.max(r.a ?? r.b, r.b)) + 12).attr("text-anchor", leftSide ? "end" : "start").attr("y", yy).attr("dy", "0.32em").text(f.full(r.b));
    svg.append("rect").attr("x", m.left).attr("y", yy - rowH / 2).attr("width", W - m.left - m.right).attr("height", rowH).attr("fill", "transparent")
      .on("pointermove", (ev) => tip(`<div class="t">${esc(r.label)}</div><div class="row"><span class="k">${esc(o.aLabel)}</span><span class="v">${f.full(r.a)}</span></div><div class="row"><span class="k">${esc(o.bLabel)}</span><span class="v">${f.full(r.b)}</span></div>${r.extra || ""}`, ev))
      .on("pointerleave", () => tip(null));
  });
  return svg.node();
}

/**
 * rankBars(el, opts): sorted horizontal bars, one per place.
 *  items: [{id, label, value, note, extra}], fmt, label, highlight: id, onClick(id), missing: text for nulls
 */
export function rankBars(el, o) {
  const W = Math.max(300, el.clientWidth), narrow = W < 560;
  const items = [...o.items].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
  const rowH = 20, m = { top: 22, right: narrow ? 56 : 72, bottom: 6, left: leftFor(items.map((d) => d.label), W, narrow ? 90 : 120) };
  const H = m.top + items.length * rowH + m.bottom;
  const f = FMT[o.fmt];
  const svg = svgFor(el, W, H, o.aria);
  const vals = items.map((d) => d.value).filter((v) => v != null);
  const x = d3.scaleLinear([Math.min(0, d3.min(vals) ?? 0), d3.max(vals) || 1], [m.left, W - m.right]).nice(4);
  const ticks = x.ticks(narrow ? 3 : 5);
  svg.append("g").selectAll("line").data(ticks).join("line").attr("class", "gridline").attr("x1", (d) => x(d)).attr("x2", (d) => x(d)).attr("y1", m.top - 4).attr("y2", H - m.bottom);
  thinX(svg.append("g").attr("class", "axis").selectAll("text").data(ticks).join("text").attr("x", (d) => x(d)).attr("y", 12).attr("text-anchor", "middle").text((d) => f.axis(d)));
  items.forEach((d, i) => {
    const yy = m.top + i * rowH, hi = o.highlight && d.id === o.highlight;
    const g = svg.append("g").style("cursor", o.onClick ? "pointer" : null);
    g.append("text").attr("class", "axis rowlabel").attr("x", m.left - 8).attr("y", yy + rowH / 2).attr("dy", "0.32em").attr("text-anchor", "end")
      .style("font-weight", hi ? 600 : null).style("fill", hi ? COLORS.ink : null).call((t) => rowLabel(t, d.label, m.left - 8, false));
    if (d.value == null) {
      g.append("text").attr("class", "note-svg").attr("x", x(0) + 4).attr("y", yy + rowH / 2).attr("dy", "0.32em").text(d.note || o.missing || "No data");
    } else {
      const x0 = x(Math.min(0, d.value)), x1 = x(Math.max(0, d.value));
      g.append("rect").attr("x", x0).attr("y", yy + 3).attr("height", rowH - 6).attr("width", Math.max(1, x1 - x0)).attr("rx", 2)
        .attr("fill", hi ? COLORS.chartOrange : (o.color || "#1f5fbf"));
      g.append("text").attr("class", "barlabel").attr("x", x1 + 4).attr("y", yy + rowH / 2).attr("dy", "0.32em").text(f.full(d.value));
    }
    g.append("rect").attr("x", 0).attr("y", yy).attr("width", W).attr("height", rowH).attr("fill", "transparent")
      .on("pointermove", (ev) => tip(`<div class="t">${esc(d.label)}</div><div class="row"><span class="k">${esc(o.label || "")}</span><span class="v">${d.value == null ? esc(d.note || o.missing || "No data") : f.full(d.value)}</span></div>${d.extra || ""}${o.onClick ? `<div class="n">${esc(o.clickHint || "Click to open")}</div>` : ""}`, ev))
      .on("pointerleave", () => tip(null))
      .on("click", () => { tip(null); if (o.onClick) o.onClick(d.id); });
  });
  return svg.node();
}

/**
 * scatter(el, opts): one dot per place, two measures.
 *  points: [{id, label, x, y}], xLabel, yLabel, fmtX, fmtY, highlight
 */
export function scatter(el, o) {
  const W = Math.max(300, el.clientWidth), narrow = W < 560, H = narrow ? 300 : 400;
  const m = { top: 22, right: 16, bottom: 44, left: narrow ? 48 : 60 };
  const fx = FMT[o.fmtX], fy = FMT[o.fmtY];
  const svg = svgFor(el, W, H, o.aria);
  const pts = o.points.filter((p) => p.x != null && p.y != null);
  const x = d3.scaleLinear([0, d3.max(pts, (p) => p.x) || 1], [m.left, W - m.right]).nice(5);
  const y = d3.scaleLinear([0, d3.max(pts, (p) => p.y) || 1], [H - m.bottom, m.top]).nice(5);
  yAxis(svg, y, y.ticks(5), m.left, W - m.right, fy);
  const xt = x.ticks(narrow ? 4 : 6);
  svg.append("g").selectAll("line").data(xt).join("line").attr("class", "gridline").attr("x1", (d) => x(d)).attr("x2", (d) => x(d)).attr("y1", m.top).attr("y2", H - m.bottom);
  thinX(svg.append("g").attr("class", "axis").selectAll("text").data(xt).join("text").attr("x", (d) => x(d)).attr("y", H - m.bottom + 18).attr("text-anchor", "middle").text((d) => fx.axis(d)));
  svg.append("text").attr("class", "axis axis-title").attr("x", W - m.right).attr("y", H - 6).attr("text-anchor", "end").text(o.xLabel);
  svg.append("text").attr("class", "axis axis-title").attr("x", m.left).attr("y", m.top - 8).text("↑ " + o.yLabel);
  const g = svg.append("g");
  const r = pts.length > 120 ? 4 : 5.5;
  const order = [...pts].sort((a, b) => (a.id === o.highlight) - (b.id === o.highlight));
  g.selectAll("circle").data(order).join("circle").attr("cx", (p) => x(p.x)).attr("cy", (p) => y(p.y)).attr("r", (p) => (p.id === o.highlight ? r + 2 : r))
    .attr("fill", (p) => (p.id === o.highlight ? COLORS.chartOrange : "#1f5fbf")).attr("fill-opacity", (p) => (p.id === o.highlight ? 1 : 0.7))
    .attr("stroke", "#fff").attr("stroke-width", 1.5)
    .on("pointermove", (ev, p) => tip(`<div class="t">${esc(p.label)}</div><div class="row"><span class="k">${esc(o.xLabel)}</span><span class="v">${fx.full(p.x)}</span></div><div class="row"><span class="k">${esc(o.yLabel)}</span><span class="v">${fy.full(p.y)}</span></div>`, ev))
    .on("pointerleave", () => tip(null));
  if (o.trend && pts.length >= 5) {
    const mx = d3.mean(pts, (p) => p.x), my = d3.mean(pts, (p) => p.y);
    const sxy = d3.sum(pts, (p) => (p.x - mx) * (p.y - my)), sxx = d3.sum(pts, (p) => (p.x - mx) ** 2);
    if (sxx) {
      const b = sxy / sxx, a = my - b * mx, [d0, d1] = x.domain();
      const x0 = Math.max(d0, d3.min(pts, (p) => p.x)), x1 = Math.min(d1, d3.max(pts, (p) => p.x));
      svg.insert("line", "g").attr("x1", x(x0)).attr("x2", x(x1)).attr("y1", y(a + b * x0)).attr("y2", y(a + b * x1)).attr("stroke", "#8a8a8a").attr("stroke-width", 1.5).attr("stroke-dasharray", "5 4");
    }
  }
  if (pts.length <= 40) {
    const lab = new Set([...d3.sort(pts, (p) => -p.x).slice(0, 2), ...d3.sort(pts, (p) => -p.y).slice(0, 2), ...pts.filter((p) => p.id === o.highlight)]);
    // label only where it does not collide with a label already placed; the highlighted place goes first
    const placed = [], lg = g.append("g");
    [...lab].sort((a, b) => (b.id === o.highlight) - (a.id === o.highlight)).forEach((p) => {
      const t = shorten(p.label, 18), px = x(p.x), py = y(p.y), w = t.length * 6.2, left = px + 8 + w > W - m.right;
      const bx = left ? px - 8 - w : px + 8;
      if (placed.some((q) => Math.abs(q.y - py) < 13 && bx < q.x + q.w && bx + w > q.x)) return;
      placed.push({ x: bx, y: py, w });
      lg.append("text").attr("class", "dotlabel").attr("x", left ? px - 8 : px + 8).attr("text-anchor", left ? "end" : "start").attr("y", py).attr("dy", "0.32em").text(t);
    });
  }
  return svg.node();
}

/**
 * changeBars(el, opts): horizontal bars that can go below zero, one row per item, one bar per key (grouped).
 *  rows: [{label, values: [v by key], notes: [text by key]}], keys: [{label, color}], fmt, signed (show + on positives)
 */
export function changeBars(el, o) {
  const W = Math.max(300, el.clientWidth), narrow = W < 560;
  const k = o.keys.length, barH = 14, rowH = k * barH + 4 + 14;
  const m = { top: 24, right: narrow ? 52 : 64, bottom: 8, left: leftFor(o.rows.map((r) => r.label), W, o.labelW || (narrow ? 104 : 120)) };
  const H = m.top + o.rows.length * rowH + m.bottom;
  const f = FMT[o.fmt];
  const svg = svgFor(el, W, H, o.aria);
  const vals = o.rows.flatMap((r) => r.values).filter((v) => v != null);
  const lo = Math.min(0, d3.min(vals) ?? 0), hi = Math.max(0, d3.max(vals) ?? 0);
  const x = d3.scaleLinear([lo, hi || 0.01], [m.left + (lo < 0 ? 46 : 0), W - m.right]).nice(4);
  const ticks = x.ticks(narrow ? 3 : 5);
  svg.append("g").selectAll("line").data(ticks).join("line").attr("class", "gridline").attr("x1", (d) => x(d)).attr("x2", (d) => x(d)).attr("y1", m.top - 4).attr("y2", H - m.bottom);
  thinX(svg.append("g").attr("class", "axis").selectAll("text").data(ticks).join("text").attr("x", (d) => x(d)).attr("y", 12).attr("text-anchor", "middle").text((d) => (d > 0 && o.signed ? "+" : "") + f.axis(d)));
  svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", m.top - 4).attr("y2", H - m.bottom).attr("stroke", "#5b616e");
  const sg = (v) => (v > 0 && o.signed ? "+" : v < 0 ? "−" : "") + f.full(Math.abs(v));
  o.rows.forEach((r, i) => {
    const yy = m.top + i * rowH + 7;
    // long names wrap to two lines on a narrow screen instead of being cut
    const rl = svg.append("text").attr("class", "axis rowlabel").attr("x", m.left - 8).attr("y", yy + (k * barH) / 2).attr("dy", "0.32em").attr("text-anchor", "end");
    rowLabel(rl, r.label, m.left - 8, true);
    r.values.forEach((v, j) => {
      const by = yy + j * barH;
      if (v == null) { svg.append("text").attr("class", "note-svg").attr("x", x(0) + 4).attr("y", by + barH / 2).attr("dy", "0.32em").text("No data"); return; }
      const x0 = x(Math.min(0, v)), x1 = x(Math.max(0, v));
      svg.append("rect").attr("x", x0).attr("y", by + 1).attr("height", barH - 3).attr("width", Math.max(1, x1 - x0)).attr("rx", 2).attr("fill", o.keys[j].color);
      svg.append("text").attr("class", "barlabel").attr("x", v < 0 ? x0 - 4 : x1 + 4).attr("y", by + barH / 2).attr("dy", "0.32em").attr("text-anchor", v < 0 ? "end" : "start").text(sg(v));
    });
    svg.append("rect").attr("x", 0).attr("y", yy - 4).attr("width", W).attr("height", rowH).attr("fill", "transparent")
      .on("pointermove", (ev) => tip(`<div class="t">${esc(r.label)}</div>` + o.keys.map((kk, j) => `<div class="row"><span class="k"><i style="background:${kk.color}"></i>${esc(kk.label)}</span><span class="v">${r.values[j] == null ? "–" : sg(r.values[j])}</span></div>${r.notes?.[j] ? `<div class="n">${esc(r.notes[j])}</div>` : ""}`).join(""), ev))
      .on("pointerleave", () => tip(null));
  });
  return svg.node();
}

/**
 * stackBars(el, opts): horizontal stacked bars of numbers (not shares), one row per item, sorted as given.
 *  rows: [{label, values: [v by key]}], keys: [{label, color}], fmt
 */
export function stackBars(el, o) {
  const W = Math.max(300, el.clientWidth), narrow = W < 560;
  const rowH = 22, m = { top: 22, right: narrow ? 48 : 64, bottom: 6, left: leftFor(o.rows.map((r) => r.label), W, narrow ? 90 : 120) };
  const H = m.top + o.rows.length * rowH + m.bottom;
  const f = FMT[o.fmt || "count"];
  const svg = svgFor(el, W, H, o.aria);
  const tot = o.rows.map((r) => r.values.reduce((a, v) => a + (v || 0), 0));
  const x = d3.scaleLinear([0, d3.max(tot) || 1], [m.left, W - m.right]).nice(4);
  const ticks = x.ticks(narrow ? 3 : 5);
  svg.append("g").selectAll("line").data(ticks).join("line").attr("class", "gridline").attr("x1", (d) => x(d)).attr("x2", (d) => x(d)).attr("y1", m.top - 4).attr("y2", H - m.bottom);
  thinX(svg.append("g").attr("class", "axis").selectAll("text").data(ticks).join("text").attr("x", (d) => x(d)).attr("y", 12).attr("text-anchor", "middle").text((d) => f.axis(d)));
  o.rows.forEach((r, i) => {
    const yy = m.top + i * rowH;
    svg.append("text").attr("class", "axis rowlabel").attr("x", m.left - 8).attr("y", yy + rowH / 2).attr("dy", "0.32em").attr("text-anchor", "end").call((t) => rowLabel(t, r.label, m.left - 8, false));
    let acc = 0;
    r.values.forEach((v, j) => {
      if (!v) return;
      svg.append("rect").attr("x", x(acc)).attr("y", yy + 3).attr("height", rowH - 6).attr("width", Math.max(1, x(acc + v) - x(acc) - (j ? 0 : 2))).attr("fill", o.keys[j].color);
      acc += v;
    });
    svg.append("text").attr("class", "barlabel").attr("x", x(tot[i]) + 4).attr("y", yy + rowH / 2).attr("dy", "0.32em").text(f.axis(tot[i]));
    svg.append("rect").attr("x", 0).attr("y", yy).attr("width", W).attr("height", rowH).attr("fill", "transparent")
      .on("pointermove", (ev) => tip(`<div class="t">${esc(r.label)}</div>` + o.keys.map((k, j) => `<div class="row"><span class="k"><i style="background:${k.color}"></i>${esc(k.label)}</span><span class="v">${f.full(r.values[j] || 0)}</span></div>`).join("")
        + `<div class="row"><span class="k">Total</span><span class="v">${f.full(tot[i])}</span></div>${r.extra || ""}`, ev))
      .on("pointerleave", () => tip(null));
  });
  return svg.node();
}
