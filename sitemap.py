#!/usr/bin/env python3
"""加了新網頁，或改了 questions.txt、links.txt、tools.txt 之後，在這個資料夾執行一次：

    python3 sitemap.py

會更新兩個地方，讓 Google 找得到每一頁：
1. sitemap.xml：首頁和這個資料夾裡每一篇文章的網址（green/ 的由 green/update.py 更新）
2. index.html 裡 <!--PLAIN--> 到 <!--/PLAIN--> 的文章清單：給 Google 和沒開 JavaScript 的人看，平常不顯示
"""
import glob, html, os, re

SITE = 'https://bearwu.pages.dev/'
here = os.path.dirname(os.path.abspath(__file__))
def text(name): return open(os.path.join(here, name), encoding='utf-8').read()

pages = {}
for path in sorted(glob.glob(here + '/*.html')):
    name = os.path.basename(path)
    if name in ('index.html', '404.html'): continue
    head = text(name).split('</head>')[0]
    find = lambda pattern: html.unescape((re.search(pattern, head, re.S) or ['', ''])[1]).strip()
    pages[name] = [find(r'<title>(.*?)</title>'), find(r'<meta name="description" content="(.*?)"')]

order = []
for name in ('questions.txt', 'links.txt', 'tools.txt'):
    for line in text(name).splitlines():
        if re.match(r'\s*(#|$)', line): continue
        part = [x.strip() for x in re.split(r'[|｜]', line)]
        file = next((x for x in part if x in pages), None)
        if not file or file in order: continue
        order.append(file)
        words = [x for x in part if x and x != file and x not in ('民眾', '醫護', '同行')]
        if words: pages[file][0] = words[0].replace('/', '')
        if len(words) > 1: pages[file][1] = words[1]
order += [name for name in pages if name not in order]

rows = ['    <li><a href="%s">%s</a>%s</li>' % (name[:-5], html.escape(pages[name][0]), '<br>' + html.escape(pages[name][1]) if pages[name][1] else '') for name in order]
plain = '<!--PLAIN-->\n  <nav id="plain" aria-label="全部文章">\n    <h2>全部文章</h2>\n    <ul>\n%s\n    </ul>\n  </nav>\n  <!--/PLAIN-->' % '\n'.join('  ' + r for r in rows)
page, n = re.subn(r'<!--PLAIN-->.*?<!--/PLAIN-->', lambda m: plain, text('index.html'), flags=re.S)
assert n == 1, 'index.html 裡找不到放清單的位置'
open(here + '/index.html', 'w', encoding='utf-8').write(page)

urls = [SITE] + [SITE + name[:-5] for name in order]
with open(here + '/sitemap.xml', 'w', encoding='utf-8') as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n%s\n</urlset>\n' % '\n'.join('<url><loc>%s</loc></url>' % html.escape(u) for u in urls))
print('網站地圖 %d 個網址' % len(urls))
