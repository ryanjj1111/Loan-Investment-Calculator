// 配息自動記帳（js/div-auto.js）：代號、股數、金額都是虛構的
//   node tools/test/div-test.mjs
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),D=path.join(ROOT,'tools/test/ai'),CAL=JSON.parse(fs.readFileSync(path.join(ROOT,'data/mkt/holidays.json'),'utf8'));
const files=[...fs.readFileSync(path.join(ROOT,'index.html'),'utf8').matchAll(/<script src="((?:data|js)\/[^"?]+)/g)].map(m=>m[1]).filter(f=>!/main\.js|back\.js|theme\.js|icons\.js|tip\.js|cloud\.js|brief-sync\.js/.test(f));
const RAW=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const FILES={};
function app(TODAY){const src=RAW.replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`var TODAY='${TODAY}';`);if(!src.includes(`var TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
 const el=()=>new Proxy(function(){},{get:(t,k)=>k==='style'||k==='dataset'||k==='classList'?new Proxy({},{get:()=>()=>{}}):k==='value'||k==='innerHTML'||k==='textContent'?'':k==='children'||k==='options'?[]:k===Symbol.toPrimitive?()=>'':el(),set:()=>true,apply:()=>el()});
 const LS={},TM=[],DOM={busy:'BODY',ov:{style:{display:'none'}},b:{dataset:{},innerHTML:'',scrollTop:0}};const ctx=vm.createContext({console,Math,JSON,Date,Intl,Promise,setTimeout:(f,ms)=>{TM.push({f,ms});return TM.length},clearTimeout(i){if(TM[i-1])TM[i-1].f=null},setInterval:()=>0,document:new Proxy({},{get:(t,k)=>k==='activeElement'?{tagName:DOM.busy}:k==='querySelectorAll'||k==='getElementsByClassName'?()=>[]:k==='getElementById'?id=>id=='asOv'?DOM.ov:id=='asOvB'?DOM.b:el():k==='querySelector'?()=>el():k==='addEventListener'?()=>{}:el()}),
  localStorage:{getItem:k=>LS[k]??null,setItem(k,v){LS[k]=String(v)},removeItem(k){delete LS[k]}},navigator:{userAgent:''},location:{href:'',protocol:'https:',search:''},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),indexedDB:{open(){return{}}},fetch:async u=>{const k=Object.keys(FILES).find(k=>String(u).includes(k));return{ok:!!k,json:async()=>JSON.parse(JSON.stringify(FILES[k])),text:async()=>''}},requestAnimationFrame:()=>0,getComputedStyle:()=>({getPropertyValue:()=>''}),alert(){},confirm:()=>true,ResizeObserver:class{observe(){}},IntersectionObserver:class{observe(){}},TextEncoder,TextDecoder,crypto:globalThis.crypto,URL,Blob,performance});
 ctx.window=ctx;ctx.globalThis=ctx;vm.runInContext(src,ctx,{filename:'app.js'});ctx.__S=JSON.parse(fs.readFileSync(path.join(D,'settings.json'),'utf8'));ctx.__H=CAL;
 vm.runInContext(`HOL=__H;S=migrate(__S).o;for(const k of['stBuild','renderTrades','asCalc','asOvOpen','toast','pxApply','build','calc','bkUpd'])try{eval(k+'=()=>{}')}catch(e){}window.asStock=()=>{};window.asClose=()=>{};asCur=null;`,ctx);
 const run=c=>vm.runInContext(c,ctx);return{ctx,run,TM,DOM,fire:()=>{for(let k=0;k<20&&TM.some(t=>t.f);k++)for(const t of TM.slice()){const f=t.f;t.f=null;if(f)f()}},J:c=>JSON.parse(run(`JSON.stringify(${c})`)??'null')}}
let bad=0,n=0;const T=(c,m,x)=>{n++;if(!c){bad++;console.log('✗ '+m+(x!==undefined?'：'+JSON.stringify(x):''))}else console.log('✓ '+m)},eq=(a,b,m)=>T(JSON.stringify(a)===JSON.stringify(b),m,{得到:a,預期:b});

// 除權息事件：[除息日, 價格係數, 股數倍數, 'x', 每股現金股利]
const EV={'9001':[['2026-10-01',.98,1,'x',1],['2026-10-05',.97,1,'x',3],['2026-12-21',.97,1,'x',2]],'9002':[['2026-10-06',.98,1,'x']],'9003':[['2026-10-07',.9,.9,'x']],'9004':[['2026-10-08',.85,.9,'x',5]],'9005':[['2026-10-09',.88,1,'x','?']],'9006':[['2026-10-12',1.3,1.3,'r','c']]};
const PAY={'9001':[['2026-10-05','2026-10-28']]};
const A=app('2026-11-12'),{run,J,ctx,DOM,fire}=A;ctx.__EV=EV;ctx.__PAY=PAY;
const B=(id,dt,c,q,o)=>Object.assign({id,dt,k:'buy',n:c,q,px:100,fee:0,tax:0,ac:'a',note:'',thesisId:'',rs:''},o||{});
const set=(tr,o)=>{ctx.__T=tr;ctx.__O=o||{};run(`PAY=JSON.parse(JSON.stringify(__PAY));S.trades=JSON.parse(JSON.stringify(__T));S.init=[];S.initMode='none';S.dd='2026-10-01';S.snaps=[];delete S.divAu;delete S.divNo;delete S.divRm;delete S.cashE;delete S.cashW;Object.assign(S,JSON.parse(JSON.stringify(__O)))`)};
const sync=(t='2026-11-12')=>{const r=J(`divSync(S,__EV,'${t}','')`);return[r.add.length,r.upd,r.del]},AU=()=>J(`S.trades.filter(x=>x.au).map(x=>[x.n,x.ac,x.dt,x.dps,x.pdt,x.pe||0])`),DV=()=>J(`S.trades.filter(x=>x.k=='div').map(x=>[x.n,x.dt,x.dps,x.au?1:0])`);
const base=['9001','9002','9003','9004','9005','9006'].map((c,i)=>B('b'+i,'2026-09-01',c,1000));

// ---- 1) 哪些會記
set(base);eq(sync(),[2,0,0],'只記有現金股利、撥款日以後、今天以前的');
eq(AU(),[['9001','a','2026-10-05',3,'2026-10-28',0],['9004','a','2026-10-08',5,'2026-11-05',1]],'每股、發放日帶好；查不到發放日的先估除息後 28 天、標待查；權息都有的也記現金那筆');
eq(run(`tradeAmt(S,S.trades.find(x=>x.au&&x.n=='9001')).cash`),3000,'金額＝除息前股數 × 每股');
eq(sync(),[0,0,0],'再跑一次：沒有變化');
run(`S.trades.push(${JSON.stringify(B('late','2026-09-20','9001',500))})`);eq([sync(),run(`tradeAmt(S,S.trades.find(x=>x.au&&x.n=='9001')).cash`)],[[0,0,0],4500],'補記較早的買進：金額跟著變，不用重記');
set([B('b','2026-10-05','9001',1000)]);eq(sync(),[0,0,0],'除息當天才買：沒有配息');
set([B('b','2026-09-01','9001',1000),B('s','2026-10-05','9001',1000,{k:'sell'})]);eq(sync(),[1,0,0],'除息當天賣掉：還是有配息');
set([],{init:[{ac:'p',n:'9001',q:2000,px:90}],initMode:'detail'});eq([sync(),AU()[0]&&AU()[0].slice(0,3)],[[1,0,0],['9001','p','2026-10-05']],'撥款前就有的持股也記，記在原本的帳戶');
set([B('b1','2026-09-01','9001',1000),B('b2','2026-09-01','9001',2000,{ac:'p'})]);sync();eq(J(`S.trades.filter(x=>x.au).map(x=>[x.ac,tradeAmt(S,x).cash])`),[['a',3000],['p',6000]],'兩個帳戶都有同一檔：各記一筆');
eq(J(`divSync(null,__EV,'2026-11-12','')`).add,[],'沒有資料時不出錯');

// ---- 2) 發放日、每股後來才更新
set(base);sync();run(`PAY['9004']=[['2026-10-08','2026-11-20']]`);eq([sync(),AU()[1]],[[0,1,0],['9004','a','2026-10-08',5,'2026-11-20',0]],'查到發放日：換掉估的、拿掉待查');
run(`__EV['9004'][0][4]=5.5`);eq([sync(),AU()[1][3]],[[0,1,0],5.5],'公告更正每股金額：跟著更新');run(`__EV['9004'][0][4]=5`);

// ---- 3) 手動的優先
set(base.concat(B('d','2026-10-05','9001','',{k:'div',px:'',dps:2.9,pdt:''})));eq([sync(),DV()],[[1,0,0],[['9001','2026-10-05',2.9,0],['9004','2026-10-08',5,1]]],'自己記過的不重複記，也不改內容');
set(base.concat(B('d','2026-10-08','9001','',{k:'div',px:'',dps:3,pdt:''})));sync();eq(DV().filter(x=>x[0]=='9001').length,1,'自己記的日期差幾天（填成發放日附近、基準日）：也算同一次');
set(base);sync();run(`S.trades.push(${JSON.stringify(B('d','2026-10-05','9001','',{k:'div',px:'',dps:3,pdt:'2026-10-28',src:'ai'}))})`);eq([sync(),DV().filter(x=>x[0]=='9001')],[[0,0,1],[['9001','2026-10-05',3,0]]],'之後又手動（或 AI 匯入）記了同一次：拿掉自動那筆');
run(`S.trades=S.trades.filter(x=>x.id!='d')`);eq(sync(),[1,0,0],'AI 匯入整批復原：自動的再補回來');
set(base);sync();run(`S.trades.find(x=>x.n=='9001'&&x.au).pdt='2026-10-30';save()`);eq([J(`S.trades.filter(x=>x.n=='9001'&&x.k=='div').map(x=>[x.pdt,!!x.au])`),sync()],[[['2026-10-30',false]],[0,0,0]],'改過發放日：變手動，不再被公開資料蓋掉');
set(base);sync();{const g0=run('sig()');run(`{const x=S.trades.find(x=>x.n=='9004'&&x.au);x.out=1;x.note='寫個備註'}save()`);T(run('sig()')!==g0,'勾匯出、寫備註：算有修改，會備份');run(`PAY['9004']=[['2026-10-08','2026-11-20']]`);
 eq([sync(),J(`(x=>[!!x.au,x.out,x.note,x.pdt,x.pe||0])(S.trades.find(x=>x.n=='9004'&&x.k=='div'))`)],[[0,1,0],[true,1,'寫個備註','2026-11-20',0]],'勾匯出、寫備註的還是自動：查到發放日照樣換掉，勾的和備註留著')}
set(base);sync();run(`S.trades.find(x=>x.n=='9004'&&x.au).dps=4.9;save();PAY['9004']=[['2026-10-08','2026-11-20']]`);eq([sync(),J(`(x=>[!!x.au,x.dps,x.pdt,x.pe||0])(S.trades.find(x=>x.n=='9004'&&x.k=='div'))`)],[[0,1,0],[false,4.9,'2026-11-20',0]],'只改每股：變手動、金額不動，但估的發放日查到後仍會換掉');
set(base);sync();run(`S.trades.find(x=>x.n=='9004'&&x.au).pdt='2026-11-10';save();PAY['9004']=[['2026-10-08','2026-11-20']]`);eq([sync(),J(`(x=>[!!x.au,x.pdt,x.pe||0])(S.trades.find(x=>x.n=='9004'&&x.k=='div'))`)],[[0,0,0],[false,'2026-11-10',0]],'自己填過發放日：不再被蓋掉');
set(base);sync();run(`{const x=S.trades.find(x=>x.n=='9004'&&x.au);x.dps=4.9;save();x.pdt='2026-11-10';save()}PAY['9004']=[['2026-10-08','2026-11-20']]`);eq([sync(),J(`(x=>[x.dps,x.pdt,x.pe||0])(S.trades.find(x=>x.n=='9004'&&x.k=='div'))`)],[[0,0,0],[4.9,'2026-11-10',0]],'先改每股、再自己填發放日：兩個都不被蓋掉，也不再標待查');
{const chk=(act,msg)=>{set(base);sync();run(act+';save()');const g=run('sig()');run(`PAY['9004']=[['2026-10-08','2026-11-20']]`);sync();run('save()');T(run('sig()')===g&&run(`S.trades.find(x=>x.n=='9004'&&x.k=='div').pdt`)=='2026-11-20',msg)};
 chk(`S.trades.find(x=>x.n=='9004'&&x.au).note='備註'`,'寫過備註的：App 之後補上發放日，不算使用者又改了');chk(`S.trades.find(x=>x.n=='9004'&&x.au).dps=4.9`,'改過每股的：App 之後補上發放日，不算使用者又改了')}
// 以前記成入帳日的
for(const[d,m]of[['2026-10-28','剛好是發放日'],['2026-10-30','發放日過兩天'],['2026-11-04','沒查到發放日的時候（之後 60 天內）']]){set(base.concat(B('d',d,'9001','',{k:'div',px:'',dps:3,pdt:''})));if(d=='2026-11-04')run('PAY={}');sync();eq(DV().filter(x=>x[0]=='9001').length,1,'以前把日期記成入帳日：不重複記（'+m+'）')}
ctx.__EVM={'9001':[['2026-10-05',.97,1,'x',3],['2026-11-05',.97,1,'x',3]]};set([base[0],B('d','2026-11-02','9001','',{k:'div',px:'',dps:3,pdt:''})]);run(`PAY={'9001':[['2026-10-05','2026-11-02']]}`);eq(J(`divSync(S,__EVM,'2026-11-12','').add.map(x=>x.dt)`),['2026-11-05'],'月配息、記成入帳日而且靠近下一次除息：認得出是上一次的');

// ---- 4) 刪掉、復原
const del=c=>run(`{const i=S.trades.findIndex(x=>x.k=='div'&&x.n=='${c}');delRow('trades',i)}`);
set(base);sync();run('save()');del('9001');eq([sync(),J('S.divNo'),DV().filter(x=>x[0]=='9001')],[[0,0,0],['a|9001|2026-10-05'],[]],'刪掉自動記的：不會再長回來');
T(!J('(MSADJ=__EV,msDivTodo())').some(x=>x.c=='9001'&&x.d>'2026-10-01'),'刪掉的也不會在月結列成「還沒記」');
run('undo()');eq([sync(),J('S.divNo||[]'),DV().filter(x=>x[0]=='9001').length],[[0,0,0],[],1],'按復原：回來，而且之後照常更新');
run(`S.trades.find(x=>x.n=='9001'&&x.au).note='改過';save()`);del('9001');eq([sync(),DV().filter(x=>x[0]=='9001')],[[0,0,0],[]],'改成手動之後再刪：一樣不會長回來');
set(base);sync();run(`cpTr(S.trades.findIndex(x=>x.au&&x.n=='9001'))`);T(run(`S.trades.filter(x=>x.n=='9001'&&x.k=='div'&&x.au).length`)===1,'複製一筆：複製出來的是手動');

// ---- 5) 持股改了
set(base);sync();run(`S.trades=S.trades.filter(x=>x.id!='b0');save()`);eq([sync(),J('S.divAu')],[[0,0,1],['a|9004|2026-10-08']],'把那筆買進刪掉（記錯了）：自動的配息一起拿掉');
run(`S.trades.push(${JSON.stringify(base[0])});save()`);eq(sync(),[1,0,0],'買進補回來：配息也補回來');

// ---- 6) 存過的結算不能被改到
{const o={init:[{ac:'p',n:'9001',q:10000,px:90}],initMode:'detail',snaps:[{dt:'2026-10-20',m:'2026-10',p:100,a:0,ca:5,cp:5,c:10,nleS:100}]},st=()=>J(`settle(S,S.snaps[0])`);set([],o);const s0=st();
 eq([sync(),st()],[[0,0,0],s0],'最近一次結算以前除息的不自動補記，存過的結算每個數字不變');T(J('(MSADJ=__EV,msDivTodo())').some(x=>x.c=='9001'&&x.d=='2026-10-05'),'那一筆留在月結的「還沒記」，由使用者決定');
 eq(J(`divSync(S,__EV,'2026-12-25','').add.map(x=>x.dt)`),['2026-12-21'],'結算以後除息的照常自動記')}
{const o={snaps:[{dt:'2026-10-20',m:'2026-10',p:0,a:50,ca:5,cp:5,c:10}]},st=()=>J(`settle(S,S.snaps[0]).scope`);set(base);sync();run(`S.snaps=${JSON.stringify(o.snaps)}`);const s0=st();
 run(`delRow('trades',S.trades.findIndex(x=>x.id=='b0'))`);sync();const s1=st();run('undo()');eq([sync()[0],st(),J('S.divRm||null')],[1,s0,null],'結算後誤刪買進再復原：配息跟著回來，存過的結算回到原本的數字');T(s1!==s0,'（刪掉的當下配息確實有拿掉）')}
{const ev={'9001':[['2026-10-05',.97,1,'x',3]],'9002':[['2026-11-01',.98,1,'x',1]]};ctx.__EV3=ev;set([base[0]]);J(`divSync(S,__EV3,'2026-11-05','')`);run(`S.snaps=[{dt:'2026-10-20',m:'2026-10',p:0,a:50,ca:5,cp:5,c:10}];S.trades.push(${JSON.stringify(B('new','2026-11-05','9001','',{k:'div',px:'',dps:3,pdt:''}))})`);
 const r1=J(`(({add,upd,del})=>[add.length,upd,del])(divSync(S,__EV3,'2026-11-05',''))`);run(`__EV3=Object.assign({},__EV3,{'9001':[['2026-10-05',.97,1,'x',3],['2026-11-05',.97,1,'x',3]]})`);const r2=J(`(({add,upd,del})=>[add.length,upd,del])(divSync(S,__EV3,'2026-11-06',''))`);
 eq([r1,r2,J(`S.trades.filter(x=>x.k=='div').map(x=>x.dt).sort()`)],[[0,0,0],[0,0,0],['2026-10-05','2026-11-05']],'月配息、當天公開資料還沒更新就先手動記：不會把上一次的拿掉')}
set(base,{dd:'2027-01-05'});eq(sync(),[3,0,0],'撥款日還沒到（只是先試算）：自己記過買進的照公開資料開始的日子記');
set([],{dd:'2027-01-05',init:[{ac:'p',n:'9001',q:1000,px:90}],initMode:'detail'});eq([sync(),J('(MSADJ=__EV,msDivTodo())').length],[[0,0,0],0],'撥款日還沒到的期初持股：不往回補一整年的配息，月結也不列');
eq(run(`new Set(Array.from({length:3000},()=>newTid())).size`),3000,'交易編號：同一瞬間產生 3,000 筆也不重複');

// ---- 7) 不算「有修改」；存檔、載入後一樣
{const old=`(()=>{const o=Object.assign({},S);delete o.trG;delete o.trOpen;delete o.rng;delete o.pin;delete o.edited;const s=JSON.stringify(o);let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return String(h)})()`;
 set(base);run('save()');const s0=run('sig()'),e0=run('sigE()');eq(s0,run(old),'沒有自動記的時候：備份指紋和原本的算法相同');run(`S.edited='x'`);sync();run('save()');eq([run('sig()'),run('sigE()'),run('S.edited')],[s0,e0,'x'],'自動記了配息：不算有修改（不跳備份提醒、不會和另一台衝突）');
 del('9001');T(run('sig()')!==s0,'刪掉自動記的：算修改，會備份');run('undo()');run('save()');eq(run('sig()'),s0,'復原：指紋回到原本的');
 const n0=J('S.trades').length;run('S=migrate(JSON.parse(JSON.stringify(S))).o;save()');eq([sync(),J('S.trades').length,run(`S.trades.filter(x=>x.au).length`)],[[0,0,0],n0,2],'匯出再匯入：不會重複記，自動的還是自動的')}

// ---- 8) 信貸結算：和手動記一模一樣
{const o={cashD:'2026-10-20',cashDa:'2026-10-20',cashDp:'2026-10-20',cur:{dt:'2026-10-20',m:'2026-10',ca:12,cp:3,p:0,a:60,c:15}},st=d=>J(`(()=>{const c=Object.assign({},S.cur,{dt:'${d}',m:'${d.slice(0,7)}'});curCash(c,'${d}');return settle(S,c)})()`),V=['2026-10-20','2026-10-27','2026-10-28','2026-11-12'];
 set(base,o);const none=V.map(st);sync();const au=V.map(st);
 set(base.concat(B('m1','2026-10-05','9001','',{k:'div',px:'',dps:3,pdt:'2026-10-28'}),B('m2','2026-10-08','9004','',{k:'div',px:'',dps:5,pdt:'2026-11-05'})),o);const mn=V.map(st);
 eq(au,mn,'自動記和手動記：結算每一個數字相同');T(Math.abs(au[0].c-none[0].c-0.8)<1e-9&&Math.abs(au[3].c-none[3].c-0.8)<1e-9,'10/20 填的餘額還沒含這兩筆：應收 0.8 萬，發放後算進現金',[none[0].c,au[0].c,none[3].c,au[3].c])}

// ---- 9) 畫面文字
set(base);sync();T(/自動/.test(run(`trRow(S.trades.findIndex(x=>x.au))`))&&/每股 3 × 1,000/.test(run(`trRow(S.trades.findIndex(x=>x.au))`)),'交易紀錄：收成一行，寫每股 × 股數、標自動');
T(/9004[^]*沒查到（用約 11\/05）/.test(run('divRecentHtml()'))&&/10\/28 發放/.test(run('divRecentHtml()'))&&/3,000 元/.test(run('divRecentHtml()')),'月結：列出自動記的、發放日、金額');
run(`S.events=[{id:'e1',code:'9001',type:'除息',date:'2026-10-05'},{id:'e2',code:'9002',type:'除息',date:'2026-10-06'}]`);eq([run(`divGot('e1')`),run(`divGot('e2')`)],[true,false],'除息提醒：記過的不再叫你記');
eq([run(`payOf('9001','2026-10-05')`),run(`payOf('9001','2026-10-06')`),run(`payOf('8888','2026-10-05')`)],['2026-10-28','',''],'查發放日：除息日要一樣');

{ctx.__EV['9001'].push(['2026-11-10',.99,1,'x',1]);set([base[0]],{dd:'2026-11-01'});sync();T(/待查（先用約 12\/08）/.test(run('divRecentHtml()')),'月結：還沒到的估計日期標待查');T(/日期是估的/.test(run('cashPend()')),'還沒入帳的錢：估的日期有標');run(`S.trades.find(x=>x.au).pdt='2026-12-01';save()`);T(!/日期是估的/.test(run('cashPend()')),'自己填過日期就不標');ctx.__EV['9001'].pop()}
set(base);sync();eq(run('NEW.trades().ac'),'a','新增交易的預設部位不看自動記的配息');

// ---- 10) 真的會自己跑：讀公開資料 → 記帳；畫面跟著更新
{const B2=app('2026-11-12'),C=B2.ctx,run2=B2.run,D2=B2.DOM,J2=B2.J;Object.assign(FILES,{'ck/adj.json':{ev:EV,mon:{'tse-x|2025-10':3}},'mkt/pay.json':{ev:PAY}});C.__T=base;C.__log=[];
 run2(`S.trades=JSON.parse(JSON.stringify(__T));S.init=[];S.initMode='none';S.dd='2026-10-01';S.snaps=[];toast=t=>__log.push(t);renderTrades=()=>__log.push('重畫交易');stBuild=()=>{};msRender=()=>{};asTradeHtml=()=>'';asTh=()=>{};asPrev=()=>{};asStockHtml=(c,ac)=>'個股頁:'+S.trades.filter(x=>x.k=='div'&&x.n==c).map(x=>x.id).join(',')`);
 await run2('adjLoad()');T(J2('PAY')&&J2('PAY')['9001'],'發放日跟著除權息資料一起讀');B2.fire();
 eq(J2(`S.trades.filter(x=>x.au).map(x=>[x.n,x.pdt])`),[['9001','2026-10-28'],['9004','2026-11-05']],'資料讀到就自己記，不用按任何東西');T(C.__log.includes('重畫交易')&&C.__log.some(t=>/自動記了 2 筆配息/.test(t)),'交易紀錄重畫、跳提示');
 // 打字時不動，離開欄位後補上
 run2(`S.trades.push(${JSON.stringify(B('z','2026-09-01','9001',100,{ac:'p'}))})`);D2.busy='INPUT';run2('upd()');B2.fire();eq(run2(`S.trades.filter(x=>x.au&&x.ac=='p').length`),0,'游標在欄位裡：先不動');D2.busy='BODY';B2.fire();run2('upd()');B2.fire();eq(run2(`S.trades.filter(x=>x.au&&x.ac=='p').length`),1,'離開欄位、有變動時：補記');
 // 個股頁開著時自己又記一筆：自動那筆拿掉、個股頁重畫；✎ 用 id 找，不會開到別筆
 D2.ov.style.display='flex';D2.b.dataset.v='stk';run2(`asCur={c:'9001',ac:'a'};S.trades.unshift(${JSON.stringify(B('mine','2026-10-05','9001','',{k:'div',px:'',dps:3,pdt:'2026-10-28'}))});upd()`);B2.fire();
 T(D2.b.innerHTML.startsWith('個股頁:mine')&&!run2(`S.trades.some(x=>x.au&&x.ac=='a'&&x.n=='9001')`),'個股頁跟著重畫，不留已經拿掉的那筆',D2.b.innerHTML);
 run2(`asTradeOpen({id:'b3'})`);eq(run2('S.trades[AT.i].id'),'b3','✎ 用交易編號找，位置變了也不會開到別筆');run2(`AT=null;__log.length=0;asTradeOpen({id:'沒有'})`);eq([run2('AT'),C.__log[0]],[null,'這筆已經不在了'],'那筆已經不在：說明，不開別筆');
 // 儲存結算：先對一次再存；資料還沒讀到就先問
 run2(`AT=null;asCur=null;S.trades=JSON.parse(JSON.stringify(__T));delete S.divAu;delete S.divNo;delete S.divRm;S.snaps=[]`);eq([run2('divSnap()'),run2(`S.trades.filter(x=>x.au).length`)],[true,2],'按儲存結算：先補記配息再結算');
 run2(`__A=ADJ;ADJ=null;__q='';confirm=t=>{__q=t;return false};__n=S.snaps.length;snap()`);T(run2('S.snaps.length===__n')&&/還沒讀到除權息資料/.test(run2('__q')),'資料還沒讀到就結算：先問，按取消不存');run2(`ADJ=__A;confirm=()=>true;S.trades.push(${JSON.stringify(B('mine','2026-10-05','9001','',{k:'div',px:'',dps:3,pdt:'2026-10-28'}))});divDo()`);
 // 剛刪掉東西、還能按復原時不蓋掉提示
 run2(`AT=null;asCur=null;__log.length=0;S.trades=S.trades.filter(x=>x.id!='mine');trash={l:'trades',i:0,item:{}};upd()`);B2.fire();T(run2(`S.trades.some(x=>x.au&&x.ac=='a'&&x.n=='9001')`)&&!C.__log.some(t=>/自動記了/.test(t)),'還能按「復原」時不跳提示，照樣記')}

// ---- 11) 隨機模擬：照真實帳戶每天記帳，App 推算的現金要等於「交割帳戶餘額＋還沒入帳的」
{let seed=20261229;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff,ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),add=(d,k)=>new Date(Date.parse(d)+k*864e5).toISOString().slice(0,10),D0='2026-06-01';let worst=0,N=0,nd=0,miss=0;
 for(let t=0;t<1500;t++){const C=['9101','9102','9103'],ev={},pay={};for(const c of C){ev[c]=[];pay[c]=[];let d=add(D0,ri(1,40));while(d<'2026-11-12'){const p=add(d,ri(15,40));ev[c].push([d,.98,1,'x',ri(1,40)/10]);if(rnd()<.8)pay[c].push([d,p]);d=add(d,ri(28,90))}}
  const tr=[],q={};for(let k=0;k<ri(1,14);k++){const c=C[ri(0,2)],ac=rnd()<.5?'a':'p',dt=add(D0,ri(0,160));tr.push(B('t'+k,dt,c,ri(1,20)*100,{ac,k:'buy',px:ri(20,200)}))}
  tr.sort((a,b)=>a.dt<b.dt?-1:1);const all=[];for(const x of tr){all.push(x);q[x.ac+x.n]=(q[x.ac+x.n]||0)+x.q;if(rnd()<.35){const dt=add(x.dt,ri(0,30));all.push(B('s'+x.id,dt,x.n,Math.min(x.q,ri(1,10)*100),{ac:x.ac,k:'sell',px:ri(20,200)}))}}
  ctx.__EV2=ev;ctx.__P2=pay;const fd=add(D0,ri(5,150)),fd2=add(D0,ri(5,150));set(all,{dd:D0});run('PAY=__P2');const r=J(`divSync(S,__EV2,'2026-11-12','')`);nd+=r.add.length;miss+=r.add.filter(x=>x.pe).length;
  // 真實帳戶：買賣 T+2 交割、配息在發放日入帳（查不到的用 App 估的日子，等於假設真的那天入帳）
  const S0={a:5e6,p:5e6},X=J('S.trades'),cash=X.map(x=>run(`tradeAmt(S,S.trades.find(y=>y.id=='${x.id}')).cash`)),paid=X.map(x=>x.k=='div'?x.pdt:run(`addBD('${x.dt}',2)`)),bank=(ac,d)=>S0[ac]+X.reduce((s,x,i)=>s+(x.ac==ac&&paid[i]<=d?cash[i]:0),0),book=(ac,d)=>S0[ac]+X.reduce((s,x,i)=>s+(x.ac==ac&&x.dt<=d?cash[i]:0),0);
  // 自己算一次應該有哪些配息：除息前一天有持股的
  const want=[];for(const c of C)for(const e of ev[c])for(const ac of['a','p']){const h=all.reduce((s,x)=>s+(x.n==c&&x.ac==ac&&x.dt<e[0]?(x.k=='buy'?x.q:-x.q):0),0);if(h>0&&e[0]>D0)want.push([ac,c,e[0],Math.round(h*e[4])].join('|'))}
  const gotL=X.map((x,i)=>x.au?[x.ac,x.n,x.dt,cash[i]].join('|'):'').filter(Boolean);if(JSON.stringify(want.sort())!==JSON.stringify(gotL.sort())){T(false,'模擬：該記的配息',{want,gotL});break}
  run(`S.cur={ca:${bank('a',fd)/1e4},cp:${bank('p',fd2)/1e4}};S.cashDa='${fd}';S.cashDp='${fd2}';S.cashD=S.cashDa>S.cashDp?S.cashDa:S.cashDp`);
  for(const d of[fd,add(fd,ri(1,40)),'2026-11-12']){if(d<fd2)continue;const c=J(`cashAt(S,'${d}')`),b=J(`[cashBal(S,'a','${d}'),cashBal(S,'p','${d}')]`);N++;worst=Math.max(worst,Math.abs(c.a-book('a',d)),Math.abs(c.p-book('p',d)),Math.abs(b[0]*1e4-bank('a',d)),Math.abs(b[1]*1e4-bank('p',d)))}
  if(J(`(()=>{const r=divSync(S,__EV2,'2026-11-12','');return r.add.length+r.upd+r.del})()`)){T(false,'模擬：再跑一次應該沒有變化');break}}
 T(worst<1.01&&N>2000,`隨機模擬 1,500 個帳戶、${nd} 筆配息（${miss} 筆估發放日）、比對 ${N} 次：和真實餘額最多差 ${worst.toFixed(2)} 元（四捨五入）`)}
// ---- 12) 隨機操作：刪除、復原、修改、手動記、結算、發放日陸續公布，每一步都檢查規則沒有被破壞
{let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff,ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pk=a=>a[ri(0,a.length-1)],add=(d,k)=>new Date(Date.parse(d)+k*864e5).toISOString().slice(0,10);let steps=0,err='';
 for(let t=0;t<400&&!err;t++){const all={},truth={};for(const c of['9101','9102']){all[c]=[];let d=add('2026-06-01',ri(1,30));while(d<'2026-12-20'){all[c].push([d,.98,1,'x',ri(1,40)/10]);truth[c+d]=add(d,ri(15,40));d=add(d,ri(26,60))}}
  set([B('b1','2026-06-02','9101',1000),B('b2','2026-06-20','9102',2000,{ac:'p'}),B('b3','2026-08-01','9101',500,{ac:'p'})],{dd:'2026-06-01'});run('PAY={}');let now='2026-07-01',trashed=null;ctx.__E=Object.fromEntries(Object.entries(all).map(([c,l])=>[c,l.filter(e=>e[0]<=now)]));const mine={},gone=new Set();
  for(let k=0;k<25&&!err;k++){steps++;const L=J(`S.trades.map((x,i)=>({i,id:x.id,k:x.k,au:!!x.au,pe:x.pe||0,key:(x.ac=='a'?'a':'p')+x.n+x.dt}))`),dv=L.filter(x=>x.k=='div'),op=ri(0,8);
   if(op<=1){now=add(now,ri(1,25));if(now>'2026-12-28')now='2026-12-28'}
   else if(op==2&&dv.length){const x=pk(dv);run(`delRow('trades',${x.i})`);if(x.au||mine[x.id]!==undefined&&mine[x.id].was)gone.add(x.key);trashed=x}
   else if(op==3&&trashed){run('undo()');gone.delete(trashed.key);trashed=null}
   else if(op==4&&dv.length){const x=pk(dv),v=ri(1,99)/10+.05;run(`S.trades[${x.i}].dps=${v};save()`);mine[x.id]=Object.assign(mine[x.id]||{was:x.au},{dps:v})}
   else if(op==5&&dv.length){const x=pk(dv);let v=add(now,ri(1,30));if(v==run(`S.trades[${x.i}].pdt`))v=add(v,1);run(`S.trades[${x.i}].pdt='${v}';save()`);mine[x.id]=Object.assign(mine[x.id]||{was:x.au},{pdt:v})}
   else if(op==6){run(`{const s={dt:'${now}',m:'${now.slice(0,7)}',p:10,a:10,ca:1,cp:1,c:2};if(!S.snaps.some(z=>z.dt==s.dt))S.snaps.push(s)}`)}
   else if(op==7){const b=J(`S.trades.findIndex(x=>x.k=='buy')`);if(b>=0){const s0=J(`S.snaps.map(s=>settle(S,s).scope)`);run(`delRow('trades',${b})`);J(`divSync(S,__E,'${now}','')`);run('undo()');J(`divSync(S,__E,'${now}','')`);trashed=null;{const s1=J(`S.snaps.map(s=>settle(S,s).scope)`);if(JSON.stringify(s0)!==JSON.stringify(s1))err='誤刪買進再復原，存過的結算變了'}}}
   ctx.__E=Object.fromEntries(Object.entries(all).map(([c,l])=>[c,l.filter(e=>e[0]<=now)]));const p={};for(const c in all)p[c]=all[c].filter(e=>e[0]<=now&&(add(e[0],9)<=now)).map(e=>[e[0],truth[c+e[0]]]);ctx.__P3=p;run('PAY=__P3');
   const snap0=J(`S.snaps.map(s=>settle(S,s).scope)`),known=J(`S.trades.filter(x=>x.k=='div'&&!x.pe).length`);J(`divSync(S,__E,'${now}','')`);run('save()');
   const X=J(`S.trades.filter(x=>x.k=='div')`),ks=X.map(x=>(x.ac=='a'?'a':'p')+x.n+x.dt);if(new Set(ks).size!==ks.length)err='同一次配息有兩筆';
   for(const x of X){const m=mine[x.id];if(m&&(m.dps!==undefined&&+x.dps!==m.dps||m.pdt!==undefined&&x.pdt!==m.pdt))err='改過的被蓋掉';if(gone.has((x.ac=='a'?'a':'p')+x.n+x.dt))err='刪掉的長回來';if(x.pe&&(p[x.n]||[]).some(e=>e[0]==x.dt))err='已經公布的還標待查';if(x.au&&(p[x.n]||[]).some(e=>e[0]==x.dt&&e[1]!=x.pdt))err='自動那筆的發放日不對'}
   if(J(`(r=>r.add.length+r.upd+r.del)(divSync(S,__E,'${now}',''))`))err='再跑一次還有變化';if(new Set(J('S.trades.map(x=>x.id)')).size!==J('S.trades.length'))err='交易編號重複';
   if(err)err+=`（第 ${t} 組第 ${k} 步，動作 ${op}）`}}
 T(!err,`隨機操作 ${steps.toLocaleString()} 步：改過的不被蓋、刪掉的不回來、不重複、存過的結算不變`,err)}
console.log(bad?`${bad} 項失敗`:`${n} 項全部通過`);process.exit(bad?1:0);
