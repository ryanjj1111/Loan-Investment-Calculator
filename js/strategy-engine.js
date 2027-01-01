// 策略日誌：計算（純函式，不碰畫面；可用 node 測試）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/
// 依賴 engine.js：num、cU、bmC、hasInit、tradeAmt、holdings、sDate、TODAY
// 這裡的計算只讀交易紀錄與現價，不會改變任何信貸的計算結果。

const ST_CAP={stock:20,group:40};
const ST_STATUS=[['plan','規劃中'],['hold','持有中'],['exit','已出場']];
const ST_EXIT=[['invalid','理由失效'],['target','達到估值目標'],['stop','停損'],['timeout','超過持有期限'],['conv','轉換到其他策略'],['drop','放棄（沒買）'],['other','其他']];
const ST_FIELDS=['name','logic','term','screen','entry','exit','holdMin','holdMax','capStock','capGroup','capStrat','stopPct','stopTech','riskPct','rr','addDays','addPx','addPxPct','addHalt','sizeStop','sysStop'];
// 期別：買之前先決定打算持有多久，再選對應的策略
const ST_TERM=[['短','短期（1～8 週）'],['中','中期（2～12 個月）'],['長','長期（1 年以上）']];
const stTermN=k=>(ST_TERM.find(x=>x[0]==k)||['',''])[1];
// 技術停損：和固定 % 停損一起算，取離現價比較近（比較高）的那個
const ST_STOPT=[['','（只用固定 %）'],['lo20','跌破進場前 20 日最低收盤'],['ma20','跌破月線'],['ma20-3','跌破月線 −3%'],['ma60-5','跌破季線 −5%'],['lo250','跌破近一年最低收盤'],['brk-5','跌回突破點（前 60 日高點）−5%'],['ma60-5|lo250','季線 −5% 或近一年最低收盤']];
// 範例策略（2026-11-15）：新的設定檔與重置後預設放這 3 個；條件都用 App 能自動判斷的寫法，評估一打開就能用
const ST_TPL=[
 {name:"範例：核心長抱",term:"長",logic:"獲利穩定、財務健康的公司，估值不貴時分批買進、長期持有；估值過高先賣一半，基本面轉差就出場。（範例：只是示範怎麼寫，不是投資建議；請依自己的方法修改或刪除）",screen:"【選什麼：全部符合】\n1. 近3年EPS穩定\n2. 近4季EPS合計>0\n3. 負債比<60%\n4. 自由現金流為正",entry:"【何時買：至少 1 項】\n1. 本益比≤近5年本益比中位數\n2. 大盤從高點回檔≥10%\n【買多少】分 2 批、每批 1/2",exit:"1. 本益比到近5年區間上緣：賣出一半\n2. 理由失效：EPS連2季年減\n3. 停損：跌破均價−25%",holdMin:12,holdMax:60,capStock:20,capGroup:40,stopPct:25,riskPct:1},
 {name:"範例：營收成長",term:"中",logic:"營收連續高成長、股價趨勢向上的公司，順勢買進；成長停下來或跌破季線就出場。（範例：只是示範怎麼寫，不是投資建議；請依自己的方法修改或刪除）",screen:"【選什麼：全部符合】\n1. 月營收年增率連3個月>20%\n2. 毛利率沒有連2季下滑\n3. 近20日平均成交量≥1,000張",entry:"【何時買：至少 2 項】\n1. 股價位於季線與半年線之上\n2. 突破前波高點或整理區\n3. 外資近5日合計買超\n【不買：任一項成立】\n1. 融資餘額近10日增加超過20%\n【買多少】分 2 批、每批 1/2",exit:"1. 理由失效：月營收年增率轉負連2個月\n2. 收盤跌破季線：全部賣出\n3. 從最高收盤回落15%：賣出一半\n4. 停損：跌破均價−12%",holdMin:3,holdMax:12,capStock:15,capGroup:35,stopPct:12,riskPct:1},
 {name:"範例：低基期價值",term:"長",logic:"股價淨值比在歷史低檔、仍有獲利的公司，等股價止跌再分批買；估值回到歷史高檔先賣一半。（範例：只是示範怎麼寫，不是投資建議；請依自己的方法修改或刪除）",screen:"【選什麼：全部符合】\n1. 股價淨值比落在近10年區間的下1/3\n2. 近4季EPS合計>0\n3. 負債比<50%",entry:"【何時買：至少 1 項】\n1. 收盤站回月線\n2. 月營收年增率由負轉正\n【買多少】分 3 批、每批 1/3",exit:"1. 股價淨值比到近10年區間上1/3：賣出一半\n2. 理由失效：EPS連2季年減\n3. 停損：跌破均價−15%\n4. 持有超過24個月：重新評估",holdMin:6,holdMax:24,capStock:15,capGroup:35,stopPct:15,riskPct:1}];
// 新的設定檔：策略庫和論點都是空的才放範例（stSeed 記號避免刪光後又自己跑回來）
function stSeed(S,force){if(!force&&(S.stSeed||(S.strategies||[]).length||(S.theses||[]).length))return 0;S.strategies=S.strategies||[];const add=[];for(const t of ST_TPL){if(S.strategies.some(x=>x.name==t.name))continue;const st=stNewStrategy(S,t);S.strategies.push(st);add.push(st.id)}S.stEvid=S.stEvid||{};for(const id of add)if(!S.stEvid[id])S.stEvid[id]='none';S.stSeed=1;return add.length}


const stStrat=(S,id)=>(S.strategies||[]).find(s=>s.id==id)||null;
// 不歸類（2026-11-12）：撥款前持股進不了任何策略時，不硬套策略。沒有策略的出場規則，只有論點停損價和重新評估日（reviewD）；
// 不算策略績效；每筆風險上限用 ST_U_RISK。標成不歸類的論點仍然要有停損價（提醒列會催）
const ST_U='U',ST_U_RISK=1.5,stIsU=T=>!!T&&T.sid==ST_U,stRiskCap=T=>stIsU(T)?ST_U_RISK:num((stVerSnap(S,T)||stStrat(S,T.sid)||{}).riskPct),stSidN=T=>stIsU(T)?'不歸類':(T&&T.sid)||'未指定';
const stThesis=(S,id)=>(S.theses||[]).find(t=>t.id==id)||null;
const stStatusN=k=>k=='build'?'持有中':(ST_STATUS.find(x=>x[0]==k)||['',''])[1];
function stNextId(list,pfx,w){let n=0;for(const x of list||[]){const m=new RegExp('^'+pfx+'(\\d+)$').exec(x.id||'');if(m)n=Math.max(n,+m[1])}return pfx+String(n+1).padStart(w,'0')}
// 論點跟隨的策略版本的內容：跟最新版本就是策略本身，舊版本用版本紀錄的快照；找不到快照時回傳 null（新欄位不套用到舊論點）
function stVerSnap(S,T){const st=T&&stStrat(S,T.sid);if(!st)return null;const v=+T.sver||+st.ver;if(v==+st.ver)return st;const h=(st.hist||[]).find(x=>+x.ver==v);return h&&h.snap?h.snap:null}
// 事件要不要提醒（2026-12-09）：沒有代號的照列；有代號的只列還有持股（台股、美股）、有進行中論點，或在觀察名單的股票。
// 賣光或放棄的股票，事件不刪，只是不提醒；之後再買回來或加回觀察名單會再出現
function evLive(S){const L=new Set();try{for(const h of holdings(S))if(h.q>0)L.add(cU(h.n))}catch(e){}
 for(const T of S.theses||[])if(T.status!='exit')L.add(cU(T.code));for(const w of Array.isArray(S.watch)?S.watch:[])if(w&&w.c)L.add(cU(w.c));
 try{if(typeof usOn=='function'&&usOn(S))for(const r of usCalc(S.us,null).rows)if(r.q>0)L.add(cU(r.n))}catch(e){}
 return e=>!e.code||L.has(cU(e.code))}
// 同一天、同一檔、同類型的事件合併成一筆（備註接在一起，ids 是全部的 id，按完成時一起完成）
function evMerge(L){const M=new Map(),o=[];for(const e of L){const k=`${e.date}|${cU(e.code)}|${e.type||''}`;let m=M.get(k);
 if(!m){m=Object.assign({},e,{ids:[e.id],note:e.note||''});M.set(k,m);o.push(m);continue}m.ids.push(e.id);if(e.note&&!String(m.note).split('；').includes(e.note))m.note=m.note?m.note+'；'+e.note:e.note}return o}
function stSnapOf(st){const o={};ST_FIELDS.forEach(k=>o[k]=st[k]??'');return o}
// 目前內容和最新一個版本的內容不同＝有尚未存成版本的修改
function stDirty(st){const h=(st.hist||[]).slice(-1)[0];return!h||JSON.stringify(stSnapOf(h.snap))!=JSON.stringify(stSnapOf(st))}
function stNewStrategy(S,tpl,date){const st=Object.assign({id:stNextId(S.strategies,'S',2),ver:1,on:1},stSnapOf(tpl||{name:'新策略',holdMin:3,holdMax:12,capStock:ST_CAP.stock,capGroup:ST_CAP.group}));st.hist=[{ver:1,date:date||TODAY,reason:'初版',snap:stSnapOf(st)}];return st}
// 論點編號不重複使用：合併刪掉的編號記在 S.thMax（之前刪掉 T010 再建新論點，會又叫 T010，紀錄裡的「原 T010」就對不上）
const stThId=S=>{let id=stNextId(S.theses,'T',3);const n=+id.slice(1),m=+S.thMax||0;return n>m?id:'T'+String(m+1).padStart(3,'0')};
function stNewThesis(S,o){return Object.assign({id:stThId(S),code:'',sid:'',sver:1,status:'plan',created:TODAY,why:'',wrongIf:'',expectM:'',plan:[],target:'',tgtPx:'',stop:'',useInit:0,reviews:[],exit:{date:'',reason:'',followed:'',note:''}},o||{})}
const addMon=(d,m)=>{const t=new Date(d+'T00:00:00Z');t.setUTCMonth(t.getUTCMonth()+(+m||0));return t.toISOString().slice(0,10)};
const dDays=(a,b)=>(Date.parse(b)-Date.parse(a))/864e5;

// 某日期的基準 ETF 價格：交易上手填 > 同日結算的現價 > 同日在持股表填的現價 > 撥款日價格
function stBmPx(S,dt,explicit){const b=num(explicit);if(b!=null)return b;const c=bmC(S);
 for(const s of S.snaps||[])if(sDate(s)==dt&&s.pxs&&num(s.pxs[c])!=null)return num(s.pxs[c]);
 if((S.pxd||{})[c]==dt&&num((S.px||{})[c])!=null)return num(S.px[c]);
 if(typeof PXH!='undefined'&&PXH[dt]&&num(PXH[dt][c])!=null)return num(PXH[dt][c]);
 if(dt==S.dd&&num(S.p0050)!=null)return num(S.p0050);return null}

// 日報酬的 XIRR（年化，%）
function xirrD(fl){if(fl.length<2)return null;const t0=Date.parse(fl[0].d);const f=r=>fl.reduce((a,c)=>a+c.v/Math.pow(1+r,(Date.parse(c.d)-t0)/864e5/365),0);
 let lo=-0.99,hi=10;if(!(fl.some(x=>x.v<0)&&fl.some(x=>x.v>0)))return null;if(f(lo)*f(hi)>0)return null;for(let i=0;i<120;i++){const m=(lo+hi)/2;f(lo)*f(m)<=0?hi=m:lo=m}return(lo+hi)/2*100}

// ================= 公開除權息資料的現金股利（2026-12-11）=================
// 「和 0050 比」「撥款後損益」「資產趨勢的同金流 0050」「策略績效」的配息改用公開資料（data/ck/adj.json：除息日、每股現金股利）：
// 除息日當天入帳＝除息日前一天收盤持有的股數 × 每股股利；自己的持股和 0050 同一天入帳，不看配息紀錄（月結不一定每個月做）。
// 之前：自己的配息要記了配息、到發放日才算，0050 在除息日就算 → 除息到發放之間自己這邊偏低；沒記配息就整筆漏掉。
// 公開資料涵蓋的月份（ADJC）以前、或還沒讀到公開資料時（離線），照舊用配息紀錄。
// 信貸計算、「💼 損益總覽」（和券商 App 一樣，實際入帳才算）不受影響，仍用配息紀錄。
let ADJ=null,ADJC='';
async function adjLoad(){try{const[j,p]=await Promise.all([pxGet('ck/adj.json'),pxGet('mkt/pay.json')]);if(p&&p.ev&&typeof PAY!='undefined')PAY=p.ev;if(j&&j.ev){ADJ=j.ev;const m=Object.keys(j.mon||{}).filter(k=>/-x\|/.test(k)).map(k=>k.split('|')[1]).sort();ADJC=m.length?m[0]+'-01':'';if(typeof ckRefresh=='function')ckRefresh();if(typeof divQueue=='function')divQueue(50)}}catch(e){}}
const adjOn=d=>!!ADJ&&!!ADJC&&!!d&&d>=ADJC;
// 某檔的現金股利（除息日、每股），只取公開資料涵蓋期間、今天以前
function adjDivs(c){if(!ADJ)return[];const m={};for(const e of ADJ[cU(c)]||[]){const v=+e[4];if(e[3]=='x'&&v>0&&adjOn(e[0])&&e[0]<=TODAY)m[e[0]]=v}return Object.keys(m).sort().map(d=>({d,dps:m[d]}))}
const adjPrev=d=>new Date(Date.parse(d)-864e5).toISOString().slice(0,10);
// 撥款日之後（不含撥款日）自己持股的配息：[{d,c,ac,q,dps,v}]；ac 不填＝全部。公開資料涵蓋以前的部分用配息紀錄（發放日入帳）
function asDivPub(S,ac){const out=[],keys=new Set(),from=S.dd||'';
 if(hasInit(S))for(const r of S.init){const a=r.ac=='a'?'a':'p';if(!ac||a==ac)keys.add(a+'|'+cU(r.n))}
 for(const x of S.trades||[]){if(!x.dt||!cU(x.n))continue;const a=x.ac=='a'?'a':'p';if(!ac||a==ac)keys.add(a+'|'+cU(x.n))}
 for(const k of keys){const[a,c]=k.split('|');for(const e of adjDivs(c)){if(e.d<=from)continue;const q=sharesAt(S,adjPrev(e.d))[k]||0;if(q>0)out.push({d:e.d,c,ac:a,q,dps:e.dps,v:q*e.dps})}}
 // 公開資料涵蓋以前（或沒讀到）：配息紀錄
 for(const x of S.trades||[]){if(x.k!='div'||!x.dt||!cU(x.n)||adjOn(x.dt))continue;const a=x.ac=='a'?'a':'p';if(ac&&a!=ac)continue;const m=tradeAmt(S,x),d=x.pdt||x.dt;if(m.cash&&d<=TODAY)out.push({d,c:cU(x.n),ac:a,q:m.q,dps:num(x.dps),v:m.cash,rec:1})}
 return out.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0)}

// 基準 ETF 的配息（依除息日；同一天只算一次）：公開資料涵蓋期間用公開資料，之前用配息紀錄
function stBmDivs(S){const c=bmC(S),m={};for(const x of S.trades||[]){if(x.k!='div'||cU(x.n)!=c||!x.dt||adjOn(x.dt))continue;const d=num(x.dps);if(d!=null)m[x.dt]=d}
 for(const e of adjDivs(c))m[e.d]=e.dps;return Object.keys(m).sort().map(d=>({d,dps:m[d]}))}

// 跑一個「桶」的事件，算出損益與報酬。events：{d,k:'buy'|'sell'|'sdiv'|'div'|'divU',...}
function stRun(S,code,events,opt){opt=opt||{};const asOf=opt.asOf||events.reduce((m,e)=>e.d&&e.d>m?e.d:m,TODAY),pxm=opt.px||S.px||{},px=num(pxm[code]),bmc=bmC(S),bmNow=num(pxm[bmc]);
 const bd=stBmDivs(S).map(z=>({d:z.d,k:'bmdiv',dps:z.dps}));
 // 配息（2026-12-11）：公開資料涵蓋期間不用配息紀錄，改成除息日當天「這個桶當時的股數 × 每股股利」（divP）
 const dp=adjDivs(code).map(z=>({d:z.d,k:'divP',dps:z.dps}));
 const ev=events.filter(e=>e.d&&e.d<=asOf&&!((e.k=='div'||e.k=='divU')&&adjOn(e.d))).concat(bd.filter(z=>z.d<=asOf),dp.filter(z=>z.d<=asOf)).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:((a.k.startsWith('div')||a.k=='bmdiv')?0:1)-((b.k.startsWith('div')||b.k=='bmdiv')?0:1));
 let q=0,cost=0,real=0,div=0,inv=0,first=null,last=null,bmU=0,bmCost=0,bmCash=0;const miss=[],fl=[];
 for(const e of ev){
  if(e.k=='buy'){if(!first)first=e.d;const amt=e.g+e.fee;q+=e.q;cost+=amt;inv+=amt;fl.push({d:e.d,v:-amt});if(e.bm!=null){bmU+=amt/e.bm;bmCost+=amt}else miss.push(e)}
  else if(e.k=='sell'){const u=Math.min(e.q,q);if(u<=0)continue;const avg=cost/q,fr=u/q,cash=e.cash*(u/e.q);cost-=avg*u;real+=cash-avg*u;q-=u;fl.push({d:e.d,v:cash});last=e.d;if(e.bm!=null){const su=bmU*fr;bmCash+=su*e.bm;bmU-=su}else miss.push(e)}
  else if(e.k=='sdiv'){if(q>0||first)q+=e.q}
  else if(e.k=='convOut'){if(q<=0)continue;const cash=q*e.px;real+=cash-cost;cost=0;fl.push({d:e.d,v:cash});last=e.d;if(e.bm!=null){bmCash+=bmU*e.bm;bmU=0}else miss.push(e);q=0}
  else if(e.k=='div'){div+=e.cash;fl.push({d:e.pd||e.d,v:e.cash})}
  else if(e.k=='divU'){const m=tradeAmt(S,e.x),tot=m.q||0;if(tot>0&&q>0){const v=m.cash*Math.min(1,q/tot);div+=v;fl.push({d:e.x.pdt||e.x.dt,v})}}
  else if(e.k=='divP'){if(q>0){const v=q*e.dps;div+=v;fl.push({d:e.d,v})}}
  else if(e.k=='bmdiv'){if(bmU>0)bmCash+=bmU*e.dps}}
 const open=q>0.0001,mv=open?(px!=null?q*px:null):0,un=open?(mv!=null?mv-cost:null):0,pl=un==null?null:real+un+div,ret=inv>0&&pl!=null?pl/inv*100:null;
 const end=opt.exitDate||(open?asOf:(last||asOf));
 if(open&&mv!=null)fl.push({d:asOf,v:mv});fl.sort((a,b)=>a.d<b.d?-1:1);
 const xr=pl!=null?xirrD(fl):null,days=first?Math.max(0,dDays(first,end)):0;
 let bmRet=null;if(inv>0&&!miss.length&&bmCost>0){const bmEnd=bmU>1e-9?(bmNow!=null?bmU*bmNow:null):0;if(bmEnd!=null)bmRet=(bmCash+bmEnd-bmCost)/bmCost*100}
 return{code,q,cost,real,un,div,inv,pl,ret,xr,days,first,end,open,mv,px,bmRet,ex:ret!=null&&bmRet!=null?ret-bmRet:null,miss,bmNowMiss:open&&bmNow==null}}

// 論點的事件：期初持股（選擇納入時）＋歸屬此論點的交易＋沒歸類的配息依股數比例分配
// 策略起算：撥款前就有的持股，在建立論點那天（或自己填的起算日）才歸到策略，
// 策略的損益、持有天數、vs 0050、均價都從起算日的收盤價開始算；實際帳戶損益看資產頁的「💼 損益總覽」
function stBaseClose(S,c,d){const K=typeof ckAdjF=='function'?ckAdjF(c,d):1;if(typeof PXH!='undefined'&&PXH[d]&&num(PXH[d][c])!=null)return{v:+(num(PXH[d][c])*K).toFixed(2),fix:1};
 const pd=(S.pxd||{})[c],v=num((S.px||{})[c]);if(v!=null&&pd==d)return{v,fix:1};if(v!=null&&d>=TODAY&&(!pd||pd<=d))return{v,fix:0};return null}
function stBase(S,T){if(!+T.useInit||!hasInit(S))return null;const d=T.baseD||T.created;if(!d||!S.dd||d<=S.dd)return null;
 const m=num(T.basePx),au=String(T.baseAuto||'');if(m!=null&&!(au&&au.endsWith('|'+m)&&au!=d+'|'+m))return{d,px:m,src:au==d+'|'+m?'收盤':'填'};const b=stBaseClose(S,cU(T.code),d);return b?{d,px:b.v,src:b.fix?'收盤':'暫用現價'}:{d,px:null,src:''}}
function stThesisEvents(S,T,B){const c=cU(T.code),ev=[];if(B===undefined)B=stBase(S,T);const on=B&&B.px!=null;
 // 轉換來的論點：承接舊論點的股數，用轉換當天收盤當起算價（不產生交易）
 if(T.convFrom&&num(T.convFrom.px)!=null&&(+T.convFrom.q||0)>0){const z=T.convFrom,q=+z.q;ev.push({d:z.d,k:'buy',q,g:q*z.px,fee:0,tax:0,cash:-q*z.px,bm:stBmPx(S,z.d,null),conv:1})}
 if(+T.useInit&&hasInit(S)){let q=0,cost=0;for(const r of S.init)if(r.ac=='a'&&cU(r.n)==c){q+=+r.q||0;cost+=(+r.q||0)*(+r.px||0)}
  if(on){for(const x of S.trades||[])if(x.thesisId==T.id&&x.dt&&x.dt<B.d){const n=num(x.q)||0;if(x.k=='buy'||x.k=='sdiv')q+=n;else if(x.k=='sell')q-=n}
   if(q>0)ev.push({d:B.d,k:'buy',q,g:q*B.px,fee:0,tax:0,cash:-q*B.px,bm:stBmPx(S,B.d,null),init:1,base:1})}
  else if(q>0)ev.push({d:S.dd,k:'buy',q,g:cost,fee:0,tax:0,cash:-cost,bm:stBmPx(S,S.dd,null),init:1})}
 for(const x of S.trades||[]){if(!x.dt||cU(x.n)!=c)continue;if(on&&x.dt<B.d)continue;
  if(on&&x.k=='div'&&x.dt==B.d)continue;
  if(x.thesisId==T.id){const m=tradeAmt(S,x);if(x.k=='buy'||x.k=='sell')ev.push({d:x.dt,k:x.k,q:num(x.q)||0,g:m.g,fee:m.fee,tax:m.tax,cash:m.cash,bm:stBmPx(S,x.dt,x.bmPx),id:x.id});else if(x.k=='sdiv')ev.push({d:x.dt,k:'sdiv',q:num(x.q)||0});else if(x.k=='div')ev.push({d:x.dt,pd:x.pdt||x.dt,k:'div',cash:m.cash})}
  else if(!x.thesisId&&x.k=='div'&&x.ac=='a')ev.push({d:x.dt,k:'divU',x})}
 // 轉換結案的論點：當天收盤把剩下的股數結算（不產生交易）
 if(T.exit&&T.exit.reason=='conv'&&num(T.exit.px)!=null&&T.exit.date)ev.push({d:T.exit.date,k:'convOut',px:num(T.exit.px),bm:stBmPx(S,T.exit.date,null)});
 return ev}
function stPerf(S,T,opt){const B=stBase(S,T),r=stRun(S,cU(T.code),stThesisEvents(S,T,B),Object.assign({exitDate:T.status=='exit'&&T.exit&&T.exit.date?T.exit.date:null},opt||{}));r.base=B&&B.px!=null?B:null;return r}
// 交易日（只扣週末，國定假日不扣）：a 之後到 b 有幾個交易日；a 加 n 個交易日是哪天
function stTD(a,b){let n=0;const d=new Date(a+'T00:00:00Z'),e=new Date(b+'T00:00:00Z');while(d<e){d.setUTCDate(d.getUTCDate()+1);const w=d.getUTCDay();if(w&&w<6)n++}return n}
function stTDAdd(a,n){const d=new Date(a+'T00:00:00Z');while(n>0){d.setUTCDate(d.getUTCDate()+1);const w=d.getUTCDay();if(w&&w<6)n--}return d.toISOString().slice(0,10)}
const stMD=d=>d?String(d).slice(5).replace('-','/'):'';
// 加碼的限制：間隔幾個交易日、比上一批低或高幾 %、跌破第 1 批買價 −N% 暫停加碼
// 回傳 {wait:'還不能加碼的原因', halt:'暫停加碼的原因'}，都沒有＝null
function stAddGate(S,T,st){if(!st||T.status!='hold')return null;const B=(S.trades||[]).filter(x=>x.thesisId==T.id&&x.k=='buy'&&x.dt&&num(x.px)!=null).sort((a,b)=>a.dt<b.dt?-1:a.dt>b.dt?1:0),bs=stBase(S,T);
 const AK=(d,v)=>typeof ckAdjF=='function'?+(v*ckAdjF(T.code,d)).toFixed(2):v,first=B.length?{d:B[0].dt,px:AK(B[0].dt,num(B[0].px)),lb:'第 1 批'}:bs&&bs.px!=null?{d:bs.d,px:bs.px,lb:'起算價'}:null,last=B.length?{d:B[B.length-1].dt,px:AK(B[B.length-1].dt,num(B[B.length-1].px)),lb:'上一批'}:first;
 if(!last)return null;const px=num((S.px||{})[cU(T.code)]),o={},nd=num(st.addDays),pp=num(st.addPxPct),hp=num(st.addHalt),lb=last.lb=='起算價'?'起算日':'上一批';
 if(nd){const n=stTD(last.d,TODAY);if(n<nd)o.wait=`${lb} ${stMD(last.d)} ${n?`買（隔 ${n} 個交易日）`:'才買'}，要隔 ${nd} 個交易日，約 ${stMD(stTDAdd(last.d,nd))} 後再看`}
 if(!o.wait&&pp&&(st.addPx=='down'||st.addPx=='up')&&px!=null&&last.px){const dn=st.addPx=='down',th=last.px*(dn?1-pp/100:1+pp/100);if(dn?px>th:px<th)o.wait=`要比${lb=='起算日'?'起算價':'上一批買價'} ${last.px} ${dn?'低':'高'} ${pp}% 以上（${dn?'≤':'≥'} ${th.toFixed(1)}），現價 ${px}`}
 if(hp&&px!=null&&first&&first.px){const th=first.px*(1-hp/100);if(px<th)o.halt=`跌破${first.lb=='起算價'?'起算價':'第 1 批買價'} ${first.px} −${hp}%（${th.toFixed(1)}）`}
 return o.wait||o.halt?o:null}
// 暫停加碼（2026-11-23）：跌破第 1 批買價 −N%（策略「暫停加碼」欄）→ 當成【不買】的一條自動判斷
// 回傳 {t 條件文字, v 成立與否, why 說明, th 門檻}；不是持有中的論點或策略沒填＝null
function stHaltChk(S,T,st){if(!st||!T||T.status!='hold')return null;const hp=num(st.addHalt);if(!hp)return null;
 const B=(S.trades||[]).filter(x=>x.thesisId==T.id&&x.k=='buy'&&x.dt&&num(x.px)!=null).sort((a,b)=>a.dt<b.dt?-1:a.dt>b.dt?1:0),bs=stBase(S,T);
 const AK=(d,v)=>typeof ckAdjF=='function'?+(v*ckAdjF(T.code,d)).toFixed(2):v,first=B.length?{px:AK(B[0].dt,num(B[0].px)),lb:'第 1 批買價'}:bs&&bs.px!=null?{px:bs.px,lb:'起算價'}:null;
 const t=`〔技〕跌破${first?first.lb:'第 1 批買價'} −${hp}% 暫停加碼（加碼規則）`;if(!first||!first.px)return{t,v:null,why:'還沒有第 1 批買價'};
 const px=num((S.px||{})[cU(T.code)]),th=first.px*(1-hp/100),thT=(Math.round(th*10)/10).toLocaleString();
 if(px==null)return{t,v:null,why:`門檻 ${thT}（${first.lb} ${first.px.toLocaleString()} −${hp}%），沒有現價`,th};
 return{t,v:px<th,why:`現價 ${px.toLocaleString()}，${first.lb} ${first.px.toLocaleString()} −${hp}% ＝ ${thT}`,th}}
// 停損和現價（2026-11-23）：停損 ≥ 現價＝停損已觸發、還沒賣；不能寫成「距現價 +22.5%」
const stStopBroken=(stop,px)=>stop!=null&&px!=null&&stop>=px;
function stStopTxt(stop,px,short){if(stop==null||px==null)return'';if(stStopBroken(stop,px))return short?`停損已觸發（低於停損 ${((1-px/stop)*100).toFixed(1)}%）`:`停損 ${stop} 已觸發、還沒執行（現價比停損低 ${((1-px/stop)*100).toFixed(1)}%）`;return`離停損 ${((stop/px-1)*100).toFixed(1)}%`}
// 風險上限（2026-11-23）：壓力虧損超過剩下的虧損額度 → 所有買進 ⛔；90% 以上提醒（2027-01-01 前是 75%，幾乎天天出現）；信貸虧損用量到「停止加碼」門檻 → 停止加碼（策略勾了「只用原有資金」ownCash 的只提醒）
// 回傳 {block:'不能買的原因', warn:'提醒'}；算不出來（還沒填結算現金等）＝{}
let ST_RG=null;const ST_HEAT_WARN=0.9;
function stRiskGate(S,sid){const now=Date.now();if(!ST_RG||now-ST_RG.t>800){let H=null;try{H=typeof asHeatCap=='function'?asHeatCap(S):null}catch(e){}ST_RG={t:now,H}}
 const H=ST_RG.H,o={};if(!H||H.tot==null||H.cap==null)return o;const r=H.cap>0?H.tot/H.cap:Infinity,W=v=>(v/1e4).toFixed(2);
 if(H.tot>H.cap)o.block=`超過風險上限：壓力虧損 ${W(H.tot)} 萬，大於剩下的虧損額度 ${W(H.cap)} 萬`;
 const l1=(S.rules||[]).find(x=>x.k=='loss1'),use=H.L?num(H.L.used):null;
 if(!o.block&&l1&&l1.on&&use!=null&&use>=num(l1.th)){const st=(S.strategies||[]).find(x=>x.id==sid);if(st&&+st.ownCash)o.warn=`信貸虧損用量 ${use.toFixed(1)}%（≥ ${l1.th}%）：停止加碼，${sid} 只能用原有資金`;else o.block=`停止加碼：信貸虧損用量 ${use.toFixed(1)}%（≥ ${l1.th}%）`}
 if(!o.block&&!o.warn&&r>=ST_HEAT_WARN)o.warn=`接近風險上限：壓力虧損 ${W(H.tot)}／剩下額度 ${W(H.cap)} 萬（${Math.round(r*100)}%），緩衝剩 ${W(H.cap-H.tot)} 萬`;
 return o}
// 買進股數（2026-11-23，評估、記交易、問 AI 共用）：每筆風險算的股數 × 比例，再受個股、主題、策略合計、【買多少】每批、壓力虧損剩餘額度限制
// 停損離現價不到 3% 時，股數改用策略預設停損（沒填用 15%）算，避免停損太近讓股數暴增
// 策略有填「算股數的停損距離至少 %」（sizeStop，2026-12-07）時，停損距離比它近就用它算股數；停損價本身不變
// 上限一律把要用的策略（st）算進去：這檔還沒有論點時，也要套用這個策略的個股、主題上限（2026-12-07 修正）
const ST_MIN_STOP=3,ST_DEF_STOP=15;
// 【買多少】寫的每批上限：「每次加碼不超過該檔上限的 1/4」→ 個股上限 × 1/4；「每批不超過主動部位的 5%」→ 5%
function stBatchCap(st,cap){const t=String(st&&st.entry||'');let m=t.match(/每(?:次|批)[^。；;\n]{0,8}?不超過(?:該檔|個股|這檔)?(?:的)?上限的\s*(\d+)\s*\/\s*(\d+)/);if(m&&cap&&+m[2])return cap*m[1]/m[2];
 m=t.match(/每(?:次|批)[^。；;\n]{0,8}?不超過主動(?:部位|資本)?的\s*(\d+(?:\.\d+)?)\s*%/);return m?+m[1]:null}
function stBuyQty(S,c,st,px,stop,frac){c=cU(c);px=num(px);if(!px||!st)return null;const E=stExposure(S);if(!(E.tot>0))return null;
 let gap=stop!=null&&stop<px?(1-stop/px)*100:null,warn='';const def=num(st.stopPct)||ST_DEF_STOP;
 if(gap==null){gap=def;warn=stop!=null&&stop>=px?`停損 ${stop} 不在現價之下，股數用預設停損 ${def}% 算`:''}
 else if(gap<ST_MIN_STOP){warn=`停損只離現價 ${gap.toFixed(1)}%，太近：股數改用預設停損 ${def}% 算`;gap=def}
 const rk=num(st.riskPct);if(!rk)return{q:null,warn:warn||'策略沒填每筆風險，算不出股數'};
 const ss=num(st.sizeStop),gs=ss&&gap<ss?ss:gap;
 const base=E.tot*rk/100,q0=Math.floor(Math.floor(base/(px*gs/100))*(frac==null?1:frac)),cs=stCapStock(S,c,st);
 const g=stGrpOf(S,c)[0],L=[['每筆風險'+(gs>gap?`（停損距離用 ${ss}% 算）`:'')+(frac!=null&&frac<1?' × 第 1 批比例':''),q0],['個股上限',Math.floor(Math.max(0,cs/100*E.tot-(E.by[c]||0))/px)]];
 if(g)L.push([`主題「${g}」上限`,Math.floor(Math.max(0,stCapGroup(S,g,st)/100*E.tot-(E.grp[g]||0))/px)]);
 const ca=num(st.capStrat);if(ca){const cc=new Set((S.theses||[]).filter(T=>T.sid==st.id&&T.status!='exit').map(T=>cU(T.code)));let v=0;for(const x of cc)v+=E.by[x]||0;L.push([`策略 ${st.id} 合計上限`,Math.floor(Math.max(0,ca/100*E.tot-v)/px)])}
 const pb=stBatchCap(st,cs);if(pb)L.push(['【買多少】每批上限',Math.floor(pb/100*E.tot/px)]);
 let H=null;try{H=typeof asHeatCap=='function'?asHeatCap(S):null}catch(e){}const room=H&&H.cap!=null&&H.tot!=null?H.cap-H.tot:null;
 if(room!=null&&H.q)L.push(['壓力虧損剩餘',Math.floor(Math.max(0,room)/((px*gap/100)*H.q))]);
 const mn=L.reduce((a,b)=>b[1]<a[1]?b:a),rg=stRiskGate(S,st.id);
 return{q:rg.block?0:mn[1],by:rg.block?rg.block:mn[0],q0,gap,gs,cs,warn,block:rg.block||'',rwarn:rg.warn||'',H,room,g,E}}
// 起算日的收盤價抓到後寫進論點，之後就固定
function stBaseFix(S){let ch=0;for(const T of S.theses||[]){const B=stBase(S,T);if(!B||B.src!='收盤'||num(T.basePx)===B.px)continue;T.basePx=B.px;T.baseAuto=B.d+'|'+B.px;T.baseD=T.baseD||B.d;ch++}return ch}

// 沒有歸類的部位：每檔分成「未分類」與「期初持股」兩個桶；沒歸類的賣出先扣未分類的股數，不夠再扣期初持股
function stUntagged(S,ac){const adopted=new Set((S.theses||[]).filter(T=>+T.useInit).map(T=>cU(T.code)));const codes=new Set();
 for(const x of S.trades||[])if(!x.thesisId&&(x.ac=='a'?'a':'p')==ac&&cU(x.n)&&x.k!='div')codes.add(cU(x.n));
 if(hasInit(S))for(const r of S.init)if((r.ac=='a'?'a':'p')==ac&&cU(r.n)&&(+r.q||0)>0)codes.add(cU(r.n));
 const unc=[],ini=[];
 for(const c of codes){let iq=0,icost=0;if(hasInit(S)&&!adopted.has(c))for(const r of S.init)if((r.ac=='a'?'a':'p')==ac&&cU(r.n)==c){iq+=+r.q||0;icost+=(+r.q||0)*(+r.px||0)}
  const U=[],I=[];if(iq>0)I.push({d:S.dd,k:'buy',q:iq,g:icost,fee:0,tax:0,cash:-icost,bm:stBmPx(S,S.dd,null)});
  const tr=(S.trades||[]).filter(x=>!x.thesisId&&(x.ac=='a'?'a':'p')==ac&&cU(x.n)==c&&x.dt&&x.k!='div').sort((a,b)=>a.dt<b.dt?-1:a.dt>b.dt?1:0);let uq=0,rq=iq;
  for(const x of tr){const m=tradeAmt(S,x),q=num(x.q)||0,bm=stBmPx(S,x.dt,x.bmPx);
   if(x.k=='buy'){U.push({d:x.dt,k:'buy',q,g:m.g,fee:m.fee,tax:m.tax,cash:m.cash,bm,id:x.id});uq+=q}
   else if(x.k=='sdiv'){const t=uq+rq;if(t>0){const a=q*uq/t;U.push({d:x.dt,k:'sdiv',q:a});I.push({d:x.dt,k:'sdiv',q:q-a});uq+=a;rq+=q-a}}
   else if(x.k=='sell'){const u1=Math.min(q,uq),u2=Math.min(q-u1,rq);if(u1>0)U.push({d:x.dt,k:'sell',q:u1,cash:m.cash*u1/q,bm,id:x.id});if(u2>0)I.push({d:x.dt,k:'sell',q:u2,cash:m.cash*u2/q,bm,id:x.id});uq-=u1;rq-=u2}}
  const dv=(S.trades||[]).filter(x=>!x.thesisId&&x.k=='div'&&(x.ac=='a'?'a':'p')==ac&&cU(x.n)==c&&x.dt).map(x=>({d:x.dt,k:'divU',x}));
  if(U.length)unc.push(stRun(S,c,U.concat(dv)));if(I.length)ini.push(stRun(S,c,I.concat(dv)))}
 return{unc,ini}}

// 彙總：筆數、勝率、平均賺賠比、損益、報酬率、超額報酬、照規則比例
function stAgg(items){const P=items.filter(o=>o.p&&o.p.inv>0),closed=P.filter(o=>o.closed),open=P.filter(o=>!o.closed);
 const cl=closed.filter(o=>o.p.ret!=null),win=cl.filter(o=>o.p.pl>0),loss=cl.filter(o=>o.p.pl<0),avg=a=>a.length?a.reduce((s,o)=>s+o.p.ret,0)/a.length:null;
 const inv=P.reduce((a,o)=>a+o.p.inv,0),plOk=P.every(o=>o.p.pl!=null),pl=P.reduce((a,o)=>a+(o.p.pl||0),0);
 const bmOk=P.length&&P.every(o=>o.p.bmRet!=null),bmPl=P.reduce((a,o)=>a+(o.p.bmRet!=null?o.p.bmRet/100*o.p.inv:0),0);
 const fol=closed.filter(o=>o.followed===1||o.followed===0||o.followed==='1'||o.followed==='0');
 const aw=avg(win),al=avg(loss);let sf=0,sn=0;for(const o of items)for(const x of(o.T&&o.T.exLog)||[]){if(x.k=='sell'){sf++;sn++}else if(x.k=='skip')sn++}
 return{sf,sn,n:P.length,open:open.length,closed:closed.length,win:cl.length?win.length/cl.length*100:null,rr:aw!=null&&al!=null&&al!=0?aw/Math.abs(al):null,inv,pl,plOk,ret:inv>0?pl/inv*100:null,ex:bmOk&&inv>0?(pl-bmPl)/inv*100:null,bmPart:!bmOk&&P.some(o=>o.p.bmRet!=null),fol:fol.length?fol.filter(o=>+o.followed===1).length/fol.length*100:null}}
function stThesisItems(S,sid){return(S.theses||[]).filter(T=>(sid===undefined||T.sid==sid)&&T.status!='plan').map(T=>({T,p:stPerf(S,T),closed:T.status=='exit',followed:T.exit?T.exit.followed:''}))}

// 最大回撤：以各次結算日（用當時填的現價）＋今天取樣，看合計損益率從高點最多回落幾個百分點
function stMDD(S,theses){const pts=[];for(const s of(S.snaps||[]).slice().sort((a,b)=>sDate(a)<sDate(b)?-1:1)){if(!s.pxs)continue;pts.push({d:sDate(s),px:s.pxs})}pts.push({d:TODAY,px:S.px||{}});
 const ser=[];for(const z of pts){let inv=0,pl=0,ok=true;for(const T of theses){const p=stPerf(S,T,{asOf:z.d,px:z.px});if(p.inv<=0)continue;if(p.pl==null){ok=false;break}inv+=p.inv;pl+=p.pl}if(ok&&inv>0)ser.push(pl/inv*100)}
 if(ser.length<2)return null;let pk=-Infinity,m=0;for(const v of ser){pk=Math.max(pk,v);m=Math.max(m,pk-v)}return m}

// 主動部位曝險：各檔市值（有現價用現價，沒有用成本）、族群合計
// 分母（主動資本）＝主動持股市值＋主動帳戶現金（推算到今天）；還沒填主動現金時用 max(市值, 主動預算 Wa)
// 上限提醒、建議股數、未平倉風險都用同一個分母；after(add)＝再買 add 元之後的分母（有現金時不變）
function stExposure(S){const H=holdings(S).filter(o=>o.ac=='a'&&o.q>0);let mv=0;const by={},noPx=[];
 for(const o of H){const c=cU(o.n),px=num((S.px||{})[c]),v=px!=null?o.q*px:o.cost;if(px==null)noPx.push(c);by[c]=(by[c]||0)+v;mv+=v}
 const grp={};for(const c in by){for(const g of stGrpOf(S,c))grp[g]=(grp[g]||0)+by[c]}
 const C=typeof cashAt=='function'?cashAt(S):null,cashA=C?Math.max(0,C.a):null,wa=(+S.Wa||0)*1e4,tot=cashA!=null?mv+cashA:Math.max(mv,wa);
 return{tot,mv,cashA,by,grp,noPx,baseSrc:cashA!=null?'市值＋主動現金':(wa>mv?'主動預算':'市值'),after:add=>cashA!=null?tot:Math.max(mv+(add||0),wa)}}
// 上限：這檔股票有進行中的論點時，取所屬策略中最嚴格的；買進試算再加上要用的策略（st）；都沒有就用預設 20% / 40%
function stCapStock(S,c,st){c=cU(c);let v=st&&num(st.capStock)!=null?num(st.capStock):null;for(const T of S.theses||[]){if(T.status=='exit'||cU(T.code)!=c)continue;const st=stStrat(S,T.sid);if(st&&num(st.capStock)!=null)v=Math.min(v??Infinity,num(st.capStock))}return v??ST_CAP.stock}
// 一檔股票屬於哪些族群：族群標籤 → 所屬主題（股票屬性）→ 族群分類的主要主題（data/groups.json，2026-11-30）→ 產業別 → 未分類
function stGrpOf(S,c){c=cU(c);const T=((S.tags||{})[c]||[]).filter(Boolean);if(T.length)return T;const th=((S.attr||{})[c]||{}).theme;if(th)return[th];const g=typeof grpPrimOf=='function'?grpPrimOf(c):'';if(g)return[g];const i=typeof indOf=='function'?indOf(c):'';return[i||'未分類']}
function stCapGroup(S,g,st){let v=st&&num(st.capGroup)!=null?num(st.capGroup):null;for(const T of S.theses||[]){if(T.status=='exit')continue;if(!stGrpOf(S,T.code).includes(g))continue;const st=stStrat(S,T.sid);if(st&&num(st.capGroup)!=null)v=Math.min(v??Infinity,num(st.capGroup))}return v??ST_CAP.group}

// 檢查時點：月營收（次月 10 日前公告 → 每月 11 日起）；財報（一般產業 Q1 5/15、Q2 8/14、Q3 11/14、年報 3/31 前 → 截止日隔天起）
function stRevDue(t){const y=+t.slice(0,4),m=+t.slice(5,7),d=+t.slice(8,10);const p=d>=11?[y,m]:(m==1?[y-1,12]:[y,m-1]);return p[0]+'-'+String(p[1]).padStart(2,'0')+'-11'}
function stFinDue(t){const y=+t.slice(0,4),L=[];for(const Y of [y-1,y]){L.push([Y+'-03-31','年報'],[Y+'-05-15','第一季'],[Y+'-08-14','第二季'],[Y+'-11-14','第三季'])}const past=L.filter(z=>z[0]<t).sort((a,b)=>a[0]<b[0]?-1:1);return past.length?{d:past[past.length-1][0],n:past[past.length-1][1]}:null}

// 提醒清單
function stAlerts(S){const A=[],E=stExposure(S),nm=c=>c+(typeof nameOf=='function'&&nameOf(c)?' '+nameOf(c):'');
 if(E.tot>0&&!(typeof suNS=='function'&&suNS())){for(const c in E.by){const p=E.by[c]/E.tot*100,cap=stCapStock(S,c);if(p>cap)A.push({k:'cap',lv:'wn',t:`${nm(c)} 占主動部位 ${p.toFixed(1)}%，超過個股上限 ${cap}%`+(E.noPx.includes(c)?'（尚未填現價，以成本估算）':'')})}
  for(const g in E.grp){const p=E.grp[g]/E.tot*100,cap=stCapGroup(S,g);if(p>cap)A.push({k:'cap',lv:'wn',t:`族群「${g}」占主動部位 ${p.toFixed(1)}%，超過族群上限 ${cap}%`})}
  // 策略合計上限（例如短打合計不超過 10%）
  for(const st of S.strategies||[]){const cs=num(st.capStrat);if(!cs)continue;const cs2=new Set((S.theses||[]).filter(T=>T.sid==st.id&&T.status!='exit').map(T=>cU(T.code)));let v=0;for(const c of cs2)v+=E.by[c]||0;const p=v/E.tot*100;if(p>cs)A.push({k:'cap',lv:'wn',t:`${st.id} ${st.name} 合計占主動部位 ${p.toFixed(1)}%，超過策略上限 ${cs}%`})}}
 for(const g of stDups(S))A.push({k:'dup',lv:'bad',c:g.c,th:g.L[0].id,t:`${nm(g.c)} 有 ${g.L.length} 個沒出場的論點（${g.L.map(T=>`${T.id} ${T.sid||'未指定'}，停損 ${T.stop||'—'}`).join('；')}）；同一檔同時間只能有一個`});
 if(typeof nbNoTh=='function')for(const g of nbNoTh(S))A.push({k:'noth',lv:'wn',c:g.c,t:`${nm(g.c)} ${stMD(g.d)} 買進，還沒有論點：選一個策略，或按「不歸類」填停損價和重新評估日`});
 const rd=stRevDue(TODAY),fd=stFinDue(TODAY);
 // 部位風險（現在的價格到停損）超過每筆上限的 1.5 倍就提醒減碼（只提醒）；起算後漲上去的部位停損沒跟著動，風險會變大
 // 每筆上限用論點跟隨的策略版本（2026-12-07）：策略改版調整每筆風險時，跟隨舊版本的論點（例如撥款前持股的補記論點）維持舊上限
 if(E.tot>0)for(const T of S.theses||[]){if(T.status!='hold')continue;const cap=stRiskCap(T),stp=num(T.stop),p=stPerf(S,T);if(!cap||stp==null||p.px==null||!(p.q>0)||stp>=p.px)continue;
  const rk=p.q*(p.px-stp)/E.tot*100;if(rk>cap*1.5){const ok=Math.floor(cap/100*E.tot/(p.px-stp));A.push({k:'risk',lv:'wn',th:T.id,t:`${T.id} ${nm(cU(T.code))} 部位風險 ${rk.toFixed(1)}%（${stSidN(T)} 每筆 ${cap}%，超過 1.5 倍）・建議約 ${ok.toLocaleString()} 股（現 ${Math.round(p.q).toLocaleString()}）`})}}
 // 規劃中 60 天沒有動作（2026-11-13）：繼續等，或到 🔍 評估 放棄
 for(const T of S.theses||[]){if(T.status!='plan'||!T.created)continue;const n=dDays(T.created,TODAY);if(n>=60)A.push({k:'due',lv:'wn',th:T.id,t:`${T.id} ${nm(cU(T.code))} 規劃中 ${Math.round(n)} 天沒有動作：繼續等，或到「🔍 評估」放棄`})}
 for(const T of S.theses||[]){if(!stIsU(T)||T.status=='exit')continue;const c=cU(T.code);
  if(num(T.stop)==null)A.push({k:'stop',lv:'wn',th:T.id,t:`${T.id} ${nm(c)} 是不歸類的論點，還沒有停損價`});
  if(!T.reviewD)A.push({k:'due',lv:'wn',th:T.id,t:`${T.id} ${nm(c)} 是不歸類的論點，還沒有重新評估日`});else if(T.reviewD<=TODAY)A.push({k:'due',lv:'wn',th:T.id,t:`${T.id} ${nm(c)} 重新評估日 ${T.reviewD} 到了：照你寫的重新評估條件決定續抱、歸入策略或出場`})}
 for(const T of S.theses||[]){if(T.status=='exit'||T.status=='plan')continue;const p=stPerf(S,T),st=stStrat(S,T.sid),c=cU(T.code),since=p.first||T.created||TODAY;
  const mo=num(T.expectM)??(st?num(st.holdMax):null);if(p.first&&mo){const due=addMon(p.first,mo);if(TODAY>due)A.push({k:'due',lv:'wn',th:T.id,t:`${T.id} ${nm(c)} 已持有 ${(dDays(p.first,TODAY)/30.44).toFixed(1)} 個月，超過預計 ${mo} 個月`})}
  // 系統性下跌停損（2026-12-07）：論點跟隨的策略版本有填、三項客觀檢查都成立時，停損改用均價 −N%，停損類和技術出場先暫停
  const sh=p.px!=null&&num(T.stop)!=null&&p.px<=num(T.stop),SY=typeof exSysStop=='function'?exSysStop(T):null,EV=T.status=='hold'&&typeof exEval=='function'?exEval(T):[];
  if(SY){if(p.px!=null&&p.px<=SY.px)A.push(SY.df?{k:'stop',lv:'bad',th:T.id,t:`${T.id} ${nm(c)} 現價 ${p.px} 已跌破最後防線 ${T.stop}`}:{k:'stop',lv:'bad',th:T.id,sys:SY.px,t:`${T.id} ${nm(c)} 系統性下跌：現價 ${p.px} 已跌破均價 −${SY.pct}%（${SY.px}）`});
   else if(sh||EV.some(x=>x.r&&x.r.v===true&&exSysOff(x,SY)))A.push({k:'sys',lv:'wn',th:T.id,t:`${T.id} ${nm(c)} ${exSysTxt(SY)}`})}
  else if(sh)A.push({k:'stop',lv:'bad',th:T.id,t:`${T.id} ${nm(c)} 現價 ${p.px} 已跌破${T.df?'最後防線':'停損價'} ${T.stop}`});
  if(T.status=='hold'){for(const x of EV){if(!x.r||x.r.v!==true||(T.exAck||{})[x.key])continue;if(/停損/.test(x.lb)&&(sh||SY))continue;if(SY&&exSysOff(x,SY))continue;
   const nt=typeof exNewTxt=='function'?exNewTxt(T,x.key):'',w=nt?nt.split('（')[0]:String(x.hit||x.r.why||'').split('；')[0];A.push({k:'exit',lv:x.frac===1?'bad':'wn',th:T.id,key:x.key,t:`${T.id} ${nm(c)}：${x.lb||'出場條件'}成立 → ${x.act||'照規則處理'}${w?'（'+(w.length>36?w.slice(0,36)+'…':w)+'）':''}`})}}
  // 不照做的期限到了、規則還成立（2027-01-01）：沒有寫新理由就照規則賣；已經跌破最後防線的看上面那一條
  if(!sh&&typeof dfDue=='function'&&dfDue(T)){const k0=T.df.keys[0],x=EV.find(z=>z.key==k0);A.push({k:'exit',lv:'bad',th:T.id,key:k0,due:1,t:`${T.id} ${nm(c)}：不照做的期限 ${stMD(T.df.by)} 到了，沒有寫新理由就照規則賣 → ${x&&x.act||'全部賣出'}`})}
  {const tg=typeof nbTgPx=='function'?nbTgPx(T):num(T.tgtPx);if(p.px!=null&&tg!=null&&p.px>=tg)A.push({k:'tgt',lv:'ok',th:T.id,t:`${T.id} ${nm(c)} 現價 ${p.px} 已達目標價 ${tg}`})}

  if(since<=rd&&!(T.reviews||[]).some(r=>r.kind=='營收'&&r.date>=rd))A.push({k:'rev',lv:'wn',th:T.id,t:`${T.id} ${nm(c)}：請檢查上月營收是否仍支持論點`});
  if(fd&&since<=fd.d&&!(T.reviews||[]).some(r=>r.kind=='財報'&&r.date>fd.d))A.push({k:'fin',lv:'wn',th:T.id,t:`${T.id} ${nm(c)}：${fd.n}財報已公布（${fd.d} 前），請檢查論點是否仍成立`})}
 for(const e of evMerge((S.events||[]).filter(e=>!e.done&&e.date&&e.date<=TODAY).filter(evLive(S))))A.push({k:'ev',lv:'',ev:e.id,evs:e.ids,et:e.type,t:`${e.date.slice(5).replace('-','/')} ${nm(e.code)} ${e.type}${e.note?'：'+e.note:''}`});
 for(const T of S.theses||[])if(T.status!='exit'&&(T.pend||[]).length)A.push({k:'pend',lv:'',th:T.id,t:`${T.id} ${nm(cU(T.code))}：${T.pend.length} 項策略條件待確認（${T.pend.slice(0,2).join('；')}${T.pend.length>2?'…':''}）`});
 try{const lr=(S.rules||[]).find(x=>x.k=='liq');if(lr&&lr.on&&typeof liqOf=='function'){const q=liqOf(settle(S,curEff()));if(q&&q.m<+lr.th)A.push({k:'liq',lv:'bad',t:`現金只夠付 ${q.m.toFixed(1)} 個月信貸月付金（門檻 ${lr.th} 個月）：先補現金，不再加碼`})}}catch(e){}
 if(typeof asHeatCap=='function'){const H=asHeatCap(S);if(H.over)A.push({k:'heat',lv:'bad',t:`壓力虧損 ${W2(H.tot)} 萬（只算信貸資金），超過剩下的虧損額度 ${W2(H.cap)} 萬：先降風險再加碼`})}
 for(const T of S.theses||[])if(T.status=='exit'&&!(T.exit&&T.exit.reason))A.push({k:'exr',lv:'wn',th:T.id,t:`${T.id} ${nm(cU(T.code))} 已出場，還沒選出場原因與有沒有照規則做`});
 // 配股、減資、分割（2026-11-11）：持有中的論點，事件日之後要把停損價、目標價等換算成新的股價單位，並記一筆配股
 if(typeof ckAdjEv=='function')for(const T of S.theses||[]){if(T.status!='hold')continue;const E2=stAdjPend(T);if(!E2.length)continue;const K=E2.reduce((a,e)=>a*e[2],1),d=E2[E2.length-1][0];
  A.push({k:'adj',lv:'bad',th:T.id,t:`${T.id} ${nm(cU(T.code))}：${stMD(d)} 有配股、減資或分割，股數約變成 ${(1/K).toFixed(2)} 倍、股價約 ×${K.toFixed(3)}；論點的停損價 ${T.stop||'—'}、目標價等要換算，不然會被判成跌破停損`})}
 return A}
const stAdjPend=T=>{const from=T.adjD||T.baseD||T.created||'';return typeof ckAdjEv=='function'?ckAdjEv(T.code).filter(e=>e[0]>from&&e[0]<=TODAY):[]};
// 換算論點裡用舊股價單位存的數字，並建議記一筆配股（股數以券商 App 為準）
window.stAdjApply=id=>{const T=stThesis(S,id);if(!T)return;const E2=stAdjPend(T);if(!E2.length)return;const K=E2.reduce((a,e)=>a*e[2],1),d=E2[E2.length-1][0],c=cU(T.code);
 const F=[['stop','停損價'],['tgtPx','目標價'],['stop0','進場停損'],['px0','進場價'],['hi0','進場時 52 週高點']];if(!(T.baseAuto&&String(T.baseAuto).endsWith('|'+T.basePx)))F.push(['basePx','起算價']);
 const ch=F.filter(([k])=>num(T[k])!=null).map(([k,l])=>[k,l,num(T[k]),+(num(T[k])*K).toFixed(2)]);
 if(!confirm(`${c} ${nameOf(c)}：${stMD(d)} 股價單位改變（×${K.toFixed(4)}）。換算這些數字？\n`+(ch.map(x=>`${x[1]}：${x[2]} → ${x[3]}`).join('\n')||'（沒有要換算的數字）')))return;
 T.adjLog=(T.adjLog||[]).concat([{d:TODAY,ev:E2.map(e=>e[0]),k:+K.toFixed(6),ch:ch.map(x=>[x[0],x[2],x[3]])}]);for(const x of ch){T[x[0]]=x[3];if(typeof tlAdd=='function'&&(x[0]=='stop'||x[0]=='tgtPx'))tlAdd(S,{id:T.id,f:x[0],o:x[2],n:x[3],src:'app'})}if(T.df&&num(T.df.from)!=null)T.df.from=+(num(T.df.from)*K).toFixed(2);if(T.df&&num(T.df.s0)!=null)T.df.s0=+(num(T.df.s0)*K).toFixed(2);if(num(T.dfL)!=null)T.dfL=+(num(T.dfL)*K).toFixed(2);delete T.sb;T.adjD=d;
 const has=(S.trades||[]).some(x=>x.k=='sdiv'&&cU(x.n)==c&&x.dt>=E2[0][0]);if(!has){const pd=new Date(d+'T00:00:00Z');pd.setUTCDate(pd.getUTCDate()-1);const q0=(sharesAt(S,pd.toISOString().slice(0,10))['a|'+c]||0),add=Math.round(q0*(1/K-1));
  if(add>0&&confirm(`同時記一筆配股 ${add.toLocaleString()} 股（${stMD(d)}，${q0.toLocaleString()} 股 × ${(1/K-1).toFixed(4)}）？\n股數以券商 App 為準，之後可以在交易紀錄修改。`)){const x=NEW.trades();Object.assign(x,{dt:d,ac:'a',k:'sdiv',n:c,q:String(add),px:'',note:'配股／分割（換算時自動建議）',thesisId:T.id});S.trades.push(x)}}
 save();if(typeof stBuild=='function')stBuild();if(typeof upd=='function')upd();if(typeof asCalc=='function')asCalc();toast(`${T.id} 已換算`,0)};
window.stAdjSkip=id=>{const T=stThesis(S,id);if(!T)return;const E2=stAdjPend(T);if(!E2.length)return;if(!confirm('不換算？之後不再提醒這次的事件（例如你已經自己改好了）。'))return;T.adjD=E2[E2.length-1][0];save();if(typeof upd=='function')upd();if(typeof asCalc=='function')asCalc()};

// ---------- 減少手填：策略條件、預設值、狀態自動
// 策略規則：第一行可寫【標題：全部符合／至少 N 項】，下面一行一個條件「1. …」
function stConds(st){const out=[];if(!st)return out;for(const f of['screen','entry']){let cur=null;
 for(const ln of String(st[f]||'').split(/\n/)){const s=ln.trim();if(!s)continue;const h=s.match(/^【([^】：:]+)[：:]?([^】]*)】/);
  if(h){const r=(h[2]||'').trim(),n=r.match(/至少\s*(\d+)/),sec=h[1].trim();cur={sec,rule:r,need:/不買|不進場/.test(sec)?'none':/全部/.test(r)?'all':n?+n[1]:0,items:[]};out.push(cur);continue}
  const m=s.match(/^(\d+)[.、．)]\s*(.+)$/);if(m){if(!cur){cur={sec:f=='screen'?'選什麼':'何時買',rule:'',need:0,items:[]};out.push(cur)}cur.items.push(m[2].trim())}}}
 return out.filter(g=>g.items.length)}
// 【不買】段落：任何一條成立就不買（不放進買進理由）
const stNoBuy=st=>stConds(st).filter(g=>g.need=='none').flatMap(g=>g.items);
function stCondEval(st,met){const M=new Set(met||[]);return stConds(st).filter(g=>g.need!='none').map(g=>{const n=g.items.filter(t=>M.has(t)).length,need=g.need=='all'?g.items.length:g.need;return{sec:g.sec,rule:g.rule,items:g.items,n,tot:g.items.length,need,ok:!need||n>=need}})}
// 「什麼情況代表我錯了」預設＝策略出場規則裡的「理由失效」那一條
const stWrongDef=st=>{if(!st)return'';const l=String(st.exit||'').split(/\n/).find(s=>/理由失效/.test(s));return l?l.replace(/^\s*\d+[.、．)]\s*/,'').replace(/^理由失效[：:]\s*/,'').replace(/[，,]\s*全部賣出\s*$/,'').trim():''};
// 分批計畫預設＝策略進場規則裡的「分 N 批」
const stPlanN=st=>{const m=String(st&&st.entry||'').match(/分\s*(\d+)\s*(?:[～~\-]\s*\d+\s*)?批/);return m?+m[1]:0};
function stPlanDef(st){const n=stPlanN(st);if(n<2)return[];const p=Math.round(100/n);return Array.from({length:n},(_,k)=>({n:k+1,cond:'',pct:k<n-1?p:100-p*(n-1),tid:''}))}
// 買進依序對應到下一個還沒執行的批次
function stLinkPlan(T,x){if(!T||!x||x.k!='buy'||!(T.plan&&T.plan.length)||T.plan.some(r=>r.tid==x.id))return;const r=T.plan.find(r=>!r.tid);if(r)r.tid=x.id}
const stPlanProg=T=>{const n=(T.plan||[]).length;return n?`第 ${(T.plan||[]).filter(r=>r.tid).length}／${n} 批`:''};
// 新論點的預設值：停損價、什麼情況代表錯了、分批計畫
// 預設停損價：固定 %（成交價或成本 ×（1 − %））和技術停損，取比較高、離現價比較近的那個
function stStopCalc(st,c,px){px=num(px);if(!st||!px)return null;const L=[],sp=num(st.stopPct);if(sp)L.push({v:px*(1-sp/100),t:`−${sp}%`});
 const m=typeof ckM=='function'?ckM(c):null;if(m)for(const k of String(st.stopTech||'').split('|').filter(Boolean)){const v=k=='lo20'?m.lo20:k=='ma20'?m.m20:k=='ma20-3'?(m.m20!=null?m.m20*0.97:null):k=='ma60-5'?(m.m60!=null?m.m60*0.95:null):k=='lo250'?m.lo250:k=='brk-5'?(m.hi60!=null?m.hi60*0.95:null):null;
  if(v!=null&&v<px)L.push({v,t:(ST_STOPT.find(x=>x[0]==k)||['',k])[1]})}
 if(!L.length)return null;const b=L.reduce((a,x)=>x.v>a.v?x:a);return{v:+b.v.toFixed(2),t:b.t,all:L}}
// 賺賠比＝（目標價 − 買價）÷（買價 − 停損價）；目標價不手填，用近一年最高收盤
function stRR(c,px,stop){const m=typeof ckM=='function'?ckM(c):null;px=num(px);stop=num(stop);if(!m||m.hi250==null||!px||stop==null||stop>=px)return null;return{rr:(m.hi250-px)/(px-stop),tgt:m.hi250}}
function stThDefaults(S,T,px){const st=stStrat(S,T.sid);if(!st)return T;if(!T.wrongIf)T.wrongIf=stWrongDef(st);if(!(T.plan&&T.plan.length))T.plan=stPlanDef(st);if(num(T.stop)==null&&num(px)){const s=stStopCalc(st,T.code,px);if(s)T.stop=s.v}return T}
// 狀態自動：沒買過＝規劃中、有股數＝持有中、股數歸零＝已出場（手動標記的已出場不會改回）
function stSync(S){let ch=stBaseFix(S);for(const T of S.theses||[]){if(T.status=='exit')continue;const p=stPerf(S,T),s=!p.first?'plan':p.open?'hold':'exit';
 if(s!=T.status){T.status=s;if(s=='exit'){T.exit=T.exit||{};if(!T.exit.date)T.exit.date=p.end||TODAY}ch++}
 if(T.status=='hold'){ch+=stEntryRec(S,T,p);if(typeof exSnap=='function')ch+=exSnap(T);if(typeof exRearm=='function')ch+=exRearm(T);if(typeof dfSync=='function')ch+=dfReBuy(T)+dfSync(T)}}return ch}
// 第一次持有時記下：進場時的停損價（之後改停損不影響，用來算 R 倍數）、進場價、每股風險，以及 52 週高點、融資餘額（出場條件用）
// 之前就持有的論點用「第一次看到」的值補記，標示 rec0='補記'
function stEntryRec(S,T,p){let ch=0;const c=cU(T.code);
 if(T.stop0===undefined){const B=(S.trades||[]).filter(x=>x.thesisId==T.id&&x.k=='buy'&&x.dt&&num(x.px)!=null).sort((a,b)=>a.dt<b.dt?-1:1)[0],bs=stBase(S,T),px0=B?num(B.px):bs&&bs.px!=null?bs.px:(p.q>0?+(p.cost/p.q).toFixed(2):null);
  T.stop0=num(T.stop)??'';T.px0=px0??'';T.risk0=px0&&num(T.stop)!=null&&num(T.stop)<px0?+((px0-num(T.stop))/px0*100).toFixed(2):'';T.rec0=p.first&&p.first>=TODAY?'進場':'補記';T.rec0d=TODAY;ch++}
 if(T.hi0===undefined&&typeof CK!='undefined'&&CK&&typeof ckM0=='function'){const m=ckM0(c);if(m){T.hi0=m.hi250??'';T.mg0=m.mg&&m.mg[0]!=null?m.mg[0]:'';ch++}}
 return ch}
// R 倍數：（報酬率）÷（進場時的每股風險 %）；沒有記到進場停損的回傳 null
// ================= 同一檔只能有一個論點：找重複、合併、轉換（2026-11-12） =================
// 補記：撥款前持股事後歸入策略（useInit），或從補記論點轉換來的（convBk）；不算進各策略的筆數、勝率
const stBk=T=>+T.useInit===1||+T.convBk===1;
// 補記論點裡撥款後才買的筆數（畫面上標「含撥款後加碼 N 筆」）
const stBkPost=(S,T)=>stBk(T)?(S.trades||[]).filter(x=>x.thesisId==T.id&&x.k=='buy'&&x.dt&&(!S.dd||x.dt>=S.dd)).length:0;
function stDups(S){const m={};for(const T of S.theses||[]){if(T.status=='exit')continue;const c=cU(T.code);if(!c)continue;(m[c]=m[c]||[]).push(T)}
 return Object.entries(m).filter(([c,L])=>L.length>1).map(([c,L])=>({c,L:L.sort((a,b)=>(a.created||'')<(b.created||'')?-1:(a.created||'')>(b.created||'')?1:String(a.id)<String(b.id)?-1:1)}))}
// 合併預覽：會留下什麼、會搬過去什麼、會丟掉什麼
function stMergePlan(S,keepId,dropId){const K=stThesis(S,keepId),D=stThesis(S,dropId);if(!K||!D||K.id==D.id)return null;const sk=stStrat(S,K.sid),sd=stStrat(S,D.sid),f=T=>`${T.sid||'未指定'}${T.sver?' v'+T.sver:''}`;
 const keep=[`策略 ${f(K)}`,`停損 ${D.status=='hold'&&K.status=='plan'&&num(D.stop)!=null&&!(num(K.stop)>=num(D.stop))?`${D.stop}（取比較高的）`:K.stop||'—'}`,`已勾條件 ${(K.met||[]).length} 項`,K.why?'為什麼買：'+String(K.why).slice(0,40):'',stBk(K)?'補記（不算策略績效）':''].filter(Boolean);
 const move=[`交易 ${(S.trades||[]).filter(x=>x.thesisId==D.id).length} 筆`,`出場決定紀錄 ${(D.exLog||[]).length} 筆`,`檢查紀錄 ${(D.reviews||[]).length} 筆`,(D.aiRev||[]).length?`AI 看法 ${D.aiRev.length} 筆`:'',+D.useInit&&!+K.useInit?'撥款前的期初持股（留下的論點會改成補記）':''].filter(Boolean);
 const lose=[D.sid!=K.sid?`策略 ${f(D)}`:'',String(D.stop)!=String(K.stop)?`停損 ${D.stop||'—'}`:'',(D.met||[]).length?`已勾條件 ${(D.met||[]).length} 項`:'',Object.keys(D.exAck||{}).length?`目前的出場決定 ${Object.keys(D.exAck).length} 條（規則編號跟策略走，只留在紀錄）`:'',D.why&&D.why!=K.why?'為什麼買（會寫進檢查紀錄）':''].filter(Boolean);
 if(D.df&&D.df.from!=null&&!K.df)move.push(`不照做的期限 ${stMD(D.df.by)}（最後防線用留下來的停損）`);
 return{K,D,keep,move,lose}}
function stMerge(S,keepId,dropId){const P=stMergePlan(S,keepId,dropId);if(!P)return null;const{K,D}=P,low0=typeof dfLow=='function'?dfLow(D):[];   // 搬交易之前先算：規劃時調低的不算
 const tr=(S.trades||[]).filter(x=>x.thesisId==D.id);tr.forEach(x=>x.thesisId=K.id);
 K.exLog=(K.exLog||[]).concat((D.exLog||[]).map(x=>Object.assign({},x,{from:D.id}))).sort((a,b)=>(a.d||'')<(b.d||'')?-1:1);
 // 停損往下改的次數、不照做的期限一起帶過來（2027-01-01）
 if(typeof dfLow=='function'){if(low0.length)K.mgL=(K.mgL||[]).concat(low0.map(r=>({at:r.at,o:r.o,n:r.n})));
  // 留下規劃中的、併掉持有中的：停損取比較高的，不照做的期限照樣搬
  if(D.status=='hold'){if(K.status=='plan'&&num(D.stop)!=null&&!(num(K.stop)>=num(D.stop)))dfSet(K,num(D.stop),{src:'app'});dfMove(D,K)}}
 if(D.aiRev&&D.aiRev.length)K.aiRev=(K.aiRev||[]).concat(D.aiRev);
 if(+D.useInit&&!+K.useInit){K.useInit=1;for(const k of['baseD','basePx','baseAuto'])if(D[k]!=null&&(K[k]==null||K[k]===''))K[k]=D[k]}
 const note=`${TODAY} 合併：${D.id}（${D.sid||'未指定'}，停損 ${D.stop||'—'}）併入 ${K.id}；搬過來 ${tr.length} 筆交易、${(D.exLog||[]).length} 筆出場決定紀錄。${D.why&&D.why!=K.why?'原本的「為什麼買」：'+D.why:''}`;
 K.reviews=[{date:TODAY,kind:'其他',ok:1,note}].concat(K.reviews||[],(D.reviews||[]).map(r=>Object.assign({},r,{note:`（原 ${D.id}）${r.note||''}`}))).sort((a,b)=>(b.date||'')<(a.date||'')?-1:(b.date||'')>(a.date||'')?1:0);
 tr.filter(x=>x.k=='buy').sort((a,b)=>(a.dt||'')<(b.dt||'')?-1:1).forEach(x=>stLinkPlan(K,x));
 {const m=/^T(\d+)$/.exec(D.id||'');if(m)S.thMax=Math.max(+S.thMax||0,+m[1])}S.theses=S.theses.filter(T=>T.id!=D.id);return K}
// 轉換論點：舊論點以「轉換」結案（不產生交易，用當天收盤結算），新論點用當天收盤當起算價、承接股數
// 用在事件型轉長期、短期轉長期、改歸類；舊論點是補記的，新論點也算補記
function stConvert(S,oldId,sid,px,d,noLog){const O=stThesis(S,oldId),st=stStrat(S,sid);px=num(px);d=d||TODAY;if(!O||!st||px==null||O.status=='exit')return null;
 const p=stPerf(S,O);if(!(p.q>0))return null;
 const N=stNewThesis(S,{code:O.code,sid,sver:st.ver,status:'hold',created:d,convFrom:{id:O.id,d,px,q:p.q},convBk:stBk(O)?1:0,why:O.why||'',expectM:''});
 N.reviews=[{date:d,kind:'其他',ok:1,note:`由 ${O.id}（${O.sid||'未指定'} v${O.sver||''}）轉換；起算價 ${px}（${d} 收盤），承接 ${p.q} 股`}];
 stThDefaults(S,N,px);
 // 換策略不能把停損往下重設（2027-01-01）：取原本和新策略算的比較高的；跌破停損的不照做，期限跟著走
 {const o=O.df&&num(O.df.from)==null&&num(O.df.s0)>num(O.stop)?num(O.df.s0):num(O.stop);if(o!=null&&(num(N.stop)==null||o>num(N.stop)))N.stop=o;if(typeof dfMove=='function')dfMove(O,N)}
 N.stop0=num(N.stop)??'';N.px0=px;N.risk0=num(N.stop)!=null&&num(N.stop)<px?+((px-num(N.stop))/px*100).toFixed(2):'';N.rec0='轉換';N.rec0d=d;
 O.status='exit';O.exit=Object.assign({},O.exit||{},{date:d,reason:'conv',followed:'',note:`轉換到 ${N.id}（${sid}）`,px});
 S.theses.push(N);if(!noLog&&typeof tlNewM=='function')tlNewM(N,`由 ${O.id} 換策略`);return N}
const stRmul=(T,ret)=>{const r=num(T.risk0);return r&&ret!=null?ret/r:null};
