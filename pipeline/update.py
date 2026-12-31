#!/usr/bin/env python3
"""台股量化選股台：每日增量更新。
只抓上次之後新增的交易日，算完並通過檢查才寫出新資料；任何一步失敗都保留舊版網站。
用法：python pipeline/update.py            一般更新
      python pipeline/update.py --redo     重抓最近一個交易日
      python pipeline/update.py --backfill 補齊過去一年的法人買賣超再重算
      python pipeline/update.py --rebuild  不抓資料，只用現有原始檔重算"""
import datetime as dt, glob, json, os, re, subprocess, sys, tarfile, time, random, urllib.parse, urllib.request

ROOT = os.environ.get('STOCK_ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, H, ST = ROOT + '/raw/', ROOT + '/raw/h/', ROOT + '/state/'
W, T, M = 'https://www.twse.com.tw/rwd/zh/', 'https://www.tpex.org.tw/www/zh-tw/', 'https://mopsov.twse.com.tw/'
now = dt.datetime.now(dt.timezone(dt.timedelta(hours=8)))
isstk = lambda c: bool(re.fullmatch(r'[1-9]\d{3}', c.strip())) and not c.strip().startswith('91')
ymd = lambda d: d.strftime('%Y%m%d')
sl = lambda d: urllib.parse.quote(d.strftime('%Y/%m/%d'), safe='')
say = lambda *a: print(dt.datetime.now(now.tzinfo).strftime('%m/%d %H:%M'), *a, flush=True)


class Refused(Exception):
    pass


class NotYet(Exception):
    """資料還沒公布，當天稍後的排程會再試"""


def output(k, v):
    if os.environ.get('GITHUB_OUTPUT'):
        open(os.environ['GITHUB_OUTPUT'], 'a').write(f'{k}={v}\n')


# ---------- 下載：放慢間隔，被擋就等一下再試，連續失敗就停 ----------
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def get(url, data=None, waits=(4, 6, 10, 20, 40, 60, 0), timeout=60):
    for wait in waits:
        try:
            b = urllib.request.build_opener(NoRedirect).open(urllib.request.Request(url, data=data), timeout=timeout).read()
            if b'FOR SECURITY REASONS' in b[:3000]:
                raise Refused('安全性頁面')
            time.sleep(2.5 + random.random())
            return b
        except Exception as e:
            err = e
            time.sleep(wait)
    raise Refused(f'{url[:90]} 連續 {len(waits)} 次失敗：{err}')


# ---------- 只留選股用得到的列與欄，歷史檔才不會一直長大 ----------
PX = ['證券代號', '開盤價', '最高價', '最低價', '收盤價', '成交股數', '成交金額', '漲跌(+/-)', '漲跌價差']
OX = ['代號', '開盤', '最高', '最低', '收盤', '成交股數', '成交金額(元)', '漲跌', '發行股數']


def slim(name, b):
    if not name.endswith('.json'):
        return b
    d = json.loads(b)
    k = name[:5]
    code = lambda r: re.sub(r'<[^>]+>', '', str(r)).strip()
    if k == 'tw_px':
        out = []
        for t in d.get('tables', []):
            f = t.get('fields') or []
            if '證券代號' in f and '收盤價' in f:
                ix = [f.index(x) for x in PX]
                rows = [[r[i].strip() for i in ix] for r in t['data'] if isstk(r[0])]
                for r in rows:
                    r[7] = '-' if 'green' in r[7] or '-' in code(r[7]) else ''
                out.append(dict(fields=PX, data=rows))
            elif '指數' in f or '報酬指數' in f:
                rows = [r[:2] for r in t['data'] if r[0].strip() in ('發行量加權股價指數', '發行量加權股價報酬指數')]
                if rows:
                    out.append(dict(fields=f[:2], data=rows))
        d = dict(tables=out)
    elif k == 'ot_px':
        out = []
        for t in d.get('tables', []):
            f = [x.strip() for x in t.get('fields') or []]
            if '收盤' in f and t.get('data'):
                ix = [f.index(x) for x in OX]
                out.append(dict(fields=OX, data=[[str(r[i]).strip() for i in ix] for r in t['data'] if isstk(r[0])]))
        d = dict(tables=out)
    elif k == 'tw_pe':
        if d.get('data'):
            d = dict(stat='OK', fields=d['fields'], data=[r for r in d['data'] if isstk(r[0])])
    elif k == 'tw_t8':  # 只留外資、投信、自營商買賣超，才能保存一整年
        if d.get('data'):
            f = d['fields']
            keep = {0} | {f.index(x) for x in ('外陸資買賣超股數(不含外資自營商)', '投信買賣超股數', '自營商買賣超股數')}
            d = dict(stat='OK', fields=f, data=[[x if i in keep else '' for i, x in enumerate(r)] for r in d['data'] if isstk(r[0])])
    elif k == 'ot_t8':
        d = dict(tables=[dict(data=[[x if i in (0, 4, 13, 22) else '' for i, x in enumerate(r)] for r in t.get('data') or [] if isstk(r[0])]) for t in d.get('tables', [])])
    elif k == 'tw_qf':
        if d.get('data'):
            d = dict(stat='OK', fields=d['fields'], data=[r[:8] + [''] * (len(r) - 8) for r in d['data'] if isstk(r[0])])
    elif k in ('ot_pe', 'ot_mg'):
        d = dict(tables=[dict(fields=t.get('fields'), data=[r for r in t.get('data') or [] if isstk(r[0])]) for t in d.get('tables', [])])
    elif k == 'ot_qf':
        d = dict(tables=[dict(fields=t.get('fields'), data=[r for r in t.get('data') or [] if isstk(r[1])]) for t in d.get('tables', [])])
    elif k == 'tw_mg':
        d = dict(tables=[dict(fields=t.get('fields'), data=[r for r in t.get('data') or [] if isstk(r[0])]) for t in d.get('tables', []) if t and t.get('data')])
    return json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()


def rows(name):
    p = H + name
    if not os.path.exists(p):
        return 0
    d = json.load(open(p, encoding='utf-8-sig'))
    return len(d.get('data') or []) + sum(len(t.get('data') or []) for t in d.get('tables', []) or [])


def grab(name, url, data=None, need=0):
    b = slim(name, get(url, data))
    n = 0
    if name.endswith('.json'):
        d = json.loads(b)
        n = len(d.get('data') or []) + sum(len(t.get('data') or []) for t in d.get('tables', []) or [])
        if n < need:
            return n
    open(H + name + '.tmp', 'wb').write(b)
    os.replace(H + name + '.tmp', H + name)
    return n or len(b)


U = {
    'tw_px': lambda d: f'{W}afterTrading/MI_INDEX?date={ymd(d)}&type=ALLBUT0999&response=json',
    'ot_px': lambda d: f'{T}afterTrading/otc?date={sl(d)}&type=EW&response=json',
    'tw_t86': lambda d: f'{W}fund/T86?date={ymd(d)}&selectType=ALLBUT0999&response=json',
    'ot_t86': lambda d: f'{T}insti/dailyTrade?type=Daily&sect=EW&date={sl(d)}&response=json',
    'tw_pe': lambda d: f'{W}afterTrading/BWIBBU_d?date={ymd(d)}&selectType=ALL&response=json',
    'ot_pe': lambda d: f'{T}afterTrading/peQryDate?date={sl(d)}&response=json',
    'tw_qf': lambda d: f'{W}fund/MI_QFIIS?date={ymd(d)}&selectType=ALLBUT0999&response=json',
    'ot_qf': lambda d: f'{T}insti/qfii?date={sl(d)}&response=json',
    'tw_mg': lambda d: f'{W}marginTrading/MI_MARGN?date={ymd(d)}&selectType=ALL&response=json',
    'ot_mg': lambda d: f'{T}margin/balance?date={sl(d)}&response=json',
}
NEED = dict(tw_px=800, ot_px=700, tw_t86=600, ot_t86=400, tw_pe=800, ot_pe=700, tw_qf=800, ot_qf=700, tw_mg=600, ot_mg=400)


def day(kind, d):
    n = f'{kind}_{ymd(d)}.json'
    if rows(n) >= NEED[kind]:
        return True
    return grab(n, U[kind](d), need=NEED[kind]) >= NEED[kind]


def unpack():
    os.makedirs(H, exist_ok=True)
    if not glob.glob(H + 'tw_px_*'):
        for f in sorted(glob.glob(ST + '*.tar.xz')):
            with tarfile.open(f) as t:
                t.extractall(RAW, filter='data')


def pack():
    os.makedirs(ST, exist_ok=True)
    g = {'px-tw': ['h/tw_px_*'], 'px-otc': ['h/ot_px_*'], 'monthly': ['h/??_pe_*', 'h/??_qf_*'], 'report': ['h/rev_*', 'h/fin_*'],
         'other': ['h/??_t86_*', 'h/??_mg_*', 'h/??_ex_*', 'h/??_red_*', 'h/ot_pv_*', 'closed.json', 'taiex_tr.json'],
         'snap': [*SNAP, 'tdcc.csv']}
    for k, pats in g.items():
        fs = sorted(x for p in pats for x in glob.glob(RAW + p))
        tmp = f'{ST}{k}.tmp'
        with tarfile.open(tmp, 'w:xz', preset=6) as t:
            for x in fs:
                t.add(x, os.path.relpath(x, RAW))
        os.replace(tmp, f'{ST}{k}.tar.xz')
        if os.path.getsize(f'{ST}{k}.tar.xz') > 24e6:
            raise SystemExit(f'{k} 超過 24 MB')


def have(kind):
    return sorted(re.search(r'(\d{8})', os.path.basename(f))[1] for f in glob.glob(f'{H}{kind}_*.json'))


SNAP = {
    'tw_t187ap03_L.json': 'opendata/t187ap03_L', 'tw_t187ap11_L.json': 'opendata/t187ap11_L',
    'tw_punish.json': 'announcement/punish', 'tw_notice.json': 'announcement/notice', 'tw_TWT85U.json': 'exchangeReport/TWT85U',
    'ot_mopsfin_t187ap03_O.json': 'mopsfin_t187ap03_O', 'ot_mopsfin_t187ap11_O.json': 'mopsfin_t187ap11_O',
    'ot_tpex_disposal_information.json': 'tpex_disposal_information',
    'ot_tpex_cmode.json': 'tpex_cmode', 'ot_tpex_trading_warning_information.json': 'tpex_trading_warning_information'}


def snapshots():
    # 公司基本資料、處置名單、股權分散：抓不到就先用上一份，不要卡住行情更新
    url = {n: ('https://openapi.twse.com.tw/v1/' if n.startswith('tw') else 'https://www.tpex.org.tw/openapi/v1/') + p for n, p in SNAP.items()}
    url['tdcc.csv'] = 'https://opendata.tdcc.com.tw/getOD.ashx?id=1-5'
    for n, u in url.items():
        old = os.path.exists(RAW + n)
        try:
            b = get(u, waits=(5, 20, 0), timeout=90) if old else get(u)
            if n.endswith('.json'):
                json.loads(b)
            elif len(b) < 1e6:
                raise ValueError('檔案太小')
            open(RAW + n, 'wb').write(b)
        except (Refused, ValueError) as e:
            if not old:
                raise Refused(f'{n} 抓不到，也沒有上一份：{e}')
            say(n, '抓不到，先用上一份', str(e)[-50:])


def backfill(count, minutes):
    """補過去一年缺的法人買賣超，用來驗證法人條件有沒有幫助。補不到就跳過，不影響更新。"""
    t0, bad, got = time.time(), 0, 0
    for x in sorted(set(have('tw_px')) & set(have('ot_px')))[-240:][::-1]:
        if rows(f'tw_t86_{x}.json') and rows(f'ot_t86_{x}.json'):
            continue
        if got >= count or bad >= 4 or time.time() - t0 > minutes * 60:
            break
        d = dt.datetime.strptime(x, '%Y%m%d').date()
        try:
            got += bool(day('tw_t86', d) and day('ot_t86', d))
            bad = 0
        except Exception as e:
            bad += 1
            say('補法人資料略過', x, str(e)[-60:])
    say('補了', got, '天法人資料，共有', len(set(have('tw_t86')) & set(have('ot_t86'))), '天')


def main():
    unpack()
    if '--redo' in sys.argv:  # 丟掉最近一個交易日，重抓一次
        x = max(have('tw_px'))
        for k in ('tw_px', 'ot_px', 'tw_t86', 'ot_t86', 'tw_pe', 'ot_pe', 'tw_qf', 'ot_qf'):
            if os.path.exists(f'{H}{k}_{x}.json'):
                os.remove(f'{H}{k}_{x}.json')
        say('重抓', x)
    closed = set(json.load(open(RAW + 'closed.json')) if os.path.exists(RAW + 'closed.json') else [])
    last = max(set(have('tw_px')) & set(have('ot_px')) & set(have('tw_pe')) & set(have('ot_pe')))
    d0 = dt.datetime.strptime(last, '%Y%m%d').date()
    end = now.date() if now.hour >= 15 else now.date() - dt.timedelta(days=1)
    todo = [d0 + dt.timedelta(days=i) for i in range(1, (end - d0).days + 1)]
    todo = [d for d in todo if d.weekday() < 5 and ymd(d) not in closed]
    say('上次資料', last, '待檢查', [ymd(d) for d in todo])
    new = []
    for d in todo:
        if not day('ot_px', d) or not day('tw_px', d):
            if d < now.date() or now.hour >= 20:
                if rows(f'ot_px_{ymd(d)}.json') or rows(f'tw_px_{ymd(d)}.json'):
                    raise NotYet(f'{ymd(d)} 只有一個市場有行情')
                closed.add(ymd(d))
                say(ymd(d), '休市')
            continue
        new.append(d)
    json.dump(sorted(closed), open(RAW + 'closed.json', 'w'))
    if not new:
        # 外資持股比和融資券晚上才公布：行情先更新，晚一點再補這兩項
        meta = json.load(open(ROOT + '/data/meta.json'))[0]
        late = [(t, k) for t, k, m in (('外資持股比', 'qf', 'qfd'), ('融資券', 'mg', 'mgd')) if meta.get(m, '') < last]
        add = [t for t, k in late if day('tw_' + k, d0) and day('ot_' + k, d0)]
        if add:
            say('補上', last, '、'.join(add))
            allp = sorted(set(have('tw_px')) & set(have('ot_px')))
            d21 = dt.datetime.strptime(allp[-21], '%Y%m%d').date()
            day('tw_mg', d21), day('ot_mg', d21)
            snapshots()
            finish(allp)
            return
        say(f"{last} {'、'.join(t for t, _ in late)}還沒公布" if late else '已是最新', '，網站維持原樣')
        output('changed', 'false')
        return
    for d in new:
        if not (day('tw_t86', d) and day('ot_t86', d)):
            raise NotYet(f'{ymd(d)} 法人資料還沒公布')
    # 估值與外資持股：最新一天，以及跨月時每個月的最後交易日
    allp = sorted(set(have('tw_px')) & set(have('ot_px')))
    ends = {}
    for x in allp:
        if x > last or x[:6] == last[:6]:
            ends[x[:6]] = x
    for x in ends.values():
        d = dt.datetime.strptime(x, '%Y%m%d').date()
        for k in ('tw_pe', 'ot_pe', 'tw_qf', 'ot_qf'):
            if not day(k, d):
                if k[3:] == 'qf' and d == new[-1]:  # 先用前一個交易日的，晚一點再補
                    say(k, '還沒公布，先用上一份')
                    continue
                raise NotYet(f'{x} {k} 還沒公布')
    d21 = dt.datetime.strptime(allp[-21], '%Y%m%d').date()
    if day('tw_mg', new[-1]) and day('ot_mg', new[-1]):
        say('融資券已公布')
    else:  # 先用前一個交易日的，晚一點再補
        d1 = dt.datetime.strptime(allp[-2], '%Y%m%d').date()
        day('tw_mg', d1), day('ot_mg', d1)
        say('融資券還沒公布，先用', allp[-2])
    day('tw_mg', d21), day('ot_mg', d21)
    # 除權息、減資、面額變更：今年整年重抓；一月連去年一起
    for y in {now.year} | ({now.year - 1} if now.month == 1 else set()):
        a, b = f'{y}0101', f'{y}1231'
        c, e = f'{y}%2F01%2F01', f'{y}%2F12%2F31'
        grab(f'tw_ex_{y}.json', f'{W}exRight/TWT49U?startDate={a}&endDate={b}&response=json')
        grab(f'tw_red_{y}.json', f'{W}reducation/TWTAUU?startDate={a}&endDate={b}&response=json')
        grab(f'ot_ex_{y}.json', f'{T}bulletin/exDailyQ?startDate={c}&endDate={e}&response=json')
        grab(f'ot_red_{y}.json', f'{T}bulletin/revivt?startDate={c}&endDate={e}&response=json')
        grab(f'ot_pv_{y}.json', f'{T}bulletin/pvChgRslt?startDate={c}&endDate={e}&response=json')
    # 月營收：每月 1–16 日重抓上個月，其他時候缺了才補
    y, m = (now.year, now.month - 1) if now.month > 1 else (now.year - 1, 12)
    for mk in ('sii', 'otc'):
        for k in (0, 1):
            n = f'rev_{mk}_{y}{m:02d}_{k}.html'
            if now.day <= 16 or not os.path.exists(H + n):
                b = get(f'{M}nas/t21/{mk}/t21sc03_{y - 1911}_{m}_{k}.html')
                if len(re.findall(rb'<tr align=right><td align=center>\d{4}', b)) > 0:
                    open(H + n, 'wb').write(b)
    # 季報：申報期內（季底後 30–62 天，年報到 100 天）重抓
    for yy, q, a, b in [(now.year - i, q, a, b) for i in (0, 1) for q, a, b in ((1, 30, 62), (2, 30, 65), (3, 30, 62), (4, 45, 102))]:
        qe = dt.date(yy, q * 3, 30 if q in (2, 3) else 31)
        age = (now.date() - qe).days
        if a <= age <= b and (now.weekday() in (0, 3) or age >= b - 5):
            for st in ('t163sb04', 't163sb05', 't163sb20'):
                for mk in ('sii', 'otc'):
                    f = urllib.parse.urlencode(dict(encodeURIComponent=1, step=1, firstin=1, off=1, isQuery='Y', TYPEK=mk, year=yy - 1911, season=f'0{q}')).encode()
                    x = get(f'{M}mops/web/ajax_{st}', f)
                    if len(x) > 20000:
                        open(f'{H}fin_{st}_{mk}_{yy - 1911}Q{q}.html', 'wb').write(x)
    snapshots()
    backfill(12, 10)
    finish(allp)


def finish(allp):
    # 清掉用不到的舊檔：日行情留 250 天加每月月底，法人也留 250 天，估值與外資每月只留最後一天
    keep = set(allp[-250:]) | {max(x for x in allp if x[:6] == k) for k in {x[:6] for x in allp}}
    keep |= set(have('ot_pe'))  # 上櫃的月底估值檔沒有股價，要靠行情檔
    for k in ('tw_px', 'ot_px'):
        for x in have(k):
            if x not in keep:
                os.remove(f'{H}{k}_{x}.json')
    for k in ('tw_t86', 'ot_t86'):
        for x in have(k)[:-250]:
            os.remove(f'{H}{k}_{x}.json')
    for k in ('tw_pe', 'ot_pe', 'tw_qf', 'ot_qf'):
        z = have(k)
        for x in z:
            if x != max(v for v in z if v[:6] == x[:6]):
                os.remove(f'{H}{k}_{x}.json')
    for k in ('tw_mg', 'ot_mg'):
        for x in have(k):
            if x != allp[-21] and x not in have(k)[-2:]:
                os.remove(f'{H}{k}_{x}.json')
    subprocess.run([sys.executable, ROOT + '/pipeline/build.py'], check=True)
    pack()
    a = json.load(open(ROOT + '/data/meta.json'))[0]['asof']
    say('完成，資料日', a)
    output('changed', 'true')
    output('asof', a)


if __name__ == '__main__':
    if '--rebuild' in sys.argv:
        unpack()
        if '--no-snap' not in sys.argv and not os.path.exists(RAW + 'tdcc.csv'):
            snapshots()
        finish(sorted(set(have('tw_px')) & set(have('ot_px'))))
    elif '--backfill' in sys.argv:
        unpack()
        snapshots()
        backfill(999, 70)
        finish(sorted(set(have('tw_px')) & set(have('ot_px'))))
    else:
        try:
            main()
        except (NotYet, Refused) as e:
            if now.hour < 12:  # 隔天早上還是拿不到才算失敗
                raise
            say(e, '，稍後的排程會再試')
            output('changed', 'false')
