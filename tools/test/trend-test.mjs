// 資產趨勢「同金流 0050」測試（代號與數字都是虛構的）：node tools/test/trend-test.mjs
// 1) 買的股票和 0050 每天漲跌完全相同時，同金流 0050 線要和持股市值每天一樣（買進、賣出、配息都不能讓兩條線分開）
// 2) 最後一天的同金流 0050 要等於總覽「改買 0050 會是 Y 萬」（asVsBm）
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),TODAY='2026-11-09';
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const src=['js/engine.js','js/strategy-engine.js','js/asset-engine.js'].map(rd).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
const noop=()=>null,el={style:{},classList:{add(){},remove(){},toggle(){}},appendChild(){},setAttribute(){}};
const ctx=vm.createContext({console,document:{getElementById:noop,querySelector:noop,querySelectorAll:()=>[],addEventListener(){},createElement:()=>el,body:el},localStorage:{getItem:noop,setItem(){}},navigator:{},location:{href:''},setTimeout,fetch:async()=>({ok:false})});ctx.window=ctx;
vm.runInContext(src+'\n;globalThis.__E={migrate,asTrend,asVsBm};',ctx);const E=ctx.__E;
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
 const V=E.asVsBm(S);near(T.pts.at(-1).bm,V.bmVal,'最後一天＝總覽「改買 0050 會是」'+tag)}
console.log(`${n-bad}／${n} 通過`);if(bad)process.exit(1);
