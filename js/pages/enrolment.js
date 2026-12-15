// Enrolment page: six findings, then the explorer. 1 how many (Total or By class; the 2025-26 enrolment ratios in its More), 2 which Management,
// 3 which medium, 4 which children are where, 5 CWSN, 6 early years (pre-primary in schools, and Class 1 children's pre-school).
// Rural and urban by Management, and over-age, are in the explorer.
import { COLORS, fmtCount, fmtPct, esc, load, word, KID_GROUPS, MGMT, MEDIUM } from "../core.js";
import { lineChart, barChart, dumbbell, changeBars } from "../charts.js";
import { initTopic, switchFinding, asMore, T, chg, signed, r26of, moreFewer, moved, andList, latest, yLabel, YEARS, pct, row, yearTable, ST, BY_MG, stateAt, ofWhom } from "../topic.js";
import { ONLY_NOTE } from "../core.js";

const LEVELS = [["children_pre_primary", "Pre-Primary", "#8a8a8a"], ["children_primary", "Primary", "#b07d00"], ["children_upper_primary", "Upper Primary", "#1f5fbf"],
  ["children_secondary", "Secondary", "#c62f25"], ["children_higher_secondary", "Higher Secondary", "#7a1f18"]];
const GROUPS = KID_GROUPS;   // the site's one list of children's groups
const who = (g) => (g === "Girls" ? "girls" : g === "Boys" ? "boys" : `${g} children`);
const SECTIONS = [["", KID_GROUPS]];
const n = (v) => fmtCount(v);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const S = (ctx, lens, v, m = "children") => ctx.d?.[lens]?.[v]?.[m] || null;
const keyHTML = (items) => `<div class="legend">${items.map(([l, c, d]) => `<span class="key${d ? " dash" : ""}"><span class="sw" style="background:${c}"></span>${esc(l)}</span>`).join("")}</div>`;
const CLASSES = ["Pre-Primary", ...Array.from({ length: 12 }, (_, k) => `Class ${k + 1}`)];

// India's medium shares leave out West Bengal in every year (it reported almost no medium in 2024-25), so that the years compare
function mediumShares(ctx) {
  if (ctx.place !== "india") return Object.fromEntries(MEDIUM.map((v) => [v, S(ctx, "medium", v, "share_of_children") || []]));
  const M = (id, v) => T.states[id]?.medium?.[v]?.children || [];
  const ex = Object.fromEntries(MEDIUM.map((v) => [v, M("india", v).map((x, i) => x - (M("west-bengal", v)[i] || 0))]));
  return Object.fromEntries(MEDIUM.map((v) => [v, ex[v].map((x, i) => x / sum(MEDIUM.map((k) => ex[k][i])))]));
}
// all children's share in Government / English-medium schools: the line each group is compared with
const allShare = (id, kind, i = 6) => (kind === "gov" ? T.states[id]?.management?.Government?.share_of_children?.[i]
  : id === "india" ? T.extra.english.first[i] : T.states[id]?.medium?.English?.share_of_children?.[i]) ?? null;

// ---- map options: the Show menu, a Schools menu (all schools or one Management) and a Year menu (topic.js mapf)
// report-only measures (2025-26): Gross Enrolment Ratio, Net Enrolment Rate, Class 1 pre-school experience
const GWHO = { All: "All children", Girls: "Girls", Boys: "Boys", SC: "SC children", ST: "ST children" };
const GLV = [["p", "Primary"], ["up", "Upper Primary"], ["el", "Elementary"], ["s", "Secondary"], ["hs", "Higher Secondary"]];
const ger = (O, w, lv) => (["SC", "ST"].includes(w) ? O?.[`ger_${w.toLowerCase()}_${lv}`]?.All : O?.[`ger_${lv}`]?.[w]) ?? null;
const ner = (O, w, lv) => (["SC", "ST"].includes(w) ? null : O?.[`ner_${lv}`]?.[w] ?? null);
const r0 = (v) => (v == null ? "–" : String(Math.round(v * 100)));
const C1P = [["any", "Any pre-school"], ["same", "Pre-primary in the same school"], ["anganwadi", "Anganwadi or ECCE centre"], ["other", "Pre-primary in another school"]];
// finding 1's two views, and its More (the 2025-26 report's enrolment ratios)
const GER_INTRO = (ctx) => `${ctx.O.aadhaar_pct != null || ctx.O.block_level_enrolment ? `<p>From the UDISE+ 2025-26 report.${ctx.O.aadhaar_pct != null ? ` It has an Aadhaar number for ${pct(ctx.O.aadhaar_pct)} of the children enrolled in ${esc(ctx.name)}.` : ""}${ctx.O.block_level_enrolment ? ` A further ${n(ctx.O.block_level_enrolment)} children were reported at block level, in private pre-primary schools, unrecognised schools and skill centres.` : ""}</p>` : ""}`;
const GER = {
  id: "ger", q: "What share of children of school age are enrolled?", defaults: { who: "All", lv: "hs" },
  title: (ctx) => `Gross Enrolment Ratio and Net Enrolment Rate by Level (%), ${GWHO[ctx.st.who]}, ${ctx.name}, 2025-26`,
  controls: (st) => [{ key: "who", label: "Children", options: Object.entries(GWHO) },
    ...(st.tab === "map" ? [{ key: "lv", label: "Level", options: GLV.filter(([k]) => k !== "el") }] : [])],
  text(ctx) {
    const O = ctx.O, w = ctx.st.who;
    const hs = ger(O, w, "hs"), nhs = ner(O, w, "hs"), p = ger(O, w, "p"), s = ger(O, w, "s");
    if (hs == null) return `<p>No data for ${esc(ctx.name)}.</p>`;
    const who = { All: "young people", Girls: "girls", Boys: "boys", SC: "SC young people", ST: "ST young people" }[w];
    let t = `<p>In ${esc(ctx.name)}, for every 100 ${who} of the age for Classes 11 and 12 (16 and 17 years), <b>${r0(hs)}</b> are enrolled in those classes (the Gross Enrolment Ratio for 2025-26), against <b>${r0(s)}</b> for Classes 9 and 10 and ${r0(p)} for Classes 1 to 5.`;
    if (nhs != null) t += ` Counting only those of the right age, the Net Enrolment Rate for Higher Secondary is <b>${pct(nhs)}</b>, because the rest of the Higher Secondary enrolment is older or younger than 16-17.`;
    if (w === "All" && O.ger_hs) {
      // the report has no SC (or ST) figure for a state with no SC (or ST) list, or too few to count
      const grp = [["SC", O.ger_sc_hs?.All], ["ST", O.ger_st_hs?.All]].filter(([, v]) => v != null && v <= 2).map(([g, v]) => `${r0(v)} for ${g} young people`);
      t += ` In Higher Secondary, the ratio is ${r0(O.ger_hs.Girls)} per 100 for girls and ${r0(O.ger_hs.Boys)} for boys${grp.length ? `, and ${andList(grp)}` : ""}.`;
    }
    return t + `</p>`;
  },
  legend: (ctx) => [{ label: "Gross Enrolment Ratio", color: "#1f5fbf" }, ...(["SC", "ST"].includes(ctx.st.who) ? [] : [{ label: "Net Enrolment Rate", color: "#9db1e3" }])],
  chart(el, ctx) {
    const w = ctx.st.who;
    changeBars(el, { fmt: "pct", keys: [{ label: "Gross Enrolment Ratio", color: "#1f5fbf" }, { label: "Net Enrolment Rate", color: "#9db1e3" }], aria: "Gross Enrolment Ratio and Net Enrolment Rate by level, 2025-26",
      rows: GLV.map(([k, l]) => ({ label: l, values: [ger(ctx.O, w, k), ner(ctx.O, w, k)] })) });
  },
  map: (ctx) => { const w = ctx.st.who, lv = ctx.st.lv, L = Object.fromEntries(GLV)[lv];
    return { title: `Gross Enrolment Ratio, ${L} (%), ${GWHO[w]}, 2025-26 (UDISE+ report), by State`, label: `GER, ${L} (%)`, fmt: "pct",
      // a ratio above 200 comes from a very small population base (SC children in Ladakh, Meghalaya, Mizoram): grey, not shaded
      value: (id) => { const v = ger(T.only?.[id], w, lv); return v != null && v > 2 ? null : v; }, missing: "No figure, or above 200 (a very small population base)",
      extra: (id) => { const v = ner(T.only?.[id], w, lv); return v == null ? "" : `<div class="row"><span class="k">Net Enrolment Rate</span><span class="v">${pct(v)}</span></div>`; } }; },
  table: (ctx) => ({ head: ["Level", "Gross Enrolment Ratio", "Net Enrolment Rate", "Adjusted Net Enrolment Rate"],
    rows: GLV.map(([k, l]) => [l, ger(ctx.O, ctx.st.who, k) ?? "", ner(ctx.O, ctx.st.who, k) ?? "", ["SC", "ST"].includes(ctx.st.who) ? "" : ctx.O[`aner_${k}`]?.[ctx.st.who] ?? ""]) }),
  note: () => `${ONLY_NOTE} Gross Enrolment Ratio: enrolment in a level, of any age, per 100 of the population of the official age for that level (from population projections), so it can pass 100%. Net Enrolment Rate: only children of the official age. Net rates for SC and ST children are not in the report.`,
};
const TOTAL = {
  id: "total", q: "How many children are enrolled, and is enrolment falling?",
  r26: (ctx) => { const r = r26of(ctx, "all", "All", "children"); return r ? `The UDISE+ 2025-26 report counts <b>${n(r[1])}</b> children enrolled in ${esc(ctx.name)}, ${moreFewer(r[0], r[1], n)} in 2024-25.${ger(ctx.O, "All", "hs") != null ? ` For every 100 young people of the age for Classes 11 and 12, ${r0(ger(ctx.O, "All", "hs"))} are enrolled in those classes (Gross Enrolment Ratio).` : ""}` : ""; }, title: (ctx) => `Number of Children Enrolled, ${ctx.name}, 2018-19 to 2024-25`,
  text(ctx) {
    const s = S(ctx, "all", "All");
    if (!s) return `<p>No data for ${esc(ctx.name)}.</p>`;
    const c = chg(s[4], s[6]);
    return `<p>From 2022-23, when UDISE+ began counting children one by one, enrolment in ${esc(ctx.name)} ${moved(s[4], s[6], (v) => `<b>${n(v)}</b>`)} by 2024-25${c ? `, a ${c < 0 ? "fall" : "rise"} of ${pct(Math.abs(c))}` : ""}. Under the earlier count it ${moved(s[0], s[3], n)} between 2018-19 and 2021-22. The two periods are counted differently, so they are not compared with each other.</p>`;
  },
  chart(el, ctx) { barChart(el, { x: YEARS(), series: [{ id: "a", label: "Enrolment", color: COLORS.management.Government, values: S(ctx, "all", "All") || [] }], fmt: "count", breakAt: 4, aria: "Enrolment by year" }); },
  mapf: { by: BY_MG, show: [{ id: "chg", label: "Change in enrolment since 2022-23", fmt: "pct", diverging: "neutral", from: 5, legend: "Change since 2022-23 (%)",
    title: (y, bl, b) => `Change in Enrolment${ofWhom(bl, b)} (%), 2022-23 to ${y}, by State`,
    value: (pl, i, b) => { const a = stateAt(pl, b, "children", 4), c = stateAt(pl, b, "children", i); return a != null && a >= 5000 && c != null ? chg(a, c) : null; },
    extra: (pl, i, b) => { const a = stateAt(pl, b, "children", 4), c = stateAt(pl, b, "children", i); return a == null ? "" : row("Enrolment", `${n(a)} to ${n(c)}`); } }] },
  table: (ctx) => yearTable([{ label: "Enrolment", values: S(ctx, "all", "All") || [] }]),
  moreTitle: "what share of school-age children are enrolled", more: asMore(GER, GER_INTRO),
  note: () => "The map uses 2022-23 to 2024-25: a change across the 2022-23 reporting change would mix in the change of method.",
};
const LEVELS_F = {
  id: "levels", q: "Which classes is the fall coming from?",
  r26: (ctx) => { const L = [["children_primary", "Primary"], ["children_upper_primary", "Upper Primary"], ["children_secondary", "Secondary"], ["children_higher_secondary", "Higher Secondary"]]
      .map(([m, l]) => [l, r26of(ctx, "all", "All", m)]).filter(([, r]) => r);
    return L.length ? `The UDISE+ 2025-26 report shows these changes in enrolment in ${esc(ctx.name)} between 2024-25 and 2025-26: ${L.map(([l, r]) => `${l} ${signed(r[1] - r[0])}`).join(", ")}.` : ""; }, title: (ctx) => `Change in Enrolment by Level (Number of Children), ${ctx.name}, 2022-23 to 2024-25`,
  text(ctx) {
    const a = ctx.d?.all?.All;
    if (!a) return `<p>No data for ${esc(ctx.name)}.</p>`;
    const tot = a.children[6] - a.children[4];
    const d = LEVELS.map(([k, l]) => ({ l, v: a[k][6] - a[k][4], c: chg(a[k][4], a[k][6]) }));
    const down = d.filter((x) => x.v < 0).sort((x, y) => x.v - y.v), up = d.filter((x) => x.v > 0).sort((x, y) => y.v - x.v);
    const lost = -sum(down.map((x) => x.v));
    return `<p>From 2022-23 to 2024-25, enrolment in ${esc(ctx.name)} ${tot < 0 ? "fell" : "rose"} by <b>${n(Math.abs(tot))}</b>.`
      + (down.length ? ` ${down[0].l} classes lost the most, <b>${n(-down[0].v)}</b> children or ${pct(Math.abs(down[0].c))} of their enrolment, which is ${pct(-down[0].v / lost)} of all the losses.` : "")
      + (up.length ? ` Enrolment grew in ${andList(up.map((x) => `${x.l} (${n(x.v)} more)`))}.` : "")
      + ` Part of any fall in Class 1 reflects fewer births and states moving the Class 1 entry age to six.</p>`;
  },
  chart(el, ctx) {
    const a = ctx.d?.all?.All;
    if (!a) return;
    changeBars(el, { fmt: "count", signed: true, keys: [{ label: "Change, 2022-23 to 2024-25", color: "#1f5fbf" }], aria: "Change in enrolment by level, 2022-23 to 2024-25",
      rows: LEVELS.map(([k, l]) => ({ label: l, values: [a[k][6] - a[k][4]], notes: [`${n(a[k][4])} to ${n(a[k][6])} (${signed(chg(a[k][4], a[k][6]), "pct")})`] })) });
  },
  table: (ctx) => yearTable([...LEVELS.map(([k, l]) => ({ label: l, values: ctx.d?.all?.All?.[k] || [] })), { label: "All levels", values: S(ctx, "all", "All") || [] }]),
  moreTitle: "what share of school-age children are enrolled", more: asMore(GER, GER_INTRO),
  note: () => "Change in the number of children enrolled at each level, 2022-23 to 2024-25 (comparable years). The table has every year. The states' change is on the map of the Total view.",
};

// finding 6: pre-primary in schools (Schools data, loaded when first shown) and Class 1 children's pre-school (2025-26 report)
let SCH = null;
const schoolsReady = () => (SCH ? null : load("t/schools/states.json").then((x) => (SCH = x)));
const SL = (ctx, m) => (ctx.st.mg === "All" ? SCH?.[ctx.place]?.all?.All : SCH?.[ctx.place]?.management?.[ctx.st.mg])?.[m] || null;
const MG_SCH = { Government: "Government Schools", "Private Unaided Recognized": "Private Unaided Recognized Schools" };
const PRESCHOOL = {
  id: "preschool", q: "How many primary schools have pre-primary classes or an Anganwadi?", defaults: { mg: "All" }, prepare: () => schoolsReady(),
  title: (ctx) => `Schools With a Primary Section That Have Pre-Primary Classes or an Anganwadi (% of Schools)${ctx.st.mg === "All" ? "" : `, ${ctx.st.mg}`}, ${ctx.name}, 2018-19 to 2024-25`,
  controls: [{ key: "mg", label: "Management", map: "more", options: [["All", "All schools"], ["Government", "Government"], ["Private Unaided Recognized", "Private Unaided Recognized"]] }],
  text(ctx) {
    const pp = SL(ctx, "primary_with_pre_primary_pct"), aw = SL(ctx, "primary_with_anganwadi_pct"), nn = SL(ctx, "primary_schools");
    if (!pp) return `<p>No data for ${esc(ctx.name)}.</p>`;
    const [i, v] = latest(pp), w = aw?.[i], k = nn?.[i];
    const M = (m) => SCH?.[ctx.place]?.management?.[m]?.primary_with_pre_primary_pct, g = M("Government"), p = M("Private Unaided Recognized");
    const kind = ctx.st.mg === "All" ? "schools" : `${ctx.st.mg} schools`;
    return `<p>Of the ${n(k)} ${kind} with a primary section in ${esc(ctx.name)}, <b>${pct(v)}</b> have pre-primary classes in ${yLabel(i)}, against ${pct(pp[0])} in 2018-19, and <b>${pct(w)}</b> have an Anganwadi in the campus, against ${pct(aw[0])}.`
      + (ctx.st.mg === "All" && g && p ? ` Among schools with a primary section, ${pct(latest(p)[1])} of Private Unaided Recognized schools have pre-primary classes, against ${pct(latest(g)[1])} of Government schools.` : "") + `</p>`;
  },
  legend: () => [{ label: "Pre-primary classes", color: "#1f5fbf" }, { label: "Anganwadi in the campus", color: "#c62f25" }, { label: "Both", color: "#8a8a8a" }],
  chart(el, ctx) {
    const L = (m) => SL(ctx, m) || [];
    lineChart(el, { x: YEARS(), fmt: "pct", breakAt: 4, aria: "Primary schools with pre-primary classes or an Anganwadi",
      series: [{ id: "pp", label: "Pre-primary classes", color: "#1f5fbf", values: L("primary_with_pre_primary_pct") },
        { id: "awc", label: "Anganwadi in the campus", color: "#c62f25", values: L("primary_with_anganwadi_pct") },
        { id: "both", label: "Both", color: "#8a8a8a", values: L("primary_with_both_pct") }] });
  },
  mapf: { show: (ctx) => { const L = (pl, m, i) => (ctx.st.mg === "All" ? SCH?.[pl]?.all?.All : SCH?.[pl]?.management?.[ctx.st.mg])?.[m]?.[i] ?? null;
    const who = ctx.st.mg === "All" ? "Schools" : MG_SCH[ctx.st.mg];
    return [["primary_with_pre_primary_pct", "Pre-primary classes"], ["primary_with_anganwadi_pct", "Anganwadi in the campus"], ["primary_with_both_pct", "Both"]].map(([m, l]) => ({
      id: m, label: l, fmt: "pct", legend: `${l} (%)`, stateOnly: true,
      title: (y) => `${who} With a Primary Section: ${l} (%), ${y}, by State`, value: (pl, i) => L(pl, m, i) })); } },
  table: (ctx) => { const L = (m) => SL(ctx, m) || [];
    return yearTable([{ label: "Pre-primary classes", values: L("primary_with_pre_primary_pct") }, { label: "Anganwadi in the campus", values: L("primary_with_anganwadi_pct") }, { label: "Both", values: L("primary_with_both_pct") }], "pct"); },
  note: () => "Share of schools with a primary section (Classes 1-5, 1-8, 1-10 or 1-12, and Pre-Primary only schools, as in the UDISE+ report) that have pre-primary classes, an Anganwadi in the school campus, or both. The 2024-25 figures match the UDISE+ 2024-25 report exactly. The same measures are in the explorer of the <a href=\"schools.html#explore\">Schools</a> page.",
};
const C1PRE = {
  id: "c1pre", q: "How many children enter Class 1 after pre-school?",
  title: (ctx) => `New Admissions in Class 1 With Pre-School Experience, by Where (% of New Admissions), ${ctx.name}, 2025-26`,
  text(ctx) {
    const c = ctx.O.class1_preschool, k = ctx.O.class1_new;
    if (!c) return `<p>No data for ${esc(ctx.name)}.</p>`;
    return `<p>Of the ${n(k)} children newly admitted to Class 1 in ${esc(ctx.name)} in 2025-26, <b>${pct(c.any)}</b> had been to pre-school: ${pct(c.same)} in pre-primary classes of the same school, ${pct(c.anganwadi)} in an Anganwadi or early childhood centre and ${pct(c.other)} in another school.`
      + (() => { const g = ctx.O.class1_preschool_girls, b = ctx.O.class1_preschool_boys; if (g == null || b == null) return "";
        return Math.abs(g - b) < 0.01 ? ` The share is about the same for girls (${pct(g)}) and boys (${pct(b)}).` : ` The share is ${pct(g)} for girls and ${pct(b)} for boys.`; })() + `</p>`;
  },
  chart(el, ctx) {
    const c = ctx.O.class1_preschool || {};
    changeBars(el, { fmt: "pct", keys: [{ label: "% of new admissions in Class 1", color: "#1f5fbf" }], aria: "New admissions in Class 1 with pre-school experience, 2025-26",
      rows: C1P.map(([k, l]) => ({ label: l, values: [c[k] ?? null] })) });
  },
  map: () => ({ title: "New Admissions in Class 1 With Any Pre-School Experience (%), 2025-26 (UDISE+ report), by State", label: "Any pre-school (%)", fmt: "pct",
    value: (id) => T.only?.[id]?.class1_preschool?.any ?? null,
    extra: (id) => { const c = T.only?.[id]?.class1_preschool; return c ? `<div class="row"><span class="k">Anganwadi or ECCE centre</span><span class="v">${pct(c.anganwadi)}</span></div>` : ""; } }),
  table: (ctx) => ({ head: ["Pre-school experience", "% of new admissions in Class 1, 2025-26"], rows: C1P.map(([k, l]) => [l, ctx.O.class1_preschool?.[k] ?? ""]) }),
  note: () => `${ONLY_NOTE} New admissions in Class 1 (children joining Class 1, not repeaters). ECCE: early childhood care and education.`,
};

const findings = [
  // 1 ------------------------------------------------------------------------------------------
  switchFinding({
    id: "total", q: "How many children are enrolled, and is enrolment falling?",
    key: "view", label: "View", options: [["total", "Total", TOTAL], ["class", "By class", LEVELS_F]],
  }),
  // 2 ------------------------------------------------------------------------------------------
  {
    id: "management", q: "Which Management do children study in?",
    r26: (ctx) => { const p = r26of(ctx, "management", "Private Unaided Recognized", "children"), a = r26of(ctx, "all", "All", "children");
      return p && a ? `By the UDISE+ 2025-26 report, Private Unaided Recognized schools have <b>${pct(p[1] / a[1])}</b> of enrolment in ${esc(ctx.name)}, against ${pct(p[0] / a[0])} in 2024-25.` : ""; }, title: (ctx) => (ctx.st.cls === "c1" ? "Private Unaided Recognized Schools' Share of Class 1 and Pre-Primary Enrolment (%), India, 2018-19 to 2024-25" : `Share of Enrolment by Management (%), ${ctx.name}, 2018-19 to 2024-25`), defaults: { cls: "all" },
    controls: [{ key: "cls", label: "Classes", options: [["all", "All classes"], ["c1", "Class 1 (India)"]] }], indiaView: (st) => st.cls === "c1",
    text(ctx) {
      const p = S(ctx, "management", "Private Unaided Recognized", "share_of_children"), g = S(ctx, "management", "Government", "share_of_children");
      if (!p && g?.[6] != null) return `<p>${esc(ctx.name)} has no Private Unaided Recognized schools: <b>${pct(g[6])}</b> of its enrolment is in Government schools (2024-25).</p>`;
      if (!p) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const c1 = T.extra.class1_private;
      return `<p>From 2022-23 to 2024-25, the share of ${esc(ctx.name)}'s enrolment in Private Unaided Recognized schools ${moved(p[4], p[6], (v) => `<b>${pct(v)}</b>`)}, while the Government share ${moved(g[4], g[6], pct)}. In the COVID years, under the earlier count, the private share ${moved(p[0], p[3], pct)} between 2018-19 and 2021-22.`
        + (ctx.place === "india" ? ` The private share is moving fastest at entry: of Class 1 enrolment it ${moved(c1[4], c1[6], (v) => `<b>${pct(v)}</b>`)} between 2022-23 and 2024-25, after it ${moved(c1[0], c1[3], pct)} between 2018-19 and 2021-22.` : "") + ` The two periods are counted differently, so they are not compared with each other.</p>`;
    },
    legend: (ctx) => (ctx.st.cls === "c1" ? [{ label: "Private Unaided Recognized, Class 1", color: COLORS.management["Private Unaided Recognized"] }, { label: "Pre-Primary", color: COLORS.management["Private Unaided Recognized"], dash: true }]
      : MGMT.map((k) => ({ label: k, color: COLORS.management[k] }))),
    chart(el, ctx) {
      if (ctx.st.cls === "c1") {
        lineChart(el, { x: YEARS(), fmt: "pct", breakAt: 4, split: true, aria: "Private share of Class 1, India",
          series: [{ id: "c1", label: "Class 1", color: COLORS.management["Private Unaided Recognized"], values: T.extra.class1_private },
                   { id: "pp", label: "Pre-Primary", color: COLORS.management["Private Unaided Recognized"], dash: true, values: T.extra.pre_private }] });
        return;
      }
      lineChart(el, { x: YEARS(), fmt: "pct", breakAt: 4, split: true, aria: "Share of enrolment by Management",
        series: MGMT.map((k) => ({ id: k, label: k, color: COLORS.management[k], values: S(ctx, "management", k, "share_of_children") || [] })) });
    },
    mapf: { def: "Private Unaided Recognized", show: MGMT.map((m) => ({ id: m, enrol: true, label: `${m} schools`, fmt: "pct", legend: `${m} (%)`,
      title: (y) => `Enrolment in ${m} Schools (% of Enrolment), ${y}, by State`,
      value: (pl, i) => stateAt(pl, m, "share_of_children", i), extra: (pl, i) => { const x = stateAt(pl, m, "children", i); return x == null ? "" : row("Enrolment", n(x)); } })) },
    table: (ctx) => (ctx.st.cls === "c1" ? yearTable([{ label: "Private share, Class 1 (India)", values: T.extra.class1_private }, { label: "Private share, Pre-Primary (India)", values: T.extra.pre_private }], "pct")
      : yearTable(MGMT.map((k) => ({ label: k, values: S(ctx, "management", k, "share_of_children") || [] })), "pct")),
    note: (ctx) => (ctx.st.cls === "c1" ? "Class 1 and Pre-Primary are shown for India only." : "Share of enrolment. Shares are compared only within 2018-19 to 2021-22 or within 2022-23 to 2024-25, because UDISE+ began counting children one by one in 2022-23; the line stops at 2021-22 and starts again at 2022-23."),
    moreTitle: "the COVID years, class by class",
    more(el) {
      const X = T.extra.private_by_class, a = X["2018-19"], b = X["2021-22"];
      const d = CLASSES.slice(1).map((c, i) => ({ c, v: b[i] - a[i] })).filter((r) => r.v != null);
      const down = d.filter((r) => r.v < 0).length, big = d.reduce((m, r) => (r.v < m.v ? r : m), d[0]);
      el.innerHTML = `<h3>The COVID years: private share of each class, 2018-19 and 2021-22</h3>
        <p>The chart shows, for India, the share of each class's enrolment that is in Private Unaided Recognized schools in 2018-19 and in 2021-22, the last year before UDISE+ began counting children one by one. The private share fell in ${down} of the 12 classes over these three years, most in ${esc(big.c)}, ${moved(a[CLASSES.slice(1).indexOf(big.c)], b[CLASSES.slice(1).indexOf(big.c)], pct)}.</p>
        ${keyHTML([["2018-19", "#8a8a8a"], ["2021-22", COLORS.management["Private Unaided Recognized"]]])}
        <div class="chart" data-c="cls"></div>
        <p class="note">Both years are from before the 2022-23 reporting change, so they are counted the same way. Years after the change are not set against these.</p>`;
      dumbbell(el.querySelector('[data-c="cls"]'), { fmt: "pct", aLabel: "2018-19", bLabel: "2021-22", labelW: 70, colorB: COLORS.management["Private Unaided Recognized"], aria: "Private share of each class, 2018-19 and 2021-22",
        rows: CLASSES.slice(1).map((c, i) => ({ label: c, a: a[i], b: b[i] })) });
    },
  },
  // 3 ------------------------------------------------------------------------------------------
  {
    id: "medium", q: "In which Medium of Instruction are children taught?", title: (ctx) => (ctx.st.mm === "any" ? "Enrolment in Schools With English as First or Any Medium (%), India, 2018-19 to 2024-25" : `Share of Enrolment by Medium of Instruction (%), ${ctx.name}, 2018-19 to 2024-25`), defaults: { mm: "first" },
    controls: [{ key: "mm", label: "English as", options: [["first", "First medium"], ["any", "Any medium (India)"]] }], indiaView: (st) => st.mm === "any",
    text(ctx) {
      const e = mediumShares(ctx).English;
      if (!e.length) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const last = e[6] != null ? 6 : 5;
      const E = T.extra.english;
      return `<p>The share of ${esc(ctx.name)}'s enrolment in schools with English as the first medium ${moved(e[4], e[last], (v) => `<b>${pct(v)}</b>`)} between 2022-23 and ${YEARS()[last]}, and ${moved(e[0], e[3], pct)} between 2018-19 and 2021-22${ctx.place === "india" ? ", leaving out West Bengal in every year" : ""}. The two periods are counted differently, so they are not compared with each other.`
        + (ctx.place === "india" ? ` Many schools teach in two mediums, and counting English as <b>any</b> of a school's mediums, the share ${moved(E.any[4], E.any[6], pct)} between 2022-23 and 2024-25.` : "") + `</p>`;
    },
    legend: (ctx) => (ctx.st.mm === "any" ? [{ label: "Any medium", color: COLORS.medium.English }, { label: "First medium", color: COLORS.medium.English, dash: true }] : MEDIUM.map((k) => ({ label: k, color: COLORS.medium[k] }))),
    chart(el, ctx) {
      if (ctx.st.mm === "any") {
        const E = T.extra.english;
        lineChart(el, { x: YEARS(), fmt: "pct", breakAt: 4, split: true, aria: "English as first or any medium, India",
          series: [{ id: "a", label: "Any medium", color: COLORS.medium.English, values: E.any }, { id: "f", label: "First medium", color: COLORS.medium.English, dash: true, values: E.first }] });
        return;
      }
      const M = mediumShares(ctx);
      lineChart(el, { x: YEARS(), fmt: "pct", breakAt: 4, split: true, aria: "Share of enrolment by Medium of Instruction",
        series: MEDIUM.map((k) => ({ id: k, label: k, color: COLORS.medium[k], values: M[k] })) });
    },
    mapf: { def: "English", show: MEDIUM.map((m) => ({ id: m, enrol: true, label: `${m} as first medium`, fmt: "pct", legend: `${m} medium (%)`, missing: "Not reported",
      title: (y) => `Enrolment in Schools With ${m} as First Medium (%), ${y}, by State`,
      value: (pl, i) => T.states[pl]?.medium?.[m]?.share_of_children?.[i] ?? null,
      extra: (pl, i) => { const x = T.states[pl]?.medium?.[m]?.children?.[i]; return x == null ? "" : row("Enrolment", n(x)); },
      note: (pl, i) => (pl === "west-bengal" && i === 6 ? "Most West Bengal schools reported no medium in 2024-25." : "") })) },
    table: (ctx) => (ctx.st.mm === "any" ? yearTable([{ label: "Any medium", values: T.extra.english.any }, { label: "First medium", values: T.extra.english.first }], "pct")
      : yearTable(MEDIUM.map((k) => ({ label: k, values: mediumShares(ctx)[k] })), "pct")),
    note: (ctx) => (ctx.st.mm === "any" ? "India, leaving out West Bengal in every year. “Any medium”: English is one of the school's mediums."
      : `Shares leave out children whose school reported no medium.${ctx.place === "india" ? " India leaves out West Bengal in every year: with it, India's 2024-25 English share would jump only because West Bengal's mostly Bengali-medium children dropped out of the count." : ""}`),
    moreTitle: "the language shift: who moves, and how much is real",
    more(el) {
      const X = T.extra, G = X.english_groups;
      const cols = { General: "#1f5fbf", OBC: "#b07d00", SC: "#c62f25", ST: "#7a1f18", Muslim: "#8a8a8a", Sikh: "#141414" };
      const sw = X.switches;
      el.innerHTML = `<p>The chart shows, for India, the share of each group's enrolment that is in schools with English as the first medium, in 2022-23 and 2024-25; groups of children can be compared only from 2022-23, when UDISE+ began recording each child.</p>
        <div class="chart" data-c="g"></div>
        <h3>How many schools really switched to English?</h3>
        <p>Between 2018-19 and 2024-25, ${n(sw["new English medium"] + sw["order swap"])} schools changed their first medium to English. In ${n(sw["order swap"])} of them English was already a second medium and only the order of the two changed; in Tamil Nadu, for example, half of about 9,500 bilingual State Government schools began listing English first in 2020-21. In the other <b>${n(sw["new English medium"])}</b> schools English is new, led by State Government schools in Andhra Pradesh, Uttar Pradesh, Telangana and Rajasthan. Between 2018-19 and 2024-25, the English share of enrolment rose from 3.8% to 31.9% in Punjab, 46% to 61% in Andhra Pradesh, 50% to 64% in Tamil Nadu, 7% to 18% in Uttar Pradesh and 15% to 26% in Madhya Pradesh.</p>`;
      dumbbell(el.querySelector('[data-c="g"]'), { fmt: "pct", aLabel: "2022-23", bLabel: "2024-25", labelW: 70, colorB: COLORS.medium.English, aria: "English medium share by group",
        ref: { value: X.english.first[6], label: "All children" }, rows: Object.keys(cols).map((g) => ({ label: g, a: G[g][4], b: G[g][6] })) });
    },
  },
  // 4 ------------------------------------------------------------------------------------------
  {
    id: "groups", q: "Which children are in which schools?", title: (ctx) => `Share of Each Group's Children ${ctx.st.kind === "gov" ? "in Government Schools" : "in English-Medium Schools"} (%), ${ctx.name}, 2022-23 and 2024-25`, defaults: { kind: "gov", grp: "SC" },
    controls: (st) => [{ key: "kind", label: "Measure", map: true, options: [["gov", "Government schools"], ["eng", "English medium"]] },
      ...(st.tab === "map" ? [{ key: "grp", label: "Group on the map", map: true, options: KID_GROUPS.map((g) => [g, g]) }] : [])],
    text(ctx) {
      const G = T.extra.groups[ctx.place];
      if (!G) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const k = ctx.st.kind, w = k === "gov" ? "in Government schools" : "in English-medium schools", all = allShare(ctx.place, k);
      const order = GROUPS.filter((g) => G[g]?.[k]?.[2] != null && G[g].n[2] >= 1000).sort((a, b) => G[b][k][2] - G[a][k][2]);
      if (!order.length || all == null) return `<p>Too few children in each group, or no data, for ${esc(ctx.name)}.</p>`;
      const above = order.filter((g) => G[g][k][2] > all + 0.02), below = order.filter((g) => G[g][k][2] < all - 0.02);
      const lst = (gs) => andList(gs.map((g) => `${who(g)} (${pct(G[g][k][2])})`));
      let t = `<p>In 2024-25, <b>${pct(all)}</b> of all children in ${esc(ctx.name)} were ${w}.`
        + (above.length ? ` The share is higher for ${lst(above)}` : "")
        + (below.length ? `${above.length ? ", and" : " The share is"} lower for ${lst(below)}` : "") + (above.length || below.length ? "." : "");
      const mv = order.filter((g) => G[g][k][0] != null);
      const down = mv.filter((g) => G[g][k][2] < G[g][k][0]).length;
      t += ` Between 2022-23 (the hollow dot) and 2024-25, the share ${k === "gov" ? "in Government schools" : "in English medium"} ${down === mv.length ? "fell for every group" : down === 0 ? "rose for every group" : `fell for ${word(down)} of ${word(mv.length)} groups`}.</p>`;
      return t;
    },
    legend: (ctx) => [{ label: "2022-23", color: "#fff", hollow: true }, { label: "2024-25", color: ctx.st.kind === "gov" ? COLORS.management.Government : COLORS.medium.English }, { label: "All children, 2024-25", color: "#14161c", dash: true }],
    chart(el, ctx) {
      const G = T.extra.groups[ctx.place] || {}, k = ctx.st.kind;
      const rows = SECTIONS.flatMap(([sec, gs]) => [...(sec ? [{ section: sec }] : []), ...gs.map((g) => {
        const ok = G[g] && G[g].n[2] >= 1000;
        return { label: g, a: ok ? G[g][k][0] : null, b: ok ? G[g][k][2] : null, note: G[g] ? "Fewer than 1,000 children" : "No data",
          extra: G[g] ? `<div class="row"><span class="k">Children, 2024-25</span><span class="v">${n(G[g].n[2])}</span></div>` : "" };
      })]);
      dumbbell(el, { rows, aLabel: "2022-23", bLabel: "2024-25", fmt: "pct", labelW: 70, ref: { value: allShare(ctx.place, k), label: "All children" },
        colorB: k === "gov" ? COLORS.management.Government : COLORS.medium.English, aria: "Share of each group's enrolment" });
    },
    map: (ctx) => {
      const k = ctx.st.kind, g = ctx.st.grp;
      return { title: `${g} children against all children: gap in the share ${k === "gov" ? "in Government schools" : "in English-medium schools"}, 2024-25, by state`,
        label: `${g} minus all children`, fmt: "pp", diverging: "neutral", missing: "Fewer than 1,000 children in the group, or no data",
        value: (id) => { const x = T.extra.groups[id]?.[g], a = allShare(id, k); return x && x.n[2] >= 1000 && x[k][2] != null && a != null ? x[k][2] - a : null; },
        extra: (id) => { const x = T.extra.groups[id]?.[g], a = allShare(id, k); return x ? `<div class="row"><span class="k">${g} children</span><span class="v">${pct(x[k][2])}</span></div><div class="row"><span class="k">All children</span><span class="v">${pct(a)}</span></div>` : ""; } };
    },
    table: (ctx) => { const G = T.extra.groups[ctx.place] || {}, k = ctx.st.kind; return { head: ["Group", "2022-23", "2023-24", "2024-25", "Enrolment 2024-25"], rows: [["All children", allShare(ctx.place, k, 4), allShare(ctx.place, k, 5), allShare(ctx.place, k, 6), ""], ...GROUPS.map((g) => [g, ...(G[g]?.[k] || []), G[g]?.n?.[2]])] }; },
    note: (ctx) => `Each dot is the share of that group's children ${ctx.st.kind === "gov" ? "in Government (State and Central) schools" : "in English-medium schools"}; the dashed line is all children. Groups overlap (a child has one Social Category and may also be Muslim, a girl or CWSN), so compare each group with the line rather than with groups in other sections. Groups are compared from 2022-23, when UDISE+ began recording each child.${ctx.st.kind === "eng" ? " English shares leave out children whose school reported no medium; for India, West Bengal is left out." : ""}${ctx.st.tab === "map" ? " On the map, above zero means the group is more often in such schools than all children in that state." : ""}`,
    moreTitle: "who is left in government schools, and how separated children are",
    more(el) {
      const X = T.extra, sep = X.separation, M = X.most_separated, W = X.who_sits;
      el.innerHTML = `<p>The table shows who sits in each system in India in 2024-25, as the share of children in State Government and Private Unaided schools who are SC, ST, Muslim or General.</p>
        <div class="scroll-x"><table class="plain"><thead><tr><th></th><th>State Government schools</th><th>Private Unaided schools</th></tr></thead><tbody>
        ${Object.entries(W).map(([g, v]) => `<tr><td>${g}</td><td>${v["State Govt"]}%</td><td>${v["Private Unaided"]}%</td></tr>`).join("")}</tbody></table></div>
        <h3>How separated are children between schools inside a district?</h3>
        <p>The index of dissimilarity is the share of a group's children who would have to change school for every school in the district to have the district's mix. A score of 0 means fully mixed and 100 fully separate; the table gives the average over districts, weighted by enrolment.</p>
        <div class="scroll-x"><table class="plain"><thead><tr><th></th><th>2022-23</th><th>2024-25</th></tr></thead><tbody>
        ${Object.entries(sep).map(([g, v]) => `<tr><td>${g}</td><td>${v["2022-23"]}</td><td>${v["2024-25"]}</td></tr>`).join("")}</tbody></table></div>
        <h3>Most separated districts, 2024-25</h3>
        <p class="note">Districts where the group is 10% to 90% of children and at least 20,000 children in all.</p>
        <div class="scroll-x"><table class="plain"><thead><tr><th>Group</th><th style="text-align:left">Districts (index)</th></tr></thead><tbody>
        ${Object.entries(M).map(([g, rows]) => `<tr><td>${g}</td><td style="text-align:left">${rows.map((r) => `${esc(r.district)}, ${esc(T.names[r.state] || r.state)} ${Math.round(r.index)}`).join("; ")}</td></tr>`).join("")}</tbody></table></div>`;
    },
  },
  // 5 ------------------------------------------------------------------------------------------
  {
    id: "cwsn", q: "Children With Special Needs: how many are recorded, and where do they leave the record?",
    r26: (ctx) => { const r = r26of(ctx, "all", "All", "cwsn_children"), s = r26of(ctx, "all", "All", "cwsn_pct");
      return r && s ? `The UDISE+ 2025-26 report records <b>${n(r[1])}</b> Children With Special Needs in ${esc(ctx.name)}, ${(s[1] * 1000).toFixed(1)} per 1,000 children enrolled (${(s[0] * 1000).toFixed(1)} in 2024-25).` : ""; }, title: () => "Children With Special Needs per 1,000 Children Enrolled, by Class, India, 2022-23 to 2024-25",
    text(ctx) {
      const c = S(ctx, "all", "All", "cwsn_children"), p = S(ctx, "all", "All", "cwsn_pct");
      if (!c) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const k = T.extra.cwsn_per_1000;
      return `<p>${esc(ctx.name)} recorded <b>${n(c[6])}</b> Children With Special Needs (CWSN) in 2024-25, <b>${fmtPct(p[6], 2)}</b> of enrolment. How many children are identified varies by state, from 2.0% of children in Kerala to 0.86% in Bihar (see the map). Across India, CWSN are about ${Math.round(k.c5[2])} in every 1,000 children in Classes 4 to 8, but only ${k.c10[2]} in Class 10 and ${k.c12[2]} in Class 12, so many leave the record after the middle classes.${ctx.place !== "india" ? " The chart is for India." : ""}</p>`;
    },
    legend: () => [["2022-23", "#bccbec"], ["2023-24", "#7f99d6"], ["2024-25", "#1f5fbf"]].map(([l, c]) => ({ label: l, color: c })),
    chart(el) {
      const k = T.extra.cwsn_per_1000, keys = ["cpp", ...Array.from({ length: 12 }, (_, i) => `c${i + 1}`)];
      lineChart(el, { x: CLASSES, fmt: "ratio", aria: "CWSN per 1,000 enrolment by class", xShort: (c) => (c === "Pre-Primary" ? "PP" : c.replace("Class ", "")),
        series: [["2022-23", "#bccbec", 0], ["2023-24", "#7f99d6", 1], ["2024-25", "#1f5fbf", 2]].map(([l, c, j]) => ({ id: l, label: l, color: c, values: keys.map((x) => k[x][j]) })), selected: "2024-25" });
    },
    mapf: { by: BY_MG, show: [{ id: "cwsn", label: "Children With Special Needs, % of enrolment", fmt: "pct", from: 4, legend: "CWSN (%)",
      title: (y, bl, b) => `Children With Special Needs (% of Enrolment${ofWhom(bl, b)}), ${y}, by State`,
      value: (pl, i, b) => stateAt(pl, b, "cwsn_pct", i), extra: (pl, i, b) => { const x = stateAt(pl, b, "cwsn_children", i); return x == null ? "" : row("CWSN", n(x)); } }] },
    table: () => { const k = T.extra.cwsn_per_1000; return { head: ["Class", "2022-23", "2023-24", "2024-25"], rows: ["cpp", ...Array.from({ length: 12 }, (_, i) => `c${i + 1}`)].map((x, i) => [CLASSES[i], ...k[x]]) }; },
    note: (ctx) => (ctx.st.tab === "map" ? "The map shows how many children each state identifies. A higher share can mean better identification, not more disability."
      : "CWSN per 1,000 children enrolled in each class, India."),
    moreTitle: "what their schools have",
    more(el) {
      const X = T.extra;
      const lab = { "State Govt": "State Government", "Central Govt": "Central Government", "Govt Aided": "Government Aided", "Private Unaided": "Private Unaided Recognized", Unrecognised: "Unrecognised", Others: "Recognized Madrasa and others" };
      const st = Object.entries(X.cwsn_state).filter(([, v]) => v.toilet != null).sort((a, b) => a[1].toilet - b[1].toilet).slice(0, 5);
      el.innerHTML = `<p>The table shows, for India in 2024-25, the share of Children With Special Needs whose school has each facility.</p>
        <div class="scroll-x"><table class="plain"><thead><tr><th></th><th>CWSN</th><th>Ramp</th><th>Working CWSN-friendly toilet</th><th>Special educator</th><th>Ramp + toilet + (special educator or a trained teacher)</th></tr></thead><tbody>
        ${X.cwsn_support.map((r) => `<tr><td>${esc(lab[r.mg] || r.mg)}</td><td>${n(r.children)}</td><td>${pct(r.ramp)}</td><td>${pct(r.toilet)}</td><td>${pct(r.educator)}</td><td><b>${pct(r.all3)}</b></td></tr>`).join("")}</tbody></table></div>
        <p>The states where the fewest CWSN have a working CWSN-friendly toilet at school are ${andList(st.map(([id, v]) => `${esc(T.names[id] || id)} (${pct(v.toilet)})`))}.</p>
        <p class="note">School facilities for all children are on the <a href="infrastructure.html">Infrastructure</a> page; how CWSN continue from class to class is on <a href="progression.html">Progression</a>.</p>`;
    },
  },
  // 6 ------------------------------------------------------------------------------------------
  switchFinding({
    id: "early", q: "Early years: do children get pre-school before Class 1?",
    key: "show", label: "View", options: [["schools", "Schools with pre-primary or Anganwadi", PRESCHOOL], ["c1", "Class 1 children with pre-school (2025-26)", C1PRE]],
  }),
];

initTopic({
  topic: "children", extra: "f/enrolment.json", findings,
  // old links to findings that were merged or left this page
  redirect: { levels: { to: "total", st: { view: "class" } }, ger: { to: "total" }, location: { explore: ["time", "share_of_children", "location", "Rural"] },
    overage: { explore: ["rank", "overage_pct", "management", "Government"] }, preschool: { to: "early", st: { show: "schools" } }, c1pre: { to: "early", st: { show: "c1" } } },
  explorer: {
    topic: "children", title: "Explore Enrolment", baseLabel: "children", countKey: "children", distBase: "enrolment",
    minBase: 5000, minGroup: 1000,
    lede: "Enrolment by every school lens and every group of children UDISE+ records, for India, any state or any district. “Only” narrows to one group or one kind of school first (two at once).",
    measures: [
      { id: "children", label: "Enrolment", fmt: "count" }, { id: "share_of_children", label: "Share of enrolment", fmt: "pct", share: true },
      { id: "children_pre_primary", label: "Enrolment, Pre-Primary", fmt: "count" }, { id: "children_primary", label: "Enrolment, Primary", fmt: "count" },
      { id: "children_upper_primary", label: "Enrolment, Upper Primary", fmt: "count" }, { id: "children_secondary", label: "Enrolment, Secondary", fmt: "count" },
      { id: "children_higher_secondary", label: "Enrolment, Higher Secondary", fmt: "count" },
      { id: "girls_pct", label: "Girls, % of enrolment", fmt: "pct" }, { id: "cwsn_pct", label: "CWSN, % of enrolment", fmt: "pct" }, { id: "overage_pct", label: "Over-age (2+ years), % of enrolment", fmt: "pct" },
    ],
    lenses: ["management", "school_category", "location", "medium", "medium_language", "school_type", "minority_managed", "management_detail", "social_group", "minority", "gender", "cwsn", "cwsn_type"],
    defaults: { measure: "share_of_children", lens: "management", value: "Private Unaided Recognized", lens2: "medium", value2: "English" },
    mapMeasure: (m) => (["children", "children_pre_primary", "children_primary", "children_upper_primary", "children_secondary", "children_higher_secondary"].includes(m) ? "share_of_children" : m),
    from: (lens, m) => (["social_group", "minority", "gender", "cwsn", "cwsn_type"].includes(lens) ? 4 : m === "overage_pct" ? 3 : m.startsWith("cwsn") ? 1 : 0),
    colors: { management: COLORS.management, medium: COLORS.medium },
    // "Two measures": only pairs with a reason to expect a link, each with its question. Never two shares that add up to 100%.
    pairs: [
      { q: "Where more children are in private schools, are more taught in English?", x: { lens: "management", value: "Private Unaided Recognized", m: "share_of_children", label: "Private Unaided Recognized, % of enrolment", say: "children in private schools" },
        y: { lens: "medium", value: "English", m: "share_of_children", label: "English medium, % of enrolment", say: "children in English medium" } },
      { q: "Do more urban places have more children in private schools?", x: { lens: "location", value: "Urban", m: "share_of_children", label: "Urban schools, % of enrolment", say: "children in urban schools" },
        y: { lens: "management", value: "Private Unaided Recognized", m: "share_of_children", label: "Private Unaided Recognized, % of enrolment", say: "children in private schools" } },
      { q: "Where more children are ST, are more of all children in Government schools?", x: { lens: "social_group", value: "ST", m: "share_of_children", label: "ST children, % of enrolment", from: 4, say: "ST children" },
        y: { lens: "management", value: "Government", m: "share_of_children", label: "Government schools, % of enrolment", say: "children in Government schools" } },
      { q: "Are more children over-age where more are in Government schools?", x: { lens: "management", value: "Government", m: "share_of_children", label: "Government schools, % of enrolment", say: "children in Government schools" },
        y: { lens: "all", value: "All", m: "overage_pct", label: "Over-age (2+ years), % of enrolment", from: 3, say: "over-age children" } },
    ],
  },
});
