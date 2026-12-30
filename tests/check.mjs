// node tests/check.mjs : streak rules, word data, and the widget script in a pretend Scriptable.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { completeDay, dayNumber, viewStreak } from "../js/streak.js";

const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
let count = 0;
const test = async (name, fn) => { await fn(); count++; console.log("ok  " + name); };

const HOUR = 3600000, DAY = 24 * HOUR;
const at = (iso, tz) => Date.parse(iso + "Z") - tz * 60000; // local time in zone tz
const noon = Date.parse("2027-01-04T11:00:00Z");            // 12:00 in Serbia, UTC+1
const after = (days, tz = 60) => { let s = null; for (let i = 0; i < days; i++) s = completeDay(s, noon + i * DAY, tz); return s; };

await test("no progress is streak 0", () => assert.equal(viewStreak(null, noon, 60).streak, 0));
await test("a day counts once", () => { const s = after(1); assert.equal(completeDay(s, noon + HOUR, 60), s); });
await test("late evening and just after midnight are two days", () => {
  let s = completeDay(null, at("2027-01-04T23:58:00", 60), 60);
  s = completeDay(s, at("2027-01-05T00:03:00", 60), 60);
  assert.equal(s.streak, 2);
});
await test("today not finished yet keeps the streak", () => {
  const v = viewStreak(after(3), noon + 3 * DAY, 60);
  assert.deepEqual([v.streak, v.done, v.week], [3, false, "0001110"]);
});
await test("freezes: one per 7 days, never more than 2", () => {
  assert.deepEqual([6, 7, 14, 21, 28].map(n => after(n).freezes), [0, 1, 2, 2, 2]);
});
for (const [days, freezes] of [[3, 0], [7, 1], [14, 2]]) {
  for (const missed of [1, 2, 3]) {
    await test(`${missed} missed with ${freezes} freezes`, () => {
      const s = after(days), now = noon + (days - 1 + missed + 1) * DAY, v = viewStreak(s, now, 60);
      const kept = missed <= freezes;
      assert.equal(v.streak, kept ? days : 0);
      assert.equal(v.freezes, kept ? freezes - missed : 0);
      assert.equal(completeDay(s, now, 60).streak, kept ? days + 1 : 1);
    });
  }
}
await test("week row shows used freezes, and stays right after finishing", () => {
  const s = after(7), now = noon + 8 * DAY;
  assert.equal(viewStreak(s, now, 60).week, "11111f0");
  assert.equal(viewStreak(completeDay(s, now, 60), now, 60).week, "11111f1");
});
await test("flying west (Serbia to New York) never breaks or doubles a day", () => {
  const s = completeDay(after(2), at("2027-01-06T01:00:00", 60), 60); // Jan 6 in Serbia, still Jan 5 in New York
  const v = viewStreak(s, at("2027-01-05T20:00:00", -300), -300);
  assert.deepEqual([v.streak, v.done], [3, true]);
  assert.equal(completeDay(s, at("2027-01-07T09:00:00", -300), -300).streak, 4);
});
await test("flying east over the date line does not cost the skipped date", () => {
  let s = completeDay(null, at("2027-01-04T20:00:00", -480), -480);   // Los Angeles
  const now = at("2027-01-06T19:00:00", 540);                         // Seoul, Jan 5 never happened
  const v = viewStreak(s, now, 540);
  assert.deepEqual([v.streak, v.week], [1, "00001s0"]);
  s = completeDay(s, now, 540);
  assert.equal(s.streak, 2);
});
await test("after a long flight east only one date is forgiven", () => {
  const s = completeDay(null, at("2027-01-04T20:00:00", -480), -480);
  assert.equal(viewStreak(s, at("2027-01-07T09:00:00", 540), 540).streak, 0);
});
await test("summer time does not forgive a missed day", () => {
  const s = completeDay(null, at("2027-03-27T12:00:00", 60), 60);
  assert.equal(viewStreak(s, at("2027-03-29T12:00:00", 120), 120).streak, 0);
});
await test("summer time change keeps the streak", () => {
  const s = completeDay(null, at("2027-03-27T23:30:00", 60), 60);
  assert.equal(completeDay(s, at("2027-03-28T23:30:00", 120), 120).streak, 2);
});

// ---------- Word data ----------
const manifest = JSON.parse(read("data/manifest.json"));
const official = new Map(read("sources/nikl_vocabulary_levels.tsv").trim().split("\n").slice(1).map(l => {
  const [no, level, word] = l.split("\t"); return [Number(no), { level: Number(level), forms: word.split(/[/∙·‧]/).map(x => x.trim().replace(/\d+$/, "")) }];
}));
for (const [level, info] of Object.entries(manifest.levels)) {
  await test("word data, level " + level, () => {
    const words = JSON.parse(read(info.file)), ids = new Set();
    assert.equal(words.length, info.words);
    for (const w of words) {
      for (const k of ["id", "ko", "en", "pos", "level", "topic", "ex", "exEn"]) assert.ok(w[k], `${w.ko}: ${k} is missing`);
      assert.ok(!ids.has(w.id), "duplicate " + w.id); ids.add(w.id);
      assert.ok(official.get(w.id).forms.includes(w.ko), `${w.ko} does not match official number ${w.id}`);
      assert.equal(w.level, official.get(w.id).level);
      if (/verb$|adjective/.test(w.pos) && w.ko.endsWith("다")) assert.ok(w.present && w.past, w.ko + ": forms are missing");
      const stem = w.ko.replace(/다$/, "");
      assert.ok([w.ko, stem, w.present, w.past].some(x => x && w.ex.includes(x)), `${w.ko} is not in its example`);
    }
  });
}

// ---------- Widget script ----------
const script = read("TopikWidget.js");
await test("widget script has the same streak rules as the app", () => {
  assert.equal(script.match(/\/\/ <streak>\n([\s\S]*?)\n\/\/ <\/streak>/)[1], read("js/streak.js").split("\nexport ")[0].trim());
});

const disk = new Map();
async function runWidget({ family = null, param = null, query = {}, now = noon, online = true }) {
  const out = { texts: [], alerts: [], url: null };
  const chain = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : chain()), apply: () => chain(), construct: () => chain(), set: () => true });
  class Stack {
    addText(t) { out.texts.push(t); return {}; } addStack() { return new Stack(); } addSpacer() {} addImage() { return { centerAlignImage() {} }; }
    setPadding() {} centerAlignContent() {}
  }
  class Alert { addAction() {} addCancelAction() {} async presentAlert() { out.alerts.push(this.title + " | " + this.message); return 0; } async presentSheet() { out.alerts.push("menu"); return -1; } }
  class Request { constructor(u) { this.u = u; this.response = { statusCode: 200 }; } async loadJSON() { if (!online) throw new Error("offline"); return JSON.parse(read(this.u.split("/topik-app/")[1])); } }
  class DrawContext { getImage() { return {}; } drawTextInRect(t) { out.texts.push(t); } setStrokeColor() {} setLineWidth() {} strokeEllipse() {} setTextAlignedCenter() {} setTextColor() {} setFont() {} }
  class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } getTimezoneOffset() { return -60; } }
  const FileManager = { local: () => ({ documentsDirectory: () => "/d", joinPath: (a, b) => a + "/" + b, fileExists: p => disk.has(p), createDirectory() {}, readString: p => disk.get(p), writeString: (p, t) => disk.set(p, t) }) };
  const env = {
    FileManager, Request, Alert, DrawContext, Date: FakeDate, ListWidget: class extends Stack {}, Color: chain(), Font: chain(), Size: chain(), Rect: chain(), SFSymbol: chain(),
    Pasteboard: { pasteString: () => "" }, Script: { setWidget(w) { out.url = w.url; out.next = w.refreshAfterDate; }, complete() {} },
    config: { runsInWidget: !!family, runsInAccessoryWidget: /^acc/.test(family || ""), widgetFamily: family }, args: { queryParameters: query, widgetParameter: param }
  };
  const AsyncFunction = (async () => {}).constructor;
  await new AsyncFunction(...Object.keys(env), script)(...Object.values(env));
  return out;
}
const state = (s, extra = {}) => ({ v: "1", s: String(s.streak), f: String(s.freezes), l: String(s.last), z: String(s.tz), h: s.hist, w: "3", lv: "1", r: "217.114.655", ...extra });

await test("widget before any setup and without internet explains itself", async () => {
  const o = await runWidget({ family: "accessoryRectangular", online: false });
  assert.match(o.texts[0], /No words yet/);
});
await test("Save to widget stores the state and confirms", async () => {
  const o = await runWidget({ query: state(after(5)), now: noon + 4 * DAY });
  assert.match(o.alerts[0], /Saved to widget \| Streak: 5, done today\nRusty words: 3\n20 words/);
});
await test("all five widget shapes draw", async () => {
  for (const family of ["small", "medium", "accessoryRectangular", "accessoryCircular", "accessoryInline"]) {
    const o = await runWidget({ family, now: noon + 4 * DAY });
    assert.ok(o.texts.length && !/TopikWidget:/.test(o.texts[0]), family + ": " + o.texts);
    assert.ok(o.next > noon + 4 * DAY && o.next <= noon + 4 * DAY + 31 * 60000);
    assert.match(o.url, /^https:/);
  }
});
await test("widget and app show the same streak on every later day", async () => {
  for (const days of [3, 7, 14]) {
    const s = after(days);
    await runWidget({ query: state(s) });
    for (let d = days - 1; d < days + 5; d++) {
      const o = await runWidget({ family: "accessoryCircular", now: noon + d * DAY });
      assert.equal(o.texts[0], String(viewStreak(s, noon + d * DAY, 60).streak));
    }
  }
});
await test("rusty list shows only rusty words", async () => {
  const seen = new Set();
  for (let i = 0; i < 12; i++) seen.add((await runWidget({ family: "accessoryRectangular", param: "Rusty ", now: noon + i * 30 * 60000 })).texts[0]);
  assert.deepEqual([...seen].sort(), ["날씨", "맛있다", "친구"].sort());
});
await test("every word appears once before any repeats, and the same time gives the same word", async () => {
  const show = i => runWidget({ family: "accessoryRectangular", param: "topik1", now: noon + i * 30 * 60000 }).then(o => o.texts[0]);
  const base = 20 * Math.ceil(dayNumber(noon, 60) * 48 / 20) - dayNumber(noon, 60) * 48 - 24;
  const seen = new Set();
  for (let i = 0; i < 20; i++) seen.add(await show(base + i));
  assert.equal(seen.size, 20);
  assert.equal(await show(3), await show(3));
});
await test("without internet the widget uses its saved words, even when old", async () => {
  const o = await runWidget({ family: "accessoryInline", now: noon + 40 * DAY, online: false });
  assert.match(o.texts[0], / · /);
});
await test("a broken link is reported and does not erase the state", async () => {
  const before = disk.get("/d/topik/state.json");
  const o = await runWidget({ query: { v: "1", s: "x" } });
  assert.match(o.alerts[0], /Something went wrong/);
  assert.equal(disk.get("/d/topik/state.json"), before);
});

console.log(`\n${count} checks passed`);
