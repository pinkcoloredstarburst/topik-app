"""Turn the official NIKL level workbook into two plain text tables.
Usage: python3 tools/extract_level_lists.py <workbook.xlsx>
Source and licence: see RESEARCH.md (KOGL Type 1, attribution)."""
import csv, pathlib, sys
import openpyxl

out = pathlib.Path(__file__).resolve().parent.parent / "sources"
wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
clean = lambda v: " ".join(str(v).split()) if v is not None else ""

def dump(sheet, name, header, cols):
    rows = list(wb[sheet].iter_rows(values_only=True))[1:]
    with open(out / name, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n")
        w.writerow(header)
        for r in rows:
            w.writerow([clean(r[c]).replace("급", "") if c == 2 else clean(r[c]) for c in cols])

dump("어휘", "nikl_vocabulary_levels.tsv", ["no", "level", "word", "pos", "guide"], [0, 2, 3, 4, 5])
dump("문법", "nikl_grammar_levels.tsv", ["no", "level", "category", "form", "variants", "meaning"], [0, 2, 3, 4, 5, 6])
