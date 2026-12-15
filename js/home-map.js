// Home page, first screen: every district of India on one measure per topic, the states ranked beside it, and the India
// figure with the remembered state on the left. Data: data/home/map.json and data/geo/india-districts.json
// (built by tools/build_home_map.py with the same formulas as js/measures.js).
import { load, esc, tip, COLORS, startPlace, withPlace, DROP_NOTE, RTE30_NOTE, divRamp, unitName, SMALL_STATES, SMALL_LABEL } from "./core.js";
import { FMT, ROWS } from "./measures.js";

// one measure per topic; cuts are fixed and round so the key reads plainly
const TOP = [
  { id: "schools", tab: "Schools", row: "Change in the number of schools", href: "schools.html#f=count", div: "neutral", cuts: [-0.1, -0.02, 0.02, 0.1] },
  { id: "enrolment", tab: "Enrolment", row: "Change in enrolment", href: "enrolment.html#f=total", div: "neutral", cuts: [-0.05, -0.01, 0.01, 0.05] },
  { id: "teachers", tab: "Teachers", row: "Children in schools with more than 30 pupils per teacher, % of enrolment", href: "teachers.html#f=crowded", cuts: [0.1, 0.25, 0.5, 0.75] },
  { id: "infrastructure", tab: "Infrastructure", row: "Internet, % of schools", href: "infrastructure.html#f=digital", cuts: [0.25, 0.5, 0.75, 0.9] },
  { id: "progression", tab: "Progression", row: "Dropout Rate, Secondary (Classes 9-10)", href: "progression.html#f=dropout", cuts: [0.05, 0.1, 0.15, 0.2] },
];
TOP.forEach((t) => { t.r = ROWS.find((r) => r.label === t.row); t.F = FMT[t.r.fmt]; });
const NONE = "#ececec", SMALL = "#d6d6d6";

let DATA, GEO, NAMES = {}, M = TOP[1], PLACE = "india", ORDER = "desc", ALL = false;

export async function initHomeMap() {
  (await load("meta.json")).states.forEach((x) => (NAMES[x.id] = x.name));
  PLACE = startPlace((id) => id === "india" || !!NAMES[id]);
  const tabs = document.getElementById("htopic");
  tabs.innerHTML = TOP.map((t) => `<button type="button" role="tab" data-m="${t.id}" aria-selected="${t === M}">${t.tab}</button>`).join("");
  tabs.querySelectorAll("button").forEach((b) => (b.onclick = () => { M = TOP.find((t) => t.id === b.dataset.m); draw(); }));
  document.querySelectorAll("#horder button").forEach((b) => (b.onclick = () => { ORDER = b.dataset.o; list(); }));
  window.addEventListener("sw:place", (e) => { PLACE = e.detail.place; draw(); });
  DATA = await load("home/map.json");
  draw();                                                            // key, list and India figure before the outlines arrive
  GEO = await load("geo/india-districts.json");
  // rounding can turn a tiny island inside out; d3 would then fill the whole globe, so turn such rings back
  [GEO.districts, GEO.states].forEach((fc) => fc.features.forEach(rewind));
  draw();
  // redraw when the window changes size enough to change the map (width, or height, which caps the map)
  let w = innerWidth, h = innerHeight;
  addEventListener("resize", () => { if (Math.abs(innerWidth - w) > 40 || Math.abs(innerHeight - h) > 60) { w = innerWidth; h = innerHeight; map(); } });
}

function color(v, small) {
  if (small) return SMALL;
  if (v == null) return NONE;
  const ramp = M.div ? divRamp(M.div) : COLORS.seq;
  let i = 0; while (i < M.cuts.length && v >= M.cuts[i]) i++;
  return ramp[i];
}

function draw() {
  document.querySelectorAll("#htopic button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.m === M.id)));
  document.getElementById("hq").textContent = `${M.r.label}, ${M.r.yr}`;
  stat(); key(); list(); map();
}

function stat() {
  const iv = DATA.states.india[M.id], sv = PLACE !== "india" ? DATA.states[PLACE]?.[M.id] : null;
  document.getElementById("hstat").innerHTML = `<p class="hs-k">${esc(M.r.label)}, ${esc(M.r.yr)}</p>`
    + `<p class="hs-n"><b>${M.F(iv)}</b> <span>India</span></p>`
    + (PLACE !== "india" ? `<p class="hs-n hs-s"><b>${M.F(sv)}</b> <span>${esc(NAMES[PLACE])}</span></p>` : "")
    + `<a class="hs-go" href="${withPlace(M.href, PLACE)}" data-keep-place>The chart and the state map</a>`
    + (M.id === "progression" ? `<p class="hs-note">${esc(DROP_NOTE)}</p>` : M.id === "teachers" ? `<p class="hs-note">${esc(RTE30_NOTE)}</p>` : "");
}

function key() {
  const F = (v) => (M.div ? (v > 0 ? "+" : v < 0 ? "−" : "") : "") + Math.round(Math.abs(v) * 100) + "%", c = M.cuts, ramp = M.div ? divRamp(M.div) : COLORS.seq;
  const labs = [`< ${F(c[0])}`, ...c.slice(0, -1).map((x, i) => `${F(x)} to ${F(c[i + 1])}`), (M.div ? `> ${F(c[c.length - 1])}` : `${F(c[c.length - 1])}+`)];
  document.getElementById("hleg").innerHTML = labs.map((l, i) => `<span class="bin"><i style="background:${ramp[i]}"></i><span>${l}</span></span>`).join("")
    + `<span class="brk"></span><span class="na"><i style="background:${SMALL}"></i>Not ranked</span><span class="na"><i style="background:${NONE}"></i>No data</span>`;
}

function list() {
  document.querySelectorAll("#horder button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.o === ORDER)));
  // small states and UTs (fewer than 100 schools or 5,000 children) are listed after the ranked ones, without a number
  const all = Object.keys(NAMES).map((id) => ({ id, name: NAMES[id], v: DATA.states[id]?.[M.id], small: SMALL_STATES.has(id) })).filter((d) => d.v != null);
  const rows = all.filter((d) => !d.small).sort((a, b) => (ORDER === "desc" ? b.v - a.v : a.v - b.v)).concat(all.filter((d) => d.small));
  const vals = rows.map((d) => d.v), lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  const x = (v) => ((v - lo) / (hi - lo || 1)) * 100, z = x(0);
  const show = ALL ? rows : rows.slice(0, 12);
  const el = document.getElementById("hlist");
  el.innerHTML = show.map((d, i) => `<li class="${d.id === PLACE ? "me" : ""}" data-s="${d.id}"><span class="hl-n">${d.small ? "" : i + 1}</span>`
    + `<a href="${withPlace("place.html", d.id)}">${esc(d.name)}</a>`
    + `<span class="hl-t"><span class="hl-b" style="left:${Math.min(z, x(d.v))}%;width:${Math.max(1, Math.abs(x(d.v) - z))}%;background:${color(d.v)}"></span></span>`
    + `<span class="hl-v">${M.F(d.v)}${d.small ? `<i class="hl-small">${SMALL_LABEL}</i>` : ""}</span></li>`).join("");
  el.querySelectorAll("li").forEach((li) => { li.onmouseenter = () => mark(li.dataset.s); li.onmouseleave = () => mark(null); });
  const more = document.getElementById("hmore");
  more.hidden = rows.length <= 12;
  more.textContent = ALL ? "Show the top 12" : `Show all ${rows.length}`;
  more.onclick = () => { ALL = !ALL; list(); };
  document.getElementById("hrank").href = `rankings.html#m=${M.r.id}&lv=states`;
}

let SVG = null, PATH = null;
function map() {
  const el = document.getElementById("hmap");
  if (!GEO) { el.innerHTML = `<p class="hm-load">Loading the district map…</p>`; return; }
  el.innerHTML = "";
  const W = el.clientWidth || 480, H = Math.round(W * 1.08);
  const proj = d3.geoMercator().fitExtent([[4, 4], [W - 4, H - 4]], GEO.states);
  PATH = d3.geoPath(proj);
  SVG = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
    .attr("aria-label", `Map of India's districts: ${M.r.label}, ${M.r.yr}. Darker means ${M.div === "neutral" ? "a larger change; brown a fall, teal a rise" : M.div ? "a larger change; red a fall, blue a rise" : "higher"}.`);
  const D = DATA.districts;
  SVG.append("g").selectAll("path").data(GEO.districts.features).join("path").attr("class", "hm-d").attr("d", PATH)
    .attr("fill", (f) => { const d = D[f.properties.k]; return d ? color(d[M.id], d.x) : NONE; })
    .on("pointermove", (ev, f) => {
      const d = D[f.properties.k], v = d ? d[M.id] : null;
      tip(`<div class="t">${esc(unitName(f.properties.k, f.properties.n))}, ${esc(NAMES[f.properties.s] || "")}</div>`
        + `<div class="row"><span class="k">${esc(M.r.label)}</span><span class="v">${d?.x ? "not ranked (small district)" : v == null ? "no data" : M.F(v)}</span></div>`
        + `<div class="row"><span class="k">${esc(NAMES[f.properties.s] || "")}</span><span class="v">${M.F(DATA.states[f.properties.s]?.[M.id])}</span></div>`
        + `<div class="n">Click to open this district</div>`, ev);
    })
    .on("pointerleave", () => tip(null))
    .on("click", (ev, f) => { tip(null); if (D[f.properties.k]) location.href = `${withPlace("place.html", f.properties.s)}&d=${encodeURIComponent(f.properties.k)}`; });
  SVG.append("g").attr("class", "hm-s").selectAll("path").data(GEO.states.features).join("path").attr("d", PATH)
    .attr("data-s", (f) => f.properties.id);
  SVG.append("path").attr("class", "hm-hi");
  mark(null);
}

// the remembered state, or the state under the pointer in the list, outlined on the map
function mark(id) {
  if (!SVG) return;
  const s = id || (PLACE !== "india" ? PLACE : null), f = s && GEO.states.features.find((x) => x.properties.id === s);
  SVG.select(".hm-hi").attr("d", f ? PATH(f) : null);
}

function rewind(f) {
  if (d3.geoArea(f) <= 2 * Math.PI) return;
  const g = f.geometry, rev = (poly) => poly.map((ring) => ring.slice().reverse());
  if (g.type === "Polygon") g.coordinates = rev(g.coordinates);
  else if (g.type === "MultiPolygon") g.coordinates = g.coordinates.map((p) => (d3.geoArea({ type: "Polygon", coordinates: p }) > 2 * Math.PI ? rev(p) : p));
}
