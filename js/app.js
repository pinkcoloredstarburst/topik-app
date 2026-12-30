import { viewStreak, completeDay } from "./streak.js";
import { load, save } from "./store.js";
import { speak, koreanVoices } from "./speech.js";

const APP_VERSION = "stage 2 test";
const GOAL = 5; // words per day in this small test
const root = document.getElementById("app");
const tz = () => -new Date().getTimezoneOffset();
const installed = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

let words = [];
let me;
let queue = [];
let shown = false;
let inBrowser = false;
const seen = { sound: "not tried", save: "not tried" };

// ---------- Small helpers ----------
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const view = () => viewStreak(me.streak, Date.now(), tz());
const learned = () => { const v = view(); return me.today.day === v.day ? me.today.count : 0; };

function note(message) {
  const n = document.getElementById("note");
  n.textContent = message;
  n.classList.add("on");
  clearTimeout(note.t);
  note.t = setTimeout(() => n.classList.remove("on"), 2600);
}

async function keep() {
  try { await save(me); } catch (e) { note("Could not save on this phone: " + e.message); }
}

async function copy(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    note(message);
  } catch (e) {
    note("Copying was blocked. Try once more.");
  }
}

function screen(html, actions = {}) {
  root.innerHTML = html;
  for (const [id, fn] of Object.entries(actions)) {
    const el = document.getElementById(id);
    if (el) el.onclick = fn;
  }
  scrollTo(0, 0);
}

// ---------- State for the widget ----------
function widgetQuery() {
  const s = me.streak;
  const rusty = Object.keys(me.words).filter(id => me.words[id].mark === "rusty").slice(-40);
  const q = {
    v: 1,
    s: s ? s.streak : 0, f: s ? s.freezes : 0, l: s ? s.last : "", z: s ? s.tz : tz(), h: s ? s.hist : "",
    w: rusty.length, lv: 1, r: rusty.join(".")
  };
  return Object.entries(q).map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&");
}
const appLink = () => "scriptable:///run/TopikWidget?" + widgetQuery();
const webLink = () => "https://open.scriptable.app/run/TopikWidget?" + widgetQuery();

// ---------- Persimmons on a string: the last 7 days ----------
function week(v) {
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const label = { "1": "done", f: "freeze used", s: "skipped by travel", "0": "not done" };
  let fruit = "", spoken = [];
  for (let i = 0; i < 7; i++) {
    const x = 26 + i * 48, y = 34 + Math.round(9 * Math.sin((i + .5) / 7 * Math.PI));
    const kind = v.week[i], day = names[((v.day - 6 + i + 4) % 7 + 7) % 7];
    spoken.push(day + " " + label[kind]);
    const stem = `<path d="M${x} ${y - 24}V${y - 11}" stroke="var(--soft)" stroke-width="1.6"/>`;
    const leaf = `<path d="M${x - 9} ${y - 11}q5 -5 9 -1q4 -4 9 1q-4 5 -9 3q-5 2 -9 -3z" fill="var(--leaf)"/>`;
    if (kind === "1") {
      fruit += `${stem}<ellipse cx="${x}" cy="${y + 3}" rx="17" ry="15" fill="var(--body)"/>${leaf}
        <circle cx="${x - 5}" cy="${y + 3}" r="1.6" fill="var(--face)"/><circle cx="${x + 5}" cy="${y + 3}" r="1.6" fill="var(--face)"/>
        <path d="M${x - 2.6} ${y + 7}q2.6 2.6 5.2 0" stroke="var(--face)" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
    } else if (kind === "f" || kind === "s") {
      fruit += `${stem}<ellipse cx="${x}" cy="${y + 3}" rx="17" ry="15" fill="var(--frost)"/>${leaf}`;
    } else {
      fruit += `${stem}<ellipse cx="${x}" cy="${y + 3}" rx="16" ry="14" fill="none" stroke="var(--empty)" stroke-width="1.8" stroke-dasharray="4 4"/>`;
    }
    fruit += `<text x="${x}" y="78" text-anchor="middle" font-size="12" fill="var(${i === 6 ? "--ink" : "--soft"})" font-weight="${i === 6 ? 700 : 500}">${i === 6 ? "Today" : day}</text>`;
  }
  return `<svg class="string" viewBox="0 0 340 86" role="img" aria-label="Last 7 days: ${spoken.join(", ")}">
    <path d="M4 8Q170 30 336 8" fill="none" stroke="var(--soft)" stroke-width="1.8"/>${fruit}</svg>`;
}

function daysToExam() {
  const [y, m, d] = me.exam.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000) - view().day;
}

// ---------- Screens ----------
function home() {
  const v = view(), n = learned(), days = daysToExam();
  const date = new Date(me.exam + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  screen(`
    <div class="row"><h1><span lang="ko">감</span> Gam</h1><button class="plain" id="test">iPhone test</button></div>
    <div>${week(v)}</div>
    <div>
      <p class="streak">${v.streak} ${v.streak === 1 ? "day" : "days"}</p>
      <p class="soft">${v.done ? "Today is done." : `Today: ${Math.min(n, GOAL)} of ${GOAL} words.`}</p>
    </div>
    <div class="countdown stack">
      <h2>${days > 0 ? `${days} days to the test` : "The test date has passed"}</h2>
      <p class="soft">Your goal is ${date}. Check registration dates with your test centre.</p>
    </div>
    <div class="stack push">
      ${v.done ? `<a class="button main" id="save" href="${esc(appLink())}">Save to widget</a>
        <button id="learn">More words</button>` : `<button class="main" id="learn">${n ? "Continue" : "Start"}</button>`}
      <p class="soft small">This is the small test version with 20 words.</p>
    </div>`, { test, learn, save: saved });
}

function saved() {
  seen.save = "tapped " + new Date().toLocaleTimeString("en-GB");
  me.synced = Date.now();
  keep();
}

function learn() {
  const order = w => (me.words[w.id] ? me.words[w.id].at : 0);
  if (!queue.length) queue = [...words].sort((a, b) => order(a) - order(b));
  shown = false;
  card();
}

function card() {
  const w = queue[0], n = learned();
  const forms = w.present ? `<p class="soft" lang="ko">${esc(w.present)} · ${esc(w.past)}</p>${w.irregular ? `<p class="soft small">${esc(w.irregular)}</p>` : ""}` : "";
  screen(`
    <div class="row"><button class="plain" id="home">Close</button>
      <div class="bar" role="progressbar" aria-label="Today's words" aria-valuemin="0" aria-valuemax="${GOAL}" aria-valuenow="${Math.min(n, GOAL)}"><i style="width:${Math.min(100, n / GOAL * 100)}%"></i></div>
      <span class="soft small">${n} / ${GOAL}</span></div>
    <section class="word">
      <p class="ko" lang="ko">${esc(w.ko)}</p>
      ${shown ? `<p class="en">${esc(w.en)}</p>
        <p class="soft small">${esc(w.pos)}${w.hanja ? ` · <span lang="ko">${esc(w.hanja)}</span>` : ""}</p>${forms}
        <p class="ex" lang="ko">${esc(w.ex)}</p><p class="soft">${esc(w.exEn)}</p>` : ""}
    </section>
    <div class="stack">
      <button id="listen">${shown ? "Listen to the sentence" : "Listen"}</button>
      ${shown ? `<div class="pair"><button id="rusty">Rusty</button><button class="main" id="known">Know it</button></div>`
        : `<button class="main" id="show">Show meaning</button>`}
    </div>`, {
    home,
    listen: () => speak(shown ? w.ex : w.ko),
    show: () => { shown = true; card(); },
    rusty: () => answer("rusty"),
    known: () => answer("known")
  });
}

async function answer(mark) {
  const w = queue.shift(), before = learned();
  me.words[w.id] = { mark, at: Date.now() };
  me.today = { day: view().day, count: before + 1 };
  const reached = me.today.count >= GOAL && !view().done;
  if (reached) me.streak = completeDay(me.streak, Date.now(), tz());
  await keep();
  if (reached) home();
  else learn();
}

function offlineState() {
  if (!("serviceWorker" in navigator)) return "not supported here";
  return navigator.serviceWorker.controller ? "ready" : "not ready yet, close and open the app once";
}

async function report() {
  let persist = "unknown";
  try { persist = String(await navigator.storage.persisted()); } catch (e) { /* not available */ }
  const v = view();
  return ["Gam test report", "App: " + APP_VERSION, "Opened from Home Screen: " + installed(), "Offline copy: " + offlineState(),
    "Korean voices: " + (koreanVoices().map(x => x.name).join(", ") || "none listed"), "Sound: " + seen.sound,
    "Save to widget: " + seen.save, "Streak: " + v.streak + ", done today: " + v.done + ", time zone: " + tz(),
    "Storage protected: " + persist, "Phone: " + navigator.userAgent].join("\n");
}

function test() {
  const voices = koreanVoices();
  screen(`
    <div class="row"><h1>iPhone test</h1><button class="plain" id="home">Close</button></div>
    <ol class="steps">
      <li><h2>1. Sound</h2>
        <p class="soft">Korean voices found: ${voices.length ? esc(voices.map(x => x.name).join(", ")) : "none listed. Sound may still work."}</p>
        <button id="one">Play one sentence</button>
        <button id="two">Play two speakers</button></li>
      <li><h2>2. Widget script</h2>
        <p class="soft">Copies the whole script. Paste it into Scriptable and name it TopikWidget.</p>
        <button id="script">Copy widget script</button></li>
      <li><h2>3. Save to widget</h2>
        <p class="soft">Scriptable should open and say “Saved to widget”.</p>
        <a class="button main" id="save" href="${esc(appLink())}">Save to widget</a>
        <p class="soft">If nothing happens, try these two.</p>
        <a class="button" id="saveWeb" href="${esc(webLink())}">Second way: web link</a>
        <button id="code">Third way: Copy code</button></li>
      <li><h2>4. Offline</h2>
        <p class="soft">Offline copy: ${offlineState()}.</p></li>
      <li><h2>5. Tell Claude</h2>
        <p class="soft">Copies technical details about this test. It contains no personal data.</p>
        <button id="report">Copy test report</button></li>
    </ol>`, {
    home, save: saved,
    saveWeb: () => { seen.save = "web link tapped"; },
    one: async () => { seen.sound = "one: started"; seen.sound = "one: " + await speak("안녕하세요. 오늘도 한국어를 공부해요."); },
    two: async () => {
      const first = speak("주말에 뭐 했어요?", { speaker: 0 });
      const second = speak("친구하고 영화를 봤어요.", { speaker: 1, queue: true });
      seen.sound = "two: " + await first + " / " + await second;
    },
    script: () => copy(scriptText, scriptText ? "Script copied" : "Script not loaded. Connect to the internet and reopen."),
    code: () => { seen.save = "code copied"; copy("TOPIK:" + widgetQuery(), "Code copied"); },
    report: async () => copy(await report(), "Report copied")
  });
}

// Safari and the Home Screen app keep separate progress, so Safari only shows how to install.
function install() {
  screen(`
    <h1>Open Gam from your Home Screen</h1>
    <p>You are in the browser now. Progress here is separate from the Home Screen app, so always use the app icon.</p>
    <ol class="install">
      <li>Tap the <b>Share</b> button in Safari (a square with an arrow up). On some versions it is behind the <b>…</b> button.</li>
      <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
      <li>If you see <b>Open as Web App</b>, leave it on. Tap <b>Add</b>.</li>
      <li>Close Safari and tap the persimmon icon.</li>
    </ol>
    <div class="push"><button id="stay">Continue in the browser</button></div>`,
    { stay: () => { inBrowser = true; home(); } });
}

// ---------- Start ----------
let scriptText = "";

async function start() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  if (window.speechSynthesis) speechSynthesis.getVoices();
  try {
    words = await (await fetch("data/words-1.json")).json();
    me = await load();
  } catch (e) {
    screen(`<h1>Gam could not open</h1><p>${esc(e.message)}</p><p class="soft">Your progress was not changed. Check the internet connection and try again.</p>
      <button class="main" id="again">Try again</button>`, { again: () => location.reload() });
    return;
  }
  fetch("TopikWidget.js").then(r => (r.ok ? r.text() : "")).then(t => { scriptText = t; }).catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  installed() ? home() : install();
}

document.addEventListener("visibilitychange", () => {
  // A new day may have started while the app was in the background.
  if (!document.hidden && me && root.querySelector(".streak") && (installed() || inBrowser)) home();
});

start();
