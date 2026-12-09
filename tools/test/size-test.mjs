// 買進股數（stBuyQty）與上限的測試：每筆風險、算股數的停損距離、要用的策略的個股／主題／策略合計上限、【買多少】每批上限。
// 數字都是虛構的。改到 js/strategy-engine.js 的股數、上限時要跑：node tools/test/size-test.mjs
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const TODAY='2026-11-11';
let src=['js/engine.js','js/strategy-engine.js','js/check.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
const noop=()=>null,el={style:{},classList:{add(){},remove(){},toggle(){}},appendChild(){},setAttribute(){}};
const ctx=vm.createContext({console,document:{getElementById:noop,querySelector:noop,querySelectorAll:()=>[],addEventListener(){},createElement:()=>el,body:el},localStorage:{getItem:noop,setItem(){}},navigator:{},location:{href:''},setTimeout,fetch:async()=>({ok:false})});ctx.window=ctx;
vm.runInContext(src,ctx);const run=c=>vm.runInContext(c,ctx);
// 主動預算 100 萬、沒有持股：主動部位＝1,000,000
const base=o=>Object.assign({Wa:100,bm:'0050',init:[],trades:[],theses:[],strategies:[],px:{},tags:{},attr:{},rules:[]},o||{});
const C=[];
function ck(name,S,args,want){ctx.__S=S;ctx.__a=args;run(`S=__S;__r=stBuyQty(S,...__a)`);const r=ctx.__r,got={q:r&&r.q,by:r&&r.by};
 const ok=Object.keys(want).every(k=>want[k] instanceof RegExp?want[k].test(String(got[k])):got[k]===want[k]);console.log(`${ok?'✓':'✗'} ${name}${ok?'':`：預期 ${JSON.stringify(want,(k,v)=>v instanceof RegExp?String(v):v)}，得到 ${JSON.stringify(got)}`}`);C.push(ok)}
const A={id:'S01',riskPct:'1',capStock:'50',capGroup:'80',stopPct:'10'};
// 每筆風險 1% ＝ 10,000 元；現價 100、停損 90（距離 10%）→ 1,000 股
ck('每筆風險：停損距離 10% → 1,000 股',base({strategies:[A]}),['2330',A,100,90,1],{q:1000,by:'每筆風險'});
// 算股數的停損距離至少 20%：同樣的停損 → 500 股，標示用 20% 算
const B=Object.assign({},A,{sizeStop:'20'});
ck('算股數的停損距離 20% → 500 股',base({strategies:[B]}),['2330',B,100,90,1],{q:500,by:/停損距離用 20%/});
// 停損距離比 sizeStop 遠 → 照實際距離
ck('實際停損 25% 比 20% 遠 → 照實際 400 股',base({strategies:[B]}),['2330',B,100,75,1],{q:400,by:'每筆風險'});
// 要用的策略個股上限 5%（這檔還沒有論點）→ 50,000 元 → 500 股
const Cs=Object.assign({},A,{id:'S02',capStock:'5',riskPct:'5'});
ck('還沒有論點：套用要用的策略的個股上限 5%',base({strategies:[Cs]}),['2330',Cs,100,90,1],{q:500,by:'個股上限'});
// 主題上限：要用的策略族群上限 3%
const G=Object.assign({},A,{id:'S03',capGroup:'3',riskPct:'5'});
ck('主題上限用要用的策略',base({strategies:[G],tags:{'2330':['測試主題']}}),['2330',G,100,90,1],{q:300,by:/主題「測試主題」上限/});
// 策略合計上限 2%：同策略另一檔已有論點、還沒持股 → 剩 20,000 元 → 200 股
const T=Object.assign({},A,{id:'S04',capStrat:'2',riskPct:'5'});
ck('策略合計上限',base({strategies:[T],theses:[{id:'T1',code:'2454',sid:'S04',status:'plan'}]}),['2330',T,100,90,1],{q:200,by:/策略 S04 合計上限/});
// 【買多少】每次加碼不超過該檔上限的 1/4：個股上限 20% → 每批 5% → 500 股
const P=Object.assign({},A,{id:'S05',capStock:'20',riskPct:'10',entry:'【買多少】每次加碼不超過該檔上限的 1/4；占主動部位不超過 20%。'});
ck('【買多少】上限的 1/4',base({strategies:[P]}),['2330',P,100,90,1],{q:500,by:'【買多少】每批上限'});
const P2=Object.assign({},A,{id:'S06',riskPct:'10',entry:'【買多少】每批不超過主動部位的 3%'});
ck('【買多少】主動部位的 3%',base({strategies:[P2]}),['2330',P2,100,90,1],{q:300,by:'【買多少】每批上限'});
// 已有論點的策略上限比較嚴：取比較嚴的
const K=Object.assign({},A,{id:'S07',capStock:'4'}),L=Object.assign({},A,{id:'S08',capStock:'30',riskPct:'5'});
ck('已有論點的策略上限比較嚴 → 取 4%',base({strategies:[K,L],theses:[{id:'T2',code:'2330',sid:'S07',status:'plan'}]}),['2330',L,100,90,1],{q:400,by:'個股上限'});
// 信貸虧損用量到「停止加碼」門檻（50%）：一般策略擋買進；勾了「只用原有資金」（ownCash）的策略只提醒
ctx.asHeatCap=()=>({tot:10000,cap:100000,L:{used:60}});run("ST_RG=null");
function gate(name,st,want){ctx.__S=base({strategies:[st],rules:[{k:'loss1',on:1,th:50}]});ctx.__id=st.id;run(`S=__S;__r=stRiskGate(S,__id)`);const r=ctx.__r||{};
 const ok=want=='block'?/停止加碼/.test(r.block||'')&&!r.warn:want=='warn'?!r.block&&/只能用原有資金/.test(r.warn||''):false;console.log(`${ok?'✓':'✗'} ${name}${ok?'':`：得到 ${JSON.stringify(r)}`}`);C.push(ok)}
gate('停止加碼：一般策略擋買進',Object.assign({},A,{id:'S11'}),'block');
gate('停止加碼：只用原有資金的策略只提醒',Object.assign({},A,{id:'S12',ownCash:1}),'warn');
const bad=C.filter(x=>!x).length;console.log(`\n${C.length-bad}／${C.length} 通過`);if(bad)process.exit(1);
