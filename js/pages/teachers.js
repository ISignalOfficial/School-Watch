// Teachers page: five findings, then the explorer. 1 the PTR (all schools or by Management; the change in teachers is a map option),
// 2 the most crowded districts, 3 missing teachers, 4 single-teacher schools, 5 groups of children. Who the teachers are, and their
// qualification, are in the explorer. Comparisons that involve enrolment use the comparable years 2022-23 to 2024-25.
import { COLORS, fmtCount, esc, load, word, RTE30_NOTE, KID_GROUPS, MGMT } from "../core.js";
import { lineChart, barChart, dumbbell, rankBars, stackBars, changeBars } from "../charts.js";
import { initTopic, switchFinding, T, chg, signed, r26of, moved, andList, YEARS, pct, row, yearTable, LENS_OF, ST, BY_MG, stateAt, ofWhom } from "../topic.js";

// children's groups: the site's one list (core.js KID_GROUPS), in one run with no section headings
const SECTIONS = [["", KID_GROUPS]];
const n = (v) => fmtCount(v);
const r1 = (v) => (v == null ? "–" : v.toFixed(1));
const S = (ctx, lens, v, m) => ctx.d?.[lens]?.[v]?.[m] || null;

// children (from the Enrolment data): needed to split a PTR change into teachers and children, and for the small-group rule
let KIDS = null;
const kidsReady = () => (KIDS ? null : load("t/children/states.json").then((k) => (KIDS = k)));
const kidsOf = (id, lens, v, i = 6) => KIDS?.[id]?.[lens]?.[v]?.children?.[i] ?? null;
// a state's district file, for the most crowded districts of that state
const DIST = {};
const distReady = (place) => (place === "india" || place in DIST ? null : load(`t/teachers/d/${place}.json`).then((d) => (DIST[place] = d.districts)).catch(() => (DIST[place] = null)));

const h = (v) => (v == null ? "–" : word(Math.round(v * 100)));
// ---- map options: the Show menu, a Schools menu (all schools or one Management) and a Year menu (topic.js mapf)
// the UDISE+ 2025-26 report's training figures, under the qualification measure of the explorer
const trainedNote = () => { const pl = T.place, O = T.only?.[pl]; if (!O?.trained) return "";
  return ` UDISE+ 2025-26 report, ${pl === "india" ? "India" : T.names[pl]}: ${pct(O.trained.Primary)} of Primary teachers trained and ${pct(O.prof_qualified?.Primary)} professionally qualified; ${pct(O.trained["Pre-Primary"])} of Pre-Primary teachers trained.`; };
// finding 1: the PTR for all schools or by Management, with one sentence on the number of teachers
const PTR = {
  id: "ptr", q: "Is the Pupil Teacher Ratio falling?",
  r26: (ctx) => { const r = r26of(ctx, "all", "All", "pupil_teacher_ratio"); return r ? `The UDISE+ 2025-26 report puts the Pupil Teacher Ratio in ${esc(ctx.name)} at <b>${r1(r[1])}</b> children per teacher, against ${r1(r[0])} in 2024-25.` : ""; }, title: (ctx) => (ctx.st.v === "crowd" ? `Children in Schools With More Than 30 and 40 Children per Teacher (% of Enrolment), ${ctx.name}, 2018-19 to 2024-25` : `Pupil Teacher Ratio (Children per Teacher), ${ctx.name}, 2018-19 to 2024-25`), defaults: { v: "ptr" },
  prepare: () => kidsReady(),   // the paragraph reads state-level group counts; the map drills to districts
  controls: [{ key: "v", label: "Measure", options: [["ptr", "Pupil Teacher Ratio"], ["crowd", "Children in crowded schools"]] }],
  text(ctx) {
    const p = S(ctx, "all", "All", "pupil_teacher_ratio");
    if (!p) return `<p>No data for ${esc(ctx.name)}.</p>`;
    let s = `<p>The Pupil Teacher Ratio (PTR) in ${esc(ctx.name)} ${moved(p[0], p[3], r1)} between 2018-19 and 2021-22, and from 2022-23, when UDISE+ began counting children one by one, it ${moved(p[4], p[6], (v) => `<b>${r1(v)}</b>`)} by 2024-25. The two periods are not compared with each other.`;
    const o = S(ctx, "all", "All", "children_in_ptr_over_30_pct");
    if (o) s += ` In 2024-25, <b>${pct(o[6])}</b> of children were in schools with more than 30 children per teacher, against ${pct(o[4])} in 2022-23.`;
    return s + `</p>`;
  },
  legend: (ctx) => (ctx.st.v === "crowd" ? [{ label: "PTR above 30", color: "#1f5fbf" }, { label: "PTR above 40", color: COLORS.chartOrange }] : []),
  chart(el, ctx) {
    if (ctx.st.v === "crowd") {
      lineChart(el, { x: YEARS(), fmt: "pct", breakAt: 4, split: true, aria: "Share of enrolment in schools with PTR above 30 and 40",
        series: [{ id: "a", label: "PTR above 30", color: "#1f5fbf", values: S(ctx, "all", "All", "children_in_ptr_over_30_pct") || [] },
                 { id: "b", label: "PTR above 40", color: COLORS.chartOrange, values: S(ctx, "all", "All", "children_in_ptr_over_40_pct") || [] }] });
      return;
    }
    lineChart(el, { x: YEARS(), fmt: "ratio", breakAt: 4, split: true, aria: "Pupil Teacher Ratio", series: [{ id: "p", label: "Pupil Teacher Ratio", color: "#1f5fbf", values: S(ctx, "all", "All", "pupil_teacher_ratio") || [] }] });
  },
  mapf: { by: BY_MG, def: "ptr", show: [
    { id: "ptr", enrol: true, label: "Pupil Teacher Ratio", fmt: "ratio", legend: "PTR", legendNote: "Right to Education Act norms, for reference: 30 (Primary), 35 (Upper Primary)",
      title: (y, bl, b) => `Pupil Teacher Ratio${ofWhom(bl, b)} (Children per Teacher), ${y}, by State`, value: (pl, i, b) => stateAt(pl, b, "pupil_teacher_ratio", i) },
    { id: "c30", enrol: true, label: "Children in schools with more than 30 per teacher", fmt: "pct", legend: "PTR above 30 (%)",
      title: (y, bl, b) => `Enrolment in Schools With More Than 30 Children per Teacher (%${ofWhom(bl, b)}), ${y}, by State`, value: (pl, i, b) => stateAt(pl, b, "children_in_ptr_over_30_pct", i) },
    { id: "c40", enrol: true, label: "Children in schools with more than 40 per teacher", fmt: "pct", legend: "PTR above 40 (%)",
      title: (y, bl, b) => `Enrolment in Schools With More Than 40 Children per Teacher (%${ofWhom(bl, b)}), ${y}, by State`, value: (pl, i, b) => stateAt(pl, b, "children_in_ptr_over_40_pct", i) },
    { id: "s30", enrol: true, label: "Schools with more than 30 children per teacher", fmt: "pct", legend: "Schools, PTR above 30 (%)",
      title: (y, bl, b) => `Schools With More Than 30 Children per Teacher (% of Schools${ofWhom(bl, b)}), ${y}, by State`, value: (pl, i, b) => stateAt(pl, b, "schools_ptr_over_30_pct", i) },
    { id: "chg", label: "Change in teachers since 2018-19", fmt: "pct", diverging: true, from: 1, legend: "Change since 2018-19 (%)",
    title: (y, bl, b) => `Change in the Number of Teachers${ofWhom(bl, b)} (%), 2018-19 to ${y}, by State`,
    value: (pl, i, b) => { const a = stateAt(pl, b, "teachers", 0), c = stateAt(pl, b, "teachers", i); return a != null && a >= 1000 && c != null ? chg(a, c) : null; },
    extra: (pl, i, b) => { const a = stateAt(pl, b, "teachers", 0), c = stateAt(pl, b, "teachers", i); return a == null ? "" : row("Teachers", `${n(a)} to ${n(c)}`); } },
  ] },
  table: (ctx) => yearTable(ctx.st.v === "crowd"
    ? [{ label: "PTR above 30, % of enrolment", values: S(ctx, "all", "All", "children_in_ptr_over_30_pct") || [] }, { label: "PTR above 40, % of enrolment", values: S(ctx, "all", "All", "children_in_ptr_over_40_pct") || [] }]
    : [{ label: "Pupil Teacher Ratio", values: S(ctx, "all", "All", "pupil_teacher_ratio") || [] }, { label: "Teachers", values: S(ctx, "all", "All", "teachers") || [] }, { label: "Enrolment", values: KIDS?.[ctx.place]?.all?.All?.children || [] }], ctx.st.v === "crowd" ? "pct" : "ratio"),
  moreTitle: "Government Aided schools, state by state",
  more(el) {
    const A = T.extra.aided;
    const big = Object.entries(A).filter(([, a]) => a.children >= 100000 && a.govt_ptr != null).sort((x, y) => y[1].ptr - x[1].ptr);
    el.innerHTML = `<p>The chart covers the states with at least 100,000 children in Government Aided schools, with the hollow dot for the PTR of State Government schools and the filled dot for Government Aided schools in 2024-25.</p>
      <div class="chart" data-c="aided"></div>
      <p>Where the aided ratio is far above the government one, aided schools have not been allowed or funded to replace the teachers who retire; in Uttar Pradesh, for example, aided schools have 50 children per teacher against 23.5 in State Government schools.</p>
      <h3>Districts with the highest Government Aided PTR, 2024-25</h3>
      <div class="scroll-x"><table class="plain"><thead><tr><th>District</th><th>PTR</th><th>Children in aided schools</th></tr></thead><tbody>
      ${T.extra.aided_districts.map((r) => `<tr><td>${esc(r.district)}, ${esc(T.names[r.state] || r.state)}</td><td>${r1(r.ptr)}</td><td>${n(r.children)}</td></tr>`).join("")}</tbody></table></div>`;
    dumbbell(el.querySelector('[data-c="aided"]'), { fmt: "ratio", aLabel: "State Government", bLabel: "Government Aided", labelW: 120, colorB: COLORS.management["Government Aided"], aria: "Aided and government PTR by state",
      rows: big.map(([id, a]) => ({ label: T.names[id] || id, a: a.govt_ptr, b: a.ptr, extra: row("Children in aided schools", n(a.children)) })) });
  },
  note: () => "PTR here is all children in a school divided by all its teachers, added up over schools. Enrolment was counted differently from 2022-23, so the line stops at 2021-22 and starts again at 2022-23, and the two periods are not compared. The norms of the Right of Children to Free and Compulsory Education Act, 2009 (RTE) apply by level; this whole-school ratio is a guide, not the RTE test. " + RTE30_NOTE,
};
const PTR_MG = {
  id: "management", q: "Has it fallen in every Management?",
  r26: (ctx) => { const g = r26of(ctx, "management", "Government", "pupil_teacher_ratio"), p = r26of(ctx, "management", "Private Unaided Recognized", "pupil_teacher_ratio");
    return g && p ? `By the UDISE+ 2025-26 report, <b>${r1(g[1])}</b> children per teacher in Government schools in ${esc(ctx.name)} (${r1(g[0])} in 2024-25) and <b>${r1(p[1])}</b> in Private Unaided Recognized schools (${r1(p[0])}).` : ""; }, title: (ctx) => `Pupil Teacher Ratio by Management (Children per Teacher), ${ctx.name}, 2018-19 to 2024-25`,
  text(ctx) {
    const v = (k) => S(ctx, "management", k, "pupil_teacher_ratio");
    const rows = MGMT.filter((k) => v(k)?.[6] != null);
    if (!rows.length) return `<p>No data for ${esc(ctx.name)}.</p>`;
    const top = [...rows].sort((a, b) => v(b)[6] - v(a)[6])[0];
    return `<p>From 2022-23 to 2024-25, the PTR in ${esc(ctx.name)} went from ${andList(rows.map((k) => `${r1(v(k)[4])} to <b>${r1(v(k)[6])}</b> in ${k === "Others" ? "other" : k} schools`))}. ${top === "Others" ? "Other" : top} schools have the most children per teacher.${(() => { const up = rows.filter((k) => v(k)[4] != null && v(k)[6] > v(k)[4]); return up.length ? ` The ratio did not fall everywhere, as it rose in ${andList(up)} schools.` : " The ratio fell in every Management."; })()}${ctx.place === "india" ? " Government Aided schools barely changed over seven years, from 34.1 to 32.7." : ""}</p>`;
  },
  legend: () => MGMT.map((k) => ({ label: k, color: COLORS.management[k] })),
  chart(el, ctx) {
    lineChart(el, { x: YEARS(), fmt: "ratio", breakAt: 4, split: true, aria: "Pupil Teacher Ratio by Management",
      series: MGMT.map((k) => ({ id: k, label: k, color: COLORS.management[k], values: S(ctx, "management", k, "pupil_teacher_ratio") || [] })) });
  },
  map: () => ({ title: "Pupil Teacher Ratio in Government Aided Schools (Children per Teacher), 2024-25, by State", label: "Aided PTR", fmt: "ratio", missing: "Fewer than 20,000 children in aided schools, or none",
    value: (id) => (T.extra.aided[id]?.children >= 20000 ? T.extra.aided[id].ptr : null),
    extra: (id) => { const a = T.extra.aided[id]; return a ? row("Children in aided schools", n(a.children)) + (a.govt_ptr != null ? row("State Government PTR", r1(a.govt_ptr)) : "") : ""; } }),
  table: (ctx) => yearTable(MGMT.map((k) => ({ label: k, values: S(ctx, "management", k, "pupil_teacher_ratio") || [] })), "ratio"),
  note: () => "Government = State and Central Government schools. The map leaves out states with few aided schools: their ratio rests on a handful of schools.",
  moreTitle: "Government Aided schools, state by state",
  more(el) {
    const A = T.extra.aided;
    const big = Object.entries(A).filter(([, a]) => a.children >= 100000 && a.govt_ptr != null).sort((x, y) => y[1].ptr - x[1].ptr);
    el.innerHTML = `<p>The chart covers the states with at least 100,000 children in Government Aided schools, with the hollow dot for the PTR of State Government schools and the filled dot for Government Aided schools in 2024-25.</p>
      <div class="chart" data-c="aided"></div>
      <p>Where the aided ratio is far above the government one, aided schools have not been allowed or funded to replace the teachers who retire; in Uttar Pradesh, for example, aided schools have 50 children per teacher against 23.5 in State Government schools.</p>
      <h3>Districts with the highest Government Aided PTR, 2024-25</h3>
      <div class="scroll-x"><table class="plain"><thead><tr><th>District</th><th>PTR</th><th>Children in aided schools</th></tr></thead><tbody>
      ${T.extra.aided_districts.map((r) => `<tr><td>${esc(r.district)}, ${esc(T.names[r.state] || r.state)}</td><td>${r1(r.ptr)}</td><td>${n(r.children)}</td></tr>`).join("")}</tbody></table></div>`;
    dumbbell(el.querySelector('[data-c="aided"]'), { fmt: "ratio", aLabel: "State Government", bLabel: "Government Aided", labelW: 120, colorB: COLORS.management["Government Aided"], aria: "Aided and government PTR by state",
      rows: big.map(([id, a]) => ({ label: T.names[id] || id, a: a.govt_ptr, b: a.ptr, extra: row("Children in aided schools", n(a.children)) })) });
  },
};
const teacherLine = (ctx) => {
  const t = S(ctx, "all", "All", "teachers"); if (!t || t[0] == null || t[6] == null) return "";
  const tc = chg(t[0], t[6]);
  return `<p>The number of teachers ${moved(t[0], t[6], n)} between 2018-19 and 2024-25${tc ? ` (${signed(tc, "pct")})` : ""}; the map's Show menu has the change by state.</p>`;
};

const byId = (id) => findings.find((f) => f.id === id);
const findings = [
  // 1 ------------------------------------------------------------------------------------------
  switchFinding({
    id: "ptr", q: "Is the Pupil Teacher Ratio falling?",
    key: "by", label: "By", options: [["all", "All schools", PTR], ["mg", "Management", PTR_MG]],
    text: (ctx, part) => part + teacherLine(ctx),
  }),
  // 2 ------------------------------------------------------------------------------------------
  {
    id: "crowded", q: "Where are Government schools most crowded, and is it getting better?", title: (ctx) => `Most Crowded Districts, Government Schools (Children per Teacher), ${ctx.place === "india" ? "India" : ctx.name}, 2022-23 and 2024-25`,
    prepare: (ctx) => distReady(ctx.place),
    rows(ctx) {
      if (ctx.place === "india") return T.extra.gov_districts.slice(0, 20).map((r) => ({ ...r, label: `${r.district}, ${T.names[r.state] || r.state}` }));
      const D = DIST[ctx.place] || {};
      return Object.values(D).filter((d) => !d.map_only && (d.base?.enrolment?.[6] || 0) >= 5000 && d.data?.management?.Government?.pupil_teacher_ratio?.[6] != null)
        .map((d) => { const g = d.data.management.Government; return { label: d.name, ptr: g.pupil_teacher_ratio[6], ptr22: g.pupil_teacher_ratio[4], teachers: g.teachers[6], teachers22: g.teachers[4] }; })
        .sort((a, b) => b.ptr - a.ptr).slice(0, 15);
    },
    text(ctx) {
      const R = this.rows(ctx);
      if (!R.length) return `<p>No district data for ${esc(ctx.name)}.</p>`;
      const worse = R.filter((r) => r.ptr22 != null && r.ptr > r.ptr22), lostT = worse.filter((r) => r.teachers22 != null && r.teachers < r.teachers22);
      let s = `<p>The most crowded Government schools ${ctx.place === "india" ? "in India" : `in ${esc(ctx.name)}`} are in ${andList(R.slice(0, 3).map((r, i) => `${esc(r.label)} (<b>${r1(r.ptr)}</b>${i ? "" : " children per teacher"})`))}.`;
      if (ctx.place === "india") {
        const c = {}; R.forEach((r) => (c[r.state] = (c[r.state] || 0) + 1));
        const top = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 2);
        s += ` Of the ${R.length} districts listed, ${top.map(([id, k]) => `${word(k)} are in ${T.names[id]}`).join(" and ")}.`;
      }
      // a place with one district (Chandigarh, Lakshadweep) gets a sentence about that district, not "one of these 1 districts"
      if (R.length === 1) s += ` The ratio ${worse.length ? "rose" : "did not rise"} between 2022-23 and 2024-25${lostT.length ? `, and the number of teachers fell from ${n(lostT[0].teachers22)} to ${n(lostT[0].teachers)}` : ""}.</p>`;
      else s += ` ${worse.length ? `In ${word(worse.length)} of these ${R.length} districts the ratio rose` : `In none of these ${R.length} districts did the ratio rise`} between 2022-23 and 2024-25${lostT.length ? `, and in ${word(lostT.length)} of them the number of teachers fell, as in ${esc(lostT[0].label.split(",")[0])}, from ${n(lostT[0].teachers22)} to ${n(lostT[0].teachers)}` : ""}.</p>`;
      return s;
    },
    legend: () => [{ label: "2022-23", color: "#fff", hollow: true }, { label: "2024-25", color: COLORS.management.Government }],
    chart(el, ctx) {
      const R = this.rows(ctx);
      dumbbell(el, { fmt: "ratio", aLabel: "2022-23", bLabel: "2024-25", labelW: ctx.place === "india" ? 170 : 120, aria: "Most crowded districts, Government schools",
        rows: R.map((r) => ({ label: r.label, a: r.ptr22, b: r.ptr, extra: row("Teachers", `${n(r.teachers22)} to ${n(r.teachers)}`) })) });
    },
    table: (ctx) => ({ head: ["District", "PTR 2022-23", "PTR 2024-25", "Teachers 2022-23", "Teachers 2024-25"], rows: byId("crowded").rows(ctx).map((r) => [r.label, r.ptr22, r.ptr, r.teachers22, r.teachers]) }),
    note: (ctx) => `Government = State and Central Government schools; districts with at least 5,000 children. ${ctx.place === "india" ? "The 20 highest in India; choose a state to see its own districts." : "The 15 highest in the state."} No map here: the state map is in the finding above, and every district can be mapped in the explorer below.`,
  },
  // 3 ------------------------------------------------------------------------------------------
  {
    id: "missing", q: "How many teachers are missing?", title: (ctx) => (ctx.st.v === "states" ? "Teachers Missing in State Government Schools, Classes 1 to 8, by State (Number of Teachers), 2024-25" : "Teachers Needed in State Government Schools Under Four Counts (Number of Teachers), India, 2024-25"), defaults: { v: "methods" },
    controls: [{ key: "v", label: "View", options: [["methods", "Four ways to count (India)"], ["states", "By state"]] }], indiaView: (st) => st.v === "methods",
    text(ctx) {
      const M = T.extra.methods, N = T.extra.need[ctx.place];
      let s = `<p>To meet the RTE norms in State Government schools (Classes 1 to 8), India needs <b>${n(M.A[6])}</b> more teachers if each level of each school must be staffed on its own, but only <b>${n(M.D[6])}</b> if teachers could be shared within each district (2024-25). About ${Math.round((1 - M.D[6] / M.A[6]) * 100)}% of the gap is about where teachers are placed, not how many there are.`;
      if (N && ctx.place !== "india") {
        const r = N.D / N.A;
        s += ` ${esc(ctx.name)} needs ${n(N.A)} more teachers by the first count and ${n(N.D)} after sharing within districts, so its gap is ${r > 0.6 ? "<b>mostly a true shortage</b>" : r < 0.4 ? "<b>mostly a placement problem</b>" : "partly a shortage and partly a placement problem"}.`;
      }
      return s + `</p>`;
    },
    legend: (ctx) => (ctx.st.v === "states" ? [{ label: "True shortage (still missing after sharing in the district)", color: COLORS.chartOrange }, { label: "Placement gap (fixed by sharing)", color: "#b07d00" }] : []),
    chart(el, ctx) {
      const M = T.extra.methods;
      if (ctx.st.v === "states") {
        const rows = Object.entries(T.extra.need).filter(([id]) => id !== "india").sort((a, b) => b[1].A - a[1].A).slice(0, 15)
          .map(([id, v]) => ({ label: T.names[id] || id, values: [v.D, v.A - v.D] }));
        stackBars(el, { rows, keys: [{ label: "True shortage", color: COLORS.chartOrange }, { label: "Placement gap", color: "#b07d00" }], fmt: "count", aria: "Teachers missing by state" });
        return;
      }
      rankBars(el, { fmt: "count", label: "Teachers needed, 2024-25", aria: "Teachers needed under four counts",
        items: [["A", "A: each level on its own"], ["B", "B: levels share teachers"], ["C", "C: all school's teachers"], ["D", "D: shared within district"]].map(([k, l]) => ({ id: k, label: l, value: M[k][6] })) });
    },
    map: () => ({ title: "True Shortage: Teachers Still Missing After Sharing Within Districts (per 1,000 Children in State Government Schools), 2024-25, by State", label: "Per 1,000 children", fmt: "ratio",
      value: (id) => T.extra.need[id]?.per1000 ?? null, extra: (id) => { const v = T.extra.need[id]; return v ? row("Teachers missing (D)", n(v.D)) : ""; } }),
    table: (ctx) => (ctx.st.v === "states"
      ? { head: ["State", "A: each level alone", "B: levels share", "D: shared in district", "D per 1,000 children"], rows: Object.entries(T.extra.need).map(([id, v]) => [T.names[id] || id, v.A, v.B, v.D, v.per1000]) }
      : { head: ["Count", "2022-23", "2023-24", "2024-25"], rows: [["A", "A_by_level"], ["B", ""], ["C", ""], ["D", ""]].map(([k]) => [k, ...T.extra.methods[k].slice(4)]) }),
    note: () => "State Government schools, Classes 1 to 8; RTE norms of 30 children per teacher in Primary and 35 in Upper Primary. A: each level of each school is staffed on its own. B: Primary and Upper Primary teachers of a school cover each other. C: all of a school's teachers count, including those of higher classes. D: a surplus in one school covers a gap in another school of the same district. Comparable years only in the table.",
  },
  // 4 ------------------------------------------------------------------------------------------
  {
    id: "single", q: "How many schools have only one teacher, or none?",
    r26: (ctx) => { const r = r26of(ctx, "all", "All", "single_teacher_schools_pct"); return r ? `By the UDISE+ 2025-26 report, <b>${pct(r[1])}</b> of schools in ${esc(ctx.name)} have only one teacher, against ${pct(r[0])} in 2024-25.` : ""; }, title: (ctx) => (ctx.st.v === "none" ? `Number of Schools With No Teacher, ${ctx.name}, 2018-19 to 2024-25` : `Single-Teacher Schools by Management (% of Schools), ${ctx.name}, 2018-19 to 2024-25`), defaults: { v: "single" },
    controls: (st) => (st.tab === "map" ? [] : [{ key: "v", label: "Measure", options: [["single", "One teacher"], ["none", "No teacher"]] }]),
    text(ctx) {
      const s = S(ctx, "all", "All", "single_teacher_schools_pct"), z = S(ctx, "all", "All", "no_teacher_schools"), g = S(ctx, "management", "Government", "single_teacher_schools_pct");
      if (!s) return `<p>No data for ${esc(ctx.name)}.</p>`;
      return `<p>In ${esc(ctx.name)}, <b>${pct(s[6])}</b> of schools had only one teacher in 2024-25, ${pct(s[0]) === pct(s[6]) ? "the same as" : "against"} ${pct(s[0])} in 2018-19${g ? `, and the share was ${pct(g[6])} among Government schools` : ""}. Over the same years, the number of schools with no teacher at all ${moved(z[0], z[6], (x) => `<b>${n(x)}</b>`)}.</p>`;
    },
    legend: (ctx) => (ctx.st.v === "none" ? [] : MGMT.map((k) => ({ label: k, color: COLORS.management[k] }))),
    chart(el, ctx) {
      if (ctx.st.v === "none") { barChart(el, { x: YEARS(), fmt: "count", aria: "Schools with no teacher", series: [{ id: "z", label: "Schools with no teacher", color: COLORS.chartOrange, values: S(ctx, "all", "All", "no_teacher_schools") || [] }] }); return; }
      lineChart(el, { x: YEARS(), fmt: "pct", aria: "Single-teacher schools by Management",
        series: MGMT.map((k) => ({ id: k, label: k, color: COLORS.management[k], values: S(ctx, "management", k, "single_teacher_schools_pct") || [] })) });
    },
    mapf: { by: BY_MG, show: [{ id: "single", label: "Single-teacher schools", fmt: "pct", legend: "Single-teacher schools (%)",
      title: (y, bl, b) => `Single-Teacher Schools (% of Schools${ofWhom(bl, b)}), ${y}, by State`,
      value: (pl, i, b) => stateAt(pl, b, "single_teacher_schools_pct", i), extra: (pl, i, b) => { const z = stateAt(pl, b, "no_teacher_schools", i); return z == null ? "" : row("Schools with no teacher", n(z)); } }] },
    table: (ctx) => (ctx.st.v === "none" ? yearTable([{ label: "Schools with no teacher", values: S(ctx, "all", "All", "no_teacher_schools") || [] }])
      : yearTable(MGMT.map((k) => ({ label: k, values: S(ctx, "management", k, "single_teacher_schools_pct") || [] })), "pct")),
    note: (ctx) => (ctx.st.tab === "map" ? "The map shades the share of schools; the number of schools with no teacher is on hover (a number is not shaded)." : "School counts are not affected by the 2022-23 change in how children were counted, so all years compare."),
  },
  // 5 ------------------------------------------------------------------------------------------
  {
    id: "groups", q: "Do some children get fewer teachers?", title: (ctx) => `Pupil Teacher Ratio by Group of Children (Children per Teacher), ${ctx.name}, 2022-23 and 2024-25`, defaults: { grp: "Muslim" },
    prepare: () => kidsReady(), districts: false,   // group counts are state-level only
    controls: (st) => (st.tab === "map" ? [{ key: "grp", label: "Group on the map", map: true, options: KID_GROUPS.map((g) => [g, g]) }] : []),
    gp(id, g, i = 6) { const v = T.states[id]?.[LENS_OF[g]]?.[g]?.pupil_teacher_ratio?.[i]; return v != null && (kidsOf(id, LENS_OF[g], g, i) ?? 0) >= 1000 ? v : null; },
    text(ctx) {
      const all = S(ctx, "all", "All", "pupil_teacher_ratio")?.[6];
      if (all == null) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const gs = KID_GROUPS.filter((g) => this.gp(ctx.place, g) != null);
      const above = gs.filter((g) => this.gp(ctx.place, g) > all + 1).sort((a, b) => this.gp(ctx.place, b) - this.gp(ctx.place, a));
      const below = gs.filter((g) => this.gp(ctx.place, g) < all - 1).sort((a, b) => this.gp(ctx.place, a) - this.gp(ctx.place, b));
      const nm = (g) => (g === "Girls" ? "girls" : g === "Boys" ? "boys" : `${g} children`);
      const D = T.extra.decomposition["2024-25"].Muslim;
      return `<p>Across all children in ${esc(ctx.name)}, the PTR was <b>${r1(all)}</b> in 2024-25.${above.length ? ` The schools of ${andList(above.map((g) => `${nm(g)} (<b>${r1(this.gp(ctx.place, g))}</b>)`))} have more children per teacher` : ""}${below.length ? `${above.length ? ", while those of" : " The schools of"} ${andList(below.map((g) => `${nm(g)} (${r1(this.gp(ctx.place, g))})`))} have fewer` : ""}${above.length || below.length ? "." : ""}`
        + (ctx.place === "india" ? ` For Muslim children the gap with other children is ${D.gap.toFixed(1)}, of which ${D.where.toFixed(1)} comes from living in districts with fewer teachers and <b>${D.within.toFixed(1)}</b> arises inside districts, from the schools they attend (more below the chart).` : "") + `</p>`;
    },
    legend: () => [{ label: "2022-23", color: "#fff", hollow: true }, { label: "2024-25", color: "#1f5fbf" }, { label: "All children, 2024-25", color: "#14161c", dash: true }],
    chart(el, ctx) {
      const rows = SECTIONS.flatMap(([sec, gs]) => [...(sec ? [{ section: sec }] : []), ...gs.map((g) => ({ label: g, a: this.gp(ctx.place, g, 4), b: this.gp(ctx.place, g), note: "Fewer than 1,000 children, or no data",
        extra: row("Children, 2024-25", n(kidsOf(ctx.place, LENS_OF[g], g))) }))]);
      dumbbell(el, { rows, fmt: "ratio", aLabel: "2022-23", bLabel: "2024-25", labelW: 80, ref: { value: S(ctx, "all", "All", "pupil_teacher_ratio")?.[6], label: "All children" }, aria: "PTR by group of children" });
    },
    map(ctx) {
      const g = ctx.st.grp, f = byId("groups");
      return { title: `${g} children's PTR minus the PTR of all children, 2024-25, by state`, label: `${g} minus all children`, fmt: "ratio", diverging: "flip", missing: "Fewer than 1,000 children in the group, or no data",
        value: (id) => { const v = f.gp(id, g), a = T.states[id]?.all?.All?.pupil_teacher_ratio?.[6]; return v != null && a != null ? v - a : null; },
        extra: (id) => { const v = f.gp(id, g); return v == null ? "" : row(`${g} children`, r1(v)) + row("All children", r1(T.states[id]?.all?.All?.pupil_teacher_ratio?.[6])); } };
    },
    table: (ctx) => ({ head: ["Group", "2022-23", "2023-24", "2024-25", "Children 2024-25"], rows: [["All children", ...(S(ctx, "all", "All", "pupil_teacher_ratio") || []).slice(4), ""],
      ...KID_GROUPS.map((g) => [g, byId("groups").gp(ctx.place, g, 4), byId("groups").gp(ctx.place, g, 5), byId("groups").gp(ctx.place, g, 6), kidsOf(ctx.place, LENS_OF[g], g)])] }),
    note: (ctx) => `A group's PTR is its children divided by the teachers of the schools they attend, each school's teachers shared in proportion to its enrolment. Groups overlap, so compare each with the dashed line. Groups are compared from 2022-23, when UDISE+ began recording each child; groups with fewer than 1,000 children are left out.${ctx.st.tab === "map" ? " On the map, above zero means the group's schools have more children per teacher than the state's average." : ""}`,
    moreTitle: "where the gap comes from",
    more(el) {
      const X = T.extra, D = X.decomposition["2024-25"].Muslim;
      const ms = Object.entries(X.muslim_state).filter(([, v]) => v.n >= 50000).map(([id, v]) => ({ id, ...v, gap: v.muslim - v.all })).sort((a, b) => b.gap - a.gap).slice(0, 8);
      const G = X.decomposition["2024-25"];
      el.innerHTML = `<p>The chart splits, for India in 2024-25, the gap between each group's PTR and other children's PTR into the part that comes from the districts the group lives in and the part that arises inside districts, from the schools its children attend. A bar above zero means the group has more children per teacher than other children.</p>
        <div class="legend"><span class="key"><span class="sw" style="background:${COLORS.chartOrange}"></span>Districts they live in</span><span class="key"><span class="sw" style="background:#1f5fbf"></span>Inside districts</span></div>
        <div class="chart" data-c="dec"></div>
        <p>Muslim children have a PTR of ${r1(G.Muslim.group)} against ${r1(G.Muslim.others)} for other children, a gap of ${G.Muslim.gap.toFixed(1)}, of which ${G.Muslim.where.toFixed(1)} comes from where they live and ${G.Muslim.within.toFixed(1)} arises inside districts. SC children (${r1(G.SC.group)} against ${r1(G.SC.others)}) and ST children (${r1(G.ST.group)} against ${r1(G.ST.others)}) are better staffed than other children.</p>
        <h3>State Government schools: Muslim children against all children, 2024-25</h3>
        <p class="note">States with at least 50,000 Muslim children in State Government schools; the eight with the largest gap.</p>
        <div class="scroll-x"><table class="plain"><thead><tr><th>State</th><th>All children</th><th>Muslim children</th><th>Muslim children in State Government schools</th></tr></thead><tbody>
        ${ms.map((r) => `<tr><td>${esc(T.names[r.id] || r.id)}</td><td>${r1(r.all)}</td><td><b>${r1(r.muslim)}</b></td><td>${n(r.n)}</td></tr>`).join("")}</tbody></table></div>
        <h3>Districts with the largest gap</h3>
        <div class="scroll-x"><table class="plain"><thead><tr><th>District</th><th>Muslim children</th><th>Other children</th></tr></thead><tbody>
        ${X.muslim_districts.map((r) => `<tr><td>${esc(r.district)}, ${esc(T.names[r.state] || r.state)}</td><td><b>${r1(r.muslim)}</b></td><td>${r1(r.others)}</td></tr>`).join("")}</tbody></table></div>`;
      changeBars(el.querySelector('[data-c="dec"]'), { fmt: "ratio", signed: true, labelW: 80, aria: "PTR gap with other children, split by where it arises",
        keys: [{ label: "Districts they live in", color: COLORS.chartOrange }, { label: "Inside districts", color: "#1f5fbf" }],
        rows: ["Muslim", "SC", "ST"].map((g) => ({ label: `${g} children`, values: [G[g].where, G[g].within] })) });
    },
  },
];

initTopic({
  topic: "teachers", extra: "f/teachers.json", findings,
  // old links to findings that were merged or left this page
  redirect: { count: { to: "ptr" }, management: { to: "ptr", st: { by: "mg" } }, who: { explore: ["time", "female_teachers_pct", "management", "Government"] },
    qualified: { explore: ["rank", "untrained_teachers_pct", "management", "Government"] } },
  explorer: {
    topic: "teachers", title: "Explore Teachers", baseLabel: "children", countKey: "teachers", distBase: "enrolment", groupTopic: "children",
    minBase: 5000, minGroup: 1000,
    lede: "Teachers and the Pupil Teacher Ratio by every school lens, and the PTR as each group of children experiences it, for India, any state or any district. “Only” narrows to one kind of school first (two at once).",
    measures: [
      { id: "pupil_teacher_ratio", label: "Pupil Teacher Ratio", fmt: "ratio" },
      { id: "children_in_ptr_over_30_pct", label: "% of enrolment in schools with PTR above 30", fmt: "pct" },
      { id: "children_in_ptr_over_40_pct", label: "% of enrolment in schools with PTR above 40", fmt: "pct" },
      { id: "schools_ptr_over_30_pct", label: "% of schools with PTR above 30", fmt: "pct" },
      { id: "single_teacher_schools_pct", label: "Single-teacher schools, % of schools", fmt: "pct" },
      { id: "teachers", label: "Teachers", fmt: "count" }, { id: "share_of_teachers", label: "Share of teachers", fmt: "pct", share: true },
      { id: "female_teachers_pct", label: "Female teachers, % of teachers", fmt: "pct" },
      { id: "nonregular_teachers_pct", label: "Non-regular teachers, % of teachers", fmt: "pct" },
      { id: "untrained_teachers_pct", label: "Without professional qualification, % of teachers", fmt: "pct" },
    ],
    lenses: ["management", "management_detail", "school_category", "location", "medium", "school_type", "minority_managed", "social_group", "minority", "gender", "cwsn"],
    defaults: { measure: "pupil_teacher_ratio", lens: "management", value: "Government", lens2: "location", value2: "Rural" },
    mapMeasure: (m) => (m === "teachers" ? "share_of_teachers" : m),
    from: (lens) => (["social_group", "minority", "gender", "cwsn"].includes(lens) ? 4 : 0),
    blank: (lens, m) => (m === "untrained_teachers_pct" ? [2] : []),
    yearNote: (E) => (E.measure === "untrained_teachers_pct" ? "2020-21 is blank for qualification: that year's figures are incomplete." + trainedNote() : ""),
    colors: { management: COLORS.management, medium: COLORS.medium },
    pairs: [
      { q: "Where more teachers work in private schools, are there fewer children per teacher?",
        x: { lens: "management", value: "Private Unaided Recognized", m: "share_of_teachers", label: "Teachers in Private Unaided Recognized schools, %", say: "teachers in private schools" },
        y: { lens: "all", value: "All", m: "pupil_teacher_ratio", label: "Pupil Teacher Ratio", fmt: "ratio", say: "children per teacher" } },
      { q: "Where the Pupil Teacher Ratio is higher, are there more single-teacher schools?",
        x: { lens: "all", value: "All", m: "pupil_teacher_ratio", label: "Pupil Teacher Ratio", fmt: "ratio", say: "children per teacher" },
        y: { lens: "all", value: "All", m: "single_teacher_schools_pct", label: "Single-teacher schools, %", say: "single-teacher schools" } },
      { q: "Where more teachers are non-regular, are there fewer children per teacher?",
        x: { lens: "all", value: "All", m: "nonregular_teachers_pct", label: "Non-regular teachers, %", say: "non-regular teachers" },
        y: { lens: "all", value: "All", m: "pupil_teacher_ratio", label: "Pupil Teacher Ratio", fmt: "ratio", say: "children per teacher" } },
    ],
  },
});
