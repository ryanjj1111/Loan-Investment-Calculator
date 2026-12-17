// 論點修改紀錄與匯入紀錄（2026-12-17）：js/thlog.js、js/ai-import.js 的記錄邏輯
//   node tools/test/thlog-test.mjs
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),D=path.join(ROOT,'tools/test/ai');
const TODAY='2026-11-12';
const files=['data/stocks.js','js/engine.js','js/ui.js','js/strategy-engine.js','js/thlog.js','js/asset-engine.js','js/prices.js','js/check.js','js/outlook.js','js/strategy-ui.js','js/asset-ui.js','js/eval.js','js/ai-import.js','js/ai-ask.js'];
let src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
const el=()=>new Proxy(function(){},{get:(t,k)=>k==='style'||k==='dataset'||k==='classList'?new Proxy({},{get:()=>()=>{}}):k==='value'||k==='innerHTML'||k==='textContent'?'':k==='children'||k==='options'?[]:k===Symbol.toPrimitive?()=>'':el(),set:()=>true,apply:()=>el()});
const ctx=vm.createContext({console,Math,JSON,Date,Intl,Promise,setTimeout:()=>0,clearTimeout(){},document:new Proxy({},{get:(t,k)=>k==='querySelectorAll'||k==='getElementsByClassName'?()=>[]:k==='getElementById'||k==='querySelector'?()=>el():k==='createElement'?()=>el():el()}),
 localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{userAgent:''},location:{href:'',protocol:'file:',search:''},addEventListener(){},matchMedia:()=>({matches:false}),indexedDB:{open(){return{}}},fetch:async()=>({ok:false,json:async()=>({})}),alert(){},confirm:()=>true,prompt:()=>''});
ctx.window=ctx;ctx.globalThis=ctx;ctx.AS_HOUR=20;
vm.runInContext(src,ctx,{filename:'app.js'});const run=c=>vm.runInContext(c,ctx);
ctx.__S=JSON.parse(fs.readFileSync(path.join(D,'settings.json'),'utf8'));
run(`S=migrate(__S).o;stSync(S);`);
let bad=0;const T=(c,m)=>{console.log(`${c?'✓':'✗'} ${m}`);if(!c)bad++};
// 基本：沒變不記、建立論點一定記、停損往下調算放寬
run(`S.thLog=[];tlAdd(S,{id:'T001',f:'stop',o:100,n:100});tlAdd(S,{id:'T001',f:'stop',o:100,n:90});tlAdd(S,{id:'T001',f:'tgtPx',o:'',n:120});tlAdd(S,{id:'T001',f:'met',o:[],n:['a']});tlAdd(S,{id:'T001',f:'_new',o:'',n:'x'})`);
T(run('S.thLog.length')===3,'值沒變不記、不在清單的欄位（met）不記、建立論點一定記');
T(run('tlLoose(S.thLog[0])')===true&&run(`tlLoose({f:'stop',o:'90',n:'95'})`)===false&&run(`tlLoose({f:'tgtPx',o:'120',n:'100'})`)===false,'停損往下調才算放寬（往上調、目標價不算）');
T(run(`tlVal([{t:'需求',chk:'營收 > 10%'},{t:'毛利率'}])`)==='需求｜營收 > 10%；毛利率','支柱轉成文字');
T(run(`tlClip('x'.repeat(400)).length`)===301,'太長的文字截到 300 字');
T(run(`tlBatchAt('bmw4jhmwt')`).startsWith('2026-11-06T05:34')&&run(`tlBatchAt('abc')`)==='','批次編號換回時間');
// 舊資料搬家：S.imports 的批次補進 S.impLog，欄位舊值存在 ch；重跑不重複
run(`S.impLog=[];S.imports=[{id:'b1',at:'2026-11-20T01:00:00.000Z',ai:'Claude',q:'fill',sum:'修改 1',upd:[{id:'T001',f:'stop',old:90},{id:'T001',f:'met',old:[]}],tr:[],th:[]},{id:'b2',at:'2026-11-21T01:00:00.000Z',ai:'Gemini',q:'eval',sum:'新論點 1',upd:[],tr:[],th:['T009'],undone:'2026-11-22'}]`);
run('tlMigrate(S);tlMigrate(S)');
T(run('S.impLog.length')===2&&run(`S.impLog[0].id`)==='b2','舊批次搬進永久紀錄、新的在前、重跑不重複');
T(run(`JSON.stringify(S.impLog[1].ch)`)==='[{"id":"T001","f":"stop","o":"90"}]'&&run(`S.impLog[0].undone`)==='2026-11-22','舊批次的欄位舊值保留（不在清單的欄位略過）、已復原照記');
// AI 匯入修改論點：記舊值和新值、標 AI 和批次；建立新論點記一筆「建立論點」含停損和目標價
const th0=run(`S.theses.find(t=>t.status!='exit').id`);ctx.__id=th0;
run(`S.thLog=[];S.impLog=[];S.imports=[];__P=aiPlan({format:'投資帳本 v1',ai:'Claude',q:'fill',updates:[{thesis:__id,stop:1,target:999}],theses:[{code:'0050',strategy:'S01',why:'測試',stop:80,target:150,targetNote:'到價先賣一半'}]})`);
run(`for(const it of __P.up)it.on=1;for(const it of __P.th)it.on=1;__B=aiApplyTo(__P);__B.sum='測試';tlMigrate(S);S.impLog.unshift(tlImpSum(S,__B,0));`);
const L=JSON.parse(run('JSON.stringify(S.thLog)'));
const st=L.find(r=>r.id==th0&&r.f=='stop'),tg=L.find(r=>r.id==th0&&r.f=='tgtPx'),nw=L.find(r=>r.f=='_new');
T(st&&st.n==='1'&&st.src=='ai'&&st.ai=='Claude'&&st.b==run('__B.id'),'AI 改停損：記新值、來源 AI、批次');
T(tg&&tg.n==='999','AI 改目標價也記');
T(st&&run(`tlLoose(${JSON.stringify(st)})`)===(+st.o>1),'AI 把停損往下調標成放寬');
T(nw&&/0050/.test(nw.n)&&/停損 80/.test(nw.n)&&/目標價 150/.test(nw.n)&&/到價先賣一半/.test(nw.n),'AI 建立論點：記停損、目標價和出場文字');
T(run(`__B.upd.every(u=>'nw' in u)`)===true,'批次裡的修改多存新值（整批復原用舊值，顯示用新值）');
T(run(`S.impLog[0].id`)===run('__B.id')&&!run('S.impLog[0].ch'),'新批次的摘要進永久紀錄（欄位修改在 thLog，不重複存）');
// 匯入紀錄展開的內容
const body=run(`aiLogBody(S.impLog[0])`);
T(/停損價：/.test(body)&&/建立論點：/.test(body),'展開一批看得到改了哪個欄位、建立了哪個論點');
const body2=run(`aiLogBody({id:'old',ch:[{id:__id,f:'stop',o:'90'}]})`);
T(/改版前的紀錄沒有記新值/.test(body2),'舊批次沒有新值時，顯示目前的值並註明');
console.log(bad?`\n${bad} 項失敗`:'\n全部通過');process.exit(bad?1:0);
