// Progression page: five findings, then the explorer. 1 dropout by level (retention, from the 2025-26 report, in its More),
// 2 the class where children leave or repeat, 3 how far a Class 1 child gets (the big breaks in its More), 4 girls and boys, or groups
// of children, 5 where Class 10 dropout is highest.
// Two kinds of rate, named honestly: Dropout, Promotion and Repetition Rate (UDISE+ method, repetition-adjusted) exist for all
// children, girls and boys; for Social Category, minorities and CWSN only the apparent rate exists ("continue to the next
// class, apparent") and it is never called a Dropout Rate. A rate is a pair of years; the pair 2021-22 -> 2022-23 crosses the
// 2022-23 reporting change and is never compared.
import { COLORS, esc, load, word, ONLY_NOTE, DROP_NOTE, KID_GROUPS } from "../core.js";
import { lineChart, barChart, dumbbell, rankBars, changeBars } from "../charts.js";
import { initTopic, switchFinding, asMore, T, r26of, rep24, andList, pct, row, flowShort, LENS_OF, ST } from "../topic.js";

const LEVELS = [["p", "Primary"], ["up", "Upper Primary"], ["s", "Secondary"]];
// children's groups: the site's one list (core.js KID_GROUPS), General last, in one run with no section headings
const SECTIONS = [["", [...KID_GROUPS, "General"]]];
// states where Classes 11-12 sit mostly in standalone colleges: their Class 10 -> 11 figures are flagged
const STANDALONE = ["goa", "mizoram", "andhra-pradesh", "odisha", "telangana", "karnataka", "meghalaya", "maharashtra", "jharkhand", "assam", "manipur"];
// flow indices: 2023-24 -> 2024-25, 2022-23 -> 2023-24, the crossing flow. Rates are built from enrolment, so a rate is compared
// only with another pair on the same side of the 2022-23 reporting change: the comparison pair is 2022-23 -> 2023-24
const LAST = 5, EARLY = 4, BREAK = 3;
const FLOWS = () => T.meta.flows;
const fl = (i) => FLOWS()[i];
// a negative rate is not real: more children turned up the next year than could come from this class (late entrants, children from
// outside the register, or reporting). Slightly negative reads "about 0"; clearly negative cannot be measured
const rate = (v) => (v == null ? "–" : v < -0.005 ? "below zero (not measurable)" : v < 0.0005 ? "about 0" : pct(v));
// the pair compared with the latest: 2022-23 -> 2023-24, the first pair after the reporting change
const early = () => EARLY;
const readable = (v) => v != null && v >= 0.0005;
// a rate as the UDISE+ report prints it: it shows a rate below zero as 0
const rpt = (v) => (v == null ? "–" : v === 0 ? "0% (the report shows rates below zero as 0)" : pct(v));
// a group's apparent rates are too unstable for a reach figure when any class from 1 to 9 grows or shrinks by more than 40% in a year
const steady = (get, i) => { for (let c = 1; c <= 9; c++) { const p = get(`continue_c${c}`)?.[i]; if (p == null || p < 0.6 || p > 1.4) return false; } return true; };
const M = (ctx, m, lens = "all", v = "All") => ctx.d?.[lens]?.[v]?.[m] || null;
const flowTable = (series) => ({ head: ["", ...FLOWS()], rows: series.map((s) => [s.label, ...s.values.map((v, i) => (v == null || i === BREAK ? "" : +v.toFixed(4)))]) });
const GHOST = { index: BREAK, note: "Crosses the 2022-23 reporting change: not comparable" };
// children per 1,000 in Class 1 who reach each class, if every class continues at the apparent rate of flow i
function reachSteps(get, i) {
  const out = [1000];
  for (let c = 1; c <= 11; c++) { const p = get(`continue_c${c}`)?.[i]; if (p == null) return null; out.push(out[c - 1] * Math.min(p, 1)); }
  return out.map(Math.round);
}
const CLASSES = Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`);
const DIST = {};
const distReady = (place) => (place === "india" || place in DIST ? null : load(`t/progression/d/${place}.json`).then((d) => (DIST[place] = d.districts)).catch(() => (DIST[place] = null)));

const RLV = [["p", "Primary (1-5)"], ["el", "Elementary (1-8)"], ["s", "Secondary (1-10)"], ["hs", "Higher Secondary (1-12)"]];
// ---- map options: the Show menu, a Schools menu (all schools or one Management) and a Year menu (topic.js mapf)
const BY_KIDS = { label: "Children", def: "All", options: [["All", "All children"], ...[...KID_GROUPS, "General"].map((g) => [g, g])] };
// the flow that crosses the 2022-23 reporting change is not comparable: never mapped
const kAt = (pl, b, m, i) => { if (i === BREAK) return null; const l = !b || b === "All" ? ["all", "All"] : [LENS_OF[b], b]; return T.states[pl]?.[l[0]]?.[l[1]]?.[m]?.[i] ?? null; };
// Dropout, Repetition and Transition Rates need repeaters, which UDISE+ gives by gender only; other groups have the apparent reach
const BY_SEX = { label: "Children", def: "All", options: [["All", "All children"], ["Girls", "Girls"], ["Boys", "Boys"]] };
const ofKids = (bl, b) => (!b || b === "All" ? "" : `, ${bl}${["Girls", "Boys"].includes(b) ? "" : " Children"}`);
const LV_NAME = { p: "Primary", up: "Upper Primary", s: "Secondary" };
// Bihar's rates around Classes 5 to 9 for the two pairs of years after 2022-23 fall far outside every other state (Class 8 dropout
// 67%, then Class 9 dropout below -70%): a dip in the 2023-24 count, not children leaving and coming back
const BIHAR_RX = /_c[5-9]$|transition_[58]$|dropout_(up|s)$/;
const biharNote = (pl, m) => (pl === "bihar" && BIHAR_RX.test(m) ? "Bihar: rates for 2022-23 to 2023-24 and 2023-24 to 2024-25 swing far outside other states (Class 8 dropout 67%, then Class 9 below zero), which points to a dip in the 2023-24 count. Read with care." : "");
const joinNotes = (...a) => a.filter(Boolean).join(" ");
const rateOpt = (m, label, more = {}) => ({ id: m, label, fmt: "rate", legend: `${label} (%)`,
  title: (y, bl, b) => `${label}${ofKids(bl, b)} (%), ${y}, by State`, value: (pl, i, b) => kAt(pl, b, m, i),
  note: (pl) => joinNotes(/transition_10|_c10|_c11/.test(m) && STANDALONE.includes(pl) ? "Classes 11-12 mostly in standalone colleges: read with care." : "", biharNote(pl, m)), ...more });
const CLASS_OPTS = () => [...Array.from({ length: 11 }, (_, k) => rateOpt(`dropout_c${k + 1}`, `Dropout Rate, Class ${k + 1}`)),
  ...Array.from({ length: 11 }, (_, k) => rateOpt(`repetition_c${k + 1}`, `Repetition Rate, Class ${k + 1}`))];
// shown in the More panels of findings 1 (retention, from the 2025-26 report) and 3 (the big breaks between classes)
const RETENTION = {
  id: "retention", q: "How many children are still in school by Class 10 and Class 12?",
  title: (ctx) => `Retention Rate by Level, Girls and Boys (%), ${ctx.name}, 2025-26`,
  text(ctx) {
    const O = ctx.O, h = O.retention_hs, s = O.retention_s;
    if (!h) return `<p>No data for ${esc(ctx.name)}.</p>`;
    return `<p>The UDISE+ 2025-26 report puts the Retention Rate in ${esc(ctx.name)} at <b>${pct(s.All)}</b> to Class 10 and <b>${pct(h.All)}</b> to Class 12, so of the children who started school together, about ${word(Math.round(h.All * 10))} in 10 are still there in Class 12.`
      + (h.Girls == null || h.Boys == null ? "" : ` ${Math.abs(h.Girls - h.Boys) < 0.01 ? "Girls and boys are about level" : h.Girls > h.Boys ? "Girls stay longer" : "Boys stay longer"}, with ${pct(h.Girls)} of girls retained to Class 12 against ${pct(h.Boys)} of boys.`) + `</p>`;
  },
  legend: () => [{ label: "All children", color: "#1f5fbf" }, { label: "Girls", color: "#c62f25" }, { label: "Boys", color: "#b07d00" }],
  chart(el, ctx) {
    changeBars(el, { fmt: "pct", keys: [{ label: "All children", color: "#1f5fbf" }, { label: "Girls", color: "#c62f25" }, { label: "Boys", color: "#b07d00" }], aria: "Retention Rate by level, 2025-26",
      rows: RLV.map(([k, l]) => { const v = ctx.O[`retention_${k}`] || {}; return { label: l, values: [v.All ?? null, v.Girls ?? null, v.Boys ?? null] }; }) });
  },
  map: () => ({ title: "Retention Rate to Class 12 (%), 2025-26 (UDISE+ report), by State", label: "Retention to Class 12 (%)", fmt: "pct",
    value: (id) => T.only?.[id]?.retention_hs?.All ?? null,
    extra: (id) => { const v = T.only?.[id]?.retention_s?.All; return v == null ? "" : row("To Class 10", pct(v)); } }),
  table: (ctx) => ({ head: ["Level", "All children", "Girls", "Boys"], rows: RLV.map(([k, l]) => { const v = ctx.O[`retention_${k}`] || {}; return [l, v.All ?? "", v.Girls ?? "", v.Boys ?? ""]; }) }),
  note: () => `${ONLY_NOTE} Retention Rate (UDISE+): of the children of a cohort who entered Class 1, the share still enrolled in the last class of the level. The report caps it at 100%. It is a different method from the reach estimate of finding 3, which runs one pair of years forward, so the two do not match.`,
};
const BREAKS = {
  id: "breaks", q: "Where are the big breaks?",
  r26: (ctx) => { const L = [["5", "Class 5 to 6"], ["8", "Class 8 to 9"], ["10", "Class 10 to 11"]].map(([c, l]) => [l, r26of(ctx, "all", "All", `transition_${c}`, true)]).filter(([, r]) => r);
    return L.length ? `In the UDISE+ 2025-26 report, the Transition Rate for ${fl(6)} in ${esc(ctx.name)} is: ${L.map(([l, r]) => `${l} <b>${rpt(r[1])}</b>`).join(", ")}.` : ""; },
  title: (ctx) => `Children Who Move On to the Next Level (%), ${ctx.name}, ${fl(EARLY)} and ${fl(LAST)}`,
  text(ctx) {
    const t5 = M(ctx, "transition_5"), t8 = M(ctx, "transition_8"), t10 = M(ctx, "transition_10");
    if (!t10) return `<p>No data for ${esc(ctx.name)}.</p>`;
    const lost = Math.round((1 - t10[LAST]) * 100);
    return `<p>In ${esc(ctx.name)}, ${pct(t5[LAST])} of Class 5 children moved on to Class 6 between ${fl(LAST).replace(" to ", " and ")}, and ${pct(t8[LAST])} of Class 8 children to Class 9. The biggest break is after Class 10, where <b>${pct(t10[LAST])}</b> moved on to Class 11 (against ${pct(t10[EARLY])} between ${fl(EARLY).replace(" to ", " and ")}), so about ${lost} in 100 did not.</p>`
      + (STANDALONE.includes(ctx.place) ? `<p>In ${esc(ctx.name)}, Classes 11 and 12 are mostly in standalone colleges whose reporting swings from year to year, and children who join an ITI or a polytechnic leave the school register, so read the Class 10 to 11 figure with care.</p>` : "");
  },
  legend: () => [{ label: fl(EARLY), color: "#fff", hollow: true }, { label: fl(LAST), color: "#1f5fbf" }],
  chart(el, ctx) {
    dumbbell(el, { fmt: "pct", aLabel: fl(EARLY), bLabel: fl(LAST), labelW: 120, aria: "Children who move on at each transition",
      rows: [["5", "Class 5 to 6"], ["8", "Class 8 to 9"], ["10", "Class 10 to 11"]].map(([c, l]) => ({ label: l, a: M(ctx, `transition_${c}`)?.[EARLY] ?? null, b: M(ctx, `transition_${c}`)?.[LAST] ?? null })) });
  },
  mapf: { flows: true, by: BY_SEX, def: "transition_10", show: [["5", "6"], ["8", "9"], ["10", "11"]].map(([a, b]) => ({ ...rateOpt(`transition_${a}`, `Children Who Moved On From Class ${a} to Class ${b}`), fmt: "pct" })) },
  table: (ctx) => flowTable([["5", "Class 5 to 6"], ["8", "Class 8 to 9"], ["10", "Class 10 to 11"]].map(([c, l]) => ({ label: l, values: M(ctx, `transition_${c}`) || [] }))),
  note: () => "Promotion Rate of Class 5, 8 and 10 (UDISE+ method): the share of the class promoted to the next class the next year. The two pairs of years after the 2022-23 reporting change are compared, 2022-23 to 2023-24 and 2023-24 to 2024-25, because rates built from enrolment are not compared across the change. " + DROP_NOTE,
};
// finding 4's two views
const GENDER = {
  id: "gender", q: "Do girls or boys leave more?",
  r26: (ctx) => { const g = r26of(ctx, "gender", "Girls", "dropout_s", true), b = r26of(ctx, "gender", "Boys", "dropout_s", true);
    return g && b ? `The UDISE+ 2025-26 report puts the Secondary Dropout Rate for ${fl(6)} in ${esc(ctx.name)} at <b>${rpt(b[1])}</b> for boys and <b>${rpt(g[1])}</b> for girls.` : ""; },
  title: (ctx) => `Dropout Rate by Level, Girls and Boys (%), ${ctx.name}, ${fl(LAST)}`,
  text(ctx) {
    const g = M(ctx, "dropout_s", "gender", "Girls"), b = M(ctx, "dropout_s", "gender", "Boys"), tg = M(ctx, "transition_10", "gender", "Girls"), tb = M(ctx, "transition_10", "gender", "Boys");
    if (!g || !b) return `<p>No data for ${esc(ctx.name)}.</p>`;
    if (!readable(g[LAST]) || !readable(b[LAST])) return `<p>In ${esc(ctx.name)}, the Secondary Dropout Rate for girls (${rate(g[LAST])}) or boys (${rate(b[LAST])}) cannot be read for ${fl(LAST)}, so the two are not compared here.`
      + (tg && tb ? ` From Class 10, ${pct(tg[LAST])} of girls and ${pct(tb[LAST])} of boys moved on to Class 11.` : "") + `</p>`;
    const who = g[LAST] < b[LAST] ? "Boys" : "Girls";
    return `<p>${who} leave Secondary school more in ${esc(ctx.name)}, with a Dropout Rate of ${rate(b[LAST])} for boys and ${rate(g[LAST])} for girls between ${fl(LAST).replace(" to ", " and ")}.`
      + (tg && tb ? ` From Class 10, ${pct(tg[LAST])} of girls and ${pct(tb[LAST])} of boys moved on to Class 11.` : "") + `</p>`;
  },
  legend: () => [{ label: "Girls", color: COLORS.chartOrange }, { label: "Boys", color: "#1f5fbf" }],
  chart(el, ctx) {
    changeBars(el, { fmt: "rate", keys: [{ label: "Girls", color: COLORS.chartOrange }, { label: "Boys", color: "#1f5fbf" }], aria: "Dropout Rate by level, girls and boys",
      rows: LEVELS.map(([k, l]) => ({ label: l, values: ["Girls", "Boys"].map((g) => M(ctx, `dropout_${k}`, "gender", g)?.[LAST] ?? null) })) });
  },
  mapf: { flows: true, def: "transition_10", show: [...Object.entries(LV_NAME).map(([k, l]) => [`dropout_${k}`, `Dropout Rate, ${l}`]), ["transition_10", "Moved On From Class 10 to Class 11"], ["transition_8", "Moved On From Class 8 to Class 9"]].map(([m, l]) => ({
    id: m, label: l, fmt: "pp", diverging: "neutral", legend: "Girls minus boys (pts)",
    title: (y) => `Girls Minus Boys: ${l} (Percentage Points), ${y}, by State`,
    value: (pl, i) => { const g = kAt(pl, "Girls", m, i), b = kAt(pl, "Boys", m, i); return g == null || b == null ? null : g - b; },
    extra: (pl, i) => row("Girls", pct(kAt(pl, "Girls", m, i))) + row("Boys", pct(kAt(pl, "Boys", m, i))),
    note: (pl) => joinNotes(/transition_10/.test(m) && STANDALONE.includes(pl) ? "Classes 11-12 mostly in standalone colleges: read with care." : "", biharNote(pl, m)) })) },
  table: (ctx) => flowTable(LEVELS.flatMap(([k, l]) => ["Girls", "Boys"].map((g) => ({ label: `${l}, ${g}`, values: M(ctx, `dropout_${k}`, "gender", g) || [] })))),
  note: (ctx) => (ctx.st.tab === "map" ? "Above zero: more girls than boys moved on from Class 10 to Class 11." : "Dropout Rate (UDISE+ method), girls and boys. A slightly negative rate is shown as “about 0”. " + DROP_NOTE),
};
const GROUPS_F = {
  id: "groups", q: "Which children get least far?",
  title: (ctx) => `Children Who Reach Class 12, per 1,000 in Class 1 (Apparent), by Group, ${ctx.name}, at ${fl(4)} and ${fl(LAST)} Rates`,
  rowsOf(ctx) {
    return SECTIONS.map(([sec, gs]) => [sec, gs.map((g) => {
      const l = LENS_OF[g], e = M(ctx, "e_c1", l, g)?.[LAST], v = M(ctx, "reach12_app", l, g), get = (m) => M(ctx, m, l, g), ok = e >= 1000 && v;
      const okB = ok && steady(get, LAST), okA = ok && steady(get, 4);
      return { g, e, a: okA ? v[4] : null, b: okB ? v[LAST] : null, c10: okB ? M(ctx, "continue_c10", l, g)?.[LAST] : null, unsteady: ok && !okB };
    })]);
  },
  text(ctx) {
    const all = M(ctx, "reach12_app")?.[LAST];
    if (all == null) return `<p>No data for ${esc(ctx.name)}.</p>`;
    const rows = this.rowsOf(ctx).flatMap(([, r]) => r).filter((r) => r.b != null).sort((a, b) => a.b - b.b);
    const lab = (g) => (["Girls", "Boys"].includes(g) ? g.toLowerCase() : g === "CWSN" ? "CWSN" : `${g} children`);
    const low = rows.filter((r) => r.b < all - 30);
    const uns = this.rowsOf(ctx).flatMap(([, r]) => r).filter((r) => r.unsteady).length;
    if (!rows.length) return `<p>The groups' figures for ${esc(ctx.name)} are left out${uns ? ": enrolment is too unsteady from class to class for a reliable reach figure" : ": too few children in Class 1"}.</p>`;
    return `<p>At ${fl(LAST)} rates, <b>${all}</b> of 1,000 children in Class 1 in ${esc(ctx.name)} would reach Class 12.`
      + (low.length ? ` The figure is lower for ${andList(low.slice(0, 4).map((r) => `${lab(r.g)} (${r.b})`))}.` : " No group is far below that.")
      + (low[0]?.c10 != null ? ` The gap opens most after Class 10, where ${pct(low[0].c10)} of ${lab(low[0].g)} in Class 10 continue to Class 11 (apparent), against ${pct(M(ctx, "continue_c10")?.[LAST])} of all children.` : "") + `</p>`;
  },
  legend: () => [{ label: fl(4), color: "#fff", hollow: true }, { label: fl(LAST), color: "#1f5fbf" }, { label: `All children, ${fl(LAST)}`, color: "#14161c", dash: true }],
  chart(el, ctx) {
    const rows = this.rowsOf(ctx).flatMap(([sec, rs]) => [...(sec ? [{ section: sec }] : []), ...rs.map((r) => ({ label: r.g, a: r.a, b: r.b, note: r.e == null ? "No data" : r.unsteady ? "Enrolment too unsteady from class to class" : "Fewer than 1,000 in Class 1",
      extra: r.c10 != null ? row("Class 10 to 11 (apparent)", pct(r.c10)) : "" }))]);
    dumbbell(el, { rows, fmt: "count", aLabel: fl(4), bLabel: fl(LAST), labelW: 80, ref: { value: M(ctx, "reach12_app")?.[LAST], label: "All children" }, aria: "Reach Class 12 per 1,000 in Class 1, by group" });
  },
  table: (ctx) => ({ head: ["Group", `Reach Class 12 per 1,000, ${fl(4)}`, `Reach Class 12 per 1,000, ${fl(LAST)}`, `Class 10 to 11 (apparent), ${fl(LAST)}`],
    rows: SECTIONS.flatMap(([, gs]) => gs.map((g) => { const l = LENS_OF[g], v = M(ctx, "reach12_app", l, g), c = M(ctx, "continue_c10", l, g)?.[LAST]; return [g, v?.[4] ?? "", v?.[LAST] ?? "", c == null ? "" : +c.toFixed(4)]; })) }),
  note: () => "Apparent rates only: UDISE+ does not record repetition by Social Category, minority or CWSN, so these are not Dropout Rates. Children's groups are counted child by child from 2022-23, so only the two pairs of years after the reporting change are shown. Groups with fewer than 1,000 children in Class 1 are left out, and so is a group whose enrolment in any of Classes 1 to 9 grows or shrinks by more than 40% in a year (a reporting swing, not dropout). CWSN reach rose partly because more children are identified as CWSN in the higher classes.",
};

const findings = [
  // 1 ------------------------------------------------------------------------------------------
  {
    id: "dropout", q: "How many children drop out each year?",
    r26: (ctx) => { const h = ctx.O.retention_hs, s = ctx.O.retention_s, r = r26of(ctx, "all", "All", "dropout_s", true), own = rep24("all", "All", "dropout_s", ctx.place);
      const ret = h?.All != null && s?.All != null ? `The UDISE+ 2025-26 report puts the Retention Rate in ${esc(ctx.name)} at <b>${pct(s.All)}</b> to Class 10 and <b>${pct(h.All)}</b> to Class 12` : "";
      const dr = r ? `the Secondary Dropout Rate for ${fl(6)} at ${rpt(r[1])}${own != null ? ` (${rpt(own)} in its 2024-25 report)` : ""}` : "";
      return ret ? `${ret}${dr ? `, and ${dr}` : ""}.` : dr ? `The UDISE+ 2025-26 report puts ${dr}.` : ""; },
    title: (ctx) => `Dropout Rate by Level (%), ${ctx.name}, 2019-20 to 2024-25`,
    text(ctx) {
      const s = M(ctx, "dropout_s"), u = M(ctx, "dropout_up"), p = M(ctx, "dropout_p");
      if (!s) return `<p>No data for ${esc(ctx.name)}.</p>`;
      if (!readable(s[LAST]) && s[LAST] != null && s[LAST] < -0.005) return `<p>The Secondary Dropout Rate of ${esc(ctx.name)} for ${fl(LAST)} is below zero (${(s[LAST] * 100).toFixed(1)}%): more children were counted in the next classes than could have come from Classes 9 and 10, so dropout cannot be measured for that pair of years. In ${fl(early(s))} it was ${rate(s[early(s)])}.</p>`;
      const e = early(s);
      return `<p>Of the children in Secondary classes (9 and 10) in ${esc(ctx.name)}, <b>${rate(s[LAST])}</b> dropped out between ${fl(LAST).replace(" to ", " and ")}, against ${rate(s[e])} between ${fl(e).replace(" to ", " and ")}.`
        + ` Over the same pairs of years, the rate went from ${rate(u?.[e])} to ${rate(u?.[LAST])} in Upper Primary and from ${rate(p?.[e])} to ${rate(p?.[LAST])} in Primary, so Secondary is where most children leave school.`
        + ` The pair 2021-22 to 2022-23 crosses the 2022-23 reporting change, so it is drawn hollow, joined by a dotted line and not compared.</p>`;
    },
    legend: () => LEVELS.map(([, l]) => ({ label: l, color: COLORS.level[l] })),
    chart(el, ctx) {
      lineChart(el, { x: FLOWS(), xShort: flowShort, fmt: "rate", trimLead: true, ghost: GHOST, aria: "Dropout Rate by level",
        series: LEVELS.map(([k, l]) => ({ id: k, label: l, color: COLORS.level[l], values: M(ctx, `dropout_${k}`) || [] })) });
    },
    mapf: { flows: true, by: BY_SEX, def: "dropout_s", show: Object.entries(LV_NAME).map(([k, l]) => rateOpt(`dropout_${k}`, `Dropout Rate, ${l}`)) },
    table: (ctx) => flowTable(LEVELS.map(([k, l]) => ({ label: `${l}, Dropout Rate`, values: M(ctx, `dropout_${k}`) || [] }))),
    moreTitle: "how many are still in school by Class 10 and 12", more: asMore(RETENTION),
    note: () => "The UDISE+ report computes the Dropout Rate a little differently from the microdata, so its 2025-26 figure is read against the report's own 2024-25 figure. Dropout Rate (UDISE+ method): the share of a level's children in one year who are neither promoted nor repeating the next year. The first pair of years has no rate because repetition needs the year before. A slightly negative rate (children joining from outside the register) is shown as “about 0”; a rate below −0.5% cannot be measured and is named so. " + DROP_NOTE,
  },
  // 2 ------------------------------------------------------------------------------------------
  {
    id: "classes", q: "In which class do children leave or repeat?",
    title: (ctx) => `Repetition Rate and Dropout Rate by Class (%), ${ctx.name}, ${fl(LAST)}`,
    text(ctx) {
      const d = Array.from({ length: 11 }, (_, i) => ({ c: i + 1, d: M(ctx, `dropout_c${i + 1}`)?.[LAST], r: M(ctx, `repetition_c${i + 1}`)?.[LAST] })).filter((x) => x.d != null);
      if (!d.length) return `<p>No data for ${esc(ctx.name)}.</p>`;
      const hd = [...d].sort((a, b) => b.d - a.d)[0], hr = [...d].sort((a, b) => b.r - a.r)[0];
      const r10 = M(ctx, "repetition_c10");
      return `<p>In ${esc(ctx.name)}, the most children leave in <b>Class ${hd.c}</b>, with a Dropout Rate of ${rate(hd.d)} between ${fl(LAST).replace(" to ", " and ")}, and the most repeat Class ${hr.c} (${pct(hr.r)}).`
        + (r10 && r10[early(r10)] != null && early(r10) !== LAST ? ` Repetition in Class 10, the year of the board examination, was ${pct(r10[early(r10)])} for ${fl(early(r10))} and ${pct(r10[LAST])} for ${fl(LAST)}.` : "") + `</p>`;
    },
    legend: () => [{ label: "Repetition Rate", color: "#b07d00" }, { label: "Dropout Rate", color: COLORS.chartOrange }],
    chart(el, ctx) {
      changeBars(el, { fmt: "rate", labelW: 70, keys: [{ label: "Repetition Rate", color: "#b07d00" }, { label: "Dropout Rate", color: COLORS.chartOrange }], aria: "Repetition and Dropout Rate by class",
        rows: Array.from({ length: 11 }, (_, i) => ({ label: `Class ${i + 1}`, values: [M(ctx, `repetition_c${i + 1}`)?.[LAST] ?? null, M(ctx, `dropout_c${i + 1}`)?.[LAST] ?? null] })) });
    },
    mapf: { flows: true, by: BY_SEX, def: "repetition_c10", show: CLASS_OPTS() },
    table: (ctx) => ({ head: ["Class", `Repetition Rate, ${fl(EARLY)}`, `Repetition Rate, ${fl(LAST)}`, `Dropout Rate, ${fl(EARLY)}`, `Dropout Rate, ${fl(LAST)}`],
      rows: Array.from({ length: 11 }, (_, i) => [`Class ${i + 1}`, ...[["repetition", EARLY], ["repetition", LAST], ["dropout", EARLY], ["dropout", LAST]].map(([m, j]) => { const v = M(ctx, `${m}_c${i + 1}`)?.[j]; return v == null ? "" : +v.toFixed(4); })]) }),
    note: () => "Each class's children are promoted, repeat or drop out; the bars show the two that are not promotion. Class 11 is the last class with a next year in school. " + DROP_NOTE,
  },
  // 3 ------------------------------------------------------------------------------------------
  {
    id: "reach", q: "How far does a Class 1 child get at current rates?",
    title: (ctx) => `Children Who Reach Each Class, per 1,000 in Class 1 (Apparent), ${ctx.name}, at ${fl(LAST)} Rates`,
    text(ctx) {
      const r = reachSteps((m) => M(ctx, m), LAST);
      if (!r) return `<p>No data for ${esc(ctx.name)}.</p>`;
      let t = `<p>If every class in ${esc(ctx.name)} kept the rates of ${fl(LAST)}, of 1,000 children in Class 1, <b>${r[5]}</b> would reach Class 6, ${r[8]} Class 9, ${r[10]} Class 11 and <b>${r[11]}</b> Class 12.</p>`;
      if (!steady((m) => M(ctx, m), LAST)) {
        const c = Array.from({ length: 9 }, (_, i) => [i + 1, M(ctx, `continue_c${i + 1}`)?.[LAST]]).find(([, p]) => p == null || p < 0.6 || p > 1.4);
        t += `<p><b>Read with care:</b> enrolment in ${esc(ctx.name)} is unsteady from class to class, with ${Math.round(c[1] * 100)} children in Class ${c[0] + 1} for every 100 in Class ${c[0]} the year before, so this figure is not reliable and is left off the map.</p>`;
      }
      if (ctx.place === "india") {
        const s = T.meta.states.filter((x) => steady((m) => ST(x.id, m), LAST)).map((x) => [x.id, ST(x.id, "reach12_app")?.[LAST]]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
        t = t.replace(/<\/p>$/, "") + ` The highest figures are in ${andList(s.slice(0, 2).map(([id, v]) => `${esc(T.names[id])} (${v})`))}, and the lowest in ${andList(s.slice(-3).map(([id, v]) => `${esc(T.names[id])} (${v})`))}.</p>`;
      }
      return t;
    },
    chart(el, ctx) {
      const r = reachSteps((m) => M(ctx, m), LAST) || [];
      barChart(el, { x: CLASSES, xShort: (c) => c.replace("Class ", ""), fmt: "count", aria: "Children per 1,000 in Class 1 who reach each class",
        series: [{ id: "r", label: "Children per 1,000 in Class 1", color: "#1f5fbf", values: r }] });
    },
    mapf: { flows: true, by: BY_KIDS, show: [{ id: "reach", label: "Children who reach Class 12, per 1,000 in Class 1", fmt: "count", legend: "Reach Class 12, per 1,000",
      title: (y, bl, b) => `Children Who Reach Class 12, per 1,000 in Class 1 (Apparent)${ofKids(bl, b)}, at ${y} Rates, by State`,
      value: (pl, i, b) => (steady((m) => { const a = []; a[i] = kAt(pl, b, m, i); return a; }, i) ? kAt(pl, b, "reach12_app", i) : null),
      note: (pl, i, b) => (kAt(pl, b, "reach12_app", i) != null && !steady((m) => { const a = []; a[i] = kAt(pl, b, m, i); return a; }, i) ? "Enrolment too unsteady from class to class for a reliable figure." : "") }] },
    table: (ctx) => ({ head: ["Class", ...[1, 4, LAST].map(fl)], rows: CLASSES.map((c, k) => [c, ...[1, 4, LAST].map((i) => reachSteps((m) => M(ctx, m), i)?.[k] ?? "")]) }),
    moreTitle: "where are the big breaks?", more: asMore(BREAKS),
    note: () => "This applies one year's class-to-class rates to 1,000 children. It does not follow a real group of children. Each class's apparent rate (enrolment in the next class next year ÷ enrolment in this class) is applied in turn, counting no class above 100%. Where Class 1 is swollen by over-age or repeated enrolment, as in Bihar, Meghalaya and Mizoram, reach is understated. A place whose enrolment in any of Classes 1 to 9 grows or shrinks by more than 40% in a year is flagged and left off the map. " + DROP_NOTE,
  },
  // 4 ------------------------------------------------------------------------------------------
  switchFinding({
    id: "gender", q: "Do girls or boys leave more, and which children get least far?",
    key: "cmp", label: "Compare", options: [["gender", "Girls and boys", GENDER], ["groups", "Groups of children", GROUPS_F]],
  }),
  // 5 ------------------------------------------------------------------------------------------
  {
    id: "where", q: "Where is Class 10 dropout highest?", defaults: { sa: "out" },
    // in standalone-college states much of the Class 10 "dropout" is children moving to colleges outside the school register,
    // so the India ranking leaves those states out by default
    controls: (st) => (st.tab === "map" || T.place !== "india" ? [] : [{ key: "sa", label: "Districts", options: [["out", "Leave out standalone-college states"], ["all", "All states"]] }]),
    title: (ctx) => `Dropout Rate, Class 10 (%), ${ctx.place === "india" ? `Districts With the Highest Rate, India${ctx.st.sa === "out" ? ", Leaving Out Standalone-College States" : ""}` : `Districts of ${ctx.name}`}, ${fl(LAST)}`,
    prepare: (ctx) => distReady(ctx.place),
    rows(ctx) {
      if (ctx.place === "india") return T.extra.c10_districts.filter((r) => ctx.st.sa === "all" || !STANDALONE.includes(r.state)).slice(0, 20).map((r) => ({ id: r.district + r.state, label: `${r.district}, ${T.names[r.state]}`, value: r.dropout, st: r.state, e: r.e }));
      const D = DIST[ctx.place] || {};
      return Object.values(D).map((d) => { const a = d.data?.all?.All, e = a?.e_c10?.[LAST]; return { id: d.name, label: d.name, value: e >= 5000 ? a?.dropout_c10?.[LAST] ?? null : null, e, note: "Fewer than 5,000 in Class 10" }; });
    },
    text(ctx) {
      const R = this.rows(ctx).filter((r) => r.value != null).sort((a, b) => b.value - a.value);
      const all = M(ctx, "dropout_c10")?.[LAST];
      if (!R.length || all == null) return `<p>No district data for ${esc(ctx.name)}.</p>`;
      let t = `<p>Of the children in Class 10 in ${esc(ctx.name)}, <b>${rate(all)}</b> dropped out between ${fl(LAST).replace(" to ", " and ")}, and the highest district rates are in ${andList(R.slice(0, 3).map((r) => `${esc(r.label)} (${rate(r.value)})`))}.`;
      if (ctx.place === "india" && ctx.st.sa === "all") {
        const sa = R.filter((r) => STANDALONE.includes(r.st)).length;
        t += ` Of the ${R.length} districts listed, ${sa === R.length ? "all" : word(sa)} are in states where Classes 11 and 12 are mostly in standalone colleges, so part of what looks like dropout there is children moving to colleges, ITIs or polytechnics outside the school register.`;
      }
      if (ctx.place === "india" && ctx.st.sa === "out") t += ` These districts leave out the ${STANDALONE.length} states where Classes 11 and 12 are mostly in standalone colleges, where part of what looks like dropout is children moving to colleges, ITIs or polytechnics outside the school register. Pick “All states” to include them.`;
      else if (ctx.place !== "india" && STANDALONE.includes(ctx.place)) t += ` In ${esc(ctx.name)}, Classes 11 and 12 are mostly in standalone colleges, so part of what looks like Class 10 dropout is children moving to colleges, ITIs or polytechnics outside the school register.`;
      return t + `</p>`;
    },
    chart(el, ctx) {
      rankBars(el, { items: this.rows(ctx), fmt: "rate", label: `Class 10 Dropout Rate, ${fl(LAST)}`, missing: "Fewer than 5,000 in Class 10", aria: "Class 10 Dropout Rate by district" });
    },
    mapf: { flows: true, by: BY_SEX, def: "dropout_c10", show: CLASS_OPTS() },
    table(ctx) { return { head: ["District", "Class 10 Dropout Rate", "Children in Class 10"], rows: this.rows(ctx).filter((r) => r.value != null).sort((a, b) => b.value - a.value).map((r) => [r.label, +r.value.toFixed(4), r.e]) }; },
    note: (ctx) => `Districts with at least 5,000 children in Class 10.${ctx.place === "india" ? " Mumbai Suburban is left out: its schools have almost no Class 11." : ""} District maps are in the explorer. ${DROP_NOTE}`,
  },
];

const RATE_NOTE = "A rate is a pair of years: “2023-24” means children in 2023-24 and where they were in 2024-25. The pair 2021-22 to 2022-23 crosses the 2022-23 reporting change and is left blank; lines run dotted across it.";
initTopic({
  topic: "progression", extra: "f/progression.json", findings,
  // old links to findings that were merged into others
  redirect: { breaks: { to: "reach" }, retention: { to: "dropout" }, groups: { to: "gender", st: { cmp: "groups" } } },
  explorer: {
    topic: "progression", title: "Explore Progression", baseLabel: "children", countKey: "children", distBase: "enrolment", groupTopic: "children",
    minBase: 20000, minGroup: 1000,
    years: "flows", breakAt: null,
    lede: "Dropout, Promotion and Repetition Rate by level and class, and how many children continue to the next class, for India, any state or any district. Rates exist for all children, girls and boys; for Social Category, minorities and CWSN only the apparent rate (“continue to the next class”) exists.",
    measures: [
      ...LEVELS.map(([k, l]) => ({ id: `dropout_${k}`, label: `Dropout Rate, ${l}`, fmt: "rate" })),
      ...LEVELS.map(([k, l]) => ({ id: `repetition_${k}`, label: `Repetition Rate, ${l}`, fmt: "rate" })),
      { id: "dropout_c10", label: "Dropout Rate, Class 10", fmt: "rate" }, { id: "repetition_c10", label: "Repetition Rate, Class 10", fmt: "rate" },
      { id: "transition_5", label: "Promotion Rate, Class 5 to 6", fmt: "pct" }, { id: "transition_8", label: "Promotion Rate, Class 8 to 9", fmt: "pct" }, { id: "transition_10", label: "Promotion Rate, Class 10 to 11", fmt: "pct" },
      { id: "continue_c5", label: "Continue Class 5 to 6 (apparent)", fmt: "pct" }, { id: "continue_c8", label: "Continue Class 8 to 9 (apparent)", fmt: "pct" }, { id: "continue_c10", label: "Continue Class 10 to 11 (apparent)", fmt: "pct" },
      { id: "reach12_app", label: "Reach Class 12, per 1,000 in Class 1 (apparent)", fmt: "count" },
    ],
    lenses: ["gender", "social_group", "minority", "cwsn"],
    defaults: { measure: "continue_c10", lens: "gender", value: "Girls", lens2: "social_group", value2: "SC" },
    mapMeasure: (m) => m,
    from: (lens) => (["social_group", "minority", "cwsn"].includes(lens) ? 4 : 0),
    blank: () => [BREAK],
    yearNote: () => RATE_NOTE,
    colors: {},
    pairs: [
      { q: "Where more Class 10 children repeat, do more of them drop out?",
        x: { lens: "all", value: "All", m: "repetition_c10", label: "Repetition Rate, Class 10, %", say: "Class 10 repetition" },
        y: { lens: "all", value: "All", m: "dropout_c10", label: "Dropout Rate, Class 10, %", say: "Class 10 dropout" } },
      { q: "Where boys leave Secondary school more, do girls too?",
        x: { lens: "gender", value: "Boys", m: "dropout_s", label: "Dropout Rate, Secondary, boys, %", say: "boys' Secondary dropout" },
        y: { lens: "gender", value: "Girls", m: "dropout_s", label: "Dropout Rate, Secondary, girls, %", say: "girls' Secondary dropout" } },
    ],
  },
});
