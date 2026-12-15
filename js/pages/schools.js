// Schools page: five findings, then the explorer. School Category is in the explorer; pre-primary moved to Enrolment (finding 6).
import { COLORS, fmtCount, esc, MGMT, MEDIUM } from "../core.js";
import { lineChart, barChart, stackRows, dumbbell } from "../charts.js";
import { initTopic, asMore, T, chg, signed, r26of, moreFewer, moved, moreLess, riseFall, andList, YEARS, pct, row, yearTable, flowShort } from "../topic.js";

const n = (v) => fmtCount(v);
const share = (a, b) => (b ? a / b : null);
const S = (ctx, lens, v, m = "schools") => ctx.d?.[lens]?.[v]?.[m] || null;

const SIZE_COL = ["#b4520a", "#ec9a90", "#dfe3ec", "#8fb0e3", "#1f5fbf"];
const flows = () => T.meta.flows;

// ---- map options (each finding's Show menu; the Year menu covers every year with data)
const sumAt = (pl, lens, keys, m, i) => { let t = null; for (const k of keys) { const v = T.states[pl]?.[lens]?.[k]?.[m]?.[i]; if (v != null) t = (t || 0) + v; } return t; };
const schoolsRow = (c) => (c == null ? "" : `<div class="row"><span class="k">Schools</span><span class="v">${n(c)}</span></div>`);
const shareOpt = (id, label, lens, keys, title, more = {}) => ({ id, label, fmt: "pct", legend: `${label} (%)`,
  title: (y) => `${title} (% of Schools), ${y}, by State`,
  value: (pl, i) => sumAt(pl, lens, keys, "share_of_schools", i), extra: (pl, i) => schoolsRow(sumAt(pl, lens, keys, "schools", i)), ...more });
const changeOpt = (id, label, lens, v, what) => ({ id, label, fmt: "pct", diverging: "neutral", from: 1, legend: "Change since 2018-19 (%)",
  title: (y) => `Change in the Number of ${what} (%), 2018-19 to ${y}, by State`,
  value: (pl, i) => { const s = T.states[pl]?.[lens]?.[v]?.schools; return s && s[0] >= 100 && s[i] != null ? chg(s[0], s[i]) : null; },
  extra: (pl, i) => { const s = T.states[pl]?.[lens]?.[v]?.schools; return s && s[i] != null ? `<div class="row"><span class="k">Schools</span><span class="v">${n(s[0])} to ${n(s[i])}</span></div>` : ""; } });
const MG_TITLE = { Government: "Government Schools", "Government Aided": "Government Aided Schools", "Private Unaided Recognized": "Private Unaided Recognized Schools", Others: "Other Schools (Madrasas and Unrecognised)" };
// shown in the More panel of finding 3 (schools that left the register)
const SIZE = {
    id: "size", q: "Are schools getting smaller?", title: (ctx) => `${ctx.st.mg === "Government" ? "Government " : ""}Primary-Only Schools by Number of Children Enrolled, ${ctx.name}, 2022-23 and 2024-25`, defaults: { mg: "Government" },
    controls: [{ key: "mg", label: "Management", options: [["Government", "Government"], ["All", "All managements"]] }],
    text(ctx) {
      const z = T.extra.size[ctx.place]?.[ctx.st.mg];
      if (!z) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const a = z["2022-23"], b = z["2024-25"];
      if (!a) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const who = ctx.st.mg === "Government" ? "Government primary-only schools" : "Primary-only schools";
      return `<p>${who} in ${esc(ctx.name)} had <b>${a.avg}</b> children on average in 2022-23 and <b>${b.avg}</b> in 2024-25. Schools with 20 or fewer children ${moved(a.n[0] + a.n[1], b.n[0] + b.n[1], n)}, and those with more than 100 children ${moved(a.n[4], b.n[4], n)}.</p>`;
    },
    legend: () => T.extra.sizes.map((l, i) => ({ label: l, color: SIZE_COL[i] })),
    chart(el, ctx) {
      const z = T.extra.size[ctx.place]?.[ctx.st.mg];
      stackRows(el, { rows: ["2022-23", "2024-25"].map((y) => ({ label: y, values: z?.[y] ? z[y].n : [] })), rowH: 40, unit: "Schools",
        keys: T.extra.sizes.map((l, i) => ({ id: l, label: `Enrolment ${l}`, color: SIZE_COL[i] })), aria: "Primary-only schools by enrolment" });
    },
    table: (ctx) => { const z = T.extra.size[ctx.place]?.[ctx.st.mg]; return { head: ["", ...T.extra.sizes, "Average enrolment"], rows: z?.["2022-23"] ? ["2022-23", "2024-25"].map((y) => [y, ...z[y].n, z[y].avg]) : [] }; },
    note: () => "Primary-only schools (classes 1-5), by the number of children enrolled. The comparison starts in 2022-23, when UDISE+ began counting children one by one, because enrolment before and after that change is not comparable.",
  };

const findings = [
  // 1 ------------------------------------------------------------------------------------------
  {
    id: "count", q: "How many schools does India have, and is the number falling?",
    r26: (ctx) => { const r = r26of(ctx, "all", "All", "schools"); return r ? `The UDISE+ 2025-26 report counts <b>${n(r[1])}</b> schools in ${esc(ctx.name)}, ${moreFewer(r[0], r[1], n)} in 2024-25.` : ""; }, title: (ctx) => `Number of Schools, ${ctx.name}, 2018-19 to 2024-25`,
    text(ctx) {
      const s = S(ctx, "all", "All");
      if (!s) return `<p>No data for ${esc(ctx.name)}.</p>`;
      let wi = 0, wv = 0;
      for (let i = 1; i < 7; i++) if (s[i] - s[i - 1] < wv) { wv = s[i] - s[i - 1]; wi = i; }
      return `<p>${esc(ctx.name)} had <b>${n(s[0])}</b> schools in 2018-19 and <b>${n(s[6])}</b> in 2024-25, ${riseFall(s[6] - s[0], chg(s[0], s[6]), n)}.`
        + (wv < 0 ? ` The biggest one-year fall came between ${YEARS()[wi - 1]} and ${YEARS()[wi]}, when the count dropped by ${n(-wv)}.` : "") + `</p>`;
    },
    chart(el, ctx) { const s = [{ id: "all", label: "All schools", color: COLORS.management.Government, values: S(ctx, "all", "All") || [] }]; lineChart(el, { x: YEARS(), series: s, fmt: "count", breakAt: 4, aria: "Number of schools" }); },
    mapf: { show: [changeOpt("All", "All schools", "all", "All", "Schools"), ...MGMT.map((m) => changeOpt(m, MG_TITLE[m], "management", m, MG_TITLE[m]))] },
    table: (ctx) => yearTable([{ label: "Number of schools", values: S(ctx, "all", "All") || [] }]),
    note: () => "From 2022-23 UDISE+ collects data child by child; the dashed line marks this reporting change.",
  },
  // 2 ------------------------------------------------------------------------------------------
  {
    id: "management", q: "Who runs India's schools?",
    r26: (ctx) => { const g = r26of(ctx, "management", "Government", "schools"), p = r26of(ctx, "management", "Private Unaided Recognized", "schools");
      return g && p ? `The UDISE+ 2025-26 report counts <b>${n(g[1])}</b> Government schools in ${esc(ctx.name)} (${signed(g[1] - g[0])} on 2024-25) and <b>${n(p[1])}</b> Private Unaided Recognized schools (${signed(p[1] - p[0])}).` : ""; }, title: (ctx) => `Number of Schools by Management, ${ctx.name}, 2018-19 to 2024-25`,
    text(ctx) {
      const parts = MGMT.map((k) => { const s = S(ctx, "management", k); if (!s) return null; const d = s[6] - s[0];
        return `${k === "Others" ? "other" : k} schools ${d === 0 ? "stayed the same" : `${d > 0 ? "rose" : "fell"} by ${n(Math.abs(d))}`}`; }).filter(Boolean);
      const pv = S(ctx, "management", "Private Unaided Recognized", "share_of_schools");
      return `<p>Between 2018-19 and 2024-25, ${esc(andList(parts))}.`
        + (pv ? ` Private Unaided Recognized schools are now <b>${pct(pv[6])}</b> of all schools in ${esc(ctx.name)}, ${pv[6] >= pv[0] ? "up" : "down"} from ${pct(pv[0])}.` : "")
        + (ctx.place === "india" ? ` The “others” are recognised madrasas and unrecognised schools, and the unrecognised schools almost halved, from 37,300 to 19,500, as many joined the recognised system and many left the register (more below the chart).` : "") + `</p>`;
    },
    legend: () => MGMT.map((k) => ({ label: k, color: COLORS.management[k] })),
    chart(el, ctx) { lineChart(el, { x: YEARS(), series: MGMT.map((k) => ({ id: k, label: k, color: COLORS.management[k], values: S(ctx, "management", k) || [] })), fmt: "count", breakAt: 4, aria: "Schools by Management" }); },
    mapf: { def: "Private Unaided Recognized", show: MGMT.map((m) => shareOpt(m, MG_TITLE[m], "management", [m], MG_TITLE[m])) },
    table: (ctx) => yearTable(MGMT.map((k) => ({ label: k, values: S(ctx, "management", k) || [] }))),
    moreTitle: "madrasas and unrecognised schools",
    more(el, ctx) {
      const U = T.extra.unrecognised, F = T.extra.unrecognised_fate;
      const kinds = Object.keys(U);
      el.innerHTML = `<p>In India, the UDISE+ category “Others” joins two different kinds of school, <b>recognised madrasas</b> and <b>unrecognised schools</b>, and the chart counts each kind separately.</p>
        <div class="chart" data-c="u"></div>
        <p class="note">Number of schools by kind. “Madrasa, aided” appears only from 2022-23: these schools were counted as Government Aided before, so it is a change of code, not new madrasas.</p>
        <h3>What Happened to the Unrecognised Schools of 2018-19, by 2024-25 (Number of Schools)</h3>
        <div class="scroll-x"><table class="plain"><thead><tr><th></th><th>Still unrecognised</th><th>Now recognised</th><th>Not in the register</th></tr></thead><tbody>
        ${Object.entries(F).map(([k, v]) => { const rec = Object.entries(v).filter(([g]) => !["Unrecognised", "not in 2024-25"].includes(g)).reduce((a, [, x]) => a + x, 0);
          return `<tr><td>${esc(k)}</td><td>${n(v.Unrecognised || 0)}</td><td>${n(rec)}</td><td>${n(v["not in 2024-25"] || 0)}</td></tr>`; }).join("")}
        </tbody></table></div>
        <p>Recognised unaided madrasas number about 18,700, and in 2024-25, 37% of their teachers had no professional qualification, against 3% in State Government schools.</p>
        <p class="note">Government Aided schools are covered on the <a href="teachers.html">Teachers</a> page, where most of their story lies.</p>`;
      const cols = ["#1f5fbf", "#b07d00", "#c62f25", "#8a8a8a"];
      lineChart(el.querySelector('[data-c="u"]'), { x: YEARS(), series: kinds.map((k, j) => ({ id: k, label: k, color: cols[j], values: U[k] })), fmt: "count", breakAt: 4, aria: "Madrasas and unrecognised schools" });
    },
  },
  // 3 ------------------------------------------------------------------------------------------
  {
    id: "closures", q: "Which primary schools left the register?", title: (ctx) => `Number of Schools That Left the Register, by Pair of Years, ${ctx.name}`,
    text(ctx) {
      const g = T.extra.gone[ctx.place];
      if (!g) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const c = T.extra.closures[ctx.place];
      const big = c ? Math.max(...c.primary) : 0, bi = c ? c.primary.indexOf(big) : 0;
      return `<p>Of the <b>${n(g.primary_2018)}</b> primary-only schools ${esc(ctx.name)} had in 2018-19, <b>${n(g.gone)}</b> (${pct(g.pct_gone)}) had left the UDISE+ register by 2024-25, and another ${n(g.higher)} were still in it under a different School Category${ctx.place === "india" ? ", most of them now teaching Upper Primary classes as well" : ""}, so they are counted as having changed category, not as having left. A school leaves the register when it closes, but also when it is merged with another school, is given a new UDISE code, or is an unrecognised school that stopped reporting, so not every school that left has closed.`
        + (c && big ? ` The most primary schools, ${n(big)}, left the register between ${flows()[bi].replace(" to ", " and ")}${ctx.place === "india" ? ", most of them in Madhya Pradesh, Uttar Pradesh and Jammu and Kashmir, where schools were merged that year" : ""}.` : "") + `</p>`;
    },
    legend: () => [{ label: "Primary-only schools", color: COLORS.management.Government }, { label: "Other schools", color: "#b9bdc7" }],
    chart(el, ctx) {
      const c = T.extra.closures[ctx.place] || { primary: [], all: [] };
      barChart(el, { x: flows(), xShort: flowShort, fmt: "count", aria: "Schools that left the register each year",
        series: [{ id: "p", label: "Primary-only schools", color: COLORS.management.Government, values: c.primary }, { id: "o", label: "Other schools", color: "#b9bdc7", values: c.all.map((v, i) => v - c.primary[i]) }],
        marks: { 3: "This pair of years crosses the 2022-23 reporting change." } });
    },
    map: () => ({ title: "Primary-Only Schools of 2018-19 Not in the Register in 2024-25 (%), by State", label: "Not in the register (%)", fmt: "pct",
      value: (id) => T.extra.gone[id]?.pct_gone ?? null, extra: (id) => { const g = T.extra.gone[id]; return g ? `<div class="row"><span class="k">Primary-only schools, 2018-19</span><span class="v">${n(g.primary_2018)}</span></div>` : ""; } }),
    table: (ctx) => { const c = T.extra.closures[ctx.place] || { primary: [], all: [] }; return { head: ["", ...flows()], rows: [["Primary-only schools", ...c.primary], ["All schools", ...c.all]] }; },
    moreTitle: "are the schools that remain getting smaller?", more: asMore(SIZE),
    note: () => "A school is counted here when its UDISE code is in the register one year and not the next. Leaving the register can mean a closure, a merger with another school, a new UDISE code, or an unrecognised school that stopped reporting. A 2018-19 primary-only school whose UDISE code is still in the 2024-25 register under another School Category is counted as having changed category, not as having left. Each bar is a pair of years.",
  },
  // 4 ------------------------------------------------------------------------------------------
  {
    id: "location", q: "Rural or urban: where is the number of schools falling?",
    note: () => "A change in rural or urban schools also reflects places reclassified from rural to urban, not only schools leaving the register.", title: (ctx) => `Rural and Urban Schools, ${ctx.name}, 2018-19 and 2024-25`,
    text(ctx) {
      const r = S(ctx, "location", "Rural"), u = S(ctx, "location", "Urban");
      if (!r || !u) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const ra = S(ctx, "location", "Rural", "children_per_school") || [], ua = S(ctx, "location", "Urban", "children_per_school") || [];
      // a place with no rural (or urban) school in a year has no entry for it: that is zero schools, not missing data
      const z = (v) => v ?? 0, avg = (v) => (v == null ? "none" : String(Math.round(v)));
      const none = [[r, "rural"], [u, "urban"]].filter(([a]) => a[6] == null && a[0] != null).map(([, w]) => w);
      const per = (a, b) => (a == null || b == null ? `went from ${avg(a)} to ${avg(b)}` : moved(Math.round(a), Math.round(b)));
      return `<p>Between 2018-19 and 2024-25, rural schools in ${esc(ctx.name)} ${moved(z(r[0]), z(r[6]), n)} (<b>${moreLess(z(r[6]) - z(r[0]), n)}</b>), while urban schools ${moved(z(u[0]), z(u[6]), n)} (<b>${moreLess(z(u[6]) - z(u[0]), n)}</b>).${none.length ? ` No school in ${esc(ctx.name)} was recorded as ${none[0]} in 2024-25.` : ""} Between 2022-23 and 2024-25, the years in which children are counted one by one, average enrolment per school ${per(ra[4], ra[6])} in rural schools and ${per(ua[4], ua[6])} in urban schools.</p>`;
    },
    legend: () => [{ label: "2018-19", color: "#fff", hollow: true }, { label: "2024-25", color: COLORS.management.Government }],
    chart(el, ctx) {
      el.innerHTML = `<p class="sub">Number of schools, 2018-19 and 2024-25</p><div data-c="a"></div><p class="sub">Average enrolment per school, 2022-23 and 2024-25</p><div data-c="b"></div>`;
      const row = (m, i) => ["Rural", "Urban"].map((l) => { const s = S(ctx, "location", l, m); return { label: l, a: s?.[i], b: s?.[6] }; });
      dumbbell(el.querySelector('[data-c="a"]'), { rows: row("schools", 0), aLabel: "2018-19", bLabel: "2024-25", fmt: "count", aria: "Rural and urban schools, 2018-19 and 2024-25" });
      dumbbell(el.querySelector('[data-c="b"]'), { rows: row("children_per_school", 4), aLabel: "2022-23", bLabel: "2024-25", fmt: "ratio", aria: "Average enrolment per school, 2022-23 and 2024-25" });
    },
    mapf: { show: [changeOpt("Rural", "Change in rural schools", "location", "Rural", "Rural Schools"), changeOpt("Urban", "Change in urban schools", "location", "Urban", "Urban Schools"),
      shareOpt("rural-share", "Rural schools, % of schools", "location", ["Rural"], "Rural Schools")] },
    table: (ctx) => yearTable([["Rural", "schools"], ["Urban", "schools"], ["Rural", "children_per_school"], ["Urban", "children_per_school"]]
      .map(([l, m]) => ({ label: `${l}, ${m === "schools" ? "schools" : "average enrolment"}`, values: S(ctx, "location", l, m) || [] }))),
  },
  // 5 ------------------------------------------------------------------------------------------
  {
    id: "medium", q: "In which Medium of Instruction do schools teach?", title: (ctx) => `Number of Schools by Medium of Instruction, ${ctx.name}, 2018-19 to 2024-25`,
    text(ctx) {
      const e = S(ctx, "medium", "English"), h = S(ctx, "medium", "Hindi"), es = S(ctx, "medium", "English", "share_of_schools");
      if (!e) return `<p>No data for ${esc(ctx.name)}.</p>`;
      let t = `<p>Between 2018-19 and 2024-25, schools in ${esc(ctx.name)} with English as the first medium ${moved(e[0], e[6], n)} (<b>${moreLess(e[6] - e[0], n)}</b>)`;
      if (h && h[0] > 1000) t += `, while Hindi-medium schools ${moved(h[0], h[6], n)} (<b>${moreLess(h[6] - h[0], n)}</b>)`;
      t += `.`;
      const last = es?.[6] != null ? 6 : 5;
      if (es?.[last] != null) t += ` In ${YEARS()[last]}, English-medium schools were ${pct(es[last])} of the schools that reported a medium.`;
      if (ctx.place === "india") {
        // West Bengal reported almost no medium in 2024-25, so language changes are counted outside West Bengal
        const L = ctx.d.medium_language, W = T.states["west-bengal"]?.medium_language || {};
        const ex = (k, i) => (L[k].schools[i] || 0) - (W[k]?.schools?.[i] || 0);
        const falls = Object.keys(L).filter((k) => !["English", "Hindi", "Not reported"].includes(k)).map((k) => [k, ex(k, 6) - ex(k, 0)]).sort((a, b) => a[1] - b[1]).slice(0, 3);
        t += ` Outside West Bengal, the other Indian languages that lost the most schools are ${andList(falls.map(([k, v]) => `${k} (${moreLess(v, n)})`))}.`;
      }
      return t + `</p>`;
    },
    legend: () => MEDIUM.map((k) => ({ label: k, color: COLORS.medium[k] })),
    chart(el, ctx) { lineChart(el, { x: YEARS(), series: MEDIUM.map((k) => ({ id: k, label: k, color: COLORS.medium[k], values: S(ctx, "medium", k) || [] })), fmt: "count", breakAt: 4, aria: "Schools by Medium of Instruction" }); },
    mapf: { def: "English", show: MEDIUM.map((m) => shareOpt(m, `${m} as first medium`, "medium", [m], `Schools With ${m} as First Medium`,
      { missing: "Not reported", note: (pl, i) => (pl === "west-bengal" && i === 6 ? "Most West Bengal schools reported no medium in 2024-25." : "") })) },
    table: (ctx) => yearTable(MEDIUM.map((k) => ({ label: k, values: S(ctx, "medium", k) || [] }))),
    note: () => "Medium is the school's first medium. West Bengal reported almost no medium in 2024-25, so its schools are left out of the shares for that year.",
    moreTitle: "first medium or any medium",
    more(el) {
      const E = T.extra.english;
      el.innerHTML = `<p>Many schools in India teach in two mediums, so counting a school as English medium when English is <b>any</b> of its mediums gives a much larger share of enrolment than counting the first medium only.</p>
        <div class="legend">${[["Any medium, all schools", "#c62f25"], ["First medium, all schools", "#c62f25", 1], ["Any medium, State Government", "#1f5fbf"], ["First medium, State Government", "#1f5fbf", 1]].map(([l, c, d]) => `<span class="key${d ? " dash" : ""}"><span class="sw" style="background:${c}"></span>${esc(l)}</span>`).join("")}</div>
        <div class="chart" data-c="e"></div>
        <p class="note">Share of children in schools with English as a medium, leaving out West Bengal (no medium reported in 2024-25).</p>
        <p>Of the 40,100 schools whose first medium became English between 2018-19 and 2024-25, about 20,500 already had English as a second medium: only the order changed. In Tamil Nadu, half of about 9,500 bilingual State Government schools began listing English first in 2020-21. The rest, about 19,500 schools, are new to English, led by State Government schools in Andhra Pradesh, Uttar Pradesh, Telangana and Rajasthan.</p>
        <p class="note">More on the language shift, by children's groups, is on the <a href="enrolment.html">Enrolment</a> page.</p>`;
      lineChart(el.querySelector('[data-c="e"]'), { x: YEARS(), fmt: "pct", breakAt: 4, split: true, aria: "English as first or any medium",
        series: [{ id: "a", label: "Any, all schools", color: "#c62f25", values: E.any }, { id: "f", label: "First, all schools", color: "#c62f25", dash: true, values: E.first },
                 { id: "ag", label: "Any, State Govt", color: "#1f5fbf", values: E.any_state_govt }, { id: "fg", label: "First, State Govt", color: "#1f5fbf", dash: true, values: E.first_state_govt }] });
    },
  },

];

initTopic({
  topic: "schools", extra: "f/schools.json", findings,
  // old links to findings that left this page
  redirect: { category: { explore: ["groups", "share_of_schools", "school_category"] }, size: { to: "closures" }, preschool: { page: "enrolment.html", f: "preschool" } },
  explorer: {
    topic: "schools", title: "Explore Schools", baseLabel: "schools", countKey: "schools",
    lede: "Every school lens UDISE+ records, for India, any state or any district. Pick a measure, a way to compare and a view. “Only” narrows to one kind of school first (two at once).",
    measures: [{ id: "schools", label: "Number of schools", fmt: "count" }, { id: "share_of_schools", label: "Share of schools", fmt: "pct", share: true },
      { id: "primary_with_pre_primary_pct", label: "Pre-primary classes, % of schools with a primary section", fmt: "pct" },
      { id: "primary_with_anganwadi_pct", label: "Anganwadi in the campus, % of schools with a primary section", fmt: "pct" }],
    yearNote: (E) => (/^primary_with/.test(E.measure) ? "States and India only, all schools and by Management: districts and other lenses are blank." : ""),
    lenses: ["management", "school_category", "location", "medium", "medium_language", "school_type", "minority_managed", "management_detail"],
    defaults: { measure: "share_of_schools", lens: "management", value: "Private Unaided Recognized", lens2: "medium", value2: "English" },
    // "Two measures": only pairs with a reason to expect a link, each with its question. Never two shares that add up to 100%.
    pairs: [
      { q: "Where more schools are private, are more schools English medium?", x: { lens: "management", value: "Private Unaided Recognized", m: "share_of_schools", label: "Private Unaided Recognized, % of schools", say: "private schools" },
        y: { lens: "medium", value: "English", m: "share_of_schools", label: "English medium, % of schools", say: "English-medium schools" } },
      { q: "Do more urban places have more private schools?", x: { lens: "location", value: "Urban", m: "share_of_schools", label: "Urban schools, % of schools", say: "urban schools" },
        y: { lens: "management", value: "Private Unaided Recognized", m: "share_of_schools", label: "Private Unaided Recognized, % of schools", say: "private schools" } },
    ],
    mapMeasure: (m) => (/^primary_with/.test(m) ? m : "share_of_schools"),
    colors: { management: COLORS.management, medium: COLORS.medium },
  },
});
