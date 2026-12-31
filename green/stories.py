#!/usr/bin/env python3
"""「一週一籠」：把 stories/ 裡的故事文字做成網頁，並更新主頁的那一格。

    python3 green/stories.py green/index.html 2027-01-08

stories/ 裡一篇一個檔，檔名就是網址代號，例如 story-02.txt。只放上線日已經到了的。
第一行：第幾章｜標題｜上線日｜一句話。空一行以後是內文，一行一段：
    ## 小標
    ! 圖檔.png｜圖的說明文字｜圖下面的小字（沒有第三格就是開頭的插圖）
    > 信或螢幕上的字
    @ 要特別標出來的提醒
    % 頁尾多加的一行
沒有記號的就是一般段落。新聞、貼文、筆記都不會動到。
"""
import datetime, glob, html, os, re, struct, sys
import update as up

FOOT = ['每週五放一篇。', '故事人物皆純屬虛構，如有雷同，純屬巧合。']
esc = lambda s: html.escape(s, quote=False)

def read(path):
    head, body = open(path, encoding='utf-8-sig').read().replace('\r', '').strip('\n').split('\n', 1)
    part = [x.strip() for x in head.split('｜')]
    assert len(part) == 4 and all(part), path + ' 第一行要有四格'
    datetime.date.fromisoformat(part[2])
    return dict(zip(('no', 'title', 'day', 'short'), part), slug=os.path.basename(path)[:-4], body=[x.strip() for x in body.split('\n') if x.strip()])

def picture(folder, line):
    src, alt, note = ([x.strip() for x in line.split('｜')] + [''])[:3]
    w, h = struct.unpack('>II', open(os.path.join(folder, src), 'rb').read(24)[16:24])
    img = '<img src="%s" width="%d" height="%d" alt="%s"%s>' % (src, w, h, html.escape(alt, quote=True), ' loading="lazy"' if note else '')
    return '<figure>%s<figcaption>%s</figcaption></figure>' % (img, esc(note)) if note else '<figure class="cover%s">%s</figure>' % (' tall' if h > w else '', img)

def text(folder, s, done):
    out, foot = [], FOOT[1:] if done else list(FOOT)
    for line in s['body']:
        mark, rest = (line[0], line[1:].strip()) if line[0] in '!>@%' else ('##', line[2:].strip()) if line.startswith('##') else ('', line)
        if mark == '##': out.append('<h2 class="part">%s</h2>' % esc(rest))
        elif mark == '!': out.append(picture(folder, rest))
        elif mark == '@': out.append('<p class="help">%s</p>' % esc(rest))
        elif mark == '%': foot.append(rest)
        elif mark == '>' and out and out[-1].startswith('<blockquote>'): out[-1] = out[-1].replace('</blockquote>', '<p>%s</p></blockquote>' % esc(rest))
        elif mark == '>': out.append('<blockquote><p>%s</p></blockquote>' % esc(rest))
        else: out.append('<p>%s</p>' % esc(rest))
    return '\n'.join(out), '<br>'.join(map(esc, foot))

def build(page, folder, s, out):
    part = lambda name: re.search(r'<!--%s-->\n?(.*?)\n?<!--/%s-->' % (name, name), page, re.S)[1]
    i, title, line, url = out.index(s), esc('%s：%s' % (s['no'], s['title'])), html.escape(s['short'], quote=True), up.SITE + s['slug']
    head, body = page[:page.index('</head>')], text(folder, s, out[-1]['no'] == '尾聲')
    for pattern, new in ((r'<title>.*?</title>', '<title>%s｜一週一籠</title>' % title), (r'(<meta name="description" content=)".*?"', r'\1"%s"' % line),
                         (r'(<link rel="canonical" href=)".*?"', r'\1"%s"' % url), (r'(property="og:type" content=)".*?"', r'\1"article"'), (r'(property="og:title" content=)".*?"', r'\1"%s｜一週一籠"' % title),
                         (r'(property="og:description" content=)".*?"', r'\1"%s"' % line), (r'(property="og:url" content=)".*?"', r'\1"%s"' % url),
                         (r'(property="og:image" content=)".*?"', r'\1"https://bearwu.pages.dev/og/%s.jpg"' % s['slug'])):
        head, k = re.subn(pattern, new, head, count=1); assert k == 1, pattern
    sign = part('SIGN').replace('<div class="sign">', '<a class="sign" href="./">').replace('<h1>', '<span class="name">').replace('</h1>', '</span>')
    sign = sign[:sign.rindex('</div>')] + '</a>'
    toc = '<nav class="toc tales" aria-label="一週一籠的目錄"><p class="name">一週一籠</p><p>阿公說籠子不能天天放</p>%s</nav>' % ''.join('<a class="trap" href="%s.html"%s><span>%s</span><span>%s</span></a>' % (x['slug'], ' aria-current="page"' if x is s else '', esc(x['no']), esc(x['title'])) for x in out)
    go = ''.join('<a class="rest" href="%s.html">%s：%s　%s</a>' % (x['slug'], name, esc(x['no']), esc(x['title'])) for name, x in (('下一篇', out[i + 1] if i + 1 < len(out) else None), ('上一篇', out[i - 1] if i else None)) if x)
    return '\n'.join([head + '</head>\n<!--故事頁，由 stories.py 產生-->\n<body class="leaf">', part('WET'), '<div class="hall">', part('CEILING'),
        '<div class="side"><header class="entry">', sign, '</header>', toc, '</div>',
        '<main class="way trap" style="--line: var(--c)">', '<i class="lane" aria-hidden="true"></i><i class="lane" aria-hidden="true"></i>', '<section class="story">',
        '<h1 class="h2">%s</h1>' % esc(s['title']), '<p class="under">一週一籠，%s</p>' % esc(s['no']), '<div class="tale">', body[0], '</div>', '<p class="from">%s</p>' % body[1],
        up.share(s['slug']).replace('分享這則', '分享這篇'), go, '<a class="rest" href="./#trap">回到「一週一籠」</a>',
        '</section>', '</main>', '</div>', re.sub(r'<p>.*?</p>\n', '', part('FOOT'), flags=re.S), part('COPY'), part('COUNT'), '</body>', '</html>', ''])

def main(index, day):
    folder = os.path.dirname(os.path.abspath(index)); datetime.date.fromisoformat(day)
    page = open(index, encoding='utf-8').read()
    out = sorted((s for s in map(read, glob.glob(folder + '/stories/*.txt')) if s['day'] <= day), key=lambda s: s['day'])
    assert len({s['day'] for s in out}) == len(out), '有兩篇同一天'
    for s in out: open('%s/%s.html' % (folder, s['slug']), 'w', encoding='utf-8').write(build(page, folder, s, out))
    with open(folder + '/stories.txt', 'w', encoding='utf-8') as f:
        f.write('# 一週一籠的故事，由 stories.py 產生：標題 | 上線日 | 第幾章 | 一句話 | 檔名.html\n')
        for s in out: f.write(' | '.join([s['title'], s['day'], s['no'], s['short'], s['slug'] + '.html']) + '\n')
    # 主頁：只換「一週一籠」這一段、它的按鈕，和「全部」的數字
    tales = up.notes(folder, 'stories.txt', 'trap'); assert len(tales) == len(out) and not up.problems, up.problems
    lines = re.search(r'<!--LINES-->\n(.*?)\n<!--/LINES-->', page, re.S)[1]
    old = re.search(r'data-k="trap".*?<small>(\d+)</small>', lines); old = int(old[1]) if old else 0
    new = re.sub(r'\n?<button[^>]*data-k="trap".*?</button>', '', lines) + ('\n' + up.trap_button(len(tales)) if tales else '')
    new = re.sub(r'(data-k="all".*?<small>)(\d+)', lambda m: m[1] + str(int(m[2]) - old + len(tales)), new, count=1)
    page = page.replace(lines, new, 1)
    page, k = re.subn(r'<!--TALES-->.*?<!--/TALES-->', lambda m: '<!--TALES-->\n%s\n<!--/TALES-->' % up.trap_shelf(tales), page, flags=re.S); assert k == 1
    open(index, 'w', encoding='utf-8').write(page); up.sitemap(folder)
    print('故事 %d 篇，最新：%s' % (len(out), out[-1]['no'] + '　' + out[-1]['title'] if out else '沒有'))

if __name__ == '__main__':
    main(*sys.argv[1:3])
