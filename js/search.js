// Header search: type a few letters to find a question, a topic, a state or a district, and go there.
// Opens from the header button, "/" or Ctrl/Cmd+K. Questions open at that question for the place chosen; places open their page.
import { load, esc, TOPICS, withPlace, readHash } from "./core.js";

let ITEMS = null, NQ = 0, NS = 36, ND = 0, dlg, input, list, active = 0, shown = [];

// words people use for what the questions call by full name
const ALIAS = [[/pupil teacher ratio/i, "ptr crowded"], [/children with special needs/i, "cwsn disability disabled"], [/medium of instruction/i, "english hindi language"],
  [/drop out|dropout|leave/i, "dropout drop out"], [/management/i, "government private aided"], [/basics/i, "toilet toilets girls boys water electricity"], [/online|digital/i, "internet computer"],
  [/one teacher/i, "single teacher"], [/older than their class/i, "overage over age"], [/how far|still in school/i, "reach retention"], [/trained/i, "qualification untrained"],
  [/pre-school|pre-primary|anganwadi/i, "preschool balvatika"], [/enrolled|enrolment/i, "enrollment children students"], [/who are the teachers/i, "women female contract"]];
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const place = () => readHash().place || (() => { try { return localStorage.getItem("schoolwatch.place") || "india"; } catch { return "india"; } })();

async function build() {
  const [meta, qs, ds] = await Promise.all([load("meta.json"), load("questions.json").catch(() => ({})), load("districts.json").catch(() => ({}))]);
  const names = Object.fromEntries(meta.states.map((s) => [s.id, s.name]));
  const it = [];
  TOPICS.forEach((t) => it.push({ kind: "Topic", label: t.name, sub: t.q, href: () => withPlace(t.href, place()), text: `${t.name} ${t.q}` }));
  TOPICS.forEach((t) => (qs[t.id] || []).forEach((q) => it.push({ kind: `Question · ${t.name}`, label: q.q, href: () => withPlace(`${t.href}#f=${q.id}`, place()),
    text: `${q.q} ${t.name} ${ALIAS.filter(([rx]) => rx.test(q.q)).map(([, a]) => a).join(" ")}`, cap: true })));
  it.push({ kind: "Place", label: "India", sub: "All five topics, every state compared", href: () => "place.html", text: "india all states" });
  meta.states.forEach((s) => it.push({ kind: "State", label: s.name, sub: "All five topics on one page", href: () => withPlace("place.html", s.id), text: s.name }));
  Object.entries(ds).forEach(([st, arr]) => arr.forEach(([k, n]) => it.push({ kind: `District · ${names[st] || st}`, label: n, href: () => `place.html#place=${st}&d=${encodeURIComponent(k)}`, text: `${n} ${names[st] || ""}` })));
  it.forEach((x) => { x.n = norm(x.text); x.words = x.n.split(" "); x.ln = norm(x.label); x.lw = x.ln.split(" "); });
  NQ = it.filter((x) => x.kind.startsWith("Question")).length;
  NS = it.filter((x) => x.kind === "State").length;
  ND = it.filter((x) => x.kind.startsWith("District")).length;
  ITEMS = it;
}

// every typed word must start a word of the item; a label that starts with what was typed comes first, then states, topics, questions
const ORDER = { Topic: 1, State: 0, Place: 0 };
function match(q) {
  const qn = norm(q); if (!qn) return [];
  const toks = qn.split(" ");
  const res = [];
  for (const x of ITEMS) {
    if (!toks.every((t) => x.words.some((w) => w.startsWith(t)))) continue;
    // a match in the item's own words beats one found only through an added word
    const own = toks.every((t) => x.lw.some((w) => w.startsWith(t))) ? 0 : 5;
    const score = (x.ln.startsWith(qn) ? 0 : 10) + own + (ORDER[x.kind] ?? (x.kind.startsWith("District") ? 2 : 3));
    res.push([score, x]);
  }
  return res.sort((a, b) => a[0] - b[0] || a[1].label.localeCompare(b[1].label)).slice(0, 12).map((r) => r[1]);
}

function paint() {
  const q = input.value;
  shown = q.trim() ? match(q) : ITEMS.filter((x) => x.kind === "Topic").concat(place() !== "india" ? ITEMS.filter((x) => x.kind === "State" && x.href() === withPlace("place.html", place())) : []);
  active = 0;
  list.innerHTML = shown.length ? shown.map((x, i) => `<li role="option" id="sr-${i}" aria-selected="${i === 0}"><a href="${esc(x.href())}"><span class="sr-k">${esc(x.kind)}</span>`
    + `<span class="sr-l${x.cap ? " cap" : ""}">${esc(x.label)}</span>${x.sub ? `<span class="sr-s">${esc(x.sub)}</span>` : ""}</a></li>`).join("")
    : `<li class="sr-none">Nothing matches “${esc(q)}”. Try a word from a question (teachers, toilet, dropout) or a state or district name.</li>`;
  input.setAttribute("aria-activedescendant", shown.length ? "sr-0" : "");
  document.querySelector(".sr-hint").textContent = q.trim() ? `${shown.length === 12 ? "First 12" : shown.length} result${shown.length === 1 ? "" : "s"}` : "Topics" + (place() !== "india" ? " and your place" : "") + `. Type to search ${NQ} questions, ${NS} states and union territories, and ${ND} districts.`;
}
function move(d) {
  if (!shown.length) return;
  list.querySelector(`#sr-${active}`)?.setAttribute("aria-selected", "false");
  active = (active + d + shown.length) % shown.length;
  const li = list.querySelector(`#sr-${active}`); li.setAttribute("aria-selected", "true"); li.scrollIntoView({ block: "nearest" });
  input.setAttribute("aria-activedescendant", `sr-${active}`);
}
// a link to the page already open only changes the part after #: reload so the page opens at it
function follow(a, ev) {
  const u = new URL(a.href, location.href);
  if (u.pathname === location.pathname) { ev?.preventDefault(); location.hash = u.hash; location.reload(); }
}

async function open() {
  if (!ITEMS) { await build(); }
  input.value = ""; paint(); dlg.showModal(); input.focus();
}

export function initSearch() {
  // the header (search button, skip link) is written into every page by web/tools/build_layout.py; this only wires it
  const bar = document.querySelector(".topbar"); if (!bar || bar.dataset.wired) return; bar.dataset.wired = "1";
  const main = document.querySelector("main"), skip = document.querySelector(".skip");
  // skip past the header to the page's content (focus only: the address keeps its place part)
  if (main && skip) { main.setAttribute("tabindex", "-1"); skip.onclick = (e) => { e.preventDefault(); main.focus(); main.scrollIntoView(); }; }
  // the nav scrolls sideways when it does not fit: fade the right edge while items are hidden there
  const nav = bar.querySelector(".nav");
  if (nav) {
    const fade = () => nav.classList.toggle("more-right", nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2);
    nav.addEventListener("scroll", fade, { passive: true }); window.addEventListener("resize", fade); fade();
    nav.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  document.body.insertAdjacentHTML("beforeend", `<dialog class="search-dlg" aria-label="Search">
    <div class="sd-top"><input type="search" placeholder="A question, a state or a district" aria-label="Search" role="combobox" aria-expanded="true" aria-controls="sr-list" autocomplete="off">
    <button type="button" class="sd-x" aria-label="Close search">Esc</button></div>
    <p class="sr-hint"></p><ul id="sr-list" role="listbox"></ul></dialog>`);
  dlg = document.querySelector(".search-dlg"); input = dlg.querySelector("input"); list = dlg.querySelector("ul");
  document.querySelector(".search-btn").onclick = open;
  dlg.querySelector(".sd-x").onclick = () => dlg.close();
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); const a = e.target.closest("a"); if (a) { follow(a, e); dlg.close(); } });
  input.addEventListener("input", paint);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter") { const a = list.querySelector(`#sr-${active} a`); if (a) { e.preventDefault(); const u = new URL(a.href, location.href); dlg.close(); if (u.pathname === location.pathname) { location.hash = u.hash; location.reload(); } else location.href = a.href; } }
  });
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if (((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) && !dlg.open) { e.preventDefault(); open(); }
  });
}
