// Place page: one state (or one district) across the five topics. Each row is one measure from a finding, for 2024-25
// (Progression: 2023-24 -> 2024-25), with where the place stands among states (or among the state's districts) and India,
// and a link to the finding that explains it. The page a reader finishes on.
import { initSearch } from "./search.js";
import { load, esc, fmtCount, word, tip, TOPICS, startPlace, setPlace, withPlace, readHash, backToTop, COLORS, SMALL_STATES, SMALL_LABEL } from "./core.js";

import { Y, DATA, at, FMT, ROWS, getter, ord } from "./measures.js";

// ---- state
let META, QS = {}, S = {}, NAMES = {}, DIST = {};
const P = { state: "india", d: null };

const stateG = (id) => getter(Object.fromEntries(Object.keys(DATA).map((t) => [DATA[t], S[t]?.[id]])));
const distG = (key) => getter(Object.fromEntries(Object.keys(DATA).map((t) => [DATA[t], DIST[t]?.[key]?.data])));
const small = (key) => {
  const b = DIST.schools?.[key]?.base || DIST.enrolment?.[key]?.base || {}, r = META.rules;
  return (b.schools?.[Y] != null && b.schools[Y] < r.min_schools) || (b.enrolment?.[Y] != null && b.enrolment[Y] < r.min_enrolment);
};

async function main() {
  initSearch();
  const tops = Object.keys(DATA);
  const [meta, qs, ...st] = await Promise.all([load("meta.json"), load("questions.json").catch(() => ({})), ...tops.map((t) => load(`t/${DATA[t]}/states.json`))]);
  META = meta; QS = qs; tops.forEach((t, i) => (S[t] = st[i]));
  meta.states.forEach((s) => (NAMES[s.id] = s.name));
  P.state = startPlace((id) => id === "india" || !!NAMES[id]);
  P.d = readHash().d || null;

  const sel = document.getElementById("place");
  sel.innerHTML = `<option value="india">India</option>` + [...meta.states].sort((a, b) => a.name.localeCompare(b.name)).map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
  sel.value = P.state;
  sel.onchange = () => go(sel.value, null);
  document.getElementById("district").onchange = (e) => go(P.state, e.target.value || null);
  await go(P.state, P.d, true);
  backToTop("pjump", "Topics");
}

async function go(state, d, first) {
  P.state = state; P.d = state === "india" ? null : d;
  document.getElementById("place").value = state;
  setPlace(state, state === "india" ? "India" : NAMES[state], () => go("india", null));
  const h = new URLSearchParams(location.hash.slice(1)); if (P.d) h.set("d", P.d); else h.delete("d");
  history.replaceState(null, "", h.toString() ? "#" + h : location.pathname);
  // the state's districts: list them; load their data only when one is chosen
  const dsel = document.getElementById("district"), dlab = dsel.closest("label");
  if (state === "india") { dlab.hidden = true; DIST = {}; }
  else {
    dlab.hidden = false;
    const all = await Promise.all(Object.keys(DATA).map((t) => load(`t/${DATA[t]}/d/${state}.json`).then((x) => x.districts).catch(() => ({}))));
    DIST = Object.fromEntries(Object.keys(DATA).map((t, i) => [t, all[i]]));
    const keys = Object.keys(DIST.schools || {}).filter((k) => !DIST.schools[k].map_only).sort((a, b) => DIST.schools[a].name.localeCompare(DIST.schools[b].name));
    dsel.innerHTML = `<option value="">Whole state</option>` + keys.map((k) => `<option value="${esc(k)}">${esc(DIST.schools[k].name)}</option>`).join("");
    if (P.d && !DIST.schools?.[P.d]) P.d = null;
    dsel.value = P.d || "";
  }
  render();
  if (!first) window.scrollTo({ top: 0, behavior: "instant" });
}

function render() {
  STRIPS = [];
  const isD = !!P.d, stName = P.state === "india" ? "India" : NAMES[P.state];
  const name = isD ? `${DIST.schools[P.d].name}, ${stName}` : stName;
  const G = isD ? distG(P.d) : stateG(P.state);
  document.title = `${name} · School Watch`;
  document.getElementById("ptitle").textContent = `${name}: Schools in Five Topics`;
  const c = (t, m) => at(G(t)("all", "All", m), Y);
  const sch = c("schools", "schools"), kids = c("enrolment", "children"), tch = c("teachers", "teachers");
  const cmp = isD ? `the other districts of ${stName}` : P.state === "india" ? "the states and union territories" : "the other states and union territories";
  document.getElementById("plede").innerHTML = `${esc(name)} had <b>${fmtCount(sch)}</b> schools (2024-25), <b>${fmtCount(kids)}</b> children (2024-25) and <b>${fmtCount(tch)}</b> teachers (2024-25), by the UDISE+ school-level data${P.state === "india" ? "; the home page's totals are from the UDISE+ 2025-26 report" : ""}. `
    + `The ${word(ALL ? ROWS.length : ROWS.filter((r) => r.head).length)} ${ALL ? "" : "headline "}measures below come from the five topics, and each is set against ${cmp}${P.state === "india" ? "" : " and India"}, with the question that explains it.`
    + (isD && small(P.d) ? ` <span class="pl-warn">${esc(DIST.schools[P.d].name)} has fewer than ${META.rules.min_schools} schools or ${fmtCount(META.rules.min_enrolment)} children, so it is not ranked.</span>` : "")
    + (!isD && SMALL_STATES.has(P.state) ? ` <span class="pl-warn">${esc(name)} has fewer than ${META.rules.min_schools} schools or ${fmtCount(META.rules.min_enrolment)} children (${SMALL_LABEL}), so it is shown against the others but not ranked.</span>` : "");

  // the places to compare with: states, or the state's districts (small districts left out)
  const peers = isD ? Object.keys(DIST.schools || {}).filter((k) => !small(k) && !DIST.schools[k].map_only).map((k) => ({ id: k, name: DIST.schools[k].name, G: distG(k) }))
    : META.states.filter((s) => !SMALL_STATES.has(s.id)).map((s) => ({ id: s.id, name: s.name, G: stateG(s.id) }));
  const India = stateG("india"), Parent = isD ? stateG(P.state) : null;

  const out = TOPICS.map((tp) => {
    const rows = ROWS.filter((r) => r.t === tp.id && (ALL || r.head));
    const qn = (QS[tp.id] || []).length;
    return `<section class="pl-topic" id="t-${tp.id}"><div class="wrap">
      <div class="pl-head"><h2>${esc(tp.name)}</h2><a href="${withPlace(tp.href, P.state)}" data-keep-place>All ${qn ? word(qn) + " " : ""}questions on ${esc(tp.name)}${P.state !== "india" ? ` for ${esc(stName)}` : ""}</a></div>
      <div class="pl-rows">${rows.map((r) => rowHTML(r, G, peers, India, Parent, isD, stName)).join("")}</div>
    </div></section>`;
  }).join("");
  const nh = ROWS.filter((r) => r.head).length;
  document.getElementById("topics").innerHTML = out + `<div class="wrap pl-all"><button type="button" class="more-all" aria-expanded="${ALL}">${ALL ? `Show the ${word(nh)} headline measures` : `Show all ${ROWS.length} measures`}</button></div>`;
  document.querySelector(".pl-all button").onclick = () => { ALL = !ALL; render(); };
  // one button per topic block, under the opening
  document.getElementById("pjump").innerHTML = `<span>Jump to</span>` + TOPICS.map((tp) => `<button type="button" data-jump="t-${tp.id}">${esc(tp.name)}</button>`).join("");
  const cmpTo = isD ? `${P.state}/${P.d}` : P.state === "india" ? "" : P.state;
  document.getElementById("pjump").insertAdjacentHTML("beforeend", `<a class="pj-cmp" href="compare.html${cmpTo ? "#cmp=" + encodeURIComponent(cmpTo).replace(/%2F/g, "/") : ""}">Compare ${esc(isD ? DIST.schools[P.d].name : P.state === "india" ? "states" : stName)} with others</a>`);
  document.querySelectorAll("#pjump [data-jump]").forEach((b) => (b.onclick = () => document.getElementById(b.dataset.jump)?.scrollIntoView({ behavior: "smooth" })));
  drawStrips(peers);
}

let STRIPS = [], ALL = false;   // ALL: every measure, not only the ten headline ones
function rowHTML(r, G, peers, India, Parent, isD, stName) {
  const F = FMT[r.fmt], g = G(r.t), v = r.v(g);
  const vals = peers.map((p) => ({ id: p.id, name: p.name, v: r.v(p.G(r.t)) })).filter((x) => x.v != null);
  const iv = r.v(India(r.t)), pv = Parent ? r.v(Parent(r.t)) : null;
  const self = isD ? P.d : P.state;
  let pos = "";
  if (P.state === "india") {
    const s = [...vals].sort((a, b) => b.v - a.v);
    if (s.length) pos = `Highest: ${esc(s[0].name)} (${F(s[0].v)}); lowest: ${esc(s[s.length - 1].name)} (${F(s[s.length - 1].v)})`;
  } else if (v != null && vals.some((x) => x.id === self)) {
    const k = vals.filter((x) => x.v > v).length + 1, n = vals.length;
    const lo = n - k + 1;
    pos = k === 1 ? `Highest of ${n}` : lo === 1 ? `Lowest of ${n}` : k <= n / 2 ? `${ord(k)} highest of ${n}` : `${ord(lo)} lowest of ${n}`;
    pos += isD ? " districts" : "";
  }
  const q = (QS[r.t] || []).find((x) => x.id === r.f), tp = TOPICS.find((x) => x.id === r.t);
  const i = STRIPS.length; STRIPS.push({ r, vals, v: P.state === "india" ? null : v, self, iv });
  return `<div class="pl-row">
    <div class="pl-what"><p class="pl-label">${esc(r.label)} <span class="pl-yr">${esc(r.yr)}</span></p>
      <a class="pl-q" href="${withPlace(tp.href + "#f=" + r.f, P.state)}" data-keep-place>${q ? esc(q.q) : `Explore it on the ${esc(tp.name)} page`}</a>
      ${r.note ? `<p class="pl-note">${esc(r.note)}</p>` : ""}</div>
    <div class="pl-val"><span class="pl-num">${F(v)}</span>${r.detail ? `<span class="pl-detail">${esc(r.detail(g))}</span>` : ""}</div>
    <div class="pl-cmp"><div class="pl-strip" data-strip="${i}"></div>
      <p class="pl-pos">${[pos && `<a class="pl-rank" href="rankings.html#m=${r.id}&lv=${isD ? P.state : "states"}" title="See every ${isD ? "district" : "state"} in order">${pos}</a>`, isD && `${esc(stName)}: ${F(pv)}`, P.state !== "india" && `India: ${F(iv)}`].filter(Boolean).join(" · ")}</p></div>
  </div>`;
}

// where the place sits among its peers: every peer a dot, the place in orange, India as a line
function drawStrips() {
  document.querySelectorAll("[data-strip]").forEach((el) => {
    const s = STRIPS[+el.dataset.strip]; if (!s || s.vals.length < 2) return;
    const F = FMT[s.r.fmt], W = el.clientWidth || 260, H = 30, pad = 8;
    const all = s.vals.map((x) => x.v).concat(s.iv != null ? [s.iv] : []);
    const x = d3.scaleLinear().domain(d3.extent(all)).nice().range([pad, W - pad]);
    const svg = d3.select(el).append("svg").attr("width", W).attr("height", H).attr("role", "img")
      .attr("aria-label", `${s.r.label}: every ${P.d ? "district" : "state"} as a dot${s.v != null ? ", this place highlighted" : ""}`);
    svg.append("line").attr("x1", pad).attr("x2", W - pad).attr("y1", H / 2).attr("y2", H / 2).attr("stroke", "#e3e5ea");
    if (s.iv != null) svg.append("line").attr("x1", x(s.iv)).attr("x2", x(s.iv)).attr("y1", 4).attr("y2", H - 4).attr("stroke", "#141414").attr("stroke-width", 2)
      .append("title").text(`India: ${F(s.iv)}`);
    const others = s.vals.filter((d) => d.id !== s.self || s.v == null);
    svg.selectAll("circle.o").data(others).join("circle").attr("class", "o").attr("cx", (d) => x(d.v)).attr("cy", H / 2).attr("r", 4)
      .attr("fill", "#9aa0ad").attr("fill-opacity", 0.45)
      .on("mousemove", (ev, d) => tip(`<b>${esc(d.name)}</b><br>${F(d.v)}`, ev)).on("mouseleave", () => tip(null));
    const me = s.vals.find((d) => d.id === s.self);
    if (me && s.v != null) svg.append("circle").attr("cx", x(me.v)).attr("cy", H / 2).attr("r", 6.5).attr("fill", COLORS.chartOrange).attr("stroke", "#fff").attr("stroke-width", 2)
      .on("mousemove", (ev) => tip(`<b>${esc(me.name)}</b><br>${F(me.v)}`, ev)).on("mouseleave", () => tip(null));
  });
}

let w = window.innerWidth;
window.addEventListener("resize", () => { if (Math.abs(window.innerWidth - w) > 40) { w = window.innerWidth; STRIPS = []; render(); } });
main();
