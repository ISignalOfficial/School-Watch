// Topic page engine: place selector, findings (question, text, chart / map tabs, Read more in place), explorer.
import { load, FMT, esc, word, tableHTML, downloadCSV, downloadPNG, copyLink, readHash, tools, toast, r2425, loadOnly, TOPICS, startPlace, setPlace, withPlace, keepHashOnJumps, backToTop, SMALL_STATES, SMALL_LABEL, unitName } from "./core.js";
import { choropleth } from "./charts.js";
import { initExplorer, refreshExplorer, exploreTo } from "./explorer.js";
import { EXPLORE, RELATED } from "./links.js";
import { initSearch } from "./search.js";

let GEO, _cfgFindings = [], QS = {};
export const T = { place: "india", meta: null, states: null, names: {} };

export function placeName(id) { return id === "india" ? "India" : T.names[id] || id; }

/**
 * initTopic(cfg)
 *  cfg.topic: data folder (t/<topic>), cfg.extra: findings file (f/<name>.json) or null,
 *  cfg.findings: [{id, q, text(ctx), chart(el, ctx), legend(ctx), controls, map(ctx), more(el, ctx), table(ctx), note(ctx), indiaOnly}],
 *  cfg.explorer: explorer config
 */
export async function initTopic(cfg) {
  initSearch();
  const [meta, states, extra, only, qs] = await Promise.all([load("meta.json"), load(`t/${cfg.topic}/states.json`), cfg.extra ? load(cfg.extra) : null, loadOnly(),
    load("questions.json").catch(() => ({}))]);
  QS = qs;
  T.meta = meta; T.states = states; T.extra = extra; T.only = only; T.topic = cfg.topic;
  // an opening chart (cfg.opening) comes first, without a number; the findings are numbered after it
  if (cfg.opening) cfg.findings = [{ ...cfg.opening, opening: true }, ...cfg.findings];
  let k = 0; cfg.findings.forEach((f) => (f._n = f.opening ? 0 : ++k));
  _cfgFindings = cfg.findings;
  cfg.ready?.(T);
  meta.states.forEach((s) => (T.names[s.id] = s.name));
  const h = readHash();
  T.place = startPlace((id) => id === "india" || !!T.names[id]);

  // place selector
  const sel = document.getElementById("place");
  sel.innerHTML = `<option value="india">India</option>` + [...meta.states].sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
  sel.value = T.place;
  sel.onchange = () => goPlace(sel.value);
  setPlace(T.place, placeName(T.place), () => goPlace("india"));

  // findings shells
  const box = document.getElementById("findings");
  box.innerHTML = cfg.findings.map((f, i) => findingHTML(f, i, cfg)).join("");
  nextTopicHTML();
  questionNav(cfg);
  backToTop("toc", "All questions");
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-explore]"); if (!b) return;
    const [view, measure, lens, value] = EXPLORE[b.dataset.explore]; exploreTo({ view, measure, lens, value });
  });
  keepHashOnJumps(document);
  cfg.findings.forEach((f, i) => {
    f._st = { tab: "chart", ...(f.defaults || {}) };
    const root = document.getElementById("f-" + f.id);
    root.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { f._st.tab = b.dataset.tab; renderFinding(f); }));
    const det = root.querySelector("details.more-in");
    if (det) det.addEventListener("toggle", () => { if (det.open) renderMore(f); });
  });
  // an old link to a finding that was merged or moved (cfg.redirect): open the finding it now lives in, set to it
  let jump = h.f, rd = h.f && !cfg.findings.some((f) => f.id === h.f) ? cfg.redirect?.[h.f] : null;
  if (rd?.page) { location.replace(withPlace(`${rd.page}#f=${rd.f}`, T.place)); return; }
  if (rd?.to) { const g = cfg.findings.find((f) => f.id === rd.to); if (g) { Object.assign(g._st, rd.st || {}); jump = rd.to; } }
  renderAll(cfg);
  if (cfg.explorer) initExplorer(cfg.explorer, T);
  // a finding that left the page: its measure is in the explorer, which opens at it
  if (rd?.explore) { const [view, measure, lens, value] = rd.explore; jump = null;
    const go = () => document.getElementById("explore")?.scrollIntoView({ behavior: "instant", block: "start" });
    setTimeout(() => { exploreTo({ view, measure, lens, value }); go(); }, 0); setTimeout(go, 900); }
  // opened at one question (from the landing page or a shared link): go there, and again once charts above it have drawn
  if (jump) { const go = () => document.getElementById("f-" + jump)?.scrollIntoView({ behavior: "instant" }); go(); setTimeout(() => { if (window.scrollY > 200) go(); }, 900); }
  if (h.f) { const u = new URLSearchParams(location.hash.slice(1)); u.delete("f"); history.replaceState(null, "", u.toString() ? "#" + u : location.pathname); }
  const counted = cfg.findings.filter((f) => !f.opening);
  const WORDS = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve"];
  document.querySelectorAll(".q-count").forEach((e) => (e.textContent = WORDS[counted.length] || String(counted.length)));
  document.getElementById("toc").innerHTML = counted.map((f) => `<li><a href="#f-${f.id}">${esc(f.q)}</a></li>`).join("");
}

// ------------------------------------------------------------ merged findings
// switchFinding: one finding that shows one of several findings, picked by a switch ({key, label, options: [[value, label, finding]]}).
// Each part keeps its own text, chart, map, table, note and More; the switch sits first in the card's controls.
const PARTS = ["title", "text", "r26", "chart", "legend", "table", "note", "more", "moreTitle", "map", "mapf", "prepare", "indiaOnly", "districts", "answer", "indiaView"];
export function switchFinding(spec) {
  const subs = spec.options;
  const f = { id: spec.id, q: spec.q, switchKey: spec.key,
    defaults: Object.assign({}, ...subs.map(([, , s]) => s.defaults || {}), { [spec.key]: subs[0][0] }, spec.defaults || {}),
    hasMap: subs.some(([, , s]) => s.map || s.mapf), hasMore: subs.some(([, , s]) => s.more) };
  const cur = () => (subs.find(([v]) => v === f._st?.[spec.key]) || subs[0])[2];
  PARTS.forEach((k) => Object.defineProperty(f, k, { enumerable: true, configurable: true, get() { const s = cur(), v = s[k]; if (typeof v !== "function") return v;
    const b = v.bind(s); b.toString = () => v.toString(); return b; } }));   // keep the source readable (canDrill reads it)
  f.controls = (st) => {
    const s = cur(), own = typeof s.controls === "function" ? s.controls(st) : s.controls || [];
    return [{ key: spec.key, label: spec.label, reset: true, options: subs.map(([v, l]) => [v, l]) }, ...own];
  };
  // the parts can add to the switched text (spec.text(ctx, partText)) and the More (spec.more)
  if (spec.text) Object.defineProperty(f, "text", { get: () => (ctx) => spec.text(ctx, cur().text.call(cur(), ctx)) });
  return f;
}

// asMore: a whole finding (text, its own switch, chart, note, table) drawn inside another finding's More panel
export function asMore(sub, intro = "") {
  const st = { tab: "chart", ...(sub.defaults || {}) };
  const draw = (el, ctx0) => {
    const ctx = { ...ctx0, st };
    if (sub.prepare) { const p = sub.prepare(ctx); if (p) { el.innerHTML = `<p class="note">Loading…</p>`; p.then(() => draw(el, ctx0)); return; } }
    const ctl = (typeof sub.controls === "function" ? sub.controls(st) : sub.controls || []).filter((c) => !c.mapOnly);
    const r26 = sub.r26 ? sub.r26(ctx) : "", tb = sub.table ? sub.table(ctx) : null, lg = sub.legend ? sub.legend(ctx) : [];
    el.innerHTML = (typeof intro === "function" ? intro(ctx) : intro) + sub.text(ctx) + (r26 ? `<p class="r26"><span class="tag">2025-26</span> ${r26}</p>` : "")
      + (ctl.length ? `<div class="controls">${ctl.map((c) => `<div class="tabs small" role="tablist" aria-label="${esc(c.label)}">${c.options.map(([v, l]) => `<button role="tab" data-mctl="${c.key}" data-v="${v}" aria-selected="${String(st[c.key] === v)}">${esc(l)}</button>`).join("")}</div>`).join("")}</div>` : "")
      + (sub.title ? `<p class="map-title chart-title">${esc(sub.title(ctx))}</p>` : "")
      + (lg.length ? `<div class="legend">${lg.map((it) => `<span class="key${it.dash ? " dash" : ""}${it.hollow ? " hollow" : ""}"><span class="sw" style="background:${it.color}"></span>${esc(it.label)}</span>`).join("")}</div>` : "")
      + `<div class="chart" data-mc></div>`
      + (sub.note ? `<details class="note-d"><summary>Note</summary><p class="note">${sub.note(ctx)}</p></details>` : "")
      + (tb ? `<details class="table-view"><summary>Show as a table</summary><div class="scroll-x">${tableHTML(tb.head, tb.rows, tb.fmt)}</div></details>` : "");
    el.querySelectorAll("[data-mctl]").forEach((b) => (b.onclick = () => { st[b.dataset.mctl] = b.dataset.v; draw(el, ctx0); }));
    sub.chart(el.querySelector("[data-mc]"), ctx);
  };
  return draw;
}

// change the place for every finding on the page, remember it for the other pages, and show it in the header
function goPlace(id) {
  T.place = id;
  const sel = document.getElementById("place"); if (sel) sel.value = id;
  setPlace(id, placeName(id), () => goPlace("india"));
  const nt = document.querySelector('.next-topic a[href^="place.html"] .nt-name'); if (nt) nt.textContent = `${placeName(id)} on one page`;
  renderAll({ findings: _cfgFindings }); refreshExplorer();
}

// the place bar's question menu: "Question 4 of 9" for the finding on screen; it opens the list of all questions, the current one marked
function questionNav(cfg) {
  const bar = document.querySelector(".placebar .wrap"); if (!bar) return;
  bar.querySelector(".jump")?.remove();
  const topicName = TOPICS.find((t) => location.pathname.endsWith(t.href))?.name || "this topic";
  const items = cfg.findings.filter((f) => !f.opening).map((f) => ({ id: "f-" + f.id, label: f.q, n: f._n }));
  if (cfg.explorer) items.push({ id: "explore", label: `Explore ${topicName} yourself`, n: 0 });
  const total = items.filter((it) => it.n).length;
  bar.insertAdjacentHTML("beforeend", `<div class="qnav">
    <button type="button" class="qnav-btn" aria-expanded="false" aria-controls="qmenu"><span class="qn-k"></span><span class="qn-q"></span><span class="qn-caret" aria-hidden="true">▾</span></button>
    <ol class="qmenu" id="qmenu" hidden>${items.map((it) => `<li><a href="#${it.id}" data-q="${it.id}"${it.n ? "" : ' class="qm-explore"'}>${it.n ? `<span class="qm-n">${it.n}</span>` : ""}<span class="qm-t">${esc(it.label)}</span></a></li>`).join("")}</ol>
  </div>`);
  const box = bar.querySelector(".qnav"), btn = box.querySelector("button"), menu = box.querySelector("ol");
  const open = (yes) => { menu.hidden = !yes; btn.setAttribute("aria-expanded", String(yes)); if (yes) menu.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" }); };
  btn.onclick = () => open(menu.hidden);
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) open(false); });
  document.addEventListener("click", (e) => { if (!box.contains(e.target)) open(false); });
  box.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { open(false); btn.focus(); } });
  // the current section is the last one whose top has passed under the sticky header
  const els = items.map((it) => document.getElementById(it.id));
  let cur = null;
  const update = () => {
    const line = (document.querySelector(".topbar")?.offsetHeight || 120) + 24;   // just under the sticky header
    let k = -1; els.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= line) k = i; });
    if (k === cur) return; cur = k;
    const it = items[k];
    btn.querySelector(".qn-k").textContent = k < 0 ? `${word(total)[0].toUpperCase() + word(total).slice(1)} questions` : it.n ? `Question ${it.n} of ${total}` : "Explore";
    btn.querySelector(".qn-q").textContent = k < 0 ? "Jump to one" : it.label;
    menu.querySelectorAll("a").forEach((a, i) => (i === k ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  };
  let tick = false;
  window.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; update(); }); } }, { passive: true });
  window.addEventListener("resize", update);
  update();
}

// the end of the page leads to the next topic, with the place carried over; the last topic leads back to all five
function nextTopicHTML() {
  const k = TOPICS.findIndex((t) => location.pathname.endsWith("/" + t.href) || location.pathname.endsWith(t.href));
  if (k < 0) return;
  const nx = TOPICS[k + 1];
  const html = nx
    ? `<section class="next-topic"><div class="wrap"><a href="${withPlace(nx.href, T.place)}" data-keep-place><span class="kicker">Next topic · ${k + 2} of ${TOPICS.length}</span><span class="nt-name">${esc(nx.name)}</span><span class="nt-q">${esc(nx.q)}</span></a></div></section>`
    : `<section class="next-topic"><div class="wrap"><a href="${withPlace("place.html", T.place)}" data-keep-place><span class="kicker">That was the last of ${TOPICS.length} topics</span><span class="nt-name">${esc(placeName(T.place))} on one page</span><span class="nt-q">All five topics together: ${T.place === "india" ? "every state against the others" : "where it stands among the states, and against India"}, each linked to its question</span></a></div></section>`;
  document.getElementById("explore")?.insertAdjacentHTML("afterend", html);
}

// under the chart: open the explorer at this measure, and the related question on another topic (js/links.js)
const VIEW_WORD = { time: "over time, for any group and place", rank: "state by state, or district by district", groups: "for every group, in any place" };
function findingLinks(f, cfg) {
  const t = TOPICS.find((x) => location.pathname.endsWith(x.href)); if (!t) return "";
  const key = `${t.id}.${f.id}`, ex = EXPLORE[key], rel = RELATED[key];
  const m = ex && cfg.explorer?.measures.find((x) => x.id === ex[1]);
  const exHTML = m ? `<button type="button" class="f-link f-explore" data-explore="${key}"><span class="fl-k">Explore further</span><span class="fl-t">${esc(m.label)}, ${VIEW_WORD[ex[0]]}</span></button>` : "";
  let relHTML = "";
  if (rel) {
    const [rt, rf] = rel.split("."), topic = TOPICS.find((x) => x.id === rt), q = (QS[rt] || []).find((x) => x.id === rf);
    if (topic && q) relHTML = `<a class="f-link f-related" href="${withPlace(topic.href + "#f=" + rf, T.place)}" data-keep-place><span class="fl-k">Related question · ${esc(topic.name)}</span><span class="fl-t">${esc(q.q)}</span></a>`;
  }
  return exHTML || relHTML ? `<div class="f-links">${exHTML}${relHTML}</div>` : "";
}

function findingHTML(f, i, cfg) {
  const all = cfg.findings, nx = all[i + 1], total = all.filter((x) => !x.opening).length;
  const topicName = TOPICS.find((t) => location.pathname.endsWith(t.href))?.name || "this topic";
  const next = f.opening ? "" : nx ? `<a class="next-q" href="#f-${nx.id}"><span class="nq-k">Next question · ${nx._n} of ${total}</span><span class="nq-q">${esc(nx.q)}</span></a>`
    : cfg.explorer ? `<a class="next-q" href="#explore"><span class="nq-k">That was the last question</span><span class="nq-q plain">Explore ${esc(topicName)} yourself: any measure, any group, any place</span></a>` : "";
  const hasMap = f.hasMap ?? !!(f.map || f.mapf), hasMore = f.hasMore ?? !!f.more;
  return `<article class="finding${f.opening ? " opening" : ""}" id="f-${f.id}">
    <div class="wrap">
      ${f.opening ? "" : `<p class="kicker">Finding ${f._n}</p>`}
      <h2>${esc(f.q)}</h2>
      <div class="ftext"></div>
      <div class="card">
        <div class="card-top">
          <div class="tabs" role="tablist" aria-label="View">
            <button role="tab" data-tab="chart" aria-selected="true">Chart</button>
            ${hasMap ? `<button role="tab" data-tab="map" aria-selected="false">Map</button>` : ""}
          </div>
          <div class="controls"></div>
          <div class="place-line"></div>
        </div>
        <p class="map-title chart-title"></p>
        <div class="legend"></div>
        <div data-view="chart" class="chart"></div>
        <div data-view="map" hidden><div class="map-nav"></div><p class="map-title"></p><div class="map-legend"></div><div class="map-body"><div class="chart map"></div><div class="map-rank"></div></div></div>
        <details class="note-d" hidden><summary>Note</summary><p class="note"></p></details>
        <details class="table-view"><summary>Show as a table</summary><div class="scroll-x"></div></details>
        <div class="tools"></div>
      </div>
      ${hasMore ? `<details class="more-in"><summary></summary><div class="more-body"></div></details>` : ""}
      ${findingLinks(f, cfg)}
      ${next}
    </div>
  </article>`;
}

// the answer: the first sentence of the finding's text, in bold, on a line of its own (or f.answer(ctx) where the text opens otherwise)
function splitAnswer(html, f, ctx) {
  if (f.answer) { const a = f.answer(ctx); if (a) return [a, html]; }
  const m = html.match(/^\s*<p>([\s\S]*?[.?!])(?:\s+(?=[A-Z“"(<])([\s\S]*?))?<\/p>([\s\S]*)$/);
  if (!m) return ["", html];
  const rest = (m[2] ? `<p>${m[2]}</p>` : "") + (m[3] || "");
  return [m[1].replace(/<\/?b>/g, ""), rest];
}

function renderAll(cfg) {
  document.querySelectorAll(".place-name").forEach((e) => (e.textContent = placeName(T.place)));
  cfg.findings.forEach((f) => renderFinding(f));
  cfg.findings.forEach((f) => { const d = document.querySelector(`#f-${f.id} details.more-in`); if (d && d.open) renderMore(f); });
}

function ctxFor(f) {
  const place = f.indiaOnly ? "india" : T.place;
  return { place, name: placeName(place), d: T.states[place], O: T.only?.[place] || {}, S: T.states, X: T.extra, st: f._st, meta: T.meta, asked: T.place };
}

function renderFinding(f) {
  const root = document.getElementById("f-" + f.id);
  const ctx = ctxFor(f), st = f._st;
  // prepare(ctx) loads extra data for this place; it returns a promise only when something must still load
  if (f.prepare) { const p = f.prepare(ctx); if (p) { p.then(() => renderFinding(f)); return; } }
  // r26(ctx): one line on 2025-26 from the UDISE+ report, after the microdata reading
  const r26 = f.r26 ? f.r26(ctx) : "";
  const [ans, rest] = splitAnswer(f.text(ctx), f, ctx);
  root.querySelector(".ftext").innerHTML = (ans ? `<p class="answer"><b>${ans}</b></p>` : "") + (r26 ? `<p class="r26"><span class="tag">2025-26</span> ${r26}</p>` : "") + rest;
  // a merged finding whose part has no map: no Map tab
  const hasMap = !!(f.map || f.mapf), mt = root.querySelector('[data-tab="map"]');
  if (mt) mt.hidden = !hasMap;
  if (!hasMap && st.tab === "map") st.tab = "chart";
  root.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === st.tab)));
  // controls, in one row: on the Chart tab the finding's switches (two visible, the rest under More options). On the Map
  // tab: the merge switch, the finding's own map choices (c.map === true), the map's Show and Year are visible; the map's
  // Schools or Children menu and choices marked c.map === "more" go under More options; chart-only switches are left out.
  const drill0 = st.tab === "map" && st.drill && canDrill(f) ? st.drill : null;
  const sp = st.tab === "map" && f.mapf ? specMap(f, ctx, drill0) : null;
  const btns = (c) => `<div class="tabs small" role="tablist" aria-label="${esc(c.label)}">${c.options.map(([v, l, tip]) =>
    `<button role="tab" data-ctl="${c.key}"${c.reset ? " data-reset" : ""} data-v="${v}" aria-selected="${String(st[c.key] === v)}"${tip ? ` title="${esc(tip)}"` : ""}>${esc(l)}</button>`).join("")}</div>`;
  const all = typeof f.controls === "function" ? f.controls(st) : f.controls || [];
  let vis, moreC;
  if (st.tab === "map") {
    const mc = mapControls(f, sp, drill0);
    vis = [...all.filter((c) => c.reset || c.map === true).map(btns), mc.show, mc.year].filter(Boolean);
    moreC = [mc.by, ...all.filter((c) => !c.reset && c.map === "more").map(btns)].filter(Boolean);
  } else {
    const items = all.map(btns);
    vis = items.slice(0, 2); moreC = items.slice(2);
  }
  const cbox = root.querySelector(".controls");
  cbox.innerHTML = vis.join("") + (moreC.length ? `<details class="more-opts"><summary>More options</summary><div class="mo-body">${moreC.join("")}</div></details>` : "");
  cbox.querySelectorAll("[data-ctl]").forEach((b) => (b.onclick = () => {
    st[b.dataset.ctl] = b.dataset.v;
    if (b.hasAttribute("data-reset")) { st.drill = null; st.dpick = null; st.mo = undefined; st.my = undefined; }
    renderFinding(f); if (b.hasAttribute("data-reset")) { const d = root.querySelector("details.more-in"); if (d?.open) renderMore(f); }
  }));
  cbox.querySelector("[data-mb]")?.addEventListener("change", (e) => { st.mb = e.target.value; renderFinding(f); });
  cbox.querySelector("[data-mo]")?.addEventListener("change", (e) => { st.mo = e.target.value; renderFinding(f); });
  cbox.querySelector("[data-my]")?.addEventListener("change", (e) => { st.my = +e.target.value; renderFinding(f); });
  // More: titled by the part shown
  const det = root.querySelector("details.more-in");
  if (det) { det.hidden = !f.more; det.querySelector("summary").textContent = `More: ${f.moreTitle || "the full picture"}`; }
  // place line
  const pl = root.querySelector(".place-line");
  pl.innerHTML = f.indiaOnly ? `Showing: <b>India</b>${T.place !== "india" ? " · this finding is India only" : ""}`
    : st.tab === "chart" && T.place !== "india" && f.indiaView?.(st) ? `Showing <b>India</b>: this view is India only`
    : `Showing: <b>${esc(ctx.name)}</b>` + (st.tab === "map" && !st.drill ? (canDrill(f) ? " · click a state to see its districts" : " · click a state") : "");
  // legend
  const lg = root.querySelector(".legend");
  const items = f.legend ? f.legend(ctx) : [];
  lg.innerHTML = items.map((it) => `<span class="key${it.dash ? " dash" : ""}${it.hollow ? " hollow" : ""}"><span class="sw" style="background:${it.color}"></span>${esc(it.label)}</span>`).join("");
  lg.hidden = !items.length || st.tab === "map";
  // every graph has a title with its unit and years (IndiaSpend style); the map's title is set with the map
  const ct = root.querySelector(".chart-title");
  ct.textContent = f.title ? f.title(ctx) : "";
  ct.hidden = st.tab !== "chart" || !f.title;
  const chartEl = root.querySelector('[data-view="chart"]'), mapBox = root.querySelector('[data-view="map"]');
  chartEl.hidden = st.tab !== "chart"; mapBox.hidden = st.tab !== "map";
  if (st.tab === "chart") {
    f.chart(chartEl, ctx);
    // a chart that reaches 2025-26 (from the UDISE+ report): say so in its title years and its key
    if (chartEl.querySelector("svg[data-report]")) {
      ct.textContent = ct.textContent.replace(/ to 2024-25/, " to 2025-26");
      lg.insertAdjacentHTML("beforeend", `<span class="key report"><span class="sw"></span>2025-26: UDISE+ report</span>`);
      lg.hidden = false;
    }
  } else drawFindingMap(f, root, ctx, sp);
  const nt = f.note ? f.note(ctx) : "";
  root.querySelector(".note").innerHTML = nt;
  root.querySelector(".note-d").hidden = !nt;
  // table + tools
  const tb = f.table ? f.table(ctx) : null;
  const tv = root.querySelector(".table-view");
  tv.hidden = !tb;
  if (tb) tv.querySelector("div").innerHTML = tableHTML(tb.head, tb.rows, tb.fmt);
  tools(root.querySelector(".tools"), {
    csv: () => tb ? downloadCSV([tb.head, ...tb.rows], `school-watch-${f.id}-${ctx.place}`) : toast("No table for this view"),
    png: () => downloadPNG(() => root.querySelector(`[data-view="${f._st.tab}"] svg`), `school-watch-${f.id}-${ctx.place}`, f.q, null, null, () => renderFinding(f)),
    link: () => copyLink({ place: T.place, f: f.id }),
  });
}

// Finding maps go deeper: India by state, then a click opens that state's districts (2024-25, the last year of
// school-level data). District data has the same shape as the states' (t/<topic>/d/<state>.json), so each district's
// figures are added to T.states under its own key ("BIHAR | ARARIA", never a state id) and every map's value(id) and
// extra(id) work for districts unchanged. Maps built on state-only data (the UDISE+ 2025-26 report, the series of
// notebook 26, page extras) have no districts: there a click shows the state on the page, as before.
const DIST = {};
export const canDrill = (f) => {
  if (f.districts === false) return false;
  if (f.mapf) { const o = mapOption(f); return !!o && !o.stateOnly; }
  return !!f.map && !/T\.extra|T\.only|latest\(/.test(f.map.toString());
};
async function loadDistricts(state) {
  if (!DIST[state]) {
    const [geo, d] = await Promise.all([load(`geo/d/${state}.json`), load(`t/${T.topic}/d/${state}.json`)]);
    for (const [k, x] of Object.entries(d.districts)) if (x.data && !(k in T.states)) T.states[k] = x.data;
    DIST[state] = { geo, d: d.districts };
  }
  return DIST[state];
}
// the small-place rule: a district with fewer than 100 schools or 5,000 children in 2024-25 is grey
function smallDistrict(x) {
  const r = T.meta.rules, b = x?.base || {};
  return !x || (b.schools?.[6] != null && b.schools[6] < r.min_schools) || (b.enrolment?.[6] != null && b.enrolment[6] < r.min_enrolment);
}

// ------------------------------------------------------------ map filters
// A finding can describe its map as options instead of one fixed map (f.mapf):
//   mapf: { show: [option] | (ctx) => [option], def: option id }
//   option: { id, label (the Show menu), title(yearLabel), legend (legend label), fmt, diverging, missing,
//             value(id, i, by), extra(id, i, by), note(id, i, by), from (first year index), years: false (no year menu), stateOnly }
//   mapf.by: { label, options: [[id, label]], def }: a second menu, usually which schools (All, Government, ...)
//   mapf.flows: true when the time axis is a pair of years (Progression: "2023-24 to 2024-25")
// The map then gets a Show menu and a Year menu (every year India has a value: 2018-19 to 2024-25 from the
// school-level data, 2025-26 from the UDISE+ report where it has the measure), and a list of the highest and lowest places.
// District maps stop at 2024-25, the last year of school-level data.
function mapOption(f, ctx) {
  const opts = typeof f.mapf.show === "function" ? f.mapf.show(ctx || ctxFor(f)) : f.mapf.show;
  const st = f._st;
  return opts.find((x) => x.id === st.mo) || opts.find((x) => x.id === f.mapf.def) || opts[0];
}
const axis = (f) => (f.mapf.flows ? T.meta.flows : T.meta.years);
const lastMicro = (f) => (f.mapf.flows ? 5 : 6);
function mapYears(f, o, b) {
  if (o.years === false) return [];
  const n = axis(f).length, out = [];
  for (let i = o.from || 0; i < n; i++) if (o.value("india", i, b) != null) out.push(i);
  return out;
}
const yearName = (f, i) => axis(f)[i] + (i > lastMicro(f) ? " (UDISE+ report)" : "");
function mapBy(f) {
  const B = f.mapf.by;
  if (!B) return { b: null, bl: "" };
  const opts = typeof B.options === "function" ? B.options() : B.options;
  const hit = opts.find(([k]) => k === f._st.mb) || opts.find(([k]) => k === B.def) || opts[0];
  f._st.mb = hit[0];
  return { b: hit[0], bl: hit[1], opts, label: B.label };
}
function specMap(f, ctx, drill) {
  const opts = typeof f.mapf.show === "function" ? f.mapf.show(ctx) : f.mapf.show;
  const st = f._st, o = mapOption(f, ctx);
  st.mo = o.id;
  const by = mapBy(f), b = by.b;
  const yrs = mapYears(f, o, b);
  const i = yrs.includes(st.my) ? st.my : yrs[yrs.length - 1];
  st.my = i;
  const iu = drill && i != null ? Math.min(i, lastMicro(f)) : i;
  const isRate = o.fmt === "rate";
  const val = (id) => { const v = o.value(id, iu, b); return isRate && v != null ? (v < -0.005 ? null : Math.max(0, v)) : v; };
  return { opts, o, yrs, i, iu, by,
    mc: { title: o.title(iu == null ? "" : yearName(f, iu), by.bl, b), label: o.legend || o.label, fmt: o.fmt || "pct", diverging: o.diverging,
      missing: o.missing || (isRate ? "No data, or below zero (not measurable)" : undefined),
      value: val, extra: o.extra ? (id) => o.extra(id, iu, b) : null, note: o.note ? (id) => o.note(id, iu, b) : null, legendNote: o.legendNote } };
}
// the map's menus: Show, Year and Which schools (or children). Measures built from enrolment (o.enrol) mark the years
// before the 2022-23 reporting change as the earlier count, with a separator between 2021-22 and 2022-23.
function mapControls(f, sp, drill) {
  if (!sp) return {};
  const { opts, o, yrs, i, by } = sp, last = lastMicro(f), ax = axis(f);
  const yo = (k) => `<option value="${k}" ${k === (drill ? sp.iu : i) ? "selected" : ""} ${drill && k > last ? "disabled" : ""}>${esc(ax[k])}${k > last ? " (report)" : o.enrol && k < 4 ? " (earlier count)" : ""}</option>`;
  const yearOpts = yrs.map((k, j) => (o.enrol && k >= 4 && j > 0 && yrs[j - 1] < 4 ? `<option disabled>— reporting change —</option>` : "") + yo(k)).join("");
  return {
    show: opts.length > 1 ? `<label class="msel">Show <select data-mo>${opts.map((x) => `<option value="${esc(x.id)}" ${x.id === o.id ? "selected" : ""}>${esc(x.label)}</option>`).join("")}</select></label>` : "",
    year: yrs.length > 1 ? `<label class="msel">${f.mapf.flows ? "Years" : "Year"} <select data-my>${yearOpts}</select></label>` : "",
    by: by.opts && !o.noBy ? `<label class="msel">${esc(by.label)} <select data-mb>${by.opts.map(([k, l]) => `<option value="${esc(k)}" ${k === by.b ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>` : "",
  };
}
// highest and lowest five places on the map (states, or the districts of one state)
function mapRank(box, items, fmt, label, onPick) {
  const ok = items.filter((d) => d.value != null && !Number.isNaN(d.value) && !SMALL_STATES.has(d.id)).sort((a, b) => b.value - a.value);
  const out = items.filter((d) => d.value != null && SMALL_STATES.has(d.id));
  if (ok.length < 4) { box.innerHTML = ""; return; }
  const k = Math.min(5, Math.floor(ok.length / 2)), F = FMT[fmt] || FMT.pct;
  const li = (d) => `<li${onPick ? ` data-id="${esc(d.id)}" tabindex="0" role="button"` : ""}><span>${esc(d.name)}</span><b>${F.full(d.value)}</b></li>`;
  box.innerHTML = `<p class="rank-h">Highest</p><ol>${ok.slice(0, k).map(li).join("")}</ol><p class="rank-h">Lowest</p><ol>${ok.slice(-k).reverse().map(li).join("")}</ol><p class="rank-n">${esc(label)}: ${ok.length} with data.${out.length ? ` ${esc(out.map((d) => d.name).join(", "))}: ${SMALL_LABEL}.` : ""}</p>`;
  if (onPick) box.querySelectorAll("li[data-id]").forEach((x) => { x.onclick = () => onPick(x.dataset.id); x.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(x.dataset.id); } }; });
}

async function drawFindingMap(f, root, ctx, sp) {
  if (!GEO) GEO = await load("geo/states.json");
  const st = f._st, drill = st.drill && canDrill(f) ? st.drill : null;
  const mc = sp ? sp.mc : f.map(ctx);
  const nav = root.querySelector(".map-nav"), el = root.querySelector(".chart.map"), title = root.querySelector('[data-view="map"] .map-title');
  const rank = root.querySelector(".map-rank");
  if (!drill) {
    nav.innerHTML = "";
    title.textContent = mc.title;
    const deep = canDrill(f);
    const pick = deep ? (id) => { st.drill = id; st.dpick = null; renderFinding(f); }
      : (id) => { f._st.tab = "chart"; goPlace(id); };
    choropleth(el, {
      features: GEO.features, idOf: (ft) => ft.properties.id, nameOf: (ft) => ft.properties.name,
      value: (id) => (id ? mc.value(id) : null), fmt: mc.fmt, label: mc.label, missing: mc.missing, diverging: mc.diverging,
      extraOf: mc.extra, noteOf: (ft) => (mc.note ? mc.note(ft.properties.id) : ""), legendEl: root.querySelector(".map-legend"),
      legendNote: mc.legendNote, highlight: T.place !== "india" ? T.place : null,
      clickHint: deep ? "Click to see its districts" : "Click to show this state", aria: mc.title, onClick: pick,
    });
    mapRank(rank, T.meta.states.map((s) => ({ id: s.id, name: s.name, value: mc.value(s.id) })), mc.fmt, deep ? "States and UTs (click one for its districts)" : "States and UTs", pick);
    return;
  }
  el.innerHTML = `<p class="note">Loading the districts of ${esc(T.names[drill])}…</p>`;
  rank.innerHTML = "";
  const D = await loadDistricts(drill);
  if (f._st.drill !== drill || f._st.tab !== "map") return;
  const name = T.names[drill];
  const t = mc.title.replace(/,?\s*by state\s*$/i, "") + `, ${name}, by District`;
  const dk = st.dpick && D.d[st.dpick] ? st.dpick : null;
  nav.innerHTML = `<nav class="crumbs" aria-label="Map level"><button type="button" data-back>India</button><span class="sep" aria-hidden="true">/</span>`
    + (dk ? `<button type="button" data-state>${esc(name)}</button><span class="sep" aria-hidden="true">/</span><b aria-current="location">${esc(D.d[dk].name)}</b>` : `<b aria-current="location">${esc(name)}</b>`) + `</nav>`
    + `<div class="crumb-acts">${dk ? `<a href="${withPlace("place.html", drill)}&d=${encodeURIComponent(dk)}">${esc(D.d[dk].name)}: all five topics on one page</a>` : `<span class="crumb-hint">Click a district for its page</span>`}`
    + `<button class="back" data-show>Show ${esc(name)} in all findings</button></div>`;
  nav.querySelector("[data-back]").onclick = () => { st.drill = null; st.dpick = null; renderFinding(f); };
  nav.querySelector("[data-state]")?.addEventListener("click", () => { st.dpick = null; renderFinding(f); });
  nav.querySelector("[data-show]").onclick = () => goPlace(drill);
  const pickD = (key) => { if (D.d[key]) { st.dpick = key; renderFinding(f); } };
  title.textContent = t;
  const value = (key) => (key && !smallDistrict(D.d[key]) ? mc.value(key) ?? null : null);
  choropleth(el, {
    features: D.geo.features, idOf: (ft) => ft.properties.key, nameOf: (ft) => unitName(ft.properties.key, ft.properties.name),
    value, fmt: mc.fmt, label: mc.label, diverging: mc.diverging, missing: mc.fmt === "rate" ? "No data, below zero, or a small district" : "No data, or fewer than 100 schools or 5,000 children",
    extraOf: (key) => (D.d[key] ? mc.extra?.(key) || "" : ""), noteOf: (ft) => ft.properties.note || "", legendEl: root.querySelector(".map-legend"),
    legendNote: mc.legendNote, aria: t, highlight: dk, clickHint: "Click to pick this district", onClick: pickD,
  });
  const ds = Object.entries(D.d).filter(([, d]) => !d.map_only);
  mapRank(rank, ds.map(([k, d]) => ({ id: k, name: d.name, value: value(k) })), mc.fmt, `Districts of ${name}`, pickD);
  const nn = ds.filter(([k]) => value(k) != null).length;
  el.insertAdjacentHTML("beforeend", `<p class="note">${nn ? `Districts with data: ${nn}.` : "No district has data for this measure."} ${sp && sp.i > lastMicro(f) ? "District maps stop at 2024-25, the last year of school-level data. " : ""}Districts are 2024-25 boundaries; districts split since 2018-19 are added together as one unit in every year, so their parts show the same value. Grey: no data, or a district with fewer than 100 schools or 5,000 children.</p>`);
}

function renderMore(f) {
  const det = document.querySelector(`#f-${f.id} details.more-in .more-body`);
  f.more(det, ctxFor(f));
}

// ------------------------------------------------------------ small helpers for finding configs
export const YEARS = () => T.meta.years;
export const pct = pctTxt;
export const pts = (v) => (v == null ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(1)} pts`);
export const row = (k, v) => `<div class="row"><span class="k">${esc(k)}</span><span class="v">${v}</span></div>`;
export const yearTable = (series, fmt = "count") => ({ head: ["", ...YEARS()], rows: series.map((s) => [s.label, ...s.values.map((v) => (v == null ? "" : fmt === "count" ? Math.round(v) : +v.toFixed(4)))]) });
export const flowShort = (f) => f.replace(/20(\d\d)-(\d\d) to 20(\d\d)-(\d\d)/, "$1-$2 to $3-$4");
// the lens that holds each children's group
export const LENS_OF = { General: "social_group", OBC: "social_group", SC: "social_group", ST: "social_group", Muslim: "minority", Christian: "minority", Sikh: "minority", Buddhist: "minority",
  Girls: "gender", Boys: "gender", CWSN: "cwsn" };
// a state's 2024-25 series for all schools or one Management, and the map menu that picks it
export const ST = (id, m, lens = "all", v = "All") => T.states[id]?.[lens]?.[v]?.[m] || null;
export const BY_MG = { label: "Schools", def: "All", options: [["All", "All schools"], ["Government", "Government"], ["Government Aided", "Government Aided"], ["Private Unaided Recognized", "Private Unaided Recognized"], ["Others", "Others"]] };
const lensOf = (b) => (!b || b === "All" ? ["all", "All"] : ["management", b]);
export const stateAt = (pl, b, m, i) => { const [l, v] = lensOf(b); return T.states[pl]?.[l]?.[v]?.[m]?.[i] ?? null; };
export const ofWhom = (bl, b) => (!b || b === "All" ? "" : `, ${bl} Schools`);
export const yr = (i) => T.meta.years[i];
export const RY = 7;   // index of 2025-26 (from the UDISE+ report) in a year series; 6 in a flow series
// the 2024-25 report's own value, to read 2025-26 report to report where the report and our microdata differ
export const rep24 = (lens, val, m, place = T.place) => r2425(T.states, place, lens, val, m);
export function series(d, lens, keys, measure, colors) {
  return keys.filter((k) => d?.[lens]?.[k]).map((k) => ({ id: k, label: k, color: colors[k], values: d[lens][k][measure] }));
}
export function chg(a, b) { return a ? b / a - 1 : null; }
export function signed(v, f = "count") {
  if (v == null) return "–";
  const s = FMT[f].full(Math.abs(v));
  return (v < 0 ? "−" : "+") + s;
}
// running-text helpers: "rose from a to b" / "fell from a to b" / "stayed at a"; "1,234 more" / "1,234 fewer";
// "a fall of 79,527 (5.1%)"; and a list joined as "a, b and c"
export function moved(a, b, fmt = (v) => v) {
  if (a == null || b == null || a === b) return a === b && a != null ? `stayed at ${fmt(a)}` : `went from ${fmt(a)} to ${fmt(b)}`;
  return `${b > a ? "rose" : "fell"} from ${fmt(a)} to ${fmt(b)}`;
}
export function moreLess(d, fmt) { return d == null ? "" : d === 0 ? "no change" : `${fmt(Math.abs(d))} ${d > 0 ? "more" : "fewer"}`; }
export function riseFall(d, p, fmt) { return d == null ? "" : d === 0 ? "no change" : `a ${d > 0 ? "rise" : "fall"} of ${fmt(Math.abs(d))}${p == null ? "" : ` (${pctTxt(Math.abs(p))})`}`; }
export function andList(a) { return a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`; }
export function pctTxt(v) { return v == null ? "–" : (v * 100).toFixed(1) + "%"; }
// [2024-25, 2025-26] for a series of this place, or null when the UDISE+ 2025-26 report has no figure for it
// (a year series: microdata 2024-25 and report 2025-26; a flow series (Progression): pass flow = true)
export function r26of(ctx, lens, val, m, flow = false) {
  const a = ctx.d?.[lens]?.[val]?.[m], i = flow ? 6 : RY;
  return a && a[i] != null ? [a[i - 1], a[i]] : null;
}
// "12,000 more than" / "12,000 fewer than" / "the same as"
export function moreFewer(a, b, fmt) {
  if (a == null) return "";
  const d = b - a;
  return d === 0 ? "the same as" : `${fmt(Math.abs(d))} ${d > 0 ? "more" : "fewer"} than`;
}

// the last year with a value in a series, as [index, value]; 2025-26 (the UDISE+ report) where it has the measure
export function latest(a) { let i = (a?.length || 0) - 1; while (i >= 0 && a[i] == null) i--; return i < 0 ? [null, null] : [i, a[i]]; }
// a year for a title: 2025-26 is marked as the report's
export const yLabel = (i) => (T.meta.years[i] || "") + (i === RY ? " (UDISE+ report)" : "");
