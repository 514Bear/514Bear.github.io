#!/usr/bin/env python3
"""更新「腎臟與永續」這一頁。

資料來源是私人的永續資料庫，新聞和貼文各一個分頁。
把兩個分頁的內容各存成一個 JSON（{"values": [[欄名…], [第一列…], …]}），再執行：

    python3 update.py news.json posts.json 2026-12-30 index.html index.html --solo

只放 Status 是「通過」的列。數字照抄，不改；只整理標點、上下標和換行，
並拿掉「原……已刪除」「……已更正」這種內部修訂的說明。
每則新聞另外有一頁（代號.html），LINE、Facebook 分享時才會顯示那一則的標題。
「讀書筆記」和「一週一籠」不在資料庫裡，清單是同一個資料夾的 notes.txt 和 stories.txt，一篇一頁，內容不會被這支程式改到。故事頁由 stories.py 產生。
加了 --solo 時也會更新 sitemap.xml，把這個資料夾的每一頁告訴 Google。
"""
import datetime, glob, html, json, os, re, sys, urllib.parse

SITE = 'https://bearwu.pages.dev/green/'
KINDS = [('hd', '洗腎室'), ('med', '綠色醫療'), ('pow', '能源與政策'), ('air', '全球氣候'), ('sea', '自然碳匯'), ('loop', '循環經濟')]
BY_NAME = {name: k for k, name in KINDS}
KIDNEY = re.compile(r'透析|洗腎|血液淨化|CVVHD|CRRT')
problems = []

def table(path):
    rows = json.load(open(path, encoding='utf-8'))
    rows = rows.get('content', rows)['values']
    head = [re.split(r'[（(]', c)[0].strip() for c in rows[0]]
    return [dict(zip(head, [str(c).strip() for c in r] + [''] * (len(head) - len(r)))) for r in rows[1:] if any(r)]

def tidy(s):
    s = re.sub(r'（[^（）]*(?:已刪除|已更正|第\s*\d+\s*列|上站時)[^（）]*）', '', s)
    s = re.sub(r'原「[^」]*」[^。]*?(?:已刪除|已更正)(?:。|$)', '', s)
    return re.sub(r'^註：', '', s.strip())

def esc(s):
    s = html.escape(s, quote=True)
    s = s.replace('kgCO2e', 'kg CO2e').replace('CO2e', 'CO₂e').replace('CO2', 'CO₂').replace('N2O', 'N₂O').replace('CH4', 'CH₄')
    return s

def bullets(*cells, ours=False):
    """在「；」和句中的「。」切開；括號裡面的不切"""
    out = []
    for cell in cells:
        depth, part = 0, ''
        for ch in tidy(cell):
            depth += (ch in '（(') - (ch in '）)')
            if depth == 0 and ch in '；。':
                out.append(part); part = ''
            else:
                part += ch
        out.append(part)
    return [b for b in (trim(x, ours) for x in out) if b]

def trim(b, ours=False):
    """公園換算不放：「…3,267 噸 ≈ 8.4 座大安森林公園」只留前面的噸數，前面不是噸數就整句不放；只寫「無」或「不換算大安森林公園」的也不放。其他新聞提到本院的句子也先不放（ours：這則本來就是本院的新聞）"""
    b = re.sub(r'[，；]?暫?(?:不|無法)(?:直接)?換算大安森林公園[^，；。]*$', '', tidy(b))
    if b == '無': return ''
    if not ours and re.search(r'台北慈|北慈', b): problems.append('提到本院，先沒有放：' + b); return ''
    if '大安森林公園' in b:
        b = re.split(r'\s*≈', b)[0] if '≈' in b else ''
        if not b.endswith('噸'): return ''
    return re.sub(r'（≈[\d.]+座）', '', b)

def when(s):
    m = re.fullmatch(r'(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?', s)
    if not m: return ''
    return '/'.join(str(int(x)) for x in m.groups() if x)

def stop(s):
    return s if re.search(r'[。！？…」』）]$', s) else s + '。'

def link(u):
    return u if re.match(r'https://[\w.-]+(/|$)', u) else ''

def refs(row):
    names = [x.strip() for x in re.split(r'[\n]', row['ReferenceTitle']) if x.strip()]
    urls = [link(x.strip()) for x in re.split(r'\s+', row['ReferenceURL']) if x.strip()]
    if len(names) != len(urls): names += [re.sub(r'^www\.', '', u.split('/')[2]) for u in urls[len(names):] if u]
    return [(n, u) for n, u in zip(names, urls) if u]

def share(slug):
    url = SITE + slug; q = urllib.parse.quote(url, safe='')
    return ('<div class="share"><span>分享這則</span><a href="https://social-plugins.line.me/lineit/share?url=%s" target="_blank" rel="noopener">LINE</a>'
            '<a href="https://www.facebook.com/sharer/sharer.php?u=%s" target="_blank" rel="noopener">Facebook</a><button type="button" data-url="%s">複製連結</button></div>') % (q, q, url)

def news(row, today):
    if row.get('Status') != '通過': return None
    where = '新聞「%s」' % row['Title'][:14]
    src = refs(row)
    if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', row.get('Slug', '')): problems.append(where + '還沒有網址代號（Slug），沒有放'); return None
    if not row['Title'] or not src: problems.append(where + '沒有標題或出處，沒有放'); return None
    if not when(row.get('SourceDate', '')): problems.append(where + '沒有原文日期')
    if not row.get('OneLine'): problems.append(where + '沒有一句話')
    kind = BY_NAME.get(row['Category'], 'etc')
    if kind == 'etc': problems.append(where + '的分類「%s」不在清單裡' % row['Category'])
    keys = [kind] + (['hd'] if KIDNEY.search(row['Title'] + row.get('OneLine', '')) and kind != 'hd' else [])
    d = row.get('SourceDate', '')
    first = datetime.date(*[int(x) for x in (d.split('-') + ['1', '1'])[:3]]) if when(d) else datetime.date(1900, 1, 1)
    fresh = len(d) >= 7 and (today - first).days <= 92
    ours = any(re.search(r'台北慈|北慈', row[k]) for k in ('Title', 'OneLine', 'Limit', 'Summary'))
    li = ['<li class="%s" data-k="%s">' % (kind, ' '.join(keys)), '<h3>%s</h3>' % esc(tidy(row['Title']))]
    li.append('<p class="meta">%s%s</p>' % (esc(row['Category']), '，原文 ' + when(d) if when(d) else ''))
    if row.get('OneLine'): li.append('<p class="one">%s</p>' % esc(stop(row['OneLine'])))
    if row.get('Limit'): li.append('<div class="care"><svg role="img" aria-label="要留意"><use href="#wet"/></svg><span>%s</span></div>' % esc(stop(tidy(row['Limit']))))
    li.append('<details><summary>數字和出處</summary><div class="more"><ul class="nums">%s</ul>' % ''.join('<li>%s</li>' % esc(b) for b in bullets(row['KeyMetric'], row['DaanEquivalent'], ours=ours)))
    if tidy(row['Summary']): li.append('<p>%s</p>' % esc(tidy(row['Summary'])))
    li.append('<ul class="refs">%s</ul>' % ''.join('<li><a href="%s" target="_blank" rel="noopener">%s</a></li>' % (html.escape(u, quote=True), esc(n)) for n, u in src))
    li.append(share(row['Slug']) + '</div></details></li>')
    return fresh, d, row['Date'], keys, '\n'.join(li), row

def post(row):
    if row.get('Status') != '通過': return None
    site, fb = link(row.get('SiteURL', '')), link(row['PostURL'])
    if not (site or fb): problems.append('貼文「%s」沒有連結，沒有放' % row['Title'][:14]); return None
    out = '<li class="bear" data-k="bear"><h3><a href="%s"%s>%s</a></h3>' % (html.escape(site or fb, quote=True), '' if site else ' target="_blank" rel="noopener noreferrer"', esc(row['Title']))
    out += '<p class="meta">%s，%s</p><p class="one">%s</p>' % (when(row['Date']), '站內文章' if site else 'FB 貼文', esc(stop(row['KeyPoint'])))
    if row.get('Limit'): out += '<div class="care"><svg role="img" aria-label="要留意"><use href="#wet"/></svg><span>%s</span></div>' % esc(stop(row['Limit']))
    return row['Date'], out + '</li>'

def notes(folder, name='notes.txt', css='note'):
    """筆記清單 notes.txt、故事清單 stories.txt，一行一篇：標題 | 日期 | 種類（第幾章） | 一句話 | 檔名.html"""
    path, out = os.path.join(folder, name), []
    for line in open(path, encoding='utf-8') if os.path.exists(path) else []:
        part = [x.strip() for x in line.split('|')]
        if not line.strip() or line.startswith('#'): continue
        if len(part) != 5 or not when(part[1]) or not re.fullmatch(r'[a-z0-9-]+\.html', part[4]) or not os.path.exists(os.path.join(folder, part[4])):
            problems.append(name + ' 這一行欄位不對或找不到檔案，沒有放：' + line.strip()[:40]); continue
        title, day, kind, one, page = part
        out.append((day, '<li class="%s" data-k="%s"><h3><a href="%s">%s</a></h3><p class="meta">%s</p><p class="one">%s</p></li>' % (css, css, page, esc(title), '，'.join([when(day), esc(kind)][::-1 if css == 'trap' else 1]), esc(stop(one)))))
    return [li for _, li in sorted(out, reverse=True)]

def shelf(name, css, title, under, group, first, unit):
    if not group: return ''
    return ('<section class="%s" data-first="%d" aria-labelledby="%s">\n<h2 id="%s">%s</h2>\n%s<ol class="stops">\n%s\n</ol>\n'
            '<button type="button" class="rest" data-unit="%s" hidden>再看</button>\n</section>') % (
            css, first, name, name, title, '<p class="under">%s</p>\n' % under if under else '', '\n'.join(group), unit)

def trap_button(n):
    return '<button type="button" class="trap" data-k="trap" aria-pressed="false"><i></i>一週一籠 <small>%d</small></button>' % n

def trap_shelf(tales):
    page = shelf('story', 'story', '一週一籠', '阿公說籠子不能天天放', tales, 3, '篇')
    first = re.search(r'href="([^"]+)"', tales[-1])[1] if len(tales) > 3 else ''
    return page.replace('<ol class="stops">', '<p class="start"><a href="%s">從序幕開始看</a></p>\n<ol class="stops">' % first, 1) if first else page

def solo(page, item):
    """單則頁面：從主頁拿共用的頭尾和樣式，只放這一則"""
    row, keys = item[5], item[3]
    part = lambda name: re.search(r'<!--%s-->\n?(.*?)\n?<!--/%s-->' % (name, name), page, re.S)[1]
    title, line, url = esc(tidy(row['Title'])), esc(stop(row.get('OneLine') or row['Title'])), SITE + row['Slug']
    head = page[:page.index('</head>')]
    for pattern, new in ((r'<title>.*?</title>', '<title>%s｜腎臟與永續</title>' % title), (r'(<meta name="description" content=)".*?"', r'\1"%s"' % line),
                         (r'(<link rel="canonical" href=)".*?"', r'\1"%s"' % url), (r'(property="og:type" content=)".*?"', r'\1"article"'), (r'(property="og:title" content=)".*?"', r'\1"%s"' % title),
                         (r'(property="og:description" content=)".*?"', r'\1"%s"' % line), (r'(property="og:url" content=)".*?"', r'\1"%s"' % url)):
        head, n = re.subn(pattern, new, head, count=1); assert n == 1, pattern
    sign = part('SIGN').replace('<div class="sign">', '<a class="sign" href="./">').replace('<h1>', '<span class="name">').replace('</h1>', '</span>')
    sign = re.sub(r'\s*<svg class="down".*?</svg>', '', sign, flags=re.S); sign = sign[:sign.rindex('</div>')] + '</a>'
    li = item[4].replace('<h3>', '<h1 class="h3">').replace('</h3>', '</h1>').replace('<details>', '<details open>')
    kind = 'hd' if 'hd' in keys else keys[0]
    return '\n'.join([head + '</head>\n<!--單則頁面，由 update.py 產生-->\n<body>', part('WET'), '<div class="hall">', part('CEILING'), '<div class="side"><header class="entry">', sign, '</header></div>',
        '<main class="way %s" style="--line: var(--c)">' % kind, '<i class="lane" aria-hidden="true"></i><i class="lane" aria-hidden="true"></i>', '<section>', '<ol class="stops">', li, '</ol>',
        '<a class="rest" href="./">看其他新聞</a>', '</section>', '</main>', '</div>', part('FOOT'), part('COPY'), part('COUNT'), '</body>', '</html>', ''])

def sitemap(folder):
    """網站地圖：主頁、每則新聞、每篇筆記，用各頁自己寫的標準網址"""
    urls = [SITE]
    for path in sorted(glob.glob(folder + '/*.html')):
        m = re.search(r'<link rel="canonical" href="([^"]+)"', open(path, encoding='utf-8').read())
        if m and m[1] not in urls: urls.append(m[1])
    with open(folder + '/sitemap.xml', 'w', encoding='utf-8') as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n%s\n</urlset>\n' % '\n'.join('<url><loc>%s</loc></url>' % u for u in urls))
    return len(urls)

def main(news_file, post_file, day, src, dst):
    today = datetime.date.fromisoformat(day)
    items = list(filter(None, (news(r, today) for r in table(news_file))))
    new = sorted((i for i in items if i[0]), key=lambda x: x[1], reverse=True)              # 照原文日期
    old = sorted((i for i in items if not i[0]), key=lambda x: (x[2], x[1]), reverse=True)  # 照收錄日期，新收的在前面
    posts = sorted(filter(None, (post(r) for r in table(post_file))), reverse=True)
    mine = notes(os.path.dirname(os.path.abspath(dst)))
    tales = notes(os.path.dirname(os.path.abspath(dst)), 'stories.txt', 'trap')                # 新的一章在前面
    count = {k: sum(k in i[3] for i in items) for k, _ in KINDS}
    lines = ['<button type="button" class="all" data-k="all" aria-pressed="true"><i></i>全部 <small>%d</small></button>' % (len(items) + len(mine) + len(posts) + len(tales))]
    lines += ['<button type="button" class="%s" data-k="%s" aria-pressed="false"><i></i>%s <small>%d</small></button>' % (k, k, n, count[k]) for k, n in KINDS if count[k]]
    if mine: lines.append('<button type="button" class="note" data-k="note" aria-pressed="false"><i></i>讀書筆記 <small>%d</small></button>' % len(mine))
    if posts: lines.append('<button type="button" class="bear" data-k="bear" aria-pressed="false"><i></i>一熊之見 <small>%d</small></button>' % len(posts))
    if tales: lines.append(trap_button(len(tales)))
    day_text = '%d 月 %d 日更新' % (today.month, today.day)
    parts = [('NEW', shelf('recent', 'news', '最近三個月', day_text, [i[4] for i in new], 10, '則')),
             ('POSTS', shelf('mine', 'mine', '一熊之見', '', [p[1] for p in posts], 4, '篇')),
             ('NOTES', shelf('notes', 'notes', '讀書筆記', '', mine, 6, '篇')),
             ('TALES', trap_shelf(tales)),
             ('OLD', shelf('earlier', 'news', '更早的研究和政策', '新收的在前面', [i[4] for i in old], 6, '則'))]
    page = open(src, encoding='utf-8').read()
    for mark, text in [('LINES', '\n'.join(lines))] + parts:
        page, n = re.subn(r'<!--%s-->(?:.*?<!--/%s-->)?' % (mark, mark), lambda m: '<!--%s-->\n%s\n<!--/%s-->' % (mark, text, mark), page, flags=re.S)
        assert n == 1, mark
    open(dst, 'w', encoding='utf-8').write(page)
    folder, slugs = os.path.dirname(os.path.abspath(dst)), [i[5]['Slug'] for i in items]
    assert len(set(slugs)) == len(slugs), '網址代號重複'
    for old_file in glob.glob(folder + '/*.html'):   # 下架的那幾則，單則頁面也一起拿掉
        if '<!--單則頁面，由 update.py 產生-->' in open(old_file, encoding='utf-8').read() and os.path.basename(old_file)[:-5] not in slugs: os.remove(old_file); print('拿掉', os.path.basename(old_file))
    if '--solo' in sys.argv:
        for i in items: open('%s/%s.html' % (folder, i[5]['Slug']), 'w', encoding='utf-8').write(solo(page, i))
        sitemap(folder)
    print('新聞 %d 則（最近三個月 %d 則）、貼文 %d 篇、筆記 %d 篇、故事 %d 篇' % (len(items), len(new), len(posts), len(mine), len(tales)), count)
    for p in problems: print('注意：' + p)

if __name__ == '__main__':
    main(*sys.argv[1:6])
