// 新資金規則（2027-01-01）：買進要有論點、暫停新買進、不歸類成績、目標價照策略、相關提醒、90% 提醒
//   node tools/test/newbuy-test.mjs　（代號用 2330、2454、0050；數字都是虛構的）
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),D=path.join(ROOT,'tools/test/ai');
const TODAY='2027-01-20';
const files=[...fs.readFileSync(path.join(ROOT,'index.html'),'utf8').matchAll(/<script src="((?:data|js)\/[^"?]+)/g)].map(m=>m[1]).filter(f=>!/main\.js|back\.js|theme\.js|icons\.js|tip\.js|cloud\.js|month\.js/.test(f));
let src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`let TODAY='${TODAY}';`);
if(!src.includes(`let TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
const el=()=>new Proxy(function(){},{get:(t,k)=>k==='style'||k==='dataset'||k==='classList'?new Proxy({},{get:()=>()=>{}}):k==='value'||k==='innerHTML'||k==='textContent'?'':k==='children'||k==='options'?[]:k===Symbol.toPrimitive?()=>'':el(),set:()=>true,apply:()=>el()});
class FD extends Date{constructor(...a){a.length?super(...a):super(FD.now())}static now(){return Date.parse(TODAY+'T12:00:00Z')}}
const H=[];   // 表單打字的處理
const ctx=vm.createContext({console,Math,JSON,Intl,Promise,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,document:new Proxy({},{get:(t,k)=>k==='querySelectorAll'||k==='getElementsByClassName'?()=>[]:k==='getElementById'||k==='querySelector'?()=>el():k==='addEventListener'?(n,f)=>{if(n==='input')H.push(f)}:el()}),
 localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{userAgent:''},location:{href:'',protocol:'file:',search:''},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),indexedDB:{open(){return{}}},fetch:async()=>({ok:false,json:async()=>({}),text:async()=>''}),requestAnimationFrame:()=>0,getComputedStyle:()=>({getPropertyValue:()=>''}),confirm:()=>true,alert(){},Blob:class{},URL:{createObjectURL:()=>''},TextEncoder,TextDecoder,Date:FD});
ctx.window=ctx;ctx.globalThis=ctx;ctx.AS_HOUR=20;ctx.__ASK=[];ctx.__ANS='';ctx.prompt=q=>{ctx.__ASK.push(q);return ctx.__ANS};ctx.tipI=()=>'';
vm.runInContext(src,ctx,{filename:'app.js'});const run=c=>vm.runInContext(c,ctx),J=c=>JSON.parse(run(`JSON.stringify(${c})`)??'null');
ctx.__S=JSON.parse(fs.readFileSync(path.join(D,'settings.json'),'utf8'));
let bad=0;const T=(c,m)=>{console.log(`${c?'✓':'✗'} ${m}`);if(!c)bad++},ask=a=>{ctx.__ASK=[];ctx.__ANS=a};
run(`S=migrate(__S).o;stSync(S);__TO=[];__OV='';for(const k of['upd','stBuild','renderTrades','save','asCalc','pxApply'])try{eval(k+'=()=>{}')}catch(e){}toast=t=>{__TO.push(t)};asOvOpen=h=>{__OV=h};window.asStock=(c,a)=>{__ST=c};window.asClose=()=>{};asCur=null;rpSave=async()=>{}`);
// 一個策略 S01（預設停損 20%）、2330 現價 80、2454 現價 120、0050 一直 50
const reset=(o={})=>run(`(()=>{const o=${JSON.stringify(o)};S.strategies=[Object.assign({id:'S01',name:'測試',ver:1,on:1,stopPct:20,riskPct:2,stressP:20,entry:'',screen:'',exit:'1. 停利：回到前高，賣出一半\\n2. 停損：跌破均價 −20%'},o.st||{}),{id:'S02',name:'另一個',ver:1,on:1,stopPct:20,riskPct:2,exit:''}];
 S.trades=o.tr||[];S.init=o.init||[];S.theses=(o.th||[]).map(t=>Object.assign(stNewThesis(S,{code:t.code,sid:t.sid,status:t.status||'hold'}),t));S.thLog=[];S.events=[];S.watch=[];S.use=o.use;S.px={2330:80,2454:120,'0050':50};S.pxd={2330:TODAY,2454:TODAY,'0050':TODAY};S.pxa={};
 for(const d in PXH)delete PXH[d];for(const d of['2026-12-01','2027-01-04','2027-01-18',TODAY])PXH[d]={'0050':50,2330:d==TODAY?80:100,2454:d==TODAY?120:100};if(S.dd)PXH[S.dd]={'0050':50,2330:100,2454:100};
 CK={d:TODAY,dC:TODAY,f:['c','hi250','m20'],s:{2330:[80,150,90],2454:[120,110,100]},mkt:{taiex:{c:95,hi250:100}}};for(const k in CKM)delete CKM[k];__TO=[];AT=null;ST_RG=null})()`);
const buy=(o={})=>Object.assign({i:null,k:'buy',dt:TODAY,c:'2330',cOk:1,ac:'a',q:'10',px:'80',rs:'',note:'',sid:'',why:'',stop:'',fol:'1',met:[]},o),j=JSON.stringify;
const tr=(id,c,dt,px,q,th='',k='buy')=>({id,dt,ac:'a',k,n:c,q:String(q),px:String(px),fee:'0',tax:'0',thesisId:th});
const save=(o,a)=>{ask(a);run(`AT=${j(buy(o))};__N=S.trades.length;asTradeSave()`);return[ctx.__ASK.length,run('S.trades.length-__N')]};

// ---- 1) 買進要有論點
reset();const need=o=>run(`nbNeed(${j(buy(o))})`);
T(need()===true&&/先選一個策略/.test(run(`asTradeErr(${j(buy())})`)),'今天買、沒有論點：要先選');
T([{dt:'2026-12-31'},{dt:'2027-01-05'},{ac:'p'},{k:'sell'},{i:0},{c:''}].every(o=>need(o)===false),'規則開始以前的、兩週以前補記的、被動、賣出、修改舊交易都不擋');
T(run(`asTradeErr(${j(buy({sid:'S01'}))})`)===''&&/先選一個策略/.test(run(`asTradeErr(${j(buy({sid:'S99'}))})`)),'選了策略就可以；策略不存在不行');
reset({th:[{id:'T001',code:'2330',sid:'S01',stop:70}],tr:[tr('a','2330','2026-12-01',100,10,'T001')]});T(need()===false,'已經有論點：照常加碼');
reset({use:{loan:1,strat:0}});T(need()===false&&run(`asTradeErr(${j(buy())})`)==='','關掉策略頁的人不用論點');
reset();{const e=o=>run(`asTradeErr(${j(buy(Object.assign({sid:'U',rev:'2027-04-20',ustop:'70'},o)))})`);
 T(e({})===''&&/停損價/.test(e({ustop:''}))&&/低於成交價/.test(e({ustop:'80'}))&&/停損價/.test(e({ustop:'',stop:'70'}))&&/重新評估日/.test(e({rev:''}))&&/重新評估日/.test(e({rev:TODAY})),'不歸類：停損要填、要低於成交價，重新評估日要在今天之後');}

// ---- 2) 記買進時建立不歸類論點：原本沒有論點的交易和期初持股一起歸入
reset({tr:[tr('a','2330','2026-12-01',100,10),tr('b','2454','2026-12-01',100,10)],init:[{n:'2330',ac:'a',q:5,px:90}]});
T(j(save({sid:'U',rev:'2027-04-20',ustop:'70',why:'新產品'},''))==='[0,1]','有寫為什麼買：不問，直接存');
{const t=J('S.theses[0]');T(t.sid==='U'&&t.stop===70&&t.reviewD==='2027-04-20'&&t.why==='新產品'&&t.status==='hold'&&+t.useInit===(run('hasInit(S)')?1:0),'論點帶入停損、重新評估日、理由、期初持股');
 T(J('S.trades').filter(x=>x.n==='2330').every(x=>x.thesisId===t.id)&&J('S.trades').find(x=>x.n==='2454').thesisId===''&&J('S.trades')[2].rs==='new','同一檔沒有論點的交易一起歸入，別檔不動');
 T(run(`num(stThesis(S,'${t.id}').stop)`)===70&&!/停損/.test(run('__TO.join()')),'停損照填的，不重算');}
reset();T(j(save({sid:'U',rev:'2027-04-20',ustop:'70'},'跟單'))==='[1,1]'&&/為什麼買/.test(ctx.__ASK[0])&&run('S.trades[0].note')==='跟單','沒寫為什麼買：照舊問一句');

// ---- 3) 暫停新買進：只提醒新的一檔
reset({st:{pz:1}});T(j(save({sid:'S01'},'還是想買'))==='[1,1]'&&/S01 目前暫停新買進/.test(ctx.__ASK[0])&&run('S.trades[0].note')==='暫停新買進時買的：還是想買'&&run('S.theses[0].sid')==='S01','暫停的策略：存之前問一句，備註寫明');
T(run('S.theses[0].status')==='hold'&&run(`nbAskQ(${j(buy())})`)==='','買進之後變成持有，再加碼就不問');
reset({st:{pz:1}});T(j(save({sid:'S01'},null))==='[1,0]'&&run('S.theses.length')===0,'按取消：沒有存、沒有建論點');
T(j(save({sid:'S02'},''))==='[0,1]','沒有暫停的策略不問');
reset({st:{pz:1},th:[{id:'T001',code:'2330',sid:'S01',status:'plan',why:'x'}]});T(/暫停新買進/.test(run(`nbWhy(${j(buy())})`)),'規劃中的論點第一次買：也提醒');
reset({st:{pz:1},th:[{id:'T001',code:'2330',sid:'S01',stop:70}],tr:[tr('a','2330','2026-12-01',100,10,'T001')]});T(run(`nbWhy(${j(buy())})`)==='','已經持有的照計畫分批：不提醒');
T(run('stDirty(Object.assign({},S.strategies[0],{hist:[{snap:stSnapOf(S.strategies[0])}]}))')===false,'勾暫停不算改策略，不用升版本');
{reset({st:{pz:1}});run(`CK.s['2330']=[80,150,90];__st=S.strategies[0]`);const h=run(`evCard('2330',__st)`),s=run(`(()=>{delete __st.pz;return evCard('2330',__st)})()`);T(/先不買/.test(h)&&/<button onclick[^>]*>＋記交易（第 1 批/.test(h)&&/可以買/.test(s)&&/<button class=pri onclick[^>]*>＋記交易（第 1 批/.test(s),'評估卡：條件符合也寫「先不買」，記交易按鈕還在但不是主要按鈕；取消暫停後恢復');
 T(run(`(()=>{S.strategies[0].pz=1;const a=bsStrat(S);delete S.strategies[0].pz;const b=bsStrat(S);return /暫停新買進/.test(a)&&!/暫停/.test(b)&&a.split('\\n').filter(x=>!/暫停/.test(x)).join('\\n')===b})()`)===true,'上傳給晨報的策略檔多一行，其他不變');}

// ---- 4) 不歸類的成績：和同樣的錢買 0050 比；落後 15 個百分點提醒
reset({th:[{id:'T001',code:'2330',sid:'U',stop:60,reviewD:'2027-04-01'},{id:'T002',code:'2454',sid:'S01',stop:60}],tr:[tr('a','2330','2026-12-01',100,10,'T001'),tr('b','2454','2026-12-01',100,10,'T002')]});
{const z=J('nbScore(S)');T(z.n===1&&Math.abs(z.ret+20)<0.01&&Math.abs(z.ex+20)<0.01&&z.over===true,'100 買現在 80、0050 沒動：落後 20 個百分點，只算不歸類的');T(/落後 20\.0 個百分點/.test(run('nbScoreHtml(1)'))&&/先暫停不歸類/.test(run('nbScoreHtml(1)'))&&/落後同金流/.test(run(`nbWhy(${j(buy({c:'2317',sid:'U'}))})`)),'寫出落後多少，買不歸類時提醒');}
run(`S.px[2330]=90`);T(run('nbScore(S).over')===false&&run(`nbWhy(${j(buy({c:'2317',sid:'U'}))})`)==='','落後 10 個百分點：不提醒');
run(`S.trades.push(${j(tr('c','2454','2026-12-01',100,10))})`);T(run('nbScore(S).n')===2&&Math.abs(run('nbScore(S).ex')-5)<0.01,'沒有論點的買進也算（−10% 和 +20% 平均）');
run(`S.trades.push(${j(tr('d','2317','2027-01-19',100,10))})`);T(run('nbScore(S).skip')===1&&/1 檔缺價格/.test(run('nbScoreTxt(nbScore(S))')),'缺價格的先不算，寫明幾檔');

// ---- 5) 目標價：有策略的照規則算，不歸類才手填
reset({th:[{id:'T001',code:'2454',sid:'S01',stop:60,tgtPx:100},{id:'T002',code:'2330',sid:'U',stop:60,tgtPx:75,reviewD:'2027-04-01'}],tr:[tr('a','2454','2026-12-01',100,10,'T001'),tr('b','2330','2026-12-01',100,10,'T002')]});
T(j(J(`stAlerts(S).filter(a=>a.k=='tgt').map(a=>a.th)`))==='["T002"]','以前手填的目標價不再提醒；不歸類的照舊');
run(`CK.s['2454']=[120,160,100];for(const k in CKM)delete CKM[k];S.theses[0].hi0=160`);T(/160（回到前高）/.test(run('nbTgTxt(S.theses[0])'))&&/以前手填的 100 不再用/.test(run(`nbTgHtml(S.theses[0],'INP')`))&&!/INP/.test(run(`nbTgHtml(S.theses[0],'INP')`))&&/INP/.test(run(`nbTgHtml(S.theses[1],'INP')`)),'顯示策略算的價位，不能手填；不歸類可以填');
T(!/目標價/.test(run(`bsBuild(S,()=>'').body.split('### 2454')[1].split('###')[0]`))&&/目標價：75/.test(run(`bsBuild(S,()=>'').body`)),'上傳晨報：只有不歸類的帶手填目標價');

// ---- 6) 從別的地方記的、沒有論點的買進：列進提醒
reset({tr:[tr('a','2330','2027-01-18',90,10),tr('b','2454','2026-12-01',100,10),tr('c','2317','2027-01-18',100,10),tr('d','2317','2027-01-19',100,10,'','sell')]});
T(j(J(`stAlerts(S).filter(a=>a.k=='noth').map(a=>a.c)`))==='["2330"]','只列規則開始以後買、還持有的；更早的、賣光的不列');
T(/建論點/.test(run(`asAlRow(stAlerts(S).find(a=>a.k=='noth'))`)),'提醒有「建論點」按鈕');
run(`nbUOpen('2330');NBU.stop='70';nbUGo()`);T(run('S.theses.length')===1&&run('S.theses[0].stop')===70&&run('S.theses[0].reviewD')==='2027-04-20'&&run('S.trades[0].thesisId')===run('S.theses[0].id')&&J(`stAlerts(S).filter(a=>a.k=='noth')`).length===0,'個股頁按不歸類：先填停損才建立，建好就不再提醒');
run(`nbUOpen('2454');nbUGo()`);T(run('S.theses.length')===1&&/停損價/.test(run('__TO.join()')),'沒填停損不建立');

// ---- 7) 相關
{const r=(a,b)=>run(`nbR(${j(a)},${j(b)})`);T(Math.abs(r([1,2,3],[2,4,6])-1)<1e-9&&Math.abs(r([1,2,3],[3,2,1])+1)<1e-9&&r([1,1,1],[1,2,3])===null,'相關係數：同向 1、反向 −1、沒有變化算不出來');
 // 70 個交易日：2454 每天漲跌和 2330 一樣，2317 相反，3008 只有 20 天資料
 reset({th:[],tr:[tr('a','2330','2026-12-01',100,10),tr('b','2317','2026-12-01',100,10),tr('c','3008','2026-12-01',100,10),tr('d','2454','2026-12-01',100,10)]});
 run(`(()=>{const D={};let a=100,b=50,c=100;for(let i=0;i<70;i++){const d=new Date(Date.UTC(2026,9,1+i)).toISOString().slice(0,10),r=((i*7)%5-2)/100;a*=1+r;b*=1+r;c*=1-r;D[d]={2330:a,2454:b,2317:c};if(i>=50)D[d][3008]=a}NB_PX={K:new Set(['2330','2454','2317','3008']),D}})()`);
 const z=J(`nbCor('2454')`);T(z.n===2&&Math.abs(z.avg)<0.01&&z.top[0]==='2330'&&Math.abs(z.top[1]-1)<1e-6&&j(z.less)==='["3008"]','平均、最像哪一檔、自己不算、資料不夠的另外列');
 T(run(`nbCor('2412')`)===null&&run(`nbCorHtml('2412')`)==='','還沒讀到的不顯示');
 run(`S.trades=S.trades.filter(x=>x.n=='2330'||x.n=='2454')`);T(/⚠️/.test(run(`nbCorHtml('2454')`))&&/平均 1\.00/.test(run(`nbCorHtml('2454')`)),'平均超過 0.7 提醒');
 // 分割不能當成大跌：2330 在第 40 天 1 拆 2
 run(`ADJ=Object.assign({},ADJ||{});__f=ckAdjF;__ds=Object.keys(NB_PX.D).sort();for(const d of __ds.slice(40))NB_PX.D[d][2330]/=2;ckAdjF=(c,d)=>c=='2330'&&d<__ds[40]?0.5:1`);T(Math.abs(run(`nbCor('2454').avg`)-1)<1e-6,'分割、減資用還原價');run('ckAdjF=__f');}

// ---- 8) 壓力虧損 90% 才提醒，超過 100% 照舊不能買
{const g=(a,b)=>{run(`asHeatCap=()=>({tot:${a},cap:${b},L:{used:0}});ST_RG=null`);return J(`stRiskGate(S,'S01')`)};run('__h=asHeatCap');T(!g(85,100).warn&&/接近風險上限/.test(g(90,100).warn)&&!g(90,100).block&&/超過風險上限/.test(g(101,100).block),'85% 不提醒、90% 提醒、101% 擋下');run('asHeatCap=__h;ST_RG=null');}

// ---- 9) AI 匯入、一次記好幾筆
reset();{const P=o=>J(`(()=>{const P=aiPlan(Object.assign({format:'投資帳本 v1',ai:'測試'},${j(o)}));return{tr:P.tr.map(t=>[t.err.length,t.err.join()]),th:P.th.map(t=>[t.tgt,t.info.join()])}})()`),b=(code,date,x={})=>Object.assign({code,date,side:'買進',qty:10,price:80,acct:'主動'},x);
 const a=P({trades:[b('2330',TODAY),b('2330','2026-12-01'),b('0050',TODAY,{acct:'被動'})]});T(a.tr[0][0]===1&&/還沒有論點/.test(a.tr[0][1])&&a.tr[1][0]===0&&a.tr[2][0]===0,'匯入最近的主動買進沒有論點：不能匯入，寫怎麼做；以前的、被動的照舊');
 const c=P({trades:[b('2330',TODAY)],theses:[{code:'2330',strategy:'S01',why:'x',target:150}]});T(c.tr[0][0]===0&&c.th[0][0]===null&&/目標價照策略規則算/.test(c.th[0][1]),'同一份附了論點就可以；AI 給的目標價不採用');}
{reset();run(`QT.rows=[{k:'buy',c:'2330'},{k:'buy',c:'2454'}].map(o=>Object.assign({on:null,err:[],warn:[],info:[],need:[],q:1,px:80,dt:TODAY,rs:'',src:'',mk:'tw',ac:'a'},o));QT.list=1;qtList()`);
 T(run('qtSel().length')===0&&/選策略，單獨記/.test(run('__OV')),'一次記好幾筆：沒有論點的買進不能直接記');
 T(run('qtSel().length')===0,'沒有可以一起記的');run(`qtSolo(0);AT.sid='S01';AT.stop='64'`);ask('');run('asTradeSave()');T(run('S.theses.length')===1&&run('QT.rows[0].done')===1&&run('QT.rows[1].done')===undefined&&run('QT.list')===1&&/一次記好幾筆/.test(run('__OV')),'單獨記好一筆後回到清單，標成已記');
 run('qtSolo(1);asBack()');T(run('QT.rows.length')===2&&!run('QT.rows[1].done')&&run('AT')===null&&run('S.trades.length')===1,'取消也回到清單，沒有記');
 run(`__ST='';asTradeOpen({k:'buy',c:'2330',ac:'a'});asBack()`);T(run('QT.rows')===null,'之後另外記一筆，不會跳回舊清單');}

{reset({st:{pz:1},th:[{id:'T001',code:'2330',sid:'S01',status:'plan',why:'x',stop:60}]});run(`QT={rows:[{k:'buy',c:'2330',on:1,err:[],warn:[],info:[],need:[],q:1,px:80,dt:TODAY,rs:'',src:'',mk:'tw',ac:'a',note:'跌深'}],list:1,txt:'',msg:''}`);run('qtList()');const w=/S01 目前暫停新買進/.test(run('__OV'));await run('qtSave()');T(w&&run('S.trades[0].note')==='暫停新買進時買的：跌深','一次記好幾筆：暫停中的提醒、備註寫明');}
{reset();run('S.outlook={}');const r=J(`ckEval('2330','法人預估明年 EPS 年增 ≥ 15%（前瞻資料）',S.strategies[0])`);T(r&&r.v!==true&&/不算過關/.test(r.why||r.miss||'')&&/還沒有驗證/.test(r.why||r.miss||''),'沒有法人預估：不算過關，寫替代做法還沒驗證');}
{reset({st:{pz:1}});run(`S.watch=[{c:'2330',sid:'S01',d:TODAY,px0:80}];WLC={k:'',L:[]}`);const a=run('wlHtml()');run('delete S.strategies[0].pz');T(/暫停新買進/.test(a)&&!/可以準備買/.test(a)&&/可以準備買/.test(run(`WLC={k:'',L:[]};wlHtml()`)),'觀察名單：暫停的不算「可以準備買」');}
{reset({tr:[tr('a','2330','2026-12-01',100,10)]});let miss=1;ctx.pxMonth0=run('pxMonth');run(`pxMonth=async m=>m=='2026-11'&&__miss?null:{codes:['2330','2454'],d:{[m+'-05']:[1,1],[m+'-06']:[2,2]}};__miss=1;NB_PX={K:new Set(),D:{}};NB_F={}`);await run(`nbLoad(['2454'])`);const a=run('nbCor("2454")'),b=run(`nbHas('2454')`),h=run(`nbCorHtml('2454')`),n=await run(`nbLoad(['2454'])`);T(a===null&&b===false&&/讀不到歷史股價/.test(h)&&n===0,'歷史股價少一個月：不算、寫明，5 分鐘內不重讀');
 run('__miss=0;NB_F={}');T(await run(`nbLoad(['2454'])`)===1&&run(`nbHas('2454')`)===true&&await run(`nbLoad(['2454'])`)===0,'讀齊了才算，不重讀');run('pxMonth=pxMonth0');}

// ---- 10) 獨立審查找到的（2027-01-01）
const rows=L=>run(`QT={rows:${j(L)}.map(o=>Object.assign({on:null,err:[],warn:[],info:[],need:[],q:1,px:80,dt:TODAY,rs:'',src:'',mk:'tw',ac:'a',k:'buy'},o)),list:1,txt:'',msg:''};qtList()`);
{reset({th:[{id:'T001',code:'2330',sid:'S01',stop:70}],tr:[tr('a','2330','2026-12-01',100,10,'T001')]});rows([{k:'sell',c:'2330'},{c:'2454'},{c:'2454',q:2}]);await run('qtSave()');
 T(run('S.trades.length')===2&&run('QT.rows&&QT.rows.length')===3&&run('QT.rows.filter(r=>!r.done).length')===2&&/還有 2 筆要先選策略/.test(run('__TO.join()')),'一次記好幾筆：記好能記的，沒有論點的買進留在清單並提醒');
 run(`qtSolo(1);AT.c='2317';AT.cOk=1;AT.sid='S01';AT.stop='64'`);ask('');run('asTradeSave()');T(run('QT.rows[1].done')===undefined&&run('QT.list')===1,'單獨記時改成別的代號：原本那筆不標成已記');}
{const d=run('S.dd');reset({init:[{n:'2330',ac:'a',q:100,px:100}]});if(run('hasInit(S)')){const a=run('nbScore(S).ex');run(`nbUOpen('2330');NBU.stop='60';nbUGo()`);const t=J('S.theses[0]');T(+t.useInit===1&&a<-15&&Math.abs(run('nbScore(S).ex')-a)<0.01,'撥款前的持股補建不歸類論點：成績不重新起算，之前的落後還在');
  // 期初持股歸在舊論點、賣光後再買回：不再算進新論點
  reset({init:[{n:'2330',ac:'a',q:100,px:100}],th:[{id:'T001',code:'2330',sid:'S01',status:'exit',useInit:1,exit:{date:'2027-01-04',reason:'stop'}}],tr:[tr('a','2330','2027-01-04',100,100,'T001','sell')]});
  save({sid:'U',rev:'2027-04-20',ustop:'70',why:'x'},'');const n=J('S.theses[1]');T(+n.useInit===0&&run('stPerf(S,S.theses[1]).q')===10,'期初持股賣光後再買回：新論點只有這次買的股數');
  run(`S.theses.pop();S.trades[1].thesisId='';asNewTh('2330','S01')`);T(run('stPerf(S,S.theses[1]).q')===10,'個股頁建論點也一樣');
  // 賣出記錯、刪掉：舊論點停在已出場，但期初持股還在，重建論點要算進來
  reset({init:[{n:'2330',ac:'a',q:100,px:100}],th:[{id:'T001',code:'2330',sid:'S01',status:'exit',useInit:1,exit:{date:'2027-01-04',reason:'stop'}}]});run(`asNewTh('2330','S01')`);T(run('stPerf(S,S.theses[1]).q')===100&&run('S.theses[1].status')==='hold','賣出記錯刪掉後重建論點：期初持股照算');}else T(false,'測試設定檔要有期初持股'+d);}
{reset({st:{pz:1}});const b={code:'2330',date:TODAY,side:'買進',qty:10,price:80,acct:'主動'},go=(o,f='')=>J(`(()=>{const P=AIP=aiPlan(Object.assign({format:'投資帳本 v1',ai:'測試'},${j(o)}));${f};const w=P.tr.map(t=>t.warn.join()),e=P.tr.map(t=>t.err.join()),on=P.tr.map(t=>t.on),h=P.th.map(t=>t.on);aiApplyTo(P);return{w,e,on,h,n:S.trades.length,note:S.trades.map(x=>x.note),th:S.trades.map(x=>x.thesisId)}})()`),th={code:'2330',strategy:'S01',why:'x'};
 let r=go({trades:[b],theses:[th]},'P.th[0].on=0');T(r.n===0,'匯入：論點沒勾，買進也不會記');
 r=go({trades:[b],theses:[th]},`P.th[0].on=0;nbImpTog(P,'h',0)`);T(r.on[0]===0&&r.n===0,'預覽裡取消論點，買進一起取消');
 r=go({trades:[b],theses:[th]},`P.th[0].on=0;P.tr[0].on=0;P.tr[0].on=1;nbImpTog(P,'t',0)`);T(r.h[0]===1&&r.n===1&&r.th[0]!=='','勾買進，論點一起勾');
 T(/S01 目前暫停新買進/.test(r.w[0])&&/^暫停新買進時買的/.test(r.note[0]),'匯入暫停中的策略：預覽提醒、備註寫明');
 reset();r=go({trades:[b],theses:[{code:'2330',strategy:'S99',why:'x'}]});T(r.n===0&&/論點有錯/.test(r.e[0]),'論點有錯：買進不能匯入');
 reset({th:[{id:'T001',code:'2330',sid:'S01',stop:60}],tr:[tr('a','2330','2026-12-01',100,10,'T001')]});r=go({trades:[b],theses:[{code:'2330',strategy:'S02',why:'x'}]},'P.th[0].on=0');T(r.n===2&&r.th[1]==='T001','已經有論點、回覆附的論點沒勾：加碼歸到原本的論點');
 reset({th:[{id:'T001',code:'2330',sid:'',status:'plan'},{id:'T002',code:'2454',sid:'U',status:'plan'}]});r=go({trades:[b,Object.assign({},b,{code:'2454',price:120})]});T(r.n===0&&/還沒選策略/.test(r.e[0])&&/停損價和重新評估日/.test(r.e[1]),'規劃中缺資料的論點：匯入也要先補齊');}
{reset({th:[{id:'T001',code:'2330',sid:'',status:'plan'},{id:'T002',code:'2454',sid:'U',status:'plan'}]});const e=c=>run(`asTradeErr(${j(buy({c}))})`);T(/還沒選策略/.test(e('2330'))&&/停損價和重新評估日/.test(e('2454')),'規劃中的論點沒選策略、不歸類沒填停損和重新評估日：先補齊');
 run(`S.theses[1].stop=100;S.theses[1].reviewD='2027-04-01'`);T(e('2454')==='','補齊就可以記');}
{reset();run(`AT=${j(buy({sid:'U',ustop:'70',rev:'2027-04-20'}))};asAtSet('sid','S01');asPrev();asAtSet('sid','U')`);T(run('AT.ustop')==='70'&&run('AT.stop')!=='70','不歸類和策略來回切換：填好的停損還在');run(`asAtPick('2454')`);T(run('AT.ustop')==='','換代號：停損清掉');
 const type=(f,v)=>H.forEach(h=>{try{h({target:{dataset:{at:f},value:v}})}catch(e){}});type('ustop','66');T(run('AT.ustop')==='66','表單打字有進來');type('c','2454');T(run('AT.ustop')==='66','代號沒變：停損留著');type('c','2317');T(run('AT.c')==='2317'&&run('AT.ustop')==='','打字換代號：停損也清掉');}
{const h=u=>{reset(u?{use:{loan:1,strat:0}}:{});return run(`(()=>{let H='';const g=$;AT=${j(buy())};const e={set innerHTML(v){H=v},get innerHTML(){return H}};document.__at=e;return nbOff()+'|'+nbNeed(AT)})()`)};T(h(1)==='true|false'&&h(0)==='false|true','關掉策略頁：照原本的方式記');}

console.log(bad?`\n${bad} 項失敗`:'\n全部通過');process.exit(bad?1:0);
