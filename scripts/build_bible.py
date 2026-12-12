"""
개역한글 본문을 앱용 파일로 만드는 스크립트.

원본: crizin/bible-db 의 data/krv (대한성서공회 holybible.or.kr 와 bible.bskorea.or.kr 두 곳에서 받은 본문)
- holybible 본문을 기준으로 쓰고 (한국 성경 장·절 구분, 31,101절)
- bskorea 본문과 한 절씩 대조해 글자가 다른 곳은 아래 FIXES 로 확정한다.

사용법: python3 scripts/build_bible.py <krv_holybible.jsonl> <krv_bskorea.jsonl> <출력 폴더>
"""
import collections
import difflib
import json
import re
import sys
from pathlib import Path

# 두 원본이 다른 곳: (책, 장, 절) -> (틀린 글자, 맞는 글자).
# 세 번째 본문(Blue Letter Bible 한국어)과 비교해 세 곳 중 두 곳이 같은 쪽으로 정함. 보고서: docs/bible-crosscheck.md
FIXES = {
    ('GEN', 27, 41): ('가까웠은즉', '가까왔은즉'),
    ('1KI', 18, 27): ('.....', '…'),
    ('1CH', 14, 11): ('바알브라심으로', '바알부라심으로'),
    ('JOB', 29, 18): ('많은 것이라', '많을 것이라'),
    ('MAT', 16, 5): ('갈째', '갈쌔'),
    ('LUK', 4, 40): ('각색병', '각색 병'),
    ('ACT', 19, 27): ('경홀이', '경홀히'),
    ('ROM', 11, 30): ('이스라엘에 순종치', '이스라엘의 순종치'),
    ('1CO', 9, 15): ('...', '……'),
    ('EPH', 3, 1): ('......', '……'),
}

EN_NAMES = [
    'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth',
    '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra',
    'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Songs',
    'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
    'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah',
    'Malachi', 'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians',
    '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians',
    '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James',
    '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation',
]

norm = lambda s: re.sub(r'[\s\.,;:!\?\'"“”‘’·…―\-\(\)\[\]]', '', s)


def main(h_path, b_path, out_dir):
    H = [json.loads(l) for l in open(h_path, encoding='utf-8')]
    B = [json.loads(l) for l in open(b_path, encoding='utf-8')]

    applied = set()
    for v in H:
        key = (v['code'], v['chapter'], v['verse'])
        if key in FIXES:
            wrong, right = FIXES[key]
            assert wrong in v['text'], key
            v['text'] = v['text'].replace(wrong, right)
            applied.add(key)
        v['text'] = re.sub(r'\s+', ' ', v['text']).strip()
    assert applied == set(FIXES), set(FIXES) - applied

    # 고친 뒤 다시 대조: 남은 차이를 출력 (장·절 나눔 차이와 '포함되어 있음' 표시는 정상)
    byh, byb = collections.defaultdict(list), collections.defaultdict(list)
    for v in H:
        byh[v['book']].append(v)
    for v in B:
        byb[v['book']].append(v)
    same = remaining = 0
    for book in sorted(byh):
        ht = [norm(v['text']) for v in byh[book]]
        bt = [norm(v['text']) for v in byb[book]]
        for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, ht, bt, autojunk=False).get_opcodes():
            if tag == 'equal':
                same += i2 - i1
            elif ''.join(ht[i1:i2]) != ''.join(bt[j1:j2]):
                for v in byh[book][i1:i2]:
                    remaining += 1
                    print('남은 차이', v['code'], v['chapter'], v['verse'], v['text'][:50], file=sys.stderr)
    print(f'대조: 같은 절 {same}, 남은 차이 {remaining}', file=sys.stderr)

    out = Path(out_dir)
    (out / 'books').mkdir(parents=True, exist_ok=True)
    books = []
    for book in sorted(byh):
        verses = byh[book]
        chapters = collections.OrderedDict()
        for v in verses:
            chapters.setdefault(v['chapter'], []).append(v)
        data = []
        for ch, vs in chapters.items():
            assert [v['verse'] for v in vs] == list(range(1, len(vs) + 1)), (verses[0]['code'], ch)
            data.append([v['text'] for v in vs])
        assert list(chapters) == list(range(1, len(chapters) + 1))
        code = verses[0]['code']
        (out / 'books' / f'{book:02d}.json').write_text(
            json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        books.append({
            'n': book, 'code': code, 'ko': verses[0]['name_kr'], 'en': EN_NAMES[book - 1],
            'chapters': len(data), 'nt': book >= 40,
        })
    assert len(books) == 66 and sum(1 for _ in H) == 31101
    (out / 'books.json').write_text(json.dumps(books, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'책 {len(books)}권, 장 {sum(b["chapters"] for b in books)}, 절 {len(H)}', file=sys.stderr)


if __name__ == '__main__':
    main(*sys.argv[1:4])
