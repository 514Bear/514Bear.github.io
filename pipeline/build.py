# 由原始檔計算指標、因子與回測面板，輸出 site/data/*.json
import json, glob, os, re, base64, math, sys
import numpy as np, pandas as pd, lxml.html
ROOT=os.environ.get('STOCK_ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW=ROOT+'/raw/'; H=RAW+'h/'; OUT=ROOT+'/data/'
os.makedirs(OUT+'s',exist_ok=True)
nan=np.nan
def num(x):
    if x is None: return nan
    s=re.sub(r'<[^>]+>','',str(x)).replace(',','').replace('%','').replace('+','').strip()
    if s in('','--','---','----','-','N/A','NA','除息','除權','除權息'): return nan
    try: return float(s)
    except: return nan
def roc(s):
    a=re.findall(r'\d+',str(s))
    if len(a)==1: a=[a[0][:-4],a[0][-4:-2],a[0][-2:]]
    return f'{int(a[0])+1911}{int(a[1]):02d}{int(a[2]):02d}'
def load(p):
    try: return json.load(open(p,encoding='utf-8-sig'))
    except Exception: return None
isstk=lambda c: bool(re.fullmatch(r'[1-9]\d{3}',c)) and not c.startswith('91')
def dates(pref): return sorted(re.search(r'(\d{8})\.json',f).group(1) for f in glob.glob(f'{H}{pref}_*.json') if re.search(r'_(\d{8})\.json',f))

def rd(v,dp):
    if v is None or not np.isfinite(v): return None
    v=round(float(v),dp); return int(v) if v==int(v) else v
# ---------- 每日行情 ----------
def tables(d): return d.get('tables',[]) if d else []
def px_tw(ds):
    d=load(f'{H}tw_px_{ds}.json'); rows=[]; idx={}
    for t in tables(d):
        f=t.get('fields') or []
        if '證券代號' in f and '收盤價' in f:
            ix={k:f.index(k) for k in('證券代號','開盤價','最高價','最低價','收盤價','成交股數','成交金額','漲跌(+/-)','漲跌價差')}
            for r in t['data']:
                c=r[0].strip()
                if isstk(c):
                    sg=-1 if 'green' in r[ix['漲跌(+/-)']] or '-' in re.sub('<[^>]+>','',r[ix['漲跌(+/-)']]) else 1
                    rows.append((c,num(r[ix['開盤價']]),num(r[ix['最高價']]),num(r[ix['最低價']]),num(r[ix['收盤價']]),num(r[ix['成交股數']]),num(r[ix['成交金額']]),sg*num(r[ix['漲跌價差']])))
        if '指數' in f or '報酬指數' in f:
            for r in t['data']:
                if r[0].strip() in('發行量加權股價指數','發行量加權股價報酬指數'): idx[r[0].strip()]=num(r[1])
    return rows,idx
def px_ot(ds):
    d=load(f'{H}ot_px_{ds}.json'); rows=[]; sh={}
    for t in tables(d):
        f=[x.strip() for x in (t.get('fields') or [])]
        if not t.get('data') or '收盤' not in f: continue
        ix={k:f.index(k) for k in('代號','開盤','最高','最低','收盤','成交股數','成交金額(元)','漲跌','發行股數')}
        for r in t['data']:
            c=r[0].strip()
            if isstk(c):
                rows.append((c,num(r[ix['開盤']]),num(r[ix['最高']]),num(r[ix['最低']]),num(r[ix['收盤']]),num(r[ix['成交股數']]),num(r[ix['成交金額(元)']]),num(r[ix['漲跌']])))
                sh[c]=num(r[ix['發行股數']])
    return rows,sh
P={}; IDX={}; OTSH={}
for ds in dates('tw_px'):
    r,i=px_tw(ds)
    if len(r)>500: P.setdefault(ds,[]).extend(r); IDX[ds]=i
for ds in dates('ot_px'):
    r,s=px_ot(ds)
    if len(r)>400: P.setdefault(ds,[]).extend(r); OTSH[ds]=s
twd=set(IDX); otd=set(OTSH)
cols=['c','o','h','l','p','v','amt','chg']
F={ds:pd.DataFrame(r,columns=cols).drop_duplicates('c').set_index('c') for ds,r in P.items()}

# ---------- 除權息、減資、面額變更：還原係數 ----------
EV=[]; DIV={}
for f in glob.glob(H+'tw_ex_*.json'):
    for r in (load(f) or {}).get('data',[]):
        c=r[1].strip()
        if isstk(c):
            a,b=num(r[3]),num(r[4])
            if a>0 and b>0: EV.append((roc(r[0]),c,b/a))
            if '息' in r[6]: DIV.setdefault(c,set()).add(roc(r[0])[:4])
for f in glob.glob(H+'ot_ex_*.json'):
    for t in tables(load(f)):
        for r in t.get('data',[]):
            c=r[1].strip()
            if isstk(c):
                a,b=num(r[3]),num(r[4])
                if a>0 and b>0: EV.append((roc(r[0]),c,b/a))
                if '息' in r[8]: DIV.setdefault(c,set()).add(roc(r[0])[:4])
RV=[]
for f in glob.glob(H+'tw_red_*.json'):
    for r in (load(f) or {}).get('data',[]):
        c=r[1].strip(); a,b=num(r[3]),num(r[4])
        if isstk(c) and a>0 and b>0: EV.append((roc(r[0]),c,b/a)); RV.append(EV[-1])
for pat in('ot_red_*.json','ot_pv_*.json'):
    for f in glob.glob(H+pat):
        for t in tables(load(f)):
            for r in t.get('data',[]):
                c=r[1].strip(); a,b=num(r[3]),num(r[4])
                if isstk(c) and a>0 and b>0: EV.append((roc(r[0]),c,b/a)); RV.append(EV[-1])
ev=pd.DataFrame(EV,columns=['d','c','f']).drop_duplicates(['d','c'])
print('events',len(ev))

# ---------- 月底快照 ----------
PE={}; QF={}
for ds in dates('tw_pe'):
    d=load(f'{H}tw_pe_{ds}.json')
    if not d or not d.get('data'): continue
    f=d['fields']; ix=[f.index(k) for k in('證券代號','收盤價','殖利率(%)','本益比','股價淨值比')]
    PE.setdefault(ds,{}).update({r[ix[0]].strip():(num(r[ix[1]]),num(r[ix[3]]),num(r[ix[4]]),num(r[ix[2]]),'T') for r in d['data'] if isstk(r[ix[0]].strip())})
for ds in dates('ot_pe'):
    for t in tables(load(f'{H}ot_pe_{ds}.json')):
        if not t.get('data'): continue
        f=t['fields']; ix=[f.index(k) for k in('股票代號','殖利率(%)','本益比','股價淨值比')]
        pf=F.get(ds); 
        if pf is None or ds not in otd: continue
        PE.setdefault(ds,{}).update({r[ix[0]].strip():(pf['p'].get(r[ix[0]].strip(),nan),num(r[ix[2]]),num(r[ix[3]]),num(r[ix[1]]),'O') for r in t['data'] if isstk(r[ix[0]].strip())})
for ds in dates('tw_qf'):
    d=load(f'{H}tw_qf_{ds}.json')
    if not d or not d.get('data'): continue
    f=[re.sub('<[^>]+>','',x) for x in d['fields']]
    i1=[i for i,x in enumerate(f) if '發行股數' in x][0]; i2=[i for i,x in enumerate(f) if '全體外資及陸資持有股數' in x or ('持有股數' in x)][0]
    QF.setdefault(ds,{}).update({r[0].strip():(num(r[i1]),num(r[i2])) for r in d['data'] if isstk(r[0].strip())})
for ds in dates('ot_qf'):
    for t in tables(load(f'{H}ot_qf_{ds}.json')):
        if not t.get('data'): continue
        QF.setdefault(ds,{}).update({r[1].strip():(num(r[3]),num(r[5])) for r in t['data'] if isstk(r[1].strip())})
tpe=set(dates('tw_pe'))&set(dates('ot_pe')); tqf=set(dates('tw_qf'))&set(dates('ot_qf'))
# 外資持股比晚上才公布：最新一天還沒有時，先用前一份（這幾天有減資或面額變更的，股數跟著調整）
_l=max(tpe); _qd={k:max(d for d in dates(k) if d<=_l) for k in('tw_qf','ot_qf')}; qfd=min(_qd.values())
if qfd<_l:  # 上市、上櫃公布時間不同，各用各的最新一份
    _q={}
    for d0_ in sorted(set(_qd.values())-{_l}):
        z_=dict(QF[d0_])
        for d,c,f in set(RV):
            if d0_<d<=_l and c in z_: z_[c]=(z_[c][0]/f,z_[c][1]/f)
        _q.update(z_)
    QF[_l]={**_q,**QF.get(_l,{})}; tqf.add(_l); print('外資持股比先用',_qd)
ME=sorted(d for d in tpe&tqf if d in PE and d in otd and sum(v[4]=='T' for v in PE[d].values())>500 and sum(v[4]=='O' for v in PE[d].values())>400)
_m={}
for d in ME: _m[d[:6]]=d
ME=sorted(_m.values())
# 只取從最新往回連續的月份
mk=lambda d:int(d[:4])*12+int(d[4:6])
k=len(ME)-1
while k>0 and mk(ME[k])-mk(ME[k-1])==1: k-=1
ME=ME[k:]; print('monthends',len(ME),ME[0],ME[-1])
codes=sorted(set().union(*[PE[d].keys() for d in ME]))
C=pd.DataFrame({d:{c:v[0] for c,v in PE[d].items()} for d in ME}).reindex(codes)
PEr=pd.DataFrame({d:{c:v[1] for c,v in PE[d].items()} for d in ME}).reindex(codes)
PBr=pd.DataFrame({d:{c:v[2] for c,v in PE[d].items()} for d in ME}).reindex(codes)
DY=pd.DataFrame({d:{c:v[3] for c,v in PE[d].items()} for d in ME}).reindex(codes)
LISTED=pd.DataFrame({d:{c:1 for c in PE[d]} for d in ME}).reindex(codes).fillna(0)
SH=pd.DataFrame({d:{c:v[0] for c,v in QF[d].items()} for d in ME}).reindex(codes)
FH=pd.DataFrame({d:{c:v[1] for c,v in QF[d].items()} for d in ME}).reindex(codes)
evm=pd.DataFrame(1.0,index=codes,columns=ME)
ms=np.array(ME)
for d,c,f in ev.itertuples(index=False):
    if c in evm.index and d>ME[0]:
        j=np.searchsorted(ms,d)
        if j<len(ME): evm.iat[evm.index.get_loc(c),j]*=1/f
C=C.where(C>0)
# 月底那天無成交：先找當月最近一次的成交價（近一年有每日行情），再不行才沿用上個月底
_ed={}
for d,c,f in ev.itertuples(index=False): _ed.setdefault(c,[]).append((d,f))
_fd=sorted(F); nfill=0
for q in range(1,len(ME)):
    miss=[c for c in C.index[C.iloc[:,q].isna()] if LISTED.at[c,ME[q]]>0]
    for ds in reversed([x for x in _fd if ME[q-1]<x<ME[q]]):
        if not miss: break
        p_=F[ds]['p']; hit={c:p_[c] for c in miss if c in p_.index and p_[c]>0}
        for c,v in hit.items():
            for d,f in _ed.get(c,[]):
                if ds<d<=ME[q]: v*=f
            C.at[c,ME[q]]=v; nfill+=1
        miss=[c for c in miss if c not in hit]
print('月底無成交，改用當月最近成交價',nfill)
for q in range(1,len(ME)): C.iloc[:,q]=C.iloc[:,q].fillna(C.iloc[:,q-1]/evm.iloc[:,q]) # 月底無成交：沿用前價並套用當月除權息、減資係數
C=C.where(LISTED>0)
SH=SH.where(SH>0).ffill(axis=1)
# 發行股數申報錯誤：股數突然變成 5 倍以上（或 1/5 以下）、股價沒動、之後又跳回來 → 沿用跳動前的值
_s=SH/SH.shift(1,axis=1); _p=C/C.shift(1,axis=1)
for i_ in np.where(((_s>=5)|(_s<=.2)).any(axis=1))[0]:
    js=[j for j in range(1,len(ME)) if (_s.iat[i_,j]>=5 or _s.iat[i_,j]<=.2) and (not np.isfinite(_p.iat[i_,j]) or .6<_p.iat[i_,j]<1.6)]
    q=0
    while q+1<len(js):
        a_,b_=js[q],js[q+1]
        if (_s.iat[i_,a_]>1)!=(_s.iat[i_,b_]>1):
            SH.iloc[i_,a_:b_]=SH.iat[i_,a_-1]; print('share fix',codes[i_],ME[a_],ME[b_]); q+=2
        else: q+=1
FR=(FH/SH*100).clip(0,100)
CAP=C*SH/1e8 # 億元
# 月報酬（還原）
RET=C/C.shift(1,axis=1)*evm-1
shr=SH/SH.shift(1,axis=1); prr=C/C.shift(1,axis=1)
fix=0; FIX={}
for c,d in zip(*np.where((shr>1.8)&((shr-shr.round()).abs()/shr<.02)&(evm<1.3)&(prr<0.76))):
    s=shr.iat[c,d]; 
    if 0.6<s*prr.iat[c,d]<1.6: s=float(round(s)); RET.iat[c,d]=prr.iat[c,d]*s-1; fix+=1; FIX[(codes[c],ME[d])]=s
print('split fixes',fix,list(FIX.items())[:20])
odd=[(codes[a],ME[b],round(RET.iat[a,b],2)) for a,b in zip(*np.where((RET>2.5)|(RET<-0.65)))]
print('odd monthly returns',len(odd),odd[:40])
RET=RET.clip(-0.95,5)

# ---------- 月營收 ----------
def rev_file(p):
    try: s=open(p,'rb').read().decode('cp950','replace')
    except Exception: return {}
    o={}
    for m in re.finditer(r'<tr align=right><td align=center>(\d{4})</td>(.*?)</tr>',s,re.S):
        t=[re.sub('<[^>]+>','',x).replace('&nbsp;','').strip() for x in re.findall(r'<td[^>]*>(.*?)</td>',m.group(2),re.S)]
        if len(t)>=7: o[m.group(1)]=(num(t[1]),num(t[2]),num(t[3]),num(t[5]),num(t[6])) # 當月 上月 去年當月 今年累計 去年累計
    return o
RV={}
for f in glob.glob(H+'rev_*_0.html')+glob.glob(H+'rev_*_1.html'):
    ym=re.search(r'_(\d{6})_',f).group(1); RV.setdefault(ym,{}).update(rev_file(f))
def full(ym): return all(os.path.exists(f'{H}rev_{m}_{ym}_{k}.html') for m in('sii','otc') for k in(0,1))
def ymshift(y,n):
    k=int(y[:4])*12+int(y[4:])-1+n; return f'{k//12}{k%12+1:02d}'
fl_=sorted(y for y in RV if full(y)); print('revenue files',len(fl_),fl_[:1],fl_[-1:],[len(RV[y]) for y in fl_[-3:]])
allc=sorted(set(codes)|set().union(*[RV[y].keys() for y in fl_])); W={}
col=lambda y,i: pd.Series({c:v[i] for c,v in RV[y].items()}).reindex(allc)
for y in fl_: # 直接申報值優先，再用上月、去年同月、累計差額補
    W[y]=col(y,0)
for y in fl_:
    p=ymshift(y,-1); W[p]=W[p].fillna(col(y,1)) if p in W else col(y,1)
for y in fl_:
    q=ymshift(y,-12); W[q]=W[q].fillna(col(y,2)) if q in W else col(y,2)
for y in fl_:
    z=ymshift(y,-2)
    if z in RV and full(z) and int(y[4:])>=3:
        q=ymshift(y,-13); v=col(y,4)-col(z,4)-col(y,2); v=v.where(v>=0); W[q]=W[q].fillna(v) if q in W else v
REV=pd.DataFrame(W); REV=REV[sorted(REV.columns)]; yms=[y for y in REV.columns if y<=fl_[-1]]
if len(yms)>1 and REV[yms[-1]].notna().sum()<.9*REV[yms[-2]].notna().sum(): print('營收尚未公布齊全，先用',yms[-2]); yms=yms[:-1]
print('revenue months',REV.shape,REV.columns[0],yms[-1],'coverage',{y:int(REV[y].notna().sum()) for y in list(REV.columns)[::8]})
def rsum(y,n):
    cs=[ymshift(y,-i) for i in range(n)]
    if any(c not in REV.columns for c in cs): return pd.Series(nan,index=REV.index)
    return REV[cs].sum(axis=1,min_count=n)
def g(a,b): return (a/b-1).where(b>0)*100

# ---------- 因子（回測與現況同一套公式） ----------
def pct(s,inv=False):
    s=-s if inv else s
    return s.rank(pct=True)*100
def comb(*xs):
    d=pd.concat(xs,axis=1); n=d.notna().sum(axis=1); return d.mean(axis=1).where(n>=math.ceil(len(xs)/2))
FN=['value','growth','quality','momentum','chips','lowvol']
panel={k:[] for k in FN}; lr=np.log1p(RET)
EPm=(1/PEr); BPm=(1/PBr); ROEi=(PBr/PEr*100)
subs={}
for j,d in enumerate(ME):
    u=(LISTED[d]>0)&C[d].notna()&PBr[d].notna()
    idx=u[u].index
    ep=EPm[d][idx].fillna(-1e-6); bp=BPm[d][idx]; dy=DY[d][idx].fillna(0)
    val=comb(pct(ep),pct(bp),pct(dy))
    y=min(ymshift(d[:6],-1),yms[-1])  # 次月10日前公布 → 月底已知的是上個月營收
    r3=g(rsum(y,3),rsum(ymshift(y,-12),3)).reindex(idx); r12=g(rsum(y,12),rsum(ymshift(y,-12),12)).reindex(idx)
    gro=comb(pct(r3),pct(r12),pct(r3-r12)) if r12.notna().any() else pct(r3)
    ro=ROEi[d][idx]; loss=ro.isna(); ro=ro.fillna(-1)
    if j>=12:
        w=ROEi.iloc[:,j-11:j+1].loc[idx]; p=ROEi.iloc[:,j-12].loc[idx].fillna(-1); dl=(ro-p); st=-(w.fillna(-1).std(axis=1))/(w.fillna(-1).mean(axis=1).abs()+3)
        qua=comb(pct(ro),pct(dl),pct(st))
    else: qua=pct(ro)
    if j>=12:
        m12=lr.iloc[:,j-11:j].loc[idx].sum(axis=1,min_count=11); m6=lr.iloc[:,j-5:j].loc[idx].sum(axis=1,min_count=5)
        mom=comb(pct(m12),pct(m6)); w=RET.iloc[:,j-11:j+1].loc[idx]
        vol=w.std(axis=1).where(w.notna().sum(axis=1)>=10); cw=lr.iloc[:,j-11:j+1].loc[idx].fillna(0).cumsum(axis=1); dd=(cw-cw.cummax(axis=1).clip(lower=0)).min(axis=1).where(vol.notna())
        low=comb(pct(vol,True),pct(dd))
    else: mom=low=pd.Series(nan,index=idx)
    if j>=3: chi=comb(pct((FR.iloc[:,j]-FR.iloc[:,j-1])[idx]),pct((FR.iloc[:,j]-FR.iloc[:,j-3])[idx]))
    else: chi=pd.Series(nan,index=idx)
    for k,s in zip(FN,(val,gro,qua,mom,chi,low)): panel[k].append(pct(s).reindex(codes))
FS={k:pd.concat(v,axis=1,keys=ME) for k,v in panel.items()}
last=ME[-1]

# ---------- 基本資料與產業 ----------
IND={'01':'水泥','02':'食品','03':'塑膠','04':'紡織纖維','05':'電機機械','06':'電器電纜','08':'玻璃陶瓷','09':'造紙','10':'鋼鐵','11':'橡膠','12':'汽車','14':'建材營造','15':'航運','16':'觀光餐旅','17':'金融保險','18':'貿易百貨','20':'其他','21':'化學','22':'生技醫療','23':'油電燃氣','24':'半導體','25':'電腦週邊','26':'光電','27':'通信網路','28':'電子零組件','29':'電子通路','30':'資訊服務','31':'其他電子','32':'文化創意','33':'農業科技','34':'電子商務','35':'綠能環保','36':'數位雲端','37':'運動休閒','38':'居家生活','80':'管理股票'}
B={}
for r in load(RAW+'tw_t187ap03_L.json'): B[r['公司代號']]=dict(n=r['公司簡稱'],m='市',i=IND.get(r['產業別'],'其他'),full=r['公司名稱'],sh=num(r['已發行普通股數或TDR原股發行股數']),ld=r['上市日期'])
for r in load(RAW+'ot_mopsfin_t187ap03_O.json'): B[r['SecuritiesCompanyCode']]=dict(n=r['CompanyAbbreviation'],m='櫃',i=IND.get(r['SecuritiesIndustryCode'],'其他'),full=r['CompanyName'],sh=num(r['IssueShares']),ld=r['DateOfListing'])
cur=[c for c in codes if c in B and LISTED[last].get(c,0)>0 and c in F[last].index and C[last].notna().get(c,False)]
print('current universe',len(cur))
ck=[(c,round(SH.at[c,last]/B[c]['sh'],2)) for c in cur if B[c]['sh']>0 and not .85<SH.at[c,last]/B[c]['sh']<1.18]; print('shares mismatch vs 公司基本資料',len(ck),ck)

# ---------- 每日序列與技術指標 ----------
dd=sorted(d for d in F if d in twd and d in otd and d<=last)
from datetime import datetime, timedelta
closed=set(load(RAW+'closed.json') or []); dset=set(dd); D=[]; x_=datetime.strptime(last,'%Y%m%d')
while len(D)<246:
    k_=x_.strftime('%Y%m%d')
    if k_ in dset: D.append(k_)
    elif x_.weekday()<5 and k_ not in closed: break
    x_-=timedelta(days=1)
D=D[::-1]
gaps=[(a,b) for a,b in zip(D,D[1:]) if (datetime.strptime(b,'%Y%m%d')-datetime.strptime(a,'%Y%m%d')).days>5]
print('daily',len(D),D[0],D[-1],'gaps>5d',gaps)
def mat(k): return pd.DataFrame({d:F[d][k] for d in D}).reindex(cur)
O,Hh,L,Cl,V,AM=[mat(k) for k in('o','h','l','p','v','amt')]
Cl=Cl.where(Cl>0).ffill(axis=1); 
for X in(O,Hh,L): X.where(X>0,inplace=True)
O=O.fillna(Cl);Hh=Hh.fillna(Cl);L=L.fillna(Cl);V=V.fillna(0);AM=AM.fillna(0)
adj=pd.DataFrame(1.0,index=cur,columns=D); da=np.array(D); pos={c:i for i,c in enumerate(cur)}; A=adj.values.copy()
for d,c,f in ev.itertuples(index=False):
    if c in pos and D[0]<d<=D[-1]:
        j=np.searchsorted(da,d); A[pos[c],:j]*=f
# 面額變更等未列於公告者：單日跳動超過漲跌幅且有股本變化
raw=Cl.values; 
for i,c in enumerate(cur):
    x=raw[i]*A[i]; r=x[1:]/x[:-1]
    for j in np.where((r<0.62)|(r>1.7))[0]:
        bf=[m for m in ME if m<D[j+1]]; af=[m for m in ME if m>=D[j+1]]
        s=SH.at[c,af[min(1,len(af)-1)]]/SH.at[c,bf[-1]] if bf and af else 1
        if r[j]<1 and s>1.8 and .6<s*r[j]<1.6: A[i,:j+1]*=1/round(s); print('daily split',c,D[j+1],round(r[j],3),round(s))
adj=pd.DataFrame(A,index=cur,columns=D)
Oa,Ha,La,Ca=O*adj,Hh*adj,L*adj,Cl*adj; Va=V/adj
ca=Ca.values; ha=Ha.values; la=La.values; n=len(D)
valid=np.isfinite(ca)
def sma(X,w): return pd.DataFrame(X).T.rolling(w).mean().T.values
def ema(X,a): return pd.DataFrame(X).T.ewm(alpha=a,adjust=False).mean().T.values
ma={w:sma(ca,w) for w in(5,10,20,60,120,240)}
hh9=pd.DataFrame(ha).T.rolling(9).max().T.values; ll9=pd.DataFrame(la).T.rolling(9).min().T.values
rsv=np.where(hh9>ll9,(ca-ll9)/(hh9-ll9)*100,50.0); rsv[~np.isfinite(hh9)]=nan
K=np.full_like(rsv,50.0); Dk=np.full_like(rsv,50.0)
for j in range(1,n):
    r=np.where(np.isfinite(rsv[:,j]),rsv[:,j],50); K[:,j]=K[:,j-1]*2/3+r/3; Dk[:,j]=Dk[:,j-1]*2/3+K[:,j]/3
dif=ema(ca,2/13)-ema(ca,2/27); dea=ema(dif,2/10); osc=dif-dea
dc=np.diff(ca,axis=1,prepend=ca[:,:1]); dc=np.nan_to_num(dc)
up=ema(np.maximum(dc,0),1/14); dn=ema(np.maximum(-dc,0),1/14); rsi=100*up/np.where(up+dn>0,up+dn,nan)
pc=np.concatenate([ca[:,:1],ca[:,:-1]],1); tr=np.maximum(ha-la,np.maximum(abs(ha-pc),abs(la-pc))); atr=ema(np.nan_to_num(tr),1/14)
sd20=pd.DataFrame(ca).T.rolling(20).std(ddof=0).T.values
ret=ca[:,1:]/ca[:,:-1]-1
def back(k): return ca[:,-1]/ca[:,-1-k]-1 if n>k else np.full(len(cur),nan)
S=pd.DataFrame(index=cur)
cl=Cl[last]; S['close']=cl
S['chg']=(ca[:,-1]/ca[:,-2]-1)*100
for nme,k in(('r1w',5),('r1m',20),('r3m',60),('r6m',120),('r12m',240)): S[nme]=back(k)*100
hi=np.nanmax(ha,axis=1); lo=np.nanmin(la,axis=1)
S['hi52']=(ca[:,-1]/hi-1)*100; S['lo52']=(ca[:,-1]/lo-1)*100
S['rs']=pct(0.4*S.r3m.fillna(S.r3m.median())+0.2*S.r6m+0.2*S.r1m+0.2*S.r12m.fillna(S.r6m)).round(0)
for w in(20,60,120,240): S[f'b{w}']=(ca[:,-1]/ma[w][:,-1]-1)*100
S['m60']=(ma[60][:,-1]>ma[60][:,-6]).astype(int)
S['bull']=((ma[5][:,-1]>ma[20][:,-1])&(ma[20][:,-1]>ma[60][:,-1])&(ca[:,-1]>ma[5][:,-1])).astype(int)
S['rsi']=rsi[:,-1]; S['k']=K[:,-1]; S['d']=Dk[:,-1]
kx=(K>Dk); S['kdx']=[next((q+1 for q in range(3) if kx[i,-1-q] and not kx[i,-2-q]),0) for i in range(len(cur))]
mx=(osc>0); S['macdx']=[next((q+1 for q in range(5) if mx[i,-1-q] and not mx[i,-2-q]),0) for i in range(len(cur))]
S['osc']=osc[:,-1]/ca[:,-1]*100
S['bbp']=(ca[:,-1]-(ma[20][:,-1]-2*sd20[:,-1]))/(4*sd20[:,-1])*100
S['bbw']=4*sd20[:,-1]/ma[20][:,-1]*100
va=Va.values; S['vr']=va[:,-5:].mean(1)/np.where(va[:,-20:].mean(1)>0,va[:,-20:].mean(1),nan)
S['atr']=atr[:,-1]/ca[:,-1]*100
S['amt']=AM.values[:,-20:].mean(1)/1e8
S['vol']=np.nanstd(np.diff(np.log(ca[:,-61:]),axis=1),axis=1)*math.sqrt(244)*100
tx=np.array([IDX[d].get('發行量加權股價指數',nan) for d in D]); tr_=tx[1:]/tx[:-1]-1
b=[]
for i in range(len(cur)):
    x=ret[i]; m=np.isfinite(x)&np.isfinite(tr_); b.append(np.cov(x[m],tr_[m])[0,1]/np.var(tr_[m],ddof=1) if m.sum()>100 else nan)
S['beta']=b
cm=np.maximum.accumulate(np.nan_to_num(ca),axis=1); S['mdd']=np.nanmin(ca/np.where(cm>0,cm,nan)-1,axis=1)*100

# ---------- 趨勢線：SuperTrend(10,3)，只用開高低收，和網頁 K 線圖同一套算法 ----------
S['lot']=(V[last]/1000).round(0)
Pc,Ph,Pl,Po=[np.round(x.values,2) for x in (Ca,Ha,La,Oa)]
SD=np.zeros((len(cur),n)); SLine=np.full(len(cur),nan)
for i in range(len(cur)):
    f0=int(np.argmax(np.isfinite(Pc[i]))); c_,h_,l_=Pc[i,f0:],Ph[i,f0:],Pl[i,f0:]; m_=len(c_)
    if m_<20: continue
    p_=np.r_[c_[0],c_[:-1]]; tr_i=np.maximum(h_-l_,np.maximum(abs(h_-p_),abs(l_-p_))); a_=tr_i[:10].mean(); mid=(h_+l_)/2
    up_,lo_,d_=mid[9]+3*a_,mid[9]-3*a_,1; SD[i,f0+9]=1
    for j in range(10,m_):
        a_+=(tr_i[j]-a_)/10; u,w=mid[j]+3*a_,mid[j]-3*a_
        if u<up_ or c_[j-1]>up_: up_=u
        if w>lo_ or c_[j-1]<lo_: lo_=w
        d_=(1 if c_[j]>up_ else -1) if d_<0 else (-1 if c_[j]<lo_ else 1)
        SD[i,f0+j]=d_
    SLine[i]=lo_ if d_>0 else up_
def run_len(a):
    k_=1
    while k_<len(a) and a[-1-k_]==a[-1]: k_+=1
    return k_*a[-1]
S['st']=[run_len(a) if a[-1] else nan for a in SD]; S['std']=(1-SLine/Pc[:,-1])*100
# 訊號成績：轉多當天收盤確認，隔天開盤買、持有 h 日後收盤賣，和同期間全體平均比（未扣成本）
_ok=(V.values>=1e5)&(Cl.values>=10); _fl=np.zeros((len(cur),n),bool); _fl[:,1:]=(SD[:,1:]==1)&(SD[:,:-1]==-1)
sig=[]
for h_ in(5,20,60):
    R_=np.full((len(cur),n),nan); R_[:,:n-h_-1]=Pc[:,1+h_:]/Po[:,1:n-h_]-1
    q_=np.where(_ok&np.isfinite(R_),R_,nan); bm_=np.array([np.nanmean(q_[:,j]) if np.isfinite(q_[:,j]).any() else nan for j in range(n)]); B_=np.broadcast_to(bm_,R_.shape)
    for g_,E_ in(('all',_fl&_ok),('up',_fl&_ok&(ca>ma[60])),('dn',_fl&_ok&(ca<ma[60]))):
        x_,y_=R_[E_],B_[E_]; k_=np.isfinite(x_)&np.isfinite(y_); x_,y_=x_[k_],y_[k_]
        sig.append([h_,g_,len(x_),round(x_.mean()*100,1),round(y_.mean()*100,1),round((x_>y_).mean()*100),round((x_>0).mean()*100)] if len(x_) else [h_,g_,0,None,None,None,None])
print('趨勢訊號',sig)

# ---------- 估值 ----------
S['cap']=CAP[last].reindex(cur); S['pe']=PEr[last].reindex(cur); S['pb']=PBr[last].reindex(cur); S['dy']=DY[last].reindex(cur)
def own(M):
    w=M.loc[cur].iloc[:,-61:]; l=w.iloc[:,-1]; n_=w.notna().sum(axis=1); return ((w.lt(l,axis=0)).sum(axis=1)/n_*100).where((n_>=24)&l.notna())
S['pepct']=own(PEr); S['pbpct']=own(PBr)
S['graham']=np.sqrt(S.pe*S.pb/22.5)

# ---------- 財報 ----------
def fin(st,y,q):
    o={}
    for mkt in('sii','otc'):
        p=f'{H}fin_{st}_{mkt}_{y}Q{q}.html'
        if not os.path.exists(p): continue
        t=lxml.html.fromstring(open(p,encoding='utf-8',errors='replace').read())
        for tb in t.xpath('//table[contains(@class,"hasBorder")]'):
            hd=None
            for tr in tb.xpath('.//tr'):
                cs=[c.text_content().strip().replace('\u3000','') for c in tr.xpath('./th|./td')]
                if '公司' in cs[0] and '代號' in cs[0].replace(' ',''): hd=[re.sub(r'\s','',x) for x in cs]; continue
                if hd and re.fullmatch(r'\d{4}',cs[0]): o[cs[0]]=dict(zip(hd,cs))
    return o
def pick(r,*ks):
    for k_ in ks:
        for h_ in r:
            if h_==k_ or h_.startswith(k_):
                v=num(r[h_])
                if v==v: return v
    return nan
_F={}
_fin=fin
def fin(st,y,q):
    if (st,y,q) not in _F: _F[(st,y,q)]=_fin(st,y,q)
    return _F[(st,y,q)]
def prevq(y,q,n=1):
    k_=y*4+q-1-n; return k_//4,k_%4+1
cand=sorted({(int(m[1]),int(m[2])) for f in glob.glob(H+'fin_t163sb04_*') for m in [re.search(r'_(\d+)Q(\d)',f)]},reverse=True)
for yq in cand:
    p_=prevq(*yq)
    if all(len(fin(s,*yq))>=.9*max(800,len(fin('t163sb04',*p_))) for s in('t163sb04','t163sb05','t163sb20')): break
else: raise SystemExit('找不到完整的季報')
YY,QQ=yq; Y1=YY-1; print('財報採用',YY,QQ)
Q=[prevq(YY,QQ,n) for n in range(8,-1,-1)]
IS={}
for y,q in Q:
    r=fin('t163sb04',y,q); 
    if len(r)<800: print('IS missing/partial',y,q,len(r))
    IS[(y,q)]=pd.DataFrame({c:dict(rev=pick(x,'營業收入','淨收益','收益','收入'),cogs=pick(x,'營業成本'),gp=pick(x,'營業毛利（毛損）淨額','營業毛利（毛損）'),op=pick(x,'營業利益（損失）','營業利益'),pre=pick(x,'稅前淨利（淨損）','繼續營業單位稅前'),ni=pick(x,'本期淨利（淨損）','本期稅後淨利（淨損）'),nip=pick(x,'淨利（淨損）歸屬於母公司業主','淨利（損）歸屬於母公司業主'),eps=pick(x,'基本每股盈餘'),gen=1 if '營業毛利（毛損）' in x else 0) for c,x in r.items()}).T.reindex(cur)
def cum(k,y,q): return IS[(y,q)][k]
def single(k,y,q): return cum(k,y,q) if q==1 else cum(k,y,q)-cum(k,y,q-1)
def ttm(k,y,q): return cum(k,y,q) if q==4 else cum(k,y,q)+cum(k,y-1,4)-cum(k,y-1,q)
BS={}
for y,q in((YY,QQ),(Y1,QQ)):
    r=fin('t163sb05',y,q); 
    if len(r)<800: print('BS missing/partial',y,q,len(r))
    BS[(y,q)]=pd.DataFrame({c:dict(ca=pick(x,'流動資產'),cl=pick(x,'流動負債'),ncl=pick(x,'非流動負債'),ta=pick(x,'資產總計','資產總額'),tl=pick(x,'負債總計','負債總額'),cap=pick(x,'股本'),re=pick(x,'保留盈餘'),eq=pick(x,'歸屬於母公司業主之權益合計','歸屬於母公司業主之權益','歸屬於母公司業主權益合計'),te=pick(x,'權益總計','權益總額'),bv=pick(x,'每股參考淨值')) for c,x in r.items()}).T.reindex(cur)
CF={}
for y,q in dict.fromkeys([(YY,QQ),(Y1,4),(Y1,QQ)]):
    r=fin('t163sb20',y,q); 
    if len(r)<800: print('CF missing/partial',y,q,len(r)); continue
    CF[(y,q)]=pd.DataFrame({c:dict(cfo=pick(x,'營業活動之淨現金流入','營業活動之淨現金'),cfi=pick(x,'投資活動之淨現金流入','投資活動之淨現金')) for c,x in r.items()}).T.reindex(cur)
b0,b1=BS[(YY,QQ)],BS[(Y1,QQ)]
eq=b0['eq'].fillna(b0.te); eq1=b1['eq'].fillna(b1.te)
nip=ttm('nip',YY,QQ).fillna(ttm('ni',YY,QQ)); nip1=ttm('nip',Y1,QQ).fillna(ttm('ni',Y1,QQ)); ni=ttm('ni',YY,QQ); ni1=ttm('ni',Y1,QQ)
rv,rv1=ttm('rev',YY,QQ),ttm('rev',Y1,QQ); gen=IS[(YY,QQ)].gen==1
S['eps']=ttm('eps',YY,QQ); S['roe']=(nip/((eq+eq1)/2)*100).where(eq>0); S['roa']=ni/((b0.ta+b1.ta)/2)*100
sr,sr1=single('rev',YY,QQ),single('rev',Y1,QQ)
def mg(k,y,q): return (single(k,y,q)/single('rev',y,q)*100).where((single('rev',y,q)>0)&gen)
S['gm']=mg('gp',YY,QQ); S['om']=mg('op',YY,QQ); S['nm']=(single('ni',YY,QQ)/sr*100).where(sr>0)
S['gmc']=S.gm-mg('gp',Y1,QQ); S['omc']=S.om-mg('op',Y1,QQ)
for k_ in('gm','om','nm','gmc','omc'): S[k_]=S[k_].where(S[k_].abs()<1000)
S['eps']=S.eps.round(2); e0,e1=single('eps',YY,QQ).round(2),single('eps',Y1,QQ).round(2); t1_=ttm('eps',Y1,QQ).round(2); o1=single('op',Y1,QQ)
S['epsy']=g(e0,e1).where(e1>=.05); S['epsty']=g(S.eps,t1_).where(t1_>=.1); S['opy']=g(single('op',YY,QQ),o1).where(gen&(o1>=.005*sr1)) # 基期太低時年增率沒有意義
for k_ in('epsy','epsty','opy'): S[k_]=S[k_].where(S[k_].abs()<9999)
S['ps']=(S.cap*1e5/rv).where(rv>0); S['peg']=(S.pe/S.epsty).where(S.epsty>=1)
S['debt']=b0.tl/b0.ta*100; S['cur']=(b0.ca/b0.cl*100).where(gen); S['ato']=(rv/((b0.ta+b1.ta)/2)).where(gen)
if QQ==4: cfo,cfi=CF[(YY,4)].cfo,CF[(YY,4)].cfi
elif all(k_ in CF for k_ in((YY,QQ),(Y1,4),(Y1,QQ))):
    cfo=CF[(YY,QQ)].cfo+CF[(Y1,4)].cfo-CF[(Y1,QQ)].cfo; cfi=CF[(YY,QQ)].cfi+CF[(Y1,4)].cfi-CF[(Y1,QQ)].cfi
else: cfo=cfi=pd.Series(nan,index=cur)
S['cfq']=(cfo/ni*100).where((ni>0)&gen); S['fcfy']=((cfo+cfi)/(S.cap*1e5)*100).where(gen)
roa1=ni1/b1.ta
gmT=ttm('gp',YY,QQ)/rv; gmT1=ttm('gp',Y1,QQ)/rv1
TST=pd.DataFrame({'0':ni>0,'1':cfo>0,'2':(ni/b0.ta)>roa1,'3':cfo>ni,'4':(b0.ncl/b0.ta)<=(b1.ncl/b1.ta),'5':(b0.ca/b0.cl)>(b1.ca/b1.cl),'6':b0.cap<=b1.cap*1.01,'7':gmT>gmT1,'8':(rv/b0.ta)>(rv1/b1.ta)})
hasF=gen&cfo.notna()&b0.ta.notna()&b1.ta.notna()&rv1.notna()
S['fs']=TST.sum(axis=1).where(hasF)
fbits=TST.astype(int).astype(str).agg(''.join,axis=1).where(hasF,'')
fina=S.index.map(lambda c:B[c]['i']=='金融保險')
S['zs']=(3.25+6.56*(b0.ca-b0.cl)/b0.ta+3.26*b0.re/b0.ta+6.72*ttm('pre',YY,QQ)/b0.ta+1.05*b0.te/b0.tl).where(gen&~fina)
pay=(S.dy*S.close/100)/S.eps*100; S['pay']=pay.where((S.eps>0)&(pay<1000))
yrs=[str(y) for y in range(int(last[:4]),2019,-1)]
def dvy(c): # 前三季還沒配息不算中斷，從去年起算
    s=DIV.get(c,set()); q=yrs if yrs[0] in s or last[4:]>='1001' else yrs[1:]
    return next((i for i,y in enumerate(q) if y not in s),len(q))
S['divy']=[dvy(c) for c in cur]

# ---------- 營收 ----------
ly=yms[-1]
S['revy']=g(REV[ly],REV[ymshift(ly,-12)]).reindex(cur); S['revm']=g(REV[ly],REV[ymshift(ly,-1)]).reindex(cur)
S['rev3']=g(rsum(ly,3),rsum(ymshift(ly,-12),3)).reindex(cur); S['rev12']=g(rsum(ly,12),rsum(ymshift(ly,-12),12)).reindex(cur)
S['reva']=S.rev3-S.rev12
rc=[c for c in sorted(REV.columns) if c<=ly][-73:]
RM=REV[rc].reindex(cur); x=RM.values
def newhigh(a):
    if not np.isfinite(a[-1]): return nan
    k_=0
    for q in range(len(a)-2,-1,-1):
        if np.isfinite(a[q]) and a[q]>=a[-1]: break
        k_+=1
    return k_
S['revh']=[newhigh(a) for a in x]
yy=RM.values[:,12:]/np.where(RM.values[:,:-12]>0,RM.values[:,:-12],nan)-1
S['revs']=[next((i for i in range(a.shape[0]) if not a[-1-i]>0),a.shape[0]) for a in yy]
for k_ in('revy','rev3','rev12','reva','revm'): S[k_]=S[k_].where(S[k_].abs()<9999)

# ---------- 籌碼 ----------
shs=SH[last].reindex(cur)
def t86(ds):
    o={}
    d=load(f'{H}tw_t86_{ds}.json')
    if d and d.get('data'):
        f=d['fields']; i1=f.index('外陸資買賣超股數(不含外資自營商)'); i2=f.index('投信買賣超股數'); i3=f.index('自營商買賣超股數')
        for r in d['data']: o[r[0].strip()]=(num(r[i1]),num(r[i2]),num(r[i3]))
    for t in tables(load(f'{H}ot_t86_{ds}.json')):
        for r in t.get('data',[]): o[r[0].strip()]=(num(r[4]),num(r[13]),num(r[22]))
    return o
td=sorted((set(dates('tw_t86'))&set(dates('ot_t86')))&set(D))
k=len(td)-1
while k>0 and D.index(td[k])-D.index(td[k-1])==1: k-=1
td=td[k:][-30:]; print('t86 days',len(td))
TT={d:t86(d) for d in td}
def fl(j): return np.array([[TT[d].get(c,(0,0,0))[j] for d in td] for c in cur])
NF,NT,ND=fl(0),fl(1),fl(2)
s_=shs.values
for nme,X in(('f',NF),('t',NT)):
    S[f'{nme}5']=X[:,-5:].sum(1)/s_*100; S[f'{nme}20']=X[:,-20:].sum(1)/s_*100
def streak(a):
    s0=np.sign(a[-1]); k_=0
    if s0==0: return 0
    for q in a[::-1]:
        if np.sign(q)==s0: k_+=1
        else: break
    return int(s0*k_)
S['fst']=[streak(a) for a in NF]; S['tst']=[streak(a) for a in NT]
S['fh']=FR[last].reindex(cur); S['fhc']=(FR[ME[-1]]-FR[ME[-2]]).reindex(cur); S['fhc3']=(FR[ME[-1]]-FR[ME[-4]]).reindex(cur)
t=pd.read_csv(RAW+'tdcc.csv',dtype={'證券代號':str},encoding='utf-8-sig'); t['證券代號']=t['證券代號'].str.strip(); t=t[t['證券代號'].isin(cur)]
pv=t.pivot_table(index='證券代號',columns='持股分級',values='占集保庫存數比例%',aggfunc='first'); S['big']=pv[15].reindex(cur); S['b400']=pv[[12,13,14,15]].sum(axis=1).reindex(cur); S['small']=pv[[1,2,3]].sum(axis=1).reindex(cur)
hn=t.pivot_table(index='證券代號',columns='持股分級',values='人數',aggfunc='first'); S['hold']=hn[17].reindex(cur) if 17 in hn else nan
# 融資券用有日期的日報表（openapi 那份常慢一天）；兩個市場取同一天，當天還沒公布就用前一天
mgd=max((d for d in set(dates('tw_mg'))&set(dates('ot_mg')) if D[-21]<d<=D[-1]),default='')
mg0={}
if mgd:
    for k_,a_,b_,q_ in(('tw_mg',6,12,7),('ot_mg',6,14,9)):
        for t_ in tables(load(H+f'{k_}_{mgd}.json')):
            for r in t_.get('data',[]):
                if len(r)>14: mg0[r[0].strip()]=(num(r[a_]),num(r[b_]),num(r[q_]))
mg1={}
for f in [H+f'tw_mg_{D[-21]}.json']:
    for t_ in tables(load(f)):
        for r in t_.get('data',[]):
            if len(r)>12: mg1[r[0].strip()]=num(r[6])
for f in [H+f'ot_mg_{D[-21]}.json']:
    for t_ in tables(load(f)):
        for r in t_.get('data',[]): mg1[r[0].strip()]=num(r[6])
S['mgc']=[ (mg0[c][0]/mg1[c]-1)*100 if c in mg0 and mg1.get(c,0)>50 else nan for c in cur]
S['mgu']=[ mg0[c][0]/mg0[c][2]*100 if c in mg0 and mg0[c][2]>0 else nan for c in cur]
S['smr']=[ np.nan_to_num(mg0[c][1])/mg0[c][0]*100 if c in mg0 and mg0[c][0]>0 else nan for c in cur]
ins={}
for r in load(RAW+'tw_t187ap11_L.json')+load(RAW+'ot_mopsfin_t187ap11_O.json'):
    c=r['公司代號'].strip()
    if r['職稱'].strip() in('全體董監持股合計',) or '合計' in r['職稱']: continue
    if not ('董事' in r['職稱'] or '監察人' in r['職稱']): continue
    key=(c,r['姓名'].strip()); v=(num(r['目前持股']),num(r['設質股數']))
    if '代表人' in r['職稱'] or '自然人' in r['職稱']: continue
    if key not in ins or np.nan_to_num(v[0])>np.nan_to_num(ins[key][0]): ins[key]=v
agg={}
for (c,_),v in ins.items(): a=agg.setdefault(c,[0,0]); a[0]+=np.nan_to_num(v[0]); a[1]+=np.nan_to_num(v[1])
S['ins']=[min(agg[c][0]/s_[i]*100,100) if c in agg and agg[c][0]>0 else nan for i,c in enumerate(cur)]
S['pld']=[agg[c][1]/agg[c][0]*100 if c in agg and agg[c][0]>0 else nan for c in cur]

# ---------- 輔助條件有沒有幫助：同一批轉多訊號，比較「符合」和「不符合」的超額報酬 ----------
_a=set(dates('tw_t86'))&set(dates('ot_t86')); FA=np.full((len(cur),n),nan); TA=FA.copy()
for j,d in enumerate(D):
    if d in _a:
        o_=t86(d); z_=[o_.get(c,(0,0,0)) for c in cur]; FA[:,j]=np.nan_to_num([q[0] for q in z_]); TA[:,j]=np.nan_to_num([q[1] for q in z_])
r5=lambda X: pd.DataFrame(X.T).rolling(5).sum().values.T
F5,T5=r5(FA),r5(TA); _mi=np.array([np.searchsorted(ME,d,'left')-1 for d in D]) # 因子用前一個月底已知的分數
fx={k_:np.column_stack([FS[k_][ME[q]].reindex(cur).values for q in _mi]) for k_ in FN}
_w=dict(value=2,growth=2,quality=2,momentum=2,chips=1,lowvol=1); _n=sum(_w[k_]*np.nan_to_num(fx[k_]) for k_ in FN); _d=sum(_w[k_]*np.isfinite(fx[k_]) for k_ in FN)
tot=pd.DataFrame(np.where(_d>=5,_n/np.maximum(_d,1),nan)).rank(pct=True).values*100
m60=ma[60]; m60p=np.c_[np.full((len(cur),5),nan),m60[:,:-5]]; v20=pd.DataFrame(V.values.T).shift(1).rolling(20).mean().values.T
K_=lambda x,y:(np.where(np.isfinite(x),y,False).astype(bool),np.isfinite(x))
CD={'sc':K_(tot,tot>=70),'mo':K_(fx['momentum'],fx['momentum']>=70),'gr':K_(fx['growth'],fx['growth']>=70),'qu':K_(fx['quality'],fx['quality']>=70),'lv':K_(fx['lowvol'],fx['lowvol']>=70),
    'f':K_(F5,F5>0),'t':K_(T5,T5>0),'ft':K_(F5+T5,(F5>0)&(T5>0)),'up':K_(m60p,m60>m60p),'b60':K_(m60,ca>m60),'vol':K_(v20,V.values>=2*v20)}
_hf=np.arange(n)<(n-20)//2; cond=[]
for k_,(y_,has) in CD.items():
    row_=[k_]; seg_=[]
    for h_ in(20,60):
        R_=np.full((len(cur),n),nan); R_[:,:n-h_-1]=Pc[:,1+h_:]/Po[:,1:n-h_]-1; q_=np.where(_ok&np.isfinite(R_),R_,nan)
        Z_=R_-np.array([np.nanmean(q_[:,j]) if np.isfinite(q_[:,j]).any() else nan for j in range(n)])
        g_=_fl&_ok&has&np.isfinite(Z_); A_,N_=g_&y_,g_&~y_; av=lambda E:rd(Z_[E].mean()*100,1) if E.sum()>=30 else None
        row_+=[int(A_.sum()),av(A_),av(N_)]+([av(A_&_hf),av(A_&~_hf)] if h_==20 else [])
        dj=np.where((_fl&_ok&np.isfinite(Z_)).any(0))[0]; q4=[] # 切四段，每段算「符合」比「不符合」多贏幾個百分點
        for p_ in np.array_split(np.arange(dj[0],dj[-1]+1),4):
            m_=np.zeros(n,bool); m_[p_]=True; x_,y2=A_&m_,N_&m_
            q4.append(rd((Z_[x_].mean()-Z_[y2].mean())*100,1) if min(x_.sum(),y2.sum())>=15 else None)
        seg_.append(q4)
    cond.append(row_+seg_)
print('輔助條件',cond)

# ---------- 警示 ----------
flag={c:[] for c in cur}
def ad(c,t): 
    c=c.strip()
    if c in flag and t not in flag[c]: flag[c].append(t)
for r in load(RAW+'tw_punish.json'): ad(r['Code'],'處置')
for r in load(RAW+'ot_tpex_disposal_information.json'): ad(r['SecuritiesCompanyCode'],'處置')
for r in load(RAW+'tw_TWT85U.json'): ad(r['Code'],'變更交易')
for r in load(RAW+'ot_tpex_cmode.json'): ad(r['SecuritiesCompanyCode'],'變更交易')
for r in load(RAW+'tw_notice.json'): ad(r.get('Code',''),'注意')
for r in load(RAW+'ot_tpex_trading_warning_information.json'): ad(r['SecuritiesCompanyCode'],'注意')

# ---------- 輸出 ----------
DP=dict(close=2,cap=0 ,pe=1,pb=2,ps=2,amt=2,beta=2,zs=1,eps=2,peg=2,graham=2,ato=2,f5=3,f20=3,t5=3,t20=3,fhc=2,fhc3=2,cur=0,debt=1,vr=2,chg=2,osc=2,lot=0,st=0)
keys=list(S.columns)
F6=pd.concat([FS[k][last].reindex(cur) for k in FN],axis=1,keys=FN)
spark=(Ca.iloc[:,-60:].values)
recs=[]
for i,c in enumerate(cur):
    a=spark[i][::3]; lo_,hi_=np.nanmin(a),np.nanmax(a); sp=''.join(chr(65+int(round((q-lo_)/(hi_-lo_)*25))) if hi_>lo_ and np.isfinite(q) else 'M' for q in a)
    recs.append([c,B[c]['n'].strip(),B[c]['m'],B[c]['i'],''.join({'處置':'D','變更交易':'C','注意':'A'}[z] for z in flag[c]),sp,fbits.get(c,''),[rd(z,2) for z in F6.loc[c]]]+[rd(S.at[c,k_],DP.get(k_,1)) for k_ in keys])
json.dump(['code','name','mkt','ind','flag','spark','fbits','fac']+keys,open(OUT+'fields.json','w'))
with open(OUT+'stocks.json','w') as f: f.write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in recs)+'\n]')
# 個股明細分檔
for f_ in glob.glob(OUT+'s/*.json'): os.remove(f_)
NCH=100; ch={}
qs=Q[1:]; ql=[f'{y+1911}Q{q}' for y,q in qs]
sq={k_:[single(k_,y,q) for y,q in qs] for k_ in('rev','gp','op','ni','eps')}
pcodes=ME[-73:]
for i,c in enumerate(cur):
    fst=int(np.argmax(np.isfinite(ca[i]))) 
    e=lambda X:[None if not np.isfinite(v) else int(round(v*100)) for v in X.values[i][fst:]]
    rec=dict(c=c,full=B[c]['full'],s=fst,o=e(Oa),h=e(Ha),l=e(La),p=e(Ca),v=[int(round(v/1000)) for v in Va.values[i][fst:]],
      pe=[rd(v,1) for v in PEr.loc[c].iloc[-73:]],pb=[rd(v,2) for v in PBr.loc[c].iloc[-73:]],mc=[rd(v,2) for v in C.loc[c].iloc[-73:]],
      rev=[rd(v/1e3,1) for v in RM.values[i]],
      q={k_:[rd(s.iat[i]/(1 if k_=='eps' else 1e3),2 if k_=='eps' else 1) for s in sq[k_]] for k_ in sq},
      nf=[int(round(np.nan_to_num(v)/1000)) for v in NF[i]],nt=[int(round(np.nan_to_num(v)/1000)) for v in NT[i]],nd=[int(round(np.nan_to_num(v)/1000)) for v in ND[i]])
    ch.setdefault(int(c)%NCH,[]).append(rec)
for k_,v in ch.items():
    with open(f'{OUT}s/{k_:02d}.json','w') as f: f.write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in v)+'\n]')
# 回測面板
START=next((j for j in range(len(ME)) if FS['momentum'].iloc[:,j].notna().sum()>800 and FS['growth'].iloc[:,j].notna().sum()>800),None)
print('backtest start',ME[START] if START is not None else None)
if START is None: START=max(0,len(ME)-13); print('DEV fallback start')
bm=ME[START:]
b64=lambda a:base64.b64encode(a.tobytes()).decode()
keep=[c for c in codes if LISTED[bm].loc[c].sum()>0]
fac={k:b64(np.nan_to_num((FS[k][bm].loc[keep].T.values*100).round(),nan=65535).astype(np.uint16)) for k in FN}
nx=RET.shift(-1,axis=1)[bm].loc[keep].T.values; r16=np.where(np.isfinite(nx),np.round(nx*5000),-32768).clip(-32768,32767).astype(np.int16)
capm=np.nan_to_num(CAP[bm].loc[keep].T.values); cap16=np.minimum(np.round(np.log2(np.maximum(capm,0.01)*100)*2000),65535).clip(0).astype(np.uint16)
inds=sorted({B[c]['i'] for c in keep if c in B})
names={c:B[c]['n'] for c in keep if c in B}
TR={}
for f in glob.glob(H+'tw_tr_*.json'):
    for r in (load(f) or {}).get('data',[]): TR[roc(r[0])]=num(r[1])
for d in IDX: 
    if IDX[d].get('發行量加權股價報酬指數'): TR[d]=IDX[d]['發行量加權股價報酬指數']
for nme in('taiex_tr.json',):
    j_=load(RAW+nme) or {}
    for r in j_.get('data',[]) if isinstance(j_.get('data'),list) else []: TR[r['date'].replace('-','')]=r['price']
assert all(TR.get(d) for d in bm),'報酬指數缺日期'
json.dump(dict(data=[dict(date=f'{d[:4]}-{d[4:6]}-{d[6:]}',price=v) for d,v in sorted(TR.items()) if v]),open(RAW+'taiex_tr.json','w'))
json.dump([dict(months=bm,codes=keep,names=[names.get(c,c) for c in keep],inds=inds,ind=[inds.index(B[c]['i']) if c in B else -1 for c in keep],fac=fac,ret=b64(r16),cap=b64(cap16),tr=[TR.get(d) for d in bm])],open(OUT+'panel.json','w'),ensure_ascii=False,separators=(',',':'))
# 市場總覽
mu=ma
br=[]
for j in range(max(0,n-120),n):
    def ab(w):
        z=ma[w][:,j]; m=np.isfinite(z); return rd((ca[m,j]>z[m]).mean()*100,1) if m.sum()>500 else None
    r=ca[:,j]/ca[:,j-1]-1; br.append([D[j],rd(tx[j],2),ab(20),ab(60),ab(120),int((r>0).sum()),int((r<0).sum())])
json.dump([dict(auto=bool(os.environ.get('GITHUB_ACTIONS')),asof=last,sig=sig,cond=cond,tdays=sum(d in _a for d in D),mgd=mgd,qfd=qfd,D=D,ME=pcodes,RM=rc,ql=ql,td=td,revm=ly,fin=f'{YY+1911}Q{QQ}',tdcc=str(t['資料日期'].iloc[0]),breadth=br,n=len(cur),bstart=bm[0],twii=[rd(v,2) for v in tx])],open(OUT+'meta.json','w'),ensure_ascii=False,separators=(',',':'))
assert bm[0]<='20220131','回測歷史變短，停止更新'
assert len(cur)>1800 and len(D)>=240 and S[['pe','roe','rev3','f20','fh','big']].notna().mean().min()>.7,'資料不齊，停止更新'
print('OK',last,len(cur))
if os.environ.get('STOCK_DEBUG'): S['name']=[B[c]['n'] for c in cur]; S.to_pickle(RAW+'S.pkl'); pd.to_pickle(dict(FS=FS,RET=RET,CAP=CAP,ME=ME,bm=bm,TR=TR,keep=keep),RAW+'panel.pkl')
