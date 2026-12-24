// 美股計算測試（代號與數字都是虛構的）：node tools/test/us-test.mjs
// 1) 含 us 的設定檔：migrate() 後 us 原樣保留；信貸與台股資產的輸出和沒有 us 時逐字相同
// 2) 快照計算、跨帳戶合併、配置、匯率、總覽、提醒、變動紀錄和手算答案一致
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),TODAY='2026-11-10';
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const src=['js/engine.js','js/strategy-engine.js','js/asset-engine.js','js/us-engine.js'].map(rd).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
const noop=()=>null,el={style:{},classList:{add(){},remove(){},toggle(){}},appendChild(){},setAttribute(){}};
const ctx=vm.createContext({console,document:{getElementById:noop,querySelector:noop,querySelectorAll:()=>[],addEventListener(){},createElement:()=>el,body:el},localStorage:{getItem:noop,setItem(){}},navigator:{},location:{href:''},setTimeout,fetch:async()=>({ok:false})});ctx.window=ctx;
vm.runInContext(src+'\n;globalThis.__E={migrate,settle,project,planInit,forecast,loanS,aprLoan,breakeven,cashflow,asSum,asRows,asVsBm,asGroups,asOpenRisk,asTrend,usDef,usAcctDef,usOn,usNewId,usPx,usClean,usAcctCalc,usCalc,usAlloc,usFx,usAlerts,usAllView,usDiff,usDays,usAuto,usExpDay,usWeekdays,usMacTw,usWOpt,usWatch,usThemes,usThemeCols,usHistAdd,usPasteApply,usPastePx,usTxApply,usDripUndo,usDripQ,usTxUndo,usRealized,usNyDay,usCashApply,usCashUndo,usHistShift,usEvMarks,usDayChg,usTrend,usEstTxt,usLogDelta};',ctx);const E=ctx.__E;
const US=JSON.parse(rd('tools/test/us/us-block.json'));let bad=0,n=0;
const ok=(c,m)=>{n++;if(!c){bad++;console.log('✗ '+m)}else console.log('✓ '+m)};
const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m+(JSON.stringify(a)===JSON.stringify(b)?'':`：得到 ${JSON.stringify(a)}，預期 ${JSON.stringify(b)}`));
const near=(a,b,m)=>ok(Math.abs(a-b)<1e-6,m+(Math.abs(a-b)<1e-6?'':`：得到 ${a}，預期 ${b}`));

// ---- 1) 不影響信貸與台股
function out(raw){const m=E.migrate(raw),S=m.o,rec=E.project(S,E.planInit(S)),fc=E.forecast(S);
 const loan=JSON.stringify({ln:E.loanS(S,0),le:E.loanS(S,1),apr:E.aprLoan(S),rec,fc:fc.rec,be:E.breakeven(S),st:[...(S.snaps||[]),S.cur].map(s=>E.settle(S,s)),cf:E.cashflow(S)});
 let tw='';try{tw=JSON.stringify({sum:E.asSum(S),p:E.asSum(S,'p'),a:E.asSum(S,'a'),rows:E.asRows(S),bm:E.asVsBm(S),g:E.asGroups(S),risk:E.asOpenRisk(S),tr:E.asTrend(S)})}catch(e){tw='ERR '+e.message}
 return{S,loan,tw}}
for(const f of fs.readdirSync(path.join(ROOT,'tools/test/fixtures')).filter(f=>f.endsWith('.json')).sort()){
 const raw=JSON.parse(rd('tools/test/fixtures/'+f)),a=out(JSON.parse(JSON.stringify(raw))),b=out(Object.assign(JSON.parse(JSON.stringify(raw)),{us:JSON.parse(JSON.stringify(US))}));
 eq(b.S.us,US,f+'：migrate() 後 us 原樣保留');ok(a.loan===b.loan,f+'：信貸輸出逐字相同（'+a.loan.length+' 字）');
 ok(!a.tw.startsWith('ERR')&&a.tw===b.tw,f+'：台股資產輸出逐字相同（'+a.tw.length+' 字）'+(a.tw.startsWith('ERR')?' '+a.tw:''));
 ok(a.S.us===undefined,f+'：沒有 us 的設定檔不會被加上 us');ok(!E.usOn(a.S)&&E.usOn(b.S),f+'：usOn 判斷')}
ok(!E.usOn({us:Object.assign({},US,{on:false})}),'us.on 不是 true 時當作沒有美股');

// ---- 2) 手算答案
const before=JSON.stringify(US),T=E.usCalc(US,null),A=Object.fromEntries(T.accts.map(a=>[a.id,a])),R=Object.fromEntries(T.rows.map(r=>[r.n,r]));
eq([A.a1.mvC,A.a1.costC,A.a1.plC,A.a1.plBase,A.a1.cashC,A.a1.valC,A.a1.noCost],[188025,150025,23000,150025,123456,311481,1],'帳戶一：市值、成本、損益、現金、總值');
near(A.a1.plp,23000/150025*100,'帳戶一：損益 %');
eq([A.a2.mvC,A.a2.costC,A.a2.plC,A.a2.cashC,A.a2.cashNull,A.a2.valC,A.a2.noCost],[124738,70000,-7000,0,true,124738,1],'帳戶二：沒填成本的那檔只算市值、現金沒填當 0');
eq([A.a3.mvC,A.a3.costC,A.a3.plC,A.a3.plBase,A.a3.valC,A.a3.miss],[31515,73000,-1485,33000,31515,['EEE']],'帳戶三：沒有現價的那檔不算市值與損益');
eq([T.mvC,T.cashC,T.valC,T.costC,T.plC,T.plBase,T.noCost,T.miss],[344278,123456,467734,293025,14515,253025,2,['EEE']],'美股合計');
near(T.plp,14515/253025*100,'美股合計：損益 %');
eq([R.AAA.q,R.AAA.cC,R.AAA.cQ,R.AAA.avg,R.AAA.allCost,R.AAA.mvC,R.AAA.plC,R.AAA.parts.length],[15.123456,100000,10,100,false,182238,20500,2],'合併 AAA：股數相加、均價只算有成本的那部分');
eq([R.BBB.q,R.BBB.cC,R.BBB.avg,R.BBB.allCost,R.BBB.mvC,R.BBB.plC],[4,83025,207.5625,true,84040,1015],'合併 BBB');
eq([R.EEE.mvC,R.EEE.plC,R.EEE.w,R.EEE.px],[null,null,null,null],'沒有現價的 EEE');
near(R.AAA.w,182238/344278*100,'AAA 占美股持股');eq([R.AAA.name,R.AAA.tag,R.CCC.tag],['測試公司 A','測試主題一',''],'名稱與主題');
const al=E.usAlloc(T);eq(al.top.map(x=>x.n),['AAA','BBB','DDD'],'前三大');near(al.top3,(182238+84040+63000)/344278*100,'前三大占比');
eq(al.byAcct.map(x=>x.name),['測試海外券商','測試員工認股','測試複委託'],'各帳戶占比排序');near(al.stockP+al.cashP,100,'持股＋現金＝100%');
eq(al.byTag.map(x=>x.tag),['測試主題一','測試主題二','未標籤'],'主題占比');
// 現價：自動價與手填價取日期較新的
eq(E.usPx(US,'aaa',{d:'2026-11-11',px:{AAA:130}}),{v:130,d:'2026-11-11',src:'a'},'自動價比較新 → 用自動價');
eq(E.usPx(US,'AAA',{d:'2026-11-09',px:{AAA:130}}),{v:120.5,d:'2026-11-10',src:'m'},'手填價比較新 → 用手填價');
eq(E.usPx(US,'AAA',{d:'2026-11-10',px:{AAA:130}}).src,'a','同一天 → 用自動價');eq(E.usPx(US,'EEE',null),null,'都沒有 → null');
// 整理持股
eq(E.usClean([{n:' aaa ',q:'1.2345678',c0:'10.555'},{n:'AAA',q:2,c0:5},{n:'bbb',q:0,c0:1},{n:'',q:3},{n:'CCC',q:1,c0:''}]),[{n:'AAA',q:3.234568,c0:15.56},{n:'CCC',q:1,c0:null}],'整理：大寫、同代號合併、6 位小數、去掉 0 股');
// 公司給的股票（2026-11-30）：成本 0 算有填；損益金額算進去，報酬率只算自己買的
eq(E.usClean([{n:'rsu',q:7,c0:0},{n:'ZZZ',q:1,c0:''}]),[{n:'RSU',q:7,c0:0},{n:'ZZZ',q:1,c0:null}],'整理：成本 0 保留 0、空白才是沒填');
{const U={on:true,v:1,accts:[{id:'b1',name:'自己買',items:[{n:'XYZ',q:10,c0:1000}]},{id:'b2',name:'公司給',items:[{n:'XYZ',q:5,c0:0},{n:'QQQ',q:2,c0:0}]}],px:{XYZ:150,QQQ:50},pxd:{XYZ:'2026-11-30',QQQ:'2026-11-30'}};
 const Tz=E.usCalc(U,null),Az=Object.fromEntries(Tz.accts.map(a=>[a.id,a])),Rz=Object.fromEntries(Tz.rows.map(r=>[r.n,r]));
 eq([Az.b2.mvC,Az.b2.plC,Az.b2.plBase,Az.b2.freeC,Az.b2.plN,Az.b2.plp,Az.b2.noCost],[85000,85000,0,85000,2,null,0],'公司給的帳戶：損益＝市值、沒有報酬率、不算沒填成本');
 eq([Tz.plC,Tz.plBase,Tz.freeC,Tz.plN],[135000,100000,85000,3],'合計：損益含公司給的、報酬率的分母只有自己買的');near(Tz.plp,50000/100000*100,'合計報酬率只算自己買的');
 eq([Rz.XYZ.q,Rz.XYZ.cQ,Rz.XYZ.freeQ,Rz.XYZ.avg,Rz.XYZ.plC,Rz.XYZ.free,Rz.XYZ.allCost],[15,10,5,100,125000,false,true],'同一檔混合：均價只算自己買的、損益兩者都算');near(Rz.XYZ.plp,50,'同一檔混合：報酬率只算自己買的');
 eq([Rz.QQQ.free,Rz.QQQ.avg,Rz.QQQ.plp,Rz.QQQ.plC],[true,0,null,10000],'全部是公司給的：均價 0、沒有報酬率');
 const P=E.usPasteApply({name:'公司給',items:[{n:'XYZ',q:5,c0:null}]},{items:[{code:'XYZ',qty:5,cost:0}]},false);eq(P.after.items,[{n:'XYZ',q:5,c0:0}],'貼上：cost 0 當成公司給的')}
// 匯率
eq(E.usFx({d:'2026-11-13',buy:32.0,sell:32.1},null,null),{v:32.05,d:'2026-11-13',src:'bot',o:0},'匯率：臺銀即期中價');
eq(E.usFx({d:'2026-11-13',buy:32.0,sell:32.1},{d:'2026-11-13',v:32.2,src:'x'},{d:'2026-11-14',v:32.3}).src,'manual','匯率：手填比較新就用手填');
eq(E.usFx(null,{d:'2026-11-13',v:32.2,src:'x'},{d:'2026-11-13',v:32.3}).src,'alt','匯率：同一天備援先於手填');eq(E.usFx(null,null,null),null,'匯率：都沒有');
// 總覽
const fx=E.usFx({d:'2026-11-13',buy:32.0,sell:32.1},null,null),V=E.usAllView({p:1e6,a:2e6,cash:3e5},T,fx,1e6);
eq([V.tot,V.twd,V.usd,V.segs.map(s=>s.v)],[3449909,3300000,149909,[1000000,2000000,300000,110341,39568]],'總覽：新台幣全資產與五段');
near(V.loan.p,1e6/3449909*100,'信貸餘額 ÷ 全資產');near(V.ccy[0].p+V.ccy[1].p,100,'幣別曝險合計 100%');
const V2=E.usAllView({p:1e6,a:2e6,cash:null},T,null,null);eq([V2.tot,V2.noFx,V2.cashNull,V2.loan],[3000000,true,true,null],'總覽：沒有匯率時只算台股並標示');
// 提醒
const AL=E.usAlerts(US,T,fx,'2026-11-14').map(a=>a.k+':'+(a.codes||a.id||''));eq(AL,['nopx:EEE','oldpx:CCC','acct:a2'],'提醒：沒有現價、手填價超過 30 天、帳戶超過 90 天');
eq(E.usAlerts(US,T,null,'2026-11-14').some(a=>a.k=='fx'),true,'提醒：沒有匯率');
// 變動紀錄
eq(E.usDiff(US.accts[0],{name:'測試海外券商',cash:1000,items:[{n:'AAA',q:12,c0:1250},{n:'BBB',q:2.5,c0:500.25},{n:'FFF',q:1,c0:null}]}),['AAA 10 → 12 股','AAA 成本 1000 → 1250','FFF 新增 1 股','CCC 移除（原 3 股）','現金 1234.56 → 1000'],'變動紀錄');
eq(E.usDiff(US.accts[0],JSON.parse(JSON.stringify(US.accts[0]))),[],'沒有變動 → 空的');
eq(E.usNewId(US),'a4','新帳戶編號');ok(JSON.stringify(US)===before,'計算過程沒有改到 us');
// ---- 3) B 批：自動現價、要注意的事、跨市場主題、走勢、貼上更新
const AU=E.usAuto({d:'2026-11-12',upd:'x',px:{AAA:126.525,BBB:210.1,'ZZZ.B':10,EEE:25},pv:{AAA:120.5,BBB:212,EEE:26,'ZZZ.B':10}});
eq([AU.px['ZZZ-B'],AU.px['ZZZ.B']],[10,10],'自動價：類股代號兩種寫法都查得到');eq(E.usAuto(null),null,'沒有價格檔 → null');
const T2=E.usCalc(US,AU),R2=Object.fromEntries(T2.rows.map(r=>[r.n,r]));
eq([R2.AAA.px,R2.AAA.src,R2.EEE.px,R2.EEE.src,R2.CCC.src,T2.miss],[126.525,'a',25,'a','m',[]],'有自動價：AAA 用比較新的自動價、EEE 補上現價、CCC 不在範圍用手填');
eq(R2.AAA.mvC,Math.round(10*126.525*100)+Math.round(5.123456*126.525*100),'自動價算市值');
eq([E.usWeekdays('2026-11-13','2026-11-16'),E.usWeekdays('2026-11-13','2026-11-18'),E.usWeekdays('2026-11-13','2026-11-13')],[1,3,0],'平日天數（跳過週末）');
eq([E.usMacTw({d:'2026-12-09',k:'fomc'}),E.usMacTw({d:'2026-12-10',k:'cpi'})],[{d:'2026-12-10',when:'凌晨'},{d:'2026-12-10',when:'晚上'}],'總經換成台灣日期');
const EV={earn:{AAA:{d:'2026-11-19',t:'post'},BBB:{d:'2026-11-12',t:'pre'},DDD:{d:'2027-02-01',t:''},QQQQ:{d:'2026-11-15',t:''}}},MC={ev:[{d:'2026-11-17',k:'fomc'},{d:'2026-11-14',k:'cpi'},{d:'2026-12-20',k:'jobs'},{d:'2026-11-10',k:'jobs'}]};
const W=E.usWatch(US,T2,AU,EV,MC,'2026-11-14').map(w=>w.k+':'+(w.n||w.mk||''));
eq(W,['earnDone:BBB','move:AAA','macro:cpi','cap:AAA','macro:fomc','earn:AAA'],'要注意：BBB 財報後檢查、AAA 單日 +5.0%、今天 CPI（先列緊急的），再來 AAA 超過占比上限、聯準會、AAA 5 天後財報；不是持股的不列');
eq(E.usWatch(US,T2,AU,EV,MC,'2026-11-19').some(w=>w.k=='stale'),true,'價格超過 3 個平日沒更新 → 提醒');
// 應有交易日（美東）：收盤 3 小時後才算當天；週末、休市日往前找；提早收盤用提早的時間（2026-11-17）
const HOL={us:['2026-11-26'],usEarly:{'2026-11-27':'13:00'}},at=s=>new Date(s);
eq([E.usExpDay(at('2026-11-17T00:05:00Z'),HOL),E.usExpDay(at('2026-11-17T00:00:00Z')-36e5*1,HOL)],['2026-11-16','2026-11-13'],'週一美東 19:05 → 當天；18:00（台灣週二 07:00）→ 還要求上週五');
eq(E.usExpDay(at('2026-11-17T02:05:00Z'),HOL),'2026-11-16','台灣週二 10:05（今天的狀況）→ 應該要有週一 11/16');
eq(E.usExpDay(at('2026-11-15T04:00:00Z'),HOL),'2026-11-13','週末 → 上週五');
eq(E.usExpDay(at('2026-11-27T04:00:00Z'),HOL),'2026-11-25','感恩節（休市）→ 前一個交易日');
eq([E.usExpDay(at('2026-11-27T20:59:00Z'),HOL),E.usExpDay(at('2026-11-27T21:00:00Z'),HOL)],['2026-11-25','2026-11-27'],'提早收盤 13:00 → 16:00 起算當天');
const WS=x=>E.usWatch(US,T2,AU,EV,MC,'2026-11-13',x).filter(w=>w.k=='stale');
eq([WS('2026-11-13').length,WS('2026-11-12').length],[1,0],'有應有交易日：價格 11/12 < 11/13 → 馬上提醒（不用等 3 個平日）；一樣就不提醒');
eq(WS('2026-11-13')[0].t.includes('應該要有 2026-11-13'),true,'提醒寫明應該要有哪天');
eq(E.usWatch(US,T2,AU,EV,MC,'2026-11-13','2026-11-13')[0].k,'stale','過期提醒排在最前面');
eq(E.usWatch(Object.assign({},US,{watch:{mv:8,cap:60}}),T2,AU,null,null,'2026-11-14'),[],'門檻調高、沒有事件 → 沒有提醒');
eq(E.usWOpt(US),{mv:5,cap:30},'預設門檻：單日 5%、單一持股 30%');
const TH=E.usThemes({'測試主題一':500000,'台股主題':200000},T,fx,3449909);
eq(TH.map(x=>[x.g,Math.round(x.tw),Math.round(x.us)]),[['測試主題一',500000,58407],['台股主題',200000,0],['測試主題二',0,26935],['美股（未分主題）',0,24999]],'跨市場主題：同名主題台股＋美股相加');
near(TH[0].p,(500000+1822.38*32.05)/3449909*100,'跨市場主題占全資產');eq(E.usThemes({a:1},T,null,100).map(x=>x.us),[0],'沒有匯率時只算台股');
{const C=E.usThemeCols({'測試主題一':500000,'台股主題':200000,'A':10,'B':9,'C':8,'D':7},{'測試 ETF':300000},T,fx,3449909,5);
 eq(C.tw.rows.map(x=>x.g),['測試主題一','測試 ETF','台股主題','A','B','其他 2 項'],'主題分兩欄：台股含 ETF、依金額排序、前 5 之後合成其他');
 eq(Math.round(C.tw.rows.at(-1).v),15,'其他＝剩下的加總');
 eq(C.us.rows.map(x=>x.g),['測試主題一','測試主題二','DDD（未分主題）','CCC（未分主題）'],'美股依主題，沒填主題的用代號');
 eq(C.us.rows.some(x=>/（未分主題）$/.test(x.g)&&x.g!='美股（未分主題）'),true,'美股沒填主題的各自一列（代號＋未分主題），不再合成一格');
 near(C.tw.p+C.us.p,(1000034+TH.reduce((a,x)=>a+x.us,0))/3449909*100,'兩欄的占比合計＝台股（含 ETF）＋美股，占全資產');
 eq(E.usThemeCols({a:1},{},T,null,100).us.rows,[],'沒有匯率：美股欄是空的');}
let H=E.usHistAdd([],{d:'2026-11-13',usd:100},'2026-11-14');H=E.usHistAdd(H,{d:'2026-11-13',usd:120},'2026-11-14');H=E.usHistAdd(H,{d:'2026-11-12',usd:90},'2026-11-14');
eq(H.map(h=>h.d+':'+h.usd),['2026-11-12:90','2026-11-13:120'],'走勢：同一天只留最新一筆、依日期排序');
eq(E.usHistAdd([{d:'2025-08-03',usd:1},{d:'2025-08-20',usd:2},{d:'2025-09-05',usd:3},{d:'2026-01-02',usd:4},{d:'2026-01-09',usd:5}],{d:'2026-11-13',usd:9},'2026-11-14').map(h=>h.d),['2025-08-20','2025-09-05','2026-01-02','2026-01-09','2026-11-13'],'走勢：超過一年的每月只留最後一筆');
const P1=E.usPasteApply(US.accts[0],{account:'測試海外券商',cash:900,items:[{code:'aaa',qty:12,cost:1250,price:131},{code:'BBB',qty:2.5},{code:'FFF',qty:1,avg:20}]},false);
eq([P1.after.items,P1.after.cash,P1.px],[[{n:'AAA',q:12,c0:1250},{n:'BBB',q:2.5,c0:500.25},{n:'FFF',q:1,c0:20}],900,{AAA:131}],'貼上（整個覆寫）：沒帶成本的保留原成本、均價換成總額、帶現價');
eq(P1.diff,['AAA 10 → 12 股','AAA 成本 1000 → 1250','FFF 新增 1 股','CCC 移除（原 3 股）','現金 1234.56 → 900'],'貼上：差異清單');
const P2=E.usPasteApply(US.accts[0],{items:[{code:'AAA',qty:12}]},true);eq([P2.after.items.map(x=>x.n+':'+x.q),P2.after.cash,P2.diff],[['AAA:12','BBB:2.5','CCC:3'],1234.56,['AAA 10 → 12 股']],'貼上（只更新出現的代號）：其他不動、現金沒帶就不動');
eq(E.usPasteApply(US.accts[0],{cash:1234.56,items:US.accts[0].items.map(x=>({code:x.n,qty:x.q}))},false).diff,[],'貼同一份 → 沒有變動');
eq(E.usPastePx({AAA:131,ZZZ:9.5},{AAA:130},false),{ZZZ:9.5},'截圖現價：有自動收盤價的不帶（可能是延長時段價格），沒有的才帶');
eq(E.usPastePx({AAA:131,ZZZ:9.5},{AAA:130},true),{AAA:131,ZZZ:9.5},'截圖現價：勾「全部用截圖價」才連有自動價的也帶');
eq(E.usPastePx({AAA:131},null,false),{AAA:131},'截圖現價：讀不到自動價格檔時照帶');
eq(E.usPasteApply(null,{account:'新帳戶',items:[{code:'GGG',qty:3,cost:30},{code:'',qty:1},{code:'HHH'}]},false).bad,['有一筆沒有代號','HHH 沒有股數'],'貼上：缺代號、缺股數會列出來');
ok(JSON.stringify(US)===before,'B 批的計算也沒有改到 us');
// ---- 3) 記買進／賣出（虛構數字）
{const A0=US.accts[0],snap=JSON.stringify(US);
 const S1=E.usTxApply(A0,{k:'s',n:'aaa',q:4,px:130,fee:0.05,cash:1});
 eq([S1.items.find(x=>x.n=='AAA'),S1.cash,S1.rec.amtC,S1.rec.procC,S1.rec.costC,S1.rec.pnlC],[{n:'AAA',q:6,c0:600},1754.51,52000,51995,40000,11995],'賣出：照均價扣成本、實拿扣手續費、錢進現金、已實現損益');
 const S2=E.usTxApply(A0,{k:'s',n:'AAA',q:4,px:130,cost:350,cash:0});
 eq([S2.items.find(x=>x.n=='AAA').c0,S2.cash,S2.rec.pnlC],[650,1234.56,17000],'賣出：填券商的成本就用它；不勾現金時現金不動');
 const S3=E.usTxApply(A0,{k:'s',n:'BBB',q:2.5,px:200,cash:1});
 eq([S3.items.map(x=>x.n),S3.rec.costC,S3.rec.pnlC],[['AAA','CCC'],50025,-25],'賣光：這一檔移除、成本全部扣掉、虧損是負的');
 const S4=E.usTxApply(A0,{k:'s',n:'CCC',q:1,px:50,cash:1});
 eq([S4.items.find(x=>x.n=='CCC'),S4.rec.costC,S4.rec.pnlC],[{n:'CCC',q:2,c0:null},null,null],'賣出沒填成本的：股數照扣、損益算不出（null）');
 eq([E.usTxApply(A0,{k:'s',n:'AAA',q:11,px:1}).err,E.usTxApply(A0,{k:'s',n:'ZZZ',q:1,px:1}).err,E.usTxApply(A0,{k:'s',n:'AAA',q:1,px:0}).err,E.usTxApply(A0,{k:'s',n:'AAA',q:1,px:1,cost:2000}).err],
  ['這個帳戶只有 10 股 AAA（多 1 股，超過 5% 不會自動當成股利再投入；真的比較多就先到「更新部位」改股數）','這個帳戶沒有 ZZZ','成交價要大於 0','賣出部分的成本超過這一檔剩下的成本（1000.00）'],'賣出：股數超過、沒有這一檔、價格 0、成本超過都擋下');
 const B1=E.usTxApply(A0,{k:'b',n:'AAA',q:2,px:125,fee:1,cash:1});
 eq([B1.items.find(x=>x.n=='AAA'),B1.cash,B1.rec.costC,B1.rec.pnlC],[{n:'AAA',q:12,c0:1251},983.56,25100,null],'買進：股數、成本加上去（含手續費），現金扣掉');
 const B2=E.usTxApply(US.accts[1],{k:'b',n:'NEW',q:1.5,px:10,cash:0});
 eq([B2.items.find(x=>x.n=='NEW'),B2.cash],[{n:'NEW',q:1.5,c0:15},null],'買進新的一檔：新增，現金沒填的帳戶不勾就不動');
 eq(E.usTxApply(US.accts[2],{k:'b',n:'EEE',q:1,px:10,cash:1}).err,'這個帳戶的美元現金不夠；錢不是從帳戶現金出的就取消勾選','買進：現金不夠時擋下');
 eq(E.usTxApply(US.accts[1],{k:'b',n:'AAA',q:1,px:10,cash:0}).items.find(x=>x.n=='AAA').c0,null,'買進原本沒填成本的：成本維持沒填');
 // 還原：記一筆再刪掉，回到原來的部位
 for(const [m,A,t] of [['賣一部分',A0,{k:'s',n:'AAA',q:4,px:130,fee:0.05,cash:1}],['賣光',A0,{k:'s',n:'BBB',q:2.5,px:200,cash:1}],['賣沒填成本的',A0,{k:'s',n:'CCC',q:1,px:50,cash:0}],['買進',A0,{k:'b',n:'AAA',q:2,px:125,fee:1,cash:1}],['買新的',US.accts[1],{k:'b',n:'NEW',q:1.5,px:10,cash:0}],['現金沒填的帳戶賣出加現金',US.accts[1],{k:'s',n:'DDD',q:2,px:150,cash:1}]]){
  const r=E.usTxApply(A,t),u=E.usTxUndo({items:r.items,cash:r.cash},r.rec),key=L=>JSON.stringify(E.usClean(L).sort((a,b)=>a.n<b.n?-1:1));
  ok(key(u.items)==key(A.items)&&u.cash===A.cash,'刪除並還原（'+m+'）：回到原來的股數、成本、現金')}
 eq(E.usTxUndo({items:[{n:'AAA',q:1,c0:100}],cash:0},{k:'b',n:'AAA',q:2,costC:200,procC:200,cash:0}).err,'帳戶裡的 AAA 已經不到 2 股，還原不了','還原買進：之後股數變少就擋下（改用只刪紀錄）');
 eq(E.usTxUndo({items:[],cash:10},{k:'s',n:'AAA',q:1,costC:100,procC:5000,cash:1}).err,'帳戶現金已經比賣得的錢少，還原不了','還原賣出：現金不夠倒回就擋下');
 const tx=[{k:'s',d:'2026-12-18',n:'AAA',q:4,procC:51995,pnlC:11995,fx:32},{k:'b',d:'2026-12-10',n:'AAA',q:2,procC:25100,pnlC:null},{k:'s',d:'2026-03-01',n:'BBB',q:1,procC:100,pnlC:-25,fx:30},{k:'s',d:'2025-05-01',n:'AAA',q:1,procC:1,pnlC:500,fx:30},{k:'s',d:'2026-06-01',n:'CCC',q:1,procC:5000,pnlC:null}];
 const G=E.usRealized(tx,'2026');
 eq([G.n,G.pnlC,G.procC,G.noCost,G.twd,G.by.map(m=>m.n+':'+m.pnlC)],[3,11970,57095,1,3831,['AAA:11995','BBB:-25']],'已實現損益：只算當年的賣出、買進不算、沒成本的另外數、新台幣用每筆當時匯率');
 eq(E.usRealized(tx,'').pnlC,12470,'已實現損益：全部年度');
 eq([E.usNyDay(new Date('2026-12-18T16:56:00Z')),E.usNyDay(new Date('2026-12-19T04:30:00Z')),E.usNyDay(new Date('2026-07-01T03:59:00Z'))],['2026-12-18','2026-12-18','2026-06-30'],'成交日用美東日期（台灣週六凌晨＝美東週五）');
 ok(JSON.stringify(US)===snap,'記買賣的計算不會改到原本的帳戶')}
// ---- 4) 記現金（虛構數字）
{const A0=US.accts[0],A1=US.accts[1],snap=JSON.stringify(US);
 const I=E.usCashApply(A0,{k:'in',amt:100.5});eq([I.cash,I.rec],[1335.06,{k:'in',amtC:10050,cash:1}],'轉入：現金加上去');
 const O=E.usCashApply(A0,{k:'out',amt:234.56});eq([O.cash,O.rec.amtC],[1000,23456],'轉出：現金扣掉');
 eq(E.usCashApply(A0,{k:'out',amt:2000}).err,'這個帳戶的美元現金只有 1234.56','轉出超過現金就擋下');
 eq(E.usCashApply(A0,{k:'in',amt:0}).err,'金額要大於 0','金額 0 擋下');
 const N=E.usCashApply(A1,{k:'div',amt:12.34});eq([N.cash,N.rec],[12.34,{k:'div',amtC:1234,cash:1,cn:1}],'股利記進現金沒填的帳戶：從 0 起算並記下原本沒填');
 eq(E.usCashUndo({cash:N.cash},N.rec).cash,null,'還原：原本沒填的現金還原成沒填');
 eq(E.usCashUndo({cash:I.cash},I.rec).cash,1234.56,'還原轉入');eq(E.usCashUndo({cash:O.cash},O.rec).cash,1234.56,'還原轉出');
 eq(E.usCashUndo({cash:50},I.rec).err,'帳戶現金已經比這筆少，還原不了','還原轉入：現金已經不夠就擋下');
 const H=[{d:'2026-11-12',usd:1000,mv:1000,cash:0,a:{a1:600,a2:400}},{d:'2026-11-20',usd:1100,mv:1100,cash:0,a:{a1:700,a2:400}},{d:'2026-12-18',usd:1200,mv:1150,cash:50,a:{a1:800,a2:400}},{d:'2026-11-05',usd:900,mv:900,cash:0}];
 const R1=E.usHistShift(H,'2026-11-12',12345,'a1');
 eq([R1.n,R1.hist.map(h=>[h.d,h.usd,h.cash,h.a&&h.a.a1,h.a&&h.a.a2,h.mv])],[3,[['2026-11-12',1123.45,123.45,723.45,400,1000],['2026-11-20',1223.45,123.45,823.45,400,1100],['2026-12-18',1323.45,173.45,923.45,400,1150],['2026-11-05',900,0,undefined,undefined,900]]],'補進走勢：那天以後每個點的總值、現金、那個帳戶都加上，持股市值和別的帳戶不動，之前的點不動');
 const R2=E.usHistShift(R1.hist,'2026-11-12',-12345,'a1');eq(R2.hist,H,'刪除時反向補回：走勢回到原樣');
 eq(H[0].usd,1000,'補進走勢不改原本的陣列');
 const G=E.usRealized([{k:'div',d:'2026-03-01',amtC:1234},{k:'div',d:'2025-03-01',amtC:500},{k:'in',d:'2026-03-01',amtC:99999},{k:'s',d:'2026-04-01',n:'AAA',q:1,procC:100,pnlC:10}],'2026');
 eq([G.n,G.pnlC,G.divC,G.divN],[1,10,1234,1],'已實現損益：股利另外加總、轉入轉出不算');
 ok(JSON.stringify(US)===snap,'記現金的計算不會改到原本的帳戶')}
// ---- 5) 走勢上的黃點
{const P=[{d:'2026-11-12'},{d:'2026-11-13'},{d:'2026-12-17'},{d:'2026-12-18'}];
 const tx=[{id:'t1',k:'s',d:'2026-12-18'},{id:'t2',k:'in',d:'2026-11-12'},{id:'t3',k:'b',d:'2026-11-01'}];
 const log=[{dt:'2026-12-19',t:'賣出 AAA 1 股 @ 10，已實現 +$1.00'},{dt:'2026-12-19',t:'轉入 $1.00（11/12）',tx:'t2'},{dt:'2026-12-19',t:'現金 1 → 2'},{dt:'2026-11-14',t:'AAA 1 → 2 股'},{dt:'2026-11-10',t:'新增帳戶，1 檔'}];
 const M=E.usEvMarks(P,log,tx);
 eq(Object.fromEntries(Object.entries(M).map(([i,L])=>[P[i].d,L.map(x=>x.id||x.t)])),{'2026-11-12':['t2'],'2026-11-13':['AAA 1 → 2 股'],'2026-12-18':['t1','現金 1 → 2']},'黃點：買賣照成交日、週末的變動落在前一個點、記買賣自己寫的紀錄不重複、早於第一個點的不畫');}
// ---- 5b) 資產趨勢：從現在的部位往回推每天的股數（數字都是虛構的）
{eq(['AAA 1 → 2.5 股','貼上：BBB 新增 3 股','CCC 移除（原 4 股）','現金 沒填 → 100','現金 100 → 40.5','AAA 成本 1 → 2','改名 a → b','新增帳戶，3 檔'].map(E.usLogDelta),[{n:'AAA',dq:1.5},{n:'BBB',dq:3},{n:'CCC',dq:-4},{cash:100},{cash:-59.5},null,null,null],'變動紀錄 → 股數或現金變了多少');
 const PX={'2026-11-10':{AAA:100,BBB:50,VTI:200},'2026-11-11':{AAA:110,BBB:50,VTI:210},'2026-11-12':{AAA:121,BBB:40,VTI:210},'2026-11-13':{AAA:121,BBB:44,VTI:231}};
 // 現在：AAA 15 股、BBB 4 股、現金 300。11/11 買 AAA 5 股（550，含手續費 1 → 551，扣現金）、11/12 賣 BBB 6 股（240 進現金）、11/13 股利再投入 BBB 0.04 股
 const us={accts:[{id:'a1',name:'甲',items:[{n:'AAA',q:15,c0:1},{n:'BBB',q:4.04,c0:1}],cash:300}],px:{},attr:{},log:[{dt:'2026-11-12',acct:'a1',t:'買進 AAA 5 股 @ 110',tx:'t1'},{dt:'2026-11-14',acct:'a1',t:'BBB 4 → 4.04 股'}],
  tx:[{id:'t3',k:'div',drip:1,d:'2026-11-14',at:'2026-11-14',acct:'a1',n:'BBB',q:0.04,amtC:176,cash:0},{id:'t2',k:'s',d:'2026-11-12',acct:'a1',n:'BBB',q:6,procC:24000,cash:1},{id:'t1',k:'b',d:'2026-11-11',acct:'a1',n:'AAA',q:5,procC:55100,cash:1}]};
 const auto={d:'2026-11-13',px:PX['2026-11-13'],pv:PX['2026-11-12']},T=E.usCalc(us,auto),R=E.usTrend(us,T,PX,auto,'2026-11-10','VTI'),r2=v=>Math.round(v*100)/100;
 eq(R.pts.map(p=>[p.d,r2(p.mv),r2(p.cash)]),[['2026-11-10',1500,611],['2026-11-11',2150,60],['2026-11-12',1975,300],['2026-11-13',r2(15*121+4.04*44),300]],'每天的持股市值、現金：買賣前後的股數都對，股利再投入不重複算');
 eq(R.pts.map(p=>r2(p.fl)),[0,551,-240,0],'買賣金額（含手續費）；股利再投入不是新的錢');
 const u1=1500/200,u2=u1+551/210,u3=u2-240/210;eq(R.pts.map(p=>r2(p.bm)),[1500,r2(u2*210),r2(u3*210),r2(u3*231)],'同金流 VTI：第一天換成同金額，之後同一天、同金額買賣');
 near(R.pts[3].twr,(2150-551)/1500*(1975+240)/2150*(15*121+4.04*44)/1975,'報酬：時間加權，扣掉買賣金額');eq([R.est,R.man,R.bad],[[],[],0],'沒有估計、沒有缺價');
 ok(Math.abs(R.pts.at(-1).usd-T.valC/100)<1e-9&&Math.abs(R.pts.at(-1).a.a1-T.valC/100)<1e-9,'最後一點和畫面上的帳戶總值相同');
 // 「更新部位」改股數：沒有成交價，用記錄當時最新的收盤（11/13 台灣白天＝11/12 收盤）估；新增帳戶不當成買進
 const u5={accts:[{id:'a1',items:[{n:'AAA',q:12}],cash:null},{id:'a2',items:[{n:'ZZZ',q:2}],cash:null}],px:{ZZZ:7},pxd:{ZZZ:'2026-11-01'},attr:{},tx:[],log:[{dt:'2026-11-13',acct:'a1',t:'AAA 10 → 12 股'},{dt:'2026-11-12',acct:'a2',t:'新增帳戶，1 檔'}]},T5=E.usCalc(u5,auto),R5=E.usTrend(u5,T5,PX,auto,'2026-11-10','VTI');
 eq([R5.pts.map(p=>r2(p.mv)),R5.pts.map(p=>r2(p.fl)),R5.est,R5.man],[[1014,1114,1466,1466],[0,0,242,0],[{d:'2026-11-12',n:'AAA',q:2}],['ZZZ']],'更新部位改的股數用當時收盤估；沒有收盤歷史的用現在的價格');
 eq(E.usTrend(us,T,{},auto,'2026-11-10','VTI'),null,'沒有收盤歷史 → 不算');
 // 同一檔換帳戶、來回改股數不是買賣（2026-12-24）。紀錄新的在前
 const tr=(accts,log,tx)=>{const u={accts,px:{},attr:{},tx:tx||[],log},X=E.usTrend(u,E.usCalc(u,auto),PX,auto,'2026-11-10','VTI');return[X.pts.map(p=>r2(p.mv)),X.pts.map(p=>r2(p.fl)),X.est,X.bad,X.pts.map(p=>r2(p.a.a2||0))]},ac=(id,q,n)=>({id,name:id,items:q?[{n:n||'AAA',q}]:[],cash:null}),lg=(a,t,d)=>({dt:d||'2026-11-13',acct:a,t}),flat=[1000,1100,1210,1210];
 eq(tr([ac('a1',10)],[lg('a1','AAA 7 → 10 股'),lg('a1','AAA 10 → 7 股')]).slice(0,3),[flat,[0,0,0,0],[]],'改過去又改回來＝沒有變');
 eq(tr([ac('a1',6),ac('a2',4)],[lg('a1','AAA 10 → 6 股'),lg('a1','AAA 6 → 10 股'),lg('a2','新增帳戶，1 檔'),lg('a1','AAA 10 → 6 股')]),[flat,[0,0,0,0],[],0,[0,0,484,484]],'移到同一天新增的帳戶：不算賣出，之前也不重複算');
 eq(tr([ac('a1',6),ac('a2',4)],[lg('a1','AAA 10 → 6 股','2026-11-15'),lg('a2','貼上新增帳戶，1 檔','2026-11-14')])[2],[],'週六新增、週日才改原本的帳戶：落在同一個交易日，也算換帳戶');
 eq(tr([ac('a1',6),ac('a2',9)],[lg('a2','AAA 5 → 9 股'),lg('a1','AAA 10 → 6 股')]),[[1500,1650,1815,1815],[0,0,0,0],[],0,[500,550,1089,1089]],'兩個原本就有的帳戶互轉：不算買賣');
 eq(tr([ac('a1',3),ac('a2',4)],[lg('a2','新增帳戶，1 檔'),lg('a1','AAA 10 → 3 股')]).slice(0,4),[[1000,1100,847,847],[0,0,-363,0],[{d:'2026-11-12',n:'AAA',q:-3}],0],'移走 4 股、另外少 3 股：只有少的 3 股用收盤估');
 eq(tr([ac('a1',6),ac('a2',7)],[lg('a2','AAA 4 → 7 股','2026-11-14'),lg('a2','新增帳戶，1 檔'),lg('a1','AAA 10 → 6 股')]).slice(0,4),[[1000,1100,1210,1573],[0,0,0,363],[{d:'2026-11-13',n:'AAA',q:3}],0],'新帳戶之後再改的股數，不算進換帳戶那天');
 eq(tr([ac('a1',10),ac('a2',2,'BBB')],[lg('a2','新增帳戶，1 檔'),lg('a1','BBB 移除（原 5 股）')]).slice(1,4),[[0,0,-120,0],[{d:'2026-11-12',n:'BBB',q:-3}],0],'整檔移除、只有一部分在新帳戶');
 eq([E.usEstTxt([]),E.usEstTxt([{d:'2026-11-12',n:'AAA',q:2}]),E.usEstTxt([4,3,2,1].map(q=>({d:'2026-11-1'+q,n:'BBB',q:-q})))],['','11/12 AAA +2 股：用「更新部位」改的，沒有成交價，用當天收盤估','11/14 BBB −4 股、11/13 BBB −3 股、11/12 BBB −2 股，等 4 筆：用「更新部位」改的，沒有成交價，用當天收盤估'],'圖下面列出日期、代號、股數');
 // 收盤歷史還沒有最新一天：用自動價格檔補最後一點
 const P3=Object.fromEntries(Object.entries(PX).slice(0,3)),R3=E.usTrend(us,T,P3,auto,'2026-11-10','VTI');eq([R3.pts.length,r2(R3.pts[3].bm)],[4,r2(u3*231)],'收盤歷史慢一天 → 用自動價格檔補')}
// ---- 6) 今日漲跌（美股）
{const T={rows:[{n:'AAA',q:10,px:110,src:'a'},{n:'BBB',q:2,px:50,src:'a'},{n:'CCC',q:3,px:9,src:'m'}]},D=E.usDayChg(T,{d:'2026-12-18',pv:{AAA:100,BBB:52}});
 eq([D.amtC,D.n,D.miss,D.top.n,D.d],[(10*10-2*2)*100,2,1,'AAA','2026-12-18'],'今日漲跌：有自動價的持股和前一日收盤比，手填價的另外數');
 near(D.pct,96/1104*100,'今日漲跌 %');ok(E.usDayChg(T,null)==null,'沒有自動價格檔：不算')}
// ---- 7) 股利再投入（股數比 App 多一點；數字都是虛構的）
{const A={cash:100,items:[{n:'AAA',q:3.0006,c0:915.9}]};
 const R=E.usTxApply(A,{k:'s',n:'AAA',q:3.0022,px:341.03,fee:0.02,cash:1});
 ok(!R.err,'賣出股數比 App 多 0.0016 股（< 5%）：不擋');
 eq([R.rec.dq,R.rec.dC],[0.0016,55],'差額當成股利再投入：0.0016 股 × 341.03 ≈ $0.55');
 eq(R.rec.procC,102382,'實拿＝3.0022 × 341.03 − 0.02（券商的成交價只顯示到分，可能差 1 分）');
 eq(R.rec.costC,91590+55,'扣掉的成本＝原本成本＋股利再投入');
 eq(R.rec.pnlC,102382-91645,'已實現損益只算原本的股數（股利那一點另外算）');
 ok(!R.items.some(x=>x.n=='AAA'),'全部賣出，這一檔移除');eq(R.cash,1123.82,'現金加實拿');
 ok(/超過 5%/.test(E.usTxApply(A,{k:'s',n:'AAA',q:3.2,px:341,cash:0}).err||''),'多超過 5%：擋下，請先更新部位');
 eq(E.usDripQ({q:5,c0:1},5.002),0.002,'usDripQ：多 0.002 股');ok(E.usDripQ({q:5},6)<0,'usDripQ：多 20% → 負數（不自動）');
 const U=E.usDripUndo({cash:1,items:[{n:'BBB',q:5.0015,c0:963.5}]},{n:'BBB',q:0.0015,amtC:21});
 eq([U.items[0].q,U.items[0].c0],[5,963.29],'刪掉股利再投入：股數、成本扣回去');
 ok(E.usDripUndo({items:[]},{n:'BBB',q:0.1,amtC:1}).err,'那一檔已經沒了：還原不了');
 const Z=E.usRealized([{k:'s',n:'AAA',q:3.0022,procC:102381,pnlC:10736,d:'2026-12-21'},{k:'div',drip:1,n:'AAA',q:0.0016,amtC:55,d:'2026-12-21'}],'2026');
 eq([Z.pnlC,Z.divC],[10736,55],'已實現和股利分開算，股利再投入算進股利')}
console.log(`\n${n-bad}／${n} 通過`);process.exit(bad?1:0);
