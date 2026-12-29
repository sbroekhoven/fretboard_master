"use strict";

/* ---------- Music ---------- */

// Strings run from lowest to highest. pc = pitch class, 0 = C ... 11 = B.
const INSTRUMENTS = {
  bass: {
    fullFrets: 20,
    strings: [
      { name: "E", label: "E", pc: 4 },
      { name: "A", label: "A", pc: 9 },
      { name: "D", label: "D", pc: 2 },
      { name: "G", label: "G", pc: 7 },
    ],
  },
  guitar: {
    fullFrets: 22,
    strings: [
      { name: "E", label: "low E", pc: 4 },
      { name: "A", label: "A", pc: 9 },
      { name: "D", label: "D", pc: 2 },
      { name: "G", label: "G", pc: 7 },
      { name: "B", label: "B", pc: 11 },
      { name: "E", label: "high E", pc: 4 },
    ],
  },
};

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const SCALES = {
  major: {
    steps: [0, 2, 4, 5, 7, 9, 11],
    degrees: ["1", "2", "3", "4", "5", "6", "7"],
    roots: ["C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"],
  },
  minor: {
    steps: [0, 2, 3, 5, 7, 8, 10],
    degrees: ["1", "2", "♭3", "4", "5", "♭6", "♭7"],
    roots: ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "G♯", "A", "B♭", "B"],
  },
};
const NOTE_NAMES = ["C", "C♯ / D♭", "D", "D♯ / E♭", "E", "F", "F♯ / G♭", "G", "G♯ / A♭", "A", "A♯ / B♭", "B"];

const sharpName = (pc) => NOTE_NAMES[pc].split(" / ")[0];

function stringsFor(instrument, tuning) {
  return INSTRUMENTS[instrument].strings.map((s, i) => {
    if (i !== 0 || tuning !== "dropD") return s;
    return { name: "D", label: "low D", pc: 2 };
  });
}

// Spell a scale so each letter appears exactly once (F♯ major gets E♯, not F).
function spellScale(rootPc, scale) {
  const { steps, degrees, roots } = SCALES[scale];
  const firstLetter = LETTERS.indexOf(roots[rootPc][0]);
  return steps.map((step, i) => {
    const pc = (rootPc + step) % 12;
    const letter = (firstLetter + i) % 7;
    const diff = ((pc - LETTER_PC[letter] + 18) % 12) - 6;
    const accidental = diff > 0 ? "♯".repeat(diff) : "♭".repeat(-diff);
    return { pc, name: LETTERS[letter] + accidental, degree: degrees[i] };
  });
}

/* ---------- Saved settings ---------- */

function load(key, fallback) {
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(key)) };
  } catch {
    return { ...fallback };
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage blocked: the app still works, it just won't remember */ }
}

const settings = load("fretboard.settings", {
  view: "explore",
  instrument: "bass",
  tuning: "standard",
  frets: "12",
  hand: "right",
  root: 0,
  scale: "major",
  testMode: "every",
  focusNotes: "all",
  focusFrets: { from: 0, to: null },
  mutedStrings: {}, // per instrument, the strings left out of the test
  showSkill: false,
  lang: null, // null follows the browser
});
const bests = load("fretboard.bests", {});

const fretCount = () => (settings.frets === "12" ? 12 : INSTRUMENTS[settings.instrument].fullFrets);
const currentStrings = () => stringsFor(settings.instrument, settings.tuning);

/* ---------- Language ---------- */

const language = () => settings.lang ?? browserLanguage();
const t = (key, ...args) => {
  const text = TEXTS[language()][key];
  return typeof text === "function" ? text(...args) : text;
};
// The labels in INSTRUMENTS stay English, because saved progress is keyed by them.
const stringLabel = (string) => t("stringLabels")[string.label] ?? string.label;

function applyLanguage() {
  document.documentElement.lang = language();
  for (const el of document.querySelectorAll("[data-t]")) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll("[data-t-label]")) el.setAttribute("aria-label", t(el.dataset.tLabel));
  toggleMenu(document.body.classList.contains("menu-open"));
}

/* ---------- Drawing the neck ---------- */

const $ = (id) => document.getElementById(id);
const neck = $("neck");
const INLAYS = [3, 5, 7, 9, 12, 15, 17, 19, 21];

function element(tag, className, vars = {}, text = "") {
  const el = document.createElement(tag);
  el.className = className;
  for (const [name, value] of Object.entries(vars)) el.style.setProperty("--" + name, value);
  el.textContent = text;
  return el;
}

function drawNeck() {
  const strings = currentStrings();
  const frets = fretCount();
  const testing = settings.view === "test";
  // Frets get narrower up the neck, but less than on a real one so they stay tappable.
  const ratios = Array.from({ length: frets }, (_, i) => 2 ** (-i / 30));
  const cols = ["40px", "52px", ...ratios.map((r) => `minmax(0, ${r.toFixed(3)}fr)`)];
  const rows = ["28px", "50px", ...ratios.map((r) => `${Math.max(44, Math.round(56 * r))}px`)];
  if (settings.hand === "left") cols.reverse();

  neck.className = "neck" + (settings.hand === "left" ? " left" : "");
  neck.style.setProperty("--strings", strings.length);
  neck.style.setProperty("--frets", frets);
  neck.style.setProperty("--cols", cols.join(" "));
  neck.style.setProperty("--rows", rows.join(" "));
  neck.style.setProperty("--min-width", frets === 12 ? "620px" : "1060px");
  neck.replaceChildren();

  strings.forEach((string, s) => {
    // f = -1 is the label slot, just before the open string.
    neck.append(element("div", "string-name", { s, f: -1 }, string.name));
    for (let f = 0; f <= frets; f++) {
      const gauge = `${(strings.length - s) * (settings.instrument === "bass" ? 1.1 : 0.55) + 1}px`;
      const cell = element(testing ? "button" : "div", "cell" + (f === 0 ? " open" : ""), { s, f, gauge });
      cell.dataset.s = s;
      cell.dataset.f = f;
      cell.dataset.pc = (string.pc + f) % 12;
      if (testing) {
        cell.type = "button";
        cell.disabled = true;
        cell.setAttribute("aria-label", t("cell", stringLabel(string), f));
      }
      neck.append(cell);
    }
  });
  for (let f = 0; f <= frets; f++) {
    const marked = INLAYS.includes(f);
    neck.append(element("div", "fret-no" + (marked ? " marked" : ""), { f }, String(f)));
    if (marked) {
      const inlay = element("div", "inlay", { f });
      for (let i = 0; i < (f === 12 ? 2 : 1); i++) inlay.append(document.createElement("i"));
      neck.append(inlay);
    }
  }
}

const cells = () => [...neck.querySelectorAll(".cell")];
const setDot = (cell, text, kind = "") => cell.replaceChildren(element("span", `dot ${kind}`, {}, text));

/* ---------- Explore a key ---------- */

function drawExplore() {
  const notes = spellScale(settings.root, settings.scale);
  const byPc = new Map(notes.map((n) => [n.pc, n.name]));
  // Notes outside the key are named with flats in flat keys, otherwise with sharps.
  const flatKey = notes.some((n) => n.name.includes("♭"));
  for (const cell of cells()) {
    const pc = Number(cell.dataset.pc);
    if (byPc.has(pc)) setDot(cell, byPc.get(pc), pc === settings.root ? "root" : "");
    else setDot(cell, NOTE_NAMES[pc].split(" / ").at(flatKey ? -1 : 0), "outside");
  }

  $("roots").replaceChildren(
    ...SCALES[settings.scale].roots.map((name, pc) => {
      const button = element("button", "", {}, name);
      button.type = "button";
      button.dataset.root = pc;
      button.setAttribute("aria-pressed", pc === settings.root);
      return button;
    })
  );
  $("key-name").textContent = t("keyName", notes[0].name, t(settings.scale).toLowerCase());
  $("scale-notes").replaceChildren(
    ...notes.map((n) => {
      const li = document.createElement("li");
      li.append(element("small", "", {}, n.degree), n.name);
      return li;
    })
  );
}

/* ---------- Find the note ---------- */

const PENALTY_MS = 2000;
const TESTS = {
  every: { notes: 5, rule: "ruleEvery" },
  once: { notes: 10, rule: "ruleOnce" },
  string: { notes: 10, rule: "ruleString" },
  name: { notes: 10, rule: "ruleName" }, // the reverse: a position is given, its name is the answer
};

const naming = () => settings.testMode === "name";

/* Practice focus: limits the test to some frets, some strings, or natural notes. */

const isNatural = (pc) => LETTER_PC.includes(pc);

// to: null means "up to the end of the neck", so it follows the 12 frets / full neck setting.
function focusRange() {
  const last = fretCount();
  const { from, to } = settings.focusFrets;
  if (from > last) return { from: 0, to: last };
  return { from, to: Math.min(to ?? last, last) };
}
const mutedStrings = () => settings.mutedStrings[settings.instrument] ?? [];

function inFocus(cell) {
  const { from, to } = focusRange();
  const fret = Number(cell.dataset.f);
  return fret >= from && fret <= to && !mutedStrings().includes(Number(cell.dataset.s));
}

// Every note the test may ask for, given the focus. s and f are only set when
// the string and the fret are part of the question.
function possibleTargets() {
  const found = new Map();
  for (const cell of cells()) {
    const pc = Number(cell.dataset.pc);
    if (!inFocus(cell) || (settings.focusNotes === "natural" && !isNatural(pc))) continue;
    const s = naming() || settings.testMode === "string" ? Number(cell.dataset.s) : null;
    const f = naming() ? Number(cell.dataset.f) : null;
    found.set(`${s}-${f}-${pc}`, { pc, s, f });
  }
  return [...found.values()];
}

function setInPlay(cell, inPlay) {
  cell.disabled = !inPlay || !round || naming();
  cell.classList.toggle("off", !inPlay);
}

// The parts of the focus that differ from "everything", as { id, label }. The id keeps best times apart.
function focusParts() {
  const { from, to } = focusRange();
  const strings = currentStrings();
  const parts = [];
  if (from > 0 || to < fretCount()) {
    parts.push({ id: `f${from}to${to}`, label: t("fretRange", from, to) });
  }
  if (mutedStrings().length) {
    const used = strings.map((_, s) => s).filter((s) => !mutedStrings().includes(s));
    const names = used.map((s) => stringLabel(strings[s]));
    parts.push({ id: `s${used.join("")}`, label: t("stringList", names) });
  }
  if (settings.focusNotes === "natural") parts.push({ id: "natural", label: t("naturalNotes") });
  return parts;
}

function drawFocus() {
  const { from, to } = focusRange();
  const fretOptions = () => Array.from({ length: fretCount() + 1 }, (_, f) => new Option(f === 0 ? t("openFret") : f, f));
  $("focus-from").replaceChildren(...fretOptions());
  $("focus-to").replaceChildren(...fretOptions());
  $("focus-from").value = from;
  $("focus-to").value = to;

  const muted = mutedStrings();
  const strings = currentStrings();
  $("focus-strings").replaceChildren(
    ...strings.map((string, s) => {
      const button = element("button", "", {}, stringLabel(string));
      const on = !muted.includes(s);
      button.type = "button";
      button.dataset.string = s;
      button.setAttribute("aria-pressed", on);
      button.disabled = on && muted.length === strings.length - 1; // keep at least one string
      return button;
    })
  );
  const summary = focusParts().map((p) => p.label).join(", ");
  $("focus-summary").textContent = summary || t("noFocus");
  $("focus-reset").hidden = !summary;
}

let round = null; // the round in progress, or null

const bestKey = () =>
  [settings.instrument, settings.tuning, settings.frets, settings.testMode, ...focusParts().map((p) => p.id)].join("-");
const formatTime = (ms) => {
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1).replace(".", t("decimal"))}s`;
  return `${Math.floor(seconds / 60)}m ${String(Math.floor(seconds % 60)).padStart(2, "0")}s`;
};
const elapsed = () => round.time + (round.accepting ? performance.now() - round.noteStart : 0);

/* Weak spots: how well each position is known, from 0 (missed) to 1 (found quickly). */

const FAST_MS = 3000; // found within this: fully known
const SLOW_MS = 10000; // took this long: as good as missed
const skill = load("fretboard.skill", {});

// Keyed by string label, so changing the low string to D doesn't mix its notes up with those of E.
const skillKey = (cell) =>
  [settings.instrument, currentStrings()[cell.dataset.s].label, cell.dataset.f].join("-");

function recordSkill(cell, score) {
  const key = skillKey(cell);
  // Recent answers count most, so a weak spot fades after a few quick finds.
  skill[key] = key in skill ? skill[key] * 0.6 + score * 0.4 : score;
}
const speedScore = (ms) => Math.min(1, Math.max(0, (SLOW_MS - ms) / (SLOW_MS - FAST_MS)));

// Pick a question at random, where a weak one is up to five times as likely as a well-known one.
function pickTarget(options) {
  const weights = options.map((o) => {
    const scores = cells().filter((c) => matches(c, o)).map((c) => skill[skillKey(c)] ?? 0.5);
    return 5 - 4 * (scores.reduce((a, b) => a + b, 0) / scores.length);
  });
  let left = Math.random() * weights.reduce((a, b) => a + b, 0);
  return options.find((_, i) => (left -= weights[i]) < 0) ?? options.at(-1);
}

/* Progress: how much of the neck is solid, and how many days in a row a round was finished. */

const SOLID = 0.7;
const solidCount = () => cells().filter((cell) => skill[skillKey(cell)] >= SOLID).length;

const days = load("fretboard.days", { last: "", count: 0 }); // last is a local date, like 2026-01-31

function dateStamp(daysAgo = 0) {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}
// Stamps sort like dates. A later one than today can happen after flying west, and still counts.
const playedToday = () => days.last >= dateStamp();
const daysInARow = () => (days.last >= dateStamp(1) ? days.count : 0);

function recordDay() {
  if (playedToday()) return;
  days.count = daysInARow() + 1;
  days.last = dateStamp();
  save("fretboard.days", days);
}

function drawProgress() {
  const solid = solidCount();
  const total = cells().length;
  // Rounded down, so 100% really is the whole neck, but the first spot already shows.
  const percent = Math.max(solid ? 1 : 0, Math.floor((100 * solid) / total));
  $("mastery-label").textContent = t("mastered", percent);
  $("mastery-count").textContent = t("masteredCount", solid, total);
  $("mastery-bar").max = total;
  $("mastery-bar").value = solid;

  const count = daysInARow();
  $("days").textContent = count ? t("days", count) : "";
  $("days-hint").textContent = t(playedToday() ? "daysDone" : count ? "daysKeep" : "daysStart");
}

function drawSkill() {
  drawProgress();
  const show = settings.showSkill;
  let seen = 0;
  for (const cell of cells()) {
    const score = skill[skillKey(cell)];
    cell.replaceChildren();
    if (score === undefined) continue;
    seen++;
    if (show) setDot(cell, sharpName(Number(cell.dataset.pc)), score < 0.4 ? "weak" : score < SOLID ? "answer" : "good");
  }
  $("skill-toggle").textContent = t(show ? "hideSkill" : "showSkill");
  $("skill-toggle").setAttribute("aria-expanded", show);
  $("skill-info").hidden = !show;
  $("skill-legend").hidden = !seen;
  $("skill-clear").hidden = !seen;
  $("skill-empty").hidden = !!seen;
}

function drawTestIdle() {
  const test = TESTS[settings.testMode];
  const best = bests[bestKey()];
  const playable = possibleTargets().length > 0;
  drawFocus();
  drawSkill();
  for (const cell of cells()) setInPlay(cell, inFocus(cell));
  $("start").disabled = !playable;
  $("rules").textContent = playable
    ? `${t(test.rule)} ${t("roundInfo", test.notes)} ` +
      (best ? t("best", formatTime(best)) : t("noBest"))
    : t("notPlayable");
}

function startRound() {
  toggleMenu(false);
  round = { index: 0, time: 0, misses: 0, hits: 0, streak: 0, longest: 0, target: null, accepting: false };
  round.solidBefore = solidCount();
  $("result").replaceChildren();
  showTestState();
  drawAnswers();
  round.ticker = setInterval(updateStats, 100);
  nextNote();
}

function endRound() {
  if (!round) return;
  clearInterval(round.ticker);
  clearTimeout(round.pause);
  round = null;
  showTestState();
}

function showTestState() {
  $("test-idle").hidden = !!round;
  $("test-live").hidden = !round;
  document.body.classList.toggle("playing", !!round);
  window.scrollTo(0, 0);
}

// The buttons to answer with when naming notes.
function drawAnswers() {
  $("answers").hidden = !naming();
  $("test").classList.toggle("naming", naming());
  const pcs = NOTE_NAMES.map((_, pc) => pc).filter((pc) => settings.focusNotes === "all" || isNatural(pc));
  $("answers").classList.toggle("naturals", pcs.length === 7);
  $("answers").replaceChildren(
    ...pcs.map((pc) => {
      const button = element("button", "");
      button.type = "button";
      button.dataset.answer = pc;
      button.setAttribute("aria-label", NOTE_NAMES[pc]);
      button.append(...NOTE_NAMES[pc].split(" / ").map((name) => element("span", "", {}, name)));
      return button;
    })
  );
}

// Light up the position to name, and scroll it into view below the prompt that sticks to the top on phones.
function askPosition(cell) {
  for (const button of $("answers").children) button.className = "";
  setDot(cell, "?", "ask");
  const sticky = getComputedStyle($("test")).position === "sticky";
  cell.style.scrollMargin = `${sticky ? $("test").offsetHeight + 60 : 8}px 60px 60px`;
  cell.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function nextNote() {
  const strings = currentStrings();
  const previous = round.target;
  const options = possibleTargets();
  const fresh = options.filter((o) => !previous || o.pc !== previous.pc);
  const pool = fresh.length ? fresh : options; // a tiny focus may hold only one note
  const { pc, s, f } = pickTarget(pool);

  round.target = { pc, s, f };
  round.index++;
  round.missedThisNote = false;
  round.missedSinceHit = false;
  round.remaining = 0;
  for (const cell of cells()) {
    cell.replaceChildren();
    setInPlay(cell, inFocus(cell) && (naming() || s === null || Number(cell.dataset.s) === s));
    if (isTarget(cell)) round.remaining++;
  }

  $("target").textContent = naming() ? t("whichNote") : NOTE_NAMES[pc];
  if (s !== null) {
    const string = stringLabel(strings[s]);
    $("target").append(element("span", "", {}, naming() ? t("cell", string, f) : t("onString", string)));
  }
  setFeedback(settings.testMode === "every" ? t("toFind", round.remaining) : "");
  if (naming()) askPosition(cells().find(isTarget));
  $("reveal").disabled = false;
  round.accepting = true;
  round.noteStart = performance.now();
  round.lastHit = round.noteStart;
  updateStats();
}

const matches = (cell, { pc, s, f }) =>
  inFocus(cell) &&
  Number(cell.dataset.pc) === pc &&
  (s === null || Number(cell.dataset.s) === s) &&
  (f === null || Number(cell.dataset.f) === f);
const isTarget = (cell) => matches(cell, round.target);

function setFeedback(text, kind = "") {
  $("feedback").textContent = text;
  $("feedback").className = `feedback ${kind}`;
}

function updateStats() {
  $("st-note").textContent = `${round.index}/${TESTS[settings.testMode].notes}`;
  $("st-time").textContent = formatTime(elapsed());
  $("st-miss").textContent = round.misses;
  $("st-streak").textContent = round.streak;
}

function miss() {
  round.misses++;
  round.streak = 0;
  round.missedThisNote = true;
  round.missedSinceHit = true;
  round.time += PENALTY_MS;
}

function hit(cell) {
  const now = performance.now();
  recordSkill(cell, round.missedSinceHit ? 0 : speedScore(now - round.lastHit));
  save("fretboard.skill", skill);
  round.lastHit = now;
  round.missedSinceHit = false;
  round.hits++;
  round.remaining--;
  setDot(cell, sharpName(Number(cell.dataset.pc)), "good");
}

function answer(button) {
  if (!round || !round.accepting || button.classList.contains("bad")) return;
  const pc = Number(button.dataset.answer);
  if (pc === round.target.pc) {
    hit(cells().find(isTarget));
    finishNote(t("gotIt"), "good", 900);
  } else {
    miss();
    button.className = "bad";
    setFeedback(t("notIt", NOTE_NAMES[pc]), "bad");
  }
  updateStats();
}

function tapCell(cell) {
  if (!round || !round.accepting || cell.querySelector(".dot")) return;

  if (!isTarget(cell)) {
    miss();
    setDot(cell, sharpName(Number(cell.dataset.pc)), "bad");
    setFeedback(t("wrong", NOTE_NAMES[cell.dataset.pc]), "bad");
    setTimeout(() => cell.querySelector(".bad")?.remove(), 1000);
  } else {
    hit(cell);
    if (settings.testMode === "every" && round.remaining > 0) {
      setFeedback(t("toFind", round.remaining), "good");
    } else {
      finishNote(t("gotIt"), "good", 900);
    }
  }
  updateStats();
}

function reveal() {
  if (!round || !round.accepting) return;
  miss();
  for (const cell of cells()) {
    if (isTarget(cell) && !cell.querySelector(".good")) recordSkill(cell, 0);
  }
  save("fretboard.skill", skill);
  finishNote(t("hereItIs"), "bad", 2500);
}

// Stop the clock, show the right positions for a moment, then move on.
function finishNote(message, kind, pauseMs) {
  round.time = elapsed();
  round.accepting = false;
  if (!round.missedThisNote) {
    round.streak++;
    round.longest = Math.max(round.longest, round.streak);
  }
  $("reveal").disabled = true;
  setFeedback(message, kind);
  for (const cell of cells()) {
    if (isTarget(cell) && !cell.querySelector(".good")) setDot(cell, sharpName(round.target.pc), "answer");
  }
  $("answers").querySelector(`[data-answer="${round.target.pc}"]`)?.classList.add(kind === "good" ? "good" : "answer");
  updateStats();
  const last = round.index >= TESTS[settings.testMode].notes;
  round.pause = setTimeout(last ? finishRound : nextNote, pauseMs);
}

function finishRound() {
  const { time, hits, misses, longest } = round;
  const gained = solidCount() - round.solidBefore;
  recordDay();
  const previousBest = bests[bestKey()];
  const isBest = !previousBest || time < previousBest;
  if (isBest) {
    bests[bestKey()] = time;
    save("fretboard.bests", bests);
  }
  endRound();
  const accuracy = Math.round((100 * hits) / (hits + misses));
  $("result").replaceChildren(
    element("strong", "", {}, `${formatTime(time)}${isBest ? `, ${t("newBest")}` : ""}`),
    t("summary", accuracy, longest)
  );
  if (gained > 0) $("result").append(element("p", "gained", {}, t("gained", gained)));
  drawNeck();
  drawTestIdle();
  $("start").textContent = t("again");
  $("start").focus({ preventScroll: true });
}

/* ---------- Wiring ---------- */

function render() {
  for (const group of document.querySelectorAll("[data-setting]")) {
    const name = group.dataset.setting;
    const current = name === "lang" ? language() : settings[name];
    for (const button of group.children) {
      button.setAttribute("aria-pressed", button.dataset.value === current);
    }
  }
  const testing = settings.view === "test";
  $("explore").hidden = testing;
  $("test").hidden = !testing;
  drawNeck();
  if (testing) drawTestIdle();
  else drawExplore();
}

function change(name, value) {
  if (settings[name] === value) return;
  endRound(); // a round only makes sense with the settings it started with
  $("result").replaceChildren();
  settings[name] = value;
  if (name === "lang") applyLanguage();
  $("start").textContent = t("start");
  save("fretboard.settings", settings);
  render();
}

document.addEventListener("click", (event) => {
  const option = event.target.closest("[data-setting] button");
  if (option) change(option.parentElement.dataset.setting, option.dataset.value);
});
$("roots").addEventListener("click", (event) => {
  const button = event.target.closest("[data-root]");
  if (!button) return;
  change("root", Number(button.dataset.root));
  $("roots").children[settings.root].focus({ preventScroll: true });
});
neck.addEventListener("click", (event) => {
  const cell = event.target.closest("button.cell");
  if (cell) tapCell(cell);
});
$("answers").addEventListener("click", (event) => {
  const button = event.target.closest("[data-answer]");
  if (button) answer(button);
});
// The Options button only shows on phones; elsewhere the settings are always visible.
function toggleMenu(open) {
  document.body.classList.toggle("menu-open", open);
  $("menu").setAttribute("aria-expanded", open);
  $("menu").textContent = t(open ? "done" : "options");
}
$("menu").addEventListener("click", () => toggleMenu(!document.body.classList.contains("menu-open")));
$("focus-from").addEventListener("change", (event) => {
  const from = Number(event.target.value);
  const { to } = settings.focusFrets;
  change("focusFrets", { from, to: to === null ? null : Math.max(from, to) });
});
$("focus-to").addEventListener("change", (event) => {
  const to = Number(event.target.value);
  change("focusFrets", { from: Math.min(focusRange().from, to), to: to === fretCount() ? null : to });
});
$("focus-strings").addEventListener("click", (event) => {
  const button = event.target.closest("[data-string]");
  if (!button) return;
  const s = Number(button.dataset.string);
  const muted = mutedStrings();
  const next = muted.includes(s) ? muted.filter((m) => m !== s) : [...muted, s];
  change("mutedStrings", { ...settings.mutedStrings, [settings.instrument]: next });
  $("focus-strings").children[s].focus({ preventScroll: true });
});
$("skill-toggle").addEventListener("click", () => {
  settings.showSkill = !settings.showSkill;
  save("fretboard.settings", settings);
  drawSkill();
});
$("skill-clear").addEventListener("click", () => {
  if (!confirm(t("confirmClear", t(settings.instrument).toLowerCase()))) return;
  for (const key of Object.keys(skill)) if (key.startsWith(settings.instrument + "-")) delete skill[key];
  save("fretboard.skill", skill);
  drawSkill();
});
$("focus-reset").addEventListener("click", () => {
  settings.focusNotes = "all";
  settings.focusFrets = { from: 0, to: null };
  change("mutedStrings", { ...settings.mutedStrings, [settings.instrument]: [] });
  $("focus-toggle").focus({ preventScroll: true });
});
$("start").addEventListener("click", startRound);
$("reveal").addEventListener("click", reveal);
$("stop").addEventListener("click", () => {
  endRound();
  render();
});

applyLanguage();
render();
