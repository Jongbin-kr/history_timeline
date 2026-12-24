#!/usr/bin/env python3
"""private/sheet.json(시트 원본)으로 공개용 data/*.csv와 docs/data.js를 만든다.

기본은 "내 생각"을 비우고 만든다. 함께 공개하려면: python3 build.py --with-thoughts
"""
import csv, datetime, json, pathlib, re, sys
root = pathlib.Path(__file__).parent
src = root / 'private/sheet.json'
raw = json.loads(src.read_text(encoding='utf-8'))
keep = '--with-thoughts' in sys.argv
out = {}
for key, name in (('items', '항목'), ('eras', '시대·사조')):
    head, *rows = raw[key]
    hide = head.index('내 생각')
    clean = [head]
    for r in rows:
        r = [str(c) for c in r] + [''] * (len(head) - len(r))
        if not keep:
            r[hide] = ''
        # 구글 링크 뒤에 붙는 계정 번호(ouid) 등을 뗀다
        clean.append([re.sub(r'(docs\.google\.com/\S+?/edit)\?[^\s"]*', r'\1', c) for c in r])
    out[key] = clean
    with open(root / f'data/{name}.csv', 'w', newline='', encoding='utf-8') as f:
        csv.writer(f).writerows(clean)
d = datetime.date.fromtimestamp(src.stat().st_mtime)
out['savedAt'] = f'{d.year}년 {d.month}월 {d.day}일'
(root / 'docs/data.js').write_text('window.TIMELINE_SNAPSHOT=' + json.dumps(out, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
print('내 생각:', '포함' if keep else '제외', '|', len(out['items']) - 1, '항목,', len(out['eras']) - 1, '시대·사조')
