// Landing page: below the first screen (the state list and the district map, js/home-map.js), one compact card per topic:
// the topic's name, one answer sentence written from the data for the chosen place, one line chart and a link to the topic page.
// Picking a state (the menu under the opening, the state list or the map) switches every card to it.
import { initSearch } from "./search.js";
import { initHomeMap } from "./home-map.js";
import { load, COLORS, fmtCount, fmtPct, fmtRate, esc, readHash, startPlace, setPlace, MGMT } from "./core.js";
import { lineChart } from "./charts.js";

const LEVELS = ["Primary", "Upper Primary", "Secondary"];
const NET = "schools_with_internet_any_pct";

let META, LAND;
let PLACE = "india";

const SECTIONS = [
  {
    id: "schools", name: "Schools", href: "schools.html",
    chartTitle: "Number of Schools by Management",
    answer(d, place) {
      const g = d.Government?.schools || [], p = d["Private Unaided Recognized"]?.schools || [], a = d.All?.schools || [];
      const ch = (v, what) => (v[6] >= v[0] ? `${what} rose by ${fmtCount(v[6] - v[0])}` : `${what} fell by ${fmtCount(v[0] - v[6])}`);
      return `Between 2018-19 and 2024-25, ${ch(g, "Government schools")} and ${ch(p, "Private Unaided Recognized schools")}; ${stateName(place)} had ${fmtCount(a[6])} schools in 2024-25.`;
    },
    series: (d) => MGMT.filter((k) => d[k]).map((k) => ({ id: k, label: k, color: COLORS.management[k], values: d[k].schools })),
    fmt: "count",
  },
  {
    id: "enrolment", name: "Enrolment", href: "enrolment.html",
    chartTitle: "Enrolment by Management (Number of Children)",
    answer(d, place) {
      const p = d["Private Unaided Recognized"].share_of_children, i = last(p);
      if (place !== "india") return `Private Unaided Recognized schools hold ${fmtPct(p[i])} of enrolment in ${stateName(place)} (${yr(i)}).`;
      return `Private Unaided Recognized schools now hold ${fmtPct(p[i])} of enrolment (${yr(i)}), ${p[i] >= p[4] ? "up" : "down"} from ${fmtPct(p[4])} in 2022-23.`;
    },
    series: (d) => MGMT.filter((k) => d[k]).map((k) => ({ id: k, label: k, color: COLORS.management[k], values: d[k].children })),
    fmt: "count",
  },
  {
    id: "teachers", name: "Teachers", href: "teachers.html",
    chartTitle: "Teachers by Management (Number)",
    answer(d, place) {
      const t = d.All.teachers, pt = d.All.pupil_teacher_ratio, i = last(t);
      if (place !== "india") return `${stateName(place)} has ${fmtCount(t[i])} teachers (${yr(i)}), and a Pupil Teacher Ratio of ${pt[last(pt)].toFixed(1)} (${yr(last(pt))}).`;
      const pr = d["Private Unaided Recognized"].teachers, gv = d.Government.teachers;
      return `Teachers rose from ${fmtCount(t[0])} in 2018-19 to ${fmtCount(t[i])} (${yr(i)}): ${fmtCount(pr[i] - pr[0])} more in private schools and ${fmtCount(gv[i] - gv[0])} more in Government schools.`;
    },
    series: (d) => MGMT.filter((k) => d[k]).map((k) => ({ id: k, label: k, color: COLORS.management[k], values: d[k].teachers })),
    fmt: "count",
  },
  {
    id: "infrastructure", name: "Infrastructure", href: "infrastructure.html",
    chartTitle: "Schools With Internet, by Management (% of Schools)",
    answer(d, place) {
      const g = d.Government?.[NET] || [], b = g[last(g)];
      if (place !== "india") return `${fmtPct(b)} of Government schools in ${stateName(place)} have internet (${yr(last(g))}).`;
      return `Government schools with internet rose from ${fmtPct(g[0])} in 2018-19 to ${fmtPct(b)} (${yr(last(g))}).`;
    },
    series: (d) => [...MGMT.filter((k) => d[k]).map((k) => ({ id: k, label: k, color: COLORS.management[k], values: d[k][NET] })),
      { id: "All", label: "All schools", color: COLORS.ink, dash: true, values: d.All?.[NET] }],
    fmt: "pct",
  },
  {
    id: "progression", name: "Progression", href: "progression.html", flows: true,
    chartTitle: "Dropout Rate by Level (%)",
    answer(d, place) {
      const s = d.Secondary || [];
      // below −0.5% the rate cannot be measured (more children counted the next year than could have come up from the year before)
      if (place !== "india" && s[5] != null && s[5] < -0.005) return `The Secondary Dropout Rate in ${stateName(place)} cannot be measured for 2023-24 to 2024-25, as more children were counted than came up.`;
      if (place !== "india") return `The Secondary Dropout Rate in ${stateName(place)} was ${fmtRate(s[5] != null && s[5] < 0 ? 0 : s[5])} for 2023-24 to 2024-25${s[6] != null ? `, and ${fmtRate(s[6])} for 2024-25 to 2025-26 by the UDISE+ report` : ""}.`;
      return `The Secondary Dropout Rate ${s[5] <= s[4] ? "fell" : "rose"} from ${fmtRate(s[4])} (2022-23 to 2023-24) to ${fmtRate(s[5])} (2023-24 to 2024-25), and Secondary is still where most children leave school.`;
    },
    series: (d) => LEVELS.filter((k) => d[k]).map((k) => ({ id: k, label: k, color: COLORS.level[k], values: d[k] })),
    fmt: "rate",
  },
];

// the year of a point, for headline numbers: 2025-26 comes from the UDISE+ report
function yr(i) { return i >= 7 ? "2025-26 report" : ["2018-19", "2019-20", "2020-21", "2021-22", "2022-23", "2023-24", "2024-25"][i]; }
// index of the last year with a value (2025-26, from the UDISE+ report, where the report has the measure)
function last(a) { let i = (a?.length || 1) - 1; while (i > 0 && a[i] == null) i--; return i; }
function stateName(id) { return META.states.find((s) => s.id === id)?.name || "India"; }
const span = (x) => `${String(x[0]).match(/\d{4}-\d{2}/)?.[0]} to ${String(x[x.length - 1]).match(/\d{4}-\d{2}/g)?.pop()}`;

function sectionHTML(c) {
  return `
  <section class="section topic-card" id="${c.id}" aria-labelledby="${c.id}-h">
    <div class="wrap">
      <h2 id="${c.id}-h">${esc(c.name)}</h2>
      <p class="answer"><b></b></p>
      <div class="card">
        <p class="chart-title"></p>
        <div class="legend"></div>
        <div class="chart" data-view="chart"></div>
      </div>
      <a class="more" href="${c.href}" data-keep-place>See ${esc(c.name)}</a>
    </div>
  </section>`;
}

function render(c) {
  const root = document.getElementById(c.id);
  const d = LAND[PLACE][c.id];
  const x = c.flows ? META.flows : META.years;
  const series = c.series(d).filter((s) => s.values);
  root.querySelector(".answer b").textContent = c.answer(d, PLACE);
  // the years the chart reaches: 2025-26 only where the report has the measure
  const lastI = Math.max(...series.map((s) => last(s.values)));
  root.querySelector(".chart-title").textContent = `${c.chartTitle}, ${stateName(PLACE)}, ${span(x.slice(0, lastI + 1))}`;
  root.querySelector(".legend").innerHTML = series.map((s) => `<span class="key${s.dash ? " dash" : ""}"><span class="sw" style="background:${s.color}"></span>${esc(s.label)}</span>`).join("");
  const flowsShort = (f) => f.replace(/20(\d\d)-(\d\d) to 20(\d\d)-(\d\d)/, "$1-$2 to $3-$4");
  lineChart(root.querySelector('[data-view="chart"]'), {
    x, series, fmt: c.fmt,
    trimLead: !!c.flows, breakAt: c.flows ? null : 4, split: c.id === "enrolment", ghost: c.flows ? { index: 3, note: "Crosses the 2022-23 reporting change: not comparable" } : null,
    xShort: c.flows ? flowsShort : null, aria: `${c.chartTitle}, ${stateName(PLACE)}`,
  });
}

// one place for the whole site: a state picked anywhere on the page shows in all five cards, and the topic pages open on it
function goPlace(id) {
  PLACE = id;
  setPlace(id, stateName(id), () => goPlace("india"));
  pickSync(id);
  SECTIONS.forEach(render);
}

// "Pick a state" under the opening: the five cards below follow it, and the place page has all of it on one page
function pickHTML() {
  const opts = [...META.states].sort((a, b) => a.name.localeCompare(b.name)).map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
  document.getElementById("hpick").insertAdjacentHTML("beforeend", `<div class="pick">
    <label for="pick">Pick a state</label><select id="pick"><option value="india">India</option>${opts}</select>
    <a class="pick-go" href="place.html" data-keep-place></a></div>`);
  document.getElementById("pick").onchange = (e) => goPlace(e.target.value);
}
function pickSync(id) {
  const s = document.getElementById("pick"); if (s) s.value = id;
  const a = document.querySelector(".pick-go"); if (a) a.textContent = `${stateName(id)}: all five topics on one page`;
}

async function main() {
  initSearch();
  [META, LAND] = await Promise.all([load("meta.json"), load("landing.json")]);
  const h = readHash();
  PLACE = startPlace((id) => id === "india" || !!LAND[id]);
  document.getElementById("sections").innerHTML = SECTIONS.map(sectionHTML).join("");
  SECTIONS.forEach(render);
  pickHTML(); pickSync(PLACE);
  initHomeMap();
  setPlace(PLACE, stateName(PLACE), () => goPlace("india"));   // after the cards exist, so their links carry the place
  if (h.s) document.getElementById(h.s)?.scrollIntoView();
  let w = window.innerWidth;
  window.addEventListener("resize", () => { if (Math.abs(window.innerWidth - w) > 40) { w = window.innerWidth; SECTIONS.forEach(render); } });
}

main().catch((e) => {
  document.getElementById("sections").innerHTML = `<div class="wrap"><p class="note">The data could not be loaded (${esc(e.message)}).</p></div>`;
  console.error(e);
});
