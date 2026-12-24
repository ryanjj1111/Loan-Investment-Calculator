// 資產趨勢「同金流 0050」測試（代號與數字都是虛構的）：node tools/test/trend-test.mjs
// 1) 買的股票和 0050 每天漲跌完全相同時，同金流 0050 線要和持股市值每天一樣（買進、賣出、配息都不能讓兩條線分開）
// 2) 最後一天的同金流 0050 要等於總覽「改買 0050 會是 Y 萬」（asVsBm）減掉自己領到的配息（趨勢線的持股市值不含配息）
// 3) 配息用公開除權息資料（2026-12-11）：除息日入帳、不看配息紀錄、除息日當天買的不領、公開資料涵蓋以前用紀錄、主動／全部分開
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),TODAY='2026-11-09';
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const src=['js/engine.js','js/strategy-engine.js','js/asset-engine.js'].map(rd).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
const noop=()=>null,el={style:{},classList:{add(){},remove(){},toggle(){}},appendChild(){},setAttribute(){}};
const ctx=vm.createContext({console,document:{getElementById:noop,querySelector:noop,querySelectorAll:()=>[],addEventListener(){},createElement:()=>el,body:el},localStorage:{getItem:noop,setItem(){}},navigator:{},location:{href:''},setTimeout,fetch:async()=>({ok:false})});ctx.window=ctx;
vm.runInContext(src+'\n;globalThis.__E={migrate,asDayChg,asTrend,asVsBm,asDivPub,asPostSplit2,stRun,setAdj:(a,c)=>{ADJ=a;ADJC=c}};',ctx);const E=ctx.__E;
let bad=0,n=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('✗ '+m)}else console.log('✓ '+m)};
const near=(a,b,m,t=0.5)=>ok(a!=null&&b!=null&&Math.abs(a-b)<=t,m+(a!=null&&b!=null&&Math.abs(a-b)<=t?'':`：得到 ${a}，預期 ${b}`));

// 9999 和 0050 每天的收盤完全相同
const days=['2026-11-02','2026-11-03','2026-11-04','2026-11-05','2026-11-06','2026-11-09'],px=[100,104,110,108,105,112];
function setup(withDiv){
 const PXH={};days.forEach((d,i)=>PXH[d]={'9999':px[i],'0050':px[i]});ctx.PXH=PXH;vm.runInContext('PXH=globalThis.PXH',ctx);
 const t=(dt,k,q,p)=>({dt,k,n:'9999',q,px:p,ac:'a',fee:0,tax:0});
 const trades=[t('2026-11-02','buy',100,100),t('2026-11-04','buy',50,110),t('2026-11-06','sell',30,105)];
 // 配息：9999 和 0050 同一天、每股都 2 元（0050 那筆只用來提供每股配息，沒有持有，所以不算自己領到的錢）
 if(withDiv)trades.push({dt:'2026-11-05',pdt:'2026-11-05',k:'div',n:'9999',dps:2,ac:'a'},{dt:'2026-11-05',k:'div',n:'0050',dps:2,ac:'p'});
 // 用虛構設定檔當底（信貸參數沒關係），換成這裡的交易，不要期初持股
 const raw=Object.assign(JSON.parse(rd('tools/test/fixtures/b-detail.json')),{bm:'0050',dd:'2026-11-02',initMode:'none',init:[],trades,px:{'9999':112,'0050':112},pxd:{'9999':TODAY,'0050':TODAY}});
 return E.migrate(raw).o}
for(const withDiv of [false,true]){
 const S=setup(withDiv),T=E.asTrend(S),tag=withDiv?'（有配息）':'（沒有配息）';
 ok(T&&T.pts.length==days.length,'每天都有一點'+tag);if(!T)continue;
 ok(T.pts.every(p=>p.mv>0),'每天的持股市值都大於 0（測試資料有讀進去）'+tag);
 for(const p of T.pts)near(p.bm,p.mv,`${p.d} 同金流 0050 ＝ 持股市值`+tag);
 const sell=T.pts.find(p=>p.d=='2026-11-06');near(sell.bm-sell.mv,0,'賣出當天兩條線不會分開'+tag);
 const V=E.asVsBm(S);near(T.pts.at(-1).bm,V.bmVal-V.div,'最後一天＝總覽「改買 0050 會是」減自己的配息'+tag)}

// ---------- 3) 公開除權息資料
// 9999 和 0050 都在 11/05 除息每股 2 元；配息紀錄一筆都沒有（還沒月結）
E.setAdj({'9999':[['2026-11-05',0.98,1,'x',2]],'0050':[['2026-11-05',0.98,1,'x',2]],'8888':[['2026-11-06',0.97,1,'x',3]]},'2025-10-01');
{const S=setup(false),T=E.asTrend(S),V=E.asVsBm(S);
 for(const p of T.pts)near(p.bm,p.mv,`${p.d} 沒有配息紀錄也用公開資料：同金流 0050 ＝ 持股市值`);
 near(V.div,300,'自己的配息＝除息前一天 150 股 × 2 元');
 near(V.bmDiff,0,'走勢完全相同時「和 0050 比」差 0（兩邊都在除息日入帳）');
 near(V.bmDiv,(100*100/100+50*110/110)*2,'0050 那邊：虛擬 150 單位 × 2 元');
 near(V.tot,V.mv-(100*100+50*110)+(30*105)+300,'撥款後損益＝市值 − 投入 ＋ 賣出 ＋ 配息')}
// 除息到發放之間：舊算法要等發放日、而且要有紀錄；新算法除息日就算，紀錄被忽略（不會重複算）
{const S=setup(false);S.trades.push({dt:'2026-11-05',pdt:'2026-12-20',k:'div',n:'9999',dps:2,ac:'a'});
 near(E.asVsBm(S).div,300,'有配息紀錄（發放日還沒到）也只算公開資料那一次');
 E.setAdj(null,'');near(E.asVsBm(S).div,0,'沒有公開資料（離線）：照舊等發放日');
 E.setAdj({'9999':[['2026-11-05',0.98,1,'x',2]],'0050':[['2026-11-05',0.98,1,'x',2]]},'2025-10-01')}
// 除息日當天買的不領；公開資料涵蓋以前的配息用紀錄
{const S=setup(false);S.trades.push({dt:'2026-11-05',k:'buy',n:'9999',q:10,px:108,ac:'a',fee:0,tax:0});
 near(E.asDivPub(S).reduce((a,e)=>a+e.v,0),300,'除息日當天買進的 10 股不領這次配息');
 E.setAdj({'9999':[['2026-11-05',0.98,1,'x',2]]},'2026-11-05');S.trades.push({dt:'2026-11-03',pdt:'2026-11-04',k:'div',n:'9999',dps:1,q:100,ac:'a'});
 near(E.asDivPub(S).reduce((a,e)=>a+e.v,0),400,'公開資料從 11/05 起：11/03 那筆用配息紀錄（100 股 × 1 元）＋ 11/05 公開資料 300');
 E.setAdj({'9999':[['2026-11-05',0.98,1,'x',2]],'0050':[['2026-11-05',0.98,1,'x',2]],'8888':[['2026-11-06',0.97,1,'x',3]]},'2025-10-01')}
// 主動／全部：被動的高配息 ETF 只算在「全部」
{const S=setup(false);S.trades.push({dt:'2026-11-03',k:'buy',n:'8888',q:1000,px:20,ac:'p',fee:0,tax:0});S.px['8888']=20;S.pxd['8888']=TODAY;
 near(E.asVsBm(S,'a').div,300,'主動：只有 9999 的配息');near(E.asVsBm(S).div,3300,'全部：加上被動 8888 的 1000 股 × 3 元');
 near(E.asVsBm(S).bmDiff-E.asVsBm(S,'a').bmDiff,20000+3000-(20000/104)*112-(20000/104)*2,'全部比主動多出的差距＝8888（價格不變＋配息）對 0050（漲＋配息）')}
// 撥款前持股的拆分與策略績效也用公開資料
{const S=setup(false);const z=E.asPostSplit2(S,'9999','a');near(z.tot,120*112-12400+50+300,'個股頁撥款後損益含公開資料配息（11/05 除息時 150 股，11/06 才賣 30 股）');
 const ev=S.trades.filter(x=>x.n=='9999'&&(x.k=='buy'||x.k=='sell')).map(x=>({d:x.dt,k:x.k,q:x.q,g:x.q*x.px,fee:0,tax:0,cash:(x.k=='buy'?-1:1)*x.q*x.px,bm:x.px}));
 near(E.stRun(S,'9999',ev,{asOf:TODAY}).div,300,'策略績效：除息日當時這個桶的 150 股 × 2 元')}
// ---------- 4) 今日漲跌（2026-12-19）：現價和前一個交易日收盤比，用目前股數；除息日用平盤價
{E.setAdj({},'2025-10-01');const S=setup(false),D=E.asDayChg(S);
 ok(D&&D.n==1&&D.d=='2026-11-09'&&D.top&&D.top.c=='9999','今日漲跌：找到 1 檔、日期是現價那天');
 near(D.amt,120*(112-105),'今日漲跌金額＝目前 120 股 ×（112 − 前一日 105）');near(D.pct,(112/105-1)*100,'今日漲跌 %',0.001);
 E.setAdj({'9999':[['2026-11-09',0.98,1,'x',2]]},'2025-10-01');const D2=E.asDayChg(setup(false));
 near(D2.amt,120*(112-103),'除息日：和平盤價（105 − 2）比，不把除息當成下跌');
 E.setAdj({},'2025-10-01');const S3=setup(false);S3.pxd['9999']='2026-11-02';ok(E.asDayChg(S3)==null,'現價那天之前沒有收盤：不算（回傳 null）')}
// ---------- 5) 歷史收盤：匯入設定檔、補記新股票之後會補讀，不用重新整理網頁（2026-12-24）
{let get=0,calc=0;const file={codes:['0050','1111','2222'],d:{'2026-11-02':[100,10,20],'2026-11-03':[101,11,21]}};
 const c2=vm.createContext({console,TODAY,setTimeout,Date,location:{protocol:'https:'},document:{addEventListener(){}},fetch:async()=>{get++;return{ok:true,json:async()=>file}},calc:()=>{calc++}});c2.window=c2;
 vm.runInContext(`var S={trades:[],theses:[]};const cU=x=>String(x||'').toUpperCase(),num=v=>v==null||v===''?null:+v,bmC=()=>'0050',hasInit=()=>false,holdings=S=>S.trades.map(x=>({n:x.n,q:x.q,ac:'a'}));\n`+rd('js/prices.js')+'\n;globalThis.__P={pxHist,pxHistNew,PXH,set:v=>{S=v},reset:()=>pxMon.clear()}',c2);const P=c2.__P,cs=()=>Object.keys(P.PXH['2026-11-02']||{}).sort().join();
 P.set({dd:'2026-11-02',trades:[],theses:[]});ok(!P.pxHistNew(),'還沒讀過任何歷史：不當成有新代號');await P.pxHist();ok(cs()=='0050'&&get==1,'全新瀏覽器：只讀基準 ETF');
 P.set({dd:'2026-11-02',trades:[{k:'buy',dt:'2026-11-02',n:'1111',q:1}],theses:[]});ok(P.pxHistNew(),'匯入後有沒讀過的代號');await Promise.all([P.pxHist(),P.pxHist()]);ok(cs()=='0050,1111'&&get==2,'補讀一次，同時叫兩次也不重複下載');
 ok(!P.pxHistNew(),'補讀完就不再重讀');await P.pxHist();ok(get==2,'沒有新代號：不下載');
 P.set({dd:'2026-11-02',trades:[{k:'buy',dt:'2026-11-02',n:'3333',q:1}],theses:[]});await P.pxHist();ok(!P.pxHistNew()&&cs()=='0050,1111','檔案裡沒有的代號：讀一次就好，已經讀到的留著')}
console.log(`${n-bad}／${n} 通過`);if(bad)process.exit(1);
