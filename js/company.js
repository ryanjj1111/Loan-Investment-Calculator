// ================= 先看公司（不套策略，2026-12-25）=================
// 「🔍 評估」的另一種看法：只列 App 已經有的數字（估值、成長、賺錢能力、現金、籌碼、價格位置），和同族群、和自己的過去比，
// 不判斷可不可以買；公司靠什麼賺錢、為什麼便宜或貴，用「🤖 問 AI」查（q:'co'）。
// 看完可以：加入觀察（不套策略），或建成「不歸類」的規劃（自己填停損和重新評估日；股數照不歸類的每筆風險與個股、族群、壓力虧損上限算，績效不算進策略）。
// 問題的順序和依據（研究證據強弱）寫在 coQs；問 AI 的文字由 aaCoText 組成。
// 依賴 check.js（CK、ckM）、prices.js（GRPP、IND、grpLoad）、strategy-engine.js（stBuyQty、stExposure）、eval.js（EV、evRender、evPx）、watch.js（WL_X）
const CO_MIN=5,CO_TOP=6;   // 同族群少於 5 檔有資料就不比；列成交值最大的 6 檔
const coMed=a=>{const L=a.filter(v=>v!=null&&isFinite(v)).sort((x,y)=>x-y),n=L.length;return n>=CO_MIN?{v:n%2?L[(n-1)/2]:(L[n/2-1]+L[n/2])/2,n}:null};
const coAvg=a=>{const L=(a||[]).filter(v=>v!=null);return L.length?L.reduce((x,y)=>x+y,0)/L.length:null},coLast=a=>a&&a.length?a[a.length-1]:null;
// 金融業沒有毛利率，月營收、現金流起伏大，不拿來提醒；ETF 沒有公司財報
const coFin=c=>/金融|保險|證券/.test((typeof IND!='undefined'&&IND[c])||'')||typeof grpPrimOf=='function'&&grpPrimOf(c)=='金融',coEtf=c=>/^00/.test(c);
const coQn=k=>{const[a,b]=String(k).split('-').map(Number);return a*10+b};
const coYi=v=>Math.abs(v)<1e5?`${R(v/10)} 萬元`:`${f1(v/1e5)} 億元`,coLots=v=>`${v>0?'+':''}${R(v)} 張`;
// 同族群：族群分類的主要主題，沒有就用產業別；不含自己
function coPeer(c){c=cU(c);if(!CK||!CK.s)return null;const t=GRPP&&GRPP.prim[c],th=t&&GRPP.th[t]||'',ind=(typeof IND!='undefined'&&IND[c])||'',n=th||ind;if(!n)return null;
 const L=Object.keys(CK.s).filter(x=>x!=c&&/^[1-9]\d{3}$/.test(x)&&(th?GRPP.prim[x]==t:IND[x]==ind)),at=k=>CK.f.indexOf(k),col=(k,f)=>{const i=at(k);return i<0?null:coMed(L.map(x=>{const v=CK.s[x][i];return v==null?null:f?f(v):v}))};
 // 同族群成交值最大的幾檔：給人和 AI 挑同業用，數字直接用 App 的，不用 AI 再查
 const iv=at('av20'),ic=at('c'),g=(x,k)=>CK.s[x][at(k)]??null,top=L.map(x=>({c:x,v:(CK.s[x][iv]||0)*(CK.s[x][ic]||0)})).filter(o=>o.v>0).sort((a,b)=>b.v-a.v).slice(0,CO_TOP).map(o=>({c:o.c,pe:g(o.c,'pe'),pb:g(o.c,'pb'),gm:coLast(g(o.c,'gm')),rev:coAvg((g(o.c,'ry')||[]).slice(-3))}));
 return{n,L,cnt:L.length,top,pe:col('pe',v=>v>0?v:null),pb:col('pb'),gm:col('gm',coLast),debt:col('debt'),rev:col('ry',v=>coAvg(v.slice(-3)))}}
// 一檔的數字：[{g:'估值',L:[{t:'本益比',v:'20 倍',n:['同族群中位數…']}]}]；沒有資料的寫「沒有資料」，不推算
function coData(c){c=cU(c);const m=typeof ckM=='function'?ckM(c):null,fin=coFin(c);if(!m||coEtf(c))return null;const P=coPeer(c)||{},G=[],W=[],add=(g,L)=>{L=L.filter(Boolean);if(L.length)G.push({g,L})};
 const pn=(x,f)=>x?`同族群中位數 ${f(x.v)}（${x.n} 檔）`:'',row=(t,v,...n)=>({t,v,n:n.filter(Boolean)}),mo=(n,i)=>{const s=ymAdd(CK.rM,-(m.rLag||0)-(n-1-i));return+s.slice(5)+' 月'};
 add('估值',[m.pe!=null?row('本益比',`${f1(m.pe)} 倍`,pn(P.pe,v=>f1(v)+' 倍'),m.peMed5!=null?`自己近 5 年中位數 ${f1(m.peMed5)}${m.peHi5!=null?`、上緣 ${f1(m.peHi5)}（八成的月份比這低）`:''}`:''):row('本益比','沒有資料','近 4 季虧損或還沒有財報時沒有本益比',pn(P.pe,v=>f1(v)+' 倍')),
  (()=>{const E=coPE(c);return E&&E.k=='pe'?row('現價相當於',`每股賺 ${f2(E.eps)} 元`,`用 ${f1(E.mid[0])} 倍（${E.mid[1]}）倒推；近 4 季實際 ${f2(m.eps4)} 元`):null})(),
  m.pb!=null?row('股價淨值比',`${f2(m.pb)} 倍`,pn(P.pb,v=>f2(v)+' 倍'),m.pbPct10!=null?`${m.live?ckMD(CK.d)+' 時':''}${m.pbPct10<=0.005?'近 10 年最低的一帶':`比近 10 年 ${Math.round(m.pbPct10*100)}% 的月份高`}`:''):null,
  m.dps3!=null&&m.c?row('現金股利',`近 3 年平均 ${f2(m.dps3)} 元`,`換算殖利率 ${f1(m.dps3/m.c*100)}%`,m.pay3!=null?`配息率 ${f1(m.pay3)}%`:''):null]);
 {const r=m.ry||[],q=m.epsQ||[],q0=coLast(q),q4=q.length>=5?q[q.length-5]:null,yq=q0!=null&&q4>0?(q0/q4-1)*100:null,ql=m.eqK?ckQL(m.eqK):'最近一季',qx=m.eqK?ckFinExp():null,rl=r.map((v,i)=>v==null?'':`${mo(r.length,i)} ${pc(v)}`).filter(Boolean).slice(-6);
  add('成長',[rl.length?row('月營收年增',rl[rl.length-1],coAvg(r.slice(-3))!=null?`近 3 個月平均 ${pc(coAvg(r.slice(-3)))}`:'',P.rev?`同族群近 3 個月平均的中位數 ${pc(P.rev.v)}（${P.rev.n} 檔）`:'',rl.length>1?`之前：${rl.slice(0,-1).join('、')}`:'',fin?'金融業的月營收起伏大，只能參考':''):row('月營收年增','沒有資料'),
   q0!=null?row('單季 EPS',`${ql} ${f2(q0)} 元`,q4!=null?`去年同季 ${f2(q4)} 元${yq!=null?`（${pc(yq)}）`:''}`:''):null,
   m.eps4!=null||m.epsY?row('近 4 季 EPS',m.eps4!=null?`${f2(m.eps4)} 元`:'沒有資料',m.epsY?`近 3 個年度 ${m.epsY.map(f2).join(' → ')} 元`:''):null]);
  // 財報比應有的季別舊（例如金融業較晚抓到）：寫清楚，也請 AI 去查
  if(qx&&coQn(m.eqK)<coQn(qx))W.push(`EPS 資料停在 ${ckQL(m.eqK)}（應有 ${ckQL(qx)}），最新一季要另外查`);
  if(m.eps4!=null&&m.eps4<0)W.push('近 4 季合計虧損');if(q0!=null&&q4!=null&&q0<q4)W.push(`${ql} EPS 比去年同季少（${f2(q4)} → ${f2(q0)}）`);
  const v=r.filter(x=>x!=null);if(v.length>=4&&!fin){const a=v.slice(-4);if(a[1]<a[0]&&a[2]<a[1]&&a[3]<a[2])W.push(`月營收年增率連 3 個月變小（${a.map(pc).join(' → ')}）`)}}
 if(!fin){const g=m.gm||[];add('賺錢能力',[g.length&&coLast(g)!=null?row('毛利率',`${f1(coLast(g))}%`,pn(P.gm,v=>f1(v)+'%'),ckGmTxt(m,g)):row('毛利率','沒有資料')]);
  const a=g.slice(-3);if(a.length==3&&a.every(x=>x!=null)&&a[1]<a[0]&&a[2]<a[1])W.push(`毛利率連 2 季下降（${a.map(x=>x+'%').join(' → ')}）`)}
 add('現金與負債',[m.fcf!=null&&!fin?row('自由現金流',`近 4 季 ${coYi(m.fcf)}`,'營業現金流加投資現金流'):null,m.debt!=null?row('負債占資產',`${f1(m.debt)}%`,pn(P.debt,v=>f1(v)+'%')):null]);
 {const s=a=>(a||[]).filter(v=>v!=null),fi=s(m.fi),it=s(m.it),b=s(m.bh),k=s(m.mg),sum=a=>a.reduce((x,y)=>x+y,0);
  add('籌碼',[fi.length?row('外資',`近 ${fi.length} 日 ${coLots(sum(fi))}`,m.av20?`20 日均量 ${R(m.av20)} 張`:''):null,it.length?row('投信',`近 ${it.length} 日 ${coLots(sum(it))}`):null,k.length>1&&k[k.length-1]?row('融資餘額',`${R(k[0])} 張`,`比 ${k.length>2?20:10} 日前 ${pc((k[0]/k[k.length-1]-1)*100)}`):null,b.length>1?row('千張大戶',`${f1(coLast(b))}%`,`近 ${b.length} 週 ${b.map(v=>f1(v)+'%').join(' → ')}`):null])}
 const dv=x=>x?pc((m.c/x-1)*100):'—';add('價格位置',[row('離 250 日高點',dv(m.hi250),m.lo250?`離 250 日低點 ${dv(m.lo250)}`:''),m.m60?row('離季線',dv(m.m60),m.m120?`離半年線 ${dv(m.m120)}`:'',m.m20?`離月線 ${dv(m.m20)}`:'',m.rsi!=null?`RSI ${f1(m.rsi)}`:''):null]);
 if(m.pe!=null&&m.peHi5!=null&&m.pe>m.peHi5)W.push(`本益比（用近 4 季獲利算）高於自己近 5 年上緣：${f1(m.pe)}／${f1(m.peHi5)} 倍`);
 // 近 4 季 EPS 應該和「股價 ÷ 本益比」差不多；差很多多半是配股、分割後還沒換算好，或公司有特別的調整
 if(m.pe>0&&m.c>0&&m.eps4!=null){const w=m.c/m.pe,d=Math.abs(m.eps4-w);if(d>0.5&&d>0.25*Math.max(Math.abs(m.eps4),w))W.push(`近 4 季 EPS ${f2(m.eps4)} 元，和用本益比反推的 ${f2(w)} 元對不上（差 25% 以上）：可能是配股、減資還沒換算好，或交易所用的獲利不同；用之前先查財報`)}
 if(m.jp)W.push(`${ckMD(m.jp[0])} 單日漲跌 ${pc(m.jp[1])}：可能是除權、分割或減資，和過去比的價格數字先不要用`);
 if(m.rLag)W.push(`${+CK.rM.slice(5)} 月營收還沒公布`);
 return{m,G,W,fin,peer:P.n||'',cnt:P.cnt||0,top:P.top||[]}}
// ---------- 漲跌拆開看（2026-12-30）：這檔、同族群中位數、基準 ETF 在同一段期間各漲跌多少，和「比同族群差最多的 5 天」
// 用途：先分清楚是大盤、族群還是公司自己的問題，再請 AI 去對那幾天的公告；AI 自己猜原因很容易編。
// 收盤價用 data/px/ 的月份檔（舊月份這台裝置有存），只留這檔、同族群、基準 ETF；用還原價（除權息、分割都換算過）
const CO_MVM=14,CO_WIN=[60,20,10];let CO_PX={K:new Set(),D:{}},CO_MVQ=null,CO_MVF={};
const coBm=()=>typeof bmC=='function'&&S&&bmC(S)||'0050';
const coMvCodes=c=>[cU(c),coBm(),'0050',...((coPeer(c)||{}).L||[])];
// 要讀的股票都有了就不重讀；回傳要不要重畫。讀不到（離線）的 5 分鐘內不重試
async function coMvLoad(C){if(typeof pxMonth!='function')return 0;if(CO_MVQ){await CO_MVQ;}C=C.map(cU).filter(c=>!coEtf(c));const need=C.filter(c=>coMvCodes(c).some(x=>!CO_PX.K.has(x))&&!(Date.now()-(CO_MVF[c]||0)<3e5));if(!need.length)return 0;
 const run=async()=>{const K=new Set([...CO_PX.K,...need.flatMap(coMvCodes)]),D={};let[y,m]=TODAY.slice(0,7).split('-').map(Number);const ms=[];for(let i=0;i<CO_MVM;i++){ms.push(y+'-'+String(m).padStart(2,'0'));if(--m<1){m=12;y--}}
  const J=await Promise.all(ms.map(x=>pxMonth(x).catch(()=>null)));
  // 少任何一個月都當成沒讀到：缺一段會把期間算錯，而且看不出來。只有月初還沒有這個月的檔案時例外（檢核資料也還在 5 日以前）
  if(!J.slice(1).every(Boolean)||!J[0]&&CK&&CK.d>ms[0]+'-05'){for(const c of need)CO_MVF[c]=Date.now();return 1}
  for(const j of J){if(!j)continue;const ix=[];j.codes.forEach((c,i)=>{if(K.has(c))ix.push([c,i])});for(const d in j.d){const a=j.d[d],o=D[d]=D[d]||{};for(const[c,i]of ix)if(a[i]!=null)o[c]=+a[i]}}
  CO_PX={K,D};return 1};
 CO_MVQ=run();try{return await CO_MVQ}finally{CO_MVQ=null}}
const coMvOk=c=>coMvCodes(c).every(x=>CO_PX.K.has(x));
// {d 最後一天, bm, W:[{t 期間, d 起點, s 這檔, p 同族群, n 檔數, b 基準}], dn 跌或漲, X:[{d,s,p,b}] 近 60 日差最多的日子, X0 高點到 60 日前的}
function coMv(c){c=cU(c);if(coEtf(c)||!coMvOk(c))return null;const D=CO_PX.D,L=(coPeer(c)||{}).L||[],bm=Object.values(D).some(o=>o[coBm()]!=null)?coBm():'0050',T=Object.keys(D).filter(d=>D[d][bm]!=null&&D[d][c]!=null).sort();if(T.length<11)return null;
 const F={},fk=(x,d)=>{const k=x+d;return F[k]??(F[k]=typeof ckAdjF=='function'?ckAdjF(x,d,'f'):1)},px=(x,d)=>D[d]&&D[d][x]!=null?D[d][x]*fk(x,d):null,r=(x,a,b)=>{const u=px(x,a),v=px(x,b);return u>0&&v!=null?(v/u-1)*100:null};
 const pr=(a,b)=>coMed(L.map(x=>r(x,a,b))),e=T[T.length-1],W=[],put=(t,a)=>{const p=pr(a,e);W.push({t,d:a,s:r(c,a,e),p:p?p.v:null,n:p?p.n:0,b:r(bm,a,e)})};
 const Y=T.slice(-250),hi=Y.reduce((m,d)=>px(c,d)>=px(c,m)?d:m,Y[0]),hn=Y.length-1-Y.indexOf(hi);if(hn>=5)put(`高點（${ckMD(hi)}）以來`,hi);for(const n of CO_WIN)if(T.length>n&&n!=hn)put(`近 ${n} 個交易日`,T[T.length-1-n]);
 // 差最多的日子：近 60 日挑 5 天；高點更早而且跌了 25% 以上的，再從更早那段挑 3 天。這檔自己動不到 3% 的不列（查不到東西）
 const h0=W[0]&&/^高點/.test(W[0].t)?W[0].s:0,s6=(W.find(w=>/^近/.test(w.t))||{s:0}).s,dn=h0<=-20||s6<0,X=[];const k0=Math.max(1,T.indexOf(hi)+1),k6=Math.max(1,T.length-60);
 for(let i=Math.min(k0,k6);i<T.length;i++){const v=r(c,T[i-1],T[i]);if(v==null||(dn?v>-3:v<3))continue;const p=pr(T[i-1],T[i]),b=r(bm,T[i-1],T[i]),q=p?p.v:b;if(q==null)continue;const x=v-q;if(dn?x<=-2:x>=2)X.push({i,d:T[i],s:v,p:p?p.v:null,b,x})}
 const pick=(L,n)=>L.sort((a,b)=>dn?a.x-b.x:b.x-a.x).slice(0,n).sort((a,b)=>a.d<b.d?1:-1),G=pick(X.filter(o=>o.i>=k6),5),G0=h0<=-25&&k0<k6?pick(X.filter(o=>o.i>=k0&&o.i<k6),3):[];
 return{d:e,bm,peer:(coPeer(c)||{}).n||'',W,dn,X:G,X0:G0}}
const coP1=v=>v==null?'—':(v>=0?'+':'')+v.toFixed(1)+'%';
// 情境估值用的三個倍數由 App 給，不讓 AI 自己挑（近 4 季虧損或資料不夠就不給）
// 一般公司用本益比：低、中＝自己近 5 年中位數和同族群中位數（較低、較高），高＝自己近 5 年上緣（八成的月份比這低）
//   同族群超過自己 2 倍的不用（景氣循環股獲利高峰時本益比很低，拿同族群的來乘會太樂觀）
// 金融業用股價淨值比：自己近 10 年的下 1/3、上 1/3 門檻和同族群中位數，由小到大當低、中、高
// 標籤看「中」那格，是因為看最低的那格，成交值大的股票有七成以上都會變成「等價位」（2026-12-30 用全市場資料算過；看「中」約四分之一）
function coPE(c){c=cU(c);const m=typeof ckM=='function'?ckM(c):null;if(!m||coEtf(c)||!(m.c>0))return null;const P=coPeer(c)||{};
 if(coFin(c)){const q=m.pbQ||[],A=[[q[0],'自己近 10 年下 1/3 門檻'],[(P.pb||{}).v,'同族群中位數'],[q[1],'自己近 10 年上 1/3 門檻']].filter(a=>a[0]>0).sort((a,b)=>a[0]-b[0]);return A.length==3&&m.pb>0?{k:'pb',lo:A[0],mid:A[1],hi:A[2],bv:m.c/m.pb}:null}
 if(!(m.eps4>0))return null;const own=m.peMed5>0?m.peMed5:null,pv=(P.pe||{}).v,A=[[own,'自己近 5 年中位數'],[own&&pv>own*2?null:pv,'同族群中位數']].filter(a=>a[0]>0).sort((a,b)=>a[0]-b[0]);if(!A.length)return null;
 const mid=A[A.length-1],lo=A.length>1?A[0]:null,hi=m.peHi5>mid[0]?[m.peHi5,'自己近 5 年上緣']:null;return{k:'pe',lo,mid,hi,eps:m.c/mid[0]}}
// 可以盯的價位：均線、近期高低點（檢核資料那天的數字，不隨現價變）
function coLv(c){const m=typeof ckM=='function'?ckM(cU(c)):null;if(!m||coEtf(c))return[];const L=[['月線',m.m20],['季線',m.m60],['半年線',m.m120],['近 20 日最低',m.lo20],['近 20 日最高',m.hi20],['250 日最低',m.lo250],['250 日最高',m.hi250]].filter(([,v])=>v!=null).map(([t,v])=>({t,v:f2(v)}));if(m.av20)L.push({t:'20 日均量',v:R(m.av20)+' 張'});return L}
function coMvTxt(c){const M=coMv(c),L=[];if(M){const pn=M.W.some(w=>w.p!=null);L.push(`漲跌拆開看（還原股價，到 ${ckMD(M.d)}${pn?`；同族群＝「${M.peer}」的中位數`:''}）：\n| 期間 | 這檔 |${pn?' 同族群 |':''} ${M.bm} |\n|---|---|${pn?'---|':''}---|\n${M.W.map(w=>`| ${w.t} | ${coP1(w.s)} |${pn?` ${coP1(w.p)} |`:''} ${coP1(w.b)} |`).join('\n')}`);
  const dl=X=>X.map(o=>`${o.d}（${coP1(o.s)}${pn?'／'+coP1(o.p):''}／${coP1(o.b)}）`).join('、'),wd=`比${pn?'同族群':' '+M.bm+' '}多${M.dn?'跌':'漲'}最多的日子（這檔${pn?'／同族群':''}／${M.bm}）`;
  if(M.X.length)L.push(`近 60 個交易日，${wd}：${dl(M.X)}`);if(M.X0.length)L.push(`更早（高點到 60 個交易日前），${wd}：${dl(M.X0)}`)}
 else if(!coEtf(c)&&coMvOk(c))L.push('漲跌拆開看：這檔的歷史股價太少，算不出來。');
 else if(!coEtf(c))L.push('漲跌拆開看：App 還沒讀到歷史股價，請自己查這檔、同業和大盤在近 20 日、近 60 日各漲跌多少。');
 const V=coLv(c);if(V.length)L.push(`可以盯的價位（${ckMD(CK.d)} 的資料）：${V.map(o=>`${o.t} ${o.v}`).join('｜')}`);return L}
function coMvHtml(c){const M=coMv(c),V=coLv(c),pn=M&&M.W.some(w=>w.p!=null),cl=v=>v==null?'':v<0?'dn':'up',td=v=>`<td class="${cl(v)}">${coP1(v)}</td>`;
 return`${M?`<div class=sub>漲跌拆開看${tipI('先分清楚是大盤、同族群，還是這家公司自己的問題。用還原股價，除權息和分割都換算過；同族群是中位數。\n下面的日子是和同族群差最多的幾天（近 60 個交易日 5 天；高點更早而且跌很多的，再加 3 天）：公司自己的消息多半在這幾天，問 AI 時會請它逐日去查。','漲跌拆開看')}</div><div style="overflow-x:auto"><table><thead><tr><th style="text-align:left">期間</th><th>這檔</th>${pn?'<th>同族群</th>':''}<th>${esc(M.bm)}</th></tr></thead><tbody>${M.W.map(w=>`<tr><td style="text-align:left">${esc(w.t)}</td>${td(w.s)}${pn?td(w.p):''}${td(w.b)}</tr>`).join('')}</tbody></table></div>${M.X.length||M.X0.length?`<div class=h>比${pn?'同族群':esc(M.bm)}多${M.dn?'跌':'漲'}最多：${M.X.concat(M.X0).map(o=>`${ckMD(o.d)} ${coP1(o.s)}`).join('、')}（到 ${ckMD(M.d)}）</div>`:''}`:coMvOk(c)&&!coEtf(c)?'<div class=h>漲跌拆開看：這檔的歷史股價太少，算不出來。</div>':CO_MVQ?'<div class=h>漲跌比較讀取中…</div>':''}
  ${V.length?`<div class=sub>可以盯的價位</div><div class=h>${V.map(o=>`${esc(o.t)} ${esc(o.v)}`).join('｜')}</div>`:''}`}

// 我的部位：只有占比，不放股數、金額
function coMine(c){c=cU(c);const E=stExposure(S);if(!(E.tot>0))return null;const g0=stGrpOf(S,c)[0],g=g0=='未分類'?'':g0,same=[...new Set(holdings(S).filter(h=>h.ac=='a'&&h.q>0&&cU(h.n)!=c&&g&&stGrpOf(S,h.n).includes(g)).map(h=>cU(h.n)))];
 return{own:(E.by[c]||0)/E.tot*100,g,gp:g?(E.grp[g]||0)/E.tot*100:0,gc:g?stCapGroup(S,g):null,cap:stCapStock(S,c),same}}

// 這檔在觀察名單的哪一筆：先找不套策略的（AI 查到的草稿存在那筆）；同一檔可能另外有用策略追蹤的
const coW=c=>wlAll().find(x=>x.c==c&&x.sid==WL_X)||null;

// ---------- 畫面
// 族群分類沒載入過就載入一次（只有這裡要和同族群比時才需要）
let CO_LD=0;
// 載入後重畫：評估頁或 AI 討論頁還開著「先看公司」才畫；正在打字就不畫
function coRe(){const op=$('asOv')&&$('asOv').style.display=='flex',ae=document.activeElement;if(!op)return;if(EV.mode=='stock'&&EV.view=='co'&&EV.codes.length&&document.querySelector('#asOvB .cobox')){if(($('evIn')||{}).value)return;const b=$('asOvB'),y=b.scrollTop;evRender();b.scrollTop=y}
 else if($('aiAsk')&&AA.q=='co'&&!(ae&&$('aiAsk').contains(ae)&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)))aaRender()}
function coLoad(){if(EV.view=='co'&&EV.codes.length&&!(AA.q=='co'&&$('aiAsk')))nbAfter(EV.codes);else if(AA.q=='co'&&$('aiAsk'))nbLoad(AA.codes).then(n=>{if(n)coRe()},()=>{});const C=(AA.q=='co'&&$('aiAsk')?AA.codes:[]).concat(EV.view=='co'?EV.codes:[]),mv=()=>{if(C.length&&CK)coMvLoad(C).then(n=>{if(n)coRe()},()=>{})};
 if(GRPP||typeof grpLoad!='function'){mv();return}if(CO_LD)return;CO_LD=1;grpLoad().catch(()=>{}).then(()=>{CO_LD=0;if(GRPP)coRe();mv()})}
function coCard(c){c=cU(c);const etf=coEtf(c),D=coData(c),px=typeof pxNow=='function'?pxNow(c):null,T0=asThesisOf(S,c),M=coMine(c),w=coW(c),ws=wlAll().filter(x=>x.c==c&&x.sid!=WL_X).map(x=>x.sid),held=holdings(S).some(h=>h.ac=='a'&&h.q>0&&cU(h.n)==c);
 const hd=`<b>${esc(c)} ${esc(nameOf(c))}</b> <button class=lk onclick="grpAsk('${c}')" title="所屬主題：族群上限、主題占比用">🏷 ${esc(stGrpOf(S,c)[0])}</button>${T0?` <span class="thc on">已有 ${esc(T0.id)}（${esc(stSidN(T0))}）</span>`:''}${px?`<div>現價 <b>${f2(px.v)}</b> <span class=h>${px.d?ckMD(px.d)+' ':''}${px.auto?'收盤':'自己填的'}</span></div>`:''}`;
 const btn=`<div class=asbtn>${etf?'':`<button class=pri onclick="coAsk('${c}')">🤖 問 AI：查這家公司</button>`}${w?`<button onclick="wlDel('${c}','${w.sid}')">👀 觀察中（移除）</button>`:`<button onclick="wlAdd('${c}','${WL_X}','self')">👀 加入觀察</button>`}${T0||held||evNS()?'':`<button onclick="coPlan('${c}')">📋 建成規劃（不歸類）</button>`}</div>${ws.length?`<div class=h>也用 ${esc(ws.join('、'))} 觀察中（在觀察名單管理）</div>`:''}`;
 const flag=D&&D.W.length?`<div class=sub>要留意的數字${tipI('只列事實，不是買賣判斷。沒有列出來不代表沒有問題：增資、質押、訴訟、一次性因素 App 都看不到，要問 AI 查。','要留意的數字')}</div>${D.W.map(t=>`<div class=wn>⚠️ ${esc(t)}</div>`).join('')}`:'';
 const body=!D?`<div class=wn>${etf?'這是 ETF，沒有公司財報；先看公司只適用個股。':!CK?'檢核資料還沒讀到（讀取中，或現在離線）；讀到後會自動顯示。':'不在檢核資料裡，App 沒有這檔的數字；可以直接問 AI。'}</div>`:`${D.G.map(g=>`<div class=sub>${esc(g.g)}</div>${g.L.map(r=>`<div class=tmr>${esc(r.t)} <b>${esc(r.v)}</b>${r.n.length?`<div class=h>${r.n.map(esc).join('｜')}</div>`:''}</div>`).join('')}`).join('')}
  ${D.top.length?`<details><summary>同族群成交值最大的 ${D.top.length} 檔</summary><div style="overflow-x:auto"><table><thead><tr><th style="text-align:left">股票</th><th>本益比</th><th>股價淨值比</th>${D.fin?'':'<th>毛利率</th><th>營收年增</th>'}</tr></thead><tbody>${D.top.map(o=>`<tr><td style="text-align:left">${esc(o.c+' '+nameOf(o.c))}</td><td>${f1(o.pe)}</td><td>${f2(o.pb)}</td>${D.fin?'':`<td>${o.gm==null?'—':f1(o.gm)+'%'}</td><td>${o.rev==null?'—':pc(o.rev)}</td>`}</tr>`).join('')}</tbody></table></div><div class=h>營收年增是近 3 個月平均。只照成交值排，生意不一定像，要自己挑。</div></details>`:''}
  ${coMvHtml(c)}
  <div class=h>${D.peer?`同族群＝「${esc(D.peer)}」${D.cnt} 檔（不含自己）。`:''}指標是 ${esc(asD(CK.d))} 的檢核資料${D.m.live?'，本益比、股價淨值比和價格位置已換成現價':''}。</div>`;
 const mine=M?`<div class=sub>和我手上的重疊</div><div class=tmr>${M.own>0?`這檔占主動 ${M.own.toFixed(1)}%（上限 ${M.cap}%）`:''}${M.own>0&&M.g?'；':''}${M.g?`「${esc(M.g)}」占主動 ${M.gp.toFixed(1)}%（上限 ${M.gc}%）`:M.own>0?'':'這檔還沒有分類，看不出和持股的重疊'}${M.same.length?`<div class=h>同族群持股：${M.same.map(x=>esc(x+' '+nameOf(x))).join('、')}</div>`:''}</div>${nbCorHtml(c)}`:'';
 return`<div class="asth evc cobox">${hd}${flag}${btn}${body}${mine}</div>`}

// ---------- 建成「不歸類」的規劃：自己填停損和重新評估日；股數上限用和策略同一套算法，每筆風險用 ST_U_RISK
const coU=()=>({id:ST_U,name:'不歸類',riskPct:ST_U_RISK});
function coQty(c,stop){const px=typeof evPx=='function'?evPx(c):null;stop=num(stop);if(px==null)return{err:'沒有現價，算不出股數'};if(!(stop>0))return{err:''};if(stop>=px)return{err:`停損要低於現價 ${f2(px)}`};
 const z=stBuyQty(S,c,coU(),px,stop,1);if(!z||z.q==null)return{px,gap:(1-stop/px)*100,err:'主動部位還沒有資料，算不出股數'};
 const E=z.E,add=z.q*px,w=v=>E.tot>0?v/E.tot*100:0,g=z.g;return{px,gap:(1-stop/px)*100,z,q:z.q,w0:w(E.by[c]||0),w1:w((E.by[c]||0)+add),cap:z.cs,g,g0:g?w(E.grp[g]||0):null,g1:g?w((E.grp[g]||0)+add):null,gc:g?stCapGroup(S,g):null}}
function coQtyHtml(c,stop){const o=coQty(c,stop);if(o.err!==undefined)return o.err?`<div class=wn>${esc(o.err)}</div>`:'<div class=h>填停損價後，算最多可以買幾股。</div>';const z=o.z;
 return`<div>停損離現價 −${o.gap.toFixed(1)}%</div>${z.block?`<div class=bad>⛔ ${esc(z.block)}，現在不能買</div>`:`${z.warn?`<div class=wn>⚠️ ${esc(z.warn)}</div>`:''}${z.rwarn?`<div class=wn>⚠️ ${esc(z.rwarn)}</div>`:''}<div>最多 <b>${R(o.q)} 股</b>（約 ${W2(o.q*o.px)} 萬；受限於${esc(z.by)}）</div><div class=h>每筆最多虧主動部位的 ${ST_U_RISK}%。買滿後這檔占主動 ${o.w0.toFixed(1)}% → ${o.w1.toFixed(1)}%（上限 ${o.cap}%）${o.g?`；「${esc(o.g)}」${o.g0.toFixed(1)}% → ${o.g1.toFixed(1)}%（上限 ${o.gc}%）`:''}</div>`}`}
// 草稿的 AI 標籤（T.aiTag，之後看準不準）和進場訊號帶進規劃（T.entry=[{t,chk}]）：和「可檢查的理由」（支柱）分開放，支柱之後每季要檢查，進場訊號只在買之前用
// w＝觀察名單那一筆：有設觀察買價就一起放進進場訊號（2027-01-02）
const coEntryTo=(T,d,w)=>{if(d&&d.tag)T.aiTag={tag:d.tag,d:d.tagD||'',px:d.tagPx??null};const E=(d&&d.entry||[]).slice(0,3).map(x=>({t:String(x.t||''),chk:String(x.chk||'')})).concat(w&&typeof bpEntry=='function'?bpEntry(w):[]);if(E.length)T.entry=E};
let CO_P=null;
window.coPlan=(c,wsid)=>{c=cU(c);const T0=asThesisOf(S,c);if(T0){toast(`這檔已有 ${T0.id}，同一檔同時間只能有一個論點`,0);return}
 if(holdings(S).some(h=>h.ac=='a'&&h.q>0&&cU(h.n)==c)){toast('這檔已經持有：到個股頁選策略或按「不歸類」',0);return}
 if(wlPlanN()>=WL_PMAX()){toast(`規劃中論點已有 ${wlPlanN()} 個（上限 ${WL_PMAX()}）：先在「🔍 評估 → 規劃中」放棄一個`,0);return}
 // 沒指定哪一筆時先用不套策略的；只有策略那筆時借用它的草稿，但不移除它
 const w=wsid!=null?wlAll().find(x=>x.c==c&&x.sid==wsid):coW(c)||wlAll().find(x=>x.c==c),d=(w&&w.draft)||{};CO_P={c,w,rm:!!w&&(wsid!=null||w.sid==WL_X),stop:'',why:String(d.why||(w&&w.note)||''),wrongIf:String(d.wrongIf||''),rev:ckAddD(TODAY,90)};
 const ta=(k,ph)=>`<textarea rows=2 style="width:100%" placeholder="${ph}" oninput="CO_P.${k}=this.value">${esc(CO_P[k])}</textarea>`;
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>📋 ${esc(c)} ${esc(nameOf(c))} 建成規劃（不歸類）</b></div>
  <div class=h>不套策略規則：之後只看你填的停損和重新評估日，績效不算進任何策略。還沒買，只是先寫好計畫。</div>${nbScoreHtml()}
  <label>停損價(元)<input type=number step=any inputmode=decimal oninput="CO_P.stop=this.value;$('coQ').innerHTML=coQtyHtml('${c}',this.value)"></label><div class=asth id=coQ>${coQtyHtml(c,'')}</div>
  <label>為什麼買${ta('why','例如：新產品明年放量，估值比同業低')}</label><label>什麼情況代表我錯了${ta('wrongIf','寫得出數字和日期，例如：明年 3 月營收年增低於 10%')}</label>
  ${(d.entry||[]).length?`<div class=sub>AI 提的進場訊號</div>${d.entry.map(e=>`<div class=h>・${esc(e.t)}${e.chk?`（${esc(e.chk)}）`:''}</div>`).join('')}<div class=h>會存進規劃，買之前拿來對照；不是 App 的條件，不會自動判斷。</div>`:''}
  <label>重新評估日<input type=date value="${CO_P.rev}" oninput="CO_P.rev=this.value"></label>
  ${(d.pillars||[]).length?`<div class=h>會一起帶入：可檢查的理由 ${d.pillars.length} 條${(d.peers||[]).length?'、同業 '+esc(d.peers.join('、')):''}</div>`:''}
  <div class=asbtn><button class=pri onclick="coPlanGo()">建立規劃</button><button onclick="evOpen({codes:['${c}'],view:'co',mode:'stock'})">← 回評估</button></div>`)};
window.coPlanGo=()=>{const p=CO_P;if(!p)return;const px=evPx(p.c),s=num(p.stop);if(!(s>0)){toast('請先填停損價',0);return}if(px!=null&&s>=px){toast(`停損要低於現價 ${f2(px)}`,0);return}if(!p.rev||p.rev<=TODAY){toast('重新評估日要在今天之後',0);return}
 if(asThesisOf(S,p.c)||wlPlanN()>=WL_PMAX())return;const w=p.w,d=(w&&w.draft)||{},T=stNewThesis(S,{code:p.c,sid:ST_U,status:'plan',stop:s,why:p.why.trim(),wrongIf:p.wrongIf.trim()});T.reviewD=p.rev;
 if(d.risk)T.riskNote=String(d.risk);if((d.pillars||[]).length)T.pillars=d.pillars.slice(0,3).map(x=>({t:String(x.t||''),chk:String(x.chk||'')}));if((d.peers||[]).length)T.peers=d.peers.slice(0,5);coEntryTo(T,d,w);
 T.src0=w?(w.src=='weekly'?'weekly':w.src=='self'?'stock':w.sid==WL_X?'tool':'watch'):EV.src0||'stock';if(w&&w.wk)T.wk=w.wk;if(w&&w.px0!=null)T.wpx0=w.px0;
 S.theses.push(T);if(typeof tlNewM=='function')tlNewM(T,'評估：不套策略，建成規劃');if(w&&p.rm)S.watch=wlAll().filter(x=>x!==w);CO_P=null;save();stBuild();upd();if(typeof asCalc=='function')asCalc();
 toast(`已建立規劃中論點 ${T.id}（${p.c} ${nameOf(p.c)}，不歸類）`,0);evOpen({codes:[p.c],view:'co',mode:'stock'})};

// ---------- 問 AI（q:'co'）
// 沒指定哪一檔就是選好的一起問（2 檔以上時評估頁最上面的按鈕）；ETF 沒有公司財報，不放進來
const coAskL=()=>EV.codes.filter(c=>!coEtf(c));
window.coAsk=c=>{coLoad();AA_CTX={from:'eval',view:'co',src0:EV.src0||'stock'};asClose();aiOpen({q:'co',codes:c?[cU(c)]:coAskL(),from:'eval'})};
// 換一檔＝清掉原本的重新選；＋再加一檔＝留著原本的（最多 3 檔）
// 我的條件（2026-12-30）：打算放多久、最多接受跌多少，存在 S.coPref={h,dd}；沒改過就用預設
const CO_HOLD=['1～3 個月','3～12 個月','1～3 年','3 年以上'],CO_DD=[8,10,15,20,25,30],coPref=()=>{const o=S&&S.coPref||{};return{h:CO_HOLD.includes(o.h)?o.h:'3～12 個月',dd:CO_DD.includes(+o.dd)?+o.dd:15}};
window.coPrefSet=(k,v)=>{S.coPref=Object.assign(coPref(),{[k]:v});save();aaRender()};
// 現在的持股：只有名稱和族群占比，不放股數、金額
function coHeld(){const L=[],n=[...new Set(holdings(S).filter(h=>h.ac=='a'&&h.q>0).map(h=>cU(h.n)))].map(c=>`${c} ${nameOf(c)}`),g=typeof asGroups=='function'?asGroups(S).filter(o=>o.p>=1).slice(0,6).map(o=>`${o.g} ${o.p.toFixed(0)}%`):[];
 L.push(n.length?`- 主動持股：${n.join('、')}${g.length?`；族群占主動：${g.join('、')}`:''}`:'- 主動持股：目前沒有');
 try{if(typeof avOn=='function'&&avOn()){const u=usCalc(S.us,usAu()).rows.filter(r=>r.mvC>0).map(r=>r.n);if(u.length)L.push(`- 美股：${u.join('、')}`)}}catch(e){}return L}
function aaCoPick(){return`<div class=sub>股票</div>${AA.codes.length?`<div>${AA.codes.map(c=>esc(c+' '+nameOf(c))).join('、')}</div>`:'<div class=wn>還沒選股票。</div>'}<div class=asbtn><button onclick="evOpen({codes:[],view:'co',mode:'stock'})">🔍 ${AA.codes.length?'換一檔':'選股票'}</button>${AA.codes.length&&AA.codes.length<3?`<button onclick="evOpen({codes:AA.codes,view:'co',mode:'stock'})">＋再加一檔</button>`:''}</div>
  <div class=sub>我的條件${tipI('會寫進問題，讓 AI 照這個條件回答，不用等它反問。改一次就會記住。\n「最多接受跌多少」是從買價算；建成規劃時的停損還是要自己填。','我的條件')}</div><div class=g><label>打算放多久<select onchange="coPrefSet('h',this.value)">${CO_HOLD.map(v=>`<option ${coPref().h==v?'selected':''}>${v}</option>`).join('')}</select></label><label>這檔最多接受跌<select onchange="coPrefSet('dd',+this.value)">${CO_DD.map(v=>`<option value="${v}" ${coPref().dd==v?'selected':''}>${v}%</option>`).join('')}</select></label></div>${CO_MVQ?'<div class=h>漲跌比較讀取中，讀好會自動加進文字…</div>':''}`}
const coLoss=c=>{const m=ckM(c);return !!m&&m.eps4!=null&&!(m.eps4>0)};
function aaCoStock(c){const D=coData(c),px=pxNow(c),M=coMine(c),L=[`■ ${c} ${nameOf(c)}${px?`｜現價 ${f2(px.v)}（${px.d?ckMD(px.d)+' ':''}${px.auto?'收盤':'自己填的'}）`:''}`];
 if(!D)L.push(coEtf(c)?'（這是 ETF，App 沒有公司財報）':!CK?'（App 的資料還沒讀到，請自己查並附來源）':'（App 沒有這檔的數字，請自己查並附來源）');else{for(const g of D.G)L.push(`${g.g}：${g.L.map(r=>`${r.t} ${r.v}${r.n.length?`（${r.n.join('；')}）`:''}`).join('｜')}`);if(D.top.length)L.push(`同族群「${D.peer}」${D.cnt} 檔，成交值最大的：${D.top.map(o=>`${o.c} ${nameOf(o.c)}（${[o.pe==null?'':'本益比 '+f1(o.pe),D.fin?'股價淨值比 '+f2(o.pb):'',o.gm==null||D.fin?'':'毛利率 '+f1(o.gm)+'%',o.rev==null||D.fin?'':'近 3 月營收年增 '+pc(o.rev)].filter(Boolean).join('、')||'沒有資料'}）`).join('；')}`);if(D.W.length)L.push(`App 看到要留意的：${D.W.join('；')}`);{const E=coPE(c),pb=E&&E.k=='pb';L.push(E?`情境表用的${pb?'股價淨值比':'本益比'}：${[['低',E.lo],['中',E.mid],['高',E.hi]].filter(x=>x[1]).map(([k,a])=>`${k} ${pb?f2(a[0]):f1(a[0])} 倍（${a[1]}）`).join('、')}${pb?`；每股淨值約 ${f2(E.bv)} 元`:''}`:`情境表用的倍數：沒有（${coLoss(c)?'近 4 季虧損':'資料不夠'}），不用做情境表`)}L.push(...coMvTxt(c))}
 const o=(S.outlook||{})[c]||{},ep=(o.eps||[]).filter(e=>e.d&&dDays(e.d,TODAY)<=200).sort((a,b)=>a.d<b.d?1:-1);if(ep.length)L.push('之前記下的法人 EPS 預估：'+ep.map(e=>`${e.y} 年 ${e.v}（${e.src||'未註明'}，${e.d}）`).join('；'));
 {const nx=typeof aaNext=='function'?aaNext(c):[];if(nx.length)L.push(`App 已經知道的日期：${nx.join('；')}`)}
 const hp=holdings(S).some(h=>h.ac=='p'&&h.q>0&&cU(h.n)==c);if(M)L.push(`我的部位：${M.own>0?`已持有，占主動 ${M.own.toFixed(1)}%`:hp?'被動帳戶已持有，主動帳戶沒有':'還沒持有'}${M.g?`；「${M.g}」占主動 ${M.gp.toFixed(1)}%`:''}${M.same.length?`（${M.same.map(x=>x+' '+nameOf(x)).join('、')}）`:''}`);{const z=nbOff()?null:nbCor(c);if(z)L.push(nbCorTxt(c,z)+`（1＝同漲同跌；到 ${ckMD(z.d)}）`)}return L.join('\n')}
// 問題（2026-12-30 改版，依據寫在專案文件〈提示詞庫〉）。改版的原因：原本 10 題只看公司，沒有一題在看「現在是不是動手的時機」。
//  1 增資、質押：和之後報酬偏低、崩跌風險有關，證據強　2 營收和預估修正：市場反應慢，證據中到強；現金撐不住的獲利較難持續，證據中
//  3 跌因：有消息的大漲大跌之後會延續；沒有消息的，研究結論不一致，所以「找不到原因」不能當成錯殺
//  5 法人目標價在股價大跌時常常不跟著改，直接用「法人 EPS × 法人本益比」每一格都會說便宜，所以先反推市場現在相信的 EPS，保守情境用已公布的獲利，本益比由 App 給（coPE）
//  7 要求想相反的一面，比叫人客觀有效　4、6、8、9 是合理的研究步驟，沒有能預測報酬的證據
const CO_TAG=['先跳過','資料不足','等價位','等訊號','條件到了'];
const coFY=()=>+TODAY.slice(0,4)+(+TODAY.slice(5,7)>=7?1:0);   // 估值看哪一年的 EPS：7 月起看明年，6 月以前看今年（法人預估才夠多）
const coQs=()=>['排雷（近 1 年）：現金增資、可轉債／ECB、GDR、減資、大股東高比例質押、會計師保留意見、重大訴訟或資安事件。有就寫日期、價格（轉換價、發行價）和稀釋率；查過沒有的寫「沒查到」。',
 `生意和獲利：靠什麼賺錢（一行，寫占營收多少）；最新營收和財報比市場預期高還是低；法人對 ${coFY()} 年 EPS 的預估，近 3 個月上修還是下修（機構、日期、前後數字）；營業現金流跟不跟得上淨利，最近一季有沒有一次性因素（併購、存貨跌價、匯兌、業外）。`,
 `近期為什麼漲跌（最重要）：
   - 先看「漲跌拆開看」的表：主要是大盤、同族群，還是這家公司自己的問題。高點以來和近 20 日分開寫。
   - 表下面列的日子，逐日找前後 2 個交易日內的公告或報導，標明是基本面、募資或籌碼事件、大盤、族群輪動。只寫「跌停」「漲停」沒有寫原因的報導不算。
   - 找不到就寫「找不到原因」。找不到原因不代表是錯殺，也不代表跌完了。`,
 '籌碼：外資、投信、融資、大戶的變化，有沒有查得到的事件可以解釋（指數調整生效日、可轉債或 GDR 的定價與轉換、處置、申報轉讓）。沒有公告或報導就寫「看不出來」，不要用「作帳」「換股」猜。',
 `估值（EPS 一律看 ${coFY()} 年）：
   - 同業表：挑 3 家生意最像的（上面有的直接用，國外同業自己查），列近 4 季本益比、用 ${coFY()} 年預估 EPS 算的本益比、毛利率；金融業改列股價淨值比。景氣循環的公司，說明為什麼本益比容易誤導。
   - 反推：App 已經算出現價相當於每股賺多少。和法人對 ${coFY()} 年的預估差幾成，市場為什麼不信（或比法人更樂觀）。App 沒算的（金融業、虧損）跳過。
   - 情境表：保守＝「近 4 季已公布的 EPS（等於不成長）」和法人最低，取比較低的；基準＝法人中位數；樂觀＝法人最高。各乘上 App 給的低、中、高本益比，不要自己換倍數。法人數字要有日期；只有 1 家就寫「只有 1 家」、樂觀不填，一家都沒有就只做保守，不要自己編。金融業只有一列：每股淨值乘上低、中、高股價淨值比。App 沒給倍數的不做這張表，改寫什麼時候可能轉盈、還缺什麼資料。
   - 表後寫一句：從現價到「保守 × 中」那格（金融業是「每股淨值 × 中」）是漲跌幾成，有沒有超過我能接受的 ${coPref().dd}%。這是把假設攤開來算，大約是一年後的價格，不是目標價，也不是今天的合理價。`,
 '和我手上的重疊：同一個客戶、同一批資本支出、同一個風險；多買這檔，我會更偏向哪裡。',
 '不買的理由：最強的 2 個，各附一個數字或事實。',
 `什麼時候買、什麼時候放棄：
   - 買進理由 2～3 條：公司或產業有哪幾件事必須成立（不是價格）。每條寫看哪個數字、什麼時候公布、變成多少就代表錯了、該放棄。
   - 現在買和再等一下，各要付出什麼代價。
   - 進場訊號 2 個：用「可以盯的價位」和 App 有的數字寫，以收盤價為準；寫清楚兩個要同時成立，還是一個就算。至少一個不是價格。`,
 '日期：近 4 週內可能改變看法的事（App 已經列的不用再寫；沒有就寫「沒有查到」）；再列未來 3 個月已經公布日期的法說、除息、同業或客戶財報。'];
function aaCoText(snap){const C=aaCodes(),ex=(AA.free||'').trim(),t=CK&&CK.mkt&&CK.mkt.taiex,c0=C[0]||'2330',D0='<YYYY-MM-DD>',F=coPref(),P=[`【投資帳本｜${AA_Q.co}】${TODAY}｜指標是 ${CK?CK.d:'—'} 的檢核資料｜快照 ${snap}`];
 const w=aaStaleW();if(w)P.push(w);const many=C.length>1;P.push(`我想判斷這${many?` ${C.length} `:''}家公司值不值得買，以及現在是不是動手的時機。App 給數字，你查資料和挑毛病，決定由我做。`);
 P.push(`【我的條件】\n- 打算放 ${F.h}\n- ${many?'每檔':'這檔'}最多接受從買價跌 ${F.dd}%\n${coHeld().join('\n')}`);
 P.push('【App 資料】'+(C.length?'':'\n（還沒選股票）'));for(const c of C)P.push(aaCoStock(c));
 if(t&&t.c)P.push(`大盤：加權指數 ${f2(t.c)}（${ckMD(CK.d)}），離 250 日高點 ${aaPct((t.c/t.hi250-1)*100)}`);
 P.push(`【請查】${many?'（每一檔都要）':''}\n`+coQs().map((q,i)=>`${i+1}. ${q}`).join('\n')+(ex?`\n補充問題：${ex}`:''));
 P.push(`【規則】
- App 的數字直接用，不用重查（寫「停在」「還沒公布」「對不上」的除外）；你查到的差很多再寫出來。
- 你查的每個數字都附來源和日期。查不到就寫「查不到」，不要用記憶裡的數字。可以自己算的只有第 1 題的稀釋率和第 5 題，算式要寫出來。
- ${aaSrcRule()}
- 媒體只寫「法人」「本土投顧」、沒有寫機構名稱的 EPS，可以放進情境表並標「未具名」，不要放進最後的 json。
- 事實和你的推論分開，推論前面寫【推論】。
- 不給單一目標價，不保證漲跌，不替我下買賣決定。`);
 P.push(`【回答方式】${many?'每檔 ':''}1,300 字以內（表格不算）
1. 第一行：「代號 名稱：標籤」加一句理由。標籤照順序看，第一個符合的就用：
   - 先跳過：排雷有重大問題，或近期下跌主要是基本面變差，而且法人正在下修。
   - 資料不足：第 1 題查不完、App 沒給情境表的倍數，或查不到任何法人對 ${coFY()} 年 EPS 的預估（金融業不看這項）。
   - 等價位：情境表「基準 × 中」低於現價，或「保守 × 中」比現價低超過 ${F.dd}%；金融業看「每股淨值 × 中」比現價低超過 ${F.dd}%。
   - 等訊號：價位可以，但第 8 題的進場訊號還沒成立。
   - 條件到了：價位可以，進場訊號也成立。這不是叫我買，是可以開始寫計畫。
2. 接著照題號 1–${coQs().length} 回答，精簡條列；只有第 5 題用表格。寫完第 7 題後回頭看第一行，不買的理由更強就改標籤。
${many?`3. 全部寫完後，加一張對照表：每檔一列，欄位是標籤、成長、獲利品質、估值、近期跌因、主要風險，每格一句話加一個數字。只寫差在哪裡，不說該選哪一檔。
4`:'3'}. 最後一句：${many?'每檔':''}現在最該盯的 1 個指標或價位。`);
 const eg={format:'投資帳本 v1',ai:'<你的名稱>',q:'co',snap,watch:[{code:c0,tag:'<標籤>',why:'<一句話：為什麼值得追蹤>',wrongIf:'<買進理由裡最重要的一條，變成多少就代表錯了>',risk:'<最大的風險>',entry:[{t:'<進場訊號>',chk:'<看哪個數字、到多少算成立>'}],pillars:[{t:'<第 8 題的買進理由，不是價格>',chk:'<看哪個數字、何時、變成多少代表錯了>'}],peers:['<同業代號>'],buyDip:'<標籤是「等價位」才填：拉回到多少再回來看>',buyAbove:'<進場訊號是站上某個價位才填>',buyMa:'<進場訊號是站上均線才填：月線／季線／半年線>',waitFor:'<在等哪件事，例如下個月營收年增轉正，40 字內；沒有就拿掉>',source:'<主要來源>'}],outlook:[{code:c0,eps:[{year:'<年度>',eps:'<數字>',src:'<機構（引用的媒體）>',date:D0}]}],events:[{date:D0,code:c0,type:'<法說／財報／除息／營收／事件>',note:'<一句重點>'}]};
 P.push(`【匯回 App】最後放一個 \`\`\`json 區塊，照這個格式；< > 換成真實內容，數字不加引號，查不到的整個拿掉，不要加別的欄位。watch 每檔都要放（一檔一筆），tag 照抄第一行的標籤，買進理由放 pillars、進場訊號放 entry，不要混在一起；buyDip、buyAbove、buyMa 是 App 每天拿收盤價比對的提醒價，要和前面寫的價位一致，沒寫到就整個拿掉；EPS 沒有機構名稱和日期的不要放：\n${JSON.stringify(eg)}`);return P.join('\n\n')}
