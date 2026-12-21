// 出場與進場條件的判斷測試：條件文字 → 成立／不成立／資料不足／⏸（起算前已知）。
// 這些判斷直接驅動賣出提醒，改到 js/check.js 時一定要跑：node tools/test/check-test.mjs
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const TODAY='2026-11-11';
let src=['js/engine.js','js/strategy-engine.js','js/check.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
const noop=()=>null,el={style:{},classList:{add(){},remove(){},toggle(){}},appendChild(){},setAttribute(){}};
const ctx=vm.createContext({console,document:{getElementById:noop,querySelector:noop,querySelectorAll:()=>[],addEventListener(){},createElement:()=>el,body:el},localStorage:{getItem:noop,setItem(){}},navigator:{},location:{href:''},setTimeout,fetch:async()=>({ok:false})});ctx.window=ctx;
vm.runInContext(src,ctx);const run=c=>vm.runInContext(c,ctx);
const F=['c','m20','m60','m120','gm','ry','rLag','epsQ','jp','hi250','adj','pe','pb','peHi5','peMed5','pbPct10','pbQ','m120p'];
function m(o){return o}
// 每個案例：條件文字、這檔的資料、前瞻資料、論點（起算日、kn）→ 預期 v（true／false／null）與 pre
function check(name,text,o,want){
 ctx.__o=o;run(`for(const k in CKM)delete CKM[k];S={outlook:__o.outlook||{},theses:[],strategies:[],trades:[],px:__o.px?{'9999':__o.px}:{},pxd:__o.px?{'9999':'2026-11-11'}:{},pxa:__o.px?{'9999':'證交所'}:{}};CK={d:'2026-11-10',f:${JSON.stringify(F)},s:{'9999':${JSON.stringify(F)}.map(k=>__o.m[k]??null)},rM:'2026-10',mkt:{},ind:{}};
  CKX={c:'9999',st:null,T:__o.T||null,start:(__o.T&&__o.T.baseD)||'',first:'',avg:null};EXPRE=false;__r=ckRun(ckParse(exNorm(${JSON.stringify(text)})),ckM('9999'),CK.mkt);`);
 const r=ctx.__r,got={v:r?r.v:undefined,pre:!!(r&&r.pre)},ok=got.v===want.v&&got.pre===!!want.pre&&(want.fix===undefined||JSON.stringify((r&&r.fix)||null)===JSON.stringify(want.fix));
 console.log(`${ok?'✓':'✗'} ${name}${ok?'':`：預期 ${JSON.stringify(want)}，得到 ${JSON.stringify(got)}｜${r&&(r.why||r.miss)}`}`);return ok}
const e=(y,v,d,src)=>({y,v,d,src});
const C=[];
// 法人 EPS 預估下修 > 10%（明年＝2027）
C.push(check('EPS 比 3 個月前下修 12%','法人 EPS 預估下修 > 10%',{m:{c:100},outlook:{'9999':{eps:[e(2027,100,'2026-08-20','FactSet（a）'),e(2027,88,'2026-11-01','FactSet（b）')]}},T:{baseD:'2026-07-01'}},{v:true}));
C.push(check('EPS 下修 7.5% 沒到門檻','法人 EPS 預估下修 > 10%',{m:{c:100},outlook:{'9999':{eps:[e(2027,123.18,'2026-08-20','FactSet'),e(2027,113.99,'2026-11-01','FactSet')]}},T:{baseD:'2026-07-01'}},{v:false}));
C.push(check('連續小幅下修：比起算時 −12% 成立','法人明年 EPS 預估下修 > 10%',{m:{c:100},outlook:{'9999':{eps:[e(2027,100,'2026-05-01','FactSet'),e(2027,93,'2026-08-20','FactSet'),e(2027,88,'2026-11-01','FactSet')]}},T:{baseD:'2026-05-10'}},{v:true}));
C.push(check('新舊各一家、不同來源 → ❔','法人 EPS 預估下修 > 10%',{m:{c:100},outlook:{'9999':{eps:[e(2027,100,'2026-08-20','元大投顧'),e(2027,80,'2026-11-01','凱基投顧')]}}},{v:null}));
C.push(check('兩筆都在起算前 → ⏸','法人 EPS 預估下修 > 5%',{m:{c:100},outlook:{'9999':{eps:[e(2027,123.18,'2026-08-01','FactSet 分析師中位數（18 位）'),e(2027,113.99,'2026-10-06','FactSet 分析師中位數（16 位）')]}},T:{baseD:'2026-11-06'}},{v:false,pre:true}));
// 2026-12-09：「3 個月前」＝今天（11/11）往前 3 個月那天（08/11）以前最近一筆；以前取 60～150 天前最新一筆（會是 08/20 的 97）
C.push(check('3 個月前固定用 08/11 以前最近一筆（07/20 的 100）→ −12% 成立','法人 EPS 預估下修 > 10%',{m:{c:100},outlook:{'9999':{eps:[e(2027,100,'2026-07-20','FactSet'),e(2027,97,'2026-08-20','FactSet'),e(2027,88,'2026-11-01','FactSet')]}}},{v:true}));
C.push(check('「中位數（FactSet）」和「FactSet 分析師中位數（鉅亨網）」算同一個來源','法人 EPS 預估下修 > 10%',{m:{c:100},outlook:{'9999':{eps:[e(2027,100,'2026-07-20','FactSet 分析師中位數（鉅亨網）'),e(2027,85,'2026-11-01','中位數（FactSet）')]}}},{v:true}));
C.push(check('近 3 個月持平或上修：用 08/11 以前那筆比','近 3 個月法人 EPS 預估持平或上修',{m:{c:100},outlook:{'9999':{eps:[e(2027,100,'2026-07-20','FactSet'),e(2027,110,'2026-08-20','FactSet'),e(2027,104,'2026-11-01','FactSet')]}}},{v:true}));

C.push(check('跨年：舊預估只有 2026 年 → 不比','法人 EPS 預估下修 > 10%',{m:{c:100},outlook:{'9999':{eps:[e(2026,100,'2026-08-20','FactSet'),e(2027,70,'2026-11-01','FactSet')]}}},{v:null}));
C.push(check('沒有 EPS 預估 → 資料不足','法人 EPS 預估下修 > 10%',{m:{c:100},outlook:{}},{v:null}));
C.push(check('預估超過 4 個月 → 資料不足','法人 EPS 預估下修 > 10%',{m:{c:100},outlook:{'9999':{eps:[e(2027,100,'2026-05-01','FactSet')]}}},{v:null}));
// 只有一批預估：沒有新預估可以比較，不能當成「沒有下修」
C.push(check('只有一批、超過 60 天 → 資料不足並列入待補','法人 EPS 預估下修 > 10%',{m:{c:125},outlook:{'9999':{eps:[e(2027,8.44,'2026-08-31','群益證券')]}},T:{baseD:'2026-11-06'}},{v:null,fix:['eps']}));
C.push(check('只有一批、起算前 20 天 → 資料不足、不列待補','法人 EPS 預估下修 > 10%',{m:{c:125},outlook:{'9999':{eps:[e(2027,8.44,'2026-10-22','群益證券')]}},T:{baseD:'2026-11-06'}},{v:null,fix:null}));
C.push(check('理由失效三項中 EPS 沒得比 → 整條資料不足','月營收年增率轉負連 2 個月、法人 EPS 預估下修 > 10%、或毛利率連 2 季下滑',{m:{c:125,ry:[27.4,13.6,59.2,44.4,38.6,91.1],gm:[14.3,11.8,12.8,10.6]},outlook:{'9999':{eps:[e(2027,8.44,'2026-08-31','群益證券')]}},T:{baseD:'2026-11-06'}},{v:null}));
// 現價比檢核資料新：本益比、股價淨值比照比例換算（例：前一天收盤 125、本益比 16.71；今天收盤 135）
const ZY={c:125,pe:16.71,peHi5:20.2,peMed5:15.7,pb:3.7,pbPct10:0.6,pbQ:[3.1,3.9]};
C.push(check('現價 135：本益比 18.05 沒到上緣 20.2','本益比回到近 5 年區間上緣',{m:ZY,px:135},{v:false}));
C.push(check('現價 152：本益比 20.32 到上緣','本益比回到近 5 年區間上緣',{m:ZY,px:152},{v:true}));
C.push(check('現價 135：本益比 18.05 > 中位數 15.7','本益比 ≤ 近 5 年本益比中位數',{m:ZY,px:135},{v:false}));
C.push(check('現價 135：股價淨值比 4.0 超過上 1/3 門檻 3.9','股價淨值比到近 10 年區間上 1/3',{m:ZY,px:135},{v:true}));
C.push(check('沒有新價格：股價淨值比照檢核資料的位置 60%','股價淨值比到近 10 年區間上 1/3',{m:ZY},{v:false}));
{run(`for(const k in CKM)delete CKM[k];S.px={'9999':135};S.pxd={'9999':'2026-11-11'};S.pxa={'9999':'證交所'};CK.d='2026-11-10';CK.s['9999']=CK.f.map(k=>(${JSON.stringify(ZY)})[k]??null);__m=ckM('9999');__t=__m.c*__m.peHi5/__m.pe`);
 const t=ctx.__t,ok=Math.abs(t-151.1)<0.3;console.log(`${ok?'✓':'✗'} 停利觸發價用同一天的價格與本益比：${t.toFixed(1)}（應約 151.1，不是 163.2）`);C.push(ok)}
// 配股、分割：事件日之前的 EPS 預估換算成新股數單位，不會被判成下修
const ADJ=[['2026-09-02',0.335256,0.333333]];
C.push(check('分割前後的預估換算後比較（1 拆 3）','法人 EPS 預估下修 > 10%',{m:{c:1680,adj:ADJ},outlook:{'9999':{eps:[e(2027,300,'2026-08-20','FactSet'),e(2027,99,'2026-11-01','FactSet')]}},T:{baseD:'2026-07-01'}},{v:false}));
C.push(check('分割前後：換算後仍下修 > 10% 成立','法人 EPS 預估下修 > 10%',{m:{c:1680,adj:ADJ},outlook:{'9999':{eps:[e(2027,300,'2026-08-20','FactSet'),e(2027,80,'2026-11-01','FactSet')]}},T:{baseD:'2026-07-01'}},{v:true}));
// 毛利率連 2 季下滑與 ⏸
const gm=[51.2,51.5,49.5,45.5];
C.push(check('毛利率連 2 季下滑','毛利率連 2 季下滑',{m:{c:100,gm}},{v:true}));
C.push(check('毛利率沒有連續下滑','毛利率連 2 季下滑',{m:{c:100,gm:[45,46,44,45]}},{v:false}));
C.push(check('毛利率資料不足','毛利率連 2 季下滑',{m:{c:100,gm:[45,44]}},{v:null}));
C.push(check('毛利率：起算時就是這樣 → ⏸','毛利率連 2 季下滑',{m:{c:100,gm},T:{baseD:'2026-11-06',kn:{d:'2026-11-11',gm:gm.join(',')}}},{v:false,pre:true}));
C.push(check('毛利率：起算後有新一季 → 成立','毛利率連 2 季下滑',{m:{c:100,gm:[51.5,49.5,45.5,44.6]},T:{baseD:'2026-11-06',kn:{d:'2026-11-11',gm:gm.join(',')}}},{v:true}));
// 月營收年增率轉負連 2 個月
C.push(check('月營收轉負連 2 個月','月營收年增率轉負連 2 個月',{m:{c:100,ry:[5,3,1,2,-1,-3],rLag:0}},{v:true}));
C.push(check('月營收沒有轉負','月營收年增率轉負連 2 個月',{m:{c:100,ry:[5,3,1,2,1,-3],rLag:0}},{v:false}));
// 或：任一段成立
C.push(check('或：EPS 沒到、毛利率成立 → 成立','月營收年增率轉負連 2 個月、法人 EPS 預估下修 > 10%、或毛利率連 2 季下滑',{m:{c:100,gm,ry:[5,3,1,2,1,3],rLag:0},outlook:{'9999':{eps:[e(2027,100,'2026-08-20','FactSet'),e(2027,95,'2026-11-01','FactSet')]}}},{v:true}));
// 2026-12-21：半年線斜率（m120p＝5 日前的半年線）；之前沒有這個欄位，半年線上彎永遠資料不足
C.push(check('半年線 5 日內上升 → 上彎成立','半年線上彎',{m:{c:110,m120:100,m120p:98}},{v:true}));
C.push(check('半年線 5 日內下降 → 上彎不成立','半年線上彎',{m:{c:110,m120:100,m120p:101}},{v:false}));
C.push(check('沒有 m120p → 資料不足','半年線上彎',{m:{c:110,m120:100}},{v:null}));
C.push(check('站上半年線且半年線上彎','收盤站上半年線，且半年線上彎',{m:{c:110,m120:100,m120p:98}},{v:true}));
// 跳動保險：近一年有單日漲跌 > 10.5%、還沒還原 → 和價格有關的條件不判斷；大盤條件、基本面條件照常
function evalCk(name,text,o,want){ctx.__o=o;run(`for(const k in CKM)delete CKM[k];S={outlook:{},theses:[],strategies:[],trades:[]};CK={f:${JSON.stringify(F)},s:{'9999':${JSON.stringify(F)}.map(k=>__o.m[k]??null)},rM:'2026-10',mkt:{taiex:{c:100,m20:110,m60:120,hi250:130}},ind:{}};__r=ckEval('9999',${JSON.stringify(text)},null);`);
 const r=ctx.__r,v=r?r.v:undefined,ok=v===want.v&&!!(r&&r.jump)===!!want.jump;console.log(`${ok?'✓':'✗'} ${name}${ok?'':`：預期 ${JSON.stringify(want)}，得到 ${JSON.stringify(r)}`}`);return ok}
const J={c:1680,m20:1868,m60:3209,m120:4215,hi250:7800,jp:['2026-09-02',-66.5],gm};
C.push(evalCk('跳動：季線條件不判斷','〔技〕收盤低於季線 20% 以上',{m:J},{v:null,jump:true}));
C.push(evalCk('跳動：52 週高點條件不判斷','〔技〕個股從 52 週高點回落 ≥ 20%',{m:J},{v:null,jump:true}));
C.push(evalCk('跳動：大盤條件照常判斷','〔盤〕大盤從高點回檔 ≥ 10%',{m:J},{v:true}));
C.push(evalCk('跳動：毛利率條件照常判斷','〔基〕毛利率沒有連 2 季下滑',{m:J},{v:false}));
C.push(evalCk('沒有跳動：季線條件照常','〔技〕收盤低於季線 20% 以上',{m:Object.assign({},J,{jp:null})},{v:true}));
// 系統性下跌的三項客觀檢查（2026-11-24）：exSys
function sysCk(name,o,want){ctx.__o=o;run(`for(const k in CKM)delete CKM[k];PXH={'2026-11-04':{'9999':100,'0050':100}};S={bm:'0050',outlook:{},trades:[],strategies:[{id:'S01',exit:'1. 理由失效：月營收年增率轉負連 2 個月，全部賣出'}],theses:[],px:{'9999':__o.px,'0050':__o.bm}};
 CK={d:'2026-11-10',f:${JSON.stringify(F)},s:{'9999':${JSON.stringify(F)}.map(k=>({c:__o.px,ry:__o.ry,rLag:0})[k]??null)},rM:'2026-10',mkt:{taiex:{c:__o.tx,hi250:100,m20:90,m60:95}}};
 __r=exSys({id:'T1',code:'9999',sid:'S01',status:'hold',created:'2026-11-04'})`);
 const r=ctx.__r,got=r?r.sys:undefined,ok=got===want;console.log(`${ok?'✓':'✗'} ${name}${ok?'':`：預期 ${want}，得到 ${got}｜${r&&r.txt}`}`);return ok}
C.push(sysCk('大盤 −12%、個股 −15% vs 0050 −12%、理由失效沒成立 → 符合',{tx:88,px:85,bm:88,ry:[5,3,1,2,1,3]},true));
C.push(sysCk('個股 −30% 比 0050 −12% × 1.5 多 → 不符合',{tx:88,px:70,bm:88,ry:[5,3,1,2,1,3]},false));
C.push(sysCk('理由失效成立 → 不符合',{tx:88,px:85,bm:88,ry:[5,3,1,2,-1,-3]},false));
C.push(sysCk('0050 反彈 +3%、個股 +1%：落後 2 點在容許內 → 符合',{tx:88,px:101,bm:103,ry:[5,3,1,2,1,3]},true));
C.push(sysCk('大盤只跌 5% → 不符合',{tx:95,px:94,bm:95,ry:[5,3,1,2,1,3]},false));
// ② 的基準改用同族群中位數（2026-12-07）：至少 5 檔有價格；不到 5 檔改比基準 ETF。虛構代號與數字
function peerCk(name,o,want){ctx.__o=o;run(`{for(const k in CKM)delete CKM[k];const P0={'9999':100,'0050':100};for(let i=0;i<__o.peers.length;i++)P0['T'+i]=100;PXH={'2026-11-04':P0};
 PXL={};__o.peers.forEach((v,i)=>PXL['T'+i]={v,d:'2026-11-10'});grpPeers=c=>({n:'測試族群',L:__o.peers.map((v,i)=>'T'+i)});
 S={bm:'0050',outlook:{},trades:[],strategies:[{id:'S01',exit:'1. 理由失效：月營收年增率轉負連 2 個月，全部賣出'}],theses:[],px:{'9999':__o.px,'0050':__o.bm}};
 CK={d:'2026-11-10',f:${JSON.stringify(F)},s:{'9999':${JSON.stringify(F)}.map(k=>({c:__o.px,ry:[5,3,1,2,1,3],rLag:0})[k]??null)},rM:'2026-10',mkt:{taiex:{c:88,hi250:100,m20:90,m60:95}}};
 __r=exSys({id:'T1',code:'9999',sid:'S01',status:'hold',created:'2026-11-04'});delete globalThis.grpPeers;PXL=undefined}`);
 const r=ctx.__r,got=r?[r.sys,/同族群/.test(r.bl)]:undefined,ok=JSON.stringify(got)===JSON.stringify(want);console.log(`${ok?'✓':'✗'} ${name}${ok?'':`：預期 ${JSON.stringify(want)}，得到 ${JSON.stringify(got)}｜${r&&r.txt}`}`);return ok}
C.push(peerCk('同族群中位數 −20%、個股 −25%（0050 −5%）→ 用族群比，符合',{px:75,bm:95,peers:[78,80,80,82,85]},[true,true]));
C.push(peerCk('同族群只有 4 檔有價格 → 改比 0050，不符合',{px:75,bm:95,peers:[78,80,82,85]},[false,false]));
C.push(peerCk('同族群中位數 −5%、個股 −25% → 不符合',{px:75,bm:88,peers:[90,94,95,96,99,100]},[false,true]));
// 系統性下跌停損（2026-12-07）：只套用到跟隨有填 sysStop 的版本的論點；三項都成立時停損改用均價 −N%，技術出場暫停
function sysStopCk(name,o,want){ctx.__o=o;run(`{for(const k in CKM)delete CKM[k];PXH={'2026-11-04':{'9999':100,'0050':100}};PXL=undefined;
 const ex='1. 理由失效：月營收年增率轉負連 2 個月，全部賣出\\n2. 趨勢轉弱：收盤跌破季線，全部賣出\\n3. 停損：跌破均價 −10%，全部賣出';
 const v1={name:'測試',exit:ex,riskPct:'1'},v2=Object.assign({},v1,{sysStop:'20'});
 S={bm:'0050',outlook:{},init:[],rules:[],events:[],strategies:[Object.assign({id:'S01',ver:2,hist:[{ver:1,date:'2026-10-01',reason:'初版',snap:v1},{ver:2,date:'2026-11-01',reason:'加系統性下跌停損',snap:v2}]},v2)],
  theses:[{id:'T1',code:'9999',sid:'S01',sver:__o.sver,status:'hold',created:'2026-11-04',stop:'90'}],
  trades:[{id:'x1',dt:'2026-11-04',k:'buy',ac:'a',n:'9999',q:1000,px:100,thesisId:'T1'}],px:{'9999':__o.px,'0050':__o.bm},pxd:{},pxa:{}};
 CK={d:'2026-11-10',f:${JSON.stringify(F)},s:{'9999':${JSON.stringify(F)}.map(k=>({c:__o.px,ry:[5,3,1,2,1,3],rLag:0,m60:__o.px+5})[k]??null)},rM:'2026-10',mkt:{taiex:{c:__o.tx,hi250:100,m20:90,m60:95}}};
 const A=stAlerts(S).filter(a=>a.th=='T1'&&/^(stop|exit|sys)$/.test(a.k));__r=A.map(a=>a.k+(a.sys?'@'+a.sys:'')).sort().join(',')}`);
 const got=ctx.__r,ok=got===want;console.log(`${ok?'✓':'✗'} ${name}${ok?'':`：預期 ${want}，得到 ${got}`}`);return ok}
// 照規則部分賣出（2026-12-10）：盤中先賣一半（收盤還沒到觸發價），這條不再列在接近觸發／要動作，收盤條件不成立也不解除；之後加碼才重新判斷
function soldCk(name,o,want){ctx.__o=o;run(`{for(const k in CKM)delete CKM[k];PXH={};PXL=undefined;
 const ex='1. 停利：本益比回到近 5 年區間上緣，先賣一半\\n2. 停損：跌破均價 −10%，全部賣出';
 S={bm:'0050',outlook:{},init:[],rules:[],events:[],strategies:[{id:'S01',ver:1,name:'測試',exit:ex,riskPct:'1',hist:[]}],
  theses:[{id:'T1',code:'9999',sid:'S01',sver:1,status:'hold',created:'2026-11-04',stop:'80'}],
  trades:[{id:'x1',dt:'2026-11-04',k:'buy',ac:'a',n:'9999',q:200,px:90,thesisId:'T1'}].concat(__o.tr||[]),px:{'9999':__o.px},pxd:{},pxa:{}};
 CK={d:'2026-11-10',f:${JSON.stringify(F)},s:{'9999':${JSON.stringify(F)}.map(k=>({c:__o.px,pe:__o.pe,peHi5:25,ry:[5,3,1,2,1,3],rLag:0})[k]??null)},rM:'2026-10',mkt:{taiex:{c:100,hi250:100}}};
 const T=S.theses[0];if(__o.sold){exMark(T,'1','sell','','2026-11-11');Object.assign(T.exAck['1'],{q:100,px:105,tr:'x2'})}
 const re=exRearm(T),tg=exTrig(T).filter(o=>o.key=='1').length,al=stAlerts(S).filter(a=>a.th=='T1'&&a.k=='exit'&&a.key=='1').length;
 __r=[tg?'near':'',al?'alert':'',(T.exAck||{})['1']?'ack':'',re?'rearm':''].filter(Boolean).join(',')||'none'}`);
 const got=ctx.__r,ok=got===want;console.log(`${ok?'✓':'✗'} ${name}${ok?'':`：預期 ${want}，得到 ${got}`}`);return ok}
const sell2={id:'x2',dt:'2026-11-11',k:'sell',ac:'a',n:'9999',q:100,px:105,thesisId:'T1',sig:'T1|1'};
C.push(soldCk('還沒賣：本益比離上緣 4.2% → 列在接近觸發',{px:100,pe:24},'near'));
C.push(soldCk('盤中已照規則賣一半、收盤還沒到 → 不列、不解除',{px:100,pe:24,tr:[sell2],sold:1},'ack'));
C.push(soldCk('已照規則賣一半、之後收盤到上緣 → 不再提醒賣剩下的一半',{px:105,pe:26.25,tr:[sell2],sold:1},'ack'));
C.push(soldCk('連到的那筆賣出已經刪掉 → 不算賣過、重新列在接近觸發',{px:100,pe:24,tr:[],sold:1},'near,rearm'));
C.push(soldCk('賣一半之後又加碼（部位重建）→ 重新判斷',{px:100,pe:24,tr:[sell2,{id:'x3',dt:'2026-11-12',k:'buy',ac:'a',n:'9999',q:100,px:98,thesisId:'T1'}],sold:1},'near,rearm'));
C.push(sysStopCk('新版論點、系統性下跌、現價 85 → 只提醒停損改用 −20%（跌破季線、停損暫停）',{sver:2,px:85,bm:88,tx:88},'sys'));
C.push(sysStopCk('新版論點、系統性下跌、現價 78（0050 −15%）→ 跌破均價 −20%（均價含手續費 100.14 → 80.11）',{sver:2,px:78,bm:85,tx:88},'stop@80.11'));
C.push(sysStopCk('舊版論點（沒有 sysStop）→ 照原本停損價、跌破季線',{sver:1,px:85,bm:88,tx:88},'exit,stop'));
C.push(sysStopCk('新版論點、大盤只跌 5%（不是系統性）→ 照原本規則',{sver:2,px:85,bm:95,tx:95},'exit,stop'));
// 不照做之後多成立一段（2026-12-14）：「A 或 B」的規則不照做時記下當時成立的段落，之後多一段成立就重新提醒
function newCk(name,o,want){ctx.__o=o;run(`{for(const k in CKM)delete CKM[k];PXH={};PXL=undefined;
 const ex='1. 理由失效：月營收年增率轉負連 2 個月，或毛利率連 2 季下滑，全部賣出';
 S={bm:'0050',outlook:{},init:[],rules:[],events:[],strategies:[{id:'S01',ver:1,name:'測試',exit:ex,riskPct:'1',hist:[]}],
  theses:[{id:'T1',code:'9999',sid:'S01',sver:1,status:'hold',created:'2026-11-04',stop:'50'}],
  trades:[{id:'x1',dt:'2026-11-04',k:'buy',ac:'a',n:'9999',q:200,px:90,thesisId:'T1'}],px:{'9999':90},pxd:{},pxa:{}};
 const mk=ry=>({d:'2026-11-10',f:${JSON.stringify(F)},s:{'9999':${JSON.stringify(F)}.map(k=>({c:90,ry,gm:[35,34,32,30],rLag:0})[k]??null)},rM:'2026-10',mkt:{taiex:{c:100,hi250:100}}});
 const T=S.theses[0];CK=mk(__o.ry0);for(const k in CKM)delete CKM[k];
 if(__o.legacy)T.exAck={'1':{d:'2026-11-17',k:'skip',n:'毛利率是一次性'}};else{exMark(T,'1','skip','毛利率是一次性','2026-11-17')}
 const h0=((T.exAck||{})['1']||{}).hits;CK=mk(__o.ry1);for(const k in CKM)delete CKM[k];
 const re=exRearm(T),al=stAlerts(S).filter(a=>a.th=='T1'&&a.k=='exit'&&a.key=='1');
 if(__o.again&&al.length){exMark(T,'1','skip','兩個都看過','2026-11-20')}
 __r=[h0?'hits:'+h0.length:'',al.length?'alert':'',(T.exAck||{})['1']?'ack':'',re?'rearm':'',T.exNew&&T.exNew['1']?'new':'',al.length&&/新成立：月營收/.test(al[0].t)?'txt':'',al.length&&/沒有記下/.test(exNewTxt(T,'1'))?'legacy':'',__o.again?'hits2:'+((T.exAck['1']||{}).hits||[]).length:''].filter(Boolean).join(',')||'none'}`);
 const got=ctx.__r,ok=got===want;console.log(`${ok?'✓':'✗'} ${name}${ok?'':`：預期 ${want}，得到 ${got}`}`);return ok}
C.push(newCk('只有毛利率成立時不照做 → 記下 1 段；之後沒有新的 → 不提醒',{ry0:[5,3,1],ry1:[5,3,1]},'hits:1,ack'));
C.push(newCk('只有毛利率時不照做，之後月營收也轉負 → 解除不照做、重新提醒並寫「新成立」',{ry0:[5,3,1],ry1:[4,-1,-2]},'hits:1,alert,rearm,new,txt'));
C.push(newCk('重新提醒後再選不照做 → 記下 2 段、「新成立」清掉',{ry0:[5,3,1],ry1:[4,-1,-2],again:1},'hits:1,alert,ack,rearm,txt,hits2:2'));
C.push(newCk('舊的不照做（沒記段落）、現在 2 段成立 → 重新提醒一次',{ry0:[-2,-1,4],ry1:[4,-1,-2],legacy:1},'alert,rearm,new,txt,legacy'));
C.push(newCk('舊的不照做（沒記段落）、現在只有 1 段 → 當成那一段、不提醒',{ry0:[5,3,1],ry1:[5,3,1],legacy:1},'ack,rearm'));
// 部位風險提醒用論點跟隨的版本的每筆風險（2026-12-07）：v1 每筆 5%、v2 每筆 1%；部位風險 3%
function rkCk(name,sver,want){ctx.__v=sver;run(`{const v1={name:'測試',riskPct:'5'},v2={name:'測試',riskPct:'1'};
 S={bm:'0050',outlook:{},init:[],rules:[],events:[],Wa:100,strategies:[Object.assign({id:'S01',ver:2,hist:[{ver:1,date:'2026-10-01',reason:'初版',snap:v1},{ver:2,date:'2026-11-01',reason:'調低每筆風險',snap:v2}]},v2)],
  theses:[{id:'T1',code:'9999',sid:'S01',sver:__v,status:'hold',created:'2026-11-04',stop:'70'}],trades:[{id:'x1',dt:'2026-11-04',k:'buy',ac:'a',n:'9999',q:1000,px:100,thesisId:'T1'}],px:{'9999':100,'0050':100},pxd:{},pxa:{}};CK=null;
 __r=stAlerts(S).some(a=>a.k=='risk')}`);const got=ctx.__r,ok=got===want;console.log(`${ok?'✓':'✗'} ${name}${ok?'':`：預期 ${want}，得到 ${got}`}`);return ok}
C.push(rkCk('跟隨 v1（每筆 5%）→ 不提醒',1,false));
C.push(rkCk('跟隨 v2（每筆 1%）→ 提醒',2,true));
// 到期事件只提醒還有持股、進行中論點或觀察名單的股票；同一天同一檔同類型合併（2026-12-09）。虛構代號與數字
{run(`{S={bm:'0050',outlook:{},init:[],rules:[],strategies:[],theses:[{id:'T9',code:'2454',sid:'U',status:'plan'}],watch:[{c:'1101',sid:'X'}],px:{},pxd:{},pxa:{},
 trades:[{id:'b1',dt:'2026-10-01',k:'buy',ac:'a',n:'2330',q:10,px:500},{id:'b2',dt:'2026-10-01',k:'buy',ac:'a',n:'3008',q:10,px:500},{id:'s2',dt:'2026-11-01',k:'sell',ac:'a',n:'3008',q:10,px:520}],
 events:[{id:'e1',date:'2026-11-10',code:'2330',type:'營收'},{id:'e2',date:'2026-11-10',code:'2330',type:'營收',note:'看年增率'},{id:'e3',date:'2026-11-10',code:'3008',type:'營收'},
  {id:'e4',date:'2026-11-10',code:'2454',type:'營收'},{id:'e5',date:'2026-11-10',code:'1101',type:'營收'},{id:'e6',date:'2026-11-10',code:'',type:'營收公布期限'}]};CK=null;
 __r=stAlerts(S).filter(a=>a.k=='ev').map(a=>(a.evs||[a.ev]).join('+')).sort().join(',')}`);
 const got=ctx.__r,want='e1+e2,e4,e5,e6',ok=got===want;console.log(`${ok?'✓':'✗'} 到期事件：賣光的不提醒、持股／論點／觀察名單／沒代號的照列、同類型合併${ok?'':`：預期 ${want}，得到 ${got}`}`);C.push(ok)}
{const t=[['2026-05-31','2026-02-28'],['2026-11-11','2026-08-11'],['2026-03-31','2025-12-31']].every(([a,b])=>run(`ckAddM('${a}',-3)`)==b);console.log(`${t?'✓':'✗'} 往前 3 個月（月底對齊）`);C.push(t)}
const bad=C.filter(x=>!x).length;console.log(`\n${C.length-bad}／${C.length} 通過`);if(bad)process.exit(1);
