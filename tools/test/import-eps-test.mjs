// 匯入前瞻資料：哪些 EPS 預估算「有疑點、預設不勾」（數字全部虛構）
//   node tools/test/import-eps-test.mjs
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),TODAY='2026-12-20';
const files=['data/stocks.js','js/engine.js','js/ui.js','js/strategy-engine.js','js/thlog.js','js/asset-engine.js','js/prices.js','js/check.js','js/newbuy.js','js/outlook.js','js/strategy-ui.js','js/asset-ui.js','js/eval.js','js/ai-import.js','js/ai-ask.js'];
const src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
const el=()=>new Proxy(function(){},{get:(t,k)=>k==='style'||k==='dataset'||k==='classList'?new Proxy({},{get:()=>()=>{}}):k==='value'||k==='innerHTML'||k==='textContent'?'':k==='children'||k==='options'?[]:k===Symbol.toPrimitive?()=>'':el(),set:()=>true,apply:()=>el()});
const ctx=vm.createContext({console,Math,JSON,Date,Intl,Promise,setTimeout:()=>0,clearTimeout(){},document:new Proxy({},{get:(t,k)=>k==='querySelectorAll'||k==='getElementsByClassName'?()=>[]:k==='getElementById'||k==='querySelector'?()=>el():k==='createElement'?()=>el():el()}),
 localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{userAgent:''},location:{href:'',protocol:'file:',search:''},addEventListener(){},matchMedia:()=>({matches:false}),indexedDB:{open(){return{}}},fetch:async()=>({ok:false,json:async()=>({})}),alert(){},confirm:()=>true,prompt:()=>''});
ctx.window=ctx;ctx.globalThis=ctx;ctx.AS_HOUR=20;vm.runInContext(src,ctx,{filename:'app.js'});const run=c=>vm.runInContext(c,ctx);
ctx.__S=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/test/ai/settings.json'),'utf8'));ctx.__CK=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/test/ai/chk.json'),'utf8'));
run(`S=migrate(__S).o;CK=__CK;for(const k in CKM)delete CKM[k];stSync(S);`);
const e=(year,eps,date,src)=>({year,eps,date,src}),z=(y,v,d,src)=>({y,v,d,src});let bad=0;
function t(name,have,add,want){ctx.__h=have;ctx.__a=add;run(`S.outlook={'2330':{eps:__h}};__it=aiPlan({format:'投資帳本 v1',ai:'T',q:'fill',outlook:[{code:'2330',eps:__a}]}).ol[0]`);
 const it=ctx.__it,sus=(it.sus||[]).join('、'),info=it.info.join('、'),ok=!!it.on===want.on&&(!want.sus||want.sus.test(sus))&&(!want.info||want.info.test(info))&&(!want.noInfo||!want.noInfo.test(info));
 if(!ok)bad++;console.log(`${ok?'✓':'✗'} ${name}${ok?'':`\n   on=${it.on}｜疑點：${sus}｜說明：${info}`}`)}
const FS='FactSet 分析師中位數（鉅亨網）';
t('同一次匯入帶新舊兩筆：舊的是比較基準，照樣勾',[],[e(2027,17,'2026-12-16','甲投顧（報告摘要）'),e(2027,20,'2026-08-03','甲投顧（報告摘要）')],{on:true,info:/比較基準.*20 → 17.*-15%/});
t('較新的一筆已經在 App 裡：只補舊的也照樣勾',[z(2027,70,'2026-10-30',FS)],[e(2027,50,'2026-08-28','FactSet 中位數')],{on:true,info:/比較基準.*\+40%/});
t('較新的一筆是別家機構：不是比較基準',[z(2027,70,'2026-12-10','乙投顧')],[e(2027,70,'2026-08-28','甲投顧')],{on:false,sus:/超過 45 天/});
t('較新的一筆是別的年度：不是比較基準',[z(2026,70,'2026-12-10','甲投顧')],[e(2027,70,'2026-08-28','甲投顧')],{on:false,sus:/超過 45 天/});
t('最新一筆超過 45 天：仍然是疑點',[],[e(2027,70,'2026-10-20',FS)],{on:false,sus:/超過 45 天/});
t('超過 45 天，但 App 已有同一份報告的其他年度：照樣勾',[z(2027,70,'2026-10-30',FS)],[e(2028,85,'2026-10-30',FS)],{on:true,info:/同一份報告/});
t('和同一來源上一筆差超過 15%：疑點',[z(2027,50,'2026-10-30','甲投顧')],[e(2027,60,'2026-12-16','甲投顧')],{on:false,sus:/同一來源上一筆 50.*\+20%/});
t('同一天、同一來源、數字差很多：疑點',[z(2027,50,'2026-12-16','甲投顧')],[e(2027,80,'2026-12-16','甲投顧')],{on:false,sus:/同一來源上一筆/});
t('和別家機構差超過 15%：只供參考，照樣勾',[z(2027,50,'2026-12-01',FS)],[e(2027,60,'2026-12-16','甲投顧')],{on:true,info:/來源不同，只供參考/});
t('差距在 15% 以內：沒有說明也沒有疑點',[z(2027,50,'2026-12-01',FS)],[e(2027,52,'2026-12-16','甲投顧')],{on:true,noInfo:/./});
t('沒寫機構：疑點，舊的也不能當比較基準',[],[e(2027,50,'2026-12-16',''),e(2027,50,'2026-08-03','')],{on:false,sus:/沒有寫明機構.*超過 45 天/});
t('較新的一筆日期在未來：不能當成較新的',[],[e(2027,50,'2027-06-01','甲投顧'),e(2027,50,'2026-08-03','甲投顧')],{on:false,sus:/2026-08-03 的（超過 45 天）/});
// 股票分割：分割前的預估先換算再比
run(`CK=JSON.parse(JSON.stringify(__CK));for(const k in CKM)delete CKM[k];ckAdjF=(c,d)=>c=='2330'&&d<'2026-11-15'?1/3:1`);
t('分割前後換算後差不多：不是疑點',[z(2027,150,'2026-10-30','甲投顧')],[e(2027,51,'2026-12-16','甲投顧')],{on:true});
console.log(bad?`✗ ${bad} 項不符`:'全部通過');process.exit(bad?1:0);
