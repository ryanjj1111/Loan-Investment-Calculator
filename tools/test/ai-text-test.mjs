// 「🤖 AI 討論」複製文字的快照測試：固定的虛構設定檔＋固定的檢核資料 → 每種問題的文字要和 tools/test/ai/*.txt 一樣。
// 這些文字是產品邏輯的一部分（AI 照它回答、App 照它檢查匯入），改壞了不容易發現。
//   node tools/test/ai-text-test.mjs            比對
//   node tools/test/ai-text-test.mjs --update   刻意改了文字、確認新文字正確後才更新
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),D=path.join(ROOT,'tools/test/ai');
const TODAY='2026-11-12';
const files=['data/stocks.js','js/engine.js','js/ui.js','js/strategy-engine.js','js/thlog.js','js/asset-engine.js','js/prices.js','js/check.js','js/newbuy.js','js/outlook.js','js/strategy-ui.js','js/asset-ui.js','js/eval.js','js/ai-import.js','js/ai-ask.js','js/watch.js','js/company.js','js/scen.js'];
let src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
// 沒有瀏覽器：document、localStorage 用假的（只要不丟錯）
const el=()=>new Proxy(function(){},{get:(t,k)=>k==='style'||k==='dataset'||k==='classList'?new Proxy({},{get:()=>()=>{}}):k==='value'||k==='innerHTML'||k==='textContent'?'':k==='children'||k==='options'?[]:k===Symbol.toPrimitive?()=>'':el(),set:()=>true,apply:()=>el()});
const ctx=vm.createContext({console,Math,JSON,Date,Intl,Promise,setTimeout:()=>0,clearTimeout(){},document:new Proxy({},{get:(t,k)=>k==='querySelectorAll'||k==='getElementsByClassName'?()=>[]:k==='getElementById'||k==='querySelector'?()=>el():k==='createElement'?()=>el():el()}),
 localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{userAgent:''},location:{href:'',protocol:'file:',search:''},addEventListener(){},matchMedia:()=>({matches:false}),indexedDB:{open(){return{}}},fetch:async()=>({ok:false,json:async()=>({})}),alert(){},confirm:()=>true,prompt:()=>''});
ctx.window=ctx;ctx.globalThis=ctx;ctx.AS_HOUR=20;   // 固定「晚上 8 點」：資料日期判斷才不會跟著執行時間變
vm.runInContext(src,ctx,{filename:'app.js'});const run=c=>vm.runInContext(c,ctx);
ctx.__S=JSON.parse(fs.readFileSync(path.join(D,'settings.json'),'utf8'));ctx.__SC=JSON.parse(fs.readFileSync(path.join(D,'scenario.json'),'utf8'));ctx.__CK=JSON.parse(fs.readFileSync(path.join(D,'chk.json'),'utf8'));
run(`S=migrate(__S).o;CK=__CK;for(const k in CKM)delete CKM[k];stSync(S);`);
const cases={co:`aaInit({q:'co',codes:['2454','2330'],from:'eval'})`,eval:`aaInit({q:'eval',codes:['2454','2330'],sid:'S01',from:'eval'})`,exit:`aaInit({q:'exit',codes:['2330']})`,exitNoRed:`aaInit({q:'exit',codes:['2454']})`,buy:`aaInit({q:'buy',codes:['2454']})`,review:`aaInit({q:'review'})`,fill:`aaInit({q:'fill'})`,free:`aaInit({q:'free'});AA.free='這兩檔接下來的法說會重點？'`,strat:`aaInit({q:'strat'});AA.perf=1;S.stratDoc='測試：共同規則。'`,pre:`aaInit({q:'pre'})`,
 // 族群劇本（2026-12-05）：有劇本檔和族群分類時，評估、買進每檔多一行；放最後，後面的案例不受影響
 evalScen:`SC=__SC;GRPP={prim:{'2330':'T01','2454':'T02'},th:{T01:'測試主題一',T02:'測試主題二'}};aaInit({q:'eval',codes:['2454','2330'],sid:'S01',from:'eval'})`,buyScen:`aaInit({q:'buy',codes:['2454']})`};
const up=process.argv.includes('--update');let bad=0;
for(const [k,init] of Object.entries(cases)){run(`for(const k in CKM)delete CKM[k];AA_CTX=null;AT_DRAFT=null;${init};`);const got=run('aaText()').replace(/快照 K[0-9a-z]+/g,'快照 K—').replace(/"snap":"K[0-9a-z]+"/g,'"snap":"K—"');const f=path.join(D,k+'.txt');
 if(up||!fs.existsSync(f)){fs.writeFileSync(f,got);console.log('已寫入',k);continue}
 const exp=fs.readFileSync(f,'utf8');if(exp===got){console.log('✓',k);continue}bad++;const a=exp.split('\n'),b=got.split('\n');const i=a.findIndex((l,j)=>l!==b[j]);console.log(`✗ ${k}：第 ${i+1} 行不同\n   預期：${a[i]}\n   得到：${b[i]}`)}
// 匯入端：問題類型不該有的欄位要預設不勾
run(`AA_CTX=null;__P=aiPlan({format:'投資帳本 v1',ai:'T',q:'exit',outlook:[{code:'2330',eps:[{year:2027,eps:60,src:'某投顧',date:'${TODAY}'}]}],updates:[{thesis:'T001',stop:500}],strategies:[{id:'S01',ver:9,reason:'x',stopPct:30}]})`);
const P=ctx.__P,okU=P.up.every(it=>!it.on),okS=P.sg.every(it=>!it.on),okO=P.ol.every(it=>it.on||it.sus);
console.log(`${okU&&okS?'✓':'✗'} 出場訊號的回覆裡有 updates、strategies → 預設不勾（${(P.qBad||[]).join('、')}）`);if(!(okU&&okS))bad++;
// 匯出「只有策略」：只能有白名單裡的欄位（擋不住自由文字，所以「附版本紀錄」預設不附）
{const o=run('stExpObj(S,{})'),ok=o.kind=='strategies'&&o.strategies.length>0&&o.strategies.every(x=>Object.keys(x).every(k=>run('ST_EXP_KEYS').includes(k)))&&!('theses' in o)&&!('trades' in o);console.log(`${ok?'✓':'✗'} 只有策略的匯出只含白名單欄位`);if(!ok)bad++;
 const h=run('stExpObj(S,{hist:1})'),okh=h.strategies.every(x=>(x.hist||[]).every(z=>Object.keys(z).every(k=>['ver','date','reason'].includes(k))));console.log(`${okh?'✓':'✗'} 附版本紀錄時只有版本、日期、原因`);if(!okh)bad++}
// 策略檢討：標收緊但數字變大 → 預設不勾
run(`__P=aiPlan({format:'投資帳本 v1',ai:'T',q:'strat',strategies:[{id:'S01',reason:'x',dir:'tighten',basis:'logic',stopPct:'40'},{id:'S02',reason:'y',dir:'tighten',basis:'logic',stopPct:'1'}]})`);
{const P=ctx.__P,a=P.sg[0],b=P.sg[1],ok=!a.on&&b.on;console.log(`${ok?'✓':'✗'} 策略檢討：停損變寬卻標收緊 → 預設不勾；真的收緊 → 預設勾`);if(!ok)bad++}
// 別人的策略檔：編號撞到預設「新增成另一個編號」
run(`__P=aiPlan({format:'投資帳本 v1',kind:'strategies',strategies:[{id:'S01',ver:3,name:'朋友的策略',stopPct:'12',exit:'1. 停損：跌破均價 −12%，全部賣出'}]})`);
{const it=ctx.__P.sg[0],ok=it.asNew===1&&it.parse&&it.parse.xn===1;console.log(`${ok?'✓':'✗'} 匯入策略檔：編號撞到預設新增；顯示讀得懂幾條（出場 ${it.parse&&it.parse.xa}／${it.parse&&it.parse.xn}）`);if(!ok)bad++}
// 評估新股票（2026-11-13）：EPS 沒寫機構和日期 → 剔除；App 判斷不是 ✅ 的論點預設不勾，勾了標「規則外觀察」；停損、分批由 App 算
run(`__S0=clone(S);AA_CTX={from:'eval',src0:'screen'};__P=aiPlan({format:'投資帳本 v1',ai:'T',q:'eval',theses:[{code:'0050',strategy:'S01',why:'測試',wrongIf:'測試',risk:'測試風險',stop:1,plan:[{n:1,pct:50}]}],outlook:[{code:'0050',eps:[{year:2027,eps:10,src:'法人',date:'${TODAY}'},{year:2027,eps:11,src:'測試投顧',date:'${TODAY}'}]}]})`);
{const P=ctx.__P,t=P.th[0],o=P.ol[0],ok1=t&&!t.on&&t.stop==null&&!t.plan.length&&t.warn.some(w=>/規則外觀察/.test(w)),ok2=o&&o.eps.length==1&&o.warn.some(w=>/剔除/.test(w));
 console.log(`${ok1?'✓':'✗'} 評估：App 判斷不是 ✅ 的論點預設不勾，AI 給的停損和分批略過`);if(!ok1)bad++;console.log(`${ok2?'✓':'✗'} 評估：EPS 沒寫明機構的剔除`);if(!ok2)bad++;
 t.on=1;run('aiApplyTo(__P)');const T=run(`S.theses.find(T=>cU(T.code)=='0050'&&T.sid=='S01')`),ok3=T&&T.status=='plan'&&T.ovr&&T.src0=='screen'&&T.riskNote=='測試風險';console.log(`${ok3?'✓':'✗'} 評估：勾了建立規劃中論點，標規則外觀察、來源、最大風險`);if(!ok3)bad++}
run(`S=clone(__S0);for(let k=0;k<5;k++)S.theses.push(stNewThesis(S,{code:'990'+k,sid:'S01',sver:1,status:'plan',created:'${TODAY}'}));__P=aiPlan({format:'投資帳本 v1',ai:'T',q:'eval',theses:[{code:'0050',strategy:'S01',why:'x'}]})`);
{const ok=ctx.__P.th[0].err.some(e=>/上限/.test(e));console.log(`${ok?'✓':'✗'} 評估：規劃中論點已有 5 個 → 不能再建立`);if(!ok)bad++}
run(`S=__S0;AA_CTX=null;for(const k in CKM)delete CKM[k]`);
// 現價取比較新的（2026-11-16）：存的價格舊、網頁抓到新收盤 → 用新收盤；手填的比收盤新才用手填
{const T=(cond,msg)=>{console.log(`${cond?'✓':'✗'} ${msg}`);if(!cond)bad++};
 run(`__S0=clone(S);S.px=S.px||{};S.pxd=S.pxd||{};S.pxa=S.pxa||{};S.px['9999']=100;S.pxd['9999']='2026-11-10';S.pxa['9999']=1;PXL['9999']={v:110,d:'2026-11-12',src:'證交所'};`);
 T(run(`pxNow('9999').v`)===110,'現價：存的價格（11/10）比網頁收盤（11/12）舊 → 用 11/12 收盤');
 run(`S.px['9999']=105;S.pxd['9999']='2026-11-12';S.pxa['9999']=0;`);T(run(`pxNow('9999').v`)===110,'現價：同一天手填的盤中價 → 收盤價取代');
 run(`S.px['9999']=120;S.pxd['9999']='2026-11-13';`);T(run(`pxNow('9999').v`)===120,'現價：手填的比收盤新 → 用手填的');
 run(`S.px['2454']=1;S.pxd['2454']='2026-11-01';S.pxa['2454']=1;PXL['2454']={v:1234.5,d:'2026-11-12',src:'證交所'};for(const k in CKM)delete CKM[k];AA_CTX=null;aaInit({q:'eval',codes:['2454'],sid:'S01',from:'eval'})`);
 {const t=run('aaText()');T(/現價 1,?234\.5（11\/12 收盤）/.test(t),'評估新股票：AI 文字的現價用最新收盤，不用存著的舊價格')}
 run(`PXL['2454']={v:1234.5,d:'2026-11-11',src:'證交所'};S.px['2454']=1234.5;S.pxd['2454']='2026-11-11';for(const k in CKM)delete CKM[k]`);
 {const t=run('aaText()');T(/現價 1,?234\.5（11\/11 收盤；⚠️ 不是最新，最近交易日是 11\/12）/.test(t),'現價過期時 AI 文字標「⚠️ 不是最新」')}
 run(`AS_HOUR=16`);T(run(`pxStale('2026-11-11',18)`)===''&&run(`pxStale('2026-11-11')`)==='2026-11-12','過期判斷：16 點時收盤價要當天、檢核資料還不用');
 run(`AS_HOUR=20;HOL={tw:['2026-11-11']}`);T(run(`twPrevTd('2026-11-12')`)==='2026-11-10'&&run(`pxStale('2026-11-10',18)`)==='2026-11-12','過期判斷：休市日（holidays.json）不算交易日');
 // 「明天要做的事」的下一個交易日（2026-12-11）：週五晚上是下週一、休市日跳過；測試的今天是 11/12（四）
 run(`HOL=null`);T(run(`asTdNext('2026-11-12').t`)==='明天 11/13 週五'&&run(`asTdNext('2026-11-12').tom`)===true,'下一個交易日：週四收盤後是明天（週五）');
 T(run(`asTdNext('2026-11-13').t`)==='下一個交易日 11/16 週一','下一個交易日：週五收盤後是下週一，不是明天');
 T(run(`asTdNext('2026-11-11').t`)==='今天 11/12 週四','下一個交易日：還沒收盤（資料是昨天）時是今天');
 run(`HOL={tw:['2026-11-13','2026-11-16']}`);T(run(`asTdNext('2026-11-12').t`)==='下一個交易日 11/17 週二','下一個交易日：休市日（holidays.json）跳過');
 run(`HOL=null;delete PXL['9999'];delete PXL['2454'];S=__S0;AA_CTX=null;for(const k in CKM)delete CKM[k]`)}
// 消息來源分級（2026-12-27）：讀到 data/sources.json 才列名單；策略檢討不查新聞，不放
{const T=(cond,msg)=>{console.log(`${cond?'✓':'✗'} ${msg}`);if(!cond)bad++};const J=JSON.parse(fs.readFileSync(path.join(ROOT,'data/sources.json'),'utf8'));ctx.__SR=J;
 const r0=run('aaSrcRule()');run('AA_SRC=__SR');const r=run('aaSrcRule()'),u=run('aaSrcRule(1)');
 T(/公告/.test(r0)&&!/①/.test(r0)&&/①官方與公司（公開資訊觀測站、/.test(r)&&/②新聞媒體（經濟日報、.*CNBC/.test(r)&&/③/.test(r)&&/論壇.*不用。/.test(r),'來源分級：讀到名單後三級都列出來');
 T(!/經濟日報|公開資訊觀測站/.test(u)&&/CNBC、Bloomberg/.test(u)&&/SEC/.test(u),'來源分級：美股只列美股和共用的');T(r.length<420,`來源分級：不超過 420 字（${r.length}）`);
 run(`AA_CTX=null;aaInit({q:'exit',codes:['2330']})`);T(run('aaText()').includes(r),'出場討論有來源分級');run(`aaInit({q:'strat'})`);T(!run('aaText()').includes('來源分級'),'策略檢討沒有');run(`aaInit({q:'co',codes:['2330'],from:'eval'})`);T(run('aaText()').includes('- '+r),'先看公司有來源分級');
 const nm=J.s.flatMap(x=>[x.n,...(x.a||[])]),dm=J.s.flatMap(x=>x.d||[]);T(new Set(nm).size===nm.length&&new Set(dm).size===dm.length&&J.s.every(x=>[0,1,2,3].includes(x.t)),'名單：名稱、別名、網域都沒有重複');
 T(Object.values(J.search).flat().every(d=>J.s.some(x=>(x.t===1||x.t===2)&&(x.d||[]).includes(d))),'名單：限定搜尋的網域都是官方或新聞媒體');run('AA_SRC=null');
 // 接線：讀的檔名真的存在；讀到後會重畫；正在打字時不重畫
 ctx.__P=[];ctx.__N=0;run(`pxGet=p=>{__P.push(p);return{then:f=>f(__SR)}};AA_SRL=0;aaSrcLoad(()=>{__N++})`);
 T(ctx.__P.length===1&&fs.existsSync(path.join(ROOT,'data',ctx.__P[0]))&&run('!!AA_SRC')&&ctx.__N===1,'來源分級：讀的是 data/sources.json，讀到後通知重畫');
 run(`__N=0;__R=aaRender;aaRender=()=>{__N++};__D=document;__E={tagName:'INPUT'};__B={contains:x=>x===__E};document={activeElement:__E,getElementById:()=>__B};aaSrcDone()`);const n1=ctx.__N;run(`document={activeElement:null,getElementById:()=>__B};aaSrcDone();document=__D;aaRender=__R;AA_SRC=null`);T(n1===0&&ctx.__N===1,'來源分級：正在打字時不重畫')}
if(bad){console.log(`\n${bad} 項不一致。刻意改了文字並確認正確後：node tools/test/ai-text-test.mjs --update`);process.exit(1)}
