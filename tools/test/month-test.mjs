// 月結「還沒記的配息、配股」（js/month.js 的 msDivTodo）：只有現金增資的除權不能當成配息
//   node tools/test/month-test.mjs　（代號和數字都是虛構的）
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),D=path.join(ROOT,'tools/test/ai');
const TODAY='2026-11-12';
const files=[...fs.readFileSync(path.join(ROOT,'index.html'),'utf8').matchAll(/<script src="((?:data|js)\/[^"?]+)/g)].map(m=>m[1]).filter(f=>!/main\.js|back\.js|theme\.js|icons\.js|tip\.js|cloud\.js|brief-sync\.js/.test(f));
let src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
const el=()=>new Proxy(function(){},{get:(t,k)=>k==='style'||k==='dataset'||k==='classList'?new Proxy({},{get:()=>()=>{}}):k==='value'||k==='innerHTML'||k==='textContent'?'':k==='children'||k==='options'?[]:k===Symbol.toPrimitive?()=>'':el(),set:()=>true,apply:()=>el()});
const ctx=vm.createContext({console,Math,JSON,Date,Intl,Promise,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,document:new Proxy({},{get:(t,k)=>k==='querySelectorAll'||k==='getElementsByClassName'?()=>[]:k==='getElementById'||k==='querySelector'?()=>el():k==='addEventListener'?()=>{}:el()}),
 localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{userAgent:''},location:{href:'',protocol:'file:',search:''},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),indexedDB:{open(){return{}}},fetch:async()=>({ok:false,json:async()=>({}),text:async()=>''}),requestAnimationFrame:()=>0,getComputedStyle:()=>({getPropertyValue:()=>''}),alert(){},confirm:()=>true,ResizeObserver:class{observe(){}},IntersectionObserver:class{observe(){}},TextEncoder,TextDecoder,URL,Blob,crypto:globalThis.crypto,AbortController});
ctx.window=ctx;ctx.globalThis=ctx;ctx.AS_HOUR=20;ctx.__ASK=[];ctx.__ANS='';ctx.prompt=q=>{ctx.__ASK.push(q);return ctx.__ANS};
vm.runInContext(src,ctx,{filename:'app.js'});const run=c=>vm.runInContext(c,ctx),J=c=>JSON.parse(run(`JSON.stringify(${c})`)??'null');
ctx.__S=JSON.parse(fs.readFileSync(path.join(D,'settings.json'),'utf8'));ctx.__US=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/test/us/us-block.json'),'utf8'));
let bad=0;const T=(c,m)=>{console.log(`${c?'✓':'✗'} ${m}`);if(!c)bad++};
// 畫面更新的部分這裡不測，換成空的
run(`S=migrate(__S).o;stSync(S);for(const k of['upd','stBuild','renderTrades','save','asCalc','asStock','asTradeDone','asOvOpen','toast','pxApply'])try{eval(k+'=()=>{}')}catch(e){}window.asStock=()=>{};window.asClose=()=>{};asCur=null;`);


// 除權息事件：[日期, 價格係數, 股數倍數, 'x', 每股現金股利]
const EV={'9001':[['2026-10-05',.97,1,'x',3]],'9002':[['2026-10-06',.98,1,'x']],'9003':[['2026-10-07',.9,.9,'x']],'9004':[['2026-10-08',.85,.9,'x',5]],'9005':[['2026-10-09',.88,1,'x','?']],'9006':[['2026-10-12',1.3,1.3,'r','c']],'9007':[['2026-06-01',.97,1,'x',3]]};
ctx.__EV=EV;run(`MSADJ=__EV;S.init=[];S.dd='';S.trades=Object.keys(__EV).map((c,i)=>({id:'t'+i,dt:'2026-05-04',k:'buy',n:c,q:1000,px:100,ac:'a'}))`);
let L=J('msDivTodo()');const g=c=>L.find(x=>x.c===c);
T(g('9001')&&g('9001').k==='div'&&g('9001').dps===3,'只除息：提醒記配息，帶入每股金額');
T(!g('9002'),'只有現金增資：不提醒（沒有配息，也沒有配股）');
T(g('9003')&&g('9003').k==='sdiv'&&!g('9003').also,'只配股：提醒記配股，不說還有現金股利');
T(g('9004')&&g('9004').k==='sdiv'&&g('9004').also&&g('9004').dps===5,'現金、股票股利都有：兩個都提醒');
T(g('9005')&&g('9005').k==='div'&&g('9005').dps===null,'權息都有但金額還沒查到：照樣提醒，不帶金額');
T(!g('9006')&&!g('9007')&&L.length===4,'減資、超過 100 天的不列');
T(run('asDivMiss().n')===3&&run('asDivMiss().v')===8000,'資產頁「還有 N 筆配息沒記」：只配股、只有現金增資的不算');
run(`S.trades.push({id:'d1',dt:'2026-10-05',k:'div',n:'9001',ac:'a',dps:3},{id:'s1',dt:'2026-10-08',k:'sdiv',n:'9004',q:100,ac:'a'})`);L=J('msDivTodo()');
T(!g('9001'),'記過的不再提醒');T(g('9004')&&g('9004').k==='div'&&g('9004').dps===5,'兩種都有、只記了配股：接著提醒現金那筆');
run(`S.trades.push({id:'d2',dt:'2026-10-08',k:'div',n:'9004',ac:'a',dps:5})`);L=J('msDivTodo()');T(!g('9004'),'兩筆都記了就不再提醒');
run(`S.trades=S.trades.filter(x=>x.k=='buy'&&x.n!='9001'&&x.n!='9003');S.dd='2026-10-08';S.initMode='detail';S.init=[{ac:'a',n:'9001',q:1000,px:90},{ac:'a',n:'9003',q:1000,px:90},{ac:'a',n:'9005',q:1000,px:90}]`);L=J('msDivTodo()');T(!g('9001')&&!g('9003'),'期初持股：撥款日以前的除權息不列（那時候有沒有這些股數不知道）');T(!!g('9004')&&!!g('9005')&&g('9005').q===2000,'撥款日以前自己記過買進的照列；撥款日以後的期初持股也算');
console.log(bad?`${bad} 項失敗`:'全部通過');process.exit(bad?1:0);
