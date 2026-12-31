'use strict';
{
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ok=v=>v!==null&&v!==undefined&&isFinite(v);
const store={get(k,d){try{const v=JSON.parse(localStorage.getItem('twq.'+k));return v===null?d:v}catch(e){return d}},set(k,v){try{localStorage.setItem('twq.'+k,JSON.stringify(v))}catch(e){}}};
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* ---------- 指標定義 ---------- 鍵: [名稱, 單位, 小數, 方向(1高好/-1低好/0中性), 說明] */
const CATS=[
['估值',{pe:['本益比','倍',1,-1,'股價 ÷ 近四季每股盈餘（交易所公布）。虧損公司沒有數值'],pb:['股價淨值比','倍',2,-1,'股價 ÷ 每股淨值'],dy:['殖利率','%',1,1,'最近年度股利 ÷ 股價（交易所公布）'],ps:['股價營收比','倍',2,-1,'市值 ÷ 近四季營收'],peg:['本益成長比','倍',2,-1,'本益比 ÷ 近四季 EPS 年增率；EPS 衰退時不計算'],pepct:['本益比歷史位階','%',0,-1,'目前本益比在自己近五年月底值中的百分位，越低越便宜'],pbpct:['淨值比歷史位階','%',0,-1,'目前股價淨值比在自己近五年月底值中的百分位'],graham:['葛拉漢比值','',2,-1,'√(本益比×淨值比÷22.5)，低於 1 代表股價低於葛拉漢數']}],
['成長',{revy:['單月營收年增','%',1,1,'最新月營收與去年同月比'],revm:['單月營收月增','%',1,0,'最新月營收與上個月比，受季節影響大'],rev3:['近 3 月營收年增','%',1,1,'最近三個月合計與去年同期比'],rev12:['近 12 月營收年增','%',1,1,'最近十二個月合計與前十二個月比'],reva:['營收加速度','點',1,1,'近 3 月年增率減近 12 月年增率，正值代表成長在加快'],revh:['營收創幾月新高','月',0,1,'最新月營收高於過去連續幾個月，上限 72'],revs:['營收連續年增','月',0,1,'連續幾個月營收年增為正'],epsy:['單季 EPS 年增','%',1,1,'最新一季 EPS 與去年同季比；去年同季虧損時不計算'],epsty:['近四季 EPS 年增','%',1,1,'近四季 EPS 合計與前四季比'],opy:['單季營益年增','%',1,1,'最新一季營業利益與去年同季比']}],
['品質',{roe:['ROE','%',1,1,'股東權益報酬率：近四季歸屬母公司淨利 ÷ 平均股東權益'],roa:['ROA','%',1,1,'資產報酬率：近四季淨利 ÷ 平均總資產'],gm:['毛利率','%',1,1,'最新單季，僅一般行業'],gmc:['毛利率年變化','點',1,1,'最新單季毛利率減去年同季'],om:['營業利益率','%',1,1,'最新單季，僅一般行業'],omc:['營益率年變化','點',1,1,'最新單季營益率減去年同季'],nm:['淨利率','%',1,1,'最新單季稅後淨利 ÷ 營收'],eps:['近四季 EPS','元',2,1,'最近四季每股盈餘合計'],cfq:['獲利含金量','%',0,1,'近四季營業現金流 ÷ 稅後淨利，長期低於 80% 要留意'],fcfy:['自由現金流殖利率','%',1,1,'（營業＋投資現金流）÷ 市值，投資現金流含理財性投資，屬粗估'],debt:['負債比','%',1,-1,'總負債 ÷ 總資產；金融業天生偏高'],cur:['流動比率','%',0,1,'流動資產 ÷ 流動負債'],ato:['資產周轉率','次',2,1,'近四季營收 ÷ 平均總資產'],fs:['F 分數','/9',0,1,'Piotroski 九項財務體質檢查，8 分以上為強、3 分以下為弱'],zs:['Z″ 分數','',1,1,'Altman 新興市場版破產風險模型，高於 5.85 較安全、低於 4.35 風險較高；不含金融業']}],
['動能與技術',{st:['趨勢天數','日',0,1,'趨勢線（SuperTrend 10 日、3 倍）轉多後的第幾天；負數是轉空後的第幾天'],std:['距趨勢線','%',1,0,'股價和趨勢線的差距，占目前股價的百分比。多方時代表再跌多少會轉空；空方時為負數，代表要漲多少才會轉多'],rs:['相對強度','',0,1,'近 1、3、6、12 月報酬加權後的全市場百分位'],r1w:['近 1 週','%',1,1,'5 個交易日還原報酬'],r1m:['近 1 月','%',1,1,'20 個交易日還原報酬'],r3m:['近 3 月','%',1,1,'60 個交易日還原報酬'],r6m:['近 6 月','%',1,1,'120 個交易日還原報酬'],r12m:['近 12 月','%',1,1,'240 個交易日還原報酬'],hi52:['距一年高點','%',1,1,'0 代表正在創高'],lo52:['距一年低點','%',1,0,'從一年低點漲了多少'],b20:['月線乖離','%',1,0,'股價與 20 日均線差距'],b60:['季線乖離','%',1,1,'股價與 60 日均線差距'],b240:['年線乖離','%',1,1,'股價與 240 日均線差距'],bull:['均線多頭排列','',0,1,'收盤 > 5 日 > 20 日 > 60 日均線時為 1'],rsi:['RSI(14)','',0,0,'70 以上偏熱、30 以下偏冷'],k:['K 值','',0,0,'KD(9,3,3) 的 K'],d:['D 值','',0,0,'KD(9,3,3) 的 D'],kdx:['KD 黃金交叉','',0,1,'最近 3 日內 K 向上穿過 D 時，顯示是第幾天；0 代表沒有'],macdx:['MACD 翻正','',0,1,'最近 5 日內柱狀體由負轉正時，顯示是第幾天；0 代表沒有'],osc:['MACD 柱','%',2,1,'柱狀體 ÷ 股價'],bbp:['布林位置','%',0,0,'0 為下軌、100 為上軌'],bbw:['布林帶寬','%',1,0,'越窄代表盤整越久'],vr:['量能比','倍',2,1,'5 日均量 ÷ 20 日均量']}],
['籌碼',{f5:['外資 5 日','%',3,1,'近 5 日外資買賣超 ÷ 發行股數'],f20:['外資 20 日','%',3,1,'近 20 日外資買賣超 ÷ 發行股數'],fst:['外資連買','日',0,1,'正數為連續買超天數，負數為連續賣超'],t5:['投信 5 日','%',3,1,'近 5 日投信買賣超 ÷ 發行股數'],t20:['投信 20 日','%',3,1,'近 20 日投信買賣超 ÷ 發行股數'],tst:['投信連買','日',0,1,'正數為連續買超天數，負數為連續賣超'],fh:['外資持股','%',1,0,'外資及陸資持股 ÷ 發行股數'],fhc:['外資持股月變化','點',2,1,'外資持股比率與上個月底比'],fhc3:['外資持股季變化','點',2,1,'外資持股比率與三個月前比'],big:['千張大戶持股','%',1,1,'集保持股超過 1,000 張的股東合計比率'],b400:['四百張以上持股','%',1,1,'集保持股超過 400 張的股東合計比率'],small:['十張以下持股','%',1,-1,'集保持股 10 張以下的股東合計比率'],ins:['董監持股','%',1,1,'董事監察人本人持股合計 ÷ 發行股數'],pld:['董監質押','%',1,-1,'董監設質股數 ÷ 董監持股'],mgc:['融資 20 日增減','%',1,-1,'融資餘額與 20 個交易日前比'],mgu:['融資使用率','%',1,-1,'融資餘額 ÷ 融資限額'],smr:['券資比','%',1,0,'融券餘額 ÷ 融資餘額']}],
['風險與流動性',{vol:['年化波動度','%',1,-1,'近 60 日日報酬標準差年化'],beta:['Beta','',2,0,'近一年日報酬對加權指數的敏感度'],mdd:['一年最大回落','%',1,1,'近一年由高點到低點的最大跌幅'],atr:['日均振幅 ATR','%',1,-1,'14 日平均真實區間 ÷ 股價'],cap:['市值','億',0,0,'股價 × 發行股數'],amt:['20 日均成交值','億',2,0,'太低代表不容易買賣'],lot:['成交量','張',0,0,'最新交易日的成交張數']}],
['股利',{pay:['配息率','%',0,0,'股利 ÷ 近四季 EPS，超過 100% 表示配得比賺得多'],divy:['連續配息年數','年',0,1,'2020 年起算；每年前三季還沒配息的，先不算中斷']}]];
const M={}; CATS.forEach(([c,o])=>Object.keys(o).forEach(k=>M[k]={k,cat:c,n:o[k][0],u:o[k][1],dp:o[k][2],dir:o[k][3],t:o[k][4]}));
M.close={k:'close',n:'股價',u:'元',dp:2,dir:0,t:'最新收盤價'}; M.chg={k:'chg',n:'漲跌',u:'%',dp:2,dir:0,t:'與前一交易日比（還原）'};
const FAC=[['value','價值','便宜程度：盈餘殖利率、淨值市價比、現金殖利率'],['growth','成長','營收動能：近 3 月年增、近 12 月年增、是否加速'],['quality','品質','獲利能力：股東權益報酬率的高低、年變化、穩定度'],['momentum','動能','股價趨勢：近 12 月與近 6 月報酬，跳過最近 1 個月'],['chips','籌碼','外資動向：持股比率 1 個月與 3 個月的變化'],['lowvol','低波動','抗跌程度：近 12 月月報酬波動與最大回落']];
const PRE=[
['均衡多因子',[2,2,2,2,1,1],[['amt','>=',0.2]]],
['穩健低波',[2,0,3,1,0,4],[['cap','>=',100],['amt','>=',0.3],['debt','<=',60],['divy','>=',5]]],
['價值股息',[4,0,2,0,0,2],[['dy','>=',4],['pay','<=',100],['divy','>=',5],['amt','>=',0.1]]],
['成長動能',[0,4,1,4,1,0],[['rev3','>=',15],['b60','>=',0],['amt','>=',0.5]]],
['營收創高',[0,4,2,2,0,0],[['revh','>=',12],['revs','>=',3],['amt','>=',0.2]]],
['法人認養',[1,2,1,2,4,0],[['f20','>',0],['t20','>',0],['amt','>=',0.5]]],
['體質強健',[2,1,4,0,0,2],[['fs','>=',7],['roe','>=',12],['cfq','>=',80],['amt','>=',0.1]]],
['技術轉強',[0,1,0,4,2,0],[['b60','>=',0],['hi52','>=',-15],['macdx','>=',1],['amt','>=',0.5]]]];
const SETS={'總覽':['close','chg','pe','dy','roe','rev3','r3m','cap'],'估值':['pe','pepct','pb','pbpct','dy','ps','peg','graham'],'成長':['revy','rev3','rev12','reva','revh','revs','epsy','opy'],'品質':['roe','gm','om','omc','cfq','fcfy','debt','fs','zs'],'技術':['st','rs','r1m','r6m','hi52','b20','b60','rsi','k','macdx','vr'],'籌碼':['f5','f20','fst','t20','tst','fh','fhc','big','mgc','pld'],'風險股利':['vol','beta','mdd','atr','amt','cap','pay','divy']};
const DEF={pre:0,w:PRE[0][1].slice(),f:PRE[0][2].map(x=>x.slice()),neu:0,mkt:'',ind:'',nofin:false,noflag:true,set:'總覽',sort:'score',asc:false};
let S=Object.assign({},DEF,store.get('state',{})); 
let BT=Object.assign({n:20,freq:1,cap:50,maxi:0,cost:0.585},store.get('bt',{}));
let WL=store.get('watch',[]);
let ROWS=[],IX={},META,PANEL,shown=50,LIST=[],DL=null;
const save=()=>{store.set('state',S);store.set('bt',BT);store.set('watch',WL)};

/* ---------- 格式 ---------- */
const fmt=(k,v)=>{if(!ok(v))return '–';const m=M[k];return v.toLocaleString('en-US',{minimumFractionDigits:m.dp,maximumFractionDigits:m.dp})};
const SIGN={st:1,std:1,chg:1,r1w:1,r1m:1,r3m:1,r6m:1,r12m:1,revy:1,revm:1,rev3:1,rev12:1,reva:1,epsy:1,epsty:1,opy:1,gmc:1,omc:1,f5:1,f20:1,t5:1,t20:1,fst:1,tst:1,fhc:1,fhc3:1,b20:1,b60:1,b240:1,osc:1,mgc:1};
const cell=(k,v)=>{if(!ok(v))return '<span class="mut">–</span>';if(k==='bull')return v?'是':'否';if(k==='kdx'||k==='macdx')return v?'第 '+v+' 天':'–';const s=fmt(k,v);return SIGN[k]?`<span class="${v>0?'up':v<0?'dn':''}">${v>0?'+':''}${s}</span>`:s};
const unit=k=>M[k].u?`<span class="mut sm"> ${M[k].u}</span>`:'';
const dstr=d=>`${d.slice(0,4)}/${+d.slice(4,6)}/${+d.slice(6,8)}`, mstr=d=>`${d.slice(0,4)}/${d.slice(4,6)}`;
const pc=(v,d=1)=>ok(v)?(v>0?'+':'')+(v*100).toFixed(d)+'%':'–';
const heat=v=>ok(v)?`<span class="fc" style="background:rgba(${css('--heat')},${(Math.max(0,v-35)/65*.62).toFixed(2)})">${Math.round(v)}</span>`:'<span class="fc mut">–</span>';
function toast(t){let e=$('#toast');if(!e){e=document.createElement('div');e.id='toast';e.setAttribute('role','status');e.style.cssText='position:fixed;left:50%;bottom:26px;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:11px 18px;border-radius:8px;z-index:60;font-weight:600';document.body.append(e)}e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,2600)}

/* ---------- 分數：選股與回測共用 ---------- */
function rankPct(a){ // a: Float64Array/NaN；回傳 0–100 百分位
 const n=a.length,id=[];for(let i=0;i<n;i++)if(a[i]===a[i])id.push(i);id.sort((x,y)=>a[x]-a[y]);
 const o=new Float64Array(n).fill(NaN),m=id.length;
 for(let i=0;i<m;){let j=i;while(j+1<m&&a[id[j+1]]===a[id[i]])j++;const r=((i+j)/2+1)/m*100;for(let q=i;q<=j;q++)o[id[q]]=r;i=j+1}
 return o}
function neutral(a,g){const by={};for(let i=0;i<a.length;i++)if(a[i]===a[i])(by[g[i]]=by[g[i]]||[]).push(i);
 const o=new Float64Array(a.length).fill(NaN);
 for(const k in by){const id=by[k];if(id.length<8){id.forEach(i=>o[i]=a[i]);continue}const r=rankPct(Float64Array.from(id,i=>a[i]));id.forEach((i,q)=>o[i]=r[q])}return o}
function compose(facs,w){ // facs: 6 個陣列
 const n=facs[0].length,o=new Float64Array(n),tw=w.reduce((a,b)=>a+b,0);
 for(let i=0;i<n;i++){let s=0,u=0;for(let k=0;k<6;k++)if(w[k]&&facs[k][i]===facs[k][i]){s+=w[k]*facs[k][i];u+=w[k]}o[i]=tw&&u>=tw/2?s/u:NaN}return o}
function rescore(){
 const g=ROWS.map(r=>r.ind);let F=FAC.map((f,k)=>Float64Array.from(ROWS,r=>ok(r.fac[k])?r.fac[k]:NaN));
 if(+S.neu)F=F.map(a=>neutral(a,g));
 const sc=rankPct(compose(F,S.w));ROWS.forEach((r,i)=>{r.score=sc[i]===sc[i]?sc[i]:null;r.F=F.map(a=>a[i]===a[i]?a[i]:null)})}

/* ---------- 選股 ---------- */
const OPS={'>=':(a,b)=>a>=b,'<=':(a,b)=>a<=b,'>':(a,b)=>a>b,'<':(a,b)=>a<b};
function pass(r){
 if(S.mkt&&r.mkt!==S.mkt||S.ind&&r.ind!==S.ind||S.nofin&&r.ind==='金融保險'||S.noflag&&/[DC]/.test(r.flag))return false;
 for(const [k,o,v] of S.f)if(v!==''&&v!==null&&!(ok(r[k])&&OPS[o](r[k],+v)))return false;return r.score!==null}
const optM=sel=>CATS.map(([c,o])=>`<optgroup label="${c}">${Object.keys(o).map(k=>`<option value="${k}"${k===sel?' selected':''}>${M[k].n}</option>`).join('')}</optgroup>`).join('');
function drawSide(){
 $('#presets').innerHTML=PRE.map((p,i)=>`<button class="chip${S.pre===i?' on':''}" data-i="${i}">${p[0]}</button>`).join('')+(S.pre<0?'<span class="chip on">自訂</span>':'');
 $('#weights').innerHTML=FAC.map((f,i)=>`<div class="w" title="${f[2]}"><label for="w${i}">${f[1]}</label><input type="range" id="w${i}" min="0" max="5" step="1" value="${S.w[i]}"><output>${S.w[i]}</output></div>`).join('');
 $('#filters').innerHTML=S.f.map((f,i)=>`<div class="f" data-i="${i}"><select aria-label="指標">${optM(f[0])}</select><select aria-label="比較">${Object.keys(OPS).map(o=>`<option value="${o}"${o===f[1]?' selected':''}>${{'>=':'≥','<=':'≤'}[o]||esc(o)}</option>`).join('')}</select><input type="number" step="any" inputmode="decimal" aria-label="數值（${M[f[0]].u||'數值'}）" title="單位：${M[f[0]].u||'無'}" value="${f[2]}"><button aria-label="移除這個條件">×</button></div>`).join('')||'<p class="mut sm">目前沒有條件，會列出全市場。</p>';
 $$('#neu button').forEach(b=>b.classList.toggle('on',+b.dataset.v===+S.neu));
 $('#mkt').value=S.mkt;$('#ind').value=S.ind;$('#nofin').checked=S.nofin;$('#noflag').checked=S.noflag;
 $('#cset').innerHTML=Object.keys(SETS).map(k=>`<button class="${S.set===k?'on':''}">${k}</button>`).join('');
 $('#fsum').textContent=S.f.length+' 個條件'}
function spark(s,up){const p=[...s].map((c,i,a)=>`${(i/(a.length-1)*62+1).toFixed(1)},${(23-(c.charCodeAt(0)-65)/25*20).toFixed(1)}`).join(' ');return `<svg width="64" height="25" aria-hidden="true"><polyline points="${p}" fill="none" stroke="var(${up?'--up':'--dn'})" stroke-width="1.6"/></svg>`}
const tags=r=>[...r.flag].map(c=>`<span class="tag">${{D:'處置',C:'變更交易',A:'注意'}[c]}</span>`).join('');
const star=c=>`<button class="star${WL.includes(c)?' on':''}" data-star="${c}" aria-label="${WL.includes(c)?'移出':'加入'}自選">${WL.includes(c)?'★':'☆'}</button>`;
function sorted(l){const k=S.sort,d=S.asc?1:-1,v=r=>k==='score'?r.score:k[0]==='F'&&k.length===2?r.F[+k[1]]:r[k];
 return l.sort((a,b)=>{const x=v(a),y=v(b);if(!ok(x))return ok(y)?1:0;if(!ok(y))return -1;return (x-y)*d||b.score-a.score})}
function drawTable(){
 LIST=sorted(ROWS.filter(pass));$('#cnt').textContent=LIST.length.toLocaleString();
 const cs=SETS[S.set],h=(k,n,t)=>`<th scope="col" title="${t||''}"><button data-s="${k}" class="${S.sort===k?'on':''}">${n}${S.sort===k?(S.asc?' ↑':' ↓'):''}</button></th>`;
 $('#tb').innerHTML=`<thead><tr><th class="name" scope="col">股票</th><th scope="col">走勢</th>${h('score','總分','六因子加權後的全市場百分位')}${FAC.map((f,i)=>h('F'+i,f[1],f[2])).join('')}${cs.map(k=>h(k,M[k].n+(M[k].u&&M[k].u!=='元'?`<span class="mut"> ${M[k].u}</span>`:''),M[k].t)).join('')}</tr></thead><tbody>${LIST.slice(0,shown).map(r=>`<tr data-c="${r.code}"><td class="name nm">${star(r.code)}<span>${r.code}</span><b>${esc(r.name)}</b>${tags(r)}</td><td>${spark(r.spark,r.r3m>=0)}</td><td><span class="tot">${Math.round(r.score)}</span></td>${r.F.map(v=>`<td>${heat(v)}</td>`).join('')}${cs.map(k=>`<td>${cell(k,r[k])}</td>`).join('')}</tr>`).join('')}</tbody>`;
 if(!LIST.length)$('#tb').innerHTML='<tbody><tr><td class="empty">沒有股票同時符合這些條件。放寬數值，或移除一個條件試試。</td></tr></tbody>';
 $('#more').hidden=LIST.length<=shown}
function refresh(re){if(re)rescore();shown=50;drawSide();drawTable();save()}
function bindScreen(){
 $('#ind').innerHTML='<option value="">全部產業</option>'+[...new Set(ROWS.map(r=>r.ind))].sort((a,b)=>a.localeCompare(b,'zh-Hant')).map(i=>`<option>${i}</option>`).join('');
 $('#presets').onclick=e=>{const b=e.target.closest('button');if(!b)return;const p=PRE[S.pre=+b.dataset.i];S.w=p[1].slice();S.f=p[2].map(x=>x.slice());S.sort='score';S.asc=false;refresh(1)};
 $('#weights').oninput=e=>{const i=+e.target.id.slice(1);S.w[i]=+e.target.value;e.target.nextElementSibling.textContent=S.w[i];S.pre=-1;clearTimeout(bindScreen.t);bindScreen.t=setTimeout(()=>{rescore();shown=50;drawTable();save();$('#presets').querySelectorAll('.on').forEach(x=>x.classList.remove('on'))},60)};
 $('#weights').onchange=()=>{if(!S.w.some(x=>x)){S.w[2]=1;toast('至少要有一個因子的權重大於 0');refresh(1)}};
 $('#filters').onchange=e=>{const d=e.target.closest('.f'),f=S.f[+d.dataset.i],[a,b]=$$('select',d);const n=a.value!==f[0];f[0]=a.value;f[1]=b.value;f[2]=n?'':($('input',d).value===''?'':+$('input',d).value);if(n){const v=ROWS.map(r=>r[f[0]]).filter(ok).sort((x,y)=>x-y);const q=M[f[0]].dir<0?.3:.7;f[1]=M[f[0]].dir<0?'<=':'>=';f[2]=+v[Math.floor(v.length*q)].toFixed(M[f[0]].dp)}S.pre=-1;refresh()};
 $('#filters').onclick=e=>{if(e.target.tagName!=='BUTTON')return;S.f.splice(+e.target.closest('.f').dataset.i,1);S.pre=-1;refresh()};
 $('#addf').onclick=()=>{const u=['pe','roe','rev3','dy','fs','b60','cap'].find(k=>!S.f.some(f=>f[0]===k))||'pe';S.f.push([u,{pe:'<='}[u]||'>=',{pe:20,roe:15,rev3:10,dy:3,fs:6,b60:0,cap:100}[u]]);S.pre=-1;refresh()};
 $('#neu').onclick=e=>{if(e.target.dataset.v){S.neu=+e.target.dataset.v;refresh(1)}};
 $('#mkt').onchange=e=>{S.mkt=e.target.value;refresh()};$('#ind').onchange=e=>{S.ind=e.target.value;refresh()};
 $('#nofin').onchange=e=>{S.nofin=e.target.checked;refresh()};$('#noflag').onchange=e=>{S.noflag=e.target.checked;refresh()};
 $('#reset').onclick=()=>{S=JSON.parse(JSON.stringify(DEF));refresh(1)};
 $('#cset').onclick=e=>{if(e.target.tagName==='BUTTON'){S.set=e.target.textContent;if(!SETS[S.set].includes(S.sort)&&S.sort!=='score'&&S.sort[0]!=='F'){S.sort='score';S.asc=false}drawSide();drawTable();save()}};
 $('#tb').onclick=e=>{const s=e.target.closest('[data-s]');if(s){const k=s.dataset.s;if(S.sort===k)S.asc=!S.asc;else{S.sort=k;S.asc=M[k]?M[k].dir<0:false}drawTable();save();return}if(e.target.closest('[data-star]'))return;const r=e.target.closest('tr[data-c]');if(r)location.hash='s'+r.dataset.c};
 $('#more').onclick=()=>{shown+=50;drawTable()};
 $('#tobt').onclick=()=>{location.hash='backtest'};
 $('#copy').onclick=()=>{navigator.clipboard.writeText(LIST.map(r=>r.code).join(',')).then(()=>toast(`已複製 ${LIST.length} 個代號`),()=>toast('瀏覽器不允許複製'))};
 $('#csv').onclick=async()=>{const ks=Object.keys(M).filter(k=>k in ROWS[0]);const q=v=>v===null||v===undefined?'':/[",\n]/.test(v)?`"${String(v).replace(/"/g,'""')}"`:v;
  const t='\ufeff'+[['代號','名稱','市場','產業','總分',...FAC.map(f=>f[1]),...ks.map(k=>M[k].n+(M[k].u?`(${M[k].u})`:''))].join(','),...LIST.map(r=>[r.code,r.name,r.mkt,r.ind,Math.round(r.score),...r.F.map(v=>ok(v)?Math.round(v):''),...ks.map(k=>r[k])].map(q).join(','))].join('\n');
  const fn=`taiwan-screener-${META.asof}.csv`;
  try{if(DL){await DL.save({filename:fn,data:new Blob([t],{type:'text/csv'})});return}}catch(e){toast('沒有存檔');return}
  if(window.claude){toast('這個畫面不能下載，改用「複製代號」');return}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv'}));a.download=fn;a.click()}}

/* ---------- 圖表 ---------- */
const NS='http://www.w3.org/2000/svg';
function nice(lo,hi,n){const s=(hi-lo)/n||1,p=Math.pow(10,Math.floor(Math.log10(s))),m=[1,2,2.5,5,10].find(x=>x*p>=s)*p,o=[];for(let v=Math.ceil(lo/m-1e-9)*m;v<=hi+1e-9*m;v+=m)o.push(Math.abs(v)<m*1e-6?0:v);return o}
const live=new Map();
function chart(el,o){live.set(el,()=>paint(el,o));paint(el,o)}
function paint(el,o){ // o:{h,x,series:[{n,v,c,t:'line'|'bar'|'area'|'fn'}],f,log,zero,lo,hi,tip,lab,xt}
 const W=el.clientWidth;if(!W)return;const H=o.h||230,R=o.r||50,T=10,Bm=22,n=o.x.length,pw=W-R,ph=H-T-Bm;
 let lo=Infinity,hi=-Infinity;o.series.forEach(s=>s.v.forEach(v=>{if(ok(v)){if(v<lo)lo=v;if(v>hi)hi=v}}));if(!isFinite(lo)){el.innerHTML='<p class="mut sm">資料不足，畫不出這張圖</p>';return}
 if(o.zero){lo=Math.min(lo,0);hi=Math.max(hi,0)}if(ok(o.lo))lo=o.lo;if(ok(o.hi))hi=o.hi;const L=o.log?Math.log:v=>v;
 let a=L(lo),b=L(hi);const pad=(b-a||1)*(o.lab?.12:.05);if(!(o.zero&&lo===0)&&!ok(o.lo))a-=pad;if(!(o.zero&&hi===0)&&!ok(o.hi))b+=pad;
 const bars=o.series.some(s=>s.t==='bar'),Y=v=>T+ph*(1-(L(v)-a)/(b-a)),X=i=>bars?(i+.5)/n*pw:n>1?i/(n-1)*(pw-4)+2:pw/2;
 let tk=o.log?[25,50,75,100,150,200,300,400,600,800,1200,1600,2400,3200].filter(v=>v>=lo*.97&&v<=hi*1.03):nice(o.log?lo:a,o.log?hi:b,4);if(o.log&&tk.length>6)tk=tk.filter((v,i)=>i%2===0);
 const F=o.f||(v=>v.toLocaleString('en-US',{maximumFractionDigits:2}));let g='';
 tk.forEach(v=>{const y=Y(v);if(y<T-2||y>T+ph+2)return;g+=`<line x1="0" x2="${pw}" y1="${y}" y2="${y}" stroke="var(${v===0?'--grey':'--hair'})"/><text x="${pw+7}" y="${y+4}">${F(v)}</text>`});
 const mx=Math.max(2,Math.floor(pw/80)),st=Math.max(1,Math.ceil(n/mx));let lastx=-99;for(let i=0;i<n;i+=1){const t=o.xt?o.xt(o.x[i],i):i%st===0?o.x[i]:null;if(t===null||t===undefined)continue;const x=X(i);if(x-lastx<62||x>pw-16)continue;lastx=x;g+=`<text x="${Math.max(x,16)}" y="${H-5}" text-anchor="middle">${esc(t)}</text>`}
 const nb=o.series.filter(s=>s.t==='bar').length;let bi=0;
 o.series.forEach(s=>{const col=s.c||'var(--c1)';
  if(s.t==='bar'){const sl=pw/n,bw=Math.max(1,Math.min(24,(sl*.76-(nb-1)*2)/nb)),off=bi++;s.v.forEach((v,i)=>{if(!ok(v))return;const y0=Y(Math.max(a,Math.min(b,0))),y=Y(v),x=X(i)-(bw*nb+2*(nb-1))/2+off*(bw+2),hh=Math.max(1,Math.abs(y-y0)),r=Math.min(3,bw/3,hh/2);
    g+=`<path d="${v>=0?`M${x},${y0}v${-(hh-r)}q0,${-r} ${r},${-r}h${bw-2*r}q${r},0 ${r},${r}v${hh-r}z`:`M${x},${y0}v${hh-r}q0,${r} ${r},${r}h${bw-2*r}q${r},0 ${r},${-r}v${-(hh-r)}z`}" fill="${typeof col==='function'?col(v,i):col}"/>`;if(o.lab)g+=`<text x="${X(i)}" y="${v>=0?y-6:y+16}" text-anchor="middle" style="fill:var(--ink);font-weight:700;font-size:13px">${o.lab(v,i)}</text>`})}
  else{let d='',pen=0,fi=-1,li=-1;s.v.forEach((v,i)=>{if(ok(v)){d+=(pen?'L':'M')+X(i).toFixed(1)+','+Y(v).toFixed(1);pen=1;if(fi<0)fi=i;li=i}else pen=0});
   if(s.t==='area'&&fi>=0)g+=`<path d="${d}L${X(li)},${Y(Math.max(a,Math.min(b,0)))}L${X(fi)},${Y(Math.max(a,Math.min(b,0)))}z" fill="${col}" opacity=".16"/>`;
   g+=`<path d="${d}" fill="none" stroke="${col}" stroke-width="${s.w||2}" stroke-linejoin="round"${s.dash?` stroke-dasharray="${s.dash}"`:''}/>`}});
 const lg=o.series.length>1&&!o.nolg?`<div class="lg">${o.series.map(s=>`<span><i style="background:${s.c}"></i>${s.n}</span>`).join('')}</div>`:'';
 el.innerHTML=lg+`<div style="position:relative"><svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria||o.series.map(s=>s.n).join('、'))}">${g}<line class="cx" y1="${T}" y2="${T+ph}" stroke="var(--mut)" visibility="hidden"/></svg><div class="tip" hidden></div></div>`;
 const box=el.lastElementChild,sv=$('svg',box),tip=$('.tip',box),cx=$('.cx',box);
 const mv=e=>{const p=(e.clientX-sv.getBoundingClientRect().left);let i=bars?Math.floor(p/pw*n):Math.round((p-2)/(pw-4)*(n-1));i=Math.max(0,Math.min(n-1,i));const x=X(i);cx.setAttribute('x1',x);cx.setAttribute('x2',x);cx.setAttribute('visibility','visible');
  tip.innerHTML=`<b>${esc(o.tx?o.tx(o.x[i],i):o.x[i])}</b>`+o.series.map(s=>ok(s.v[i])?`<br>${s.n} ${(s.f||F)(s.v[i],i)}`:'').join('')+(o.extra?o.extra(i):'');tip.hidden=false;const w=tip.offsetWidth;tip.style.left=Math.max(0,Math.min(W-w,x>W/2?x-w-12:x+12))+'px'};
 sv.onpointermove=mv;sv.onpointerdown=mv;sv.onpointerleave=()=>{tip.hidden=true;cx.setAttribute('visibility','hidden')}}
function redraw(){live.forEach((f,el)=>{if(document.contains(el)&&el.clientWidth)f();else if(!document.contains(el))live.delete(el)})}

/* ---------- 回測 ---------- */
function unb(s,T){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)}
async function loadPanel(){if(PANEL)return PANEL;const p=(await (await fetch('data/panel.json')).json())[0];p.F=FAC.map(f=>unb(p.fac[f[0]],Uint16Array));p.R=unb(p.ret,Int16Array);p.C=unb(p.cap,Uint16Array);p.n=p.codes.length;p.T=p.months.length;return PANEL=p}
function run(p,w,neu,o){ // 每月底以當時資料排名，持有到下個月底
 const n=p.n,T=p.T,ret=[],eq=[],hold=[],turn=[],q=[[],[],[],[],[]],ic=FAC.map(()=>[]),sp=FAC.map(()=>[]);let W=new Map(),ics=[];
 const minc=o.cap;
 for(let t=0;t<T;t++){
  const R=new Float64Array(n),el=new Uint8Array(n);let any=0;
  for(let i=0;i<n;i++){const j=t*n+i,r=p.R[j];R[i]=r===-32768?0:r/5000;const c=p.C[j];el[i]=c>0&&Math.pow(2,c/2000)/100>=minc?1:0}
  let F=p.F.map(a=>{const x=new Float64Array(n);for(let i=0;i<n;i++){const v=a[t*n+i];x[i]=v===65535||!el[i]?NaN:v/100}return x});
  if(neu)F=F.map(a=>neutral(a,p.ind));
  const sc=compose(F,w),id=[];for(let i=0;i<n;i++)if(sc[i]===sc[i])id.push(i);id.sort((a,b)=>sc[b]-sc[a]);
  if(t===0||t%o.freq===0||!W.size){const pick=[],cnt={},lim=o.maxi?Math.max(1,Math.floor(o.n*o.maxi)):1e9;for(const i of id){const g=p.ind[i];if((cnt[g]||0)>=lim)continue;cnt[g]=(cnt[g]||0)+1;pick.push(i);if(pick.length>=o.n)break}
   const NW=new Map(pick.map(i=>[i,1/pick.length]));let tv=0;new Set([...W.keys(),...NW.keys()]).forEach(i=>tv+=Math.abs((NW.get(i)||0)-(W.get(i)||0)));turn.push(tv/2);W=NW;var cost=tv/2*o.cost/100}else{turn.push(0);cost=0}
  hold.push([...W.keys()]);if(t===T-1)break;
  let r=0;W.forEach((v,i)=>r+=v*R[i]);ret.push(r-cost);let s=0;id.forEach(i=>s+=R[i]);eq.push(id.length?s/id.length:0);
  const tot=[...W].reduce((a,[i,v])=>a+v*(1+R[i]),0);W=new Map([...W].map(([i,v])=>[i,v*(1+R[i])/tot]));
  const m=id.length;for(let k=0;k<5;k++){let z=0,c=0;for(let x=Math.floor(m*k/5);x<Math.floor(m*(k+1)/5);x++){z+=R[id[x]];c++}q[4-k].push(c?z/c:0)}
  const rr=(()=>{const x=new Float64Array(n).fill(NaN);id.forEach(i=>x[i]=R[i]);return rankPct(x)})();
  const cor=f=>{let sx=0,sy=0,xx=0,yy=0,xy=0,c=0;const fr=rankPct(Float64Array.from(f,(v,i)=>rr[i]===rr[i]?v:NaN));for(let i=0;i<n;i++)if(fr[i]===fr[i]&&rr[i]===rr[i]){sx+=fr[i];sy+=rr[i];xx+=fr[i]*fr[i];yy+=rr[i]*rr[i];xy+=fr[i]*rr[i];c++}const d=Math.sqrt((xx/c-(sx/c)**2)*(yy/c-(sy/c)**2));return c>50&&d>0?(xy/c-sx/c*sy/c)/d:NaN};
  F.forEach((f,k)=>{ic[k].push(cor(f));const ix=id.filter(i=>f[i]===f[i]).sort((a,b)=>f[b]-f[a]),z=Math.floor(ix.length/5),av=a=>a.reduce((s,i)=>s+R[i],0)/a.length;sp[k].push(z?av(ix.slice(0,z))-av(ix.slice(-z)):NaN)});ics.push(cor(sc))}
 const bm=[];for(let t=0;t<T-1;t++)bm.push(p.tr[t]&&p.tr[t+1]?p.tr[t+1]/p.tr[t]-1:NaN);
 return {ret,eq,bm,hold,turn,q,ic,sp,ics}}
const lastDay=p=>META.asof.slice(6)*1;
function yearsOf(p,a,b){const d=s=>new Date(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8));return (d(p.months[b])-d(p.months[a]))/864e5/365.25}
function stats(r,b,yr){const nav=[1];r.forEach(x=>nav.push(nav[nav.length-1]*(1+x)));let pk=1,dd=0;nav.forEach(v=>{pk=Math.max(pk,v);dd=Math.min(dd,v/pk-1)});const m=r.reduce((a,x)=>a+x,0)/r.length,sd=Math.sqrt(r.reduce((a,x)=>a+(x-m)**2,0)/(r.length-1));
 return {nav,cagr:Math.pow(nav[nav.length-1],1/yr)-1,dd,vol:sd*Math.sqrt(12),sharpe:(m*12-.015)/(sd*Math.sqrt(12)),win:b?r.filter((x,i)=>x>b[i]).length/r.length:null}}
const mean=a=>{const z=a.filter(x=>x===x);return z.reduce((s,x)=>s+x,0)/z.length},sdv=a=>{const z=a.filter(x=>x===x),m=mean(z);return Math.sqrt(z.reduce((s,x)=>s+(x-m)**2,0)/(z.length-1))};
function drawCtl(){const op=(k,a)=>`<select class="sel" id="b_${k}">${a.map(([v,t])=>`<option value="${v}"${+BT[k]===v?' selected':''}>${t}</option>`).join('')}</select>`;
 $('#btc').innerHTML=`<label>策略<select class="sel" id="b_pre">${PRE.map((x,i)=>`<option value="${i}"${S.pre===i?' selected':''}>${x[0]}</option>`).join('')}<option value="-1"${S.pre<0?' selected':''}>自訂權重</option></select></label><label>持股檔數${op('n',[[10,'10 檔'],[20,'20 檔'],[30,'30 檔'],[50,'50 檔']])}</label><label>換股頻率${op('freq',[[1,'每月'],[3,'每季'],[6,'每半年']])}</label><label>市值下限${op('cap',[[0,'不限'],[20,'20 億'],[50,'50 億'],[100,'100 億'],[500,'500 億']])}</label><label>單一產業上限${op('maxi',[[0,'不限'],[.2,'20%'],[.3,'30%'],[.5,'50%']])}</label><label>一買一賣成本${op('cost',[[0,'0%'],[.38,'0.38%（手續費 2.8 折）'],[.585,'0.585%（無折扣）'],[1,'1%（含滑價）']])}</label>
 <div style="flex:1 1 100%" class="sm"><b>權重</b>　${FAC.map((f,i)=>`${f[1]} ${S.w[i]}`).join('　')}　<span class="mut">（${+S.neu?'同產業內':'全市場'}排名，到「選股」頁調整）</span></div>`;
 $$('select',$('#btc')).forEach(s=>s.onchange=()=>{const k=s.id.slice(2);if(k==='pre'){const i=+s.value;S.pre=i;if(i>=0){S.w=PRE[i][1].slice();S.f=PRE[i][2].map(x=>x.slice())}rescore();drawSide();drawTable()}else BT[k]=+s.value;save();drawBT()})}
async function drawBT(){drawCtl();let p;try{p=await loadPanel()}catch(e){$('#bth').textContent='回測資料載入失敗，請重新整理';return}
 const r=run(p,S.w,+S.neu,BT),T=p.T,Y=yearsOf(p,0,T-1),A=stats(r.ret,r.bm,Y),B=stats(r.bm,null,Y),E=stats(r.eq,null,Y),t0=dstr(p.months[0]),t1=dstr(p.months[T-1]);
 const nm=S.pre<0?'自訂權重':PRE[S.pre][0],d=A.cagr-B.cagr;
 $('#bth').textContent=`「${nm}」年化 ${pc(A.cagr)}，${Math.abs(d)<.005?'和大盤差不多':d>0?`比大盤高 ${(d*100).toFixed(1)} 個百分點`:`比大盤低 ${(-d*100).toFixed(1)} 個百分點`}`;
 $('#bts').textContent=`${t0} 到 ${t1}，${T-1} 個月。大盤用含息的加權報酬指數。只套用權重，不套用選股頁的篩選條件。`;
 const to=r.turn.slice(1,-1).reduce((a,b)=>a+b,0)/Y;
 $('#btk').innerHTML=[['年化報酬',pc(A.cagr),`大盤 ${pc(B.cagr)}`],['最大回落',pc(A.dd),`大盤 ${pc(B.dd)}`],['年化波動',(A.vol*100).toFixed(1)+'%',`大盤 ${(B.vol*100).toFixed(1)}%`],['夏普值',A.sharpe.toFixed(2),`大盤 ${B.sharpe.toFixed(2)}`],['贏過大盤的月份',(A.win*100).toFixed(0)+'%',`${T-1} 個月`],['每年換手',(to*100).toFixed(0)+'%',`成本每年約 ${(to*BT.cost).toFixed(1)}%`]].map(x=>`<div><span>${x[0]}</span><b>${x[1]}</b><span>${x[2]}</span></div>`).join('');
 const x=p.months,yt=m=>m.slice(4,6)==='01'?m.slice(0,4):null,f0=v=>Math.round(v).toLocaleString();
 chart($('#bt1'),{h:300,x,log:1,xt:yt,tx:dstr,f:f0,series:[{n:nm,v:A.nav.map(v=>v*100),c:'var(--c1)',w:2.6},{n:'大盤含息',v:B.nav.map(v=>v*100),c:'var(--c2)'},{n:'全體等權',v:E.nav.map(v=>v*100),c:'var(--grey)',w:1.6}]});
 const dd=a=>{let k=0;return a.map(v=>{k=Math.max(k,v);return (v/k-1)*100})};
 chart($('#bt2'),{h:190,x,xt:yt,tx:dstr,zero:1,f:v=>v.toFixed(0)+'%',series:[{n:nm,v:dd(A.nav),c:'var(--c1)',t:'area'},{n:'大盤含息',v:dd(B.nav),c:'var(--c2)'}]});
 const yy={};for(let i=0;i<T-1;i++){const y=x[i+1].slice(0,4);const o=yy[y]=yy[y]||[1,1,1];o[0]*=1+r.ret[i];o[1]*=1+r.bm[i];o[2]*=1+r.eq[i]}
 const ys=Object.keys(yy);$('#yrs').textContent=`${ys.filter(y=>yy[y][0]>yy[y][1]).length} 年贏、${ys.filter(y=>yy[y][0]<=yy[y][1]).length} 年輸`;
 const sg=v=>`<span class="${v>0?'up':'dn'}">${pc(v)}</span>`;
 $('#bty').innerHTML=`<tr><th>年度</th><th>策略</th><th>大盤含息</th><th>差距</th></tr>`+ys.map((y,i)=>`<tr><td>${y}${i===0&&x[0].slice(0,4)===y?'（部分）':''}</td><td>${sg(yy[y][0]-1)}</td><td>${sg(yy[y][1]-1)}</td><td><b>${pc(yy[y][0]-yy[y][1])}</b></td></tr>`).join('');
 drawMC(nm,r.ret,r.bm,x,yt);
 const qa=r.q.map(a=>(stats(a,null,Y).cagr)*100);
 chart($('#bt3'),{h:240,x:['最低分','次低','中間','次高','最高分'],xt:v=>v,zero:1,r:44,f:v=>v.toFixed(0)+'%',lab:v=>v.toFixed(1)+'%',series:[{n:'年化報酬',v:qa,t:'bar',c:'var(--c1)'}]});
 $('#bti').innerHTML='<tr><th>因子</th><th>平均 IC</th><th>正值月份</th><th>高分組減低分組（年）</th><th>近 12 月 IC</th></tr>'+FAC.map((f,k)=>[f[1],r.ic[k],r.sp[k]]).concat([['<b>目前權重合成</b>',r.ics,r.q[4].map((v,i)=>v-r.q[0][i])]]).map(([n,a,s])=>`<tr><td>${n}</td><td><b>${mean(a).toFixed(3)}</b></td><td>${(a.filter(v=>v>0).length/a.filter(v=>v===v).length*100).toFixed(0)}%</td><td>${pc(mean(s)*12)}</td><td>${mean(a.slice(-12)).toFixed(3)}</td></tr>`).join('');
 const h=Math.floor((T-1)/2),hx=[],half=(a,b)=>{const y=yearsOf(p,a,b),s=stats(r.ret.slice(a,b),r.bm.slice(a,b),y),g=stats(r.bm.slice(a,b),null,y);hx.push(s.cagr-g.cagr);return `<tr><td>${mstr(x[a])}–${mstr(x[b])}</td><td>${pc(s.cagr)}</td><td>${pc(g.cagr)}</td><td><b>${pc(s.cagr-g.cagr)}</b></td><td>${pc(s.dd)}</td></tr>`};
 $('#bth2').innerHTML=`<tr><th>期間</th><th>策略年化</th><th>大盤年化</th><th>差距</th><th>最大回落</th></tr>${half(0,h)}${half(h,T-1)}`;
 if(hx[0]>0!==hx[1]>0)$('#bts').innerHTML+=` <b style="color:var(--warn)">要留意：只有${hx[0]>0?'前':'後'}半段贏大盤，${hx[0]>0?'後':'前'}半段每年落後 ${(Math.abs(hx[0]>0?hx[1]:hx[0])*100).toFixed(1)} 個百分點。</b>`;
 const L=r.hold[T-1];$('#bpn').textContent=`${t1} 收盤後的名單，共 ${L.length} 檔。這是規則算出來的結果，不是買進建議`;
 $('#bpl').innerHTML=L.map(i=>{const c=p.codes[i];return IX[c]?`<a class="chip" style="text-decoration:none;color:inherit" href="#s${c}">${c} ${esc(p.names[i])}</a>`:''}).join('');
 $('#btn').innerHTML=['每個月底只用當時已公布的資料排名：營收用到前一個月，本益比、淨值比用交易所當天公布的值，沒有偷看後來的財報。','名單包含後來下市的公司，避免只看到存活下來的贏家。下市後的那個月以 0% 計算，會稍微低估踩雷的損失。',`報酬已還原除權息與減資。假設能用月底收盤價成交，沒有考慮漲停買不到、小型股價差大的問題；市值下限設越低，結果越不真實。`,`樣本只有 ${T-1} 個月。換著權重一直試，總會試出好看的曲線，那是過度配適。先想好理由，再看數字。`,'夏普值以 1.5% 的無風險利率計算。過去績效不代表未來，這個工具不提供投資建議。'].map(s=>`<li>${s}</li>`).join('')}

/* ---------- 壓力測試：區塊拔靴 ---------- */
let EXPO=store.get('expo',1);
function rng(a){return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
function mc(ret,x){const T=ret.length,B=4000,L=3,R=rng(20261228),dd=new Float64Array(B),cols=Array.from({length:T},()=>new Float64Array(B));
 for(let b=0;b<B;b++){let n=1,p=1,m=0,s=0;for(let t=0;t<T;t++){if(t%L===0)s=Math.floor(R()*T);n*=1+ret[(s+t%L)%T]*x;if(n>p)p=n;if(n/p-1<m)m=n/p-1;cols[t][b]=n}dd[b]=m}
 dd.sort();const end=cols[T-1].slice();cols.forEach(c=>c.sort());const q=(a,f)=>a[Math.floor((B-1)*f)];
 return {med:q(dd,.5),bad:q(dd,.05),p30:dd.filter(v=>v<-.3).length/B,loss:end.filter(v=>v<1).length/B,f:[.05,.5,.95].map(f=>[100].concat(cols.map(c=>q(c,f)*100)))}}
function drawMC(nm,ret,bm,x,yt){const A=mc(ret,EXPO),B=mc(bm,EXPO);let k=1,m=0,n=1;ret.forEach(v=>{n*=1+v*EXPO;k=Math.max(k,n);m=Math.min(m,n/k-1)});
 $('#mch').textContent=`壓力測試：歷史上最多跌 ${(-m*100).toFixed(0)}%，運氣差的話可能跌 ${(-A.bad*100).toFixed(0)}%`;
 $('#mcx').innerHTML=[[1,'全部投入'],[.75,'投入 75%'],[.5,'投入一半']].map(([v,t])=>`<button data-v="${v}" class="${EXPO===v?'on':''}">${t}</button>`).join('');
 $('#mcx').onclick=e=>{if(e.target.dataset.v){EXPO=+e.target.dataset.v;store.set('expo',EXPO);drawMC(nm,ret,bm,x,yt)}};
 $('#mck').innerHTML=[['一般情況最深跌幅',pc(A.med,0),pc(B.med,0)],['最差 5% 的跌幅',pc(A.bad,0),pc(B.bad,0)],['中途跌破 30% 的機率',(A.p30*100).toFixed(0)+'%',(B.p30*100).toFixed(0)+'%'],['期末還在虧錢的機率',(A.loss*100).toFixed(0)+'%',(B.loss*100).toFixed(0)+'%']].map(v=>`<div><span>${v[0]}</span><b>${v[1]}</b><span>大盤 ${v[2]}</span></div>`).join('');
 chart($('#mcc'),{h:250,x,log:1,xt:yt,tx:(d,i)=>`第 ${i} 個月`,f:v=>Math.round(v).toLocaleString(),series:[{n:'運氣好（前 5%）',v:A.f[2],c:'var(--c3)',w:1.8},{n:'一般',v:A.f[1],c:'var(--c1)',w:2.6},{n:'運氣差（後 5%）',v:A.f[0],c:'var(--c2)',w:1.8}]})}

/* ---------- 市場 ---------- */
let TMP=store.get('tmp','chg'),TMS=store.get('tms','amt'),MKS=['r1m',false];
function squar(items,x,y,w,h,out){ // items:[{v}]，已由大到小
 let tot=items.reduce((a,i)=>a+i.v,0);let i=0;const k=w*h/tot;
 while(i<items.length){const s=Math.min(w,h);let row=[],sum=0,best=Infinity;
  while(i<items.length){const v=items[i].v*k,ns=sum+v,mx=Math.max(v,row.length?row[0].v*k:v),mn=Math.min(v,row.length?row[row.length-1].v*k:v),r=Math.max(s*s*mx/(ns*ns),ns*ns/(s*s*mn));if(r>best)break;best=r;row.push(items[i]);sum=ns;i++}
  const t=sum/s;let o=0;row.forEach(q=>{const l=q.v*k/t;out.push(w>=h?{q,x,y:y+o,w:t,h:l}:{q,x:x+o,y,w:l,h:t});o+=l});if(w>=h){x+=t;w-=t}else{y+=t;h-=t}}}
function tcol(v,mx){if(!ok(v))return '#7a828e';const t=Math.min(1,Math.abs(v)/mx),a=v>=0?[[122,130,142],[200,24,36]]:[[122,130,142],[0,118,62]];return `rgb(${a[0].map((c,i)=>Math.round(c+(a[1][i]-c)*Math.pow(t,.6))).join()})`}
function drawTM(){const el=$('#tm'),W=el.clientWidth,H=el.clientHeight;if(!W)return;const mx={chg:4,r1w:9,r1m:18,r3m:40}[TMP],g={};
 ROWS.forEach(r=>{const v=r[TMS];if(ok(v)&&v>0)(g[r.ind]=g[r.ind]||[]).push({r,v})});
 const G=Object.entries(g).map(([n,a])=>{a.sort((p,q)=>q.v-p.v);const top=a.slice(0,W<640?9:22);return {n,a:top,v:a.reduce((s,i)=>s+i.v,0)}}).sort((a,b)=>b.v-a.v).slice(0,W<640?10:18);
 G.forEach(q=>q.v=Math.pow(q.v,.72));G.sort((a,b)=>b.v-a.v);
 const o=[];squar(G,0,0,W,H,o);let h='';
 o.forEach(b=>{if(b.w<8||b.h<26)return;h+=`<span style="left:${b.x}px;top:${b.y}px;width:${b.w}px">${b.q.n}</span>`;const s=[];squar(b.q.a.map(i=>({r:i.r,v:Math.pow(i.v,.72)})),b.x,b.y+18,b.w-2,b.h-20,s);
  s.forEach(c=>{const r=c.q.r;if(c.w<3||c.h<3)return;const v=r[TMP],nl=[...r.name].reduce((a,ch)=>a+(ch.charCodeAt(0)>255?1:.62),0),fs=Math.min(19,(c.w-4)/Math.max(nl,3.2),(c.h-2)/2.4);h+=`<button data-c="${r.code}" title="${r.code} ${esc(r.name)} ${ok(v)?(v>0?'+':'')+v.toFixed(1)+'%':''}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;background:${tcol(v,mx)};font-size:${Math.max(9,fs)}px;white-space:nowrap">${fs>=9.5?`${esc(r.name)}<br>${ok(v)?(v>0?'+':'')+v.toFixed(1)+'%':''}`:''}</button>`})});el.innerHTML=h}
function drawMarket(){const b=META.breadth,l=b[b.length-1],x=b.map(r=>r[0]);const xm=(d,i)=>i&&x[i-1].slice(4,6)!==d.slice(4,6)?+d.slice(4,6)+' 月':null;
 $('#mkh').textContent=`${dstr(l[0])}：${l[5]} 檔上漲、${l[6]} 檔下跌，${ok(l[3])?l[3].toFixed(0)+'% 的股票站在季線之上':''}`;
 chart($('#mk1'),{h:230,x,xt:xm,tx:dstr,r:56,f:v=>Math.round(v).toLocaleString(),series:[{n:'加權指數',v:b.map(r=>r[1]),c:'var(--c1)',t:'line'}]});
 chart($('#mk2'),{h:208,x,xt:xm,tx:dstr,lo:0,hi:100,f:v=>v.toFixed(0)+'%',series:[{n:'月線以上',v:b.map(r=>r[2]),c:'var(--c1)'},{n:'季線以上',v:b.map(r=>r[3]),c:'var(--c2)'},{n:'半年線以上',v:b.map(r=>r[4]),c:'var(--c3)'}]});
 $('#tmp').innerHTML=[['chg','今日'],['r1w','1 週'],['r1m','1 月'],['r3m','3 月']].map(([k,n])=>`<button data-k="${k}" class="${TMP===k?'on':''}">${n}</button>`).join('');
 $('#tms').innerHTML=[['amt','面積看成交值'],['cap','面積看市值']].map(([k,n])=>`<button data-k="${k}" class="${TMS===k?'on':''}">${n}</button>`).join('');
 $('#tmp').onclick=e=>{if(e.target.dataset.k){TMP=e.target.dataset.k;store.set('tmp',TMP);drawMarket()}};$('#tms').onclick=e=>{if(e.target.dataset.k){TMS=e.target.dataset.k;store.set('tms',TMS);drawMarket()}};
 $('#tm').onclick=e=>{const c=e.target.closest('[data-c]');if(c)location.hash='s'+c.dataset.c};drawTM();
 const med=(a,k)=>{const v=a.map(r=>r[k]).filter(ok).sort((p,q)=>p-q);return v.length?v[Math.floor(v.length/2)]:null},g={};ROWS.forEach(r=>(g[r.ind]=g[r.ind]||[]).push(r));
 const cs=[['r1w','1 週'],['r1m','1 月'],['r3m','3 月'],['r12m','12 月'],['above','站上季線'],['rev3','近 3 月營收年增'],['pe','本益比'],['pepct','本益比位階'],['dy','殖利率'],['f20','外資 20 日'],['n','檔數']];
 const T=Object.entries(g).map(([n,a])=>{const o={ind:n,n:a.length,above:a.filter(r=>r.b60>0).length/a.length*100};cs.forEach(([k])=>{if(!(k in o))o[k]=med(a,k)});return o}).filter(o=>o.n>=3).sort((a,b)=>((a[MKS[0]]??-1e9)-(b[MKS[0]]??-1e9))*(MKS[1]?1:-1));
 $('#mki').innerHTML=`<thead><tr><th class="name">產業</th>${cs.map(([k,n])=>`<th><button data-s="${k}" class="${MKS[0]===k?'on':''}">${n}</button></th>`).join('')}</tr></thead><tbody>${T.map(o=>`<tr data-i="${o.ind}"><td class="name"><b>${o.ind}</b></td>${cs.map(([k])=>`<td>${k==='n'?o.n:k==='above'?o.above.toFixed(0)+'%':cell(k,o[k])+(M[k].u==='%'&&ok(o[k])?'%':'')}</td>`).join('')}</tr>`).join('')}</tbody>`;
 $('#mki').onclick=e=>{const s=e.target.closest('[data-s]');if(s){MKS=[s.dataset.s,MKS[0]===s.dataset.s?!MKS[1]:false];drawMarket();return}const r=e.target.closest('tr[data-i]');if(r){S.ind=r.dataset.i;S.f=[];S.pre=-1;refresh();location.hash='screen'}}}

/* ---------- 趨勢 ---------- */
let TR=Object.assign({m:'up',d:3,q:{hot:1},s:['st',true]},store.get('trend',{}));
const TQ=[['hot','排除冷門股','成交量 100 張以上、股價 10 元以上',r=>r.lot>=100&&r.close>=10],['b60','站上季線','股價高於 60 日均線',r=>r.b60>0],['f','外資買超','近 5 日合計買超',r=>r.f5>0],['t','投信買超','近 5 日合計買超',r=>r.t5>0],['rev','營收成長','近 3 月營收年增為正',r=>r.rev3>0],['sc','總分 70 以上','依選股頁目前的權重',r=>r.score>=70],['mo','動能 70 以上','近 12 月與近 6 月報酬在前三成',r=>r.F[3]>=70],['gr','成長 70 以上','營收成長在前三成',r=>r.F[1]>=70],['qu','品質 70 以上','獲利能力在前三成',r=>r.F[2]>=70],['lv','低波動 70 以上','波動最小的三成',r=>r.F[5]>=70],['up','季線上揚','60 日均線比 5 天前高',r=>r.m60>0]];
const CN={sc:'總分 70 以上',mo:'動能 70 以上',gr:'成長 70 以上',qu:'品質 70 以上',lv:'低波動 70 以上',f:'外資近 5 日買超',t:'投信近 5 日買超',ft:'外資和投信都買超',up:'季線上揚',b60:'站上季線',vol:'轉多當天量增 2 倍'};
const cwait=c=>/^(f|t|ft)$/.test(c[0])&&!(META.tdays>=120),win=a=>(a||[]).filter(v=>v>0).length;
// 判定：0 有幫助、1 幫助小、2 時好時壞、3 最近失效、4 沒差別、5 待驗證
function cjudge(c){if(cwait(c))return 5;const[a,b]=[c[9]||[],c[10]||[]];if(![c[2],c[3],c[7],c[8]].every(ok)||c[2]-c[3]<.5||c[7]-c[8]<.5)return 4;if(ok(a[3])&&ok(b[3])&&a[3]<=0&&b[3]<=0)return 3;if(win(a)<3||win(b)<3)return 2;return c[4]>0&&c[5]>0?0:1}
const CJ=['有幫助','幫助小','時好時壞','最近失效','沒差別','待驗證'],cgood=c=>cjudge(c)===0;
function condOK(){const o={};(META.cond||[]).forEach(c=>o[c[0]]=cgood(c));return o}
function drawTrend(){const base=ROWS.filter(r=>ok(r.st)&&TQ.every(q=>!TR.q[q[0]]||q[3](r))),hit=r=>TR.m==='up'?r.st>0&&r.st<=TR.d:TR.m==='dn'?r.st<0&&-r.st<=TR.d:r.st>TR.d;
 const l=base.filter(hit),[k,a]=TR.s,v=r=>k==='score'?r.score:k==='st'?Math.abs(r.st):r[k];l.sort((x,y)=>{const p=v(x),q=v(y);if(!ok(p))return ok(q)?1:0;if(!ok(q))return -1;return (p-q)*(a?1:-1)||y.score-x.score});
 const liq=ROWS.filter(r=>ok(r.st)&&TQ[0][3](r)),up=liq.filter(r=>r.st>0).length;
 $('#trh').textContent=TR.m==='up'?`近 ${TR.d} 日有 ${l.length} 檔由空轉多`:TR.m==='dn'?`近 ${TR.d} 日有 ${l.length} 檔由多轉空`:`${l.length} 檔已在多方超過 ${TR.d} 天`;
 $('#trs').textContent=`全市場目前 ${up} 檔在多方、${liq.length-up} 檔在空方（不計冷門股）`;
 $('#trm').innerHTML=[['up','剛轉多'],['dn','剛轉空'],['in','持續多方']].map(([x,t])=>`<button data-v="${x}" class="${TR.m===x?'on':''}">${t}</button>`).join('');
 $('#trd').innerHTML=[1,3,5,10].map(x=>`<button data-v="${x}" class="${TR.d===x?'on':''}">${TR.m==='in'?'超過 '+x+' 天':x===1?'當天':x+' 日內'}</button>`).join('');
 const good=condOK(),ch=q=>`<button class="chip${TR.q[q[0]]?' on':''}" data-q="${q[0]}" title="${q[2]}" aria-pressed="${!!TR.q[q[0]]}">${q[1]}</button>`,G1=TQ.filter(q=>q[0]==='hot'||good[q[0]]),G2=TQ.filter(q=>q[0]!=='hot'&&!good[q[0]]),on=G2.filter(q=>TR.q[q[0]]).length;
 $('#trq').innerHTML=`<div class="trc"><span class="sm trl">建議用</span>${G1.map(ch).join('')}<button class="chip" data-more="1" aria-expanded="${!!TR.more}">${TR.more?'收起':'更多條件'}${on&&!TR.more?`（已開 ${on} 個）`:''}</button></div>`+(TR.more?`<div class="trc"><span class="sm trl">當參考</span>${G2.map(ch).join('')}</div>`:'');
 const cs=[['close','股價'],['chg','漲跌 %'],['fst','外資買賣（天）'],['tst','投信買賣（天）'],['std','距趨勢線 %'],['b60','季線乖離 %'],['rev3','近 3 月營收年增 %'],['rs','相對強度']],h=(x,t,tt)=>`<th title="${tt||(M[x]?M[x].t:'')}"><button data-s="${x}" class="${k===x?'on':''}">${t}${k===x?(a?' ↑':' ↓'):''}</button></th>`;
 $('#trt').innerHTML=l.length?`<thead><tr><th class="name">股票</th>${h('st','訊號')}<th>走勢</th>${cs.map(c=>h(...c)).join('')}${h('score','總分','六因子加權後的全市場百分位')}</tr></thead><tbody>${l.slice(0,200).map(r=>`<tr data-c="${r.code}"><td class="name nm">${star(r.code)}<span>${r.code}</span><b>${esc(r.name)}</b>${tags(r)}</td><td><span class="sg ${r.st>0?'u':'d'}">${r.st>0?'多':'空'} 第 ${Math.abs(r.st)} 天</span></td><td>${spark(r.spark,r.r3m>=0)}</td>${cs.map(([c])=>`<td>${cell(c,r[c])}</td>`).join('')}<td><span class="tot">${ok(r.score)?Math.round(r.score):'–'}</span></td></tr>`).join('')}</tbody>`:'<tbody><tr><td class="empty">目前沒有符合的股票。放寬天數，或關掉一個條件試試。</td></tr></tbody>';
 const G={all:'所有轉多訊號',up:'轉多時在季線上',dn:'轉多時在季線下'},sg=META.sig||[],m=sg.find(x=>x[0]===20&&x[1]==='all');
 if(m&&m[2]){const e=m[3]-m[4];$('#sgh').textContent=`過去一年，轉多後 20 天平均${Math.abs(e)<.5?'和全體股票差不多':e>0?`比全體多 ${e.toFixed(1)} 個百分點`:`比全體少 ${(-e).toFixed(1)} 個百分點`}`;
  $('#sgt').innerHTML='<tr><th>訊號</th><th>持有</th><th>次數</th><th>平均報酬</th><th>同期全體</th><th>差距</th><th>賺錢比例</th></tr>'+['all','up','dn'].map(g=>sg.filter(x=>x[1]===g&&x[2]).map((x,i)=>`<tr><td>${i?'':'<b>'+G[g]+'</b>'}</td><td>${x[0]} 天</td><td>${x[2].toLocaleString()}</td><td>${pc(x[3]/100)}</td><td>${pc(x[4]/100)}</td><td><b class="${x[3]>x[4]?'up':x[3]<x[4]?'dn':''}">${(x[3]-x[4]>0?'+':'')+(x[3]-x[4]).toFixed(1)}</b></td><td>${x[6]}%</td></tr>`).join('')).join('')}
 const cd=(META.cond||[]).slice().sort((x,y)=>cjudge(x)-cjudge(y)||(y[7]-y[8])-(x[7]-x[8])),z=v=>ok(v)?`${v>0?'+':''}${v.toFixed(1)}`:'–',gn=cd.filter(cgood).map(c=>CN[c[0]].replace(' 70 以上',''));
 const mk=a=>`<span class="sq" role="img" aria-label="四段中有 ${win(a)} 段較好">${[0,1,2,3].map(i=>{const v=(a||[])[i];return ok(v)?`<i class="${v>0?'y':'n'}">${v>0?'✓':'✕'}</i>`:'<i>–</i>'}).join('')}</span>`;
 $('#cdh').textContent=gn.length?`比較可靠的條件：${gn.join('、')}`:'過去一年沒有哪個條件夠可靠';
 $('#cdt').innerHTML='<tr><th>條件</th><th>判定</th><th>抱 20 天</th><th>抱 60 天</th></tr>'+cd.map(c=>{const j=cjudge(c);return `<tr><td>${CN[c[0]]}</td><td>${j?`<span class="mut">${CJ[j]}</span>`:`<b style="color:var(--acc)">${CJ[0]}</b>`}</td><td>${j===5?'–':mk(c[9])}</td><td>${j===5?'–':mk(c[10])}</td></tr>`}).join('');
 $('#cdn').innerHTML='<tr><th>條件</th><th>20 天<br>符合</th><th>20 天<br>不符合</th><th>60 天<br>符合</th><th>60 天<br>不符合</th><th>次數</th></tr>'+cd.filter(c=>!cwait(c)).map(c=>`<tr><td>${CN[c[0]]}</td>${[2,3,7,8].map(i=>`<td>${z(c[i])}</td>`).join('')}<td>${c[1].toLocaleString()}</td></tr>`).join('');
 store.set('trend',TR)}
function bindTrend(){$('#trm').onclick=e=>{const v=e.target.dataset.v;if(v){TR.m=v;TR.s=['st',true];drawTrend()}};$('#trd').onclick=e=>{const v=e.target.dataset.v;if(v){TR.d=+v;drawTrend()}};$('#trq').onclick=e=>{if(e.target.dataset.more){TR.more=TR.more?0:1;drawTrend();return}const v=e.target.dataset.q;if(v){TR.q[v]=TR.q[v]?0:1;drawTrend()}};
 $('#trt').onclick=e=>{const s=e.target.closest('[data-s]');if(s){const x=s.dataset.s;TR.s=[x,TR.s[0]===x?!TR.s[1]:x==='st'||x==='std'];drawTrend();return}if(e.target.closest('[data-star]'))return;const t=e.target.closest('tr[data-c]');if(t)location.hash='s'+t.dataset.c}}

/* ---------- 自選比較 ---------- */
function drawWatch(){const L=WL.map(c=>IX[c]).filter(Boolean);
 if(!L.length){$('#pf').innerHTML='';$('#wt').innerHTML=`<div class="empty"><p>還沒有自選股。</p><button class="btn p" id="seed">加入目前總分前 5 名來看看</button></div>`;$('#seed').onclick=()=>{WL=LIST.slice(0,5).map(r=>r.code);save();drawWatch()};return}
 const row=(k,n,f,dir)=>{const v=L.map(f),z=v.filter(ok);let best=null;if(dir&&z.length>1&&!['bull','kdx','macdx'].includes(k)&&Math.max(...z)>Math.min(...z))best=dir>0?Math.max(...z):Math.min(...z);return `<tr><td class="name">${n}</td>${v.map(x=>`<td>${x===best&&ok(x)?'<b style="border-bottom:3px solid var(--acc)">':''}${k?cell(k,x):ok(x)?Math.round(x):'–'}${x===best&&ok(x)?'</b>':''}</td>`).join('')}</tr>`};
 drawPort();$('#wt').innerHTML=`<h3>逐項比較</h3><p class="mut sm">藍底線是這一列最好的數字。</p><div class="scroll"><table class="grid" style="width:auto;min-width:min(100%,560px)"><thead><tr><th class="name">指標</th>${L.map(r=>`<th><a href="#s${r.code}" style="color:inherit;text-decoration:none"><b style="font-size:15px">${esc(r.name)}</b><br><span class="mut">${r.code}</span></a>${star(r.code)}</th>`).join('')}</tr></thead><tbody>${row('close','股價',r=>r.close)}${row('chg','漲跌 %',r=>r.chg)}${row(null,'<b>總分</b>',r=>r.score,1)}${FAC.map((f,i)=>row(null,f[1],r=>r.F[i],1)).join('')}${CATS.map(([c,o])=>`<tr><td class="name" colspan="${L.length+1}" style="padding-top:18px"><b>${c}</b></td></tr>`+Object.keys(o).map(k=>row(k,`${M[k].n}${M[k].u?` <span class="mut">${M[k].u}</span>`:''}`,r=>r[k],M[k].dir)).join('')).join('')}</tbody></table></div>`}

/* ---------- 個股 ---------- */
const CH={};async function detail(c){const k=String(+c%100).padStart(2,'0');if(!CH[k])CH[k]=fetch(`data/s/${k}.json`).then(r=>{if(!r.ok)throw 0;return r.json()}).catch(e=>{delete CH[k];throw e});return (await CH[k]).find(r=>r.c===c)}
const FT=['近四季有賺錢','營業現金流為正','資產報酬率比去年高','營業現金流大於淨利','長期負債比率沒有上升','流動比率比去年好','沒有明顯增加股本','毛利率比去年高','資產周轉率比去年高'];
function proscons(r){const P=[],C=[],p=(k,c,t)=>{if(ok(r[k])&&c(r[k]))P.push(t(r[k]))},n=(k,c,t)=>{if(ok(r[k])&&c(r[k]))C.push(t(r[k]))};
 if(/D/.test(r.flag))C.push('目前是處置股，撮合時間拉長，交易受限');if(/C/.test(r.flag))C.push('列為變更交易方法或分盤交易股票');
 p('st',v=>v>0&&v<=5,v=>`趨勢線轉多第 ${v} 天`);n('st',v=>v<0&&v>=-5,v=>`趨勢線轉空第 ${-v} 天`);p('revh',v=>v>=12,v=>`月營收創 ${v>=71?'6 年以上':v+' 個月'}新高`);p('revs',v=>v>=6,v=>`營收連續 ${v} 個月年增`);p('roe',v=>v>=15,v=>`ROE（股東權益報酬率）${v}%`);p('fs',v=>v>=7,v=>`F 分數 ${v} 分，財務體質偏強`);p('cfq',v=>v>=100,v=>`營業現金流是淨利的 ${v}%，獲利收得到現金`);p('omc',v=>v>=2,v=>`營益率比去年同季高 ${v} 個百分點`);p('pepct',v=>v<=20,v=>`本益比位於自己近五年的低檔（第 ${v} 百分位）`);p('dy',v=>v>=5,v=>`殖利率 ${v}%`);p('divy',v=>v>=7,v=>`連續 ${v} 年配息`);p('rs',v=>v>=85,v=>`股價表現勝過 ${v}% 的股票`);p('hi52',v=>v>=-3,()=>`股價在一年高點附近`);p('t20',v=>v>=1,v=>`投信 20 日買超占股本 ${v.toFixed(1)}%`);p('f20',v=>v>=1,v=>`外資 20 日買超占股本 ${v.toFixed(1)}%`);
 n('eps',v=>v<0,v=>`近四季虧損，每股 ${v} 元`);n('rev3',v=>v<=-10,v=>`近 3 月營收年減 ${-v}%`);n('omc',v=>v<=-3,v=>`營益率比去年同季低 ${-v} 個百分點`);n('fs',v=>v<=3,v=>`F 分數只有 ${v} 分，財務體質偏弱`);n('zs',v=>v<4.35,v=>`Z″ 分數 ${v}，落在財務壓力區`);n('cfq',v=>v<50,v=>`營業現金流只有淨利的 ${v}%`);n('pepct',v=>v>=90,v=>`本益比位於自己近五年的高檔（第 ${v} 百分位）`);n('pay',v=>v>100,v=>`配息率 ${v}%，配得比賺得多`);if(r.ind!=='金融保險')n('debt',v=>v>=70,v=>`負債比 ${v}%`);n('cur',v=>v<100,v=>`流動比率 ${v}%，短期償債較吃緊`);n('pld',v=>v>=30,v=>`董監質押比率 ${v}%`);n('rsi',v=>v>=80,v=>`RSI ${v}，短線過熱`);n('b60',v=>v<=-15,v=>`股價低於季線 ${-v}%`);n('b20',v=>v>=20,v=>`股價高出月線 ${v}%`);n('mgc',v=>v>=30,v=>`融資 20 日增加 ${v}%`);n('f20',v=>v<=-1,v=>`外資 20 日賣超占股本 ${(-v).toFixed(1)}%`);n('amt',v=>v<.05,()=>`每天平均成交不到 500 萬元，流動性低`);n('vol',v=>v>=70,v=>`年化波動 ${v}%`);
 return [P,C]}
let KT=store.get('kt',1),KR=store.get('kr',120),KI=store.get('ki','KD'),RV='pe';
function strend(p,h,l){const n=p.length,L=Array(n).fill(null),D=Array(n).fill(0);if(n<20)return {L,D};let a=0,u,w,d=1;const tr=i=>i?Math.max(h[i]-l[i],Math.abs(h[i]-p[i-1]),Math.abs(l[i]-p[i-1])):h[0]-l[0];for(let i=0;i<10;i++)a+=tr(i)/10;
 for(let i=9;i<n;i++){if(i>9)a+=(tr(i)-a)/10;const m=(h[i]+l[i])/2,U=m+3*a,W=m-3*a;if(i===9){u=U;w=W}else{if(U<u||p[i-1]>u)u=U;if(W>w||p[i-1]<w)w=W;d=d<0?(p[i]>u?1:-1):(p[i]<w?-1:1)}D[i]=d;L[i]=d>0?w:u}return {L,D}}
const SM=(a,w)=>{const o=Array(a.length).fill(null);let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(i>=w)s-=a[i-w];if(i>=w-1)o[i]=s/w}return o},EM=(a,n)=>{const o=[];let e=a[0];const k=2/(n+1);a.forEach(v=>{e=e+(v-e)*k;o.push(e)});return o};
function ind(d){if(d.I)return d.I;const p=d.p.map(v=>v/100),h=d.h.map(v=>v/100),l=d.l.map(v=>v/100);let K=[],D=[],k=50,q=50;p.forEach((v,i)=>{if(i>=8){const hh=Math.max(...h.slice(i-8,i+1)),ll=Math.min(...l.slice(i-8,i+1));k=k*2/3+(hh>ll?(v-ll)/(hh-ll)*100:50)/3;q=q*2/3+k/3}K.push(i>=8?k:null);D.push(i>=8?q:null)});
 const a=EM(p,12),b=EM(p,26),dif=a.map((v,i)=>v-b[i]),dea=EM(dif,9),osc=dif.map((v,i)=>v-dea[i]);let u=0,w=0;const rs=p.map((v,i)=>{const c=i?v-p[i-1]:0;u+=(Math.max(c,0)-u)/14;w+=(Math.max(-c,0)-w)/14;return i>=14&&u+w>0?100*u/(u+w):null});
 return d.I={T:strend(p,h,l),p,h,l,o:d.o.map(v=>v/100),K,D,dif,dea,osc,rs,m20:SM(p,20),m60:SM(p,60),m120:SM(p,120)}}
function kline(el,d){const I=ind(d),n=d.p.length,a=Math.max(0,n-KR),N=n-a,W=el.clientWidth;if(!W)return;const R=64,pw=W-R,h1=W<640?230:300,h2=64,h3=100,T=8,H=T+h1+16+h2+16+h3+22,X=i=>(i-a+.5)/N*pw,bw=Math.max(1,pw/N*.68);
 let lo=Infinity,hi=-Infinity;for(let i=a;i<n;i++){lo=Math.min(lo,I.l[i]);hi=Math.max(hi,I.h[i]);[I.m20[i],I.m60[i],I.m120[i],KT?I.T.L[i]:null].forEach(v=>{if(ok(v)){lo=Math.min(lo,v);hi=Math.max(hi,v)}})}const pd=(hi-lo)*.04;lo-=pd;hi+=pd;
 const Y=v=>T+h1*(1-(v-lo)/(hi-lo)),y2=T+h1+16,y3=y2+h2+16;let g='';nice(lo,hi,5).forEach(v=>g+=`<line x1="0" x2="${pw}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--hair)"/><text x="${pw+6}" y="${Y(v)+4}">${v.toLocaleString('en-US',{maximumFractionDigits:2})}</text>`);
 let mk='';if(KT)for(let i=a;i<n;){const q=I.T.D[i];let j=i;while(j+1<n&&I.T.D[j+1]===q)j++;if(q){const c=q>0?'var(--up)':'var(--dn)';let A='',B='';for(let k=i;k<=j;k++){A+=(k>i?'L':'M')+X(k).toFixed(1)+','+Y(I.T.L[k]).toFixed(1);B='L'+X(k).toFixed(1)+','+Y(I.p[k]).toFixed(1)+B}
   g+=`<path d="${A}${B}z" fill="${c}" opacity=".13"/><path d="${A}" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="6 3"/>`;if(i>a&&I.T.D[i-1]){const x=X(i),y=q>0?Math.min(T+h1-2,Y(I.l[i])+20):Math.max(T+2,Y(I.h[i])-20);mk+=`<path d="M${x-6},${y}h12l-6,${q>0?-10:10}z" fill="${c}"/>`}}i=j+1}
 const mv=Math.max(...d.v.slice(a),1);let U='',D='',up='',dn='',vu='',vd='';
 for(let i=a;i<n;i++){const x=X(i),u=I.p[i]>=I.o[i],y1=Y(Math.max(I.p[i],I.o[i])),yb=Y(Math.min(I.p[i],I.o[i])),w=`M${x.toFixed(1)},${Y(I.h[i]).toFixed(1)}V${Y(I.l[i]).toFixed(1)}`,b=`M${(x-bw/2).toFixed(1)},${y1.toFixed(1)}h${bw.toFixed(1)}v${Math.max(1,yb-y1).toFixed(1)}h${(-bw).toFixed(1)}z`,vh=d.v[i]/mv*h2,vb=`M${(x-bw/2).toFixed(1)},${y2+h2}v${(-vh).toFixed(1)}h${bw.toFixed(1)}v${vh.toFixed(1)}z`;if(u){U+=w;up+=b;vu+=vb}else{D+=w;dn+=b;vd+=vb}}
 g+=`<path d="${U}" stroke="var(--up)"/><path d="${D}" stroke="var(--dn)"/><path d="${up}" fill="var(--up)"/><path d="${dn}" fill="var(--dn)"/><path d="${vu}" fill="var(--up)" opacity=".55"/><path d="${vd}" fill="var(--dn)" opacity=".55"/><text x="${pw+6}" y="${y2+10}">${mv>=10000?(mv/10000).toFixed(1)+' 萬張':mv.toLocaleString()+' 張'}</text>`;
 const ln=(v,c,Yf,w)=>{let s='',pn=0;for(let i=a;i<n;i++)if(ok(v[i])){s+=(pn?'L':'M')+X(i).toFixed(1)+','+Yf(v[i]).toFixed(1);pn=1}return `<path d="${s}" fill="none" stroke="${c}" stroke-width="${w||1.6}"/>`};
 g+=mk+ln(I.m20,'var(--c1)',Y)+ln(I.m60,'var(--c2)',Y)+ln(I.m120,'var(--c3)',Y);
 if(KI==='MACD'){let m=1e-9;for(let i=a;i<n;i++)m=Math.max(m,Math.abs(I.dif[i]),Math.abs(I.dea[i]),Math.abs(I.osc[i]));const Z=v=>y3+h3/2-v/m*h3/2;let bu='',bd='';for(let i=a;i<n;i++){const z=`M${(X(i)-bw/2).toFixed(1)},${Z(0)}V${Z(I.osc[i]).toFixed(1)}h${bw.toFixed(1)}V${Z(0)}z`;I.osc[i]>=0?bu+=z:bd+=z}g+=`<line x1="0" x2="${pw}" y1="${Z(0)}" y2="${Z(0)}" stroke="var(--line)"/><path d="${bu}" fill="var(--up)" opacity=".6"/><path d="${bd}" fill="var(--dn)" opacity=".6"/>`+ln(I.dif,'var(--c1)',Z)+ln(I.dea,'var(--c2)',Z)}
 else{const Z=v=>y3+h3*(1-v/100),rf=KI==='KD'?[20,80]:[30,70];rf.forEach(v=>g+=`<line x1="0" x2="${pw}" y1="${Z(v)}" y2="${Z(v)}" stroke="var(--line)"/><text x="${pw+6}" y="${Z(v)+4}">${v}</text>`);g+=KI==='KD'?ln(I.K,'var(--c1)',Z)+ln(I.D,'var(--c2)',Z):ln(I.rs,'var(--c1)',Z)}
 let lx=-99;for(let i=a+1;i<n;i++){const q=META.D[d.s+i],z=META.D[d.s+i-1];if(q.slice(4,6)!==z.slice(4,6)&&X(i)-lx>52&&X(i)<pw-14){lx=X(i);g+=`<text x="${Math.max(16,X(i))}" y="${H-5}" text-anchor="middle">${+q.slice(4,6)} 月</text>`}}
 const li=(c,t)=>`<span><i style="background:${c}"></i>${t}</span>`,rd=i=>`${dstr(META.D[d.s+i])}　開 ${I.o[i]}　高 ${I.h[i]}　低 ${I.l[i]}　收 <b>${I.p[i]}</b>　量 ${d.v[i].toLocaleString()} 張　`+(KI==='KD'?`K ${ok(I.K[i])?I.K[i].toFixed(0):'–'}　D ${ok(I.D[i])?I.D[i].toFixed(0):'–'}`:KI==='RSI'?`RSI ${ok(I.rs[i])?I.rs[i].toFixed(0):'–'}`:`DIF ${I.dif[i].toFixed(2)}　MACD ${I.dea[i].toFixed(2)}`)+(KT&&I.T.D[i]?(()=>{let k=1;while(i-k>=0&&I.T.D[i-k]===I.T.D[i])k++;return `　<b class="${I.T.D[i]>0?'up':'dn'}">趨勢線 ${I.T.L[i].toFixed(2)}，${I.T.D[i]>0?'多':'空'}方第 ${k} 天</b>`})():'');
 el.innerHTML=`<div class="lg">${li('var(--c1)','20 日')}${li('var(--c2)','60 日')}${li('var(--c3)','120 日均線')}${KT?li('var(--up)','趨勢線：多方')+li('var(--dn)','空方'):''}</div><div class="sm" id="krd" style="min-height:22px">${rd(n-1)}</div><svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="日 K 線圖"><g shape-rendering="auto">${g}</g><line class="cx" y1="${T}" y2="${H-22}" stroke="var(--mut)" visibility="hidden"/></svg>`;
 const sv=$('svg',el),cx=$('.cx',el);const mvf=e=>{const i=Math.max(a,Math.min(n-1,a+Math.floor((e.clientX-sv.getBoundingClientRect().left)/pw*N)));cx.setAttribute('x1',X(i));cx.setAttribute('x2',X(i));cx.setAttribute('visibility','visible');$('#krd').innerHTML=rd(i)};sv.onpointermove=mvf;sv.onpointerdown=mvf;sv.onpointerleave=()=>{cx.setAttribute('visibility','hidden');$('#krd').innerHTML=rd(n-1)}}
function river(el,d){const V=d[RV],P=d.mc,z=V.filter(ok).sort((a,b)=>a-b);if(z.length<24){el.innerHTML='<p class="mut sm">獲利或上市時間不足兩年，畫不出河流圖</p>';return}
 const q=f=>z[Math.floor((z.length-1)*f)],ls=[.1,.3,.5,.7,.9].map(q),base=P.map((p,i)=>ok(p)&&ok(V[i])?p/V[i]:null);
 const al=[.25,.45,.65,.85,1];chart(el,{h:270,x:META.ME,xt:(m,i)=>m.slice(4,6)==='01'?m.slice(0,4):null,tx:mstr,f:v=>v.toLocaleString('en-US',{maximumFractionDigits:v<100?1:0}),series:[...ls.map((m,k)=>({n:`${m.toFixed(RV==='pe'?1:2)} 倍`,v:base.map(b=>b===null?null:b*m),c:`rgba(${css('--heat')},${al[k]})`,w:1.5})),{n:'股價',v:P,c:'var(--ink)',w:2.6}],extra:i=>ok(V[i])?`<br>當時 ${V[i]} 倍`:''})}
async function drawStock(c){const r=IX[c],el=$('#sd');if(!r){el.innerHTML='<div class="empty">找不到這檔股票。可能是 ETF、興櫃，或最近才上市。</div>';return}
 const pr=ROWS.filter(x=>x.ind===r.ind),pk=(k,dir)=>{const v=pr.map(x=>x[k]).filter(ok);if(!ok(r[k])||v.length<5)return null;const b=v.filter(x=>x<r[k]).length,e=v.filter(x=>x===r[k]).length,p=(b+e/2)/v.length*100;return dir<0?100-p:p};
 const [P,C]=proscons(r),rk=ROWS.filter(x=>x.score>r.score).length+1;
 el.innerHTML=`<div class="sh"><div><span class="mut">${r.code}・${r.mkt==='市'?'上市':'上櫃'}・${r.ind}</span><h2>${esc(r.name)} ${star(r.code)}${tags(r)}</h2></div><div><div class="px">${fmt('close',r.close)} <span style="font-size:19px">${cell('chg',r.chg)}%</span></div></div><div class="mut sm">市值 ${fmt('cap',r.cap)} 億・20 日均成交 ${fmt('amt',r.amt)} 億・${dstr(META.asof)} 收盤</div><span style="flex:1"></span><button class="btn" id="bk">回上一頁</button></div>
 <div class="fb"><div style="grid-column:1/-1">總分 <b style="display:inline">${ok(r.score)?Math.round(r.score):'–'}</b>　<span class="mut sm">全市場第 ${rk.toLocaleString()} 名，共 ${ROWS.length.toLocaleString()} 檔。依「選股」頁目前的權重計算</span></div>${FAC.map((f,i)=>`<div><span class="sm" title="${f[2]}">${f[1]}</span><b>${ok(r.F[i])?Math.round(r.F[i]):'–'}</b><i><u style="width:${r.F[i]||0}%"></u></i></div>`).join('')}</div>
 <div class="pc"><div><h3>亮點</h3><ul>${P.slice(0,7).map(t=>`<li>${t}</li>`).join('')||'<li class="mut">沒有觸發任何亮點條件</li>'}</ul></div><div><h3>要留意</h3><ul>${C.slice(0,7).map(t=>`<li>${t}</li>`).join('')||'<li class="mut">沒有觸發任何警示條件</li>'}</ul></div></div>
 <div class="fig"><h3>部位試算</h3><div class="s">先決定最多願意賠多少，再倒推可以買幾股。沒有計入手續費和稅；跳空跌停時，實際損失會比試算的大</div><div id="pz" style="min-height:150px"></div></div>
 <div class="fig"><div class="rh"><h3>日 K 線</h3><div class="seg" id="kr">${[[60,'3 月'],[120,'6 月'],[246,'1 年']].map(([v,t])=>`<button data-v="${v}" class="${KR===v?'on':''}">${t}</button>`).join('')}</div><div class="seg" id="ki">${['KD','MACD','RSI'].map(t=>`<button class="${KI===t?'on':''}">${t}</button>`).join('')}</div><button class="chip${KT?' on':''}" id="kt" aria-pressed="${!!KT}">趨勢線</button><span class="mut sm">還原權息</span></div><div class="ch" id="kl" style="min-height:560px"></div></div>
 <div class="g2">
 <div class="fig"><div class="rh"><h3>估值河流圖</h3><div class="seg" id="rv"><button data-v="pe" class="${RV==='pe'?'on':''}">本益比</button><button data-v="pb" class="${RV==='pb'?'on':''}">淨值比</button></div></div><div class="s">五條線是自己近六年第 10、30、50、70、90 百分位的倍數換算成的股價</div><div class="ch" id="rvc"></div></div>
 <div class="fig"><h3>月營收</h3><div class="s">單位億元；下圖是年增率</div><div class="ch" id="r1"></div><div class="ch" id="r2"></div></div>
 <div class="fig"><h3>單季 EPS</h3><div class="s">單位元，近 8 季</div><div class="ch" id="e1"></div></div>
 <div class="fig"><h3>三率走勢</h3><div class="s">單季，近 8 季</div><div class="ch" id="e2"></div></div>
 <div class="fig"><h3>外資買賣超</h3><div class="s">單位張，近 ${META.td.length} 個交易日</div><div class="ch" id="n1"></div></div>
 <div class="fig"><h3>投信買賣超</h3><div class="s">單位張，近 ${META.td.length} 個交易日</div><div class="ch" id="n2"></div></div></div>
 ${r.fbits?`<div class="fig"><h3>財務體質 F 分數：${r.fs} / 9</h3><div class="s">近四季與前四季比較，資料到 ${META.fin}</div><div class="fsc">${FT.map((t,i)=>`<div>${r.fbits[i]==='1'?'<b style="color:var(--acc)">✓</b>':'<b class="mut">✕</b>'}<span class="${r.fbits[i]==='1'?'':'mut'}">${t}</span></div>`).join('')}</div></div>`:''}
 <div class="fig"><h3>全部指標</h3><div class="s">右邊的長條是在${r.ind}類 ${pr.length} 檔中的位置，越長越好；中性指標只表示高低</div><div class="ig">${CATS.map(([c2,o])=>`<section><table><tr><th style="text-align:left;color:var(--ink);font-size:15px">${c2}</th><th></th><th></th></tr>${Object.keys(o).map(k=>{const p=pk(k,M[k].dir);return `<tr><td title="${M[k].t}">${M[k].n}</td><td>${cell(k,r[k])}${ok(r[k])&&!['bull','kdx','macdx'].includes(k)?unit(k):''}</td><td style="width:66px">${p===null?'':`<span class="pb"><u style="width:${p}%"></u></span>`}</td></tr>`}).join('')}</table></section>`).join('')}</div></div>`;
 $('#bk').onclick=()=>{location.hash=route.last||'screen'};
 let d;try{d=await detail(c)}catch(e){$('#kl').innerHTML='<p class="empty">圖表資料載入失敗，請重新整理。</p>';return}if(!d||location.hash!=='#s'+c)return;
 drawSize(d,r);const K=()=>kline($('#kl'),d);live.set($('#kl'),K);K();
 $('#kt').onclick=e=>{KT=KT?0:1;store.set('kt',KT);e.target.classList.toggle('on',!!KT);e.target.setAttribute('aria-pressed',!!KT);K()};
 $('#kr').onclick=e=>{if(e.target.dataset.v){KR=+e.target.dataset.v;store.set('kr',KR);$$('#kr button').forEach(b=>b.classList.toggle('on',b===e.target));K()}};$('#ki').onclick=e=>{if(e.target.tagName==='BUTTON'){KI=e.target.textContent;store.set('ki',KI);$$('#ki button').forEach(b=>b.classList.toggle('on',b===e.target));K()}};
 river($('#rvc'),d);$('#rv').onclick=e=>{if(e.target.dataset.v){RV=e.target.dataset.v;$$('#rv button').forEach(b=>b.classList.toggle('on',b===e.target));river($('#rvc'),d)}};
 const n=37,rx=META.RM.slice(-n),rr=d.rev.slice(-n).map(v=>ok(v)?v/100:null),o=d.rev.length-n,ry=rx.map((_,i)=>{const p=d.rev[o+i-12],q=d.rev[o+i];return ok(p)&&p>0&&ok(q)?(q/p-1)*100:null}),yx=m=>m.slice(4)==='01'?m.slice(0,4):null;
 chart($('#r1'),{h:150,x:rx,xt:yx,tx:mstr,zero:1,r:60,f:v=>v.toLocaleString('en-US',{maximumFractionDigits:v<10?2:0}),series:[{n:'營收',v:rr,t:'bar',c:'var(--c1)'}]});
 const cl=v=>Math.max(-100,Math.min(200,v));chart($('#r2'),{h:120,x:rx,xt:yx,tx:mstr,zero:1,r:60,f:v=>v.toFixed(0)+'%',series:[{n:'年增率',v:ry.map(v=>ok(v)?cl(v):null),t:'bar',c:v=>v>=0?'var(--up)':'var(--dn)',f:(v,i)=>ry[i].toFixed(1)+'%'}]});
 const qx=META.ql.map(s=>s.slice(2)),mr=k=>d.q[k].map((v,i)=>ok(v)&&d.q.rev[i]>0?v/d.q.rev[i]*100:null),al=x=>x;
 chart($('#e1'),{h:220,x:qx,xt:al,zero:1,f:v=>v.toFixed(Math.abs(v)<10?1:0),lab:v=>v.toFixed(2),series:[{n:'EPS',v:d.q.eps,t:'bar',c:v=>v>=0?'var(--c1)':'var(--dn)',f:v=>v.toFixed(2)}]});
 const sr=[['毛利率','gp','--c1'],['營益率','op','--c2'],['淨利率','ni','--c3']].map(([n,k,c])=>({n,v:mr(k),c:`var(${c})`})).filter(s=>s.v.some(ok));chart($('#e2'),{h:200,x:qx,xt:al,f:v=>v.toFixed(Math.abs(v)<10?1:0)+'%',series:sr});
 const tx=(q,i)=>i%6===0?`${+q.slice(4,6)}/${+q.slice(6)}`:null,ud=v=>v>=0?'var(--up)':'var(--dn)',fi=v=>Math.abs(v)>=1e4?(v/1e4).toFixed(1)+' 萬':Math.round(v).toLocaleString();
 [['#n1','外資','nf'],['#n2','投信','nt']].forEach(([s,n,k])=>chart($(s),{h:170,x:META.td,xt:tx,tx:dstr,zero:1,r:62,f:fi,series:[{n,v:d[k],t:'bar',c:ud,f:v=>v.toLocaleString()+' 張'}]}))}

/* ---------- 部位試算 ---------- */
let PZ=Object.assign({cap:100,risk:1,max:20,mode:'st'},store.get('size',{}));
function drawSize(d,r){const I=ind(d),n=d.p.length-1,px=I.p[n],L=I.T.L[n],long=I.T.D[n]>0;let a=0;for(let i=1;i<=n;i++){const t=Math.max(I.h[i]-I.l[i],Math.abs(I.h[i]-I.p[i-1]),Math.abs(I.l[i]-I.p[i-1]));a+=(t-a)/(i<14?i:14)}
 const opt={st:long?+L.toFixed(2):null,atr:+Math.max(px-2*a,.01).toFixed(2),me:PZ['s'+r.code]||+(px*.9).toFixed(2)};let mode=PZ.mode;if(mode==='st'&&!long)mode='atr';
 $('#pz').innerHTML=`<div class="ctl" style="margin:8px 0 12px"><label>總資金（萬元）<input class="sel" id="z_cap" type="number" inputmode="decimal" min="0" step="any" value="${PZ.cap}"></label><label>一筆最多賠（%）<input class="sel" id="z_risk" type="number" inputmode="decimal" min="0" step="0.1" value="${PZ.risk}"></label><label>單檔上限（%）<input class="sel" id="z_max" type="number" inputmode="decimal" min="0" max="100" step="1" value="${PZ.max}"></label><label>停損用<select class="sel" id="z_mode">${long?`<option value="st"${mode==='st'?' selected':''}>趨勢線 ${opt.st}</option>`:''}<option value="atr"${mode==='atr'?' selected':''}>2 倍 ATR ${opt.atr}</option><option value="me"${mode==='me'?' selected':''}>自己填</option></select></label>${mode==='me'?`<label>停損價<input class="sel" id="z_me" type="number" inputmode="decimal" min="0" step="any" value="${opt.me}"></label>`:''}</div><div id="zo"></div>`;
 const out=()=>{const st=opt[mode],cap=PZ.cap*1e4,gap=px-st,o=$('#zo');if(!(cap>0&&PZ.risk>0&&PZ.max>0)){o.innerHTML='<p class="mut">填上資金和比例就會計算。</p>';return}if(!(gap>0)){o.innerHTML='<p style="color:var(--warn)">停損價要低於目前股價。</p>';return}
  const q1=Math.floor(cap*PZ.risk/100/gap),q2=Math.floor(cap*PZ.max/100/px),q=Math.min(q1,q2),lot=Math.floor(q/1000),odd=q%1000,w=q*px;
  o.innerHTML=q<1?'<p>照這個風險上限，連 1 股都買不了。</p>':`<p style="font-size:19px;margin:0 0 4px"><b>最多 ${q.toLocaleString()} 股</b>${lot?`（${lot} 張${odd?'又 '+odd+' 股':''}）`:''}，約 ${(w/1e4).toFixed(1)} 萬元，占資金 ${(w/cap*100).toFixed(1)}%</p><p>跌到 ${st} 元停損，等於跌 ${(gap/px*100).toFixed(1)}%，大約賠 ${(q*gap/1e4).toFixed(2)} 萬元，占資金 ${(q*gap/cap*100).toFixed(2)}%。${q2<q1?'這次是被「單檔上限」卡住。':''}</p>${w>r.amt*1e8*.02?`<p style="color:var(--warn)">這個金額超過每日平均成交值的 2%，進出可能會影響價格。</p>`:''}`};
 out();$('#z_mode').onchange=e=>{PZ.mode=e.target.value;store.set('size',PZ);drawSize(d,r)};
 [['cap','cap'],['risk','risk'],['max','max']].forEach(([i,k])=>$('#z_'+i).oninput=e=>{PZ[k]=+e.target.value;store.set('size',PZ);out()});if($('#z_me'))$('#z_me').oninput=e=>{opt.me=+e.target.value;PZ['s'+r.code]=opt.me;store.set('size',PZ);out()}}

/* ---------- 組合風險 ---------- */
let AM=store.get('amount',{});
async function drawPort(){const L=WL.map(c=>IX[c]).filter(Boolean).slice(0,30),el=$('#pf');if(L.length<2){el.innerHTML='';return}
 let ds;try{ds=await Promise.all(L.map(r=>detail(r.code)))}catch(e){el.innerHTML='<p class="mut">風險資料載入失敗，請重新整理。</p>';return}if(!$('#v-watch').classList.contains('on'))return;
 const N=META.D.length,ret=ds.map(d=>{const o=Array(N).fill(null);for(let i=1;i<d.p.length;i++)o[d.s+i]=d.p[i]/d.p[i-1]-1;return o}),mk=META.twii.map((v,i,a)=>i&&v&&a[i-1]?v/a[i-1]-1:null),st=Math.max(1,...ds.map(d=>d.s+1)),days=[];for(let i=st;i<N;i++)if(mk[i]!==null&&ret.every(r=>r[i]!==null))days.push(i);
 el.innerHTML=`<h3>組合風險檢查</h3><div class="s">填每檔投入的金額（萬元），看整個組合的風險。用近一年日報酬計算，只能放上市櫃個股</div><div class="scroll"><table class="plain" style="max-width:860px" id="pft"></table></div><div id="pfo"></div>`;
 const amt=r=>AM[r.code]===undefined?10:+AM[r.code]||0;
 $('#pft').innerHTML=`<tr><th>股票</th><th>金額（萬元）</th><th>占資金</th><th>占風險</th><th>Beta</th><th>年化波動</th><th>趨勢線</th></tr>`+L.map((r,i)=>`<tr><td><b>${esc(r.name)}</b> <span class="mut">${r.code}</span></td><td><input class="sel" style="width:96px;text-align:right" type="number" inputmode="decimal" min="0" step="any" data-a="${r.code}" aria-label="${esc(r.name)}金額" value="${amt(r)}"></td><td data-w="${i}"></td><td data-k="${i}"></td><td>${fmt('beta',r.beta)}</td><td>${fmt('vol',r.vol)}%</td><td>${ok(r.st)?`<span class="${r.st>0?'up':'dn'}">${r.st>0?'多':'空'}方 ${Math.abs(r.st)} 天</span>`:'–'}</td></tr>`).join('');
 const calc=()=>{const A=L.map(amt),T=A.reduce((a,b)=>a+b,0),o=$('#pfo');if(!(T>0)||days.length<60){o.innerHTML=`<p class="mut">${T>0?'共同的交易天數太少，還不能計算。':'填上金額就會計算。'}</p>`;return}
  const w=A.map(a=>a/T),P=days.map(t=>w.reduce((s,x,i)=>s+x*ret[i][t],0)),M_=days.map(t=>mk[t]),mean_=a=>a.reduce((s,v)=>s+v,0)/a.length,cov=(a,b)=>{const x=mean_(a),y=mean_(b);return a.reduce((s,v,i)=>s+(v-x)*(b[i]-y),0)/(a.length-1)},vp=cov(P,P),R=ret.map(r=>days.map(t=>r[t])),kc=R.map((r,i)=>w[i]*cov(r,P)/vp);
  const beta=cov(P,M_)/cov(M_,M_),vol=Math.sqrt(vp*244),sd=R.map(r=>Math.sqrt(cov(r,r))),va=[...P].sort((a,b)=>a-b)[Math.floor(P.length*.05)];let n=1,k=1,dd=0;P.forEach(v=>{n*=1+v;k=Math.max(k,n);dd=Math.min(dd,n/k-1)});
  let cs=0,cw=0;for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++)if(w[i]&&w[j]){const z=w[i]*w[j];cs+=z*cov(R[i],R[j])/(sd[i]*sd[j]);cw+=z}const corr=cw?cs/cw:1,g={};L.forEach((r,i)=>g[r.ind]=(g[r.ind]||0)+w[i]);const top=Object.entries(g).sort((a,b)=>b[1]-a[1])[0],hk=kc.indexOf(Math.max(...kc));
  w.forEach((x,i)=>{$(`[data-w="${i}"]`).textContent=(x*100).toFixed(0)+'%';const c=$(`[data-k="${i}"]`);c.innerHTML=`<b style="${kc[i]>.3&&kc[i]>x*1.3?'color:var(--warn)':''}">${(kc[i]*100).toFixed(0)}%</b>`});
  const W=[];if(top[1]>.5)W.push(`${top[0]}占了 ${(top[1]*100).toFixed(0)}%，同一個產業出事會一起跌`);if(kc[hk]>.3&&kc[hk]>w[hk]*1.3)W.push(`${esc(L[hk].name)}只占資金 ${(w[hk]*100).toFixed(0)}%，卻貢獻了 ${(kc[hk]*100).toFixed(0)}% 的風險`);if(corr>.5)W.push(`這些股票走勢很像（平均相關 ${corr.toFixed(2)}），看起來分散，其實沒有`);const act=w.filter(x=>x>0).length;if(act<5)W.push(`只有 ${act} 檔，單一公司出事影響很大`);const dn=L.filter((r,i)=>w[i]&&r.st<0);if(dn.length)W.push(`${dn.map(r=>esc(r.name)).join('、')}目前在趨勢線空方`);const fg=L.filter((r,i)=>w[i]&&/[DC]/.test(r.flag));if(fg.length)W.push(`${fg.map(r=>esc(r.name)).join('、')}是處置或變更交易股`);
  const wan=v=>(v*T).toFixed(1)+' 萬';o.innerHTML=`<div class="kpis" style="margin:20px 0 14px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">${[['Beta',beta.toFixed(2),'大盤漲跌 1%，約跟著動 '+beta.toFixed(1)+'%'],['年化波動',(vol*100).toFixed(0)+'%','越大越顛簸'],['近一年最深跌幅',pc(dd,0),'用現在的比例回推'],['壞日子一天賠',wan(-va),`每 20 天約有 1 天會更糟（${pc(va)}）`],['大盤跌 20% 時',wan(Math.max(beta,0)*.2),'用 Beta 粗估的損失']].map(v=>`<div><span>${v[0]}</span><b>${v[1]}</b><span>${v[2]}</span></div>`).join('')}</div><h3 style="margin-bottom:4px">要留意</h3><ul style="margin:0 0 26px;padding-left:20px">${W.map(t=>`<li style="margin:4px 0">${t}</li>`).join('')||'<li class="mut">沒有觸發警示條件</li>'}</ul>`};
 calc();$('#pft').oninput=e=>{const c=e.target.dataset.a;if(c){AM[c]=e.target.value;store.set('amount',AM);calc()}}}

/* ---------- 說明 ---------- */
function drawMethod(){$('#md').innerHTML=`<h2>分數怎麼算</h2><p>六個因子各自把全體上市櫃公司排名，換成 0 到 100 的百分位，再依權重平均，最後重新排名成總分。總分 90 代表勝過九成的股票。選「和同產業比」時，會先在各產業內排名，避免整批選到同一個便宜的產業。</p>
<div class="scroll"><table class="plain"><tr><th>因子</th><th style="text-align:left">組成（各占一樣比重）</th></tr>${[['價值','盈餘殖利率（本益比倒數）、淨值市價比、現金殖利率'],['成長','近 3 月營收年增率、近 12 月營收年增率、兩者差距'],['品質','隱含股東權益報酬率（淨值比 ÷ 本益比）、一年變化、12 個月穩定度'],['動能','第 2 到 12 個月報酬、第 2 到 6 個月報酬'],['籌碼','外資持股比率 1 個月變化、3 個月變化'],['低波動','近 12 個月月報酬標準差、月底最大回落']].map(x=>`<tr><td><b>${x[0]}</b></td><td style="text-align:left">${x[1]}</td></tr>`).join('')}</table></div>
<p style="margin-top:12px">選股頁的分數和回測用的是同一條公式。投信買賣超、大戶持股、F 分數這些還沒回溯歷史的指標，只放在篩選和個股頁，不進總分，所以回測不會替沒驗證過的東西背書。</p>
<h2>趨勢線怎麼算</h2><p>用標準的 SuperTrend：最高價和最低價的中間值，上下各加減 3 倍的 10 日平均真實波幅。收盤價突破上方的線就轉多，線改畫在股價下方；收盤價跌破下方的線就轉空。它只看價格，沒有用到法人買賣資料，所以「趨勢」頁另外提供外資、投信買超的條件。</p><p>轉多一定發生在股價已經漲了一段之後，盤整時會反覆翻來翻去。頁面下方的成績表每天重算：當天收盤確認訊號，隔天開盤買進，持有固定天數後以收盤價賣出，未扣交易成本，並和同一段期間所有非冷門股的平均比較。</p>
<h2>風險工具怎麼算</h2><p><b>壓力測試：</b>把策略過去每個月的報酬，每次連續抽 3 個月，重新拼成同樣長度的走勢，重複 4,000 次。它只能重組發生過的行情，沒發生過的崩盤不會出現，所以真正的最壞情況可能更糟。</p><p><b>部位試算：</b>可買股數 =（總資金 × 一筆最多賠的比例）÷（股價 − 停損價），再和單檔上限取小的。</p><p><b>組合風險：</b>「占風險」是每檔股票對整體波動的貢獻；「壞日子一天賠」是近一年日損益由差到好排序的第 5 百分位。都是用過去一年推估。</p>
<h2>指標定義</h2>${CATS.map(([c,o])=>`<h3 style="margin:20px 0 4px">${c}</h3><div class="scroll"><table class="plain">${Object.keys(o).map(k=>`<tr><td style="width:9.5em;white-space:nowrap"><b>${M[k].n}</b></td><td style="text-align:left">${M[k].t}</td></tr>`).join('')}</table></div>`).join('')}
<h2>資料來源與日期</h2><ul><li>行情、本益比、淨值比、殖利率與法人：臺灣證券交易所、證券櫃檯買賣中心，${dstr(META.asof)}</li>${META.mgd?`<li>融資券：同上，${dstr(META.mgd)}${META.qfd?`；外資持股比：${dstr(META.qfd)}`:''}</li>`:''}<li>月營收與季報：公開資訊觀測站，營收到 ${mstr(META.revm)}，財報到 ${META.fin}</li><li>股權分散：臺灣集中保管結算所，${dstr(META.tdcc)}</li><li>回測比較用的發行量加權股價報酬指數：經 FinMind 取得</li><li>母體為 ${ROWS.length.toLocaleString()} 檔上市櫃普通股，不含 ETF、特別股、存託憑證與興櫃</li></ul>
<h2>限制</h2><ul><li>${META.auto?`盤後資料，不是即時報價。每個交易日傍晚自動更新，目前是 ${dstr(META.asof)}。更新時間偶爾會延遲，隔天早上日期還沒往前走，才代表更新失敗。融資券和外資持股比要到晚上才公布，先用前一天的，當晚再補上。`:`這是 ${dstr(META.asof)} 的資料快照，不是即時報價，不會自己更新。`}</li><li>季報、月營收都是公司申報值，事後可能更正。</li><li>自由現金流用彙總表的營業加投資現金流粗估，投資理財的進出也會算進去。</li><li>金融業沒有毛利率、流動比率、F 分數與 Z″ 分數。</li><li>F 分數的「沒有明顯增加股本」用股本年增 1% 以內判斷，配股也會被算成增加。</li><li>本工具只做資料整理與規則計算，不是投資建議。</li></ul>`}

/* ---------- 導覽 ---------- */
const VW=['screen','trend','backtest','market','watch','method'],seen={};
function route(){if(!META)return;const h=location.hash.slice(1),st=/^s\d{4}$/.test(h),v=st?'stock':VW.includes(h)?h:'screen';
 $$('main').forEach(m=>m.classList.toggle('on',m.id==='v-'+v));$$('#nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+(st?(route.last||'screen'):v)));
 window.scrollTo(0,v==='screen'?(route.y||0):0);
 if(!st)route.last=v;
 if(st)drawStock(h.slice(1));if(v==='trend')drawTrend();if(v==='backtest')drawBT();if(v==='market')drawMarket();if(v==='watch')drawWatch();if(v==='method'&&!seen.m){seen.m=1;drawMethod()}
 document.title=st&&IX[h.slice(1)]?`${IX[h.slice(1)].name} ${h.slice(1)}｜台股量化選股台`:'台股量化選股台'}
addEventListener('scroll',()=>{if($('#v-screen').classList.contains('on'))route.y=scrollY},{passive:true});
addEventListener('hashchange',route);
document.addEventListener('click',e=>{const b=e.target.closest('[data-star]');if(!b)return;const c=b.dataset.star;WL=WL.includes(c)?WL.filter(x=>x!==c):WL.concat(c);save();const on=WL.includes(c);$$(`[data-star="${c}"]`).forEach(x=>{x.classList.toggle('on',on);x.textContent=on?'★':'☆'});if($('#v-watch').classList.contains('on'))drawWatch();else toast(on?'已加入自選':'已移出自選')});
{const f=$('#find'),s=$('#sug');let hit=[],at=0;const dr=()=>{const q=f.value.trim();hit=q?ROWS.filter(r=>r.code.startsWith(q)||r.name.includes(q)).sort((a,b)=>(b.name===q)-(a.name===q)||b.cap-a.cap).slice(0,8):[];at=0;s.hidden=!q;s.innerHTML=hit.map((r,i)=>`<button data-c="${r.code}" class="${i===0?'on':''}"><b>${r.code}</b><span>${esc(r.name)}</span><span class="mut" style="margin-left:auto">${r.ind}</span></button>`).join('')||'<p style="padding:12px;margin:0" class="mut">找不到。這裡只收上市櫃普通股</p>'},go=c=>{f.value='';s.hidden=true;f.blur();location.hash='s'+c};
 f.oninput=dr;f.onfocus=dr;f.onkeydown=e=>{if(e.key==='Enter'&&hit[at])go(hit[at].code);if(e.key==='Escape'){s.hidden=true}if(/Arrow(Up|Down)/.test(e.key)&&hit.length){e.preventDefault();at=(at+(e.key==='ArrowDown'?1:-1)+hit.length)%hit.length;$$('button',s).forEach((b,i)=>b.classList.toggle('on',i===at))}};
 s.onpointerdown=e=>{const b=e.target.closest('[data-c]');if(b){e.preventDefault();go(b.dataset.c)}};f.onblur=()=>setTimeout(()=>s.hidden=true,150)}
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{redraw();if($('#v-market').classList.contains('on'))drawTM()},150)});
const retheme=()=>{if(META){drawTable();redraw()}};new MutationObserver(retheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});try{matchMedia('(prefers-color-scheme:dark)').addEventListener('change',retheme)}catch(e){}

(async()=>{const bar=$('#lb'),lt=$('#lt');
 try{const [m,fl,sr]=await Promise.all([fetch('data/meta.json').then(r=>r.json()),fetch('data/fields.json').then(r=>r.json()),fetch('data/stocks.json')]);
  let tx;if(sr.body&&sr.body.getReader){const rd=sr.body.getReader(),ps=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;ps.push(value);n+=value.length;bar.style.width=Math.min(96,n/1.05e4)+'%';lt.textContent=(n/1024).toFixed(0)+' KB'}tx=await new Blob(ps).text()}else tx=await sr.text();
  ROWS=JSON.parse(tx).map(a=>{const o={};fl.forEach((k,i)=>o[k]=a[i]);return o});ROWS.forEach(r=>IX[r.code]=r);META=m[0];
  $('#meta').textContent=`${dstr(META.asof)} 收盤資料・${ROWS.length.toLocaleString()} 檔上市櫃普通股${META.auto?'・每個交易日傍晚更新':''}`;$('#load').remove();
  if(!Array.isArray(S.w)||S.w.length!==6||!S.f.every(f=>M[f[0]]))S=JSON.parse(JSON.stringify(DEF));
  if(innerWidth<1000)$('#fd').open=false;rescore();bindScreen();bindTrend();drawSide();drawTable();route();
 }catch(e){console.error(e);$('#load').textContent='資料載入失敗，請重新整理頁面。'}
 if(window.claude&&claude.use)try{DL=await claude.use('downloads')}catch(e){}})();
}
