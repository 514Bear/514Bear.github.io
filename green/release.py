#!/usr/bin/env python3
"""「一週一籠」每週上線：把 Dropbox 拿到的那一篇（稿子和圖）放進網站，再重做網頁。

    python3 green/release.py <稿子檔> <圖檔> <上線日，例如 2027-01-15>

兩個檔可以是純文字，也可以是 Dropbox 連接器存下來的 JSON（有 title 和 text）。
檔名要像 2027-01-15_第1章_story-01.txt 和 圖_story-01.txt。有任何一項不對就停下來，什麼都不寫。
"""
import base64, datetime, difflib, hashlib, json, os, re, subprocess, sys

GREEN = os.path.dirname(os.path.abspath(__file__))
OG = os.path.join(os.path.dirname(GREEN), 'og')

def stop(why): sys.exit('停：' + why)

def load(path):
    raw = open(path, encoding='utf-8-sig').read()
    try: d = json.loads(raw)
    except ValueError: return os.path.basename(path), raw
    if isinstance(d, list): d = next((x for x in d if isinstance(x, dict) and 'text' in x), {})
    if isinstance(d.get('text'), str) and 'title' not in d: d = json.loads(d['text'])
    return d['title'], d['text']

def pictures(text):
    """每個檔：一行「檔名 大小 SHA-256」，下面是 base64。短的稿子也附一份原稿，用來對有沒有漏字"""
    out, now = {}, None
    for line in text.replace('\r', '').split('\n'):
        m = re.fullmatch(r'([\w-]+\.(?:png|jpg|txt)) (\d+) ([0-9a-f]{64})', line.strip())
        if m: now = m[1]; out[now] = [int(m[2]), m[3], '']
        elif line.strip() and now: out[now][2] += line.strip()
    done = {}
    for name, (size, digest, data) in out.items():
        try: raw = base64.b64decode(data)
        except ValueError: stop('圖檔不完整：' + name)
        if len(raw) != size or hashlib.sha256(raw).hexdigest() != digest: stop('圖檔不完整：' + name)
        done[name] = raw
    return done

def main(story, pics, day):
    datetime.date.fromisoformat(day)
    title, text = load(story); ptitle, ptext = load(pics)
    m = re.fullmatch(r'(\d{4}-\d\d-\d\d)_[^_]+_(story-[a-z0-9]+)\.txt', title)
    if not m: stop('稿子的檔名不對：' + title)
    when, slug = m.groups()
    if when != day: stop('稿子是 %s 的，不是 %s 的' % (when, day))
    if ptitle != '圖_%s.txt' % slug: stop('圖檔不是這一篇的：' + ptitle)
    text = text.replace('\r', '').strip('\n') + '\n'
    lines = text.split('\n'); head = [x.strip() for x in lines[0].split('｜')]
    if len(head) != 4 or not all(head): stop('第一行要有四格：' + lines[0])
    if head[2] != day: stop('第一行的日期是 %s，和檔名不同' % head[2])
    if len(''.join(lines[1:])) < 200: stop('內文太短，可能沒有拿完整')
    if '永續這一科，我沒學過' in text: stop('內文出現書名，先問過吳醫師')
    pic = pictures(ptext); first = pic.pop(slug + '.txt', None)
    if first:
        a, b = [[x.strip() for x in t.replace('\r', '').split('\n') if x.strip()] for t in (first.decode('utf-8-sig'), text)]
        for x in difflib.ndiff(a, b):
            if x[0] in '-+': print('和原稿不同：' + x)
    need = {x[1:].split('｜')[0].strip() for x in lines if x.startswith('!')} | {slug + '.jpg'}
    if need != set(pic): stop('稿子用到的圖 %s，和圖檔 %s 不同' % (sorted(need), sorted(pic)))
    if os.path.exists(os.path.join(GREEN, 'stories', slug + '.txt')): stop('這一篇已經上線了：' + slug)
    open(os.path.join(GREEN, 'stories', slug + '.txt'), 'w', encoding='utf-8').write(text)
    for name, raw in pic.items(): open(os.path.join(OG if name == slug + '.jpg' else GREEN, name), 'wb').write(raw)
    subprocess.run([sys.executable, '-B', os.path.join(GREEN, 'stories.py'), os.path.join(GREEN, 'index.html'), day], check=True)
    print('做好了：%s　%s，https://bearwu.pages.dev/green/%s' % (head[0], head[1], slug))

if __name__ == '__main__': main(*sys.argv[1:4])
