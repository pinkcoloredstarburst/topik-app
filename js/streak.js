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

export { dayNumber, viewStreak, completeDay };
