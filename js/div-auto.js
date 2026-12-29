// 💰 配息自動記帳（2026-12-29）：除息前有持股，就照公開資料自動記一筆現金股利，不用按「記一筆」
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/
// 依賴 engine.js（sharesAt、tradeAmt、newTid、cU、num）、strategy-engine.js（ADJ：除息日、每股股利；adjLoad 會順便載入發放日）
// 除息日、每股股利：data/ck/adj.json；發放日：data/mkt/pay.json（tools/fetch-pay.mjs）
//
// 規則
// - 股數不存（留空＝除息日前的持股），之後補記較早的買賣，金額會跟著變。
// - 發放日還沒查到：先估除息後 28 天（x.pe＝1，畫面標「待查」），查到再換成真的。x.pf＝App 填的發放日，和 x.pdt 不同＝使用者改過，之後不再動。估的日期過了就當成已經入帳，不會一直掛在應收。
// - 手動的優先：已經有手動記的同一次配息就不記（divMan：除息日差幾天、或記成入帳日都算）；自動那筆改過日期、每股、股數、金額、帳戶、代號就變成手動，之後不再更新。
//   只寫備註、只勾「匯到追蹤範圍以外」的還是自動。變成手動後，發放日那一欄沒動過的話，查到時仍會更新。
// - 刪掉自動記的，會記在 S.divNo，不再加回來；按「復原」就取消。
// - 配股、金額還沒公布的（權息都有）不自動記。
// - 只記撥款日（或開始記帳日）以後、最近一次結算以後除息的：補記更早的會改到存過的結算數字，留在月結給使用者自己決定。
//   App 自己記過、後來因為持股不見而拿掉的（S.divRm）例外：持股回來就補回去，不然誤刪買進再復原，配息會少一筆。
// 存法：S.trades 裡多一筆 k:'div'，x.au＝App 寫下的內容（拿來比對有沒有被改過）；S.divAu＝App 記過、現在還在的「帳戶|代號|除息日」；S.divRm＝App 拿掉的。
// 這些都推算得出來，所以不算「有修改」（sigCore；加過備註、勾過匯出的只算那兩欄）：不會跳備份提醒，也不會讓兩台裝置的雲端備份互相衝突。S.divNo 是使用者的決定，算修改。
let PAY=null;
const DIV_EST=28,DIV_NEAR=5;
const divDays=(a,b)=>Math.abs(Math.round((Date.parse(b)-Date.parse(a))/864e5)),divAdd=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
const divAc=x=>x.ac=='a'?'a':'p',divKey=x=>divAc(x)+'|'+cU(x.n)+'|'+x.dt;
// 自動那筆的內容：使用者改了任何一欄（除息日、帳戶、代號、每股、發放日、股數、金額）就對不上
const divFp=x=>[x.k,x.dt,divAc(x),cU(x.n),x.dps,x.q,x.px,x.pdt].map(v=>String(v??'')).join('|');
// 某檔某個除息日的發放日；沒查到回空字串
function payOf(c,ex){const L=PAY&&PAY[cU(c)];const e=L&&L.find(e=>e[0]==ex);return e?e[1]:''}
// 手動那筆記的是哪一次：除息日一樣 → 發放日一樣（記成入帳日）→ 前後 5 天 → 之前 60 天內最近的一次除息（記成入帳日、發放日沒查到）
// 比公開資料還新的日期不往前猜：多半是今天剛除息、資料還沒更新，猜了會把上一次的拿掉
let divMx=[null,''];const divLast=EV=>{if(divMx[0]!==EV){let m='';for(const c in EV)for(const e of EV[c])if(e[0]>m)m=e[0];divMx=[EV,m]}return divMx[1]};
function divWhich(EV,c,dt){const L=EV[c];const X=(L||[]).filter(e=>e[3]=='x'&&(+e[4]>0||e[4]=='?')).map(e=>e[0]);if(X.includes(dt))return dt;const p=X.find(d=>payOf(c,d)==dt);if(p)return p;
 const n=X.filter(d=>divDays(d,dt)<=DIV_NEAR).sort((a,b)=>divDays(a,dt)-divDays(b,dt))[0];if(n)return n;return dt>divLast(EV)?dt:X.filter(d=>d<dt&&divDays(d,dt)<=60).sort().pop()||dt}
// 有沒有手動記的同一次配息。EV＝除權息事件表（沒給就只看前後 5 天）
const divMan=(S,ac,c,d,EV)=>(S.trades||[]).some(x=>!x.au&&x.k=='div'&&x.dt&&divAc(x)==ac&&cU(x.n)==c&&(EV?divWhich(EV,c,x.dt)==d:divDays(x.dt,d)<=DIV_NEAR));
// 期初持股（撥款日的庫存）的股數；撥款日以前除息的不能算它，那時候有沒有這些股數不知道
const divInit=(S,ac,c)=>hasInit(S)?(S.init||[]).reduce((t,r)=>t+(divAc(r)==ac&&cU(r.n)==c?+r.q||0:0),0):0;

// 存檔前對一次：自動那筆被改過 → 變手動；不見了 → 使用者刪的，記進 divNo；按「復原」回來了 → 從 divNo 拿掉
function divMark(S){if(!S||!(S.divAu||[]).length&&!(S.trades||[]).some(x=>x.au||x.pf))return;const cur=new Set();
 for(const x of S.trades||[]){if(x.pf&&x.pf!==String(x.pdt??'')){delete x.pf;delete x.pe}if(!x.au)continue;const k=divKey(x);if(x.au!==divFp(x)||cur.has(k))delete x.au;else cur.add(k)}
 const no=new Set(S.divNo||[]),keep=new Set(cur);for(const k of cur)no.delete(k);
 for(const k of S.divAu||[]){if(cur.has(k))continue;const[ac,c,d]=k.split('|');if(divMan(S,ac,c,d))keep.add(k);else no.add(k)}
 if(keep.size)S.divAu=[...keep];else delete S.divAu;
 if(no.size)S.divNo=[...no];else delete S.divNo}

// 照公開資料對一次。EV＝{代號:[[除息日, 價格係數, 股數倍數, 'x', 每股股利]]}。回傳 {add, upd, del}（各幾筆；add 是新增的紀錄）
function divSync(S,EV,today,from){const R={add:[],upd:0,del:0};if(!S||!EV)return R;divMark(S);S.trades=S.trades||[];
 // 從哪天以後：公開資料開始的日子、撥款日（還沒到的不看），取晚的；最近一次結算以前的只補回 App 自己拿掉的
 from=[from,S.dd&&S.dd<=today?S.dd:''].filter(Boolean).sort().pop()||'';const sn=(S.snaps||[]).map(sDate).filter(Boolean).sort().pop()||'',rm=new Set(S.divRm||[]);
 const drop=k=>{const L=(S.divAu||[]).filter(z=>z!=k);if(L.length)S.divAu=L;else delete S.divAu;rm.add(k)};
 const evs=c=>(EV[c]||[]).filter(e=>e[3]=='x'&&+e[4]>0&&e[0]<=today&&(!from||e[0]>from)),held=(ac,c,d)=>(sharesAt(S,divAdd(d,-1))[ac+'|'+c]||0)-(S.dd&&d<=S.dd?divInit(S,ac,c):0);
 // 已經有的：股數變 0、或使用者自己又記了一筆 → 拿掉；每股、發放日有更新 → 換掉
 S.trades=S.trades.filter(x=>{if(!x.au)return true;const ac=divAc(x),c=cU(x.n);if(held(ac,c,x.dt)>0&&!divMan(S,ac,c,x.dt,EV))return true;drop(divKey(x));R.del++;return false});
 for(const x of S.trades){if(!x.au)continue;const c=cU(x.n),e=(EV[c]||[]).find(e=>e[3]=='x'&&e[0]==x.dt),p=payOf(c,x.dt);let ch=0;
  if(e&&+e[4]>0&&+x.dps!==+e[4]){x.dps=+e[4];ch=1}if(p&&(p!=x.pdt||x.pe)){x.pdt=x.pf=p;delete x.pe;ch=1}if(ch){x.au=divFp(x);R.upd++}}
 for(const x of S.trades)if(!x.au&&x.pf&&x.k=='div'){const p=payOf(x.n,x.dt);if(p&&(p!=x.pdt||x.pe)){x.pdt=x.pf=p;delete x.pe;R.upd++}}   // 變成手動、但發放日那一欄還是 App 填的
 // 還沒有的
 const no=new Set(S.divNo||[]),have=new Set(S.trades.filter(x=>x.au).map(divKey)),keys=new Set();
 if(hasInit(S))for(const r of S.init)if(cU(r.n))keys.add(divAc(r)+'|'+cU(r.n));for(const x of S.trades)if(x.dt&&cU(x.n))keys.add(divAc(x)+'|'+cU(x.n));
 for(const k of keys){const[ac,c]=k.split('|');for(const e of evs(c)){const d=e[0],id=k+'|'+d;if(have.has(id)||no.has(id)||(sn&&d<=sn&&!rm.has(id))||!(held(ac,c,d)>0)||divMan(S,ac,c,d,EV))continue;
  const p=payOf(c,d);
  const x={id:newTid(),dt:d,ac,k:'div',n:c,q:'',px:'',fee:'',tax:'',out:0,note:'',thesisId:'',rs:'',dps:+e[4],pdt:p||divAdd(d,DIV_EST)};x.pf=x.pdt;if(!p)x.pe=1;
  x.au=divFp(x);S.trades.push(x);have.add(id);S.divAu=(S.divAu||[]).concat(id);rm.delete(id);R.add.push(x)}}
 if(rm.size)S.divRm=[...rm];else delete S.divRm;return R}

// 內容指紋用的那份：拿掉自動記、使用者沒動過的配息（ui.js 的 sig、sigE）。沒有自動記的時候和原本完全相同
// 使用者動過一部分的（備註、匯出、每股…）留著，但 App 填的欄位不算，不然之後查到發放日會被當成使用者又改了
function sigCore(o){if(o.divAu)delete o.divAu;if(o.divRm)delete o.divRm;if(!(o.trades||[]).some(x=>x.au||x.pf))return o;
 o.trades=o.trades.filter(x=>!(x.au&&!x.note&&!+x.out)).map(x=>{if(!x.au&&!x.pf)return x;const y=Object.assign({},x);if(y.au)delete y.dps;for(const k of['au','pe','pf','pdt'])delete y[k];return y});return o}

// ---------- 畫面
// 這個除息事件的配息記了沒（自動或手動，前後 5 天）
function divGot(id){const e=(S.events||[]).find(x=>x.id==id);return!!e&&!!e.date&&(S.trades||[]).some(x=>x.k=='div'&&x.dt&&cU(x.n)==cU(e.code)&&divDays(x.dt,e.date)<=DIV_NEAR)}
// 發放日的說明：查到的、估的
const divPdT=x=>x.k!='div'||!x.pdt?'':x.pe?x.pdt>TODAY?`發放日待查（先用約 ${asD(x.pdt)}）`:`發放日沒查到（用約 ${asD(x.pdt)}）`:`${x.pdt>TODAY?'預計 ':''}${asD(x.pdt)} 發放`;
const divTag=x=>x.au?'<span class=rsc title="App 照公開資料自動記的；改了任何一欄就變成手動">自動</span>':'';
// 正在填東西時先不動（自動記可能要拿掉一筆，後面每一筆的位置會往前移）
const divBusy=()=>(typeof AT!='undefined'&&!!AT)||/^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement||{}).tagName||'');
let divTm=null;
function divQueue(ms){if(typeof ADJ=='undefined'||!ADJ)return;clearTimeout(divTm);divTm=setTimeout(divRun,ms||600)}
function divRun(){if(typeof ADJ=='undefined'||!ADJ||!S)return;if(divBusy()){divQueue(1500);return}divDo()}
// 按「儲存結算」時先對一次，這次結算才不會漏掉剛除息的；資料還沒讀到就先問（回傳 false＝先不結算）
function divSnap(){if(typeof ADJ!='undefined'&&ADJ){divDo();return true}
 const Q=sharesAt(S,TODAY);if(!Object.keys(Q).some(k=>Q[k]>0))return true;
 return confirm('還沒讀到除權息資料（可能剛打開，或現在離線），剛除息的配息可能還沒記。\n現在結算的話，這次以前除息的之後不會自動補記，要到月結自己記。\n\n還是要現在結算嗎？（按「取消」，等幾秒再試）')}
function divDo(){
 const R=divSync(S,ADJ,TODAY,typeof ADJC!='undefined'?ADJC:'');if(!R.add.length&&!R.upd&&!R.del)return;
 if(R.del)trEd.clear();if(typeof stBuild=='function')stBuild();renderTrades();upd();if($('msBody'))msRender();
 // 個股頁開著：重畫，不然還列著已經拿掉的那筆
 {const b=$('asOvB'),ov=$('asOv');if(b&&ov&&asCur&&ov.style.display=='flex'&&b.dataset.v=='stk'){const y=b.scrollTop;b.innerHTML=asStockHtml(asCur.c,asCur.ac);b.scrollTop=y}}
 // 剛刪掉東西、還能按「復原」時不蓋掉那個提示
 if(R.add.length&&!trash)toast(`💰 自動記了 ${R.add.length} 筆配息：${[...new Set(R.add.map(x=>cU(x.n)))].slice(0,4).join('、')}${R.add.length>4?'…':''}`,0)}
// 月結「配息」那一步：最近 100 天自動記的，讓使用者和券商的入帳通知對一下
function divRecent(S,today){const from=divAdd(today,-100);return(S.trades||[]).map((x,i)=>({x,i})).filter(o=>o.x.au&&o.x.dt>=from).sort((a,b)=>a.x.dt<b.x.dt?1:-1)}
function divRecentHtml(){const L=divRecent(S,TODAY);if(!L.length)return'';
 return`<div class=h>App 自動記的（和券商入帳通知對一下，不一樣就改）：</div>${L.map(({x})=>{const m=tradeAmt(S,x);return`<div class=msr><span><b>${esc(cU(x.n))}</b> ${esc(nameOf(x.n))} <small class=h style="white-space:nowrap">${asAcL(divAc(x))}</small></span><span>${esc(x.dt.slice(5))} 除息・${R0(m.cash)} 元<br><small class="${x.pe&&x.pdt>TODAY?'wn':'h'}">${divPdT(x)}</small></span><button onclick="msGo(()=>asTradeOpen({id:'${esc(x.id)}'}))">改</button></div>`}).join('')}`}
const R0=v=>Math.round(v||0).toLocaleString();
