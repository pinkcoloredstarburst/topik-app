# Plan

To continue in a new session, write **continue**. Claude reads this file first, then `RESEARCH.md` and `CONTENT_STATUS.md`.

## Where we are

| Stage | Content | State |
|---|---|---|
| 1 | Research and plan | Done 2026-12-30 |
| 2 | Small test: 20 words, audio, Save to widget, first widgets | **Next.** Needs GitHub access (below). Then STOP until confirmed on the iPhone |
| 3 | All 1,835 level 1-2 words, quick check, Refresh / New, reviews, streak, exam plan, finished widgets | - |
| 4 | Level 1-2 grammar (90), 10 questions per TOPIK I type, 1 mock test | - |
| 5 | Level 3 words (1,655) and grammar (67), 10 per TOPIK II type, 1 mock test | - |
| 6 | 30 questions per type, 3 mock tests per exam | - |
| 7 | Levels 4, 5, 6, one at a time | - |
| 8 | Final check | - |

### Waiting for the user
1. **GitHub access**: Claude can read this repository but not save to it. Connect at https://claude.ai/connect-github and install the Claude GitHub App on `topik-app`.
2. **Test centre**: ask King Sejong Institute Novi Sad (+381 600 913 018) if it holds round 111 on April 11, and its registration dates. Does not block building.

## Decisions

- **Default test date: Sunday April 11, 2027**, not April 10, which is for the Americas. Editable. May 15 is offered as a one-tap alternative.
- **Plain web app without a build step**: HTML, CSS and JavaScript, one data file per level, a service worker for offline use, progress in IndexedDB.
- **Permanent IDs**: each word and grammar point uses its number in the official list. Updates replace content, never progress. Stored progress has a version number and is upgraded in place, with an automatic copy first.
- **Save to widget sends word IDs, not words.** The link stays short and the script already has the word files.
- **Order of new words**: level, then frequency rank (2003 list), then related words together.
- **Grammar source**: the official workbook. data.go.kr is not needed.
- **Past papers are never opened or copied** (NIIED notice, 2026-12-02).
- **Licences**: vocabulary data CC BY-SA, credits on the About screen.

### Streak rules (the same code goes in the app and the widget)
- State sent every time: format version, last completed local date, streak, freezes, last 7 days, words due, level, rusty IDs.
- A day is the phone's local calendar date when the 20-minute goal is finished. A date counts once.
- Missed days = today - last completed date - 1. Freezes cover missed days, one each. If there are not enough, the streak is 0.
- A freeze is earned at every 7 days of streak, at most 2 held.
- Travel: moving the clock back never removes a day. If a flight skips a calendar date but under 36 real hours have passed since the last completed session, no day is missed.
- Test cases: missed 1, 2 and 3 days with 0, 1 and 2 freezes, midnight, summer time, date line both ways, app and widget giving identical results.

## Honest study estimate

102 days from December 30 to April 11. **My assumptions, not measurements:** 60% of the time is vocabulary; no new words in the last 14 days; the quick check takes 7 seconds a word; 30% of level 1-2 is rusty (25 seconds each in total); 20% is new; a new word costs 75 seconds in total before the test.

| Minutes a day | Level 1-2 words | Level 3 words by April 11 (of 1,655) |
|---|---|---|
| 20 | all | about 120 |
| 30 | all | about 550 |
| 40 | all | about 970 |

So all TOPIK I vocabulary is realistic. All level 3 vocabulary is not, even at 40 minutes. With a May 15 test there are 34 more days. The app will replace these assumptions with real numbers after the quick check.

## Risks

| Risk | What we do |
|---|---|
| Installed web app cannot open Scriptable | Stage 2 test. Fallbacks: copy a code that the script reads from the clipboard, or an iOS Shortcut |
| Only one Korean voice | Different pitch and speed, and speaker labels |
| iOS deletes web data | Ask for persistent storage; backup reminder every 2 weeks |
| Wrong meaning for same-spelled words | 374 words at levels 1-2 checked by hand against the guide phrase |
| Ambiguous questions | Second pass as a strict teacher, automatic checks, Report a mistake button |

## Files

- `sources/`: official lists as plain text. `tools/extract_level_lists.py` makes them and `tools/check_sources.py` checks them.
- The full dictionary (84 MB) is not stored. Download: "사전 전체 내려받기" at krdict.korean.go.kr.
- The topik.go.kr and krdict sites often drop connections. Set the cookie `timezone=Asia/Seoul` for TOPIK and retry a few times, slowly.
