"""Check the extracted official lists against the official totals per level."""
import collections, csv, pathlib, sys

src = pathlib.Path(__file__).resolve().parent.parent / "sources"
WORDS = {"1": 735, "2": 1100, "3": 1655, "4": 2200, "5": 2365, "6": 2580}
GRAMMAR = {"1": 45, "2": 45, "3": 67, "4": 67, "5": 56, "6": 56}
bad = 0
for name, want, key in (("nikl_vocabulary_levels.tsv", WORDS, ("word", "pos")),
                        ("nikl_grammar_levels.tsv", GRAMMAR, ("level", "category", "form", "meaning"))):
    rows = list(csv.DictReader(open(src / name, encoding="utf-8"), delimiter="\t"))
    got = dict(collections.Counter(r["level"] for r in rows))
    dup = [k for k, n in collections.Counter(tuple(r[c] for c in key) for r in rows).items() if n > 1]
    gaps = [r["no"] for r in rows if not (r["no"] and r[key[0]] and r[key[1]])]
    ids = [int(r["no"]) for r in rows] == list(range(1, len(rows) + 1))
    ok = got == want and not dup and not gaps and ids
    bad += not ok
    print("PASS" if ok else "FAIL", name, len(rows), got, "duplicates:", dup, "gaps:", gaps, "numbering ok:", ids)
sys.exit(bool(bad))
