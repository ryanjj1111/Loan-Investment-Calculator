// 💰 配息自動記帳（2026-12-29）：除息前有持股，就照公開資料自動記一筆現金股利，不用按「記一筆」
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/
// 依賴 engine.js（sharesAt、tradeAmt、newTid、cU、num）、strategy-engine.js（ADJ：除息日、每股股利；adjLoad 會順便載入發放日）
// 除息日、每股股利：data/ck/adj.json；發放日：data/mkt/pay.json（tools/fetch-pay.mjs）
//
// 規則
// - 股數不存（留空＝除息日前的持股），之後補記較早的買賣，金額會跟著變。
// - 發放日還沒查到：先估除息後 28 天（x.pe＝1，畫面標「待查」），查到再換成真的。估的日期過了就當成已經入帳，不會一直掛在應收。
// - 手動的優先：前後 5 天內有同一檔、同一帳戶的手動配息就不記；自動那筆改過任何一欄就變成手動，之後不再更新。
// - 刪掉自動記的，會記在 S.divNo，不再加回來；按「復原」就取消。
// - 配股、金額還沒公布的（權息都有）不自動記。
// - 只記撥款日（或開始記帳日）以後除息的。
// 存法：S.trades 裡多一筆 k:'div'，x.au＝App 寫下的內容（拿來比對有沒有被改過）；S.divAu＝App 記過、現在還在的「帳戶|代號|除息日」。
// 這兩個都推算得出來，所以不算「有修改」（sigCore）：不會跳備份提醒，也不會讓兩台裝置的雲端備份互相衝突。S.divNo 是使用者的決定，算修改。
let PAY=null;
const DIV_EST=28,DIV_NEAR=5;
const divDays=(a,b)=>Math.abs(Math.round((Date.parse(b)-Date.parse(a))/864e5)),divAdd=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
const divAc=x=>x.ac=='a'?'a':'p',divKey=x=>divAc(x)+'|'+cU(x.n)+'|'+x.dt;
// 自動那筆的內容：使用者改了任何一欄（除息日、帳戶、代號、每股、發放日、股數、金額、匯到範圍外、備註）就對不上
const divFp=x=>[x.k,x.dt,divAc(x),cU(x.n),x.dps,x.pdt,x.q,x.px,+x.out||0,x.note].map(v=>String(v??'')).join('|');
// 某檔某個除息日的發放日；沒查到回空字串
function payOf(c,ex){const L=PAY&&PAY[cU(c)];const e=L&&L.find(e=>e[0]==ex);return e?e[1]:''}
// 有沒有手動記的同一次配息（前後 5 天）
const divMan=(S,ac,c,d)=>(S.trades||[]).some(x=>!x.au&&x.k=='div'&&x.dt&&divAc(x)==ac&&cU(x.n)==c&&divDays(x.dt,d)<=DIV_NEAR);

// 存檔前對一次：自動那筆被改過 → 變手動；不見了 → 使用者刪的，記進 divNo；按「復原」回來了 → 從 divNo 拿掉
function divMark(S){if(!S||!(S.divAu||[]).length&&!(S.trades||[]).some(x=>x.au))return;const cur=new Set();
 for(const x of S.trades||[]){if(!x.au)continue;const k=divKey(x);if(x.au!==divFp(x)||cur.has(k)){delete x.au;delete x.pe}else cur.add(k)}
 const no=new Set(S.divNo||[]),keep=new Set(cur);for(const k of cur)no.delete(k);
 for(const k of S.divAu||[]){if(cur.has(k))continue;const[ac,c,d]=k.split('|');if(divMan(S,ac,c,d))keep.add(k);else no.add(k)}
 if(keep.size)S.divAu=[...keep];else delete S.divAu;
 if(no.size)S.divNo=[...no];else delete S.divNo}

// 照公開資料對一次。EV＝{代號:[[除息日, 價格係數, 股數倍數, 'x', 每股股利]]}。回傳 {add, upd, del}（各幾筆；add 是新增的紀錄）
function divSync(S,EV,today,from){const R={add:[],upd:0,del:0};if(!S||!EV)return R;divMark(S);S.trades=S.trades||[];
 from=S.dd&&(!from||S.dd>from)?S.dd:from||'';const drop=k=>{const L=(S.divAu||[]).filter(z=>z!=k);if(L.length)S.divAu=L;else delete S.divAu};
 const evs=c=>(EV[c]||[]).filter(e=>e[3]=='x'&&+e[4]>0&&e[0]<=today&&(!from||e[0]>from)),held=(ac,c,d)=>sharesAt(S,divAdd(d,-1))[ac+'|'+c]||0;
 // 已經有的：股數變 0、或使用者自己又記了一筆 → 拿掉；每股、發放日有更新 → 換掉
 S.trades=S.trades.filter(x=>{if(!x.au)return true;const ac=divAc(x),c=cU(x.n);if(held(ac,c,x.dt)>0&&!divMan(S,ac,c,x.dt))return true;drop(divKey(x));R.del++;return false});
 for(const x of S.trades){if(!x.au)continue;const c=cU(x.n),e=(EV[c]||[]).find(e=>e[3]=='x'&&e[0]==x.dt),p=payOf(c,x.dt);let ch=0;
  if(e&&+e[4]>0&&+x.dps!==+e[4]){x.dps=+e[4];ch=1}if(p&&(p!=x.pdt||x.pe)){x.pdt=p;delete x.pe;ch=1}if(ch){x.au=divFp(x);R.upd++}}
 // 還沒有的
 const no=new Set(S.divNo||[]),have=new Set(S.trades.filter(x=>x.au).map(divKey)),keys=new Set();
 if(hasInit(S))for(const r of S.init)if(cU(r.n))keys.add(divAc(r)+'|'+cU(r.n));for(const x of S.trades)if(x.dt&&cU(x.n))keys.add(divAc(x)+'|'+cU(x.n));
 for(const k of keys){const[ac,c]=k.split('|');for(const e of evs(c)){const d=e[0],id=k+'|'+d;if(have.has(id)||no.has(id)||!(held(ac,c,d)>0)||divMan(S,ac,c,d))continue;
  // 這個帳戶的配息都匯到別的地方（上一筆配息有勾「匯到追蹤範圍以外」）：照上一筆
  const last=S.trades.filter(x=>x.k=='div'&&x.dt&&x.dt<d&&divAc(x)==ac).sort((a,b)=>a.dt<b.dt?1:-1)[0],p=payOf(c,d);
  const x={id:newTid(),dt:d,ac,k:'div',n:c,q:'',px:'',fee:'',tax:'',out:last&&+last.out?1:0,note:'',thesisId:'',rs:'',dps:+e[4],pdt:p||divAdd(d,DIV_EST)};if(!p)x.pe=1;
  x.au=divFp(x);S.trades.push(x);have.add(id);S.divAu=(S.divAu||[]).concat(id);R.add.push(x)}}
 return R}

// 內容指紋用的那份：拿掉自動記的配息（ui.js 的 sig、sigE）。沒有自動記的時候和原本完全相同
function sigCore(o){if(o.divAu)delete o.divAu;if((o.trades||[]).some(x=>x.au))o.trades=o.trades.filter(x=>!x.au);return o}

// ---------- 畫面
// 這個除息事件的配息記了沒（自動或手動，前後 5 天）
function divGot(id){const e=(S.events||[]).find(x=>x.id==id);return!!e&&!!e.date&&(S.trades||[]).some(x=>x.k=='div'&&x.dt&&cU(x.n)==cU(e.code)&&divDays(x.dt,e.date)<=DIV_NEAR)}
// 發放日的說明：查到的、估的
const divPdT=x=>x.k!='div'||!x.pdt?'':x.pe?`發放日待查（先用約 ${asD(x.pdt)}）`:`${x.pdt>TODAY?'預計 ':''}${asD(x.pdt)} 發放`;
const divTag=x=>x.au?'<span class=rsc title="App 照公開資料自動記的；改了任何一欄就變成手動">自動</span>':'';
// 正在填東西時先不動（自動記可能要拿掉一筆，後面每一筆的位置會往前移）
const divBusy=()=>(typeof AT!='undefined'&&!!AT)||/^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement||{}).tagName||'');
let divTm=null;
function divQueue(ms){if(typeof ADJ=='undefined'||!ADJ)return;clearTimeout(divTm);divTm=setTimeout(divRun,ms||600)}
function divRun(){if(typeof ADJ=='undefined'||!ADJ||!S)return;if(divBusy()){divQueue(1500);return}
 const R=divSync(S,ADJ,TODAY,typeof ADJC!='undefined'?ADJC:'');if(!R.add.length&&!R.upd&&!R.del)return;
 if(R.del)trEd.clear();if(typeof stBuild=='function')stBuild();renderTrades();upd();if($('msBody'))msRender();
 if(R.add.length)toast(`💰 自動記了 ${R.add.length} 筆配息：${[...new Set(R.add.map(x=>cU(x.n)))].slice(0,4).join('、')}${R.add.length>4?'…':''}`,0)}
// 月結「配息」那一步：最近 100 天自動記的，讓使用者和券商的入帳通知對一下
function divRecent(S,today){const from=divAdd(today,-100);return(S.trades||[]).map((x,i)=>({x,i})).filter(o=>o.x.au&&o.x.dt>=from).sort((a,b)=>a.x.dt<b.x.dt?1:-1)}
function divRecentHtml(){const L=divRecent(S,TODAY);if(!L.length)return'';
 return`<div class=h>App 自動記的（和券商入帳通知對一下，不一樣就改）：</div>${L.map(({x,i})=>{const m=tradeAmt(S,x);return`<div class=msr><span><b>${esc(cU(x.n))}</b> ${esc(nameOf(x.n))} <small class=h style="white-space:nowrap">${asAcL(divAc(x))}</small></span><span>${esc(x.dt.slice(5))} 除息・${R0(m.cash)} 元<br><small class="${x.pe?'wn':'h'}">${divPdT(x)}</small></span><button onclick="msGo(()=>asTradeOpen({i:${i}}))">改</button></div>`}).join('')}`}
const R0=v=>Math.round(v||0).toLocaleString();
