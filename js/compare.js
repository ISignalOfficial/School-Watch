// Compare page: up to four states, or up to four districts (from any states), side by side on the 26 measures of the
// Places page. Each row shows India, the median of the places compared against, a strip with every one of them as a dot
// (the chosen places in their column colour), then one column per chosen place with its value and rank.
import { initSearch } from "./search.js";
import { load, esc, fmtCount, word, tip, TOPICS, startPlace, setPlace, withPlace, readHash, downloadCSV, SMALL_STATES, SMALL_LABEL } from "./core.js";
import { Y, DATA, FMT, ROWS, getter, ord } from "./measures.js";

const MAX = 4;
const SLOT = ["#1f5fbf", "#c62f25", "#b07d00", "#2e7d4f"];          // blue ink, red pen, ochre, green ink
const DEFAULT = ["uttar-pradesh", "bihar", "maharashtra", "tamil-nadu"];

let META, QS = {}, S = {}, NAMES = {};
const DIST = {};                                                    // state id -> { topic -> districts }
const C = { mode: "states", list: [] };                             // list: state ids, or "state/district" keys

const stateG = (id) => getter(Object.fromEntries(Object.keys(DATA).map((t) => [DATA[t], S[t]?.[id]])));
const distG = (st, k) => getter(Object.fromEntries(Object.keys(DATA).map((t) => [DATA[t], DIST[st]?.[t]?.[k]?.data])));
const small = (st, k) => {
  const b = DIST[st]?.schools?.[k]?.base || DIST[st]?.enrolment?.[k]?.base || {}, r = META.rules;
  return (b.schools?.[Y] != null && b.schools[Y] < r.min_schools) || (b.enrolment?.[Y] != null && b.enrolment[Y] < r.min_enrolment);
};
const dName = (key) => { const [st, k] = key.split("/"); return DIST[st]?.schools?.[k]?.name || k; };
const label = (id) => (C.mode === "states" ? NAMES[id] : `${dName(id)}, ${NAMES[id.split("/")[0]]}`);

async function loadState(st) {
  if (DIST[st]) return;
  const all = await Promise.all(Object.keys(DATA).map((t) => load(`t/${DATA[t]}/d/${st}.json`).then((x) => x.districts).catch(() => ({}))));
  DIST[st] = Object.fromEntries(Object.keys(DATA).map((t, i) => [t, all[i]]));
}

async function main() {
  initSearch();
  const tops = Object.keys(DATA);
  const [meta, qs, ...st] = await Promise.all([load("meta.json"), load("questions.json").catch(() => ({})), ...tops.map((t) => load(`t/${DATA[t]}/states.json`))]);
  META = meta; QS = qs; tops.forEach((t, i) => (S[t] = st[i]));
  meta.states.forEach((s) => (NAMES[s.id] = s.name));
  const home = startPlace((id) => id === "india" || !!NAMES[id]);
  setPlace(home, home === "india" ? "India" : NAMES[home]);

  // from the link (#cmp=bihar,kerala or #cmp=bihar/patna,maharashtra/pune), else the remembered state and three large states
  const h = (readHash().cmp || "").split(",").filter(Boolean);
  if (h.length && h.every((x) => x.includes("/"))) C.mode = "districts";
  if (C.mode === "districts") {
    await Promise.all([...new Set(h.map((x) => x.split("/")[0]))].filter((s) => NAMES[s]).map(loadState));
    C.list = h.filter((x) => { const [s, k] = x.split("/"); return DIST[s]?.schools?.[k]; }).slice(0, MAX);
  } else {
    C.list = h.filter((x) => NAMES[x]).slice(0, MAX);
    if (C.list.length < 2) C.list = [...new Set([...C.list, home, ...DEFAULT].filter((x) => NAMES[x]))].slice(0, MAX);   // one place alone: add large states to compare with
  }
  document.querySelectorAll("#cmode button").forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
  document.getElementById("cstate").onchange = onState;
  document.getElementById("cadd").onclick = onAdd;
  document.getElementById("ccsv").onclick = csv;
  document.getElementById("clink").onclick = copyLink;
  await draw();
}

async function setMode(m) {
  if (m === C.mode) return;
  C.mode = m; C.list = [];
  if (m === "states") C.list = DEFAULT.slice();
  await draw();
}

// the add controls: a state list; in district mode, a district list for the chosen state
function controls() {
  document.querySelectorAll("#cmode button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === C.mode)));
  const full = C.list.length >= MAX;
  const ss = document.getElementById("cstate"), ds = document.getElementById("cdist"), add = document.getElementById("cadd");
  const opts = [...META.states].sort((a, b) => a.name.localeCompare(b.name)).filter((s) => C.mode === "districts" || !C.list.includes(s.id));
  ss.innerHTML = `<option value="">${C.mode === "states" ? "Add a state" : "Pick a state"}</option>` + opts.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
  ds.hidden = C.mode === "states"; ds.innerHTML = `<option value="">Then a district</option>`; ds.disabled = true;
  ss.disabled = full; add.disabled = true;
  document.getElementById("cfull").hidden = !full;
}
async function onState(e) {
  const st = e.target.value, add = document.getElementById("cadd"), ds = document.getElementById("cdist");
  if (C.mode === "states") { add.disabled = !st; return; }
  if (!st) { ds.disabled = true; add.disabled = true; return; }
  ds.innerHTML = `<option value="">Loading…</option>`;
  await loadState(st);
  const keys = Object.keys(DIST[st].schools || {}).filter((k) => !DIST[st].schools[k].map_only && !C.list.includes(`${st}/${k}`))
    .sort((a, b) => DIST[st].schools[a].name.localeCompare(DIST[st].schools[b].name));
  ds.innerHTML = `<option value="">Then a district</option>` + keys.map((k) => `<option value="${esc(k)}">${esc(DIST[st].schools[k].name)}</option>`).join("");
  ds.disabled = false; ds.onchange = () => (add.disabled = !ds.value);
}
async function onAdd() {
  const st = document.getElementById("cstate").value, d = document.getElementById("cdist").value;
  const id = C.mode === "states" ? st : st && d ? `${st}/${d}` : "";
  if (!id || C.list.includes(id) || C.list.length >= MAX) return;
  C.list.push(id); await draw();
}
async function remove(id) { C.list = C.list.filter((x) => x !== id); await draw(); }

// every place each column is ranked against: all states, or the districts of that district's own state
function peersFor(id) {
  if (C.mode === "states") return META.states.filter((s) => !SMALL_STATES.has(s.id)).map((s) => ({ id: s.id, name: s.name, G: stateG(s.id) }));
  const st = id.split("/")[0];
  return Object.keys(DIST[st]?.schools || {}).filter((k) => !small(st, k) && !DIST[st].schools[k].map_only)
    .map((k) => ({ id: `${st}/${k}`, name: DIST[st].schools[k].name, G: distG(st, k) }));
}
// the dots on the strip: all states, or every district of the states in the comparison
function stripPeers() {
  if (C.mode === "states") return peersFor();
  return [...new Set(C.list.map((x) => x.split("/")[0]))].flatMap((st) => peersFor(`${st}/`));
}
const gOf = (id) => (C.mode === "states" ? stateG(id) : distG(...id.split("/")));

let STRIPS = [], ALL = false;   // ALL: every measure, not only the ten headline ones
async function draw() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (C.list.length) h.set("cmp", C.list.join(",")); else h.delete("cmp");
  history.replaceState(null, "", "#" + [...h].map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%2C/g, ",").replace(/%2F/g, "/")}`).join("&"));
  controls();
  const sts = [...new Set(C.list.map((x) => x.split("/")[0]))];
  const peerTxt = C.mode === "states" ? `the ${word(META.states.length)} states and union territories`
    : `the districts of ${sts.map((s) => NAMES[s]).join(", ").replace(/, ([^,]*)$/, " and $1")}`;
  document.getElementById("cchips").innerHTML = C.list.map((id, i) =>
    `<span class="cchip"><i style="background:${SLOT[i]}"></i>${esc(label(id))}<button type="button" data-rm="${esc(id)}" aria-label="Remove ${esc(label(id))}">✕</button></span>`).join("");
  document.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => remove(b.dataset.rm)));
  const out = document.getElementById("ctable");
  if (!C.list.length) { out.innerHTML = `<p class="cempty">Add a ${C.mode === "states" ? "state" : "district"} above to start.</p>`; document.getElementById("cfoot").textContent = ""; return; }

  STRIPS = [];
  const India = stateG("india"), sp = stripPeers();
  const head = `<thead><tr><th class="cm-m" scope="col">Measure</th>`
    + C.list.map((id, i) => `<th scope="col" class="cm-p"><i style="background:${SLOT[i]}"></i>${C.mode === "states"
      ? `<a href="${withPlace("place.html", id)}">${esc(NAMES[id])}</a>`
      : `<a href="${withPlace("place.html", id.split("/")[0])}&d=${encodeURIComponent(id.split("/")[1])}">${esc(dName(id))}</a><span>${esc(NAMES[id.split("/")[0]])}</span>`}</th>`).join("") + `<th scope="col" class="cm-i">India</th><th scope="col" class="cm-med">Median</th><th scope="col" class="cm-sp">Where they fall</th></tr></thead>`;
  const body = TOPICS.map((tp) => {
    const rows = ROWS.filter((r) => r.t === tp.id && (ALL || r.head));
    return `<tbody><tr class="cm-topic"><th colspan="${4 + C.list.length}" scope="colgroup"><a href="${tp.href}">${esc(tp.name)}</a></th></tr>`
      + rows.map((r) => rowHTML(r, tp, India, sp)).join("") + `</tbody>`;
  }).join("");
  const nh = ROWS.filter((r) => r.head).length;
  out.innerHTML = `<table class="cmp">${head}${body}</table><p class="pl-all"><button type="button" class="more-all" aria-expanded="${ALL}">${ALL ? `Show the ${word(nh)} headline measures` : `Show all ${ROWS.length} measures`}</button></p>`;
  out.querySelector(".more-all").onclick = () => { ALL = !ALL; draw(); };
  document.getElementById("cfoot").innerHTML = `Median and dots: ${esc(peerTxt)}${C.mode === "districts" ? `, leaving out districts with fewer than ${META.rules.min_schools} schools or ${fmtCount(META.rules.min_enrolment)} children` : ""}. `
    + `Rank: among ${C.mode === "states" ? "the states and union territories" : "the districts of the same state"}, highest first. India is the black line.`;
  drawStrips();
}

function rowHTML(r, tp, India, sp) {
  const F = FMT[r.fmt];
  const vals = sp.map((p) => ({ id: p.id, name: p.name, v: r.v(p.G(r.t)) })).filter((x) => x.v != null);
  const med = vals.length ? d3.median(vals, (d) => d.v) : null, iv = r.v(India(r.t));
  const cells = C.list.map((id) => {
    const v = r.v(gOf(id)(r.t));
    const peers = peersFor(id).map((p) => r.v(p.G(r.t))).filter((x) => x != null);
    const ranked = C.mode === "states" ? !SMALL_STATES.has(id) : !small(...id.split("/"));
    const k = v != null && ranked ? peers.filter((x) => x > v).length + 1 : null;
    const st = C.mode === "districts" ? r.v(stateG(id.split("/")[0])(r.t)) : null;
    return `<td class="cm-p"><b>${F(v)}</b>${k ? `<span>${ord(k)} of ${peers.length}</span>` : ranked ? "" : `<span>${SMALL_LABEL}</span>`}${st != null ? `<span>State ${F(st)}</span>` : ""}</td>`;
  }).join("");
  const q = (QS[r.t] || []).find((x) => x.id === r.f);
  const i = STRIPS.length; STRIPS.push({ r, vals, iv });
  return `<tr><th scope="row" class="cm-m"><a href="${tp.href}#f=${r.f}" title="${q ? esc(q.q) : ""}">${esc(r.label)}</a><span>${esc(r.yr)} · <a class="cm-rk" href="rankings.html#m=${r.id}&lv=${C.mode === "states" ? "states" : C.list[0].split("/")[0]}">rank all</a></span></th>`
    + `${cells}<td class="cm-i">${F(iv)}</td><td class="cm-med">${F(med)}</td><td class="cm-sp"><div data-cs="${i}"></div></td></tr>`;
}

function drawStrips() {
  document.querySelectorAll("[data-cs]").forEach((el) => {
    const s = STRIPS[+el.dataset.cs]; if (!s || s.vals.length < 2) return;
    const F = FMT[s.r.fmt], W = 130, H = 26, pad = 7;
    const all = s.vals.map((d) => d.v).concat(s.iv != null ? [s.iv] : []);
    const x = d3.scaleLinear().domain(d3.extent(all)).nice().range([pad, W - pad]);
    const svg = d3.select(el).append("svg").attr("width", W).attr("height", H).attr("role", "img")
      .attr("aria-label", `${s.r.label}: every place compared against as a dot, the chosen places in colour`);
    svg.append("line").attr("x1", pad).attr("x2", W - pad).attr("y1", H / 2).attr("y2", H / 2).attr("stroke", "#e3e3e3");
    if (s.iv != null) svg.append("line").attr("x1", x(s.iv)).attr("x2", x(s.iv)).attr("y1", 3).attr("y2", H - 3).attr("stroke", "#141414").attr("stroke-width", 2);
    const on = (d) => C.list.indexOf(d.id);
    svg.selectAll("circle.o").data(s.vals.filter((d) => on(d) < 0)).join("circle").attr("class", "o")
      .attr("cx", (d) => x(d.v)).attr("cy", H / 2).attr("r", 3.5).attr("fill", "#a3a3a3").attr("fill-opacity", 0.5)
      .on("mousemove", (ev, d) => tip(`<b>${esc(d.name)}</b><br>${F(d.v)}`, ev)).on("mouseleave", () => tip(null));
    svg.selectAll("circle.c").data(s.vals.filter((d) => on(d) >= 0)).join("circle").attr("class", "c")
      .attr("cx", (d) => x(d.v)).attr("cy", H / 2).attr("r", 5.5).attr("fill", (d) => SLOT[on(d)]).attr("stroke", "#fff").attr("stroke-width", 1.5)
      .on("mousemove", (ev, d) => tip(`<b>${esc(d.name)}</b><br>${F(d.v)}`, ev)).on("mouseleave", () => tip(null));
  });
}

function csv() {
  const India = stateG("india"), sp = stripPeers();
  const rows = [["Topic", "Measure", "Year", "India", "Median", ...C.list.map(label)]];
  ROWS.forEach((r) => {
    const vals = sp.map((p) => r.v(p.G(r.t))).filter((x) => x != null);
    rows.push([TOPICS.find((t) => t.id === r.t).name, r.label, r.yr, r.v(India(r.t)), vals.length ? d3.median(vals) : null, ...C.list.map((id) => r.v(gOf(id)(r.t)))]);
  });
  downloadCSV(rows, "school-watch-compare");
}
async function copyLink(e) {
  try { await navigator.clipboard.writeText(location.href); e.target.textContent = "Link copied"; } catch { e.target.textContent = "Copy the address bar"; }
  setTimeout(() => (e.target.textContent = "Copy link"), 2000);
}

main();
