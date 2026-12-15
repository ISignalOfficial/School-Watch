// The measures shared by the Places and Compare pages: one row per measure, 2024-25 (Progression: 2023-24 -> 2024-25).
import { fmtCount, fmtPct } from "./core.js";

export const Y = 6, FL = 5, YM = 5;                        // 2024-25; the pair 2023-24 -> 2024-25; 2023-24 for medium (West Bengal blank in 2024-25)
export const DATA = { schools: "schools", enrolment: "children", teachers: "teachers", infrastructure: "infrastructure", progression: "progression" };

// ---- values
export const at = (a, i) => (a && a[i] != null ? a[i] : null);
export const change = (a, i0, i1) => (at(a, i0) && at(a, i1) != null ? a[i1] / a[i0] - 1 : null);
// a rate below -0.5% cannot be measured (more children counted the next year than could come from the class); slightly below zero is 0
export const rateVal = (v) => (v == null || v < -0.005 ? null : Math.max(0, v));
// apparent reach is shown only where every class from 1 to 9 grows or shrinks by less than 40% in a year (as on the Progression page)
export const steady = (g) => { for (let c = 1; c <= 9; c++) { const p = at(g("all", "All", `continue_c${c}`), FL); if (p == null || p < 0.6 || p > 1.4) return false; } return true; };

export const FMT = {
  pct: (v) => fmtPct(v),
  chg: (v) => (v == null ? "–" : Math.abs(v) < 0.0005 ? "0.0%" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(1) + "%"),
  ratio: (v) => (v == null ? "–" : v.toFixed(1)),
  rate: (v) => (v == null ? "not measurable" : v < 0.0005 ? "about 0%" : fmtPct(v)),
  per1000: (v) => (v == null ? "not shown" : String(Math.round(v))),
  int: (v) => (v == null ? "–" : Math.round(v).toLocaleString("en-US")),
};

// one row per measure: topic, finding it comes from, label with its unit, year, format, value(g) where g(lens, value, measure) is the series
export const ROWS = [
  { t: "schools", f: "count", label: "Change in the number of schools", yr: "2018-19 to 2024-25", fmt: "chg",
    v: (g) => change(g("all", "All", "schools"), 0, Y), detail: (g) => `${fmtCount(at(g("all", "All", "schools"), 0))} to ${fmtCount(at(g("all", "All", "schools"), Y))} schools` },
  { t: "schools", f: "management", label: "Government schools, % of schools", yr: "2024-25", fmt: "pct", v: (g) => at(g("management", "Government", "share_of_schools"), Y) },
  { t: "schools", f: "location", label: "Rural schools, % of schools", yr: "2024-25", fmt: "pct", v: (g) => at(g("location", "Rural", "share_of_schools"), Y) ?? (g("all", "All", "schools") ? 0 : null) },
  { t: "schools", f: "medium", label: "English-medium schools, % of schools", yr: "2023-24", fmt: "pct", v: (g) => at(g("medium", "English", "share_of_schools"), YM),
    note: "2023-24: West Bengal did not report the medium of its schools in 2024-25." },
  { t: "schools", f: "closures", label: "Children per school", yr: "2024-25", fmt: "int", v: (g) => at(g("all", "All", "children_per_school"), Y) },

  { t: "enrolment", f: "total", label: "Change in enrolment", yr: "2022-23 to 2024-25", fmt: "chg",
    v: (g) => change(g("all", "All", "children"), 4, Y), detail: (g) => `${fmtCount(at(g("all", "All", "children"), 4))} to ${fmtCount(at(g("all", "All", "children"), Y))} children`,
    note: "From 2022-23, the years counted child by child." },
  { t: "enrolment", f: "management", label: "Private Unaided Recognized schools, % of enrolment", yr: "2024-25", fmt: "pct", v: (g) => at(g("management", "Private Unaided Recognized", "share_of_children"), Y) ?? (g("all", "All", "children") ? 0 : null) },
  { t: "enrolment", f: "medium", label: "English-medium schools, % of enrolment", yr: "2023-24", fmt: "pct", v: (g) => at(g("medium", "English", "share_of_children"), YM) },
  { t: "enrolment", f: "cwsn", label: "Children With Special Needs, % of enrolment", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "cwsn_pct"), Y) },
  { t: "enrolment", f: "overage", label: "Children two or more years older than their class, % of enrolment", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "overage_pct"), Y) },

  { t: "teachers", f: "ptr", label: "Pupil Teacher Ratio", yr: "2024-25", fmt: "ratio", v: (g) => at(g("all", "All", "pupil_teacher_ratio"), Y) },
  { t: "teachers", f: "crowded", label: "Children in schools with more than 30 pupils per teacher, % of enrolment", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "children_in_ptr_over_30_pct"), Y) },
  { t: "teachers", f: "single", label: "Single-teacher schools, % of schools", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "single_teacher_schools_pct"), Y) },
  { t: "teachers", f: "who", label: "Women teachers, % of teachers", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "female_teachers_pct"), Y) },
  { t: "teachers", f: "qualified", label: "Teachers without a professional qualification, % of teachers", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "untrained_teachers_pct"), Y) },

  { t: "infrastructure", f: "basics", label: "Functional electricity, % of schools", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "schools_with_electricity_func_pct"), Y) },
  { t: "infrastructure", f: "basics", label: "Functional drinking water, % of schools", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "schools_with_water_func_pct"), Y) },
  { t: "infrastructure", f: "basics", label: "Functional girls' toilet, % of schools", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "schools_with_girls_toilet_func_pct"), Y) },
  { t: "infrastructure", f: "have", label: "Library, % of schools", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "schools_with_library_any_pct"), Y) },
  { t: "infrastructure", f: "digital", label: "Internet, % of schools", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "schools_with_internet_any_pct"), Y) },
  { t: "infrastructure", f: "cwsn", label: "Ramp, % of schools", yr: "2024-25", fmt: "pct", v: (g) => at(g("all", "All", "schools_with_ramp_pct"), Y) },

  { t: "progression", f: "dropout", label: "Dropout Rate, Upper Primary (Classes 6-8)", yr: "2023-24 to 2024-25", fmt: "rate", v: (g) => rateVal(at(g("all", "All", "dropout_up"), FL)) },
  { t: "progression", f: "dropout", label: "Dropout Rate, Secondary (Classes 9-10)", yr: "2023-24 to 2024-25", fmt: "rate", v: (g) => rateVal(at(g("all", "All", "dropout_s"), FL)) },
  { t: "progression", f: "where", label: "Dropout Rate, Class 10", yr: "2023-24 to 2024-25", fmt: "rate", v: (g) => rateVal(at(g("all", "All", "dropout_c10"), FL)) },
  { t: "progression", f: "reach", label: "Children who moved on from Class 10 to Class 11, %", yr: "2023-24 to 2024-25", fmt: "pct", v: (g) => at(g("all", "All", "transition_10"), FL) },
  { t: "progression", f: "reach", label: "Reach Class 12, per 1,000 in Class 1 (apparent)", yr: "2023-24 to 2024-25", fmt: "per1000", v: (g) => (steady(g) ? at(g("all", "All", "reach12_app"), FL) : null),
    note: "Not shown where enrolment in any class from 1 to 9 grows or shrinks by more than 40% in a year." },
];
// a stable id per measure, from its label (used in Rankings links)
ROWS.forEach((r) => (r.id = r.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")));
// the ten headline measures, two per topic: Places and Compare show these first, and all of them on request
export const HEADLINE = ["change-in-the-number-of-schools", "government-schools-of-schools", "change-in-enrolment", "private-unaided-recognized-schools-of-enrolment",
  "pupil-teacher-ratio", "children-in-schools-with-more-than-30-pupils-per-teacher-of-enrolment", "functional-electricity-of-schools", "internet-of-schools",
  "dropout-rate-secondary-classes-9-10", "reach-class-12-per-1-000-in-class-1-apparent"];
ROWS.forEach((r) => (r.head = HEADLINE.includes(r.id)));
if (ROWS.filter((r) => r.head).length !== HEADLINE.length) console.warn("measures.js: a headline id does not match a row");

// helpers of the Places, Compare and Rankings pages
export const getter = (src) => (topic) => (lens, value, m) => src?.[DATA[topic]]?.[lens]?.[value]?.[m] ?? null;
export const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
