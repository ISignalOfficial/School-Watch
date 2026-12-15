// Explorer: one measure, compared by a lens, with an optional second lens as a filter ("two at once").
// Views: Over time (places), Ranking (states or a state's districts), Map (states -> districts), Groups (one place), Two measures (scatter).
import { load, FMT, COLORS, esc, tableHTML, downloadCSV, downloadPNG, copyLink, tools, readHash, isReport, RTE30_NOTE, unitName } from "./core.js";
import { lineChart, choropleth, rankBars, scatter } from "./charts.js";

const SLOT = ["#1f5fbf", "#c62f25", "#b07d00", "#8a8a8a"];
const VIEWS = [["time", "Over time"], ["rank", "Ranking"], ["map", "Map"], ["groups", "Groups"], ["scatter", "Two measures"]];
let C, T, E, LENS = {}, GEO, el = {};

/**
 * cfg: {topic, measures: [{id, label, fmt, share: bool}], lenses: [ids], defaults: {lens, value, measure},
 *       baseKey: "schools" (district/state base used for the small-place rule), minBase, baseLabel ("schools"),
 *       mapMeasure(measureId) -> measure id to shade (maps shade shares or rates only)}
 */
// C.years: the labels of the time axis (Progression uses pairs of years); C.breakAt: index of the 2022-23 reporting change on that axis
const YRS = () => (C.years === "flows" ? T.meta.flows : C.years || T.meta.years);
const LAST = () => YRS().length - 1;
// the last year of microdata: the explorer opens on it (2025-26, the last year, is from the UDISE+ report, states only)
const DEF = () => (isReport(YRS()[LAST()]) ? LAST() - 1 : LAST());
const BRK = () => (C.breakAt === undefined ? 4 : C.breakAt);
// measures built from enrolment, which UDISE+ counts child by child from 2022-23: their lines stop at 2021-22 and restart
const ENROL = /children|girls_pct|cwsn_pct|overage|pupil_teacher|ptr_over|^girls_with|^cwsn_with/;
const SPLIT = (id) => ENROL.test(id);
// a measure whose present definition applies from a later year (C.startAt) has no line before that year
const fromStart = (v) => { const s = C.startAt?.(E.measure); return s == null || !v ? v : v.map((x, i) => (i < s ? null : x)); };
export function initExplorer(cfg, topicState) {
  C = cfg; T = topicState;
  T.meta.lenses.forEach((l) => (LENS[l.id] = l));
  const d = cfg.defaults;
  E = { view: "time", measure: d.measure, lens: d.lens, value: d.value, filter: "", places: T.place && T.place !== "india" ? ["india", T.place] : ["india"], year: DEF(), scope: "states", _place: T.place,
        lens2: d.lens2 || d.lens, value2: d.value2 || d.value, groups: null };
  // a shared link restores the view: ex=view~measure~lens~value~filter~scope~year
  const h = readHash().ex;
  if (h) {
    const [view, m, lens, value, filter, scope, year] = h.split("~");
    if (VIEWS.some(([k]) => k === view) && (view !== "scatter" || (cfg.pairs || []).length)) E.view = view;
    if (cfg.measures.some((x) => x.id === m)) E.measure = m;
    if (cfg.lenses.includes(lens)) { E.lens = lens; E.value = LENS[lens].values.includes(value) ? value : firstValue(lens); }
    E.filter = filter || ""; E.scope = scope === "states" || T.names[scope] ? scope : "states"; E.year = Math.min(LAST(), Math.max(0, year === undefined || year === "" ? DEF() : +year));
    setTimeout(() => document.getElementById("explore").scrollIntoView(), 300);
  }
  const root = document.getElementById("explore");
  root.innerHTML = `
    <div class="wrap">
      <p class="kicker">Explore</p>
      <h2>${esc(cfg.title)}</h2>
      <p class="lede">${cfg.lede}</p>
      <div class="card">
        <div class="ex-controls">
          <label>Measure <select data-k="measure">${cfg.measures.map((m) => `<option value="${m.id}">${esc(m.label)}</option>`).join("")}</select></label>
          <label>Compare by <select data-k="lens">${cfg.lenses.map((l) => `<option value="${l}">${esc(LENS[l].label)}</option>`).join("")}</select></label>
          <label class="ex-value">Group <select data-k="value"></select></label>
          <label class="ex-filter">Only <select data-k="filter"></select></label>
        </div>
        <div class="tabs views" role="tablist" aria-label="View">${VIEWS.filter(([k]) => k !== "scatter" || (cfg.pairs || []).length).map(([k, l]) => `<button role="tab" data-view-k="${k}">${l}</button>`).join("")}</div>
        <div class="ex-sub"></div>
        <p class="map-title ex-title"></p>
        <div class="map-legend" hidden></div>
        <div class="ex-chart chart"></div>
        <p class="note ex-note"></p>
        <details class="table-view"><summary>Show as a table</summary><div class="scroll-x"></div></details>
        <div class="tools"></div>
      </div>
    </div>`;
  el = { root, sub: root.querySelector(".ex-sub"), chart: root.querySelector(".ex-chart"), note: root.querySelector(".ex-note"),
         legend: root.querySelector(".map-legend"), title: root.querySelector(".ex-title"), table: root.querySelector(".table-view div"), tools: root.querySelector(".tools") };
  root.querySelectorAll("select[data-k]").forEach((s) => (s.onchange = () => {
    E[s.dataset.k] = s.value;
    if (s.dataset.k === "lens") { E.value = firstValue(E.lens); E.filter = ""; E.groups = null; }
    if (s.dataset.k === "year") E.year = +s.value;
    render();
  }));
  root.querySelectorAll("[data-view-k]").forEach((b) => (b.onclick = () => { E.view = b.dataset.viewK; render(); }));
  render();
}
// the place chosen in the place bar: the explorer compares it with India (and ranks or maps its districts)
export function refreshExplorer() {
  if (!C) return;
  if (E._place !== T.place) {
    E.places = E.places.filter((x) => x !== E._place && x !== T.place);
    if (!E.places.includes("india")) E.places.unshift("india");
    if (T.place !== "india") E.places.push(T.place);
    E.places = E.places.slice(0, 5);
    if (E.scope !== "states") E.scope = T.place !== "india" ? T.place : "states";
    E._place = T.place;
  }
  render();
}
// open the explorer at a finding's measure ({view, measure, lens, value}), for the place chosen on the page:
// Over time compares the place with India; Ranking and Map show its districts
export function exploreTo(p) {
  if (!C) return;
  if (VIEWS.some(([k]) => k === p.view)) E.view = p.view;
  if (C.measures.some((x) => x.id === p.measure)) E.measure = p.measure;
  if (C.lenses.includes(p.lens)) { E.lens = p.lens; E.value = p.value && LENS[p.lens].values.includes(p.value) ? p.value : firstValue(p.lens); E.groups = null; }
  E.filter = "";
  E.places = T.place === "india" ? ["india"] : ["india", T.place]; E._place = T.place;
  E.scope = T.place !== "india" && (E.view === "rank" || E.view === "map") ? T.place : "states";
  render();
  document.getElementById("explore")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ------------------------------------------------------------ data
const values = (lens) => LENS[lens].values.filter((v) => !(lens.startsWith("medium") && v === "Not reported"));
function firstValue(lens) {
  const d = T.states.india[lens] || {};
  return values(lens).find((v) => d[v]) || values(lens)[0];
}
const measure = () => C.measures.find((m) => m.id === E.measure);
const isKids = (l) => LENS[l]?.kind === "children";
const PAIR = ["management", "school_category", "location", "medium", "school_type", "minority_managed"];
const CROSS = ["social_group", "minority", "gender", "cwsn"];
// filters that can be combined with the current lens: school x school (pairs) or children's group x school lens (cross)
const filterPairs = () => {
  if (isKids(E.lens)) return CROSS.includes(E.lens) ? C.lenses.filter((l) => PAIR.includes(l)) : [];
  if (!PAIR.includes(E.lens)) return [];
  return C.lenses.filter((l) => l !== E.lens && (PAIR.includes(l) || CROSS.includes(l)) && !(l === "medium" && E.lens === "medium"));
};
const countKey = () => C.countKey || "schools";
const minBase = () => C.minBase || T.meta.rules.min_schools;
const minGroup = () => C.minGroup || 0;
// measures each lens has (children's groups carry fewer measures than school lenses)
function hasMeasure(lens, mid) { const d = T.states.india?.[lens]; if (!d) return false; return Object.values(d).some((v) => v[mid]); }

// year rules: blank (not zero) where the data cannot be compared or was not collected
function clean(lens, mid, arr) {
  if (!arr) return arr;
  const from = C.from ? C.from(lens, mid) : 0, blank = C.blank ? C.blank(lens, mid) : [];
  return arr.map((v, i) => (i < from || blank.includes(i) ? null : v));
}

// India's medium shares in 2024-25 would change only because West Bengal (no medium reported) left the base: blank, not compared
const wbGap = (place, lens, mid, arr) => (arr && place === "india" && lens.startsWith("medium") && mid.startsWith("share") ? arr.map((v, i) => (i === 6 ? null : v)) : arr);
async function stateSeries(place, lens, value, mid, filter) {
  if (!filter) return wbGap(place, lens, mid, clean(lens, mid, T.states[place]?.[lens]?.[value]?.[mid] || null));
  const [fl, fv] = filter.split("=");
  const x = await load(`x/${C.topic}/${place}.json`).catch(() => null);
  if (!x) return null;
  const share = measure()?.share && mid === measure().id;
  let tab, key, den;
  if (isKids(lens) || isKids(fl)) {
    // children's group x school lens
    if (isKids(lens)) { tab = x.cross[`${lens}|${fl}`]; key = (v) => `${v}|${fv}`;
      den = () => T.states[place]?.[fl]?.[fv]?.children; }                      // share of that kind of school's enrolment
    else { tab = x.cross[`${fl}|${lens}`]; key = (v) => `${fv}|${v}`; den = null; } // share of the group's enrolment
  } else {
    tab = x.pairs[`${lens}|${fl}`]; key = (v) => `${v}|${fv}`;
    if (!tab) { tab = x.pairs[`${fl}|${lens}`]; key = (v) => `${fv}|${v}`; }
  }
  if (!tab) return null;
  const count = (v) => tab[key(v)]?.[countKey()];
  if (!share) return clean(lens, mid, tab[key(value)]?.[mid] || null);
  const num = count(value);
  if (!num) return null;
  const d = den && den();
  return clean(lens, mid, num.map((n, i) => {
    const b = d ? d[i] : values(lens).reduce((a, v) => a + (count(v)?.[i] || 0), 0);
    return b ? n / b : null;
  }));
}
// the small-place rule counts schools, or (C.groupTopic) children enrolled, read from that topic
async function stateBase(place, filter) {
  const [S, k] = C.groupTopic ? [await load(`t/${C.groupTopic}/states.json`), "children"] : [T.states, countKey()];
  if (!filter) return S[place]?.all?.All?.[k] || null;
  const [fl, fv] = filter.split("=");
  return S[place]?.[fl]?.[fv]?.[k] || null;
}
async function districts(state) { return (await load(`t/${C.topic}/d/${state}.json`)).districts; }
function small(base, i) { return base == null || base[i] == null || base[i] < minBase(); }
// a children's group is shown only where it has enough children of its own
function groupSmall(arr, i) { return isKids(E.lens) && minGroup() && (arr == null || arr[i] == null || arr[i] < minGroup()); }
// children in the group: from this topic, or (C.groupTopic) from another topic that counts children, e.g. Teachers -> children
async function groupCount(place, filter) {
  if (!isKids(E.lens)) return stateSeries(place, E.lens, E.value, countKey(), filter);
  if (!C.groupTopic) return stateSeries(place, E.lens, E.value, countKey(), filter);
  if (!filter) return (await load(`t/${C.groupTopic}/states.json`))[place]?.[E.lens]?.[E.value]?.children || null;
  const [fl, fv] = filter.split("=");
  const x = await load(`x/${C.groupTopic}/${place}.json`).catch(() => null);
  return x?.cross[`${E.lens}|${fl}`]?.[`${E.value}|${fv}`]?.children || null;
}
async function districtGroupCounts(state) {
  if (!isKids(E.lens) || !C.groupTopic) return null;
  return (await load(`t/${C.groupTopic}/d/${state}.json`)).districts;
}
const dCount = (G, key, d) => (G ? G[key]?.data?.[E.lens]?.[E.value]?.children : d.data?.[E.lens]?.[E.value]?.[countKey()]);
const countLabel = () => (isKids(E.lens) && C.groupTopic ? "Children in the group" : `Number of ${C.baseLabel}`);
const distBase = (d) => d.base?.[C.distBase || countKey()];

// ------------------------------------------------------------ render
function controls() {
  const r = el.root;
  r.querySelectorAll('[data-k="measure"] option').forEach((o) => (o.disabled = !hasMeasure(E.lens, o.value)));
  if (!hasMeasure(E.lens, E.measure)) E.measure = C.measures.find((m) => hasMeasure(E.lens, m.id))?.id || E.measure;
  // a measure only the UDISE+ 2025-26 report has (labs, gardens): its one year is the last
  if (measure()?.reportOnly) E.year = LAST();
  r.querySelector('[data-k="measure"]').value = E.measure;
  r.querySelector('[data-k="lens"]').value = E.lens;
  const vs = r.querySelector('[data-k="value"]');
  vs.innerHTML = values(E.lens).map((v) => `<option>${esc(v)}</option>`).join("");
  vs.value = E.value;
  r.querySelector(".ex-value").hidden = E.view === "groups";
  const fs = r.querySelector('[data-k="filter"]');
  const pairs = filterPairs();
  fs.innerHTML = `<option value="">All ${esc(C.baseLabel)}</option>` + pairs.map((l) =>
    `<optgroup label="${esc(LENS[l].label)}">${values(l).map((v) => `<option value="${l}=${esc(v)}">${esc(v)}</option>`).join("")}</optgroup>`).join("");
  if (!pairs.some((l) => E.filter.startsWith(l + "="))) E.filter = "";
  r.querySelector(".ex-filter").title = pairs.length ? "" : "This lens cannot be combined with another";
  fs.value = E.filter;
  const distScope = E.scope !== "states" && ["rank", "map", "scatter"].includes(E.view);
  fs.disabled = distScope || E.view === "scatter" || !pairs.length;
  if (fs.disabled) fs.value = "";
  r.querySelectorAll("[data-view-k]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.viewK === E.view)));
  r.querySelector(".ex-controls").hidden = E.view === "scatter";
}
const activeFilter = () => (el.root.querySelector('[data-k="filter"]').disabled ? "" : E.filter);
const filterText = () => {
  const f = activeFilter(); if (!f) return "";
  const [fl, fv] = f.split("=");
  return isKids(fl) ? ` · ${fv} only` : C.baseLabel === "schools" ? ` · only ${fv} schools` : ` · in ${fv} schools`;
};

let RSEQ = 0;
const stale = (tok) => tok !== RSEQ;
async function render() {
  const tok = ++RSEQ;
  E._tok = tok;
  controls();
  el.legend.hidden = true;
  el.note.innerHTML = "";
  const fn = { time: viewTime, rank: viewRank, map: viewMap, groups: viewGroups, scatter: viewScatter }[E.view];
  await fn();
}

function yearSelect() {
  return `<label>Year <select data-sub="year">${YRS().map((y, i) => `<option value="${i}" ${i === E.year ? "selected" : ""}>${y}</option>`).join("")}</select></label>`;
}
function scopeSelect() {
  return `<label>Places <select data-sub="scope"><option value="states">India, by state</option>${[...T.meta.states].sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => `<option value="${s.id}" ${E.scope === s.id ? "selected" : ""}>${esc(s.name)}, by district</option>`).join("")}</select></label>`;
}
function bindSub() {
  el.sub.querySelectorAll("[data-sub]").forEach((s) => (s.onchange = () => {
    const k = s.dataset.sub;
    if (k === "year") E.year = +s.value;
    else if (k === "scope") E.scope = s.value;
    else if (k === "add") { if (s.value && !E.places.includes(s.value)) E.places.push(s.value); }
    else E[k] = s.value;
    render();
  }));
}
function finish(svg, title, csvRows) {
  el.title.textContent = title;
  el.table.innerHTML = tableHTML(csvRows[0], csvRows.slice(1));
  tools(el.tools, {
    csv: () => downloadCSV(csvRows, `school-watch-explore-${C.topic}`),
    png: () => svg && downloadPNG(() => el.chart.querySelector("svg") || svg, `school-watch-explore-${C.topic}`, title, null, null, render),
    link: () => copyLink({ place: T.place, ex: [E.view, E.measure, E.lens, E.value, E.filter, E.scope, E.year].join("~") }),
  });
}
const fmtCell = (v, f) => (v == null ? "" : f === "count" ? Math.round(v) : +v.toFixed(4));

// Over time: one group, up to five places
async function viewTime() {
  const tok = RSEQ;
  const m = measure();
  const all = [...T.meta.states].sort((a, b) => a.name.localeCompare(b.name));
  el.sub.innerHTML = `<div class="chips">${E.places.map((p) => `<span class="chip">${esc(T.names[p] || "India")}${E.places.length > 1 ? `<button data-rm="${p}" aria-label="Remove">×</button>` : ""}</span>`).join("")}
    ${E.places.length < 5 ? `<label class="add">+ Add a place <select data-sub="add"><option value="">choose</option><option value="india">India</option>${all.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select></label>` : ""}</div>`;
  bindSub();
  el.sub.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { E.places = E.places.filter((p) => p !== b.dataset.rm); render(); }));
  const f = activeFilter();
  const series = [];
  let k = 0;
  for (const p of E.places) {
    const v = await stateSeries(p, E.lens, E.value, E.measure, f);
    series.push({ id: p, label: p === "india" ? "India" : T.names[p], color: p === "india" ? COLORS.ink : SLOT[k++ % 4], dash: p === "india" && E.places.length > 1, values: fromStart(v || YRS().map(() => null)) });
  }
  const title = `${m.label}, ${E.value}${filterText()}`;
  if (stale(tok)) return;
  const svg = lineChart(el.chart, { x: YRS(), series, fmt: m.fmt, breakAt: BRK(), split: SPLIT(E.measure), aria: title, xShort: (y) => y });
  el.note.innerHTML = yearNote();
  finish(svg, title, [["place", ...YRS()], ...series.map((s) => [s.label, ...s.values.map((v) => fmtCell(v, m.fmt))])]);
}

function yearNote() {
  const notes = [];
  if (C.yearNote) notes.push(C.yearNote(E));
  if (isReport(YRS()[E.year])) notes.push(`${YRS()[E.year]} is from the UDISE+ 2025-26 report, for India and the States, where the report has the measure; districts and most groups of children stop at 2024-25.`);
  if (LENS[E.lens].values.includes("Pre-Primary only") && E.value === "Pre-Primary only") notes.push("“Pre-Primary only” is a category from 2022-23; earlier years are blank, not zero.");
  if (isKids(E.lens) || isKids((activeFilter() || "=").split("=")[0])) notes.push(`Groups of children are compared from 2022-23, when UDISE+ began recording each child; earlier years are blank.${minGroup() ? ` A place needs at least ${minGroup().toLocaleString("en-US")} children in the group to be ranked or mapped.` : ""}`);
  if (/ptr_over_30/.test(E.measure)) notes.push(RTE30_NOTE);
  if (E.lens.startsWith("medium")) notes.push("Shares leave out schools that reported no medium. West Bengal 2024-25 is blank: most of its schools reported none. India's 2024-25 share is blank too, because it would move only as West Bengal left the count.");
  return notes.join(" ");
}

// Ranking: states, or the districts of one state
async function viewRank() {
  const tok = RSEQ;
  const m = measure();
  el.sub.innerHTML = scopeSelect() + yearSelect();
  bindSub();
  const i = E.year, f = activeFilter();
  let items = [];
  if (E.scope === "states") {
    for (const s of T.meta.states) {
      const [v, b] = await Promise.all([stateSeries(s.id, E.lens, E.value, E.measure, f), stateBase(s.id, f)]);
      const cnt = await groupCount(s.id, f);
      const tiny = small(b, i) || groupSmall(cnt, i);
      items.push({ id: s.id, label: s.name, value: tiny ? null : v?.[i] ?? null, note: tiny ? (v?.[i] == null ? "No data" : `Too few ${C.baseLabel}`) : null });
    }
  } else {
    const [D, G] = await Promise.all([districts(E.scope), districtGroupCounts(E.scope)]);
    for (const [key, d] of Object.entries(D)) {
      if (d.map_only) continue;
      const v = clean(E.lens, E.measure, d.data?.[E.lens]?.[E.value]?.[E.measure]);
      const tooSmall = small(distBase(d), i) || groupSmall(dCount(G, key, d), i);
      items.push({ id: key, label: d.name, value: tooSmall ? null : v?.[i] ?? null, note: tooSmall ? `Too few ${C.baseLabel}` : null });
    }
  }
  const where = E.scope === "states" ? "states" : `districts of ${T.names[E.scope]}`;
  if (E.scope !== "states" && items.every((d) => d.value == null)) items.forEach((d) => (d.note = "Shown for India and states only"));
  const title = `${m.label}, ${E.value}${filterText()}, ${where}, ${YRS()[i]}`;
  if (stale(tok)) return;
  const svg = rankBars(el.chart, { items, fmt: m.fmt, label: m.label, highlight: E.scope === "states" ? T.place : null, aria: title,
    onClick: E.scope === "states" ? (id) => { E.scope = id; render(); } : null, clickHint: "Click to rank its districts" });
  el.note.innerHTML = `Places with fewer than ${minBase().toLocaleString("en-US")} ${esc(C.baseLabel)} are not ranked. ` + yearNote();
  finish(svg, title, [["place", YRS()[i]], ...items.map((d) => [d.label, fmtCell(d.value, m.fmt)])]);
}

// Map: states; a click opens that state's districts
async function viewMap() {
  const tok = RSEQ;
  const mid = C.mapMeasure ? C.mapMeasure(E.measure) : E.measure;
  const m = C.measures.find((x) => x.id === mid);
  el.sub.innerHTML = (E.scope === "states" ? "" : `<button class="back" data-back>Back to India</button> `) + yearSelect();
  bindSub();
  el.sub.querySelector("[data-back]")?.addEventListener("click", () => { E.scope = "states"; render(); });
  const i = E.year, f = activeFilter();
  el.legend.hidden = false;
  let features, value, extra, rows = [];
  if (E.scope === "states") {
    GEO = GEO || (await load("geo/states.json"));
    features = GEO.features;
    const vals = {}, counts = {};
    for (const s of T.meta.states) {
      const [v, b, n] = await Promise.all([stateSeries(s.id, E.lens, E.value, mid, f), stateBase(s.id, f), groupCount(s.id, f)]);
      vals[s.id] = small(b, i) || groupSmall(n, i) ? null : v?.[i] ?? null;
      counts[s.id] = n?.[i];
      rows.push([s.name, fmtCell(vals[s.id], m.fmt)]);
    }
    value = (id) => vals[id];
    extra = (id) => (counts[id] == null ? "" : `<div class="row"><span class="k">${esc(countLabel())}</span><span class="v">${FMT.count.full(counts[id])}</span></div>`);
  } else {
    const [GEOD, D, GC] = await Promise.all([load(`geo/d/${E.scope}.json`), districts(E.scope), districtGroupCounts(E.scope)]);
    features = GEOD.features;
    value = (key) => {
      const d = D[key];
      if (!d || small(distBase(d), i) || groupSmall(dCount(GC, key, d), i)) return null;
      return clean(E.lens, mid, d.data?.[E.lens]?.[E.value]?.[mid])?.[i] ?? null;
    };
    extra = (key) => { const n = D[key] && dCount(GC, key, D[key])?.[i]; return n == null ? "" : `<div class="row"><span class="k">${esc(countLabel())}</span><span class="v">${FMT.count.full(n)}</span></div>`; };
    rows = Object.entries(D).filter(([, d]) => !d.map_only).map(([k, d]) => [d.name, fmtCell(value(k), m.fmt)]);
  }
  const where = E.scope === "states" ? "by state" : `${T.names[E.scope]}, by district`;
  const title = `${m.label}, ${E.value}${filterText()}, ${YRS()[i]}, ${where}`;
  if (stale(tok)) return;
  const svg = choropleth(el.chart, {
    features, fmt: m.fmt, label: m.label, value, extraOf: extra, legendEl: el.legend, aria: title,
    idOf: (ft) => (E.scope === "states" ? ft.properties.id : ft.properties.key), nameOf: (ft) => (E.scope === "states" ? ft.properties.name : unitName(ft.properties.key, ft.properties.name)),
    noteOf: (ft) => (E.scope === "states" ? "" : ft.properties.note || ""), missing: `No data or too few ${C.baseLabel}`,
    highlight: E.scope === "states" && T.place !== "india" ? T.place : null,
    onClick: E.scope === "states" ? (id) => { E.scope = id; render(); } : null, clickHint: "Click to see its districts",
  });
  el.note.innerHTML = `${E.measure !== mid ? `Maps shade the share, not the number; the number is on hover. ` : ""}Grey: fewer than ${minBase().toLocaleString("en-US")} ${esc(C.baseLabel)}, or no data. ${E.scope !== "states" ? "Districts are 2024-25 boundaries; where a district was later split, its parts show the same value. " : ""}` + yearNote();
  finish(svg, title, [["place", YRS()[i]], ...rows]);
}

// Groups: one place, every value of the lens over time (up to four lines; pick them with the chips)
async function viewGroups() {
  const tok = RSEQ;
  const m = measure();
  const place = T.place;
  const f = activeFilter();
  const vs = values(E.lens);
  const have = [];
  for (const v of vs) { const s = await stateSeries(place, E.lens, v, E.measure, f); if (s && s.some((x) => x != null)) have.push([v, s]); }
  if (!E.groups || !E.groups.every((g) => have.some(([v]) => v === g))) {
    E.groups = (have.length <= 4 ? have : [...have].sort((a, b) => (b[1][6] ?? 0) - (a[1][6] ?? 0)).slice(0, 4)).map(([v]) => v);
  }
  const fixed = C.colors?.[E.lens];
  el.sub.innerHTML = `<p class="place-line">Showing: <b>${esc(place === "india" ? "India" : T.names[place])}</b> · change the place at the top of the page</p>` +
    (have.length > 4 ? `<div class="chips pick">${have.map(([v]) => { const k = E.groups.indexOf(v); return `<button data-g="${esc(v)}" aria-pressed="${k >= 0}">${k >= 0 ? `<i style="background:${fixed?.[v] || SLOT[k % 4]}"></i>` : ""}${esc(v)}</button>`; }).join("")}<span class="hint">Pick up to four</span></div>` : "");
  el.sub.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => {
    const v = b.dataset.g;
    if (E.groups.includes(v)) { if (E.groups.length > 1) E.groups = E.groups.filter((g) => g !== v); }
    else if (E.groups.length < 4) E.groups.push(v);
    render();
  }));
  const series = E.groups.map((v, k) => ({ id: v, label: v, color: fixed?.[v] || SLOT[k % 4], values: fromStart(have.find(([x]) => x === v)[1]) }));
  const title = `${m.label} by ${LENS[E.lens].label}${filterText()}, ${place === "india" ? "India" : T.names[place]}`;
  if (stale(tok)) return;
  const svg = lineChart(el.chart, { x: YRS(), series, fmt: m.fmt, breakAt: BRK(), split: SPLIT(E.measure), aria: title });
  el.note.innerHTML = yearNote();
  finish(svg, title, [["group", ...YRS()], ...have.map(([v, s]) => [v, ...s.map((x) => fmtCell(x, m.fmt))])]);
}

// Two measures: share of one group across, share of another up; a dot per state or district
// Two measures: only the pairs the topic lists, each a question with a reason to expect a link (cfg.pairs).
// The note states the outcome (direction and strength of the link) and that a link is not a cause.
async function viewScatter() {
  const tok = RSEQ;
  const P = C.pairs || [];
  E.pair = Math.min(+E.pair || 0, P.length - 1);
  const pr = P[E.pair];
  el.sub.innerHTML = `<label class="ex-q">Question <select data-sub="pair">${P.map((p, k) => `<option value="${k}" ${k === E.pair ? "selected" : ""}>${esc(p.q)}</option>`).join("")}</select></label>` + scopeSelect() + yearSelect();
  bindSub();
  const i = E.year;
  const get = (src, a) => (i < (a.from || 0) || (C.blank && C.blank(a.lens, a.m).includes(i)) ? null : src?.[a.lens]?.[a.value]?.[a.m]?.[i] ?? null);
  const pts = [];
  if (E.scope === "states") {
    for (const s of T.meta.states) {
      if (small(await stateBase(s.id, ""), i)) continue;
      pts.push({ id: s.id, label: s.name, x: get(T.states[s.id], pr.x), y: get(T.states[s.id], pr.y) });
    }
  } else {
    const D = await districts(E.scope);
    for (const [key, d] of Object.entries(D)) {
      if (d.map_only || small(distBase(d), i)) continue;
      pts.push({ id: key, label: d.name, x: get(d.data, pr.x), y: get(d.data, pr.y) });
    }
  }
  const ok = pts.filter((p) => p.x != null && p.y != null);
  const where = E.scope === "states" ? "states" : `districts of ${T.names[E.scope]}`;
  const title = `${pr.q} ${where[0].toUpperCase() + where.slice(1)}, ${YRS()[i]}`;
  if (stale(tok)) return;
  const svg = scatter(el.chart, { points: pts, xLabel: pr.x.label, yLabel: pr.y.label, fmtX: pr.x.fmt || "pct", fmtY: pr.y.fmt || "pct", highlight: E.scope === "states" ? T.place : null, aria: title, trend: true });
  el.note.innerHTML = `${verdict(ok, pr)} Each dot is one of the ${ok.length} ${E.scope === "states" ? "states and UTs" : "districts"} with data; places with fewer than ${minBase().toLocaleString("en-US")} ${esc(C.baseLabel)} are left out. A link between two measures does not show that one causes the other.${/ptr_over_30/.test(pr.x.m + pr.y.m) ? " " + RTE30_NOTE : ""}${(pr.x.from || pr.y.from) && i < Math.max(pr.x.from || 0, pr.y.from || 0) ? " This pair starts in " + YRS()[Math.max(pr.x.from || 0, pr.y.from || 0)] + "." : ""}`;
  el.chart.insertAdjacentHTML("beforeend", `<p class="scatter-caveat">Each dot is a place. A pattern across places may not hold for individual schools or children.</p>`);
  finish(svg, title, [["place", pr.x.label, pr.y.label], ...pts.map((p) => [p.label, fmtCell(p.x, pr.x.fmt || "pct"), fmtCell(p.y, pr.y.fmt || "pct")])]);
}
// the outcome in words: Pearson r between the two shares, read as no / loose / clear link
function verdict(pts, pr) {
  if (pts.length < 5) return "Too few places with data to read a link.";
  const mx = pts.reduce((a, p) => a + p.x, 0) / pts.length, my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  let sxy = 0, sxx = 0, syy = 0;
  pts.forEach((p) => { sxy += (p.x - mx) * (p.y - my); sxx += (p.x - mx) ** 2; syy += (p.y - my) ** 2; });
  const r = sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0, a = Math.abs(r);
  const lx = pr.x.say || pr.x.label.split(",")[0], ly = pr.y.say || pr.y.label.split(",")[0];
  const rr = `(correlation ${r.toFixed(2)})`;
  if (a < 0.3) return `<b>No clear link.</b> Places with more ${esc(lx)} are not consistently higher or lower in ${esc(ly)} ${rr}.`;
  return `<b>${a < 0.6 ? "A loose link" : "A clear link"}:</b> places with more ${esc(lx)} tend to have ${r > 0 ? "more" : "less"} ${esc(ly)} ${rr}.${a < 0.6 ? " Many places do not follow it." : ""} The dashed line is the straight-line fit.`;
}
