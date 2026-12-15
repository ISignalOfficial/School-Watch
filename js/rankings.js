// Rankings page: one measure, every state (or every district of one state) in order, with a bar for each, India as a
// line, the median, and the remembered place picked out. The measures are the 26 of the Places and Compare pages.
import { initSearch } from "./search.js";
import { load, esc, fmtCount, word, TOPICS, startPlace, setPlace, withPlace, readHash, downloadCSV, SMALL_STATES, SMALL_LABEL } from "./core.js";
import { Y, DATA, FMT, ROWS, getter } from "./measures.js";

let META, QS = {}, S = {}, NAMES = {}, HOME = "india";
const DIST = {};
const R = { m: ROWS[0].id, lv: "states", o: "desc" };            // lv: "states" or a state id (its districts)

const stateG = (id) => getter(Object.fromEntries(Object.keys(DATA).map((t) => [DATA[t], S[t]?.[id]])));

async function loadTopic(st, t) {
  DIST[st] = DIST[st] || {};
  if (!DIST[st][t]) DIST[st][t] = await load(`t/${DATA[t]}/d/${st}.json`).then((x) => x.districts).catch(() => ({}));
  return DIST[st][t];
}

async function main() {
  initSearch();
  const tops = Object.keys(DATA);
  const [meta, qs, ...st] = await Promise.all([load("meta.json"), load("questions.json").catch(() => ({})), ...tops.map((t) => load(`t/${DATA[t]}/states.json`))]);
  META = meta; QS = qs; tops.forEach((t, i) => (S[t] = st[i]));
  meta.states.forEach((s) => (NAMES[s.id] = s.name));
  HOME = startPlace((id) => id === "india" || !!NAMES[id]);
  setPlace(HOME, HOME === "india" ? "India" : NAMES[HOME]);
  const h = readHash();
  if (ROWS.some((r) => r.id === h.m)) R.m = h.m;
  if (h.lv && (h.lv === "states" || NAMES[h.lv])) R.lv = h.lv;
  if (h.o === "asc") R.o = "asc";

  const ms = document.getElementById("rmeasure");
  ms.innerHTML = TOPICS.map((tp) => `<optgroup label="${esc(tp.name)}">` + ROWS.filter((r) => r.t === tp.id)
    .map((r) => `<option value="${r.id}">${esc(r.label)}</option>`).join("") + `</optgroup>`).join("");
  const lv = document.getElementById("rlevel");
  lv.innerHTML = `<option value="states">States and union territories</option><optgroup label="Districts of">`
    + [...meta.states].sort((a, b) => a.name.localeCompare(b.name)).map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("") + `</optgroup>`;
  ms.onchange = () => { R.m = ms.value; draw(); };
  lv.onchange = () => { R.lv = lv.value; draw(); };
  document.querySelectorAll("#rorder button").forEach((b) => (b.onclick = () => { R.o = b.dataset.o; draw(); }));
  document.getElementById("rcsv").onclick = csv;
  document.getElementById("rlink").onclick = copyLink;
  await draw();
}

let LAST = null;
async function draw() {
  const r = ROWS.find((x) => x.id === R.m), F = FMT[r.fmt], tp = TOPICS.find((t) => t.id === r.t);
  document.getElementById("rmeasure").value = R.m;
  document.getElementById("rlevel").value = R.lv;
  document.querySelectorAll("#rorder button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.o === R.o)));
  history.replaceState(null, "", `#m=${R.m}&lv=${R.lv}${R.o === "asc" ? "&o=asc" : ""}${HOME !== "india" ? "&place=" + HOME : ""}`);

  const isD = R.lv !== "states";
  let items = [];
  if (!isD) items = META.states.map((s) => ({ id: s.id, name: s.name, v: r.v(stateG(s.id)(r.t)), small: SMALL_STATES.has(s.id), href: withPlace("place.html", s.id) }));
  else {
    document.getElementById("rlist").innerHTML = `<p class="cempty">Loading the districts of ${esc(NAMES[R.lv])}…</p>`;
    const [d, sch, enr] = await Promise.all([loadTopic(R.lv, r.t), loadTopic(R.lv, "schools"), loadTopic(R.lv, "enrolment")]);
    const rules = META.rules;
    items = Object.keys(sch).filter((k) => !sch[k].map_only).map((k) => {
      const b = sch[k]?.base || enr[k]?.base || {};
      const small = (b.schools?.[Y] != null && b.schools[Y] < rules.min_schools) || (b.enrolment?.[Y] != null && b.enrolment[Y] < rules.min_enrolment);
      const g = getter({ [DATA[r.t]]: d[k]?.data })(r.t);
      return { id: k, name: sch[k].name, v: r.v(g), small, href: `${withPlace("place.html", R.lv)}&d=${encodeURIComponent(k)}` };
    });
  }
  const iv = r.v(stateG("india")(r.t)), sv = isD ? r.v(stateG(R.lv)(r.t)) : null;
  const ranked = items.filter((x) => x.v != null && !x.small).sort((a, b) => (R.o === "desc" ? b.v - a.v : a.v - b.v));
  const rest = items.filter((x) => x.v == null || x.small).sort((a, b) => a.name.localeCompare(b.name));
  // ties share a rank (counted from the highest, whatever the order shown)
  ranked.forEach((x) => (x.rank = ranked.filter((y) => y.v > x.v).length + 1));
  const n = ranked.length, med = n ? d3.median(ranked, (d) => d.v) : null;
  const vals = ranked.map((d) => d.v).concat([iv, sv].filter((x) => x != null));
  const lo = Math.min(0, d3.min(vals) ?? 0), hi = Math.max(0, d3.max(vals) ?? 1);
  const x = (v) => ((v - lo) / (hi - lo || 1)) * 100, z = x(0);
  const me = isD ? null : HOME;
  const hiN = R.o === "desc" ? ranked[0] : ranked[n - 1], loN = R.o === "desc" ? ranked[n - 1] : ranked[0];
  const q = (QS[r.t] || []).find((y) => y.id === r.f);

  document.getElementById("rhead").innerHTML = `<h2>${esc(r.label)}, ${esc(r.yr)}</h2>`
    + `<p>${isD ? `The ${word(n)} districts of ${esc(NAMES[R.lv])}` : `The ${word(n)} states and union territories`} are listed ${R.o === "desc" ? "highest" : "lowest"} first. `
    + (n ? `The highest is <b>${esc(hiN.name)}</b> (${F(hiN.v)}) and the lowest <b>${esc(loN.name)}</b> (${F(loN.v)}), against a median of ${F(med)} and ${F(iv)} for India${isD ? ` and ${F(sv)} for ${esc(NAMES[R.lv])}` : ""}.` : "")
    + `</p><p class="rk-q"><a href="${withPlace(tp.href + "#f=" + r.f, isD ? R.lv : HOME)}" data-keep-place>${q ? esc(q.q) : `Explore it on the ${esc(tp.name)} page`}</a></p>`
    + (r.note ? `<p class="rk-note">${esc(r.note)}</p>` : "");

  const bar = (v) => v == null ? "" : `<span class="rk-b${v < 0 ? " neg" : ""}" style="left:${Math.min(z, x(v))}%;width:${Math.max(0.6, Math.abs(x(v) - z))}%"></span>`;
  const line = (v, c, t) => v == null ? "" : `<span class="rk-ln ${c}" style="left:${x(v)}%" title="${t}"></span>`;
  const row = (d, i) => `<li class="${d.id === me ? "me" : ""}${d.small || d.v == null ? " out" : ""}">`
    + `<span class="rk-n">${d.rank ? (i > 0 && ranked[i - 1]?.rank === d.rank ? "=" : "") + d.rank : ""}</span>`
    + `<a class="rk-name" href="${d.href}">${esc(d.name)}</a>`
    + `<span class="rk-track">${bar(d.v)}${line(iv, "in", "India")}${isD ? line(sv, "st", NAMES[R.lv]) : ""}</span>`
    + `<span class="rk-v">${d.small ? `${F(d.v)} <i>${SMALL_LABEL}</i>` : F(d.v)}</span></li>`;
  document.getElementById("rlist").innerHTML = `<ol class="rk">${ranked.map(row).join("")}</ol>`
    + (rest.length ? `<p class="rk-sub">Not ranked: fewer than ${META.rules.min_schools} schools or ${fmtCount(META.rules.min_enrolment)} children in 2024-25 (${SMALL_LABEL}), or no value</p><ol class="rk">${rest.map((d) => row(d, -1)).join("")}</ol>` : "");
  document.getElementById("rkey").innerHTML = `<span><i class="k-in"></i>India ${F(iv)}</span>${isD ? `<span><i class="k-st"></i>${esc(NAMES[R.lv])} ${F(sv)}</span>` : ""}${me && me !== "india" ? `<span><i class="k-me"></i>${esc(NAMES[me])}</span>` : ""}`;
  LAST = { r, ranked, rest, isD };
}

function csv() {
  if (!LAST) return;
  const { r, ranked, rest } = LAST;
  downloadCSV([["Rank", "Place", `${r.label}, ${r.yr}`], ...ranked.map((d) => [d.rank, d.name, d.v]), ...rest.map((d) => [d.small ? SMALL_LABEL : "", d.name, d.v])], `school-watch-ranking-${r.id}`);
}
async function copyLink(e) {
  try { await navigator.clipboard.writeText(location.href); e.target.textContent = "Link copied"; } catch { e.target.textContent = "Copy the address bar"; }
  setTimeout(() => (e.target.textContent = "Copy link"), 2000);
}

main();
