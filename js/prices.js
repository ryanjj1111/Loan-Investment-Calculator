// 自動現價：每個交易日收盤後，GitHub Actions 抓證交所、櫃買中心的全市場收盤價存到 data/
// 網頁打開時讀取並帶入持股的現價；證交所收盤價也可以直接從瀏覽器抓（盤中價格的來源不允許網頁直接讀取，所以不提供）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

const PX_BASE=['https://raw.githubusercontent.com/ryanjj1111/Loan-Investment-Calculator/main/data/','data/'];
const PX_TWSE='https://www.twse.com.tw/rwd/zh/afterTrading/STOCK_DAY_ALL?response=json';
let PXL={},PXU='',pxBusy=0,pxErr='',IND={},HOL=null,HOLF=0,GRPP=null;
// 休市日曆存在這台裝置：交割日（T+2）一打開就算得對，離線也一樣；網站上的比較新就換掉
try{const h=JSON.parse(ls('lchol')||'null');if(h&&Array.isArray(h.tw))HOL=h}catch(e){}
// 產業別（證交所、櫃買中心月營收公開資料裡的「產業別」），新論點沒有族群標籤時自動帶入
const indOf=c=>IND[cU(c)]||'';
// 族群分類的主要主題（data/groups.json，週報同一套，2026-11-30）：沒填所屬主題的持股用它，不再直接退回產業別
const grpPrimOf=c=>{if(!GRPP)return'';const t=GRPP.prim[cU(c)];return t&&GRPP.th[t]?GRPP.th[t]:''};
// 台股持股裡有「沒有族群標籤、也沒填所屬主題」的，或有持有中的論點（客觀檢查 ② 要比同族群）才下載（檔案約 170 KB）
const grpNeed=()=>{try{const A=S.attr||{},G=S.tags||{};return(S.theses||[]).some(T=>T.status=='hold')||holdings(S).some(h=>h.q>0&&h.ac=='a'&&!(G[cU(h.n)]||[]).filter(Boolean).length&&!(A[cU(h.n)]||{}).theme)}catch(e){return false}};
// 同族群的其他股票（客觀檢查 ② 的基準，2026-12-07）：族群分類的主要主題；沒有就用產業別；不含自己
const GRP_BY={};
function grpPeers(c){c=cU(c);let k='',n='',src=null;if(GRPP&&GRPP.prim[c]){k='g|'+GRPP.prim[c];n=GRPP.th[GRPP.prim[c]]||GRPP.prim[c];src=GRPP.prim}else if(IND[c]){k='i|'+IND[c];n=IND[c];src=IND}if(!k)return null;
 if(!GRP_BY[k]){const v=k.slice(2),L=[];for(const x in src)if(src[x]==v)L.push(x);GRP_BY[k]=L}return{n,L:GRP_BY[k].filter(x=>x!=c)}}
// 族群標籤空白時，族群自動用所屬主題、再來是產業別（stGrpOf），所以新論點不再自動寫入標籤
function asTagDef(c){}const PXH={},pxMon=new Set();
const pxTw=()=>new Date(Date.now()+8*36e5);
const pxRoc=s=>{s=String(s).replace(/\D/g,'');if(s.length<7)return'';return(+s.slice(0,s.length-4)+1911)+'-'+s.slice(-4,-2)+'-'+s.slice(-2)};
async function pxGet(path){for(const b of PX_BASE){if(!b.startsWith('http')&&location.protocol=='file:')continue;try{const r=await fetch(b+path+(b.startsWith('http')?'?t='+Math.floor(Date.now()/3e5):''),{cache:'no-cache'});if(r.ok)return await r.json()}catch(e){}}return null}
function pxPut(px,d,src){let n=0;for(const c in px){const v=num(px[c]);if(v==null||v<=0)continue;const o=PXL[c];if(!o||d>=o.d){PXL[c]={v,d,src};n++}}return n}
// 需要價格的代號：持股、論點、基準 ETF
function pxCodes(){const s=new Set([bmC(S)]);for(const o of holdings(S))if(o.q>0)s.add(cU(o.n));for(const T of S.theses||[])if(cU(T.code))s.add(cU(T.code));return s}
// 自動價格的日期不比手填的舊，就帶入（手填的會被當天或更新的收盤價取代）
function pxApply(){let ch=0;S.px=S.px||{};S.pxd=S.pxd||{};S.pxa=S.pxa||{};
 // 已經存過價格的股票也一起更新（以前持有、評估過的），不然會一直留著舊價格
 const cs=pxCodes();for(const c in S.px)if(cU(c))cs.add(cU(c));
 for(const c of cs){const o=PXL[c];if(!o)continue;const d0=S.pxd[c]||'';if(d0&&o.d<d0)continue;if(num(S.px[c])===o.v&&d0==o.d&&S.pxa[c])continue;S.px[c]=o.v;S.pxd[c]=o.d;S.pxa[c]=o.src||1;ch++}
 if(ch){save();calc();
  // 個股頁開著（不是在記交易）時，用新價格重畫
  if(typeof asCur!='undefined'&&asCur&&typeof AT!='undefined'&&!AT&&typeof asStock=='function'&&$('asOvB')){const b=$('asOvB'),h=b.scrollTop;asStock(asCur.c,asCur.ac);const b2=$('asOvB');if(b2)b2.scrollTop=h}}return ch}
// 舊月份收盤價存在這台裝置（IndexedDB）：月底過 7 天以上的月份不會再變，存過就不用每次打開都重新下載。
// 換手機或清掉瀏覽器資料只是重新下載一次；資料來源還是網站上的 data/px/。PXC_V 改數字＝全部重新下載。
const PXC_V=1;
function pxOldM(){return new Date(Date.parse(TODAY)-7*864e5).toISOString().slice(0,7)}   // 比這個月份早的才存
function pxcDB(){return new Promise((ok,no)=>{try{const r=indexedDB.open('lc-px',1);r.onupgradeneeded=()=>r.result.createObjectStore('m');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}catch(e){no(e)}})}
async function pxcGet(m){try{const db=await pxcDB();return await new Promise(ok=>{const q=db.transaction('m').objectStore('m').get(m);q.onsuccess=()=>{const o=q.result;ok(o&&o.v==PXC_V&&o.j&&o.j.codes?o.j:null)};q.onerror=()=>ok(null)})}catch(e){return null}}
async function pxcPut(m,j){try{const db=await pxcDB();db.transaction('m','readwrite').objectStore('m').put({v:PXC_V,at:new Date().toISOString(),j},m)}catch(e){}}
async function pxcN(){try{const db=await pxcDB();return await new Promise(ok=>{const q=db.transaction('m').objectStore('m').getAllKeys();q.onsuccess=()=>ok((q.result||[]).filter(k=>!String(k).startsWith('us')).length);   // us 開頭的是美股
  q.onerror=()=>ok(0)})}catch(e){return 0}}
// 手動重新下載：清掉這台存的舊月份，馬上重抓（資料來源修正過舊資料時用）
async function pxcClear(){try{const db=await pxcDB();await new Promise(ok=>{const tx=db.transaction('m','readwrite');tx.objectStore('m').clear();tx.oncomplete=tx.onerror=tx.onabort=()=>ok()})}catch(e){}
 pxMon.clear();for(const d in PXH)delete PXH[d];if(typeof usPxReset=='function')usPxReset();await pxHist();return pxcN()}
// 歷史收盤價（每月一個檔案），用來自動帶入每筆交易當天的基準 ETF 價格
// 一次只跑一個；多了沒讀過的代號（匯入設定檔、第一次設定、補記新股票）就把各月份重讀一次，不用重新整理網頁
let pxHQ=Promise.resolve(),pxKeep=null;
function pxHist(){return pxHQ=pxHQ.then(pxHistRun,pxHistRun)}
function pxHistCodes(){const keep=pxCodes();for(const x of S.trades||[])if(cU(x.n))keep.add(cU(x.n));for(const T of S.theses||[])if(T.status=='hold'){const P=grpPeers(T.code);if(P)for(const x of P.L)keep.add(x)}if(hasInit(S))for(const r of S.init)if(cU(r.n))keep.add(cU(r.n));return keep}
const pxHistNew=K=>!!pxKeep&&[...(K||pxHistCodes())].some(c=>!pxKeep.has(c));
// 讀一個月的收盤價：舊月份先看這台裝置有沒有存
async function pxMonth(m){const old=pxOldM(),c=m<old?await pxcGet(m):null,j=c||await pxGet('px/'+m+'.json');if(!j||!j.codes||!j.d)return null;if(!c&&m<old)pxcPut(m,j);return j}
async function pxHistRun(){const need=new Set();const add=d=>{if(d&&/^\d{4}-\d{2}/.test(d))need.add(d.slice(0,7))};add(S.dd);for(const x of S.trades||[])if(x.k=='buy'||x.k=='sell')add(x.dt);for(const T of S.theses||[])if(+T.useInit&&num(T.basePx)==null)add(T.baseD||T.created);
 // 資產趨勢、出場條件（持有期間最高收盤）：撥款日到這個月的每個月都讀，包含曾經持有、已出清的股票
 if(S.dd&&/^\d{4}-\d{2}/.test(S.dd)){let m=S.dd.slice(0,7);const e=TODAY.slice(0,7);for(let k=0;k<36&&m<=e;k++){need.add(m);const[y,mo]=m.split('-').map(Number);m=mo==12?(y+1)+'-01':y+'-'+String(mo+1).padStart(2,'0')}}
 const keep=pxHistCodes();if(pxHistNew(keep))pxMon.clear();pxKeep=new Set([...(pxKeep||[]),...keep]);let got=0;for(const m of need){if(pxMon.has(m))continue;pxMon.add(m);const j=await pxMonth(m);if(!j)continue;
  const ix=[];j.codes.forEach((c,i)=>{if(keep.has(c))ix.push([c,i])});for(const d in j.d){const a=j.d[d],o=PXH[d]||(PXH[d]={});for(const[c,i]of ix)if(a[i]!=null)o[c]=a[i]}got++}
 if(got)calc()}
// 直接從證交所網站抓上市收盤價（網站允許網頁直接讀取）
async function pxTwse(){try{const r=await fetch(PX_TWSE,{cache:'no-cache'});if(!r.ok)return 0;const t=await r.text();const px={};let d='';
  if(t.trim().startsWith('{')){const j=JSON.parse(t),F=j.fields||[],ic=F.indexOf('證券代號'),ip=F.indexOf('收盤價');d=pxRoc(j.date||'');for(const a of j.data||[]){if(ic<0||ip<0)break;px[String(a[ic]).trim()]=String(a[ip]).replace(/,/g,'')}}
  else for(const ln of t.split(/\r?\n/).slice(1)){const a=ln.split('","').map(s=>s.replace(/^"|"$/g,''));if(a.length<9)continue;if(!d)d=pxRoc(a[0]);px[a[1].trim()]=a[8].replace(/,/g,'')}
  return d?pxPut(px,d,'證交所'):0}catch(e){return 0}}
// 族群分類（data/groups.json 的主要主題）：持股沒填主題、問 AI 帶劇本、「先看公司」和同族群比時才載入
async function grpLoad(){if(GRPP)return;const g=await pxGet('groups.json');if(g&&g.prim&&g.themes){const th={};for(const k in g.themes)th[k]=g.themes[k].n;GRPP={prim:g.prim,th}}}
async function pxLoad(force){if(pxBusy)return;pxBusy=1;pxErr='';try{
 if(!Object.keys(IND).length){const ind=await pxGet('industry.json');if(ind)IND=ind.ind||{}}
 if(!GRPP&&grpNeed())await grpLoad();
 if(!HOLF){const h=await pxGet('mkt/holidays.json');if(h&&Array.isArray(h.tw)){HOLF=1;const t=JSON.stringify(h);if(t!=JSON.stringify(HOL)){HOL=h;ls('lchol',t);calc()}}else if(!HOL)HOL={}}
 const j=await pxGet('prices.json');if(j){PXU=j.upd||'';for(const k of['tse','otc'])if(j[k]&&j[k].date)pxPut(j[k].px||{},j[k].date,k=='tse'?'證交所':'櫃買中心')}else pxErr='讀不到自動價格（離線，或網站還沒有價格資料）';
 // 收盤後（台灣時間 14:00 起的平日）如果還沒有今天的上市收盤價，直接向證交所抓一次（30 分鐘內不重複）
 const tw=pxTw(),today=tw.toISOString().slice(0,10),wd=tw.getUTCDay(),late=tw.getUTCHours()>=14,o=PXL[bmC(S)];
 if(force||(wd>0&&wd<6&&late&&(!o||o.d<today)&&Date.now()-(+ls('lcpx')||0)>18e5)){ls('lcpx',String(Date.now()));await pxTwse()}
 const n=pxApply();await pxHist();if(typeof ckLoad=='function'){if(force&&CK)CK._t=0;ckLoad()}if(typeof adjLoad=='function'&&(force||!ADJ))adjLoad();else if(typeof divQueue=='function')divQueue();if(force)toast(n?`已更新 ${n} 檔現價`:(Object.keys(PXL).length?'現價已是最新':'讀不到自動價格，請手動填寫'),0);
 if(typeof asCalc=='function')asCalc()}finally{pxBusy=0}}
window.pxRefresh=()=>pxLoad(1);
// 整份資料換掉之後（匯入設定檔、雲端還原）：重讀現價、族群、歷史收盤；正在讀就等它讀完
function pxReload(){if(pxBusy){setTimeout(pxReload,500);return}pxLoad(0)}
// 手動改了現價，就不再標示「自動」
document.addEventListener('input',e=>{const c=e.target.dataset&&e.target.dataset.px;if(c&&S.pxa)delete S.pxa[c]});
// 現價狀態一句話（資產頁、結算頁共用）
function pxStatus(){const L=[...pxCodes()].filter(c=>holdings(S).some(o=>o.q>0&&cU(o.n)==c));let a=0,m=0,x=0;const ds={};
 for(const c of L){const v=num((S.px||{})[c]);if(v==null){x++;continue}if((S.pxa||{})[c]){a++;const d=(S.pxd||{})[c]||'';ds[d]=(ds[d]||0)+1}else m++}
 // 收盤價日期不一樣時分開寫（上櫃通常比上市晚更新）
 return(a?'自動 '+Object.keys(ds).sort().reverse().map(d=>`${d.slice(5).replace('-','/')} 收盤 ${ds[d]} 檔`).join('、'):'')+(m?`${a?'｜':''}手填 ${m} 檔`:'')+(x?`${a||m?'｜':''}<span class=wn>沒有現價 ${x} 檔</span>`:'')+(pxErr&&!a?`<span class=h>（${pxErr}）</span>`:'')}
