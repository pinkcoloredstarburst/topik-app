// TopikWidget for Scriptable. Name the script exactly: TopikWidget
// Widget parameter (optional): topik1, topik2, rusty or auto
const VERSION = "2.0";
const SITE = "https://pinkcoloredstarburst.github.io/topik-app/";

// <streak>
// Streak rules. The same text is inside TopikWidget.js (tests/check.mjs compares them).
// Days are whole numbers: local calendar days since 1970. tz = minutes east of UTC.
function dayNumber(ms, tz) {
  return Math.floor((ms + tz * 60000) / 86400000);
}

// What the streak looks like at this moment, without changing anything.
function viewStreak(s, now, tz) {
  const day = dayNumber(now, tz);
  if (!s || s.last == null) {
    return { streak: 0, freezes: 0, done: false, day: day, week: "0000000" };
  }
  // A long flight east can skip a calendar date. Moving 3 or more time zones east
  // forgives one date. Summer time and short trips change nothing.
  const gap = Math.max(0, day - s.last - 1);
  const skipped = gap > 0 && tz - s.tz >= 180 ? 1 : 0;
  const missed = gap - skipped;
  const kept = missed <= s.freezes;
  let week = "";
  for (let d = day - 6; d <= day; d++) {
    const after = d - s.last; // 1 = first day after the last finished day
    if (after <= 0) week += s.hist[-after] || "0";
    else if (d === day) week += "0";
    else if (after <= skipped) week += "s";
    else week += after - skipped <= s.freezes ? "f" : "0";
  }
  return {
    streak: kept ? s.streak : 0,
    freezes: kept ? s.freezes - missed : 0,
    done: day <= s.last,
    day: day,
    week: week // oldest first: 1 done, f freeze used, s date skipped by travel, 0 not done
  };
}

// Call when the daily goal is reached. Safe to call twice on one day.
function completeDay(s, now, tz) {
  const v = viewStreak(s, now, tz);
  if (v.done) return s;
  const streak = v.streak + 1;
  const freezes = streak % 7 === 0 ? Math.min(2, v.freezes + 1) : v.freezes;
  const hist = (v.week.slice(0, 6) + "1").split("").reverse().join("");
  return { streak: streak, freezes: freezes, last: v.day, tz: tz, hist: hist };
}
// </streak>

// ---------- Files on the phone ----------
const fm = FileManager.local();
const DIR = fm.joinPath(fm.documentsDirectory(), "topik");
if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true);
const path = name => fm.joinPath(DIR, name);

function readJSON(name) {
  try {
    return fm.fileExists(path(name)) ? JSON.parse(fm.readString(path(name))) : null;
  } catch (e) {
    return null;
  }
}
const writeJSON = (name, value) => fm.writeString(path(name), JSON.stringify(value));

async function download(file) {
  const r = new Request(SITE + file);
  r.timeoutInterval = 8;
  const data = await r.loadJSON();
  if (r.response && r.response.statusCode >= 400) throw new Error("Website answered " + r.response.statusCode);
  return data;
}

// Words come from the saved copy. It is renewed every 12 hours when there is internet.
async function getWords(force) {
  const saved = readJSON("words.json");
  if (saved && !force && Date.now() - saved.at < 12 * 3600000) return saved;
  try {
    const manifest = await download("data/manifest.json");
    const words = [];
    for (const level of Object.keys(manifest.levels)) {
      for (const w of await download(manifest.levels[level].file)) {
        words.push({ id: w.id, ko: w.ko, en: w.en, ex: w.ex, exEn: w.exEn, level: w.level });
      }
    }
    if (!words.length) throw new Error("The word list is empty");
    const fresh = { at: Date.now(), words: words };
    writeJSON("words.json", fresh);
    return fresh;
  } catch (e) {
    if (force) throw e;
    return saved;
  }
}

// ---------- State sent by the app ----------
function parseState(q) {
  const num = k => {
    if (!/^-?\d+$/.test(q[k] || "")) throw new Error("Missing value: " + k);
    return Number(q[k]);
  };
  if (num("v") !== 1) throw new Error("This script is too old for the app. Copy the new script.");
  return {
    streak: q.l === "" || q.l == null ? null
      : { streak: num("s"), freezes: num("f"), last: num("l"), tz: num("z"), hist: q.h || "1" },
    due: num("w"),
    level: num("lv"),
    rusty: (q.r || "").split(".").filter(Boolean).map(Number),
    savedAt: Date.now()
  };
}

function parseCode(text) {
  const m = /TOPIK:([^\s]+)/.exec(text || "");
  if (!m) return null;
  const q = {};
  for (const part of m[1].split("&")) {
    const i = part.indexOf("=");
    q[part.slice(0, i)] = decodeURIComponent(part.slice(i + 1));
  }
  return q;
}

// ---------- Which word to show ----------
function listFor(words, param, state) {
  const p = String(param || "auto").trim().toLowerCase();
  const level = state ? state.level : 1;
  const byLevel = (a, b) => words.filter(w => w.level >= a && w.level <= b);
  const rusty = state ? words.filter(w => state.rusty.includes(w.id)) : [];
  let list;
  if (p === "topik1") list = byLevel(1, 2);
  else if (p === "topik2") list = byLevel(3, 6);
  else if (p === "rusty") list = rusty;
  else list = byLevel(level <= 2 ? 1 : level - 1, level).concat(rusty.filter(w => w.level > level));
  return list.length ? list : words;
}

// The slot decides the word, so any refresh at the same time gives the same word.
// Stepping by a number with no common factor shows every word once before repeating.
function pick(list, slot) {
  const n = list.length;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  let step = Math.max(1, Math.floor(n * 0.618));
  while (gcd(step, n) !== 1) step++;
  return list[((slot % n) * step) % n];
}

const MINUTES = 30;
const tzNow = () => -new Date().getTimezoneOffset();
const slotNow = () => Math.floor((Date.now() / 60000 + tzNow()) / MINUTES);

function nextRefresh() {
  const slotEnd = (slotNow() + 1) * MINUTES * 60000 - tzNow() * 60000;
  return new Date(slotEnd + 1000);
}

// ---------- Look ----------
const C = {
  ground: Color.dynamic(new Color("#E3EDE9"), new Color("#13211F")),
  ink: Color.dynamic(new Color("#16312D"), new Color("#EAF3F0")),
  soft: Color.dynamic(new Color("#4C6862"), new Color("#9DB8B1")),
  fruit: Color.dynamic(new Color("#D9581C"), new Color("#FF8F57")),
  empty: Color.dynamic(new Color("#A9BFB9"), new Color("#48625C")),
  frost: Color.dynamic(new Color("#3F83A8"), new Color("#8CC7E6"))
};

function text(parent, value, font, color, lines, scale) {
  const t = parent.addText(value);
  t.font = font;
  if (color) t.textColor = color;
  t.lineLimit = lines || 1;
  t.minimumScaleFactor = scale || 0.6;
  return t;
}

function symbol(parent, name, size, color) {
  const s = SFSymbol.named(name);
  s.applyFont(Font.boldSystemFont(size));
  const i = parent.addImage(s.image);
  i.imageSize = new Size(size, size);
  if (color) i.tintColor = color;
  return i;
}

function streakRow(parent, v) {
  const row = parent.addStack();
  row.centerAlignContent();
  symbol(row, v.done ? "checkmark.circle.fill" : "circle", 17, C.fruit);
  row.addSpacer(5);
  text(row, String(v.streak), Font.boldRoundedSystemFont(19), C.ink);
  row.addSpacer(4);
  text(row, v.streak === 1 ? "day" : "days", Font.mediumSystemFont(12), C.soft);
  return row;
}

function weekRow(parent, v) {
  const row = parent.addStack();
  row.centerAlignContent();
  const look = { "1": ["circle.fill", C.fruit], f: ["snowflake", C.frost], s: ["airplane", C.frost], "0": ["circle", C.empty] };
  for (let i = 0; i < 7; i++) {
    const [name, color] = look[v.week[i]] || look["0"];
    symbol(row, name, 11, color);
    if (i < 6) row.addSpacer(5);
  }
}

function homeWidget(family, v, word, state) {
  const w = new ListWidget();
  w.backgroundColor = C.ground;
  w.setPadding(14, 15, 14, 15);
  const top = w.addStack();
  top.centerAlignContent();
  streakRow(top, v);
  if (family !== "small") {
    top.addSpacer();
    weekRow(top, v);
  }
  w.addSpacer();
  const big = family === "small" ? 27 : 30;
  text(w, word.ko, Font.boldSystemFont(big), C.ink, 1, 0.45);
  w.addSpacer(2);
  text(w, word.en, Font.mediumSystemFont(14), C.soft, family === "small" ? 2 : 1, 0.7);
  if (family !== "small") {
    w.addSpacer(6);
    text(w, word.ex, Font.systemFont(13), C.ink, 1, 0.7);
    text(w, word.exEn, Font.systemFont(12), C.soft, 1, 0.7);
  }
  w.addSpacer();
  const status = v.done ? "Done today" : "Today is open";
  const due = state ? state.due + " due" : "Not synced yet";
  text(w, family === "small" ? status : status + "  ·  " + due, Font.semiboldSystemFont(11), v.done ? C.fruit : C.soft);
  return w;
}

function rectangular(word) {
  const w = new ListWidget();
  w.setPadding(0, 0, 0, 0);
  text(w, word.ko, Font.boldSystemFont(24), null, 1, 0.45);
  text(w, word.en, Font.mediumSystemFont(14), null, 2, 0.7);
  return w;
}

function circular(v) {
  const size = 58;
  const d = new DrawContext();
  d.size = new Size(size, size);
  d.opaque = false;
  d.respectScreenScale = true;
  const line = v.done ? 5 : 2;
  d.setStrokeColor(new Color("#FFFFFF", v.done ? 1 : 0.45));
  d.setLineWidth(line);
  d.strokeEllipse(new Rect(line / 2 + 1, line / 2 + 1, size - line - 2, size - line - 2));
  const label = String(v.streak);
  const font = label.length > 2 ? 18 : 24;
  d.setTextAlignedCenter();
  d.setTextColor(Color.white());
  d.setFont(Font.boldRoundedSystemFont(font));
  d.drawTextInRect(label, new Rect(0, (size - font * 1.2) / 2, size, font * 1.3));
  const w = new ListWidget();
  w.setPadding(0, 0, 0, 0);
  w.addImage(d.getImage()).centerAlignImage();
  return w;
}

function inline(word) {
  const w = new ListWidget();
  w.addText(word.ko + " · " + word.en.split(/[,;]/)[0]);
  return w;
}

function message(value) {
  const w = new ListWidget();
  text(w, value, Font.mediumSystemFont(13), null, 4, 0.6);
  return w;
}

async function build(family, param) {
  const got = await getWords(false);
  if (!got) return message("No words yet. Connect to the internet and run TopikWidget in Scriptable.");
  const state = readJSON("state.json");
  const v = viewStreak(state && state.streak, Date.now(), tzNow());
  const list = listFor(got.words, param, state);
  const home = family === "small" || family === "medium" || family === "large";
  const word = pick(list, home ? v.day : slotNow());
  let w;
  if (family === "accessoryCircular") w = circular(v);
  else if (family === "accessoryInline") w = inline(word);
  else if (family === "accessoryRectangular") w = rectangular(word);
  else w = homeWidget(family === "small" ? "small" : "medium", v, word, state);
  w.refreshAfterDate = nextRefresh();
  const prefs = readJSON("config.json") || {};
  w.url = prefs.tap === "webapp" ? SITE.replace("https://", "webapp://") : SITE;
  return w;
}

// ---------- Running inside Scriptable ----------
async function tell(title, body) {
  const a = new Alert();
  a.title = title;
  a.message = body;
  a.addAction("OK");
  await a.presentAlert();
}

async function saveState(q) {
  const state = parseState(q);
  writeJSON("state.json", state);
  const v = viewStreak(state.streak, Date.now(), tzNow());
  let words = "";
  try {
    words = (await getWords(true)).words.length + " words downloaded.";
  } catch (e) {
    words = "Words were not downloaded (" + e.message + "). The saved copy stays.";
  }
  await tell("Saved to widget",
    "Streak: " + v.streak + (v.done ? ", done today" : "") + "\nRusty words: " + state.rusty.length + "\n" + words +
    "\n\nWidgets update when iOS refreshes them. That can take a while.");
}

async function menu() {
  const a = new Alert();
  a.title = "TopikWidget " + VERSION;
  a.message = "Choose what to do.";
  a.addAction("Paste code from the app");
  a.addAction("Download words again");
  a.addAction("Show small widget");
  a.addAction("Show medium widget");
  a.addAction("Show Lock Screen rectangle");
  a.addAction("Show Lock Screen circle");
  a.addAction("Show Lock Screen line");
  a.addAction("Change how a tap opens the app");
  a.addCancelAction("Close");
  const n = await a.presentSheet();
  if (n === 0) {
    const q = parseCode(Pasteboard.pasteString());
    if (q) await saveState(q);
    else await tell("No code found", "In the app, open iPhone test and tap Copy code. Then run this again.");
  } else if (n === 1) {
    const got = await getWords(true);
    await tell("Words downloaded", got.words.length + " words are saved for offline use.");
  } else if (n === 2) await (await build("small")).presentSmall();
  else if (n === 3) await (await build("medium")).presentMedium();
  else if (n === 4) await (await build("accessoryRectangular")).presentAccessoryRectangular();
  else if (n === 5) await (await build("accessoryCircular")).presentAccessoryCircular();
  else if (n === 6) await (await build("accessoryInline")).presentAccessoryInline();
  else if (n === 7) {
    const now = (readJSON("config.json") || {}).tap === "webapp" ? "link" : "webapp";
    writeJSON("config.json", { tap: now });
    await tell("Tap method changed", now === "webapp"
      ? "Method B: web app link. Tap the widget after it refreshes and see if the app opens."
      : "Method A: normal link.");
  }
}

try {
  if (config.runsInWidget || config.runsInAccessoryWidget) {
    Script.setWidget(await build(config.widgetFamily, args.widgetParameter));
  } else if (args.queryParameters && args.queryParameters.v) {
    await saveState(args.queryParameters);
  } else {
    await menu();
  }
} catch (e) {
  if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(message("TopikWidget: " + e.message));
  else await tell("Something went wrong", String(e.message || e));
}
Script.complete();
