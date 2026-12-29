"""Builds the workbook for a teacher's review: npx tsx scripts/review.ts > review.json && python3 scripts/review.py review.json out.xlsx"""
import json, sys
from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation

d = json.load(open(sys.argv[1], encoding='utf-8')); wb = Workbook(); S = ['Physics', 'Chemistry', 'Mathematics', 'Biology']
F = lambda **k: Font(name='Arial', size=k.pop('size', 10), **k)
HEAD, INPUT, line = PatternFill('solid', fgColor='1F2A5A'), PatternFill('solid', fgColor='FFF9DB'), Side(style='thin', color='D5D9E8')
wrap, box = Alignment(wrap_text=True, vertical='top'), Border(bottom=line)

def table(name, cols, rows, asks):
    """asks: (header, width, dropdown or None). They stand on the right, in yellow."""
    ws = wb.create_sheet(name); heads = [c[0] for c in cols] + [a[0] for a in asks]
    for i, h in enumerate(heads, 1):
        c = ws.cell(1, i, h); c.font = F(bold=True, color='FFFFFF'); c.fill = HEAD; c.alignment = Alignment(wrap_text=True, vertical='center')
        ws.column_dimensions[L(i)].width = (cols + asks)[i - 1][1]
    ws.row_dimensions[1].height = 34
    for r, row in enumerate(rows, 2):
        high = 1
        for i, (_h, w, key) in enumerate(cols, 1):
            v = str(row[key]) if not isinstance(row[key], int) else row[key]; c = ws.cell(r, i, v)
            if isinstance(v, str): c.data_type = 's'      # "= ..." is text here, not a formula
            c.font = F(); c.alignment = wrap; c.border = box
            high = max(high, sum(-(-max(1, len(p)) // max(1, int(w * 0.95))) for p in str(v).split('\n')))
        for i in range(len(cols) + 1, len(heads) + 1): c = ws.cell(r, i); c.fill = INPUT; c.font = F(); c.alignment = wrap; c.border = box
        ws.row_dimensions[r].height = min(400, 13.5 * high + 5)
    end = len(rows) + 1
    for k, (_h, _w, options) in enumerate(asks, len(cols) + 1):
        if not options: continue
        v = DataValidation(type='list', formula1=f'"{options}"', allow_blank=True); v.error = 'Choose from the list, and write the rest in Comment.'; ws.add_data_validation(v); v.add(f'{L(k)}2:{L(k)}{end}')
        ws.conditional_formatting.add(f'{L(k)}2:{L(k)}{end}', CellIsRule(operator='equal', formula=['"Fix"'], fill=PatternFill('solid', bgColor='F9C9C9')))
    ws.freeze_panes = 'C2'; ws.auto_filter.ref = f'A1:{L(len(heads))}{end}'; ws.sheet_view.zoomScale = 90
    ws.page_setup.orientation = 'landscape'; ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0; ws.sheet_properties.pageSetUpPr.fitToPage = True; ws.print_title_rows = '1:1'
    return end

OK = 'OK,Fix'
t = table('Topics', [('Subject', 12, 'subject'), ('Topic', 24, 'topic'), ('Chapter', 20, 'chapter'), ('Class', 7, 'class'), ('Exam', 12, 'exam'), ('Explanation', 62, 'text'), ('Check question', 34, 'question'), ('Options', 34, 'options'), ('Answer given', 24, 'answer'), ('Reason given', 32, 'why'), ('Id', 14, 'id')], d['topics'], [('Explanation', 13, OK), ('Question and answer', 13, OK), ('Difficulty', 13, 'Too easy,Right,Too hard'), ('Comment: what should it say?', 44, None)])
q = table('Questions', [('Subject', 12, 'subject'), ('Question', 52, 'prompt'), ('Chapter', 20, 'chapter'), ('Level', 9, 'level'), ('Options', 32, 'options'), ('Answer given', 20, 'answer'), ('Solution given', 46, 'why'), ('Kind', 16, 'kind'), ('Id', 18, 'id')], d['questions'], [('Question and answer', 13, OK), ('Level fits', 13, 'Too easy,Right,Too hard'), ('Comment: what should it say?', 44, None)])
f = table('Facts', [('Subject', 12, 'subject'), ('Question', 56, 'ask'), ('Chapter', 22, 'chapter'), ('Term', 30, 'term'), ('Fact', 50, 'fact'), ('Id', 10, 'id')], d['facts'], [('Correct', 13, OK), ('Comment: what should it say?', 44, None)])
CHECKS = [('Chapters', 'Open Subjects and compare your subject with the official syllabus. Is a chapter or topic missing, extra, or in the wrong place?'), ('Practice', 'Do one practice set of 10 questions in a chapter you teach. Is every solution right and clear?'), ('Scoring', 'Take a chapter test. Note how many you got right and wrong before you submit. Are the marks 4 × right − wrong?'), ('Scoring', 'Leave one question empty. Does it count as 0?'), ('Typed answers (JEE)', 'In the short JEE mock, type a whole number. Is the right one accepted and a wrong one marked −1?'), ('Difficulty', 'Do the short mock for your exam. Is the mix of easy, medium and hard questions close to the real paper?'), ('Classroom', 'Make a classroom. Ask a student or colleague to join with the code. Do they appear?'), ('Set work', 'Set a chapter test with a due date. After the student takes it, are the marks you see the same as theirs?'), ('Reports', 'Open the student report and “How the class is doing”. Do the weak chapters match what the student got wrong?'), ('Download', 'Press “Download as CSV”. Does the file open, with the same numbers?'), ('Doubt helper', 'Ask three questions your students often ask. Are the answers right and at the right level?')]
c = table('Try the site', [('Part', 20, 'part'), ('What to do', 84, 'do')], [{'part': a, 'do': b} for a, b in CHECKS], [('Result', 13, OK), ('Comment', 60, None)])

ws = wb['Sheet']; ws.title = 'Start here'; ws.sheet_view.showGridLines = False
for col, w in zip('ABCDEFGH', (30, 16, 16, 16, 16, 16, 16, 16)): ws.column_dimensions[col].width = w
def say(cell, text, **k): ws[cell] = text; ws[cell].font = F(**k); ws[cell].alignment = Alignment(wrap_text=True, vertical='top')
say('A1', 'JEEVERSE: review by a teacher', size=16, bold=True); ws['A1'].alignment = Alignment(); say('A2', 'https://jeeverse-kethan.onrender.com', color='4338CA'); ws['A2'].alignment = Alignment()
LINES = ['Thank you for checking. Nobody who teaches these subjects has reviewed this content yet, so please be strict.', '1. Filter the sheets Topics, Questions and Facts by your subject. You do not have to do the other subjects.', '2. Fill in the yellow cells only. Choose OK or Fix. For every Fix, write in Comment what it should say.', '3. In the sheet Try the site, use the website as a teacher. Make an account and choose Teacher.', '4. Sign below when you are done. A part that is still empty counts as not reviewed.', 'If time is short: Topics first, then Questions marked hard, then Facts.']
for i, x in enumerate(LINES, 4): ws.merge_cells(f'A{i}:H{i}'); say(f'A{i}', x); ws.row_dimensions[i].height = 17
say('A11', 'Example of a filled-in row', bold=True)
for i, (h, v) in enumerate([('Topic', 'Friction'), ('Explanation', 'OK'), ('Question and answer', 'Fix'), ('Difficulty', 'Right'), ('Comment', 'State that the floor is level.')]):
    a, b = ws.cell(12, i + 1, h), ws.cell(13, i + 1, v); a.font = F(bold=True, color='FFFFFF'); a.fill = HEAD; a.alignment = wrap; b.font = F(italic=True); b.alignment = wrap; b.border = box
ws.row_dimensions[12].height = 28; ws.row_dimensions[13].height = 28
say('A15', 'How far the review is', bold=True, size=12)
for i, h in enumerate(['Subject', 'Topics', 'Topics reviewed', 'Questions', 'Questions reviewed', 'Facts', 'Facts reviewed', 'Marked Fix'], 1): a = ws.cell(16, i, h); a.font = F(bold=True, color='FFFFFF'); a.fill = HEAD; a.alignment = wrap
ws.row_dimensions[16].height = 28
R = lambda sheet, col, end: f"{sheet}!${col}$2:${col}${end}"
for r, s in enumerate(S, 17):
    k = f'$A{r}'
    row = [s, f"=COUNTIF({R('Topics','A',t)},{k})", f"=COUNTIFS({R('Topics','A',t)},{k},{R('Topics','L',t)},\"?*\",{R('Topics','M',t)},\"?*\")", f"=COUNTIF({R('Questions','A',q)},{k})", f"=COUNTIFS({R('Questions','A',q)},{k},{R('Questions','J',q)},\"?*\")", f"=COUNTIF({R('Facts','A',f)},{k})", f"=COUNTIFS({R('Facts','A',f)},{k},{R('Facts','G',f)},\"?*\")",
           '=' + '+'.join(f'COUNTIFS({R(a,"A",e)},{k},{R(a,b,e)},"Fix")' for a, b, e in (('Topics', 'L', t), ('Topics', 'M', t), ('Questions', 'J', q), ('Facts', 'G', f)))]
    for i, v in enumerate(row, 1): x = ws.cell(r, i, v); x.font = F(); x.border = box
for i, v in enumerate(['All subjects'] + [f'=SUM({L(n)}17:{L(n)}20)' for n in range(2, 9)], 1): x = ws.cell(21, i, v); x.font = F(bold=True)
say('A22', 'A topic counts as reviewed when both its explanation and its question are judged.', color='5B6280'); ws['A22'].alignment = Alignment()
say('A24', 'Approval', bold=True, size=12)
for i, x in enumerate(['Name', 'School or institute', 'Subject and classes taught', 'Date', 'Approved, approved after the fixes, or not approved'], 25):
    say(f'A{i}', x); ws.merge_cells(f'B{i}:E{i}')
    for col in 'BCDE': ws[f'{col}{i}'].fill = INPUT; ws[f'{col}{i}'].border = box
ws.row_dimensions[29].height = 28
v = DataValidation(type='list', formula1='"Approved,Approved after the fixes,Not approved"', allow_blank=True); ws.add_data_validation(v); v.add('B29')
ws.page_setup.orientation = 'landscape'; ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 1; ws.sheet_properties.pageSetUpPr.fitToPage = True
wb.save(sys.argv[2]); print(len(d['topics']), len(d['questions']), len(d['facts']))
