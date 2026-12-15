// Shared helpers: data loading, number formats, tooltip, take-away tools (CSV, image, link).
const DATA = new URL("../data/", import.meta.url).href;
const cache = new Map();

function get(path) {
  return fetch(DATA + path).then((r) => {
    if (!r.ok) throw new Error(`Could not load ${path}`);
    return r.json();
  });
}
export function load(path) {
  if (!cache.has(path)) {
    const t = path.match(/^t\/([a-z]+)\/states\.json$/);
    let p = get(path);
    if (path === "meta.json") p = p.then(addReportYear);
    else if (t) p = Promise.all([p, report(), MORE.includes(t[1]) ? get(`t/${t[1]}/more.json`).catch(() => null) : null])
      .then(([s, r, more]) => addReport(addMore(s, more), r, t[1]));
    else if (path === "landing.json") p = Promise.all([p, report()]).then(([s, r]) => addReportLanding(s, r));
    cache.set(path, p);
  }
  return cache.get(path);
}

// ---------- UDISE+ 2025-26: the microdata is not out yet, so 2025-26 comes from the official report (data/r/2025-26.json,
// built by notebooks/25_report_2025_26.py, every formula checked against our 2024-25 microdata). It is added as one more
// year (one more flow on Progression) to the state and India series; districts and group crosses stop at 2024-25.
export const REPORT = { year: "2025-26", flow: "2024-25 to 2025-26",
  note: "2025-26 figures are from the UDISE+ 2025-26 report, not the school microdata, which is not yet released." };
const report = () => (cache.has("r/2025-26.json") ? cache.get("r/2025-26.json") : (cache.set("r/2025-26.json", get("r/2025-26.json").catch(() => null)), cache.get("r/2025-26.json")));
export const isReport = (label) => label === REPORT.year || label === REPORT.flow;
// more series from the microdata (notebooks/26_more_measures.py): India and States, all schools and by Management
const MORE = ["schools", "infrastructure"];
function addMore(states, more) {
  for (const [pl, lenses] of Object.entries(more || {})) for (const [lens, vals] of Object.entries(lenses)) for (const [val, ms] of Object.entries(vals))
    Object.assign((((states[pl] ||= {})[lens] ||= {})[val] ||= {}), ms);
  return states;
}
// measures the microdata does not have (GER, NER, Retention Rate, devices, ...): 2025-26 only, from the report
export const loadOnly = () => load("r/2025-26_only.json").then((r) => r.places).catch(() => ({}));
export const ONLY_NOTE = "2025-26 only, from the UDISE+ 2025-26 report: the school-level data has no such measure, so there is no earlier year here.";
function addReportYear(m) {
  if (!m.years.includes(REPORT.year)) m.years = [...m.years, REPORT.year];
  if (m.flows && !m.flows.includes(REPORT.flow)) m.flows = [...m.flows, REPORT.flow];
  return m;
}
function addReport(states, r, topic) {
  const n = topic === "progression" ? 7 : 8, r24 = {};
  Object.defineProperty(states, "_r2425", { value: r24, enumerable: false });
  for (const [pl, lenses] of Object.entries(states)) {
    const R = r?.places?.[pl]?.[topic] || {};
    for (const [lens, vals] of Object.entries(lenses)) for (const [val, ms] of Object.entries(vals)) for (const [m, a] of Object.entries(ms)) {
      if (!Array.isArray(a) || a.length !== n - 1) continue;
      const v = R[lens]?.[val]?.[m];
      a.push(v ? v[1] : null);
      if (v) r24[`${pl}|${lens}|${val}|${m}`] = v[0];   // the 2024-25 report's own value, for report-to-report change
    }
  }
  return states;
}
// the home page's series: Management lines (Enrolment, Teachers, Infrastructure) and Dropout by level (Progression)
function addReportLanding(L, r) {
  const push = (a, v) => { if (Array.isArray(a)) a.push(v ?? null); };
  for (const [pl, d] of Object.entries(L)) {
    const R = r?.places?.[pl] || {};
    const at = (topic, k, m) => (k === "All" ? R[topic]?.all?.All?.[m] : R[topic]?.management?.[k]?.[m])?.[1];
    for (const ms of Object.values(d.schools || {})) for (const a of Object.values(ms)) push(a, null);   // Medium: not in the report
    for (const [topic, key] of [["children", "enrolment"], ["teachers", "teachers"], ["infrastructure", "infrastructure"]])
      for (const [k, ms] of Object.entries(d[key] || {})) for (const [m, a] of Object.entries(ms)) push(a, at(topic, k, m));
    const lv = { Primary: "dropout_p", "Upper Primary": "dropout_up", Secondary: "dropout_s" };
    for (const [k, a] of Object.entries(d.progression || {})) push(a, R.progression?.all?.All?.[lv[k]]?.[1]);
  }
  return L;
}
// the 2024-25 report's own value for a state series (the report and our microdata can differ, mostly on Dropout)
export const r2425 = (states, place, lens, val, m) => states?._r2425?.[`${place}|${lens}|${val}|${m}`] ?? null;

export const COLORS = {
  navy: "#111A44", orange: "#FF761E", chartOrange: "#E0690F", grey: "#858286", ink: "#14161c",
  // chart palette (validated: CVD and normal-vision separation pass; grey "Others" is deliberately recessive)
  management: { "Government": "#3A4FB0", "Government Aided": "#5AAEF5", "Private Unaided Recognized": "#E0690F", "Others": "#858286" },
  medium: { "English": "#E0690F", "Hindi": "#3A4FB0", "Other Indian language": "#5AAEF5", "Not reported": "#858286" },
  level: { "Primary": "#5AAEF5", "Upper Primary": "#3A4FB0", "Secondary": "#E0690F" },
  // sequential ramp (one hue, light -> dark), ending in the brand navy
  seq: ["#e9eef9", "#bccbec", "#7f99d6", "#3a4fb0", "#111a44"],
  // diverging ramp for change: fall (orange) - about the same (neutral) - rise (blue)
  div: ["#b4520a", "#f2a66b", "#eeeef1", "#8ea0dc", "#3a4fb0"],
  // the same ramp turned round, for measures where a fall is good (dropout, repetition, PTR, crowding, single-teacher schools,
  // schools with no teacher): a rise, the worse direction, is then the red-orange end
  divFlip: ["#3a4fb0", "#8ea0dc", "#eeeef1", "#f2a66b", "#b4520a"],
  // neutral diverging ramp for change in the number of schools or children, where neither direction is good or bad: brown fall, teal rise
  divNeutral: ["#8c510a", "#d8b365", "#eeeef1", "#5ab4ac", "#01665e"],
  none: "#ececec",
};

// ---------- number formats (IndiaSpend style: counts in thousands with international commas, then million and billion;
// lakh and crore are only for rupees, which this site does not use)
function trim(s) { return s.includes(".") ? s.replace(/\.?0+$/, "") : s; }
export function fmtCount(v) {
  if (v == null || Number.isNaN(v)) return "–";
  const a = Math.abs(v);
  if (a >= 1e9) return trim((v / 1e9).toFixed(2)) + " billion";
  if (a >= 1e6) return trim((v / 1e6).toFixed(a >= 1e8 ? 1 : 2)) + " million";
  return Math.round(v).toLocaleString("en-US");
}
export function fmtCountShort(v) {
  if (v == null) return "–";
  const a = Math.abs(v);
  if (a >= 1e9) return trim((v / 1e9).toFixed(1)) + "bn";
  if (a >= 1e6) return trim((v / 1e6).toFixed(1)) + "mn";
  if (a >= 1e3) return trim((v / 1e3).toFixed(0)) + ",000";
  return String(Math.round(v));
}
// numbers in running text: one to nine spelled out, 10 and above as numerals (IndiaSpend style)
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
export function word(n) { return Number.isInteger(n) && n >= 0 && n < 10 ? WORDS[n] : Number(n).toLocaleString("en-US"); }
export function fmtPct(v, d = 1) { return v == null || Number.isNaN(v) ? "–" : (v * 100).toFixed(d) + "%"; }
export function fmtRate(v) {
  if (v == null) return "–";
  if (v < 0) return (v * 100).toFixed(1) + "% (below zero)";
  return v < 0.0005 ? "about 0%" : (v * 100).toFixed(1) + "%";
}
// a rate below zero: more children were counted the next year than the flow can account for
// the UDISE+ meaning of dropout, added wherever Class 10 or Secondary dropout appears
export const DROP_NOTE = "In UDISE+, a child is counted as dropped out if not found in any UDISE+ school the next year. Children who move to NIOS or open schooling, an ITI or polytechnic, or a junior college not in UDISE+ are counted as dropouts.";
// states and UTs below the small-place rule (fewer than 100 schools or 5,000 children in 2024-25): shown, never ranked.
// Checked 2024-25: Lakshadweep 36 schools (12,325 children) is the only one; Chandigarh 207, Andaman and Nicobar Islands 408,
// Dadra and Nagar Haveli and Daman and Diu 433, Puducherry 763 and Ladakh 961 schools all pass.
export const SMALL_STATES = new Set(["lakshadweep"]);
export const SMALL_LABEL = "Small: not ranked";
// diverging: true (fall red-orange, rise blue), "flip" (a fall is good, so a rise is red-orange) or "neutral" (brown and teal)
export function divRamp(kind) { return kind === "neutral" ? COLORS.divNeutral : kind === "flip" ? COLORS.divFlip : COLORS.div; }
export const RTE30_NOTE = "RTE sets 30:1 for primary and 35:1 for upper primary. One threshold of 30 is used across levels for comparison.";
// the display name of a district unit from its key ("ANDHRA PRADESH | KRISHNA + NTR" -> "Krishna + NTR"): districts split
// since 2018-19 are one unit made of every district in it, and the tooltip names them all. Short all-letter parts (NTR, ASR, II)
// stay in capitals.
export function unitName(key, fallback) {
  const part = String(key || "").split(" | ")[1];
  if (!part || !part.includes(" + ")) return fallback;
  const word = (w) => (/^[A-Z]{1,3}$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase());
  return part.split(" + ").map((d) => d.split(" ").map((w) => w.split("-").map(word).join("-")).join(" ")).join(" + ");
}
export function fmtRatio(v) { return v == null ? "–" : v.toFixed(1); }
export const FMT = {
  count: { full: fmtCount, axis: fmtCountShort },
  pct: { full: (v) => fmtPct(v), axis: (v) => Math.round(v * 100) + "%" },
  rate: { full: fmtRate, axis: (v) => Math.round(v * 100) + "%" },
  ratio: { full: fmtRatio, axis: (v) => String(Math.round(v)) },
  // percentage points: a gap or change between two shares (0.032 -> "3.2 pts")
  pp: { full: (v) => (v == null ? "–" : (v * 100).toFixed(1) + " pts"), axis: (v) => Math.round(v * 100) + " pts" },
};

// ---------- tooltip
let tipEl;
export function tip(html, ev) {
  if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "tip"; tipEl.setAttribute("role", "status"); document.body.appendChild(tipEl); }
  if (html == null) { tipEl.style.opacity = 0; return; }
  tipEl.innerHTML = html;
  const pad = 14, w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let x = ev.clientX + pad, y = ev.clientY + pad;
  if (x + w > window.innerWidth - 8) x = ev.clientX - w - pad;
  if (y + h > window.innerHeight - 8) y = ev.clientY - h - pad;
  tipEl.style.left = Math.max(8, x) + "px";
  tipEl.style.top = Math.max(8, y) + "px";
  tipEl.style.opacity = 1;
}

export function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.textContent = msg; t.style.opacity = 1;
  clearTimeout(t._h); t._h = setTimeout(() => (t.style.opacity = 0), 1800);
}

export function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

// ---------- take-aways
// a data table for reading (the "Show as a table" view): the CSV keeps the raw numbers; here a column of shares or rates
// (every value between -1.5 and 1.5) reads as percentages, counts get commas, other numbers one decimal, and gaps a dash
export function tableHTML(head, rows, fmt) {
  const num = (v) => typeof v === "number" && Number.isFinite(v);
  const share = head.map((_, ci) => { if (!ci) return false; const vs = rows.map((r) => r[ci]).filter(num); return vs.length > 0 && vs.every((v) => Math.abs(v) <= 1.5) && vs.some((v) => !Number.isInteger(v)); });
  const cell = (v, ci) => {
    if (fmt) return fmt(v, ci);
    if (v == null || v === "" || (typeof v === "number" && !Number.isFinite(v)) || v === "NaN" || v === "null") return "–";
    if (!num(v)) return v;
    if (share[ci]) return (v * 100).toFixed(1) + "%";
    return Number.isInteger(v) ? v.toLocaleString("en-US") : v.toFixed(1);
  };
  return `<table><thead><tr>${head.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td>${esc(i === 0 ? c ?? "" : cell(c, i))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
export function downloadCSV(rows, name) {
  const csv = rows.map((r) => r.map((c) => {
    const s = c == null || (typeof c === "number" && !Number.isFinite(c)) ? "" : String(c);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\n");
  save(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }), name + ".csv");
}

// Chart image for download, laid out like a newspaper chart: an orange tag, the headline, the chart title with its unit,
// the legend and chart(s) as on screen, then the note, the source and the School Watch logo.
// The body is redrawn from the page: every chart drawing (SVG), every legend swatch and every word, at its place on screen.
const PNG_SKIP = ".card-top, .tools, details, .note, .map-ctl, .controls, .tabs, .legend .hint, .map-nav, .place-line, select, .ex-controls, .ex-sub, .chip button, .sr-only, .map-rank .rank-n";
const capWords = (s) => titleCase(s);
let LOGO = null;
function logo() {
  if (!LOGO) LOGO = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = "assets/logo.webp"; });
  return LOGO;
}
function svgImage(svg) {
  const box = svg.getBoundingClientRect();
  const clone = svg.cloneNode(true);
  clone.setAttribute("width", box.width); clone.setAttribute("height", box.height);
  inlineStyles(svg, clone);
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  return img.decode().then(() => img);
}
// lines of text that fit a width
function lines(g, text, w) {
  const out = []; let line = "";
  for (const word of String(text).split(/\s+/)) {
    const t = line ? line + " " + word : word;
    if (g.measureText(t).width > w && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
const visible = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
const clear = (c) => !c || c === "transparent" || /rgba\([^)]*,\s*0\)$/.test(c);

// svg: the chart, or a function that finds it (needed when redraw is given). redraw: draws the card again; on a narrow
// screen the card is widened to desktop width and redrawn for the image, then put back, so a phone download is not a phone-sized chart.
export async function downloadPNG(svgIn, name, title, source, subtitle, redraw) {
  const getSvg = typeof svgIn === "function" ? svgIn : () => svgIn;
  let svg = getSvg(); if (!svg) return;
  await document.fonts.ready;
  const card0 = svg.closest(".card");
  if (redraw && card0 && card0.getBoundingClientRect().width < 720) {
    card0.style.width = "960px"; card0.style.maxWidth = "none"; card0.classList.add("png-wide");
    try { redraw(); await new Promise((r) => setTimeout(r, 250)); svg = getSvg() || svg; await pngBody(svg, name, title, source, subtitle); }
    finally { card0.style.width = ""; card0.style.maxWidth = ""; card0.classList.remove("png-wide"); redraw(); }
    return;
  }
  return pngBody(svg, name, title, source, subtitle);
}
async function pngBody(svg, name, title, source, subtitle) {
  const card = svg.closest(".card") || svg.parentElement;
  const view = svg.closest("[data-view]") || card;
  const subEl = [...card.querySelectorAll(".chart-title, .map-title")].find(visible);
  // a chart title the same as the headline is said once
  const sub = subEl && title && subEl.textContent.trim().toLowerCase() === String(title).trim().toLowerCase() ? null : subEl;
  const note = card.querySelector(".note");
  const noteText = note && visible(note) ? note.textContent.replace(/^Note\.\s*/, "").trim() : "";
  const src = source || card.querySelector(".tools .src")?.textContent.trim()
    || "Source: UDISE+, Ministry of Education: microdata 2018-19 to 2024-25; 2025-26 from the UDISE+ 2025-26 report";

  // the part of the card to redraw: legends, map legend and chart(s) of the view on screen, without controls
  const parts = [...card.children].filter((e) => visible(e) && !e.matches(PNG_SKIP) && e !== subEl && (e === view || e.contains(view) || !e.matches("[data-view]")));
  const cr = card.getBoundingClientRect();
  let top = Infinity, bottom = -Infinity, left = Infinity, right = -Infinity;
  const nodes = [];
  for (const p of parts) for (const e of [p, ...p.querySelectorAll("*")]) {
    if (e.closest(PNG_SKIP) || e === subEl || (subEl && subEl.contains(e)) || !visible(e)) continue;
    if (e.closest("svg") && e.tagName.toLowerCase() !== "svg") continue;
    nodes.push(e);
    // the edges come from what is drawn (charts, swatches, words), not from empty containers
    const drawn = e.tagName.toLowerCase() === "svg" || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || (!e.textContent.trim() && !e.children.length);
    if (!drawn) continue;
    const r = e.getBoundingClientRect();
    top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom); left = Math.min(left, r.left); right = Math.max(right, r.right);
  }
  if (!nodes.length) return;
  const bodyW = Math.max(right - left, 300), bodyH = bottom - top;

  const PAD = 28, W = Math.max(bodyW + 2 * PAD, 560), inner = W - 2 * PAD, scale = 2;
  const m = document.createElement("canvas").getContext("2d");
  const F = { head: "800 26px Archivo, Arial", sub: "500 16px Archivo, Arial", note: "13px Archivo, Arial", src: "12px 'IBM Plex Mono', monospace" };
  m.font = F.head; const hl = title ? lines(m, capWords(title), inner) : [];
  const subText = sub ? sub.textContent.trim() : subtitle || "";
  m.font = F.sub; const sl = subText ? lines(m, capWords(subText), inner) : [];
  const lg = await logo(); const logoH = 36, logoW = lg ? lg.width * logoH / lg.height : 0;
  m.font = F.note; const nl = noteText ? lines(m, "Note: " + noteText, inner) : [];
  m.font = F.src; const srcl = lines(m, src, inner - logoW - 20);

  const headH = 22 + hl.length * 32 + (sl.length ? 6 + sl.length * 22 : 0) + 18;
  const footH = 18 + nl.length * 18 + (nl.length ? 6 : 0) + Math.max(srcl.length * 16, logoH) + 22;
  const H = headH + bodyH + footH;
  const c = document.createElement("canvas"); c.width = W * scale; c.height = H * scale;
  const g = c.getContext("2d"); g.scale(scale, scale);
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);

  // header: orange tag, headline, chart title with unit
  g.fillStyle = COLORS.orange || "#FF761E"; g.fillRect(PAD, 0, 56, 6);
  let y = 22;
  g.textBaseline = "top";
  g.fillStyle = COLORS.navy; g.font = F.head; hl.forEach((l) => { g.fillText(l, PAD, y); y += 32; });
  if (sl.length) { y += 6; g.fillStyle = "#4a4f5c"; g.font = F.sub; sl.forEach((l) => { g.fillText(l, PAD, y); y += 22; }); }
  y += 18;

  // body: the card as on screen
  const ox = PAD - left + Math.max(0, (inner - bodyW) / 2) * 0, oy = y - top;
  const imgs = await Promise.all(nodes.filter((e) => e.tagName.toLowerCase() === "svg").map((s) => svgImage(s).then((img) => [s, img]).catch(() => null)));
  g.textBaseline = "middle";
  for (const e of nodes) {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (e.tagName.toLowerCase() === "svg") { const hit = imgs.find((x) => x && x[0] === e); if (hit) g.drawImage(hit[1], r.left + ox, r.top + oy, r.width, r.height); continue; }
    // swatches: small boxes with no text (legend keys, map bins)
    if (!e.textContent.trim() && !e.children.length && r.width <= 160 && r.height <= 24) {
      const bg = cs.backgroundColor, bi = cs.backgroundImage, bw = parseFloat(cs.borderTopWidth) || 0;
      if (bi && bi !== "none" && /repeating/.test(bi)) {
        g.strokeStyle = cs.color || "#14161c"; g.lineWidth = Math.max(2, r.height); g.setLineDash([4, 3]);
        g.beginPath(); g.moveTo(r.left + ox, r.top + oy + r.height / 2); g.lineTo(r.right + ox, r.top + oy + r.height / 2); g.stroke(); g.setLineDash([]);
      } else {
        if (!clear(bg)) { g.fillStyle = bg; roundRect(g, r.left + ox, r.top + oy, r.width, r.height, parseFloat(cs.borderTopLeftRadius) || 0); g.fill(); }
        if (bw > 0) {
          g.strokeStyle = cs.borderTopColor; g.lineWidth = bw; if (cs.borderTopStyle === "dotted") g.setLineDash([2, 2]);
          roundRect(g, r.left + ox + bw / 2, r.top + oy + bw / 2, r.width - bw, r.height - bw, Math.min(r.width, r.height) / 2); g.stroke(); g.setLineDash([]);
        }
      }
      continue;
    }
    // words: each text node drawn word by word where the browser laid it out
    for (const n of e.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.fillStyle = cs.color;
      const tt = cs.textTransform, rg = document.createRange(), txt = n.textContent;
      const re = /\S+/g; let mm;
      while ((mm = re.exec(txt))) {
        rg.setStart(n, mm.index); rg.setEnd(n, mm.index + mm[0].length);
        const wr = rg.getBoundingClientRect(); if (!wr.width) continue;
        let w = mm[0]; if (tt === "uppercase") w = w.toUpperCase(); else if (tt === "capitalize") w = capWords(w);
        g.fillText(w, wr.left + ox, wr.top + oy + wr.height / 2);
      }
    }
  }

  // footer: rule, note, source, logo
  y = headH + bodyH + 10;
  g.fillStyle = "#e3e5ea"; g.fillRect(PAD, y, inner, 1); y += 10;
  g.textBaseline = "top";
  if (nl.length) { g.fillStyle = "#4a4f5c"; g.font = F.note; nl.forEach((l) => { g.fillText(l, PAD, y); y += 18; }); y += 6; }
  g.fillStyle = "#6f7480"; g.font = F.src; srcl.forEach((l, i) => g.fillText(l, PAD, y + i * 16));
  if (lg) g.drawImage(lg, W - PAD - logoW, y + Math.max(0, srcl.length * 16 - logoH), logoW, logoH);
  c.toBlob((b) => save(b, name + ".png"));
}
function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function inlineStyles(src, dst) {
  const props = ["fill", "stroke", "stroke-width", "stroke-dasharray", "opacity", "font-size", "font-family", "font-weight"];
  const a = src.querySelectorAll("*"), b = dst.querySelectorAll("*");
  a.forEach((el, i) => {
    const cs = getComputedStyle(el);
    props.forEach((p) => b[i].style.setProperty(p, cs.getPropertyValue(p)));
  });
}
function save(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export async function copyLink(params) {
  const u = new URL(location.href);
  u.hash = new URLSearchParams(params).toString();
  try { await navigator.clipboard.writeText(u.href); toast("Link copied"); }
  catch { prompt("Copy this link", u.href); }
  history.replaceState(null, "", u.hash);
}
// one list of children's groups, in one order, for every card and map that offers groups (Progression adds General last)
export const MGMT = ["Government", "Government Aided", "Private Unaided Recognized", "Others"];
export const MEDIUM = ["English", "Hindi", "Other Indian language"];
export const KID_GROUPS = ["Girls", "SC", "ST", "OBC", "Muslim", "CWSN"];
export function readHash() { return Object.fromEntries(new URLSearchParams(location.hash.slice(1))); }

// tools row under a chart
export function tools(el, { csv, png, link }) {
  el.innerHTML = "";
  const add = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.onclick = fn; el.appendChild(b); };
  add("⬇ CSV", csv); add("Image", png); add("Link to this view", link);
  const s = document.createElement("span"); s.className = "src"; s.textContent = "Source: UDISE+, Ministry of Education: microdata 2018-19 to 2024-25; 2025-26 from the UDISE+ report"; el.appendChild(s);
}

// ---- navigation: one place for the whole site, and the order of topics ----
export const TOPICS = [
  { id: "schools", name: "Schools", href: "schools.html", q: "How many schools, who runs them, and what they teach" },
  { id: "enrolment", name: "Enrolment", href: "enrolment.html", q: "How many children are in school, and which schools they are in" },
  { id: "teachers", name: "Teachers", href: "teachers.html", q: "How many teachers there are, and which children have enough of them" },
  { id: "infrastructure", name: "Infrastructure", href: "infrastructure.html", q: "What schools have, from electricity to internet, and who goes without" },
  { id: "progression", name: "Progression", href: "progression.html", q: "How far children get in school, and where they leave" },
];
const PLACE_KEY = "schoolwatch.place";
// the place a page opens on: the link first, then the place last chosen in this browser
export function startPlace(valid) {
  const h = readHash().place;
  if (h && valid(h)) return h;
  try { const p = localStorage.getItem(PLACE_KEY); if (p && valid(p)) return p; } catch { /* storage blocked */ }
  return "india";
}
// a link with the place set (or removed, for India); other parts of the link, such as the finding to open, are kept
export const withPlace = (href, place) => {
  const [base, hash = ""] = href.split("#"), h = new URLSearchParams(hash);
  if (place && place !== "india") h.set("place", place); else h.delete("place");
  const q = h.toString(); return base + (q ? "#" + q : "");
};
let _chipClear = null;
// remember the place, put it in this page's link and in every link that carries it, and show it in the header
export function setPlace(place, name, onClear) {
  try { place === "india" ? localStorage.removeItem(PLACE_KEY) : localStorage.setItem(PLACE_KEY, place); } catch { /* storage blocked */ }
  const h = new URLSearchParams(location.hash.slice(1));
  if (place === "india") h.delete("place"); else h.set("place", place);
  history.replaceState(null, "", h.toString() ? "#" + h.toString() : location.pathname + location.search);
  document.querySelectorAll(".topbar .nav a, .topbar .brand, a[data-keep-place]").forEach((a) => { a.href = withPlace(a.getAttribute("href"), place); });
  window.dispatchEvent(new CustomEvent("sw:place", { detail: { place } }));
  if (onClear) _chipClear = onClear;
  let chip = document.querySelector(".place-chip");
  if (!chip) {
    chip = document.createElement("span"); chip.className = "place-chip";
    document.querySelector(".topbar .wrap")?.appendChild(chip);
  }
  chip.hidden = place === "india";
  chip.innerHTML = place === "india" ? "" : `<a href="${withPlace("place.html", place)}" title="${esc(name)}: all five topics on one page"><span class="pc-k">Showing </span><b>${esc(name)}</b></a><button type="button" aria-label="Show India instead of ${esc(name)}" title="Back to India">✕</button>`;
  const b = chip.querySelector("button"); if (b) b.onclick = () => _chipClear && _chipClear();
}
// links inside the page (#f-..., #explore) scroll without replacing the place in the link
export function keepHashOnJumps(root = document) {
  root.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const el = document.getElementById(a.getAttribute("href").slice(1)); if (!el) return;
    e.preventDefault(); el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.querySelector("h2")?.setAttribute("tabindex", "-1"); el.querySelector("h2")?.focus({ preventScroll: true });
  });
}

// long pages: a small button, shown once the reader is well down the page, that goes back to the list at the top
export function backToTop(targetId, label) {
  if (document.querySelector(".to-top")) return;
  document.body.insertAdjacentHTML("beforeend", `<button type="button" class="to-top" hidden>↑ ${esc(label)}</button>`);
  const b = document.querySelector(".to-top");
  b.onclick = () => { const t = document.getElementById(targetId); (t || document.body).scrollIntoView({ behavior: "smooth", block: "center" }); };
  let tick = false;
  const upd = () => { b.hidden = window.scrollY < window.innerHeight * 1.5; };
  window.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; upd(); }); } }, { passive: true });
  upd();
}

// Title case for headings, question titles and chart titles (IndiaSpend style): every word capitalised except short
// articles, conjunctions and prepositions, unless they open or close the title or follow a colon. Done in script, not with
// CSS text-transform, which also capitalises "in", "at" and "a". Words already in capitals (UDISE+, PTR) are left alone.
const SMALL = new Set("a an the and but or nor for so yet as at by in of off on per to up via vs from into onto with than over".split(" "));
const capFirst = (w) => w.replace(/^([^\p{L}\p{N}]*)(\p{Ll})/u, (m, a, c) => a + c.toUpperCase());   // only a lowercase first letter
export function titleCase(s, opts = {}) {
  const parts = s.split(/(\s+)/), words = parts.map((p, i) => (i % 2 ? null : p)).filter((p) => p != null && p !== "");
  let wi = -1, afterBreak = opts.first !== false;
  return parts.map((p, i) => {
    if (i % 2 || p === "") return p;
    wi++;
    const first = afterBreak && wi === 0 || afterBreak && /^[“"'(]/.test(p), last = opts.last !== false && wi === words.length - 1;
    const prev = wi > 0 ? words[wi - 1] : "";
    const open = first || /[:?]$/.test(prev);
    const core = p.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    if (!open && !last && SMALL.has(core.toLowerCase()) && core === core.toLowerCase() || (!open && !last && SMALL.has(core.toLowerCase()) && /^\p{Lu}\p{Ll}*$/u.test(core) && core.length < 5))
      return p.replace(core, core.toLowerCase());
    return p.split("-").map((h, k) => (k > 0 && SMALL.has(h.toLowerCase()) ? h : capFirst(h))).join("-");
  }).join("");
}
const TITLES = "h1, .finding h2, .explore h2, .section h2, .toc li, .map-title, .ex-title, .more-in h3, .more-in summary, .nq-q, .qn-q, .qm-t, .land-qs a, .f-related .fl-t, .pl-q, .sr-l.cap, .rk-head h2, .rk-q a, .hero-q";
function titleEl(el) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
  while (w.nextNode()) if (w.currentNode.nodeValue.trim()) nodes.push(w.currentNode);
  nodes.forEach((n, i) => {
    const t = titleCase(n.nodeValue, { first: i === 0, last: i === nodes.length - 1 });
    if (t !== n.nodeValue) n.nodeValue = t;
  });
}
// No one-word last lines: the last two words of a heading or paragraph are joined with a no-break space, so they
// wrap together at any width (text-wrap: pretty in the CSS does the rest where the browser supports it).
const BLOCKS = "h1, h2, h3, p, li, .nq-q, .map-title, .chart-title, .nt-name, .nt-q, .pl-q, .fl-t";
function keepLast(el) {
  if (el.closest("svg, select, table")) return;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  let seenWord = false, tail = "";
  for (let i = nodes.length - 1; i >= 0; i--) {
    const v = nodes[i].nodeValue;
    // a year run (span.nw) already stays on one line: count it as one word and never edit inside it
    if (nodes[i].parentElement?.closest(".nw")) { if (v.trim()) { seenWord = true; tail = v + tail; } continue; }
    for (let j = v.length - 1; j >= 0; j--) {
      const c = v[j];
      if (c === " ") return;                                    // already joined
      if (/\s/.test(c)) {
        if (!seenWord) continue;                                     // trailing space
        if (tail.length > 24) return;                                // a long last word wraps on its own
        nodes[i].nodeValue = v.slice(0, j) + " " + v.slice(j + 1);
        return;
      }
      seenWord = true; tail = c + tail;
    }
  }
}
// Years and ranges never split at their hyphen: "2022-23" and "Classes 9-10" each stay on one line (browsers may
// wrap after any hyphen). Each such run is wrapped in a no-wrap span.
const YEAR_RUN = /\d+-\d+/;          // not global: no lastIndex carried between calls
function keepYears(root) {
  if (root.closest?.("svg, select, textarea, script, style, .nw")) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest("svg, select, option, textarea, script, style, .nw") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const hits = [];
  while (w.nextNode()) if (YEAR_RUN.test(w.currentNode.nodeValue)) hits.push(w.currentNode);
  for (const n of hits) {
    const v = n.nodeValue, frag = document.createDocumentFragment();
    // text straight inside a flex or grid row (a key, a legend): split pieces would each become an item with a gap
    // between them, so the whole short label goes in one span
    let at = 0;
    for (const m of v.matchAll(new RegExp(YEAR_RUN.source, "g"))) {
      if (m.index > at) frag.append(v.slice(at, m.index));
      const sp = document.createElement("span"); sp.className = "nw"; sp.textContent = m[0]; frag.append(sp);
      at = m.index + m[0].length;
    }
    if (at < v.length) frag.append(v.slice(at));
    // text straight inside a flex or grid box (a key, a centred title): the pieces would each become a separate item,
    // so they go inside one plain span that wraps like ordinary text
    if (/flex|grid/.test(getComputedStyle(n.parentElement).display)) { const box = document.createElement("span"); box.append(frag); n.replaceWith(box); }
    else n.replaceWith(frag);
  }
}
function titlesIn(root) {
  if (root.nodeType !== 1) root = root.parentElement;
  if (!root) return;
  const own = root.closest?.(TITLES);
  if (own) titleEl(own);
  root.querySelectorAll?.(TITLES).forEach(titleEl);
  const blk = root.closest?.(BLOCKS);
  if (blk) keepLast(blk);
  root.querySelectorAll?.(BLOCKS).forEach(keepLast);
  keepYears(root);
}
if (typeof document !== "undefined") {
  titlesIn(document.body);
  new MutationObserver((ms) => ms.forEach((m) => (m.type === "characterData" ? titlesIn(m.target) : m.addedNodes.forEach(titlesIn))))
    .observe(document.body, { childList: true, subtree: true, characterData: true });
}

// The header's height, for the bars that stick under it (place bar, Compare and Rankings controls) and for anchor jumps.
if (typeof document !== "undefined") {
  const tb = document.querySelector(".topbar");
  if (tb) new ResizeObserver(() => document.documentElement.style.setProperty("--topbar-h", tb.offsetHeight + "px")).observe(tb);
}
