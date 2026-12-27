// 資產頁導覽（今日｜總覽｜台股｜美股）、美股那一格、總覽那一格、更新部位的表單
// 規格：〈美股整合規格_v3_2026-11-14〉第 3 節；美股畫面照 v2.0 第 2.1 節。只做快照模式（帳本模式是 C 批）。
// 台股的數字一律呼叫現有函式（asSum、asCash、settle），這裡不重算；美股數字不寫進任何信貸、台股的欄位。
// 依賴 ui.js（$、esc、ls、save、toast、R、W2）、asset-ui.js（asOvOpen、asClose、asCalc、asCash）、us-engine.js、prices.js（pxGet、pxStatus）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

let AV=ls('lcav')||'today',USC=ls('lcuc')=='TWD'?'TWD':'USD',USG=ls('lcug')=='a'?'a':'m',USS=ls('lcuso')||'mv',USE=null,USFX={file:null,alt:null,t:0,busy:0};
try{const c=JSON.parse(ls('lcfx')||'null');if(c){USFX.file=c.file||null;USFX.alt=c.alt||null}}catch(e){}
// 自動資料（每個人都一樣的公開檔案）：美股收盤價、財報日、總經日曆；記在這台裝置，離線時用上一次的
let USDT={px:null,ev:null,mac:null,t:0,busy:0},USP=null,USQ={q:'week',n:'',amt:0},USUNDO=null;
try{const c=JSON.parse(ls('lcusd')||'null');if(c){USDT.px=c.px||null;USDT.ev=c.ev||null;USDT.mac=c.mac||null}}catch(e){}
const usAu=()=>usAuto(USDT.px);
// 美股價格應該要有的交易日（休市日曆讀到了才算；讀不到就退回「超過 3 個平日」的判斷）
const usExpNow=()=>typeof HOL!='undefined'&&HOL&&Array.isArray(HOL.us)?usExpDay(new Date(),HOL):null;
async function usDataLoad(force){if(USDT.busy||(!force&&Date.now()-USDT.t<18e5))return;USDT.busy=1;USDT.t=Date.now();let ch=0;
 for(const [k,f] of [['px','us/prices.json'],['ev','us/events.json'],['mac','us/macro.json']]){try{const j=typeof pxGet=='function'?await pxGet(f):null;
   if(j&&JSON.stringify(j)!=JSON.stringify(USDT[k])&&(k!='px'||!USDT.px||(j.d||'')>=(USDT.px.d||''))){USDT[k]=j;ch=1}}catch(e){}}
 USDT.busy=0;if(ch){try{ls('lcusd',JSON.stringify({px:USDT.px,ev:USDT.ev,mac:USDT.mac}))}catch(e){}if(typeof stWs=='function'&&stWs()=='as'&&avOn())asCalc()}
 if(force)toast(ch?'美股價格已更新':'美股價格沒有新的資料',0)}
// 金額走勢：每台裝置自己累積（不會因為每天多一點就跳「尚未備份」），真的改部位時才一起寫進設定檔
const usHistGet=()=>{let L=[];try{L=JSON.parse(ls('lcush')||'[]')}catch(e){}return usHistAdd((S.us.hist||[]).concat(L),null,TODAY)};
function usHistTick(T,fx){if(!(T.valC>0))return;const d=T.rows.map(r=>r.pxd||'').sort().pop()||TODAY,pt={d,usd:Math.round(T.valC)/100,mv:Math.round(T.mvC)/100,cash:Math.round(T.cashC)/100,fx:fx?fx.v:null,a:Object.fromEntries(T.accts.map(a=>[a.id,Math.round(a.valC)/100]))},L=usHistGet(),o=L.find(h=>h.d==d);
 if(o&&JSON.stringify(o)==JSON.stringify(pt))return;try{ls('lcush',JSON.stringify(usHistAdd(L,pt,TODAY)))}catch(e){}}
const usHistSync=()=>{if(S.us)S.us.hist=usHistGet()};
const AV_N={today:'今日',all:'總覽',tw:'台股',us:'美股'};
const avOn=()=>typeof S!='undefined'&&S&&usOn(S);
const avViews=()=>avOn()?['today','all','tw','us']:['today','tw'];
const avCur=()=>avViews().includes(AV)?AV:'today';
function avApply(){try{document.body.dataset.av=avCur()}catch(e){}}
window.avSet=v=>{AV=v;ls('lcav',v);avApply();asCalc();scrollTo(0,0)};
// 左右滑動切換（2026-12-09）：只在資產頁。左滑＝下一格、右滑＝上一格，到頭就停、不繞回。
// 橫向移動 ≥ 60px、比上下移動多 1.5 倍以上、0.6 秒內放開才算；從可以左右捲的區塊、圖表、輸入框開始的不算；
// 離螢幕左右邊緣 24px 內開始的不算（手機系統的「返回」手勢）。個股頁、表單是另外一層，不在資產頁裡，不受影響
const AV_SW={min:60,ratio:1.5,ms:600,edge:24};let avSw=null;
function avSwSkip(t){for(let e=t;e&&e!==document.body;e=e.parentElement){if(!e.matches)continue;if(e.matches('input,textarea,select,[contenteditable],.trc'))return true;
 if(e.scrollWidth>e.clientWidth+2){const o=getComputedStyle(e).overflowX;if(o=='auto'||o=='scroll')return true}}return false}
function avGo(v,dir){avSet(v);const p=$('pgA');if(!p)return;p.classList.remove('avInL','avInR');void p.offsetWidth;p.classList.add(dir>0?'avInL':'avInR')}
document.addEventListener('touchstart',e=>{avSw=null;if(e.touches.length!=1||!document.body.classList.contains('ws-as'))return;const p=$('pgA');if(!p||!p.offsetParent||!p.contains(e.target))return;
 const t=e.touches[0];if(t.clientX<AV_SW.edge||t.clientX>innerWidth-AV_SW.edge||avSwSkip(e.target))return;avSw={x:t.clientX,y:t.clientY,t:Date.now()}},{passive:true});
document.addEventListener('touchcancel',()=>{avSw=null},{passive:true});
document.addEventListener('touchend',e=>{const s=avSw;avSw=null;if(!s||!e.changedTouches.length)return;const t=e.changedTouches[0],dx=t.clientX-s.x,dy=t.clientY-s.y;
 if(Date.now()-s.t>AV_SW.ms||Math.abs(dx)<AV_SW.min||Math.abs(dx)<Math.abs(dy)*AV_SW.ratio)return;if(String(getSelection?getSelection():'').length)return;
 const V=avViews(),i=V.indexOf(avCur()),j=i+(dx<0?1:-1);if(i<0||j<0||j>=V.length)return;avGo(V[j],dx<0?1:-1)},{passive:true});
// 美股預設開啟：還沒有 us 的設定檔（新的、重置後、舊的）直接建一個空的；按過「隱藏美股」（on:false）的不動
function usEnsure(){if(typeof S!='undefined'&&S&&!S.us)S.us=usDef()}
// asCalc() 每次畫完資產頁之後呼叫
function avAfter(){usEnsure();avApply();const v=avCur(),n=$('avNav');if(!n)return;if(typeof msAfter=='function')msAfter();if(typeof wlAfter=='function')wlAfter();
 n.innerHTML=avViews().map(k=>`<button class="${k==v?'on':''}" onclick="avSet('${k}')">${AV_N[k]}</button>`).join('');
 const b=$('usAddB');if(b){const has=typeof S!='undefined'&&S&&S.us&&Array.isArray(S.us.accts);b.style.display=avOn()?'none':'';b.textContent=has?'🇺🇸 顯示美股':'🇺🇸 ＋新增美股帳戶'}
 const td=$('usToday'),uv=$('usView'),av=$('allView');
 if(!avOn()){if(td)td.innerHTML='';if(uv)uv.innerHTML='';if(av)av.innerHTML='';return}
 usFxLoad();usDataLoad();const au=usAu(),T=usCalc(S.us,au),fx=usFxNow(),AL=usAlerts(S.us,T,fx,TODAY),W=usWatch(S.us,T,au,USDT.ev,USDT.mac,TODAY,usExpNow());usHistTick(T,fx);
 if(td)td.innerHTML=(W.length?`<div class=p style="margin-bottom:10px"><b>🇺🇸 美股要注意（${W.length}）</b>${usWatchHtml(W)}<div class=asbtn><button onclick="usAsk('week')">🤖 每週美股與總經</button><button onclick="avSet('us')">看美股 ›</button></div></div>`:'')
  +(AL.length?`<div class=stal style="margin-bottom:10px"><b>🇺🇸 美股資料要補（${AL.length}）</b>${AL.map(a=>`<div>・${esc(a.t)}</div>`).join('')}<div><button onclick="avSet('${AL.every(a=>a.k=='fx')?'all':'us'}')">去處理 ›</button></div></div>`:'');
 if(v=='us'&&uv)uv.innerHTML=usViewHtml(T,fx,AL,W);
 if(v=='all'&&av)av.innerHTML=allViewHtml(T,fx)}

// ---------- 匯率：臺銀牌告檔（GitHub Actions 每個營業日抓）→ 備援（免金鑰來源，標「非臺銀牌告」）→ 手填
const usFxNow=()=>usFx(USFX.file,USFX.alt,S.us&&S.us.fxManual);
async function usFxLoad(force){if(USFX.busy||(!force&&Date.now()-USFX.t<18e5))return;USFX.busy=1;USFX.t=Date.now();let ch=0;
 try{const j=typeof pxGet=='function'?await pxGet('fx/usdtwd.json'):null;if(j&&j.buy>0&&j.sell>0&&j.d&&(!USFX.file||j.d>=USFX.file.d)){if(!USFX.file||j.d!=USFX.file.d||j.upd!=USFX.file.upd||!USFX.file.hist)ch=1;USFX.file={d:j.d,buy:+j.buy,sell:+j.sell,upd:j.upd||'',hist:Array.isArray(j.hist)?j.hist:[]}}}catch(e){}
 // 牌告檔沒有、或超過 4 天沒更新時才用備援
 if(!USFX.file||usDays(USFX.file.d,TODAY)>4){try{const r=await fetch('https://open.er-api.com/v6/latest/USD',{cache:'no-cache'});if(r.ok){const j=await r.json(),v=j&&j.rates&&+j.rates.TWD;
   if(v>0){const d=new Date((+j.time_last_update_unix||Date.now()/1e3)*1e3).toISOString().slice(0,10),a={d,v:Math.round(v*1e4)/1e4,src:'open.er-api.com'};if(JSON.stringify(a)!=JSON.stringify(USFX.alt))ch=1;USFX.alt=a}}}catch(e){}}
 USFX.busy=0;if(ch){ls('lcfx',JSON.stringify({file:USFX.file,alt:USFX.alt}));if(typeof stWs=='function'&&stWs()=='as'&&avOn())asCalc()}
 if(force)toast(ch?'匯率已更新':'匯率沒有新的資料',0)}
const usFxTxt=fx=>!fx?'<span class=wn>沒有匯率</span>':`${fx.v.toFixed(fx.src=='bot'?3:2)}（${esc(usD(fx.d))} ${fx.src=='bot'?'臺銀即期中價':fx.src=='alt'?'<span class=wn>備援來源，非臺銀牌告</span>':'手填'}）`;
window.usFxSet=()=>{const v=usNum($('usFxV').value),d=$('usFxD').value||TODAY;if(v==null||v<=0){S.us.fxManual=null;save();asCalc();toast('已清除手填匯率',0);return}if(v<10||v>100){toast('匯率看起來不對（1 美元換多少新台幣，例如 32.1）',0);return}S.us.fxManual={d,v};save();asCalc();toast('已存手填匯率',0)};

// ---------- 顯示用
const usD=d=>d?String(d).slice(5).replace('-','/'):'';
const usU=(c,dp)=>c==null?'—':(c<0?'−':'')+'$'+(Math.abs(c)/100).toLocaleString('en-US',{minimumFractionDigits:dp||0,maximumFractionDigits:dp||0});
// 依幣別切換顯示（選新台幣但沒有匯率時仍顯示美元）
const usMn=(c,fx,dp)=>c==null?'—':USC=='TWD'&&fx?(c<0?'−':'')+'NT$'+R(Math.abs(c)/100*fx.v):usU(c,dp);
// 不到 1 美元的損益顯示 $0、不加正負號
const usSg=(c,fx)=>c==null?'—':Math.abs(c)<50?usMn(0,fx):(c>=0?'+':'')+usMn(c,fx);
const usPc=v=>v==null||isNaN(v)?'':(v>=0?'+':'')+v.toFixed(1)+'%';
// 報酬率：公司給的股票（成本 0）沒有報酬率，寫「公司給的」（2026-11-30）
const usPcF=(v,free)=>v!=null&&!isNaN(v)?usPc(v):free?'公司給的':'';
const usFreeTxt=(c,fx)=>c?`含公司給的 ${usSg(c,fx)}`:'';
const usCl=v=>v==null?'':v<0?'dn':'up';
const usQt=q=>(+q).toLocaleString('en-US',{maximumFractionDigits:6});
const usPxTxt=r=>r.px==null?'<span class=wn>沒有現價</span>':`現價 ${r.px.toLocaleString('en-US',{maximumFractionDigits:4})}<span class=h>（${r.src=='m'?'手填 ':''}${esc(usD(r.pxd))}）</span>`;
window.usSetC=c=>{USC=c;ls('lcuc',c);asCalc()};window.usSetG=g=>{USG=g;ls('lcug',g);asCalc()};window.usSetSo=s=>{USS=s;ls('lcuso',s);asCalc()};

// ---------- 美股那一格
const usWatchHtml=W=>W.map(w=>`<div class="asl${w.k=='stale'?' wn':''}">${w.k=='earn'?'📅':w.k=='earnDone'?'📝':w.k=='macro'?'🏛️':w.k=='move'?(w.chg>=0?'📈':'📉'):w.k=='cap'?'⚖️':'⚠️'} ${esc(w.t)}${w.k=='earnDone'?` <button class=lk onclick="usAsk('earn','${esc(w.n)}')">🤖 財報後檢查</button>`:''}</div>`).join('');
const usPxLine=T=>{const au=usAu(),m=T.rows.filter(r=>r.src=='m').length,a=T.rows.filter(r=>r.src=='a').length;const ex=usExpNow();return`現價：${a?`自動 ${esc(usD(au.d))} 收盤 ${a} 檔${ex&&au.d<ex?` <b class=wn>⚠️ 不是最新（應該要有 ${esc(usD(ex))}）</b>`:''}`:''}${a&&m?'・':''}${m?`手填 ${m} 檔`:''}${!a&&!m?'還沒有':''}`};
// 一格可以收合的區塊（和台股同一個 fold()；收合狀態記在這台裝置）
const usSec=(k,title,sum,body)=>`<div class=p>${fold('us_'+k,title,sum,body)}</div>`;
// 自訂順序（↕ 調整順序）：帳戶順序就是 us.accts 的順序；持股順序存在 us.ord（合併時是代號，依帳戶分組時是「帳戶|代號」）
const usOrdIx=k=>{const i=(S.us.ord||[]).indexOf(k);return i<0?1e6:i};
// 每一檔的標示（和台股持股列上的 ⚠️ 一樣）：超過占比上限、財報日、單日大漲跌
const usFlags=(n,W)=>(W||[]).filter(w=>w.n==n&&(w.k=='cap'||w.k=='earn'||w.k=='earnDone'||w.k=='move')).map(w=>w.k=='cap'?`⚠️ 占比 ${w.w.toFixed(0)}%，超過上限 ${usWOpt(S.us).cap}%`:w.k=='earn'?`📅 ${esc(usD(w.d))} 財報${w.days==0?'（今天）':w.days==1?'（明天）':''}`:w.k=='earnDone'?`📝 ${esc(usD(w.d))} 已公布財報`:`${w.chg>=0?'📈':'📉'} 單日 ${w.chg>=0?'+':''}${w.chg.toFixed(1)}%`);
function usViewHtml(T,fx,AL,W){const al=usAlloc(T),om=typeof ORDM!='undefined'?ORDM:'';
 if(!T.accts.length)return`<div class=p><b>🇺🇸 美股</b><div class=asl>還沒有帳戶。每個券商帳戶（例如海外券商、複委託）各建一個。</div><div class=asbtn><button class=pri onclick="usAcct()">＋新增帳戶</button></div>${usFoot()}</div>`;
 const so=(a,b,key)=>USS=='my'?usOrdIx(key(a))-usOrdIx(key(b))||(b.mvC??-1)-(a.mvC??-1):USS=='pl'?(b.plp??-1e9)-(a.plp??-1e9):USS=='w'?(b.w??-1)-(a.w??-1):(b.mvC??-1)-(a.mvC??-1);
 const sel=(v,f,L)=>`<select onchange="${f}(this.value)">${L.map(([k,l])=>`<option value="${k}" ${v==k?'selected':''}>${l}</option>`).join('')}</select>`;
 let h=usTrendHtml(T,fx);const RZ=usRealized(S.us.tx,'');RZ.tC=RZ.pnlC+RZ.divC;
 const ccy=`<span class="seg sm usccy" onclick="event.stopPropagation()">${['USD','TWD'].map(k=>`<button class="${USC==k?'on':''}" onclick="usSetC('${k}')">${k}</button>`).join('')}</span>`;
 const DY=usDayChg(T,usAu()),Yr=TODAY.slice(0,4),RY=usRealized(S.us.tx,Yr),on=pcOn('us');
 const C={mv:()=>`<div class=c><small>持股市值</small><b>${usMn(T.mvC,fx)}</b><small>${T.noCost?`<span class=wn>${T.noCost} 筆沒填成本</span>`:'成本 '+usMn(T.costC,fx)}</small></div>`,
  un:()=>`<div class=c><small>未實現損益</small><b class="${usCl(T.plN?T.plC:null)}">${T.plN?usSg(T.plC,fx):'—'}</b><small>${T.plN?[usPc(T.plp),usFreeTxt(T.freeC,fx)].filter(Boolean).join('，')+(T.noCost?`（成本 ${usMn(T.costC,fx)}）`:''):'沒有填成本'}</small></div>`,
  rd:()=>`<div class=c><small>已實現與股利</small><b class="${usCl(RZ.n||RZ.divN?RZ.tC:null)}">${RZ.n||RZ.divN?usSg(RZ.tC,fx):'—'}</b><small>${RZ.noCost?`<span class=wn>${RZ.noCost} 筆沒填成本沒算</span>`:RZ.n||RZ.divN?'賣出損益與股利':'還沒有記賣出或股利'}</small></div>`,
  tot:()=>`<div class=c><small>總損益</small><b class="${usCl(T.plN||RZ.n||RZ.divN?T.plC+RZ.tC:null)}">${T.plN||RZ.n||RZ.divN?usSg(T.plC+RZ.tC,fx):'—'}</b><small>未實現損益＋已實現與股利</small></div>`,
  day:()=>`<div class=c><small>今日漲跌${DY&&DY.d?' '+esc(usD(DY.d)):''}</small><b class="${usCl(DY?DY.amtC:null)}">${DY?usSg(DY.amtC,fx):'—'}</b><small>${DY?[usPc(DY.pct),DY.top?esc(DY.top.n)+' '+usPc(DY.top.p):'',DY.miss?DY.miss+' 檔手填價沒算':''].filter(Boolean).join('｜'):'讀不到前一日收盤'}</small></div>`,
  val:()=>`<div class=c><small>帳戶總值</small><b>${usMn(T.valC,fx)}</b><small>${fx?(USC=='TWD'?usU(T.valC):'約 '+W2(T.valC/100*fx.v)+' 萬新台幣'):'<span class=wn>沒有匯率</span>'}</small></div>`,
  cash:()=>`<div class=c><small>現金</small><b>${usMn(T.cashC,fx)}</b><small>${T.accts.filter(a=>a.cashC).map(a=>esc(a.name||a.id)+' '+usU(a.cashC)).join('、')||'各帳戶都沒填'}</small></div>`,
  yr:()=>{let tw=0,ok=1;for(const x of S.us.tx||[])if(String(x.d).slice(0,4)==Yr&&(x.k=='s'&&x.pnlC!=null||x.k=='div')){const v=x.k=='s'?x.pnlC:x.amtC;if(x.fx>0)tw+=v/100*x.fx;else ok=0}const n=RY.n+RY.divN,u=RY.pnlC+RY.divC;return`<div class=c><small>${Yr} 已實現＋股利</small><b class="${usCl(n?u:null)}">${n?(ok?(tw<0?'−':'+')+'NT$'+R(Math.abs(tw)):usSg2(u)):'—'}</b><small>${n?usSg2(u)+'，報海外所得參考':'今年還沒有賣出或股利'}</small></div>`},
  free:()=>{let m=0;for(const r of T.rows)if(r.freeQ>0&&r.px!=null)m+=Math.round(r.freeQ*r.px*100);return`<div class=c><small>公司給的股票</small><b>${m?usMn(m,fx):'—'}</b><small>${m&&T.mvC?'占美股持股 '+(m/T.mvC*100).toFixed(1)+'%':'沒有成本 0 的股票'}</small></div>`},
  top:()=>`<div class=c><small>最大一檔占比</small><b>${al.top[0]?esc(al.top[0].n)+' '+al.top[0].p.toFixed(1)+'%':'—'}</b><small>${al.top.length?'前三大 '+al.top3.toFixed(0)+'%':''}</small></div>`};
 h+=`<div class=p>${fold('us_top','💼 損益總覽'+tipI('未實現損益＝持股市值 − 券商成本；沒有填成本的只算市值。公司給的股票（RSU 等）成本填 0：損益金額算進去，報酬率只算自己花錢買的。\n已實現與股利＝「記賣出」的已實現損益（實拿 − 賣出部分的成本）＋「記現金」的股利／利息，從開始記錄起累計；沒有記的不算。新台幣用目前匯率換算。\n今日漲跌：有自動收盤價的持股和前一日收盤比，用目前股數算；手填價的不算。\n按 ⚙ 選要顯示哪些卡片。','損益總覽')+pcGear('us')+ccy,`持股市值 ${usMn(T.mvC,fx)}${DY?'｜今日 '+usSg(DY.amtC,fx):''}${T.plN?'｜未實現損益 '+usSg(T.plC,fx):''}`,`${pcGrid('us',C)}
   ${on.has('val')||on.has('cash')?'':`<div class=asl>現金 ${usMn(T.cashC,fx)}｜帳戶總值 <b>${usMn(T.valC,fx)}</b>${fx?(USC=='TWD'?'（'+usU(T.valC)+'）':'（約 '+W2(T.valC/100*fx.v)+' 萬新台幣）'):' <span class=wn>沒有匯率</span>'}</div>`}`)}</div>`;
 if(T.mvC>0)h+=usSec('alloc','🧩 配置',`前三大 ${al.top3.toFixed(0)}%｜持股 ${al.stockP.toFixed(0)}%、現金 ${al.cashP.toFixed(0)}%`,`${typeof pieHtml=='function'?pieHtml('us',pieUsTabs(T),'usd'):''}
  <div class=asl>前三大：${al.top.map(x=>`${esc(x.n)} ${x.p.toFixed(0)}%`).join('、')}（合計 ${al.top3.toFixed(0)}%）</div>
  ${al.byAcct.length>1?`<div class=asl>帳戶：${al.byAcct.map(x=>`${esc(x.name)} ${x.p.toFixed(0)}%`).join('、')}</div>`:''}
  ${al.byTag.length?`<div class=asl>主題：${al.byTag.map(x=>`${esc(x.tag)} ${x.p.toFixed(0)}%`).join('、')}</div>`:''}
  <div class=asbar><span style="width:${al.stockP}%;background:var(--c5)" title="持股"></span><span style="width:${al.cashP}%;background:var(--c8)" title="現金"></span></div>
  <div class=asl><span class=dot style="background:var(--c5)"></span>持股 ${al.stockP.toFixed(0)}%　<span class=dot style="background:var(--c8)"></span>現金 ${al.cashP.toFixed(0)}%</div>
  <div class=g style="margin-top:6px"><label>單日漲跌提醒（%）<input type=number step=any inputmode=decimal value="${usWOpt(S.us).mv}" onchange="usWSet('mv',this.value)"></label><label><span>單一持股上限（%）${tipI('單日漲跌或單一持股占比超過這兩個門檻，就會標在那一檔，也會出現在「今日」；只是提醒，不會自動做任何事。','提醒門檻')}</span><input type=number step=any inputmode=decimal value="${usWOpt(S.us).cap}" onchange="usWSet('cap',this.value)"></label></div>`);
 h+=usSec('acct','🏦 帳戶（'+T.accts.length+'）',T.accts.map(a=>esc(a.name||a.id)).join('、').slice(0,40),`${USUNDO?`<div class=stal style="margin-bottom:8px">剛才貼上更新了 ${esc(USUNDO.names)}。<button onclick="usUndo()">↩ 復原這次貼上</button></div>`:''}<div class=asbtn style="margin-top:6px"><button class=pri onclick="usUpd()">＋更新部位</button><span class=h style="align-self:center">和券商對帳、認股入帳時用；平常買賣用最下面的「＋記交易」</span></div>${T.accts.length>1?`<div class=asgs style="margin-top:4px">${ordTog('ua')}</div>`:''}
  ${T.accts.map(a=>{const d=a.upd?usDays(a.upd,TODAY):null;return`<div class=asr data-ok="${esc(a.id)}" onclick="${om=='ua'?'':`usAcct('${esc(a.id)}')`}"><div class=a1><span><b>${esc(a.name||a.id)}</b> <small class=h>${a.mode=='ledger'?'帳本':'快照'}・${a.rows.length} 檔</small></span>${om=='ua'?ordBtn('ua',a.id):`<b>${usMn(a.valC,fx)}</b>`}</div>
   <div class=a2><span>未實現損益 ${a.plN?`<b class="${usCl(a.plC)}">${usSg(a.plC,fx)}${a.plp!=null?`（${usPc(a.plp)}）`:a.freeC&&a.freeC==a.plC?'（公司給的）':''}</b>`:'<span class=h>沒有填成本</span>'}</span><span class="${d!=null&&d>90?'wn':''}">${a.upd?'上次更新 '+esc(usD(a.upd))+(d>90?'・建議核對':''):'還沒更新過'}</span></div></div>`}).join('')}
  <div class=asbtn><button onclick="usTx()">🧾 記買賣</button><button onclick="usCash()">💵 記現金</button><button onclick="usPaste()">📥 貼上 AI 整理的截圖</button><button onclick="usAcct()">＋新增帳戶</button></div>`);
 const row=(r,aid)=>{const key=aid?aid+'|'+r.n:r.n,fl=aid?[]:usFlags(r.n,W);return`<div class=asr data-ok="${esc(key)}" onclick="${om=='us'?'':`usStock('${esc(r.n)}')`}"><div class=a1><span><b>${esc(r.n)}</b> ${esc((S.us.attr||{})[r.n]&&S.us.attr[r.n].name||'')}</span>${om=='us'?ordBtn('us',key):`<span class="${usCl(r.plC)}">${r.plC!=null?usSg(r.plC,fx)+' <small>'+usPcF(r.plp,r.free)+'</small>':'<small class=h>沒填成本</small>'}</span>`}</div>
   <div class=a2><span>${usQt(r.q)} 股${(aid?r.cC!=null:r.avg!=null)?'｜均 '+(aid?r.cC/100/r.q:r.avg).toLocaleString('en-US',{maximumFractionDigits:2}):''}</span><span>${r.px==null?'<span class=wn>沒有現價</span>':'現 '+r.px.toLocaleString('en-US',{maximumFractionDigits:4})+' <small>'+(r.src=='m'?'手填 ':'收盤 ')+esc(usD(r.pxd))+'</small>'}</span></div>
   <div class=a2><span>市值 ${usMn(r.mvC,fx)}${!aid&&r.w!=null?'｜占比 '+r.w.toFixed(1)+'%':''}</span><span></span></div>
   ${!aid&&r.parts.length>1?`<div class=a2><span class=h>${r.parts.map(p=>esc(p.name||p.id)+' '+usQt(p.q)).join('、')}</span>${r.allCost?'':tipI('有帳戶沒填成本，均價與損益只算有填的。','均價與損益')}${r.freeQ>0&&r.cQ>0?tipI(`其中 ${usQt(r.freeQ)} 股是公司給的（成本 0）：均價與報酬率只算自己買的 ${usQt(r.cQ)} 股，損益金額兩者都算。`,'公司給的股票'):''}</div>`:''}
   ${fl.length?`<div class="a2 wn">${fl.join('　')}</div>`:''}</div>`};
 const byA=USG=='a';
 h+=usSec('list','📦 持股（'+T.rows.length+'）'+tipI('點一檔改現價、名稱與主題。S&P 500、Nasdaq-100 與常見 ETF 每個美股交易日收盤後自動更新；不在範圍內的要手填。','美股持股'),T.rows.slice().sort((a,b)=>(b.mvC||0)-(a.mvC||0)).slice(0,4).map(r=>esc(r.n)).join('、'),`<div class=asgs style="margin-top:4px"><label>分組 ${sel(USG,'usSetG',[['m','不分組'],['a','帳戶']])}</label><label>排序 ${sel(USS,'usSetSo',[['mv','市值'],['pl','損益 %'],['w','占比'],['my','自訂']])}</label>${USS=='my'?ordTog('us'):''}</div>
  ${T.rows.length?(!byA?T.rows.slice().sort((a,b)=>so(a,b,r=>r.n)).map(r=>row(r)).join(''):T.accts.map(a=>`<div class=asgh><span>${esc(a.name||a.id)}</span><span>${usMn(a.mvC,fx)}${a.cashC?'　現金 '+usMn(a.cashC,fx):''}</span></div>`+(a.rows.length?a.rows.slice().sort((x,y)=>so(x,y,r=>a.id+'|'+r.n)).map(r=>row(r,a.id)).join(''):'<div class=h>沒有持股</div>')).join('')):'<div class=h style="margin-top:6px">還沒有持股。</div>'}
`);
 return h+`<div class=p>${usFoot()}</div>`}

// ---------- 📈 資產趨勢（畫法和台股共用 trend-ui.js；每天的股數由 usTrend 從買賣與變動紀錄往回推）
// 收盤歷史（data/us/px，每月一個檔）：只留持有過的代號和大盤 ETF；舊月份存在這台裝置（和台股同一個地方）
const USPX={},usPxMon=new Set();let USPXT=0,USPXB=0,USPXF=0;
const US_BM=['VTI','VOO','QQQ'],usBm=()=>US_BM.includes(S.us&&S.us.bm)?S.us.bm:'VTI';
const usTrStart=()=>{const h=usHistGet()[0];return h?h.d:''};
function usPxMonths(){const a=usTrStart().slice(0,7),e=((USDT.px&&USDT.px.d)||TODAY).slice(0,7),L=[];if(!a)return L;let m=a;for(let k=0;k<60&&m<=e;k++){L.push(m);const[y,mo]=m.split('-').map(Number);m=mo==12?(y+1)+'-01':y+'-'+String(mo+1).padStart(2,'0')}return L}
function usPxReset(){usPxMon.clear();for(const d in USPX)delete USPX[d];USPXT=USPXF=0}
async function usPxHist(){if(USPXB||typeof pxGet!='function')return;const M=usPxMonths(),d=(USDT.px&&USDT.px.d)||'';if(!M.length)return;const cur=M[M.length-1],keep=new Set(US_BM),k2=n=>n.replace(/-/g,'.');for(const a of S.us.accts)for(const x of usClean(a.items))keep.add(k2(x.n));
 for(const x of S.us.tx||[])if(x.n)keep.add(k2(x.n));for(const l of S.us.log||[]){const o=usLogDelta(l.t);if(o&&o.n)keep.add(k2(o.n))}
 // 多了沒讀過的代號（新買的）就全部重讀；這個月的檔還沒有最新收盤時，最多每 30 分鐘再抓一次
 const key=[...keep].sort().join();if(usPxHist.key!=null&&usPxHist.key!=key)usPxReset();usPxHist.key=key;
 const need=M.filter(m=>!usPxMon.has(m)||(m==cur&&d&&!USPX[d]&&Date.now()-USPXT>18e5));if(!need.length||Date.now()-USPXF<3e5)return;USPXB=1;let got=0;const old=typeof pxOldM=='function'?pxOldM():'';
 try{for(const m of need){const c=m<old?await pxcGet('us'+m):null,j=c||await pxGet('us/px/'+m+'.json');if(m==cur)USPXT=Date.now();if(!j||!j.codes||!j.d){USPXF=Date.now();continue}if(!c&&m<old)pxcPut('us'+m,j);usPxMon.add(m);got++;
   const ix=[];j.codes.forEach((n,i)=>{if(keep.has(n))ix.push([n,i])});for(const dd in j.d){const a=j.d[dd],o=USPX[dd]||(USPX[dd]={});for(const[n,i]of ix)if(a[i]!=null)o[n]=a[i]}}}finally{USPXB=0}
 if(got&&typeof stWs=='function'&&stWs()=='as'&&avOn())asCalc()}
// 圖表的選擇（分頁、期間、關掉的線）記在這台裝置
const usTrO=()=>({v:ls('lcutv')=='acct'?'acct':'tot',r:TR_R.some(x=>x[0]==ls('lcutr'))?ls('lcutr'):'all',hid:trHid(ls('lcuth'))});
window.usTrSet=(k,v)=>{ls(k=='v'?'lcutv':'lcutr',v);asCalc()};
window.usTrTog=k=>{ls('lcuth',trTog(ls('lcuth'),k));asCalc()};
window.usBmSet=v=>{if(!US_BM.includes(v))return;S.us.bm=v;save();asCalc()};
function usTrendHtml(T,fx){const o=usTrO(),tw=USC=='TWD'&&fx,H=usHistGet(),src=`<div class=h style="margin-top:4px">${usPxLine(T)} <button class=lk onclick="usDataLoad(1)">🔄</button>・匯率 ${usFxTxt(fx)}</div>`;usPxHist();
 // 收盤歷史都讀到了就每個交易日一點；還沒讀到（離線、剛打開）先用這台裝置記下的點，沒有大盤線和報酬
 const M=usPxMonths(),R=M.length&&M.every(m=>usPxMon.has(m))?usTrend(S.us,T,USPX,usAu(),usTrStart(),usBm()):null,ALL0=R?R.pts:H;
 // 換成新台幣用那天的匯率（沒有就用之前最近一天的）
 const FX={};for(const h of H)if(h.fx>0)FX[h.d]=h.fx;for(const[d,v]of(USFX.file&&USFX.file.hist)||[])if(v>0)FX[d]=v;const fd=Object.keys(FX).sort(),fxAt=d=>{let v=null;for(const k of fd){if(k<=d||v==null)v=FX[k];if(k>d)break}return v||fx.v};
 const P=ALL0.filter(h=>h.d>=trFrom(o.r)).map(h=>tw?Object.assign({},h,{r:fxAt(h.d)}):h);if(tw&&P.length)P[P.length-1].r=fx.v;
 const g=f=>h=>{const v=f(h);return v==null?null:tw?v*h.r:v},full=v=>tw?W2(v)+' 萬':usU(Math.round(v*100)),k=v=>tw?(v/1e4).toFixed(Math.abs(v)<1e5?1:0):'$'+(v/1e3).toFixed(Math.abs(v)<1e5?1:0)+'k';
 const head=trHead([['tot','資產'],['acct','帳戶']],o.v,o.r,'usTrSet'),last=P[P.length-1],st=R?trStat(P):null,F=b=>usSec('tr','📈 資產趨勢',last?`${trStatSum(st)}總資產 ${full(g(h=>h.usd)(last))}`:'還沒有資料',b);
 if(P.length<2)return F(head+`<div class=h>${ALL0.length<2?'從開始使用美股那天起，每個美股交易日收盤記一點；至少兩個交易日才畫得出來。':'這段期間的資料不到兩個交易日，請切到「全部」。'}</div>`+src);
 const CO=['var(--c1)','var(--c3)','var(--c4)','var(--c5)','var(--c6)','var(--c7)','var(--c2)','var(--c8)'],bm=usBm();
 const SER=o.v=='acct'?T.accts.map((a,i)=>({k:'a_'+a.id,n:a.name||a.id,c:CO[i%CO.length],g:g(h=>h.a?h.a[a.id]:null)}))
  :[{k:'tot',n:'總資產（持股＋現金）',c:'var(--c1)',g:g(h=>h.usd)},{k:'mv',n:'持股市值',c:'var(--c2)',g:g(h=>h.mv)}].concat(R?[{k:'bm',n:'同金流 '+bm,c:'var(--c8)',dash:'5 3',g:g(h=>h.bm)}]:[],P.some(h=>h.cash>0)?[{k:'cash',n:'現金',c:'var(--c5)',dash:'2 3',g:g(h=>h.cash)}]:[]);
 const EV=usEvMarks(P,S.us.log,S.us.tx),opt=o.v=='tot'&&R?`<span class=h>大盤 <select class=trsl onchange="usBmSet(this.value)">${US_BM.map(x=>`<option ${x==bm?'selected':''}>${x}</option>`).join('')}</select></span>`:'';
 const h0=H[0],off=R&&!(S.us.log||[]).some(l=>/(新增|刪除)帳戶|貼上新增帳戶/.test(l.t||'')&&l.dt>usNextD(h0.d))&&h0.mv>0?R.pts[0].mv/h0.mv-1:0;
 const nt=[R?esc(usEstTxt(R.est)):'',R&&R.man.length?`${R.man.map(esc).join('、')} 沒有收盤歷史，整段用現在的價格`:'',R&&(R.bad||Math.abs(off)>0.03)?'部位變動紀錄可能不完整，較早的點會有誤差':'',R?'':'收盤歷史讀取中，先畫這台裝置記下的點'].filter(Boolean);
 return F(head+trDraw({id:'us',P,SER,hid:o.hid,mk:o.v=='tot'?Object.fromEntries(Object.keys(EV).map(i=>[i,1])):null,ax:k,at:v=>tw?String(Math.round(v/1e4)):'$'+Math.round(v/1e3)+'k',full,unit:tw?'萬（新台幣）':'千美元',tog:'usTrTog',opt,
  tip:'點圖例可以開關線條；手指在圖上拖動，看每天的數字與當天的交易。\n\n從開始使用美股那天起，用「記買賣」「記現金」「更新部位」的紀錄推算每天的股數，乘上那天的正常盤收盤價。'+(tw?'新台幣用當天的匯率換算。':'')+(o.v=='acct'?'\n每條線＝那個帳戶的持股＋現金。':`\n同金流 ${bm}＝同一天、同金額改買賣 ${bm}，現在會是多少；兩邊都不含現金股利。`),
  extra:i=>(EV[i]||[]).map(x=>esc(usAcN(x.acct))+'：'+esc(x.id?usD(x.d)+' '+usTxTxt(x):x.t)).slice(0,4).join('；')})+trStatHtml(st,tw?' <span class=h>（報酬用美元算）</span>':'')+(nt.length?`<div class=h>${nt.join('；')}。</div>`:'')+src)}
const usNextD=d=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+1);return t.toISOString().slice(0,10)};
function usFoot(){const L=(S.us.log||[]).slice(0,30),X=S.us.tx||[],n=X.length+L.length;return`${n?`<details><summary>🕘 交易與部位變動紀錄（${X.length?X.length+' 筆買賣與現金、':''}最近 ${L.length} 筆變動）</summary>
 ${X.length?`<div class=sub>買賣與現金</div>${X.map(usTxRow).join('')}`:''}${L.length?`<div class=sub>部位變動</div><div class=h style="font-size:12px">${L.map(x=>`${esc(usD(x.dt))} ${esc(usAcN(x.acct))}：${esc(x.t)}`).join('<br>')}</div>`:''}
 <div class=asbtn><button onclick="usTx()">🧾 記買賣</button><button onclick="usCash()">💵 記現金</button></div></details>`:''}
 <div class=asl><button class=lk onclick="usHide()">隱藏美股（資料保留）</button>${tipI('未實現損益＝持股市值 − 券商成本；賣掉的部分和用「💵 記現金」記的股利算在「已實現與股利」。新台幣金額用目前匯率換算，看不出匯率造成的損益。現價不是即時的。美股數字不進信貸計算。所有數字僅供參考，不是投資建議，也不能當報稅依據。','美股的數字')}</div>`}
const usAcN=id=>{const a=(S.us.accts||[]).find(x=>x.id==id);return a?(a.name||id):id};
window.usHide=()=>{if(!confirm('隱藏美股？資料會留在設定檔裡，之後可以在頁面最下方按「顯示美股」打開。'))return;S.us.on=false;save();avSet('today')};
window.usStart=()=>{if(S.us&&Array.isArray(S.us.accts)){S.us.on=true;save();avSet('us');return}usAcct()};
window.usUpd=()=>{const A=S.us.accts||[];if(!A.length)return usAcct();if(A.length==1)return usAcct(A[0].id);
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>＋更新部位：選一個帳戶</b></div>${A.map(a=>`<div class=asr onclick="usAcct('${esc(a.id)}')"><div class=a1><b>${esc(a.name||a.id)}</b><span class=h>${a.upd?'上次更新 '+esc(usD(a.upd)):''}</span></div></div>`).join('')}<div class=asbtn><button onclick="usAcct()">＋新增帳戶</button></div>`)};

// ---------- 帳戶：手動編輯持股、成本、現金、現價
window.usAcct=id=>{const us=S.us&&Array.isArray(S.us.accts)?S.us:usDef(),A=id?(us.accts||[]).find(a=>a.id==id):null;
 USE={id:A?A.id:null,name:A?A.name||'':'',cash:A&&A.cash!=null?String(A.cash):'',note:A?A.note||'':'',cm:'t',mode:A?A.mode||'snap':'snap',
  rows:A?usClean(A.items).map(it=>{const p=usNum((us.px||{})[it.n]);return{n:it.n,q:String(it.q),c:it.c0!=null?String(it.c0):'',px:p!=null?String(p):'',px0:p!=null?String(p):''}}):[]};
 if(!USE.rows.length)USE.rows.push({n:'',q:'',c:'',px:'',px0:''});asOvOpen(usAcctHtml())};
function usAcctHtml(){const e=USE,i=(k,j,ph,t)=>`<input ${t||'type=number step=any inputmode=decimal'} value="${esc(e.rows[j][k])}" placeholder="${ph}" onchange="usEd(${j},'${k}',this.value)">`;
 return`<div class=ovh><button onclick="asClose()">✕</button><b>${e.id?'更新部位':'新增美股帳戶'}</b></div>
 <div class=g><label>帳戶名稱<input value="${esc(e.name)}" placeholder="例如 海外券商、複委託" onchange="USE.name=this.value"></label><label>美元現金（USD）<input type=number step=any inputmode=decimal value="${esc(e.cash)}" placeholder="沒有就留空" onchange="USE.cash=this.value"></label></div>
 ${e.mode=='ledger'?'<div class=wn>這個帳戶是帳本模式；目前的版本先照快照顯示與編輯。</div>':''}
 <div class=ash style="margin-top:8px"><b>持股</b><div class="seg sm"><button class="${e.cm=='t'?'on':''}" onclick="usEdCm('t')">成本填總額</button><button class="${e.cm=='a'?'on':''}" onclick="usEdCm('a')">成本填均價</button></div></div>
 <div class=h>美元現金照券商 App 對帳用，改了只從今天算進資產趨勢；之前就有的錢、有日期的轉入轉出或股利，用「💵 記現金」。<br>持股照券商 App 顯示的數字填，金額都是美元。成本沒有就留空（只看市值）；公司給的股票（RSU 等）成本填 0。現價留空＝不改。</div>
 <div class=user><div class="usr h"><span>代號</span><span>股數</span><span>${e.cm=='t'?'成本總額':'成本均價'}</span><span>現價</span><span></span></div>
 ${e.rows.map((r,j)=>`<div class=usr>${i('n',j,'代號','autocapitalize=characters autocomplete=off')}${i('q',j,'股數')}${i('c',j,e.cm=='t'?'總額':'均價')}${i('px',j,'現價')}<button onclick="usEdDel(${j})" title="刪除這一檔">🗑</button></div>`).join('')}</div>
 <div class=asbtn><button onclick="usEdAdd()">＋加一檔</button></div>
 <label style="margin-top:6px">備註<input value="${esc(e.note)}" placeholder="選填" onchange="USE.note=this.value"></label>
 <div class=asbtn><button class=pri onclick="usEdSave()">💾 儲存（更新日記為今天）</button><button onclick="asClose()">取消</button>${e.id?`<button onclick="usEdRm()" style="margin-left:auto">刪除帳戶</button>`:''}</div>
 <div class=h style="margin-top:4px">儲存時會自動記下股數、成本、現金的變動。同一檔在不同帳戶各填各的，畫面會自動合併。</div>`}
const usRe=()=>{const b=$('asOvB'),h=b.scrollTop;b.innerHTML=usAcctHtml();b.scrollTop=h};
window.usEd=(j,k,v)=>{if(USE&&USE.rows[j])USE.rows[j][k]=k=='n'?usCode(v):String(v).trim()};
window.usEdAdd=()=>{USE.rows.push({n:'',q:'',c:'',px:'',px0:''});usRe();const L=document.querySelectorAll('#asOvB .usr input[placeholder="代號"]');if(L.length)L[L.length-1].focus()};
window.usEdDel=j=>{USE.rows.splice(j,1);if(!USE.rows.length)USE.rows.push({n:'',q:'',c:'',px:'',px0:''});usRe()};
// 總額↔均價：已經填的數字跟著換算
window.usEdCm=m=>{if(USE.cm==m)return;for(const r of USE.rows){const q=usNum(r.q),c=usNum(r.c);if(q>0&&c!=null)r.c=String(m=='a'?Math.round(c/q*1e4)/1e4:Math.round(c*q*100)/100)}USE.cm=m;usRe()};
window.usEdSave=()=>{const e=USE,name=String(e.name||'').trim();if(!name){toast('請填帳戶名稱',0);return}
 const items=[];for(const r of e.rows){const n=usCode(r.n),q=usNum(r.q),c=usNum(r.c);if(!n&&q==null&&c==null)continue;if(!n){toast('有一列沒填代號',0);return}if(!/^[A-Z0-9.\-]{1,10}$/.test(n)){toast(`代號「${n}」看起來不對`,0);return}if(q==null||q<=0){toast(`${n} 的股數要大於 0（不要了就按 🗑）`,0);return}if(c!=null&&c<0){toast(`${n} 的成本不能是負的`,0);return}
  const px=usNum(r.px);if(px!=null&&px<=0){toast(`${n} 的現價要大於 0`,0);return}items.push({n,q,c0:c==null?null:(e.cm=='a'?c*q:c)})}
 const cash=usNum(e.cash);if(cash!=null&&cash<0){toast('現金不能是負的',0);return}
 if(S.us&&Array.isArray(S.us.accts)&&S.us.accts.some(a=>a.id!=e.id&&(a.name||'')==name)){toast('已經有同名的帳戶',0);return}
 try{if(typeof rpSave=='function')rpSave('更新美股部位前')}catch(x){}
 if(!S.us||!Array.isArray(S.us.accts))S.us=usDef();const us=S.us;us.on=true;let A=e.id?us.accts.find(a=>a.id==e.id):null;const isNew=!A;
 if(!A){A=usAcctDef(usNewId(us),name);us.accts.push(A)}
 // 股利再投入：股數比原本多一點（≤ 5%）、成本欄沒動 → 成本加「差額 × 現價」，記一筆股利再投入（不動現金）
 const DR=[];if(A){const old=usClean(A.items);for(const it of items){const o=old.find(x=>x.n==it.n),row=e.rows.find(x=>usCode(x.n)==it.n);if(!o||!row)continue;const dq=usDripQ(o,it.q),px=usNum(row.px);if(!(dq>0)||!(px>0))continue;
  const c=usNum(row.c),same=o.c0==null?c==null:c!=null&&(e.cm=='a'?Math.abs(c-o.c0/o.q)<1e-4:Math.abs(c-o.c0)<0.005);if(!same)continue;const dC=Math.round(dq*px*100);it.c0=o.c0==null?null:(usC(o.c0)+dC)/100;DR.push({n:it.n,q:dq,amtC:dC})}}
 const after={name,cash,items:usClean(items)},D=isNew?[`新增帳戶，${after.items.length} 檔`]:usDiff(A,after);
 A.name=name;A.cash=cash;A.items=after.items;A.note=String(e.note||'').trim();A.upd=TODAY;
 us.px=us.px||{};us.pxd=us.pxd||{};us.pxa=us.pxa||{};for(const r of e.rows){const n=usCode(r.n),px=usNum(r.px);if(n&&px>0&&String(r.px)!=String(r.px0)){us.px[n]=px;us.pxd[n]=TODAY;us.pxa[n]='手填'}}
 us.log=D.map(t=>({dt:TODAY,acct:A.id,t})).concat(us.log||[]).slice(0,100);
 if(DR.length){const f=usFxNow(),base='t'+Date.now().toString(36);const R=DR.map((x,i)=>({id:base+'r'+i,d:TODAY,acct:A.id,k:'div',drip:1,n:x.n,q:x.q,amtC:x.amtC,cash:0,fx:f?f.v:null,at:TODAY}));
  us.tx=R.concat(us.tx||[]).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);us.log=R.map(r=>({dt:TODAY,acct:A.id,t:`股利再投入 ${r.n} ${usQt(r.q)} 股 ${usU2(r.amtC)}（股數比原本多，成本一起加）`,tx:r.id})).concat(us.log).slice(0,100)}
 usHistSync();USUNDO=null;save();USE=null;AV='us';ls('lcav','us');asClose();toast(D.length?`已更新「${name}」：${D.length} 項變動${DR.length?`（${DR.map(x=>x.n).join('、')} 多的股數記成股利再投入）`:''}`:`「${name}」沒有變動，更新日記為今天`,0)};
window.usEdRm=()=>{const A=S.us.accts.find(a=>a.id==USE.id);if(!A||!confirm(`刪除帳戶「${A.name||A.id}」和裡面的 ${(A.items||[]).length} 檔持股？（會先存還原點）`))return;try{if(typeof rpSave=='function')rpSave('刪除美股帳戶前')}catch(x){}
 S.us.accts=S.us.accts.filter(a=>a!==A);S.us.log=[{dt:TODAY,acct:A.id,t:`刪除帳戶「${A.name||A.id}」`}].concat(S.us.log||[]).slice(0,100);save();USE=null;asClose();toast('已刪除帳戶',0)};

// ---------- 記現金：轉入／轉出／股利利息，有日期；過去的日期會補進走勢（那天以後每個點都加上）
let USK=null;
const usHistShiftAll=(d,dC,acct)=>{const r=usHistShift(usHistGet(),d,dC,acct);try{ls('lcush',JSON.stringify(r.hist))}catch(e){}if(S.us)S.us.hist=r.hist;return r.n};
window.usCash=o=>{o=o||{};const A=(S.us&&S.us.accts)||[];if(!A.length)return usAcct();USK={k:US_CK[o.k]?o.k:'in',acct:o.acct&&A.some(a=>a.id==o.acct)?o.acct:A[0].id,d:TODAY,amt:''};asOvOpen(usCashHtml());usCashPv()};
window.usCashSet=(k,v)=>{if(!USK)return;USK[k]=v;const b=$('asOvB'),h=b.scrollTop;b.innerHTML=usCashHtml();b.scrollTop=h;usCashPv()};
function usCashHtml(){const x=USK,A=S.us.accts||[],a=A.find(y=>y.id==x.acct),c=a?usNum(a.cash):null,H=usHistGet(),d0=H.length?H[0].d:'';
 return`<div class=ovh><button onclick="asClose()">✕</button><b>💵 記現金（美股）</b></div>
 <div class="seg sm">${Object.entries(US_CK).map(([k,l])=>`<button class="${x.k==k?'on':''}" onclick="usCashSet('k','${k}')">${l}</button>`).join('')}</div>
 <div class=g style="margin-top:6px"><label>帳戶<select onchange="usCashSet('acct',this.value)">${A.map(y=>`<option value="${esc(y.id)}" ${y.id==x.acct?'selected':''}>${esc(y.name||y.id)}</option>`).join('')}</select></label><label>金額（USD）<input type=number step=any inputmode=decimal value="${esc(x.amt)}" placeholder="美元" oninput="USK.amt=this.value;usCashPv()"></label></div>
 <div class=h>這個帳戶現在的美元現金：${c==null?'沒填':usU2(usC(c))}</div>
 <label>日期<input type=date value="${esc(x.d)}" max="${TODAY}" onchange="usCashSet('d',this.value)"></label>
 ${d0?`<div class=asbtn style="margin-top:4px"><button class=lk onclick="usCashSet('d','${d0}')">從開始記錄走勢那天（${esc(usD(d0))}）就有</button></div>`:''}
 <div id=usCashP class=asth></div>
 <div class=asbtn><button class=pri onclick="usCashSave()">💾 記下</button><button onclick="asClose()">取消</button></div>
 <div class=h style="margin-top:4px">記了就從那天起一直算在帳戶裡，直到記一筆轉出。日期在過去的話，那天以後的資產趨勢每個點都會加上（或減掉）這筆錢。<br>只是照券商 App 對帳、不知道錢是哪天進出的，用「更新部位」改現金就好（只從今天算）。</div>`}
const usCashPtN=d=>usHistGet().filter(h=>h.d>=d).length;
window.usCashPv=()=>{const el=$('usCashP');if(!el||!USK)return;const A=(S.us.accts||[]).find(a=>a.id==USK.acct);if(!A||usNum(USK.amt)==null){el.innerHTML='<span class=h>填好金額，這裡會算出記下後的現金。</span>';return}
 const r=usCashApply(A,{k:USK.k,amt:USK.amt});if(r.err){el.innerHTML=`<span class=wn>${esc(r.err)}</span>`;return}const n=USK.d?usCashPtN(USK.d):0,dC=usCashD(r.rec);
 el.innerHTML=`記下後現金 <b>${usU2(usC(r.cash))}</b><br><span class=h>${n?`資產趨勢 ${esc(usD(USK.d))} 以後的 ${n} 個點，帳戶總值和現金各${dC<0?'減':'加'} ${usU2(Math.abs(dC))}`:'從今天起算進資產趨勢'}</span>`};
window.usCashSave=()=>{const x=USK,us=S.us,A=(us.accts||[]).find(a=>a.id==x.acct);if(!A)return;if(!/^\d{4}-\d{2}-\d{2}$/.test(x.d||'')||isNaN(Date.parse(x.d))){toast('請填日期',0);return}if(x.d>TODAY){toast('日期不能是未來',0);return}
 const r=usCashApply(A,{k:x.k,amt:x.amt});if(r.err){toast(r.err,0);return}
 try{if(typeof rpSave=='function')rpSave('記美股現金前')}catch(e){}
 const f=usFxNow(),rec=Object.assign({id:'t'+Date.now().toString(36),d:x.d,acct:A.id},r.rec,{fx:f?f.v:null,at:TODAY});
 A.cash=r.cash;us.tx=[rec].concat(us.tx||[]).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);
 const n=usHistShiftAll(x.d,usCashD(rec),A.id);rec.hn=n;
 const t=`${US_CK[rec.k]} ${usU2(rec.amtC)}${x.d!=TODAY?`（${usD(x.d)}）`:''}${n?`，補進資產趨勢 ${n} 個點`:''}`;
 us.log=[{dt:TODAY,acct:A.id,t,tx:rec.id}].concat(us.log||[]).slice(0,100);
 save();USK=null;AV='us';ls('lcav','us');asClose();toast('已記下：'+t,0)};

// ---------- 記買進／賣出：照一筆交易改股數、成本、現金，賣出記下已實現損益（S.us.tx，新的在前）
let USX=null;
const usU2=c=>usU(c,2),usSg2=c=>c==null?'—':(c>0?'+':'')+usU(c,2);
const usTxAccts=()=>{const A=S.us.accts||[];return USX.k=='s'?A.filter(a=>usClean(a.items).some(x=>x.n==USX.n)):A};
function usTxPick(){const L=usTxAccts();if(!L.some(a=>a.id==USX.acct)){USX.acct=L[0]?L[0].id:'';USX.cash=null}const A=L.find(a=>a.id==USX.acct);if(USX.cash==null)USX.cash=usTxCash(USX.acct,USX.k)}
// 錢要不要進出帳戶現金的預設：賣出一定加；買進只有填過現金的帳戶才扣
function usTxCash(id,k){const A=(S.us.accts||[]).find(a=>a.id==id);return k=='s'?1:A&&usNum(A.cash)!=null?1:0}
window.usTx=o=>{o=o||{};if(!S.us||!(S.us.accts||[]).length)return usAcct();if(typeof qtReset=='function')qtReset();USX={k:o.k=='b'?'b':'s',n:usCode(o.n),acct:o.acct||'',d:usNyDay(),q:'',px:'',fee:'',cost:'',why:'',cash:null};usTxPick();asOvOpen(usTxHtml());usTxPv()};
window.usTxSet=(k,v)=>{if(!USX)return;if(k=='n')v=usCode(v);if(k=='k'||k=='acct')USX.cash=null;USX[k]=v;usTxPick();const b=$('asOvB'),h=b.scrollTop;b.innerHTML=usTxHtml();b.scrollTop=h;usTxPv()};
function usTxHtml(){const x=USX,us=S.us,L=usTxAccts(),A=L.find(a=>a.id==x.acct),it=A?usClean(A.items).find(y=>y.n==x.n):null,codes=[...new Set((us.accts||[]).flatMap(a=>usClean(a.items).map(y=>y.n)))].sort(),s=x.k=='s';
 const inp=(k,ph)=>`<input type=number step=any inputmode=decimal value="${esc(x[k])}" placeholder="${ph}" oninput="USX.${k}=this.value;usTxPv()">`;
 const avg=it&&it.c0!=null&&it.q>0?it.c0/it.q:null;
 return`<div class=ovh><button onclick="asClose()">✕</button><b>${s?'記賣出':'記買進'}（美股）</b></div>
 ${typeof qtBox=='function'?qtBox('us')+qtSw('us'):''}
 <div class="seg sm"><button class="${s?'':'on'}" onclick="usTxSet('k','b')">買進</button><button class="${s?'on':''}" onclick="usTxSet('k','s')">賣出</button></div>
 <div class=g style="margin-top:6px"><label>代號<input value="${esc(x.n)}" list=usTxL autocapitalize=characters autocomplete=off placeholder="例如 AAPL" onchange="usTxSet('n',this.value)"><datalist id=usTxL>${codes.map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
  <label>帳戶${L.length?`<select onchange="usTxSet('acct',this.value)">${L.map(a=>`<option value="${esc(a.id)}" ${a.id==x.acct?'selected':''}>${esc(a.name||a.id)}</option>`).join('')}</select>`:`<span class=wn style="display:block;margin-top:6px">${x.n?'沒有帳戶持有 '+esc(x.n):'先填代號'}</span>`}</label></div>
 ${A&&x.n?`<div class=h>${it?`這個帳戶有 ${usQt(it.q)} 股，${it.c0==null?'沒填成本':it.c0===0?'成本 0（公司給的）':`成本 ${usU2(usC(it.c0))}（均價 ${avg.toLocaleString('en-US',{maximumFractionDigits:4})}）`}。`:'這個帳戶還沒有這一檔，記下後會新增。'}${!s&&it&&it.c0===0?' 買進後會和公司給的股數合併成同一筆成本。':''}</div>`:''}
 <div class=g><label>成交日（美東日期）<input type=date value="${esc(x.d)}" max="${TODAY}" onchange="USX.d=this.value"></label><label>股數${inp('q',s&&it?'最多 '+usQt(it.q):'股數')}</label></div>
 <div class=g><label>成交價（USD）${inp('px','每股')}</label><label>手續費（USD）${inp('fee','沒有就留空')}</label></div>
 ${s?`<label>賣出部分的成本（USD）${inp('cost',it&&it.c0!=null?'留空＝照均價扣':'這一檔沒填成本')}</label><div class=h>留空就照均價扣。想和券商 App 的已實現損益對得上，就填券商顯示的這批成本（很多券商預設先買先賣）。</div>`:''}
 <label>為什麼${s?'賣':'買'}（一句話，之後復盤用）<input value="${esc(x.why||'')}" maxlength=${US_WHY} placeholder="${s?'例如：財測下修、換到更看好的':'例如：財報後拉回、需求沒變'}" oninput="USX.why=this.value"></label>
 <label class=ck style="font-size:13px;margin:8px 0"><input type=checkbox ${x.cash?'checked':''} onchange="USX.cash=this.checked?1:0;usTxPv()"> ${s?'賣得的錢加進這個帳戶的美元現金':'錢從這個帳戶的美元現金扣'}</label>
 <div id=usTxP class=asth></div>
 <div class=asbtn><button class=pri onclick="usTxSave()">💾 記下</button><button onclick="asClose()">取消</button></div>
 <div class=h style="margin-top:4px">記下後會自動改這個帳戶的股數、成本${x.cash?'、現金':''}，也會寫進部位變動紀錄。記錯了到最下面「🕘 交易與部位變動紀錄」點那一筆刪掉，部位會跟著還原。</div>`}
const usTxT=()=>({k:USX.k,n:USX.n,q:USX.q,px:USX.px,fee:USX.fee,cost:USX.k=='s'?USX.cost:'',cash:USX.cash});
// 預覽：股數、成交價都填了才算
window.usTxPv=()=>{const el=$('usTxP');if(!el||!USX)return;const A=(S.us.accts||[]).find(a=>a.id==USX.acct);if(!A||!USX.n||usNum(USX.q)==null||usNum(USX.px)==null){el.innerHTML='<span class=h>填好股數和成交價，這裡會算出金額'+(USX.k=='s'?'和已實現損益':'')+'。</span>';return}
 const r=usTxApply(A,usTxT());if(r.err){el.innerHTML=`<span class=wn>${esc(r.err)}</span>`;return}const c=r.rec,left=r.items.find(y=>y.n==USX.n);
 el.innerHTML=(c.dq?`<span class=h>比 App 多 ${usQt(c.dq)} 股（多半是股利再投入）：記成股利 ${usU2(c.dC)}，成本也加 ${usU2(c.dC)}，再全部賣出。</span><br>`:'')+(USX.k=='s'?`成交金額 ${usU2(c.amtC)}${c.procC!=c.amtC?'，扣手續費實拿 '+usU2(c.procC):''}<br>扣掉成本 ${c.costC==null?'—（沒填成本）':usU2(c.costC)}<br>已實現損益 <b class="${usCl(c.pnlC)}">${c.pnlC==null?'算不出來':usSg2(c.pnlC)}${c.pnlC!=null&&c.costC>0?'（'+usPc(c.pnlC/c.costC*100)+'）':''}</b><br><span class=h>記下後剩 ${left?usQt(left.q)+' 股':'0 股（這一檔會從帳戶移除）'}${USX.cash?'，現金 '+usU2(usC(r.cash)):''}</span>`
  :`總花費 ${usU2(c.procC)}${c.procC!=c.amtC?'（含手續費）':''}<br><span class=h>記下後有 ${usQt(left.q)} 股${left.c0!=null?'，成本 '+usU2(usC(left.c0)):''}${USX.cash?'，現金剩 '+usU2(usC(r.cash)):''}</span>`)};
// 把一筆美股買賣寫進資料（表單和「打一句話」共用，2026-12-24 從 usTxSave 拆出）：回傳 {err} 或 {t}；x＝{k,n,acct,d,q,px,fee,cost,cash,why}
// why＝為什麼買賣（2026-12-25，選填）：有寫才存進這筆紀錄，不影響任何計算
const US_WHY=200,usWhy=v=>String(v??'').replace(/\s+/g,' ').trim().slice(0,US_WHY);
function usTxDo(x){const us=S.us,A=(us.accts||[]).find(a=>a.id==x.acct);if(!A)return{err:x.n?'沒有帳戶持有 '+x.n:'請填代號'};
 if(!/^\d{4}-\d{2}-\d{2}$/.test(x.d||'')||isNaN(Date.parse(x.d)))return{err:'請填成交日'};if(x.d>TODAY)return{err:'成交日不能是未來'};
 const r=usTxApply(A,{k:x.k,n:x.n,q:x.q,px:x.px,fee:x.fee,cost:x.k=='s'?x.cost:'',cash:x.cash});if(r.err)return{err:r.err};
 let id='t'+Date.now().toString(36);while((us.tx||[]).some(z=>z.id==id))id+='b';   // 一次記好幾筆時可能同一毫秒
 const f=usFxNow(),c=r.rec,rec=Object.assign({id,d:x.d,acct:A.id},c,{fx:f?f.v:null,at:TODAY},usWhy(x.why)?{why:usWhy(x.why)}:{});
 const dr=c.dq?{id:rec.id+'d',d:x.d,acct:A.id,k:'div',drip:1,n:c.n,q:c.dq,amtC:c.dC,cash:0,fx:f?f.v:null,at:TODAY}:null;
 A.items=r.items;A.cash=r.cash;us.tx=(dr?[rec,dr]:[rec]).concat(us.tx||[]).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);
 const t=`${c.k=='s'?'賣出':'買進'} ${c.n} ${usQt(c.q)} 股 @ ${c.px}${x.d!=TODAY?`（${usD(x.d)} 成交）`:''}${c.k=='s'?'，已實現 '+(c.pnlC==null?'算不出（沒填成本）':usSg2(c.pnlC)):''}${c.dq?`（含股利再投入 ${usQt(c.dq)} 股 ${usU2(c.dC)}）`:''}`;
 us.log=[{dt:TODAY,acct:A.id,t,tx:rec.id}].concat(us.log||[]).slice(0,100);return{t}}
window.usTxSave=()=>{const x=USX,A=(S.us.accts||[]).find(a=>a.id==x.acct),chk=A?usTxApply(A,usTxT()):null;
 if(chk&&!chk.err&&/^\d{4}-\d{2}-\d{2}$/.test(x.d||'')&&x.d<=TODAY)try{if(typeof rpSave=='function')rpSave(`記美股${x.k=='s'?'賣出':'買進'}前`)}catch(e){}
 const r=usTxDo(x);if(r.err){toast(r.err,0);return}
 usHistSync();save();USX=null;AV='us';ls('lcav','us');asClose();toast('已記下：'+r.t,0)};
// 一筆交易的明細與刪除
window.usTxView=id=>{const r=(S.us.tx||[]).find(x=>x.id==id);if(!r)return;if(US_CK[r.k])return usCashView(r);const s=r.k=='s';
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>${s?'賣出':'買進'} ${esc(r.n)}</b></div>
 <div class=asl>${esc(r.d)}・${esc(usAcN(r.acct))}<br>${usQt(r.q)} 股 @ ${r.px}，手續費 ${usU2(usC(r.fee))}<br>${s?`實拿 ${usU2(r.procC)}，成本 ${r.costC==null?'沒填':usU2(r.costC)}<br>已實現損益 <b class="${usCl(r.pnlC)}">${r.pnlC==null?'算不出來':usSg2(r.pnlC)}</b>${r.pnlC!=null&&r.fx>0?`（約 NT$${R(r.pnlC/100*r.fx)}，記帳當時匯率 ${r.fx}）`:''}`:`總花費 ${usU2(r.procC)}`}<br>${r.cash?(s?'錢已加進帳戶現金':'錢已從帳戶現金扣'):'沒有動帳戶現金'}</div>
 <label>為什麼${s?'賣':'買'}（一句話，改完自動存）<input value="${esc(r.why||'')}" maxlength=${US_WHY} placeholder="還沒寫" oninput="usTxWhy('${esc(r.id)}',this.value,1)" onchange="usTxWhy('${esc(r.id)}',this.value)"></label>
 <div class=asbtn><button onclick="usTxDel('${esc(r.id)}',1)">🗑 刪除並還原部位</button><button onclick="usTxDel('${esc(r.id)}',0)">只刪紀錄</button></div>
 <div class=h>「刪除並還原部位」會把這筆對股數、成本${r.cash?'、現金':''}的影響倒回去。如果你之後已經在「更新部位」手動改過這一檔，就用「只刪紀錄」，避免改兩次。</div>`)};
window.usTxWhy=(id,v,q)=>{const r=(S.us.tx||[]).find(x=>x.id==id);if(!r)return;const w=usWhy(v);if(w)r.why=w;else delete r.why;if(q)return;save();toast(w?'已記下原因':'已清掉原因',0)};
window.usTxDel=(id,restore)=>{const us=S.us,r=(us.tx||[]).find(x=>x.id==id);if(!r)return;const A=(us.accts||[]).find(a=>a.id==r.acct),ck=!!US_CK[r.k];let u=null;
 if(restore){if(!A){toast('找不到這筆的帳戶，請用「只刪紀錄」',0);return}u=r.drip?usDripUndo(A,r):ck?usCashUndo(A,r):usTxUndo(A,r);if(u.err){toast(u.err+'；請改用「只刪紀錄」',0);return}}
 if(!confirm(restore?'刪除這筆並還原部位？（會先存還原點）':'只刪紀錄，部位不動？'))return;
 try{if(typeof rpSave=='function')rpSave('刪除美股交易前')}catch(e){}
 if(u){if(!ck||r.drip)A.items=u.items;A.cash=u.cash;if(ck&&!r.drip)usHistShiftAll(r.d,-usCashD(r),r.acct)}us.tx=us.tx.filter(x=>x!==r);
 us.log=[{dt:TODAY,acct:r.acct,t:`刪除 ${usD(r.d)} ${ck?US_CK[r.k]+' '+usU2(r.amtC):(r.k=='s'?'賣出':'買進')+' '+r.n+' '+usQt(r.q)+' 股'}的紀錄${u?(ck?'（現金和資產趨勢已還原）':'（部位已還原）'):''}`}].concat(us.log||[]).slice(0,100);
 if(!ck)usHistSync();save();asClose();toast(u?'已刪除，部位已還原':'已刪除紀錄',0)};
function usCashView(r){if(r.drip)return asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>股利再投入 ${esc(r.n)} ${usU2(r.amtC)}</b></div>
 <div class=asl>${esc(r.d)}・${esc(usAcN(r.acct))}<br>股數比 App 多 ${usQt(r.q)} 股，當成券商把股息自動買成零股：算進股利 ${usU2(r.amtC)}，成本也加這麼多；現金不變。${r.fx>0?`<br>約 NT$${R(r.amtC/100*r.fx)}（記帳當時匯率 ${r.fx}）`:''}</div>
 <div class=asbtn><button onclick="usTxDel('${esc(r.id)}',1)">🗑 刪除並還原</button><button onclick="usTxDel('${esc(r.id)}',0)">只刪紀錄</button></div>
 <div class=h>「刪除並還原」會把這 ${usQt(r.q)} 股和成本扣回去；那一檔已經賣掉的話，用「只刪紀錄」。</div>`);asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>${US_CK[r.k]} ${usU2(r.amtC)}</b></div>
 <div class=asl>${esc(r.d)}・${esc(usAcN(r.acct))}<br>${r.hn?`記的時候補進資產趨勢 ${r.hn} 個點`:'從記的那天起算進資產趨勢'}${r.k=='div'&&r.fx>0?`<br>約 NT$${R(r.amtC/100*r.fx)}（記帳當時匯率 ${r.fx}）`:''}</div>
 <div class=asbtn><button onclick="usTxDel('${esc(r.id)}',1)">🗑 刪除並還原</button><button onclick="usTxDel('${esc(r.id)}',0)">只刪紀錄</button></div>
 <div class=h>「刪除並還原」會把帳戶現金和資產趨勢改回去（之後新記的資產趨勢點也一起改）。之後已經在「更新部位」照券商改過現金，就用「只刪紀錄」，避免改兩次。</div>`)}
// 一筆買賣或現金紀錄的一行（交易與部位變動紀錄、走勢點的說明共用）
const usTxTxt=r=>r.drip?`💵 股利再投入 ${r.n} ${usQt(r.q)} 股 +${usU2(r.amtC)}`:US_CK[r.k]?`💵 ${US_CK[r.k]} ${r.k=='out'?'−':'+'}${usU2(r.amtC)}`:`${r.k=='s'?'賣出':'買進'} ${r.n} ${usQt(r.q)} 股 @ ${r.px}${r.k=='s'&&r.pnlC!=null?'，已實現 '+usSg2(r.pnlC):''}`;
const usTxRow=r=>US_CK[r.k]?`<div class=asr onclick="usTxView('${esc(r.id)}')"><div class=a1><span>${esc(usD(r.d))} <b>💵 ${r.drip?'股利再投入 '+esc(r.n)+' '+usQt(r.q)+' 股':US_CK[r.k]}</b></span><b class="${r.k=='div'?'up':''}">${r.k=='out'?'−':'+'}${usU2(r.amtC)}</b></div><div class=a2><span>${esc(usAcN(r.acct))}</span><span class=h>點一下看明細、刪除</span></div></div>`:`<div class=asr onclick="usTxView('${esc(r.id)}')"><div class=a1><span>${esc(usD(r.d))} <b>${r.k=='s'?'賣出':'買進'} ${esc(r.n)}</b> ${usQt(r.q)} 股</span>${r.k=='s'?`<b class="${usCl(r.pnlC)}">${r.pnlC==null?'<small class=h>沒填成本</small>':usSg2(r.pnlC)}</b>`:`<span>${usU2(r.procC)}</span>`}</div><div class=a2><span>@ ${r.px}・${esc(usAcN(r.acct))}</span><span class=h>點一下看明細${r.why?'':'、寫原因'}、刪除</span></div>${r.why?`<div class=h style="overflow-wrap:anywhere">${esc(r.why)}</div>`:''}</div>`;
// ---------- 一檔：各帳戶明細、手填現價、名稱、主題
window.usStock=n=>{n=usCode(n);const us=S.us,T=usCalc(us,usAu()),r=T.rows.find(x=>x.n==n),fx=usFxNow(),at=(us.attr||{})[n]||{},p=usPx(us,n,usAu()),ee=((USDT.ev&&USDT.ev.earn)||{})[n];if(!r)return;
 const tags=[...new Set([...Object.keys(S.themes||{}),...Object.values(us.attr||{}).map(x=>x&&x.tag).filter(Boolean)])].sort();
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>${esc(n)} ${esc(at.name||'')}</b></div>
 <div class=ast><div class=c><small>市值</small><b>${usMn(r.mvC,fx)}</b><small>${usQt(r.q)} 股</small></div><div class=c><small>未實現損益</small><b class="${usCl(r.plC)}">${r.plC!=null?usSg(r.plC,fx):'—'}</b><small>${r.plC!=null?usPcF(r.plp,r.free):'沒填成本'}</small></div>
  <div class=c><small>均價</small><b>${r.avg!=null?r.avg.toLocaleString('en-US',{maximumFractionDigits:2}):'—'}</b><small>${r.free?'公司給的':r.freeQ>0?'只算自己買的':r.allCost?'券商成本':'只算有填成本的'}</small></div><div class=c><small>占比（美股持股）</small><b>${r.w!=null?r.w.toFixed(1)+'%':'—'}</b><small>${usPxTxt(r)}</small></div></div>
 <div class=sub>各帳戶</div>${r.parts.map(x=>`<div class=asr onclick="usAcct('${esc(x.id)}')"><div class=a1><b>${esc(x.name||x.id)}</b><b>${usMn(x.mvC,fx)}</b></div><div class=a2><span>${usQt(x.q)} 股${x.free?'・公司給的（成本 0）':x.cC!=null?'・成本 '+usU(x.cC,2):'・沒填成本'}</span><span>${x.plC!=null?`<b class="${usCl(x.plC)}">${usSg(x.plC,fx)}${x.plp!=null?`（${usPc(x.plp)}）`:''}</b>`:''}</span></div></div>`).join('')}
 <div class=asbtn><button onclick="usTx({n:'${esc(n)}',k:'s'})">➖ 賣出</button><button onclick="usTx({n:'${esc(n)}',k:'b'})">➕ 買進</button>${(()=>{const m=usRealized(S.us.tx,'').by.find(m=>m.n==n);return m?`<span class=h style="align-self:center">已實現 <b class="${usCl(m.pnlC)}">${usSg2(m.pnlC)}</b></span>`:''})()}</div>
 <div class=asbtn><button onclick="usAsk('earn','${esc(n)}')">🤖 財報後檢查</button>${ee?`<span class=h style="align-self:center">財報日 ${esc(ee.d)}</span>`:''}</div>
 <div class=asth><b>現價與標籤</b>${p&&p.src=='a'?`<div class=h>這一檔有自動收盤價（${esc(usD(p.d))}）；手填的日期比它新才會用手填的。</div>`:''}<div class=g><label>現價（USD）<input id=usPxV type=number step=any inputmode=decimal value="${p&&p.src=='m'?p.v:''}" placeholder="${p?p.v:'手填'}"></label><label>價格日期<input id=usPxD type=date value="${p&&p.src=='m'&&p.d?esc(p.d):TODAY}"></label></div>
  <div class=g><label>名稱（選填）<input id=usNmV value="${esc(at.name||'')}" placeholder="公司或 ETF 名稱"></label><label>主題（選填，和台股用同一組名稱）<input id=usTgV list=usTgL value="${esc(at.tag||'')}" placeholder="例如 半導體"><datalist id=usTgL>${tags.map(t=>`<option value="${esc(t)}">`).join('')}</datalist></label></div>
  <div class=asbtn><button class=pri onclick="usStockSave('${esc(n)}')">💾 儲存</button></div></div>`)};
window.usStockSave=n=>{const us=S.us,v=usNum($('usPxV').value),d=$('usPxD').value||TODAY,nm=$('usNmV').value.trim(),tg=$('usTgV').value.trim();if(v!=null&&v<=0){toast('現價要大於 0',0);return}if(d>TODAY){toast('價格日期不能是未來',0);return}
 us.px=us.px||{};us.pxd=us.pxd||{};us.pxa=us.pxa||{};us.attr=us.attr||{};if(v!=null){us.px[n]=v;us.pxd[n]=d;us.pxa[n]='手填'}
 if(nm||tg)us.attr[n]={name:nm,tag:tg};else delete us.attr[n];usHistSync();save();asClose();toast('已儲存 '+n,0)};

// ---------- 總覽那一格（唯讀）
function allViewHtml(T,fx){let grp={};try{grp=stExposure(S).grp||{}}catch(e){}const z=asSum(S),CS=asCash(),cash=CS.v!=null?Math.max(0,CS.v*1e4):null;let rem=null;try{const r=settle(S,curEff());if(r&&r.rem>0)rem=r.rem}catch(e){}
 const V=usAllView({p:z.p.mv,a:z.a.mv,cash},T,fx,rem),CO={p:'var(--c2)',a:'var(--c3)',c:'var(--c8)',us:'var(--c5)',uc:'var(--c5s)',TWD:'var(--c6)',USD:'var(--c5)'},pc=p=>p>=10||p==0?p.toFixed(0):p.toFixed(1);
 const bar=L=>`<div class=asbar>${L.map(s=>s.v>0?`<span style="width:${s.p}%;background:${CO[s.k]}" title="${s.l||s.k}"${s.go?` onclick="avSet('${s.go}')"`:''}></span>`:'').join('')}</div>`;
 return`<div class=p><b>🌐 全資產（新台幣）</b>${tipI('不含信貸計算；信貸數字請看 💰 信貸。','全資產')}<div class=allb>${W2(V.tot)} 萬</div>
  ${(V.noFx||z.miss.length||T.miss.length||(V.cashNull&&V.tot>0))?'<div class=h>':''}${V.noFx?'<span class=wn>沒有匯率，美股還沒算進來。</span>':''}${z.miss.length?`<span class=wn>台股有 ${z.miss.length} 檔沒有現價。</span>`:''}${T.miss.length?`<span class=wn>美股有 ${T.miss.length} 檔沒有現價，沒算進來。</span>`:''}${V.cashNull&&V.tot>0?'台股帳戶現金還沒填。':''}${(V.noFx||z.miss.length||T.miss.length||(V.cashNull&&V.tot>0))?'</div>':''}
  ${V.tot>0?`<div class=sub>配置</div>${typeof pieHtml=='function'?pieHtml('all',pieAllTabs(V,T,fx)):`${bar(V.segs)}${V.segs.filter(s=>s.v>0).map(s=>`<div class="asl alll" onclick="avSet('${s.go}')"><span><span class=dot style="background:${CO[s.k]}"></span>${s.l}</span><span>${W2(s.v)} 萬　<b>${pc(s.p)}%</b></span></div>`).join('')}`}
  <div class=sub>幣別曝險</div>${bar(V.ccy)}
  <div class=asl><span class=dot style="background:${CO.TWD}"></span>新台幣 ${pc(V.ccy[0].p)}%　<span class=dot style="background:${CO.USD}"></span>美元 ${pc(V.ccy[1].p)}%</div>`:`<div class=asl>還沒有資料。台股到「台股」記交易或填持股；美股到「美股」新增帳戶。</div>`}
  ${V.loan?`<div class="asl h">剩餘貸款本金 ${W2(V.loan.rem)} 萬</div>`:''}</div>
 <div class=p><div class="asl alll" onclick="avSet('tw')"><b>🇹🇼 台股</b><button class=lk>看台股 ›</button></div>
  <div class=asl>持股市值 <b>${W2(z.mv)} 萬</b>｜未實現損益 <b class="${asC(z.ub)}">${asM(z.ub)}</b>${z.cb?`（${asPct(z.ub/z.cb*100)}）`:''}${cash!=null?`｜現金 ${W2(cash)} 萬`:''}</div><div class=h>現價：${typeof pxStatus=='function'?pxStatus():''}</div></div>
 <div class=p><div class="asl alll" onclick="avSet('us')"><b>🇺🇸 美股</b><button class=lk>看美股 ›</button></div>
  ${!(S.us.accts||[]).length?`<div class=asl>還沒有美股帳戶 <button class=lk onclick="event.stopPropagation();usAcct()">＋新增帳戶 ›</button></div></div>`:`<div class=asl>帳戶總值 <b>${usU(T.valC)}</b>${fx?`（約 ${W2(T.valC/100*fx.v)} 萬）`:''}｜未實現損益 ${T.plN?`<b class="${usCl(T.plC)}">${(T.plC>=0?'+':'')+usU(T.plC)}${T.plp!=null?`（${usPc(T.plp)}）`:''}</b>`:'<span class=h>沒有填成本</span>'}｜現金 ${usU(T.cashC)}</div>
  <div class=h>${usPxLine(T)}</div></div>`}
 ${usThemeHtml(grp,T,fx,V.tot)}
 <div class=p><b>💱 匯率（1 美元換新台幣）</b><div class=asl>目前用 <b>${usFxTxt(fx)}</b> <button class=lk onclick="usFxLoad(1)">🔄 重抓</button></div>
  <div class=g><label>手填匯率<input id=usFxV type=number step=any inputmode=decimal value="${S.us.fxManual?S.us.fxManual.v:''}" placeholder="例如 32.1"></label><label>日期<input id=usFxD type=date value="${S.us.fxManual&&S.us.fxManual.d?esc(S.us.fxManual.d):TODAY}"></label></div>
  <div class=asbtn><button onclick="usFxSet()">存手填匯率</button>${tipI('自動匯率是臺灣銀行美金即期買入與賣出的中價，每個營業日傍晚更新；抓不到時用備援來源並標示。\n自動和手填取日期比較新的；手填欄清空再存＝不用手填。','匯率')}</div></div>`}
window.usWSet=(k,v)=>{v=usNum(v);if(v==null||v<=0||v>100){toast('請填 0～100 之間的數字',0);asCalc();return}S.us.watch=Object.assign({},S.us.watch,{[k]:v});save();asCalc()};

// ---------- 主題集中度（總覽；2026-11-30 改成台股、美股左右兩欄，ETF 也算）
// 台股：主動持股的主題（族群取法同 stGrpOf）＋被動部位每檔 ETF 一列；美股：每檔填的主題，沒填的各自一列。百分比都是占全資產，兩欄可以直接比
function usEtfGrp(){const M={};try{for(const r of asRows(S))if(r.ac=='p'&&r.open&&r.mv>0){const g=(typeof nameOf=='function'&&nameOf(r.c))||r.c;M[g]=(M[g]||0)+r.mv}}catch(e){}
 // 期貨（F3）：用曝險算，多單算一列「加權指數期貨」（空單是避險，從這列扣）
 try{if(typeof futOn=='function'&&futOn(S)){const F=futAt(S,TODAY,futMk(S));if(F&&F.ex>0)M['加權指數期貨（曝險）']=F.ex}}catch(e){}return M}
function usThemeHtml(grp,T,fx,tot){const C=usThemeCols(grp,usEtfGrp(),T,fx,tot,5);if(!C.tw.rows.length&&!C.us.rows.length)return'';
 const mx=Math.max(1,...C.tw.rows.map(x=>x.p),...C.us.rows.map(x=>x.p)),pc=p=>p.toFixed(p>=10?0:1);
 const col=(t,c,clr,empty)=>`<div class=thcol><div class=thh><b>${t}</b><span class=h>${pc(c.p)}%</span></div>${c.rows.length?c.rows.map(x=>`<div class=thr onclick="this.classList.toggle('sh')"><div class=thl><span title="${esc(x.g)}">${esc(x.g)}</span><b>${pc(x.p)}%</b></div><div class=thb><span style="width:${(x.p/mx*100).toFixed(1)}%;background:${clr}"></span></div><div class="h tha">${W2(x.v)} 萬</div></div>`).join(''):`<div class=h>${empty}</div>`}</div>`;
 return`<div class=p><b>🧭 主題集中度</b>${tipI('台股：主動持股依主題（族群標籤 → 所屬主題；都沒填的用族群分類自動判斷），被動 ETF 每檔一列。\n美股：每一檔在「美股」點進去填的主題；沒填的各自一列。\n百分比都是占全資產（含現金），兩邊可以直接比；各欄前 5 項，其餘合成「其他」。名稱太長會截斷，點一列看全名和金額。','主題集中度')}
  <div class=thg>${col('🇹🇼 台股',C.tw,'var(--c3)','還沒有台股持股')}${col('🇺🇸 美股',C.us,'var(--c5)',C.noFx?'沒有匯率，美股還沒算進來':'還沒有美股持股')}</div>
  ${C.us.rows.some(x=>/（未分主題）$/.test(x.g))?'<div class=h style="margin-top:4px">美股標「未分主題」的，到「美股」點那一檔填主題。</div>':''}</div>`}

// ---------- 貼上 AI 整理的截圖（投資帳本 v1 的 positions）：預覽差異 → 整個帳戶覆寫 → 可以復原
const US_PASTE_TIP=n=>`請把這張券商庫存截圖整理成下面的 JSON，只輸出 JSON：
- 金額都用美元；股數保留小數。
- 看不清楚的欄位不要寫，不要猜。截圖裡沒有的代號不要補。
- cost 是成本總額；畫面只有均價就改填 avg。看不到成本就不要寫 cost（寫 0 代表公司給的股票，例如 RSU）。price 是畫面上的現價，cash 是美元現金，畫面有才填。
- date 填截圖的日期。
{"format":"投資帳本 v1","positions":[{"market":"US","account":"${n||'帳戶名稱'}","date":"YYYY-MM-DD","cash":0,"items":[{"code":"代號","qty":10,"cost":1500,"price":160}]}]}`;
const usCopy=(t,msg)=>{const ok=()=>toast(msg,0),fb=()=>{const e=document.createElement('textarea');e.value=t;document.body.appendChild(e);e.select();try{document.execCommand('copy')}catch(x){}e.remove();ok()};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,fb);else fb()};
window.usPaste=(id,txt)=>{USP={id:id||'',txt:txt||'',partial:0,allPx:0,pos:null,err:'',map:[]};asOvOpen(usPasteHtml());if(txt)usPasteRun()};
function usPasteHtml(){const p=USP,A=(S.us&&S.us.accts)||[];
 return`<div class=ovh><button onclick="asClose()">✕</button><b>📥 貼上 AI 整理的截圖</b></div>
 <div class=h>① 把券商 App 的庫存截圖和下面這段說明一起交給 AI（Claude、Gemini、ChatGPT 都可以）② 把 AI 回的 JSON 貼到這裡 ③ 看過差異再套用。</div>
 <div class=asbtn><button onclick="usCopy(US_PASTE_TIP(USP.id?usAcN(USP.id):''),'已複製說明，連同截圖貼給 AI')">📋 複製給 AI 的說明</button></div>
 <textarea id=usPsT rows=6 style="width:100%;margin-top:6px" placeholder='貼上 AI 回覆（含 "positions" 的 JSON）' onchange="USP.txt=this.value">${esc(p.txt)}</textarea>
 <div class=asbtn><button class=pri onclick="USP.txt=$('usPsT').value;usPasteRun()">預覽差異</button><button onclick="asClose()">取消</button></div>
 ${p.err?`<div class=stal style="border-color:var(--badb);background:var(--badbg)">❌ ${esc(p.err)}</div>`:''}
 ${p.pos?`<label class=asl><input type=checkbox ${p.partial?'checked':''} onchange="USP.partial=this.checked?1:0;usPasteRun()"> 截圖只截到一部分：只更新出現的代號，其他不動</label>
  ${p.pos.map((po,i)=>{const m=p.map[i],Ac=m.id=='new'?null:A.find(a=>a.id==m.id),r=usPasteApply(Ac,po,p.partial);return`<div class=asth><b>${esc(po.account||'（沒寫帳戶名稱）')}</b>${po.date?` <span class=h>${esc(po.date)}</span>`:''}
   <label>更新到 <select onchange="USP.map[${i}].id=this.value;usPasteRe()">${A.map(a=>`<option value="${esc(a.id)}" ${m.id==a.id?'selected':''}>${esc(a.name||a.id)}</option>`).join('')}<option value="new" ${m.id=='new'?'selected':''}>＋新增帳戶「${esc(po.account||'新帳戶')}」</option></select></label>
   ${r.diff.length?r.diff.map(t=>`<div class=asl>・${esc(t)}</div>`).join(''):'<div class="asl ok">沒有變動</div>'}${(()=>{const ks=Object.keys(r.px);if(!ks.length)return'';const use=usPastePx(r.px,USDT.px&&USDT.px.px,p.allPx),skip=ks.filter(n=>!(n in use));
    return`${Object.keys(use).length?`<div class=h>帶入現價（沒有自動收盤價的代號）：${Object.keys(use).map(n=>esc(n)+' '+use[n]).join('、')}</div>`:''}${skip.length?`<div class=h>不帶入截圖現價（用自動收盤價）：${skip.map(esc).join('、')}</div>`:''}`})()}${r.bad.length?`<div class=wn>${r.bad.map(esc).join('；')}</div>`:''}</div>`}).join('')}
  ${p.pos.some((po,i)=>Object.keys(usPasteApply(null,po,0).px).some(usAutoPx))?`<label class=asl><input type=checkbox ${p.allPx?'checked':''} onchange="USP.allPx=this.checked?1:0;usPasteRe()"> 有自動收盤價的代號也改用截圖上的現價</label>
  <div class=h>建議不要勾：截圖上的現價可能是盤前、盤後或夜間時段的成交價，不是正常盤收盤價；App 的市值和漲跌都以正常盤收盤為準。</div>`:''}
  <div class=asbtn><button class=pri onclick="usPasteDo()">✅ 套用（${p.partial?'只更新出現的代號':'整個帳戶覆寫'}）</button></div><div class=h>套用前會存還原點；套用後美股那一格會有「↩ 復原這次貼上」。</div>`:''}`}
// 截圖現價只寫入沒有自動收盤價的代號，見 us-engine.js 的 usPastePx（2026-12-03）
const usAutoPx=n=>{const P=USDT.px&&USDT.px.px;return!!(P&&P[n]!=null)};
const usPasteRe=()=>{const b=$('asOvB'),h=b.scrollTop;b.innerHTML=usPasteHtml();b.scrollTop=h};
window.usPasteRun=()=>{const p=USP,r=aiExtract(p.txt);p.err='';p.pos=null;if(r.err){p.err=r.err;usPasteRe();return}
 const L=(Array.isArray(r.j&&r.j.positions)?r.j.positions:[]).filter(x=>x&&Array.isArray(x.items)&&(!x.market||String(x.market).toUpperCase()=='US'));
 if(!L.length){p.err='這段 JSON 裡沒有美股的 "positions"（要有 items）。請用「📋 複製給 AI 的說明」的格式。';usPasteRe();return}
 const A=(S.us&&S.us.accts)||[];p.map=L.map((po,i)=>{const hit=A.find(a=>(a.name||'')==String(po.account||'').trim());return{id:(p.map[i]&&p.map[i].id)||(hit?hit.id:L.length==1&&p.id?p.id:'new')}});p.pos=L;usPasteRe()};
window.usPasteDo=()=>{const p=USP;if(!p||!p.pos)return;const ids=p.map.map(m=>m.id).filter(x=>x!='new');if(new Set(ids).size!=ids.length){toast('兩筆部位對到同一個帳戶了，請分開',0);return}
 try{if(typeof rpSave=='function')rpSave('貼上美股部位前')}catch(x){}
 if(!S.us||!Array.isArray(S.us.accts))S.us=usDef();const us=S.us;us.on=true;us.px=us.px||{};us.pxd=us.pxd||{};us.pxa=us.pxa||{};
 const snap=JSON.stringify({accts:us.accts,px:us.px,pxd:us.pxd,pxa:us.pxa,log:us.log||[]}),names=[];let nd=0;
 p.pos.forEach((po,i)=>{let A=p.map[i].id=='new'?null:us.accts.find(a=>a.id==p.map[i].id);const r=usPasteApply(A,po,p.partial),isNew=!A;
  if(!A){let nm=String(po.account||'').trim()||'新帳戶';while(us.accts.some(a=>a.name==nm))nm+='（2）';A=usAcctDef(usNewId(us),nm);us.accts.push(A)}
  A.items=r.after.items;A.cash=r.after.cash;A.upd=TODAY;const d=aiDate(po.date)||TODAY,PX=usPastePx(r.px,USDT.px&&USDT.px.px,p.allPx);for(const n in PX){us.px[n]=PX[n];us.pxd[n]=d>TODAY?TODAY:d;us.pxa[n]='截圖'}
  const D=isNew?[`貼上新增帳戶，${A.items.length} 檔`]:r.diff.map(t=>'貼上：'+t);nd+=D.length;us.log=D.map(t=>({dt:TODAY,acct:A.id,t})).concat(us.log||[]).slice(0,100);names.push('「'+A.name+'」')});
 usHistSync();save();USUNDO={snap,names:names.join('、')};USP=null;AV='us';ls('lcav','us');asClose();toast(nd?`已套用：${nd} 項變動`:'沒有變動，更新日記為今天',0)};
window.usUndo=()=>{if(!USUNDO)return;try{const o=JSON.parse(USUNDO.snap);Object.assign(S.us,o);save();USUNDO=null;asCalc();toast('已復原這次貼上',0)}catch(e){toast('復原失敗，請用還原點',0)}};
// 「🤖 AI 討論 → 貼上回覆」貼到只有美股部位的 JSON 時，轉到這裡（ai-import.js 的 aiRun 開頭呼叫）
function usPasteHook(j,txt){if(!j||!Array.isArray(j.positions)||!j.positions.length)return false;const other=['trades','theses','thesisUpdates','events','outlook','themes','strategies','check','manual','review'].some(k=>Array.isArray(j[k])?j[k].length:j[k]);
 if(other){toast('這段回覆有美股部位（positions）：那一部分請到「美股 → 📥 貼上 AI 整理的截圖」另外貼',0);return false}
 if(typeof isS=='function'&&isS())return false;asClose();setTimeout(()=>usPaste('',txt),0);return true}

// ---------- 🤖 問 AI（美股）：App 整理部位與日曆，AI 上網查資料。只產生要貼給 AI 的文字，不匯回任何資料
function usAskText(){const q=USQ,us=S.us,au=usAu(),T=usCalc(us,au),fx=usFxNow(),W=usWatch(us,T,au,USDT.ev,USDT.mac,TODAY,usExpNow()),al=usAlloc(T),R0=T.rows.filter(r=>r.mvC>0).sort((a,b)=>b.mvC-a.mvC);
 const line=r=>`- ${r.n}${r.name?' '+r.name:''}${r.tag?'（'+r.tag+'）':''}：占美股持股 ${r.w.toFixed(0)}%${r.plp!=null?`，未實現 ${usPc(r.plp)}`:''}${r.free?'，公司給的股票（成本 0）':r.freeQ>0?`，其中 ${usQt(r.freeQ)} 股是公司給的`:''}${q.amt?`，${usQt(r.q)} 股、市值 ${usU(r.mvC)}${r.avg!=null?'、均價 '+r.avg.toFixed(2):''}`:''}`;
 let th='';try{const z=asSum(S),CS=asCash(),V=usAllView({p:z.p.mv,a:z.a.mv,cash:CS.v!=null?Math.max(0,CS.v*1e4):null},T,fx,null),L=usThemes(stExposure(S).grp||{},T,fx,V.tot).slice(0,5);
  if(L.length)th='\n【跨市場主題】（台股主動＋美股，占全資產）\n'+L.map(x=>`- ${x.g} ${x.p.toFixed(0)}%（台股 ${(x.tw/V.tot*100).toFixed(0)}%＋美股 ${(x.us/V.tot*100).toFixed(0)}%）`).join('\n')+(V.usd>0?`\n美元資產占全資產 ${V.ccy[1].p.toFixed(0)}%`:'')}catch(e){}
 const cal=W.filter(w=>w.k=='earn'||w.k=='earnDone'||w.k=='macro').map(w=>'- '+w.t).join('\n'),mv=W.filter(w=>w.k=='move').map(w=>'- '+w.t).join('\n');
 if(q.q=='eval'){const n=q.n;if(!n)return'先填美股代號。';const r=T.rows.find(x=>x.n==n),P=au&&(au.px[n]??au.px[n.replace(/-/g,'.')]),L=R0.filter(x=>x.n!=n);
  return`【任務】評估要不要買美股 ${n}${r&&r.name?' '+r.name:''}。今天 ${TODAY}。
請上網查證後回答，每一項附來源與日期；查不到就寫「查不到」，不要猜。
${typeof aaSrcRule=='function'?aaSrcRule(1):''}

【我的狀況】
${r?'已經持有：\n'+line(r):`還沒有 ${n}`}${P?`\n- ${n} 收盤價 ${P} 美元（美東 ${au.d}）`:''}
我是長期持有、很少交易的投資人。${L.length?`\n\n【我的其他美股持股】\n${L.map(line).join('\n')}`:''}${th}

【請回答】
1. 靠什麼賺錢：主要產品占營收多少，誰是大客戶。
2. 成長：近 4 季營收、EPS 年增率；公司給的下一季與全年財測；分析師 EPS 預估近 3 個月是上修還是下修（寫明機構與日期）。
3. 估值：預估本益比，和自己過去 5 年中位數比、和 3 家業務最像的同業比。說明用的是哪一年的 EPS。
4. 和我的持股重疊多少：同一個客戶、同一個題材、會一起跌的有哪幾檔。
5. 最可能錯在哪：最有力的 2 個反方理由。
6. 如果要買：把理由寫成 2～3 條之後可以檢查的事，每條寫「什麼數字代表我錯了」。
7. 接下來 3 個月的重要日期。

【回答格式】繁體中文、適合手機閱讀。第一行先寫「理由成立」「有疑慮」或「資料不足」。不要給目標價，也不要叫我買或賣。`}
 if(q.q=='earn'){const r=T.rows.find(x=>x.n==q.n)||R0[0];if(!r)return'還沒有美股持股。';const e=((USDT.ev&&USDT.ev.earn)||{})[r.n];
  return`【任務】${r.n}${r.name?' '+r.name:''} 財報後檢查${e?`（財報日 ${e.d}）`:'（請用最近一次財報）'}。今天 ${TODAY}。
請上網查這次財報與法說會，每一項附來源與日期；查不到就寫「查不到」，不要猜。
${typeof aaSrcRule=='function'?aaSrcRule(1):''}

【我的部位】
${line(r)}
我是長期持有、很少交易的投資人。${th}

【請回答】
1. 營收、EPS、毛利率：實際數字、市場預期、去年同期。
2. 下一季與全年財測：公司給的數字和市場預期比；是上修、持平還是下修。
3. 法說重點：需求、訂單能見度、資本支出、庫存，各一句。
4. 財報後分析師的 EPS 預估：上修或下修、大約幾 %（寫明機構與日期）。
5. 財報後股價反應與市場解讀的原因。
6. 長期持有的理由還成立嗎：成立／有疑慮／不成立，並寫出最有力的一個反方意見。
7. 什麼情況代表我錯了：列 2～3 個之後可以觀察的數字或事件。

【回答格式】繁體中文、適合手機閱讀。第一行先寫結論。不要給目標價，也不要叫我買或賣，只說理由有沒有變。`}
 return`【任務】每週美股與總經檢查。今天 ${TODAY}。
我是長期持有、很少交易的投資人，不需要每日操作建議。請上網查證後回答，每一項附來源與日期；查不到就寫「查不到」，不要猜。
${typeof aaSrcRule=='function'?aaSrcRule(1):''}

【我的美股持股】
${R0.map(line).join('\n')}${al.cashP>=1?`\n美元現金占美股帳戶 ${al.cashP.toFixed(0)}%`:''}${th}
${cal?`\n【接下來的事件】\n${cal}\n`:''}${mv?`\n【最近單日大漲跌】\n${mv}\n`:''}
【請回答】
1. 總經，各一兩句：聯準會與市場對利率的預期、最新 CPI 與就業、美國十年期公債殖利率、美元兌新台幣。和上週比有沒有改變。
2. 我的持股，逐檔一行：這週有沒有「會改變長期持有理由」的事（財報、財測、重大訂單、監管、管理層）。沒有就寫「沒有」，不要列一般新聞。
3. 共同風險：我的持股集中在哪些共同因素，這週有沒有相關的新資料（例如大型雲端業者的資本支出、供應鏈、出口管制）。
4. 需要我決定的事：通常是「沒有」。有的話寫哪一檔、為什麼、最晚什麼時候要決定。
5. 你最不確定的一點。

【回答格式】繁體中文、適合手機閱讀、600 字以內。第一行先寫結論：「本週沒有需要處理的事」或「有 N 件事要看」。`}
// 給「🤖 AI 討論」的月底復盤、自由提問附的一段美股摘要（ai-ask.js 呼叫；沒有美股資料回傳空字串）
function usAskBrief(amt){if(!avOn())return'';const au=usAu(),T=usCalc(S.us,au),fx=usFxNow(),R0=T.rows.filter(r=>r.mvC>0).sort((a,b)=>b.mvC-a.mvC);if(!R0.length)return'';let share='';
 try{const z=asSum(S),CS=asCash(),V=usAllView({p:z.p.mv,a:z.a.mv,cash:CS.v!=null?Math.max(0,CS.v*1e4):null},T,fx,null);if(V.usd>0)share=`美元資產占全資產 ${V.ccy[1].p.toFixed(0)}%。`}catch(e){}
 return`【美股部位】（不進信貸計算；現價 ${au?au.d+' 收盤':'手填'}）${share}\n`+R0.map(r=>`- ${r.n}${r.name?' '+r.name:''}：占美股持股 ${r.w.toFixed(0)}%${r.plp!=null?`，未實現 ${usPc(r.plp)}`:''}${r.free?'，公司給的股票（成本 0）':''}${amt?`，市值 ${usU(r.mvC)}`:''}`).join('\n')+(T.cashC>0&&T.valC>0?`\n- 美元現金占美股帳戶 ${(T.cashC/T.valC*100).toFixed(0)}%`:'')}
// 2026-12-24 起放在「🤖 AI 討論 → 📋 問 AI → 美股」（ai-import.js 的視窗、ai-ask.js 的 aaRender 會呼叫 usAskHtml）
window.usAsk=(q,n)=>{if(q)USQ.q=q;if(n)USQ.n=usCode(n);aiOpen({tab:'ask',mk:'us'})};
window.usAskSet=(k,v)=>{if(k=='n')v=usCode(v);USQ[k]=v;aaRender()};
const US_AQ={eval:'評估新股票',earn:'財報後檢查',week:'每週美股與總經'};
function usAskHtml(){const q=USQ,R0=usCalc(S.us,usAu()).rows;if(q.q=='earn'&&!R0.some(r=>r.n==q.n)&&R0[0])q.n=R0[0].n;const t=usAskText();
 return`<div class=sub>要問什麼</div><div class=aiseg>${Object.entries(US_AQ).map(([k,l])=>`<button class="${q.q==k?'on':''}" onclick="usAskSet('q','${k}')">${l}</button>`).join('')}</div>
 ${q.q=='eval'?`<label>美股代號<input value="${esc(q.n)}" autocapitalize=characters autocomplete=off placeholder="例如 AAPL" onchange="usAskSet('n',this.value)"></label><div class=h>App 沒有美股的策略規則，不會判斷可以買或不買；這裡把你的部位和要查的事整理成問題給 AI。</div>`:''}
 ${q.q=='earn'?`<label>哪一檔<select onchange="usAskSet('n',this.value)">${R0.map(r=>`<option value="${esc(r.n)}" ${r.n==q.n?'selected':''}>${esc(r.n)} ${esc(r.name||'')}</option>`).join('')}</select></label>`:''}
 <label class=ck><input type=checkbox ${q.amt?'checked':''} onchange="usAskSet('amt',this.checked?1:0)"> 附上股數、市值與均價（預設只附占比）</label>
 <div class=h>App 整理你的部位、日曆與集中度；請貼給<b>能上網搜尋</b>的 AI（Claude、Gemini、ChatGPT 的聊天版），它才查得到最新的財報和新聞。回覆只是給你看，不用貼回來。</div>
 <div class=asbtn><button class=pri onclick="usCopy(usAskText(),'已複製，貼到 AI 對話')">📋 複製</button>${navigator.share?'<button onclick="usAskShare()">📤 分享到 AI App</button>':''}</div>
 <details class=aapv><summary class=h>預覽（${t.length.toLocaleString()} 字）</summary><pre>${esc(t)}</pre></details>`}
window.usAskShare=async()=>{const t=usAskText();try{await navigator.share({text:t})}catch(e){if(e&&e.name!='AbortError')usCopy(t,'已複製，貼到 AI 對話')}};
avApply();
