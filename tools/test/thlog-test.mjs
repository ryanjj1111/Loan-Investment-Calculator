// 論點修改紀錄與匯入紀錄（2026-12-17）：js/thlog.js、js/ai-import.js 的記錄邏輯
//   node tools/test/thlog-test.mjs
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),D=path.join(ROOT,'tools/test/ai');
const TODAY='2026-11-12';
const files=['data/stocks.js','js/engine.js','js/ui.js','js/strategy-engine.js','js/thlog.js','js/asset-engine.js','js/prices.js','js/check.js','js/newbuy.js','js/outlook.js','js/strategy-ui.js','js/asset-ui.js','js/eval.js','js/ai-import.js','js/ai-ask.js'];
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
T(run(`tlBatchAt('bmjwaid1k')`).startsWith('2026-01-02T03:04')&&run(`tlBatchAt('abc')`)==='','批次編號換回時間');
// 舊資料搬家：S.imports 的批次補進 S.impLog，欄位舊值存在 ch；重跑不重複
run(`S.impLog=[];S.imports=[{id:'b1',at:'2026-11-20T01:00:00.000Z',ai:'Claude',q:'fill',sum:'修改 1',upd:[{id:'T001',f:'stop',old:90},{id:'T001',f:'met',old:[]}],tr:[],th:[]},{id:'b2',at:'2026-11-21T01:00:00.000Z',ai:'Gemini',q:'eval',sum:'新論點 1',upd:[],tr:[],th:['T009'],undone:'2026-11-22'}]`);
run('tlMigrate(S);tlMigrate(S)');
T(run('S.impLog.length')===2&&run(`S.impLog[0].id`)==='b2','舊批次搬進永久紀錄、新的在前、重跑不重複');
T(run(`JSON.stringify(S.impLog[1].ch)`)==='[{"id":"T001","f":"stop","o":"90"}]'&&run(`S.impLog[0].undone`)==='2026-11-22','舊批次的欄位舊值保留（不在清單的欄位略過）、已復原照記');
// AI 匯入修改論點：記舊值和新值、標 AI 和批次；建立新論點記一筆「建立論點」含停損和目標價
const th0=run(`S.theses.find(t=>t.status!='exit').id`);ctx.__id=th0;
run(`__st0=num(stThesis(S,__id).stop);S.thLog=[];S.impLog=[];S.imports=[];__P=aiPlan({format:'投資帳本 v1',ai:'Claude',q:'fill',updates:[{thesis:__id,stop:__st0+1,target:999}],theses:[{code:'0050',strategy:'S01',why:'測試',stop:80,target:150,targetNote:'到價先賣一半'}]})`);
run(`for(const it of __P.up)it.on=1;for(const it of __P.th)it.on=1;__B=aiApplyTo(__P);__B.sum='測試';tlMigrate(S);S.impLog.unshift(tlImpSum(S,__B,0));`);
const L=JSON.parse(run('JSON.stringify(S.thLog)'));
const st=L.find(r=>r.id==th0&&r.f=='stop'),tg=L.find(r=>r.id==th0&&r.f=='tgtPx'),nw=L.find(r=>r.f=='_new');
T(st&&+st.n===run('__st0')+1&&st.src=='ai'&&st.ai=='Claude'&&st.b==run('__B.id'),'AI 改停損：記新值、來源 AI、批次');
T(!tg,'有策略的論點：AI 給的目標價不採用');
T(run(`(()=>{const T=stThesis(S,__id),s=T.sid;T.sid='U';const d=aiDiff(T,{target:999});T.sid=s;return d.length==1&&d[0].f=='tgtPx'&&d[0].nw===999})()`)===true,'不歸類的論點：AI 給的目標價照用');
T(st&&run(`tlLoose(${JSON.stringify(st)})`)===false,'AI 把停損往上調，不算放寬');
{const r=JSON.parse(run(`(()=>{const T=stThesis(S,__id),p=aiPlan({format:'投資帳本 v1',ai:'Claude',q:'fill',updates:[{thesis:__id,stop:1,target:998,why:'新的說明'}]}),u=p.up[0];return JSON.stringify({s:T.status,f:u.diff.map(d=>d.f),w:u.warn.join()})})()`));T(r.s=='hold'&&r.f.join()=='why'&&/不能用匯入/.test(r.w),'持有中的停損不能用匯入往下改，其他欄位照改');}
T(nw&&/0050/.test(nw.n)&&/停損 80/.test(nw.n)&&/目標價 —/.test(nw.n)&&/到價先賣一半/.test(nw.n),'AI 建立論點：記停損和出場文字，目標價不採用');
T(run(`__B.upd.every(u=>'nw' in u)`)===true,'批次裡的修改多存新值（整批復原用舊值，顯示用新值）');
T(run(`S.impLog[0].id`)===run('__B.id')&&!run('S.impLog[0].ch'),'新批次的摘要進永久紀錄（欄位修改在 thLog，不重複存）');
// 匯入紀錄展開的內容
const body=run(`aiLogBody(S.impLog[0])`);
T(/停損價：/.test(body)&&/建立論點：/.test(body),'展開一批看得到改了哪個欄位、建立了哪個論點');
const body2=run(`aiLogBody({id:'old',ch:[{id:__id,f:'stop',o:'90'}]})`);
T(/改版前的紀錄沒有記新值/.test(body2),'舊批次沒有新值時，顯示目前的值並註明');
// 第 2 批：手動修改。模擬「聚焦時記下舊值 → 改值 → 離開欄位」
run(`S.thLog=[];__T=S.theses.find(t=>t.status!='exit');__F={id:__T.id,f:'stop',o:__T.stop};__T.stop=(+__T.stop||100)-10;tlChanged(__F);tlChanged(__F)`);
{const L=JSON.parse(run('JSON.stringify(S.thLog)'));T(L.length===1&&L[0].src=='m'&&L[0].f=='stop','手動改停損記一筆（來源手動），離開兩次不重複記');}
run(`__F2={id:__T.id,f:'pillars',o:[]};__T.pillars=[{t:'需求',chk:'營收 > 10%'}];tlChanged(__F2)`);
T(run(`S.thLog[S.thLog.length-1].n`)==='需求｜營收 > 10%','手動改支柱記成文字');
run(`__N=stNewThesis(S,{code:'0050',sid:'S01',stop:90,tgtPx:''});S.theses.push(__N);tlNewM(__N,'記交易時建立')`);
T(/0050（S01）停損 90、目標價 —；記交易時建立/.test(run(`S.thLog[S.thLog.length-1].n`)),'手動建立論點記一筆，寫怎麼建立的');
const h=run(`tlHtml(__T)`);
T(/📜 修改紀錄（2 筆，停損放寬 1 次）/.test(h)&&/⬇ 停損放寬/.test(h)&&/手動/.test(h),'個股頁修改紀錄：筆數、停損放寬次數、來源');
const h2=run(`(()=>{const t=Object.assign({},__T,{id:'TX',src:'ai',batch:'bmjwaid1k',created:'2026-01-02'});return tlHtml(t)})()`);
T(/還沒有修改過/.test(h2)&&/由 AI 匯入（2026-01-02/.test(h2),'沒有紀錄的舊論點：寫建立日期、由 AI 匯入的時間');
// 換策略：手動換記一筆；AI 匯入時換策略不重複記（AI 那邊自己記）
run(`S.thLog=[];__H=S.theses.find(t=>t.status=='hold'&&stPerf(S,t).q>0)`);
if(run('!!__H')){run(`__C=stConvert(S,__H.id,__H.sid,100,'${TODAY}')`);T(run(`S.thLog.some(r=>r.id==__C.id&&r.f=='_new'&&/換策略/.test(r.n))`),'手動換策略：新論點記「由 Txxx 換策略」');
 const H2=run(`(()=>{const t=S.theses.find(x=>x.status=='hold'&&stPerf(S,x).q>0);return t?t.id:''})()`);
 if(H2){run(`S.thLog=[];stConvert(S,'${H2}',stThesis(S,'${H2}').sid,100,'${TODAY}',1)`);T(run('S.thLog.length')===0,'AI 匯入時換策略：stConvert 不另外記')}}
console.log(bad?`\n${bad} 項失敗`:'\n全部通過');process.exit(bad?1:0);
