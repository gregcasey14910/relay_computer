"""Build records/relay_tests.xlsx from records/relay_tests.csv.

Tabs: Tests (every recorded run), Summary (one row per relay), Charts.
Re-run any time:  python pc/make_report.py
"""

import csv
import os

from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, Reference
from openpyxl.chart.label import DataLabelList
from openpyxl.chart.series import SeriesLabel

NICE = {"A_op_max": "Operate pole A", "B_op_max": "Operate pole B",
        "A_rel_max": "Release pole A", "B_rel_max": "Release pole B",
        "A_hold_max": "Pole A", "B_hold_max": "Pole B"}
NICE_LONG = {"A_op_max": "Worst operate A (ms)", "B_op_max": "Worst operate B (ms)",
             "A_rel_max": "Worst release A (ms)", "B_rel_max": "Worst release B (ms)",
             "A_hold_max": "Worst NO reading A (mV)", "B_hold_max": "Worst NO reading B (mV)"}
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

HERE = os.path.dirname(os.path.abspath(__file__))
REC = os.path.normpath(os.path.join(HERE, "..", "records"))
CSV_PATH = os.path.join(REC, "relay_tests.csv")
OUT = os.path.join(REC, "relay_tests.xlsx")

OP_LIMIT_MS = 15     # firmware MAX_OP_MS / MAX_REL_MS
HOLD_LIMIT_MV = 150  # firmware DIRTY_MV

F = "Arial"
HEAD = Font(name=F, bold=True, color="FFFFFF")
HEAD_FILL = PatternFill("solid", fgColor="1F3A5F")
BODY = Font(name=F)
BOLD = Font(name=F, bold=True)
THIN = Side(style="thin", color="C8CED6")
BOX = Border(top=THIN, bottom=THIN, left=THIN, right=THIN)
PASS_FILL = PatternFill("solid", fgColor="DFF2E1")
FAIL_FILL = PatternFill("solid", fgColor="F9DADA")

NUMERIC = {"cycles", "passed"} | {f"{p}_{f}" for p in "AB" for f in (
    "op_min", "op_avg", "op_max", "rel_min", "rel_avg", "rel_max",
    "bounce_op", "bounce_rel", "hold_avg", "hold_max")}


def header(ws, row, names, widths=None):
    for c, name in enumerate(names, 1):
        cell = ws.cell(row=row, column=c, value=name)
        cell.font, cell.fill, cell.border = HEAD, HEAD_FILL, BOX
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        if widths:
            ws.column_dimensions[get_column_letter(c)].width = widths[c - 1]
    ws.row_dimensions[row].height = 32


def main():
    with open(CSV_PATH, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    cols = list(rows[0].keys()) if rows else []

    wb = Workbook()

    # ---- Tests ---------------------------------------------------------------
    ws = wb.active
    ws.title = "Tests"
    names = ["label"] + cols
    widths = [11] + [18 if c == "timestamp" else (30 if c in ("fail_reasons", "note") else 9)
                     for c in cols]
    header(ws, 1, names, widths)
    for r, row in enumerate(rows, 2):
        # chart label = "R<relay> #<n-th test of that relay>"
        nth = sum(1 for x in rows[:r - 1] if x["relay"] == row["relay"])
        ws.cell(row=r, column=1, value=f"R{row['relay']} #{nth}")
        for c, key in enumerate(cols, 2):
            v = row[key]
            if key == "relay":
                v = int(v)
            elif key in NUMERIC:
                v = float(v) if v not in ("", None) else None
            cell = ws.cell(row=r, column=c, value=v)
            if key.endswith(("_min", "_avg", "_max")) and "hold" not in key:
                cell.number_format = "0.00"
            elif "hold" in key:
                cell.number_format = "0"
        for c in range(1, len(names) + 1):
            cell = ws.cell(row=r, column=c)
            cell.font, cell.border = BODY, BOX
        ws.cell(row=r, column=names.index("result") + 1).fill = (
            PASS_FILL if row["result"] == "PASS" else FAIL_FILL)
    ws.freeze_panes = "D2"
    ws.cell(row=1, column=names.index("A_op_avg") + 1).comment = Comment(
        "Blank for the first two rows: those were typed in from the serial monitor "
        "before the logger existed, and that output had no averages.", "relay_log")
    last = len(rows) + 1
    col = {n: names.index(n) + 1 for n in names}

    # ---- Summary -------------------------------------------------------------
    sm = wb.create_sheet("Summary")
    snames = ["Relay", "Tests", "Passed tests", "Latest result",
              "Worst operate A (ms)", "Worst operate B (ms)",
              "Worst release A (ms)", "Worst release B (ms)",
              "Worst NO reading A (mV)", "Worst NO reading B (mV)", "Verdict"]
    header(sm, 1, snames, [8, 8, 10, 10, 12, 12, 12, 12, 13, 13, 12])
    ids = sorted({int(r["relay"]) for r in rows})
    T = "Tests!"
    rng = lambda n: f"{T}${get_column_letter(col[n])}$2:${get_column_letter(col[n])}${last}"
    for i, rid in enumerate(ids, 2):
        sm.cell(row=i, column=1, value=rid)
        sm.cell(row=i, column=2, value=f"=COUNTIF({rng('relay')},A{i})")
        sm.cell(row=i, column=3, value=f'=COUNTIFS({rng("relay")},A{i},{rng("result")},"PASS")')
        sm.cell(row=i, column=4, value=f"=LOOKUP(2,1/({rng('relay')}=A{i}),{rng('result')})")
        for c, key in enumerate(("A_op_max", "B_op_max", "A_rel_max", "B_rel_max",
                                 "A_hold_max", "B_hold_max"), 5):
            cell = sm.cell(row=i, column=c, value=f"=_xlfn.MAXIFS({rng(key)},{rng('relay')},A{i})")
            cell.number_format = "0" if "hold" in key else "0.00"
        sm.cell(row=i, column=11, value=(
            f'=IF(AND(B{i}=C{i},MAX(E{i}:H{i})<=Summary!$B${len(ids) + 4},'
            f'MAX(I{i}:J{i})<=Summary!$B${len(ids) + 5}),"GOOD","REJECT")'))
        for c in range(1, len(snames) + 1):
            sm.cell(row=i, column=c).font = BODY
            sm.cell(row=i, column=c).border = BOX
        sm.cell(row=i, column=11).font = BOLD
    lr = len(ids) + 3
    sm.cell(row=lr, column=1, value="Limits (from the tester firmware)").font = BOLD
    sm.cell(row=lr + 1, column=1, value="Max operate / release (ms)").font = BODY
    sm.cell(row=lr + 1, column=2, value=OP_LIMIT_MS).font = Font(name=F, color="0000FF")
    sm.cell(row=lr + 2, column=1, value="Max NO-closed reading (mV)").font = BODY
    sm.cell(row=lr + 2, column=2, value=HOLD_LIMIT_MV).font = Font(name=F, color="0000FF")
    sm.cell(row=lr + 3, column=1, value=(
        "GOOD = every test passed and worst values within the limits. "
        "Limits match MAX_OP_MS, MAX_REL_MS, DIRTY_MV in Relay_Tester.cpp.")).font = Font(
        name=F, italic=True, color="555555")
    sm.column_dimensions["A"].width = 28


    # ---- Latest (last run of each relay; the charts read this) ----------------
    lt = wb.create_sheet("Latest")
    lkeys = ["A_op_max", "B_op_max", "A_rel_max", "B_rel_max", "A_hold_max", "B_hold_max"]
    lnames = (["Chart label", "Relay", "Last run", "Result", "Runs on file"]
              + [NICE_LONG[k] for k in lkeys] + ["Time limit (ms)", "NO limit (mV)"])
    header(lt, 1, lnames, [9, 7, 18, 8, 8] + [11] * len(lkeys) + [9, 9])
    for i, rid in enumerate(ids, 2):
        lt.cell(row=i, column=1, value=f"R{rid}")
        lt.cell(row=i, column=2, value=rid)
        pick = lambda n: f"=LOOKUP(2,1/({rng('relay')}=$B{i}),{rng(n)})"
        lt.cell(row=i, column=3, value=pick("timestamp"))
        lt.cell(row=i, column=4, value=pick("result"))
        lt.cell(row=i, column=5, value=f"=COUNTIF({rng('relay')},$B{i})")
        for c, k in enumerate(lkeys, 6):
            cell = lt.cell(row=i, column=c, value=pick(k))
            cell.number_format = "0" if "hold" in k else "0.00"
        lt.cell(row=i, column=6 + len(lkeys), value=f"=Summary!$B${lr + 1}")
        lt.cell(row=i, column=7 + len(lkeys), value=f"=Summary!$B${lr + 2}")
        for c in range(1, len(lnames) + 1):
            lt.cell(row=i, column=c).font = BODY
            lt.cell(row=i, column=c).border = BOX
    lt.freeze_panes = "C2"
    llast = len(ids) + 1
    lcol = {k: 6 + j for j, k in enumerate(lkeys)}
    lt.cell(row=llast + 2, column=1, value=(
        "One row per relay: its most recent run, looked up from the Tests tab "
        "(all repeat runs stay there).")).font = Font(name=F, italic=True, color="555555")

    # ---- Charts --------------------------------------------------------------
    ch = wb.create_sheet("Charts")
    ch["A1"] = "Relay test results  -  latest run of each relay (all runs are on the Tests tab)"
    ch["A1"].font = Font(name=F, bold=True, size=13)
    cats = Reference(lt, min_col=1, min_row=2, max_row=llast)

    def bar(title, ytitle, keys, colors, limit_col, ymax=None):
        b = BarChart()
        b.type, b.grouping = "col", "clustered"
        b.title, b.y_axis.title = title, ytitle
        for k, color in zip(keys, colors):
            b.add_data(Reference(lt, min_col=lcol[k], min_row=2, max_row=llast),
                       titles_from_data=False)
            s = b.series[-1]
            s.tx = SeriesLabel(v=NICE[k])
            s.graphicalProperties.solidFill = color
            s.graphicalProperties.line.solidFill = color
            s.dLbls = DataLabelList()
            s.dLbls.showVal = True
            for attr in ("showSerName", "showCatName", "showLegendKey", "showPercent"):
                setattr(s.dLbls, attr, False)
            s.dLbls.position = "outEnd"
            s.dLbls.numFmt = "0" if "hold" in k else "0.0"
        b.set_categories(cats)
        b.gapWidth = 60
        ln = LineChart()
        ln.add_data(Reference(lt, min_col=limit_col, min_row=1, max_row=llast),
                    titles_from_data=True)
        ls = ln.series[0]
        ls.graphicalProperties.line.solidFill = "C0392B"
        ls.graphicalProperties.line.dashStyle = "dash"
        ls.graphicalProperties.line.width = 22000
        ls.smooth = False
        b += ln
        b.y_axis.scaling.min = 0
        if ymax:
            b.y_axis.scaling.max = ymax
        b.roundedCorners = False
        b.legend.position = "b"
        b.legend.overlay = False
        b.title.overlay = False
        b.x_axis.delete = False
        b.y_axis.delete = False
        b.width, b.height = 26, 9.5
        return b

    c1 = bar("Worst operate & release time - latest run per relay  (limit 15 ms)", "ms",
             ["A_op_max", "B_op_max", "A_rel_max", "B_rel_max"],
             ["2E86C1", "85C1E9", "1E8449", "82E0AA"], 6 + len(lkeys), ymax=OP_LIMIT_MS + 3)
    ch.add_chart(c1, "A3")
    c2 = bar("Worst NO-closed reading - latest run per relay  (limit 150 mV)", "mV",
             ["A_hold_max", "B_hold_max"], ["7D3C98", "C39BD3"], 7 + len(lkeys))
    ch.add_chart(c2, "A23")
    ch["A43"] = ("Operate = coil on until COM lands on NO; release = coil off until COM is back "
                 "on NC. NO-closed reading: lower is a cleaner contact (about 70 uA test current).")
    ch["A43"].font = Font(name=F, italic=True, color="555555")

    wb.move_sheet("Charts", offset=-3)
    wb.move_sheet("Latest", offset=-2)   # Charts, Latest, Tests, Summary
    wb.active = 0
    wb.calculation.fullCalcOnLoad = True
    wb.save(OUT)
    print(OUT)


if __name__ == "__main__":
    main()
