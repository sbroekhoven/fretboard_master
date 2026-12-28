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
});
const bests = load("fretboard.bests", {});

const fretCount = () => (settings.frets === "12" ? 12 : INSTRUMENTS[settings.instrument].fullFrets);
const currentStrings = () => stringsFor(settings.instrument, settings.tuning);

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
        cell.setAttribute("aria-label", `${string.label} string, ${f === 0 ? "open" : "fret " + f}`);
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
  $("key-name").textContent = `${notes[0].name} ${settings.scale}`;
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
  every: { notes: 5, rule: "Tap every place the note occurs on the neck." },
  once: { notes: 10, rule: "Tap the note anywhere on the neck." },
  string: { notes: 10, rule: "Tap the note on the string you're given." },
};

let round = null; // the round in progress, or null

const bestKey = () => [settings.instrument, settings.tuning, settings.frets, settings.testMode].join("-");
const formatTime = (ms) => {
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  return `${Math.floor(seconds / 60)}m ${String(Math.floor(seconds % 60)).padStart(2, "0")}s`;
};
const elapsed = () => round.time + (round.accepting ? performance.now() - round.noteStart : 0);

function drawTestIdle() {
  const test = TESTS[settings.testMode];
  const best = bests[bestKey()];
  $("rules").textContent =
    `${test.rule} ${test.notes} notes per round, and each miss adds 2 seconds. ` +
    (best ? `Your best with this setup: ${formatTime(best)}.` : "No best time with this setup yet.");
}

function startRound() {
  toggleMenu(false);
  round = { index: 0, time: 0, misses: 0, hits: 0, streak: 0, longest: 0, target: null, accepting: false };
  $("result").replaceChildren();
  showTestState();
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

function nextNote() {
  const strings = currentStrings();
  const previous = round.target;
  let pc, s;
  do {
    pc = Math.floor(Math.random() * 12);
    s = settings.testMode === "string" ? Math.floor(Math.random() * strings.length) : null;
  } while (previous && previous.pc === pc);

  round.target = { pc, s };
  round.index++;
  round.missedThisNote = false;
  round.remaining = 0;
  for (const cell of cells()) {
    cell.replaceChildren();
    const inPlay = s === null || Number(cell.dataset.s) === s;
    cell.disabled = !inPlay;
    cell.classList.toggle("off", !inPlay);
    if (isTarget(cell)) round.remaining++;
  }

  $("target").textContent = NOTE_NAMES[pc];
  if (s !== null) $("target").append(element("span", "", {}, `on the ${strings[s].label} string`));
  setFeedback(settings.testMode === "every" ? `${round.remaining} to find` : "");
  $("reveal").disabled = false;
  round.accepting = true;
  round.noteStart = performance.now();
  updateStats();
}

const isTarget = (cell) =>
  Number(cell.dataset.pc) === round.target.pc &&
  (round.target.s === null || Number(cell.dataset.s) === round.target.s);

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
  round.time += PENALTY_MS;
}

function tapCell(cell) {
  if (!round || !round.accepting || cell.querySelector(".dot")) return;
  const name = sharpName(Number(cell.dataset.pc));

  if (!isTarget(cell)) {
    miss();
    setDot(cell, name, "bad");
    setFeedback(`That's ${NOTE_NAMES[cell.dataset.pc]}. Plus 2 seconds.`, "bad");
    setTimeout(() => cell.querySelector(".bad")?.remove(), 1000);
  } else {
    round.hits++;
    round.remaining--;
    setDot(cell, name, "good");
    if (settings.testMode === "every" && round.remaining > 0) {
      setFeedback(`${round.remaining} to find`, "good");
    } else {
      finishNote("Got it", "good", 900);
    }
  }
  updateStats();
}

function reveal() {
  if (!round || !round.accepting) return;
  miss();
  finishNote("Here it is. Plus 2 seconds.", "bad", 2500);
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
  updateStats();
  const last = round.index >= TESTS[settings.testMode].notes;
  round.pause = setTimeout(last ? finishRound : nextNote, pauseMs);
}

function finishRound() {
  const { time, hits, misses, longest } = round;
  const previousBest = bests[bestKey()];
  const isBest = !previousBest || time < previousBest;
  if (isBest) {
    bests[bestKey()] = time;
    save("fretboard.bests", bests);
  }
  endRound();
  const accuracy = Math.round((100 * hits) / (hits + misses));
  $("result").replaceChildren(
    element("strong", "", {}, `${formatTime(time)}${isBest ? ", a new best" : ""}`),
    `${accuracy}% accuracy, longest streak ${longest}`
  );
  drawNeck();
  drawTestIdle();
  $("start").textContent = "Play again";
  $("start").focus({ preventScroll: true });
}

/* ---------- Wiring ---------- */

function render() {
  for (const group of document.querySelectorAll("[data-setting]")) {
    for (const button of group.children) {
      button.setAttribute("aria-pressed", button.dataset.value === settings[group.dataset.setting]);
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
  $("start").textContent = "Start round";
  settings[name] = value;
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
// The Options button only shows on phones; elsewhere the settings are always visible.
function toggleMenu(open) {
  document.body.classList.toggle("menu-open", open);
  $("menu").setAttribute("aria-expanded", open);
  $("menu").textContent = open ? "Done" : "Options";
}
$("menu").addEventListener("click", () => toggleMenu(!document.body.classList.contains("menu-open")));
$("start").addEventListener("click", startRound);
$("reveal").addEventListener("click", reveal);
$("stop").addEventListener("click", () => {
  endRound();
  render();
});

render();
