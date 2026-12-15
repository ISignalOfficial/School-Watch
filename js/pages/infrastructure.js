// Infrastructure page: an opening chart of every facility, then five findings and the explorer. 1 the basics, 2 internet, computers
// and (2025-26) digital devices, 3 CWSN, 4 Management at the same level, 5 groups of children. Medical check-ups, solar and rainwater,
// drinking-water source, and labs and gardens (2025-26) are in the explorer.
// Main measure: the UDISE+ "Percentage of schools having" a facility. Where a definition changed (library and playground from 2022-23,
// drinking water in 2024-25), a time comparison uses the years on one side of the change only.
import { COLORS, fmtCount, esc, load, ONLY_NOTE, KID_GROUPS, MGMT } from "../core.js";
import { lineChart, dumbbell, changeBars } from "../charts.js";
import { initTopic, switchFinding, T, r26of, andList, YEARS, pct, row, LENS_OF, ST, BY_MG, stateAt, ofWhom } from "../topic.js";

// [key, UDISE+ name, section]
const FAC = [
  ["electricity_func", "Functional electricity", "Basic facilities"],
  ["water_func", "Functional drinking water", "Basic facilities"],
  ["girls_toilet_func", "Functional girls toilet", "Basic facilities"],
  ["boys_toilet_func", "Functional boys toilet", "Basic facilities"],
  ["handwash", "Handwash facility", "Basic facilities"],
  ["library_any", "Library or reading corner", "Learning and health"],
  ["playground_any", "Playground", "Learning and health"],
  ["medical", "Medical check-up", "Learning and health"],
  ["internet_any", "Internet", "Digital"],
  ["computer", "Computer facility", "Digital"],
  ["ramp", "Ramp", "Accessibility"],
  ["ramp_handrails", "Ramp with handrails", "Accessibility"],
  ["cwsn_toilet_func", "Functional CWSN toilet", "Accessibility"],
  ["special_educator", "Special educator", "Accessibility"],
];
const NAME = Object.fromEntries(FAC.map(([k, l]) => [k, l]));
const BASIC = FAC.filter((f) => f[2] === "Basic facilities").map((f) => f[0]);
const BASIC_COL = { electricity_func: "#1f5fbf", water_func: "#b07d00", girls_toilet_func: "#c62f25", boys_toilet_func: "#ec9a90", handwash: "#8a8a8a" };
// children's groups: the site's one list (core.js KID_GROUPS), in one run with no section headings
const SECTIONS = [["", KID_GROUPS]];
const NE = ["assam", "arunachal-pradesh", "manipur", "meghalaya", "mizoram", "nagaland", "tripura", "sikkim"];
const n = (v) => fmtCount(v);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
// lower case for running text, keeping the acronym
const low = (s) => s.toLowerCase().replace("cwsn", "CWSN");
const sch = (k) => `schools_with_${k}_pct`;
const kid = (k) => `children_with_${k}_pct`;
const A = (ctx, m, lens = "all", v = "All") => ctx.d?.[lens]?.[v]?.[m] || null;
const shareTable = (series) => ({ head: ["", ...YEARS()], rows: series.map((s) => [s.label, ...s.values.map((v) => (v == null ? "" : +v.toFixed(4)))]) });
// drinking water: UDISE+ changed what counts as functional in 2024-25, so that year does not continue the line
const noBreak = (k, arr) => (k === "water_func" && arr ? arr.map((v, i) => (i === 6 ? null : v)) : arr);
const stateIds = () => T.meta.states.map((s) => s.id);
const lowest = (m, k = 3) => stateIds().map((id) => [id, ST(id, m)?.[6]]).filter(([, v]) => v != null).sort((a, b) => a[1] - b[1]).slice(0, k);
const rankOf = (id, m) => { const r = stateIds().map((s) => [s, ST(s, m)?.[6]]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]); return [r.findIndex(([s]) => s === id) + 1, r.length]; };

// extra data, loaded once: school counts (for the northeast's share of schools), children counts (small-group rule), pairs (Management x level)
let SCH = null, KIDS = null;
const XP = {};
const schReady = () => (SCH ? null : load("t/schools/states.json").then((s) => (SCH = s)));
const kidsReady = () => (KIDS ? null : load("t/children/states.json").then((k) => (KIDS = k)));
const pairsFor = (place) => (place in XP ? null : load(`x/infrastructure/${place}.json`).then((x) => (XP[place] = x.pairs)).catch(() => (XP[place] = null)));
const all = (...ps) => { const p = ps.filter(Boolean); return p.length ? Promise.all(p) : null; };

// School Category groups for a like-for-like comparison of Managements
const LEVELS = {
  all: ["All schools", null],
  p: ["Primary only (1-5)", ["Primary only (1-5)"]],
  pu: ["Primary with Upper Primary (1-8)", ["Primary with Upper Primary (1-8)"]],
  s: ["Secondary and Higher Secondary", ["Secondary with grades 1-10", "Secondary with grades 6-10", "Secondary only (9-10)", "Higher Secondary with grades 1-12", "Higher Secondary with grades 6-12", "Higher Secondary with grades 9-12", "Higher Secondary / Jr. College only (11-12)"]],
};
// share of a Management's schools at the chosen level having the facility, weighted by the number of schools in each School Category
function mgmtShare(ctx, mg, k, lv) {
  if (lv === "all") return A(ctx, sch(k), "management", mg)?.[6] ?? null;
  const P = XP[ctx.place]?.["management|school_category"];
  if (!P) return null;
  let a = 0, b = 0;
  for (const c of LEVELS[lv][1]) { const r = P[`${mg}|${c}`]; const v = r?.[sch(k)]?.[6]; if (v == null || !r.n?.[6]) continue; a += v * r.n[6]; b += r.n[6]; }
  return b >= 100 ? a / b : null;
}

// ---- map options: the Show menu, a Schools menu (all schools or one Management) and a Year menu (topic.js mapf)
const facOpt = (k, more = {}) => ({ id: k, label: NAME[k], fmt: "pct", legend: `${NAME[k]} (%)`,
  title: (y, bl, b) => `Schools With ${NAME[k]} (% of Schools${ofWhom(bl, b)}), ${y}, by State`,
  value: (pl, i, b) => stateAt(pl, b, sch(k), i), extra: (pl, i, b) => { const v = stateAt(pl, b, kid(k), i); return v == null ? "" : row("% of children in such schools", pct(v)); }, ...more });
// measures of the UDISE+ 2025-26 report: devices, labs and gardens are 2025-26 only; solar, rainwater and water source have microdata series
const DMG = ["All", "Government", "Government Aided", "Private Unaided Recognized"];
const DEV = [["computer_pedagogy", "Computer for teaching"], ["desktop", "Desktop or PC"], ["smart_classroom", "Smart classroom"], ["mobile_phone", "Mobile phone for teaching"],
  ["tablet", "Tablet"], ["projector", "Projector"], ["laptop", "Laptop"], ["teaching_device", "Integrated teaching device"], ["digital_library", "Digital library"]];
const LAB = [["science_lab", "Integrated science lab", "an Integrated Science Lab"], ["tinkering_lab", "Tinkering lab", "a Tinkering Lab"], ["kitchen_garden", "Kitchen garden", "a Kitchen Garden"], ["cocurricular_room", "Co-curricular room", "a Co-Curricular or Arts and Crafts Room"]];
const lc = (l) => l[0].toLowerCase() + l.slice(1);
// the opening chart: every facility, schools and children (no number, not counted among the findings)
const HAVE = {
  id: "have", q: "Which facilities do schools have?",
  r26: (ctx) => { const i = r26of(ctx, "all", "All", sch("internet_any")), c = r26of(ctx, "all", "All", sch("cwsn_toilet_func"));
    return i && c ? `By the UDISE+ 2025-26 report, <b>${pct(i[1])}</b> of schools in ${esc(ctx.name)} have internet (${pct(i[0])} in 2024-25) and <b>${pct(c[1])}</b> a functional CWSN toilet (${pct(c[0])}).` : ""; },
  title: (ctx) => `Schools and Children With Each Facility (%), ${ctx.name}, 2024-25`,
  text(ctx) {
    const v = FAC.map(([k, l]) => ({ k, l, s: A(ctx, sch(k))?.[6], c: A(ctx, kid(k))?.[6] })).filter((x) => x.s != null);
    if (!v.length) return `<p>No data for ${esc(ctx.name)}.</p>`;
    const few = [...v].sort((a, b) => a.s - b.s).slice(0, 3), gap = [...v].filter((x) => x.c != null).sort((a, b) => (b.c - b.s) - (a.c - a.s))[0];
    return `<p>In 2024-25, the facilities that the fewest schools in ${esc(ctx.name)} had were ${andList(few.map((x) => `${low(x.l)} (${pct(x.s)} of schools)`))}.`
      + (gap && gap.c - gap.s > 0.02 ? ` For most facilities, the share of children in schools that have it is higher than the share of schools, because the schools without it are mostly small. The gap is widest for ${low(gap.l)}: ${pct(gap.s)} of schools have it, but those schools hold ${pct(gap.c)} of children.` : "") + `</p>`;
  },
  legend: () => [{ label: "% of schools", color: "#1f5fbf" }, { label: "% of children enrolled in such schools", color: "#9db1e3" }],
  chart(el, ctx) {
    changeBars(el, { fmt: "pct", keys: [{ label: "% of schools", color: "#1f5fbf" }, { label: "% of children", color: "#9db1e3" }], aria: "Schools and children with each facility, 2024-25",
      rows: FAC.map(([k, l]) => ({ label: l, values: [A(ctx, sch(k))?.[6] ?? null, A(ctx, kid(k))?.[6] ?? null] })) });
  },
  table: (ctx) => ({ head: ["Facility", "% of schools, 2024-25", "% of children, 2024-25"], rows: FAC.map(([k, l]) => [l, A(ctx, sch(k))?.[6] ?? "", A(ctx, kid(k))?.[6] ?? ""]) }),
  note: () => "Percentage of schools having the facility (UDISE+ measure), and the share of enrolment in those schools. Library includes a book bank or reading corner; CWSN toilet is a functional CWSN-friendly toilet. Functional where UDISE+ asks whether the facility works. Drinking water counts as functional under a new UDISE+ definition from 2024-25. No map: each facility's map is in the findings below and in the explorer at the bottom of the page.",
};
// finding 2's three views: internet, computer facility, and the 2025-26 report's digital devices
const DIGITAL = {
  id: "digital", q: "Are schools online?",
  r26: (ctx) => { const k = ctx.st.v, g = r26of(ctx, "management", "Government", sch(k)), p = r26of(ctx, "management", "Private Unaided Recognized", sch(k));
    return g && p ? `By the UDISE+ 2025-26 report, <b>${pct(g[1])}</b> of Government schools in ${esc(ctx.name)} have ${low(NAME[k])} (${pct(g[0])} in 2024-25), and <b>${pct(p[1])}</b> of Private Unaided Recognized schools (${pct(p[0])}).` : ""; }, defaults: { v: "internet_any" },
  title: (ctx) => `Schools With ${ctx.st.v === "computer" ? "a Computer Facility" : "Internet"}, by Management (% of Schools), ${ctx.name}, ${ctx.st.v === "computer" ? "2022-23" : "2018-19"} to 2024-25`,
  text(ctx) {
    const i = A(ctx, sch("internet_any")), c = A(ctx, sch("computer"));
    if (!i) return `<p>No data for ${esc(ctx.name)}.</p>`;
    const g = A(ctx, sch("internet_any"), "management", "Government"), p = A(ctx, sch("internet_any"), "management", "Private Unaided Recognized");
    let t = `<p>Schools in ${esc(ctx.name)} with internet went from <b>${pct(i[0])}</b> in 2018-19 to <b>${pct(i[6])}</b> in 2024-25, and ${pct(c?.[6])} have a computer facility.`
      + (g && p ? ` Internet reaches ${pct(g[6])} of Government schools and ${pct(p[6])} of Private Unaided Recognized schools.` : "");
    if (ctx.place === "india") {
      const odd = stateIds().map((id) => [id, ST(id, sch("internet_any"))?.[6], ST(id, sch("electricity_func"))?.[6]]).filter(([, a, b]) => a != null && b >= 0.9).sort((a, b) => a[1] - b[1]).slice(0, 2);
      t += ` Electricity is not what holds internet back everywhere, as ${andList(odd.map(([id, a, b]) => `${esc(T.names[id])} has electricity in ${pct(b)} of schools but internet in ${pct(a)}`))}. A computer facility is not always online either: of about 608,000 State Government schools with one, about 186,000 had no internet in 2024-25.`;
    }
    t += `</p>`;
    return t;
  },
  legend: () => MGMT.map((k) => ({ label: k, color: COLORS.management[k] })).concat([{ label: "All schools", color: COLORS.ink, dash: true }]),
  chart(el, ctx) {
    const k = ctx.st.v;
    lineChart(el, { x: YEARS(), fmt: "pct", breakAt: k === "computer" ? null : 4, trimLead: true, aria: `${NAME[k]} by Management`,
      series: [...MGMT.map((m) => ({ id: m, label: m, color: COLORS.management[m], values: A(ctx, sch(k), "management", m) || [] })),
        { id: "all", label: "All schools", color: COLORS.ink, dash: true, values: A(ctx, sch(k)) || [] }] });
  },
  // the map shows the facility the card's Facility switch has chosen (no Show menu of its own)
  mapf: { by: BY_MG, show: (ctx) => [ctx.st.v === "computer" ? facOpt("computer", { from: 4 }) : facOpt("internet_any")] },
  table: (ctx) => shareTable([{ label: "All schools", values: A(ctx, sch(ctx.st.v)) || [] }, ...MGMT.map((m) => ({ label: m, values: A(ctx, sch(ctx.st.v), "management", m) || [] }))]),
  note: (ctx) => (ctx.st.v === "computer" ? "Computer facility (UDISE+ definition: any desktop, laptop, tablet, server, smart classroom, teaching device or ICT lab) is recorded from 2022-23, so its line starts in 2022-23, the first year the definition applies."
    : "Internet of any kind. The 2022-23 change in UDISE+ reporting is marked."),
};
const DEVICES = {
  id: "devices", q: "Which digital devices do schools have?", defaults: { dev: "desktop" },
  title: (ctx) => `Schools With Each Functional Digital Device, by Management (% of Schools), ${ctx.name}, 2025-26`,
  controls: (st) => (st.tab === "map" ? [{ key: "dev", label: "Device", map: true, options: DEV.map(([k, l]) => [k, l]) }] : []),
  text(ctx) {
    const O = ctx.O, g = (k, m) => O[k]?.[m] ?? null;
    if (!O.desktop) return `<p>No data for ${esc(ctx.name)}.</p>`;
    const top = DEV.map(([k, l]) => [l, g(k, "All")]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
    return `<p>Of the devices in the UDISE+ 2025-26 report, ${lc(top[0][0])} is in the most schools in ${esc(ctx.name)} (<b>${pct(top[0][1])}</b>), followed by ${lc(top[1][0])} (${pct(top[1][1])})${g("digital_library", "All") != null ? `, and a digital library is in ${pct(g("digital_library", "All"))}` : ""}.`
      + (g("desktop", "Private Unaided Recognized") != null
        ? ` A desktop or PC is in ${pct(g("desktop", "Government"))} of Government schools and ${pct(g("desktop", "Private Unaided Recognized"))} of Private Unaided Recognized schools, and tablets in ${pct(g("tablet", "Government"))} against ${pct(g("tablet", "Private Unaided Recognized"))}.`
        : ` A desktop or PC is in ${pct(g("desktop", "Government"))} of Government schools and tablets in ${pct(g("tablet", "Government"))}; the report has no Private Unaided Recognized schools here.`)
      + (O.ict_lab_func?.Government != null ? ` Of Government schools with Upper Primary classes or above, ${pct(O.ict_lab_func.Government)} have a functional ICT lab.` : "") + `</p>`;
  },
  legend: () => DMG.map((m) => ({ label: m === "All" ? "All schools" : m, color: m === "All" ? COLORS.ink : COLORS.management[m] })),
  chart(el, ctx) {
    changeBars(el, { fmt: "pct", keys: DMG.map((m) => ({ label: m === "All" ? "All schools" : m, color: m === "All" ? COLORS.ink : COLORS.management[m] })), aria: "Schools with each digital device, 2025-26",
      rows: DEV.map(([k, l]) => ({ label: l, values: DMG.map((m) => ctx.O[k]?.[m] ?? null) })) });
  },
  map: (ctx) => { const l = Object.fromEntries(DEV)[ctx.st.dev];
    return { title: `Schools With ${l} (% of Schools), 2025-26 (UDISE+ report), by State`, label: `${l} (%)`, fmt: "pct", value: (id) => T.only?.[id]?.[ctx.st.dev]?.All ?? null,
      extra: (id) => { const v = T.only?.[id]?.[ctx.st.dev]; return v ? row("Government", pct(v.Government)) + row("Private Unaided Recognized", pct(v["Private Unaided Recognized"])) : ""; } }; },
  table: (ctx) => ({ head: ["Device", ...DMG], rows: DEV.map(([k, l]) => [l, ...DMG.map((m) => ctx.O[k]?.[m] ?? "")]) }),
  note: () => `${ONLY_NOTE} Functional devices, as the UDISE+ report counts them. Computer for teaching: a functional computer facility used for teaching. Our school-level data has device counts but not whether they work, so it is not used here.`,
};
// labs, gardens and activity rooms (2025-26 report only) join the explorer as measures for India and the states
const LAB_M = (k) => `r26_${k}_pct`;
function addLabs(T) {
  const ny = T.meta.years.length, arr = (x) => { const a = Array(ny).fill(null); a[ny - 1] = x; return a; };
  for (const [pl, O] of Object.entries(T.only || {})) {
    const P = T.states[pl]; if (!P) continue;
    for (const [k] of LAB) {
      const v = O[k]; if (!v) continue;
      if (v.All != null && P.all?.All) P.all.All[LAB_M(k)] = arr(v.All);
      for (const m of MGMT) if (v[m] != null && P.management?.[m]) P.management[m][LAB_M(k)] = arr(v[m]);
    }
  }
}

const findings = [
  // 1 ------------------------------------------------------------------------------------------
  {
    id: "basics", q: "Have the basics reached every school?",
    r26: (ctx) => { const L = BASIC.map((k) => [k, r26of(ctx, "all", "All", sch(k))]).filter(([, r]) => r);
      return L.length ? `In the UDISE+ 2025-26 report, the share of schools in ${esc(ctx.name)} with each basic facility (2024-25 in brackets) is: ${L.map(([k, r]) => `${low(NAME[k])} <b>${pct(r[1])}</b> (${r[0] == null ? "not comparable" : pct(r[0])})`).join(", ")}.` : ""; },
    title: (ctx) => `Schools With Each Basic Facility (% of Schools), ${ctx.name}, 2018-19 to 2024-25`,
    prepare: () => schReady(),
    text(ctx) {
      const e = A(ctx, sch("electricity_func"));
      if (!e) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const g = A(ctx, sch("girls_toilet_func"));
      let t = `<p>Schools in ${esc(ctx.name)} with functional electricity rose from <b>${pct(e[0])}</b> in 2018-19 to <b>${pct(e[6])}</b> in 2024-25, and schools with functional girls toilets went from ${pct(g[0])} to ${pct(g[6])}.`;
      if (ctx.place === "india") {
        let tot = 0, ne = 0, wo = 0, neWo = 0;
        for (const id of stateIds()) { const k = SCH?.[id]?.all?.All?.schools?.[6] || 0, v = ST(id, sch("electricity_func"))?.[6]; if (v == null) continue; tot += k; wo += k * (1 - v); if (NE.includes(id)) { ne += k; neWo += k * (1 - v); } }
        const lo = lowest(sch("electricity_func"));
        t += ` The northeast has ${Math.round((ne / tot) * 100)}% of India's schools but ${Math.round((neWo / wo) * 100)}% of the schools without functional electricity, and the states with the lowest shares are ${andList(lo.map(([id, v]) => `${esc(T.names[id])} (${pct(v)})`))}.</p>`;
      } else {
        const [r, of] = rankOf(ctx.place, sch("electricity_func"));
        t += ` On functional electricity, ${esc(ctx.name)} ranks ${r} of ${of} states and union territories.</p>`;
      }
      return t;
    },
    legend: () => BASIC.map((k) => ({ label: NAME[k], color: BASIC_COL[k] })),
    chart(el, ctx) {
      lineChart(el, { x: YEARS(), fmt: "pct", breakAt: 4, aria: "Schools with each basic facility",
        series: BASIC.map((k) => ({ id: k, label: cap(NAME[k].replace("Functional ", "")), color: BASIC_COL[k], values: noBreak(k, A(ctx, sch(k))) || [] })) });
    },
    mapf: { by: BY_MG, def: "electricity_func", show: BASIC.map((k) => facOpt(k)) },
    table: (ctx) => shareTable(BASIC.map((k) => ({ label: `${NAME[k]}, % of schools`, values: A(ctx, sch(k)) || [] }))),
    note: (ctx) => (ctx.st.tab === "map" ? "Drinking water counts as functional under a new UDISE+ definition in 2024-25." :
      "Drinking water's 2024-25 point is left off the line: UDISE+ changed what counts as functional that year (99.0% for India under the new definition; it is in the table)."),
  },
  // 2 ------------------------------------------------------------------------------------------
  switchFinding({
    id: "digital", q: "Are schools online?",
    key: "v", label: "Facility", options: [["internet_any", "Internet", DIGITAL], ["computer", "Computer facility (from 2022-23)", DIGITAL], ["devices", "Digital devices (2025-26)", DEVICES]],
  }),
  // 3 ------------------------------------------------------------------------------------------
  {
    id: "cwsn", q: "Can Children With Special Needs use their school?",
    r26: (ctx) => { const L = ["ramp", "ramp_handrails", "cwsn_toilet_func"].map((k) => [k, r26of(ctx, "all", "All", sch(k))]).filter(([, r]) => r);
      return L.length ? `In the UDISE+ 2025-26 report, the share of schools in ${esc(ctx.name)} with each (2024-25 in brackets) is: ${L.map(([k, r]) => `${low(NAME[k])} <b>${pct(r[1])}</b> (${pct(r[0])})`).join(", ")}.` : ""; },
    title: (ctx) => `Schools and Children With Special Needs (CWSN) With Each Facility (%), ${ctx.name}, 2024-25`,
    text(ctx) {
      const r = A(ctx, sch("ramp")), t = A(ctx, sch("cwsn_toilet_func")), ct = A(ctx, "cwsn_with_working_cwsn_toilet_pct"), cr = A(ctx, "cwsn_with_ramp_pct"), ce = A(ctx, "cwsn_with_special_educator_pct");
      if (!r || !t) return `<p>No data for ${esc(ctx.name)}.</p>`;
      return `<p>In ${esc(ctx.name)}, ${pct(r[6])} of schools have a ramp, but only <b>${pct(t[6])}</b> have a functional CWSN-friendly toilet in 2024-25, against ${pct(t[0])} in 2018-19.`
        + (ct?.[6] != null ? ` Seen from the children, ${pct(cr?.[6])} of Children With Special Needs (CWSN) study in a school with a ramp, <b>${pct(ct[6])}</b> in one with a functional CWSN-friendly toilet and ${pct(ce?.[6])} in one with a special educator.` : "") + `</p>`;
    },
    legend: () => [{ label: "% of schools", color: "#1f5fbf" }, { label: "% of CWSN enrolled in such schools", color: COLORS.chartOrange }],
    chart(el, ctx) {
      const R = [["ramp", "cwsn_with_ramp_pct"], ["ramp_handrails", "cwsn_with_ramp_handrails_pct"], ["cwsn_toilet_func", "cwsn_with_working_cwsn_toilet_pct"], ["special_educator", "cwsn_with_special_educator_pct"]];
      changeBars(el, { fmt: "pct", keys: [{ label: "% of schools", color: "#1f5fbf" }, { label: "% of CWSN", color: COLORS.chartOrange }], aria: "Accessibility: schools and CWSN",
        rows: R.map(([k, c]) => ({ label: NAME[k], values: [A(ctx, sch(k))?.[6] ?? null, A(ctx, c)?.[6] ?? null] })) });
    },
    mapf: { by: BY_MG, def: "cwsn_toilet_func", show: [facOpt("ramp"), facOpt("ramp_handrails"), facOpt("cwsn_toilet_func"), facOpt("special_educator", { from: 4 }),
      { id: "cwsn-kids", label: "CWSN in schools with a functional CWSN toilet", fmt: "pct", from: 4, legend: "% of CWSN",
        title: (y, bl, b) => `Children With Special Needs in Schools With a Functional CWSN-Friendly Toilet (%${ofWhom(bl, b)}), ${y}, by State`,
        value: (pl, i, b) => stateAt(pl, b, "cwsn_with_working_cwsn_toilet_pct", i) }] },
    table: (ctx) => shareTable([["ramp", "% of schools with a ramp"], ["ramp_handrails", "% with a ramp with handrails"], ["cwsn_toilet_func", "% with a functional CWSN-friendly toilet"], ["special_educator", "% with a special educator"]]
      .map(([k, l]) => ({ label: l, values: A(ctx, sch(k)) || [] }))
      .concat([["cwsn_with_ramp_pct", "% of CWSN in schools with a ramp"], ["cwsn_with_working_cwsn_toilet_pct", "% of CWSN in schools with a functional CWSN-friendly toilet"], ["cwsn_with_special_educator_pct", "% of CWSN in schools with a special educator"]]
        .map(([m, l]) => ({ label: l, values: A(ctx, m) || [] })))),
    note: () => "CWSN: Children With Special Needs, as recorded in UDISE+. Special educator is recorded from 2022-23. Who the CWSN are and where they leave the record is on the <a href=\"enrolment.html#f-cwsn\">Enrolment</a> page.",
  },
  // 4 ------------------------------------------------------------------------------------------
  {
    id: "management", q: "Do Government or private schools have more, at the same level?", defaults: { lv: "all" },
    title: (ctx) => `Schools With Each Facility, Government and Private Unaided Recognized (% of Schools), ${LEVELS[ctx.st.lv][0]}, ${ctx.name}, 2024-25`,
    controls: [{ key: "lv", label: "Schools", options: Object.entries(LEVELS).map(([k, [l]]) => [k, l]) }],
    prepare: (ctx) => pairsFor(ctx.place),
    text(ctx) {
      const lv = ctx.st.lv;
      const d = FAC.map(([k, l]) => ({ l, g: mgmtShare(ctx, "Government", k, lv), p: mgmtShare(ctx, "Private Unaided Recognized", k, lv) })).filter((x) => x.g != null && x.p != null);
      if (!d.length) return `<p>Too few schools of one of the two Managements at this level in ${esc(ctx.name)}.</p>`;
      const gov = d.filter((x) => x.g - x.p >= 0.05).sort((a, b) => (b.g - b.p) - (a.g - a.p)), pri = d.filter((x) => x.p - x.g >= 0.05).sort((a, b) => (b.p - b.g) - (a.p - a.g));
      const say = (xs, a, b) => andList(xs.slice(0, 3).map((x) => `${low(x.l)} (${pct(x[a])} against ${pct(x[b])})`));
      let t = `<p>${lv === "all" ? `Across all schools in ${esc(ctx.name)}` : `Among ${LEVELS[lv][0]} schools in ${esc(ctx.name)}`}, `
        + (gov.length ? `Government schools are ahead on ${say(gov, "g", "p")}` : "Government schools are not ahead by five points or more on any facility")
        + (pri.length ? `, while Private Unaided Recognized schools are ahead on ${say(pri, "p", "g")}.` : ", while Private Unaided Recognized schools are not ahead by five points or more on any facility.");
      if (lv === "all") t += ` Government schools are more often small primary schools and private schools more often teach up to Class 10 or 12, so pick a level above to compare schools that teach the same classes.${ctx.place === "india" ? " Among Primary only schools, the private lead on internet shrinks to about six points." : ""}`;
      t += `</p>`;
      return t;
    },
    legend: () => [{ label: "Government", color: COLORS.management.Government }, { label: "Private Unaided Recognized", color: COLORS.management["Private Unaided Recognized"] }],
    chart(el, ctx) {
      const lv = ctx.st.lv;
      changeBars(el, { fmt: "pct", keys: [{ label: "Government", color: COLORS.management.Government }, { label: "Private Unaided Recognized", color: COLORS.management["Private Unaided Recognized"] }],
        aria: "Facilities, Government and private schools", rows: FAC.map(([k, l]) => ({ label: l, values: [mgmtShare(ctx, "Government", k, lv), mgmtShare(ctx, "Private Unaided Recognized", k, lv)] })) });
    },
    table: (ctx) => ({ head: ["Facility", ...MGMT.map((m) => `${m}, % of schools`)], rows: FAC.map(([k, l]) => [l, ...MGMT.map((m) => { const v = mgmtShare(ctx, m, k, ctx.st.lv); return v == null ? "" : +v.toFixed(4); })]) }),
    note: (ctx) => `2024-25. Shares at a level are weighted by the number of schools in each UDISE+ School Category${ctx.st.lv === "s" ? " (Secondary and Higher Secondary join seven categories, from Classes 1-10 to Classes 11-12 only)" : ""}; a Management with fewer than 100 schools at the level is left out. Government Aided and Others are in the table.`
      + (ctx.place === "india" ? ` Others (recognised madrasas and unrecognised schools) trail on almost every facility.` : "") + " No map: the explorer maps any facility for any Management.",
  },
  // 5 ------------------------------------------------------------------------------------------
  {
    id: "groups", q: "Do some children's schools have less?", defaults: { fac: "internet_any" },
    title: (ctx) => `Children in Schools With ${NAME[ctx.st.fac]}, by Group (% of the Group's Enrolment), ${ctx.name}, 2022-23 and 2024-25`,
    controls: [{ key: "fac", label: "Facility", options: [["internet_any", "Internet"], ["computer", "Computer facility"], ["electricity_func", "Electricity"], ["library_any", "Library"], ["playground_any", "Playground"]] }],
    prepare: () => kidsReady(),
    rowsOf(ctx) {
      const m = kid(ctx.st.fac);
      return SECTIONS.map(([sec, gs]) => [sec, gs.map((g) => {
        const k = KIDS?.[ctx.place]?.[LENS_OF[g]]?.[g]?.children?.[6], v = A(ctx, m, LENS_OF[g], g), ok = k >= 1000 && v;
        return { g, a: ok ? v[4] : null, b: ok ? v[6] : null, k };
      })]);
    },
    text(ctx) {
      const allv = A(ctx, kid(ctx.st.fac))?.[6];
      if (allv == null) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const rows = this.rowsOf(ctx).flatMap(([, r]) => r).filter((r) => r.b != null);
      const below = rows.filter((r) => r.b < allv - 0.02).sort((a, b) => a.b - b.b), above = rows.filter((r) => r.b > allv + 0.02).sort((a, b) => b.b - a.b);
      const lab = (g) => (["Girls", "Boys"].includes(g) ? g.toLowerCase() : g === "CWSN" ? "CWSN" : `${g} children`);
      return `<p>In ${esc(ctx.name)}, <b>${pct(allv)}</b> of all children studied in a school with ${low(NAME[ctx.st.fac])} in 2024-25.`
        + (below.length ? ` The share is lower for ${andList(below.map((r) => `${lab(r.g)} (${pct(r.b)})`))}` : " No group is more than two points below that")
        + (above.length ? ` and higher for ${andList(above.map((r) => `${lab(r.g)} (${pct(r.b)})`))}` : "") + `.`
        + ` Part of a gap comes from where a group lives, since groups that live mostly in rural areas or in states with fewer facilities have less; the explorer shows each group by state and district.</p>`;
    },
    legend: () => [{ label: "2022-23", color: "#fff", hollow: true }, { label: "2024-25", color: "#1f5fbf" }, { label: "All children, 2024-25", color: "#14161c", dash: true }],
    chart(el, ctx) {
      const rows = this.rowsOf(ctx).flatMap(([sec, rs]) => [...(sec ? [{ section: sec }] : []), ...rs.map((r) => ({ label: r.g, a: r.a, b: r.b, note: r.k == null ? "No data" : "Fewer than 1,000 children",
        extra: r.k != null ? row("Children, 2024-25", n(r.k)) : "" }))]);
      dumbbell(el, { rows, fmt: "pct", aLabel: "2022-23", bLabel: "2024-25", labelW: 80, ref: { value: A(ctx, kid(ctx.st.fac))?.[6], label: "All children" }, aria: "Children in schools with the facility, by group" });
    },
    table: (ctx) => ({ head: ["Group", "2022-23", "2023-24", "2024-25"], rows: this_rows(ctx) }),
    note: () => "Share of each group's enrolment in schools that have the facility. 2022-23 to 2024-25 only: children's groups are counted child by child from 2022-23. Groups with fewer than 1,000 children in the place are left out.",
  },
];
// the groups table reads the same rows as its chart
function this_rows(ctx) {
  const m = kid(ctx.st.fac);
  return SECTIONS.flatMap(([, gs]) => gs.map((g) => { const v = A(ctx, m, LENS_OF[g], g); return [g, ...(v ? v.slice(4).map((x) => (x == null ? "" : +x.toFixed(4))) : ["", "", ""])]; }));
}

initTopic({
  topic: "infrastructure", extra: null, opening: HAVE, findings, ready: addLabs,
  // old links to findings that were merged or left this page
  redirect: { devices: { to: "digital", st: { v: "devices" } }, medical: { explore: ["time", sch("medical"), "management", "Government"] },
    green: { explore: ["rank", "schools_with_solar_pct", "management", "Government"] }, water: { explore: ["rank", "water_source_tap_pct", "management", "Government"] },
    labs: { explore: ["rank", LAB_M("science_lab"), "management", "Government"] } },
  explorer: {
    topic: "infrastructure", title: "Explore Infrastructure", baseLabel: "children", countKey: "n", distBase: "enrolment", groupTopic: "children",
    minBase: 5000, minGroup: 1000,
    lede: "Every facility UDISE+ records, as a share of schools and as a share of children enrolled in such schools, by every school lens, for India, any state or any district. Children's groups use the “% of children” measures. “Only” narrows to one kind of school first (two at once).",
    measures: [
      ...FAC.map(([k, l]) => ({ id: sch(k), label: `${l}, % of schools`, fmt: "pct" })),
      ...FAC.map(([k, l]) => ({ id: kid(k), label: `${l}, % of children`, fmt: "pct" })),
      { id: "girls_with_working_girls_toilet_pct", label: "Girls in schools with a functional girls toilet, %", fmt: "pct" },
      { id: "cwsn_with_working_cwsn_toilet_pct", label: "CWSN in schools with a functional CWSN-friendly toilet, %", fmt: "pct" },
      { id: "cwsn_with_special_educator_pct", label: "CWSN in schools with a special educator, %", fmt: "pct" },
      { id: "schools_with_solar_pct", label: "Solar panels, % of schools", fmt: "pct" },
      { id: "schools_with_rainwater_func_pct", label: "Functional rainwater harvesting, % of schools", fmt: "pct" },
      { id: "water_source_tap_pct", label: "Tap water the main drinking-water source, % of schools with drinking water", fmt: "pct" },
      { id: "water_source_hand_pump_pct", label: "Hand pump the main drinking-water source, % of schools with drinking water", fmt: "pct" },
      ...LAB.map(([k, l]) => ({ id: LAB_M(k), label: `${l}, % of ${/science|tinkering/.test(k) ? "schools with Secondary classes" : "schools"} (2025-26)`, fmt: "pct", reportOnly: true })),
    ],
    lenses: ["management", "management_detail", "school_category", "location", "medium", "school_type", "minority_managed", "social_group", "minority", "gender", "cwsn"],
    defaults: { measure: sch("internet_any"), lens: "management", value: "Government", lens2: "location", value2: "Rural" },
    mapMeasure: (m) => m,
    from: (lens) => (["social_group", "minority", "gender", "cwsn"].includes(lens) ? 4 : 0),
    blank: () => [],
    // a line starts in the first year its present UDISE+ definition applies
    startAt: (m) => (/computer|special_educator|water_source|library|playground/.test(m) ? 4 : null),
    yearNote: (E) => (/^r26_/.test(E.measure) ? "From the UDISE+ 2025-26 report only: India and the States, all schools and by Management. The report gives tinkering labs for all schools together only." : /solar|rainwater|water_source/.test(E.measure) ? "States and India only, all schools and by Management: districts and other lenses are blank." + (/water_source/.test(E.measure) ? " Asked from 2022-23." : "") : /computer|special_educator/.test(E.measure) ? "Recorded from 2022-23, so the line starts in 2022-23." : /water/.test(E.measure) ? "Drinking water: new UDISE+ definition of functional in 2024-25." : /library|playground/.test(E.measure) ? "UDISE+ changed what counts as a library or playground from 2022-23, so the line starts in 2022-23, the first year the present definition applies." : ""),
    colors: { management: COLORS.management, medium: COLORS.medium },
    pairs: [
      { q: "Where more schools have functional electricity, do more have internet?",
        x: { lens: "all", value: "All", m: sch("electricity_func"), label: "Functional electricity, % of schools", say: "schools with electricity" },
        y: { lens: "all", value: "All", m: sch("internet_any"), label: "Internet, % of schools", say: "schools with internet" } },
      { q: "Where private schools are online, are Government schools online too?",
        x: { lens: "management", value: "Private Unaided Recognized", m: sch("internet_any"), label: "Internet, % of Private Unaided Recognized schools", say: "private schools with internet" },
        y: { lens: "management", value: "Government", m: sch("internet_any"), label: "Internet, % of Government schools", say: "Government schools with internet" } },
    ],
  },
});
