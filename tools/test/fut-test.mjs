// 期貨計算測試（數字都是虛構的）：node tools/test/fut-test.mjs
// 1) 設定檔有 fut 但沒有部位、沒有移轉（或 on 不是 true）：信貸與台股資產的輸出和沒有 fut 時逐字相同
// 2) 資金移轉：和交割戶之間是帳戶內移動（真實淨資產不變）；和追蹤範圍外之間算入金／出金
// 3) 帳本計算（開倉、平倉、轉倉）、價格優先順序、四種曝險倍數、槓桿試算、追繳距離和手算答案一致
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),TODAY='2026-11-10';
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const src=['js/engine.js','js/strategy-engine.js','js/asset-engine.js','js/fut-engine.js','js/fut-ai.js'].map(rd).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
const noop=()=>null,el={style:{},classList:{add(){},remove(){},toggle(){}},appendChild(){},setAttribute(){}};
const ctx=vm.createContext({console,document:{getElementById:noop,querySelector:noop,querySelectorAll:()=>[],addEventListener(){},createElement:()=>el,body:el},localStorage:{getItem:noop,setItem(){}},navigator:{},location:{href:''},setTimeout,fetch:async()=>({ok:false})});ctx.window=ctx;
vm.runInContext(src+'\n;globalThis.__E={migrate,settle,project,planInit,forecast,loanS,aprLoan,breakeven,cashflow,asSum,asRows,asVsBm,asGroups,asOpenRisk,asTrend,netBuy,cashAt,twr,futDef,futAcctDef,futOn,futBook,futMark,futAt,futLevs,futCalcN,futPlan,futMonths,futBack,futMonDef,futHas,futCall,futExp,futCost,futResv,futPl,futMgOf,futTd,futTodo,futYmAdd,snapInit,futLiqOut,futDrop,futTierNow,futPerf,futRecCmp,futAiPlan,futAiApplyTo,futAiUndo,setS:v=>{S=v},getS:()=>S};',ctx);const E=ctx.__E;
let bad=0,n=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('✗ '+m)}else console.log('✓ '+m)};
const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m+(JSON.stringify(a)===JSON.stringify(b)?'':`：得到 ${JSON.stringify(a)}，預期 ${JSON.stringify(b)}`));
const near=(a,b,m,e=1e-6)=>ok(Math.abs(a-b)<e,m+(Math.abs(a-b)<e?'':`：得到 ${a}，預期 ${b}`));
const J=o=>JSON.parse(JSON.stringify(o));

// ---- 1) 沒有部位、沒有移轉時不影響任何輸出
function out(raw){const S=E.migrate(raw).o,rec=E.project(S,E.planInit(S)),fc=E.forecast(S);
 const loan=JSON.stringify({ln:E.loanS(S,0),rec,fc:fc.rec,be:E.breakeven(S),st:[...(S.snaps||[]),S.cur].map(s=>E.settle(S,s)),cf:E.cashflow(S),nb:E.netBuy(S,null,'9999-12-31'),ca:E.cashAt(S,TODAY)});
 let tw='';try{tw=JSON.stringify({sum:E.asSum(S),rows:E.asRows(S),bm:E.asVsBm(S),g:E.asGroups(S),risk:E.asOpenRisk(S)})}catch(e){tw='ERR '+e.message}return{S,loan,tw}}
for(const f of fs.readdirSync(path.join(ROOT,'tools/test/fixtures')).filter(f=>f.endsWith('.json')).sort()){
 const raw=JSON.parse(rd('tools/test/fixtures/'+f)),a=out(J(raw));
 const F1=Object.assign(J(raw),{fut:Object.assign(E.futDef(),{accts:[E.futAcctDef('f1','測試')]})}),b=out(F1);
 const F2=Object.assign(J(raw),{fut:Object.assign(E.futDef(),{on:false,flows:[{id:'f1',dt:'2026-03-02',acct:'f1',amt:100000,src:'p'}]})}),c=out(F2);
 ok(b.S.fut&&b.S.fut.accts.length==1,f+'：migrate() 後 fut 原樣保留');
 ok(a.loan===b.loan&&a.tw===b.tw,f+'：有 fut 但沒有部位與移轉，信貸與台股輸出逐字相同');
 ok(a.loan===c.loan&&a.tw===c.tw,f+'：fut.on 不是 true 時，移轉不算進任何數字');ok(!E.futOn(a.S)&&E.futOn(b.S)&&!E.futOn(c.S),f+'：futOn 判斷')}

// ---- 2) 資金移轉與結算
{const raw=JSON.parse(rd('tools/test/fixtures/b-detail.json')),S0=E.migrate(J(raw)).o,base=E.settle(S0,S0.cur);
 const S=E.migrate(Object.assign(J(raw),{fut:Object.assign(E.futDef(),{accts:[E.futAcctDef('f1','測試')],flows:[{id:'f1',dt:'2026-10-01',acct:'f1',amt:200000,src:'p'}]})})).o;
 // 交割戶轉 20 萬進期貨帳戶：現金少 20 萬、期貨權益 20 萬 → 帳戶總值、真實淨資產不變
 const r=E.settle(S,Object.assign({},S.cur,{c:S.cur.c-20,f:20,fx:40}));
 near(r.scope,base.scope,'轉進期貨帳戶：帳戶總值不變');near(r.real,base.real,'轉進期貨帳戶：真實淨資產不變');near(r.ao,base.ao,'轉進期貨帳戶：比定投不變');
 eq([r.cin,r.cout],[base.cin,base.cout],'交割戶轉帳不算入金、出金');near(r.p,base.p+20,'結算的被動含期貨權益');eq([r.f,r.fx],[20,40],'結算回傳期貨權益與曝險');
 near(E.netBuy(S,'2026-09-30','2026-10-31').p,20,'轉進期貨帳戶算被動淨投入（萬）');
 const S2=E.migrate(Object.assign(J(raw),{fut:Object.assign(E.futDef(),{accts:[E.futAcctDef('f1','測試')],flows:[{id:'f1',dt:'2026-10-01',acct:'f1',amt:200000,src:'ext'},{id:'f2',dt:'2026-10-15',acct:'f1',amt:-50000,src:'ext'}]})})).o;
 const r2=E.settle(S2,Object.assign({},S2.cur,{f:15}));
 near(r2.cin-base.cin,200000,'從追蹤範圍外轉進＝入金');near(r2.cout-base.cout,50000,'轉到追蹤範圍外＝出金');near(r2.real,base.real,'外部入金換成期貨權益：真實淨資產不變');
 // 現金推算：填現金之後的移轉會從交割戶扣掉
 const S3=E.migrate(Object.assign(J(raw),{cur:Object.assign({},raw.cur,{cp:20,ca:10,dt:'2026-11-10'}),cashD:'2026-10-01',fut:Object.assign(E.futDef(),{accts:[E.futAcctDef('f1','測試')],flows:[{id:'f1',dt:'2026-10-20',acct:'f1',amt:50000,src:'p'},{id:'f2',dt:'2026-10-21',acct:'f1',amt:30000,src:'a'},{id:'f3',dt:'2026-10-22',acct:'f1',amt:99999,src:'ext'}]})})).o;
 const c0=E.cashAt(E.migrate(Object.assign(J(raw),{cur:Object.assign({},raw.cur,{cp:20,ca:10,dt:'2026-11-10'}),cashD:'2026-10-01'})).o,'2026-11-10'),c1=E.cashAt(S3,'2026-11-10');
 near(c0.p-c1.p,50000,'現金推算：被動交割戶扣掉轉出的錢');near(c0.a-c1.a,30000,'現金推算：主動交割戶扣掉轉出的錢');
 const tw=E.twr(S,[Object.assign({},S.cur,{dt:'2026-10-31',c:S.cur.c-20,f:20})]);ok(tw[0]&&isFinite(tw[0].rp),'時間加權報酬：被動含期貨權益')}

// ---- 3) 帳本計算
const mk=(x)=>Object.assign({},E.futDef(),{accts:[E.futAcctDef('f1','測試')]},x);
{const S={fut:mk({set:Object.assign(E.futDef().set,{fee:15}),flows:[{id:'f1',dt:'2026-12-01',acct:'f1',amt:372000,src:'p'}],
  trades:[{id:'x1',dt:'2026-12-02',acct:'f1',k:'open',prod:'TMF',side:1,ym:'202701',q:2,px:37150},{id:'x2',dt:'2026-12-03',acct:'f1',k:'close',prod:'TMF',side:1,ym:'202701',q:1,px:37350},
   {id:'x3',dt:'2027-01-14',acct:'f1',k:'roll',prod:'TMF',side:1,ym:'202701',ym2:'202702',q:1,spr:-35}]})};
 const B1=E.futBook(S,S.fut.accts[0],'2026-12-31');
 near(B1.real,2000,'平倉 1 口（+200 點 × 10 元）已實現 2,000');eq(B1.pos.map(o=>[o.ym,o.q,o.avg]),[['202701',1,37150]],'剩 1 口、均價不變');
 eq([B1.fee,B1.tax],[45,15+7],'手續費 15 × 3 邊；期交稅 0.002% 每筆四捨五入');
 const B2=E.futBook(S,S.fut.accts[0],'2027-01-31');eq(B2.pos.map(o=>[o.ym,o.q,o.avg]),[['202702',1,37115]],'轉倉只填價差：近月用均價平倉、遠月＝均價＋價差');
 near(B2.real,2000,'轉倉只填價差：不產生已實現損益');eq([B2.fee,B2.tax],[45+30,22+7+7],'轉倉兩邊的手續費與期交稅');
 const M={ix:{v:37200,d:'2027-01-31'}},F=E.futAt(S,'2027-01-31',M);
 near(F.ex,372000,'曝險＝1 口 × 37,200 × 10');near(F.un,(37200-37115)*10,'未實現＝（現價 − 均價）× 10');
 near(F.eq,372000+2000-75-36+850,'權益＝淨轉入＋已實現 − 費用＋未實現');near(E.futPl(S,F,'2027-01-31'),2000-75-36+850,'期貨損益合計＝權益 − 淨轉入');
 // 空單
 const Ss={fut:mk({trades:[{id:'s1',dt:'2026-12-02',acct:'f1',k:'open',prod:'MTX',side:-1,ym:'202612',q:1,px:37000,fee:0,tax:0}]})},Fs=E.futAt(Ss,'2026-12-10',{ix:{v:36000,d:'2026-12-10'}});
 near(Fs.ex,-36000*50,'空單曝險為負（小台每點 50 元）');near(Fs.un,1000*50,'空單下跌賺錢')}
// 價格優先順序
{const S={fut:mk({px:{'202701':{v:37500,d:'2026-12-10'}}})},M={tx:{ym:'202701',v:37400,d:'2026-12-11'},ix:{v:37600,d:'2026-12-11'},bm:d=>({'2026-12-01':80,'2026-12-11':88})[d]||null};
 eq(E.futMark(S,'202701','2026-12-11',M).src,'tx','同一天：台指期結算價（比較新）');eq(E.futMark(S,'202702','2026-12-11',M).src,'ix','其他月份：加權指數暫代');
 eq(E.futMark(S,'202701','2026-12-10',M).src,'m','只取 asOf 當天或之前的價格');const e=E.futMark({fut:mk({})},'202701','2026-12-01',M);eq(e.src,'est','都比 asOf 新：用基準 ETF 換算');near(e.v,37400*80/88,'換算後的價格')}
// 快照模式
{const S={fut:mk({accts:[Object.assign(E.futAcctDef('f1','快照'),{mode:'snap',eq:180000,eqD:'2026-12-10',pos:[{prod:'TMF',ym:'202701',side:1,q:'2',avg:37000}]})],flows:[{id:'f1',dt:'2026-12-12',acct:'f1',amt:20000,src:'p'}]})};
 const F=E.futAt(S,'2026-12-15',{ix:{v:37200,d:'2026-12-15'}});near(F.eq,200000,'快照：權益＝填的權益＋之後的移轉');near(F.ex,744000,'快照：曝險照填的部位');
 ok(E.futAt(S,'2026-12-09',{ix:{v:37200,d:'2026-12-09'}}).noEq.length==1,'快照：填權益之前的日子沒有權益')}
// 四種曝險倍數（虛構數字）
{const X={pMv:1000000,aMv:0,cashP:250000,cashA:0,rem:0,eq:372000,ex:744000,resv:372000},L=E.futLevs(X);
 near(L.fut,1,'期貨組合 1 倍');near(L.pas,(1000000+744000)/(1000000+250000+372000),'被動＝（被動持股＋曝險）÷（被動持股＋現金＋權益）');
 const L2=E.futLevs(Object.assign({},X,{rem:500000}));near(L2.all,(1000000+744000)/(1000000+250000+372000-500000),'全帳戶扣剩餘本金');
 const R=E.futCalcN({pMv:1000000,aMv:0,cashP:600000,cashA:0,rem:0,eq:0,ex:0,resv:0},'pas',1.2,372000,1);eq(R.best,2,'被動 1.2 倍約 2 口');eq(R.rows.map(o=>o.n),[1,2,3],'列出前後各一個口數');
 const Rd=E.futCalcN({pMv:0,aMv:0,cashP:0,cashA:0,rem:0,eq:300000,ex:744000,resv:0},'fut',1.3,372000,1,-2);eq(Rd.best,-1,'目標比現在低：建議減口數（2 口 → 1 口）');ok(Rd.rows.every(o=>o.n>=-2),'減的口數不超過持有');
 const c=E.futCall(186000,372000,35050,26900);near(c.call,(186000-26900)/372000,'追繳跌幅');near(c.liq,(186000-35050*0.25)/372000,'強制平倉跌幅');
 const rv=E.futResv({fut:mk({resv:{cash:500000,codes:['00720B']}})},300000,c=>c=='00720B'?212000:0);eq([rv.t1,rv.t2],[300000,212000],'準備金第一層不超過被動現金、第二層用市值')}
eq([E.futExp('202701'),E.futExp('202702'),E.futExp('202612')],['2027-01-20','2027-02-17','2026-12-16'],'結算日＝第 3 個星期三');

// ---- 4) F2：結算價歷史、快照權益估算、保證金、交易日、明天要做的事
{const M={hist:{'202701':[['2026-12-14',36500],['2026-12-15',36800],['2026-12-16',37000]]},ix:{v:37100,d:'2026-12-16'}},S={fut:mk({})};
 const a=E.futMark(S,'202701','2026-12-15',M);eq([a.src,a.v,a.d],['st',36800,'2026-12-15'],'結算價歷史：取 asOf 當天或之前最新一筆');
 eq(E.futMark(S,'202701','2026-12-16',M).src,'st','同一天：結算價優先於加權指數');
 eq(E.futMark(S,'202701','2026-12-18',Object.assign({},M,{ix:{v:37300,d:'2026-12-18'}})).src,'st','加權指數比較新、但結算價在 4 天內：用結算價');eq(E.futMark(S,'202701','2026-12-25',Object.assign({},M,{ix:{v:37300,d:'2026-12-25'}})).src,'ix','結算價太舊：用加權指數暫代');eq(E.futMark(S,'202702','2026-12-16',M).src,'ix','沒有那個月份：加權指數暫代');
 const Sn={fut:mk({accts:[Object.assign(E.futAcctDef('f1','快照'),{mode:'snap',eq:200000,eqD:'2026-12-14',pos:[{prod:'TMF',ym:'202701',side:1,q:2,avg:36000}]})]})};
 const F=E.futAt(Sn,'2026-12-16',M);near(F.eq,200000+(37000-36500)*2*10,'快照：權益＋填了之後的價格變動');eq(F.accts[0].eqSrc,'est','快照：標示為估算');
 const g=E.futMgOf({fut:mk({})},[{prod:'TMF',q:2},{prod:'MTX',q:1}],{mg:{d:'2026-12-10',TMF:{im:35050,mm:26900},MTX:{im:175250,mm:134500}}});eq([g.im,g.mm,g.src],[35050*2+175250,26900*2+134500,'taifex'],'保證金：沒填用期交所公告');
 const g2=E.futMgOf({fut:mk({set:Object.assign(E.futDef().set,{im:40000,mm:30000})})},[{prod:'TX',q:1}],null);eq([g2.im,g2.mm,g2.src],[800000,600000,'set'],'保證金：有填用設定（大台 ×20）');
 eq([E.futTd('2026-12-14','2026-12-16',[]),E.futTd('2026-12-18','2026-12-21',[]),E.futTd('2026-12-14','2026-12-16',['2026-12-15'])],[2,1,1],'交易日：扣週末與休市日');
 eq([E.futYmAdd('202612',1),E.futYmAdd('202701',2)],['202701','202703'],'月份加減');
 const St={fut:mk({set:Object.assign(E.futDef().set,{roll:5,eqLo:35,eqHi:65}),trades:[{id:'x1',dt:'2026-12-01',acct:'f1',k:'open',prod:'TMF',side:1,ym:'202612',q:2,px:37000,fee:0,tax:0},{id:'x2',dt:'2026-12-01',acct:'f1',k:'open',prod:'TMF',side:1,ym:'202701',q:1,px:37000,fee:0,tax:0}],flows:[{id:'f1',dt:'2026-12-01',acct:'f1',amt:200000,src:'p'}],tgt:{fut:{L:1,band:0.1}}})};
 const M2={hist:{'202612':[['2026-12-11',36000]],'202701':[['2026-12-11',36050]]},mg:{d:'2026-12-10',TMF:{im:35050,mm:26900}}},Ft=E.futAt(St,'2026-12-11',M2),L=E.futLevs({eq:Ft.eq,ex:Ft.ex,resv:0});
 const R=E.futTodo(St,{F:Ft,L,hol:[],seenMg:''},'2026-12-11',M2);
 eq(R.cards.map(c=>[c.ym,c.ym2,c.q,c.td,c.spr]),[['202612','202701',2,3,50]],'結算前 5 個交易日內：轉倉卡（附結算價差）');ok(!R.cards.some(c=>c.ym=='202701'),'還沒進轉倉期間的月份不列');
 ok(R.watch.some(w=>w.k=='eq'&&/低於你設的 35%/.test(w.t)),'權益占曝險低於下限：提醒補錢');ok(R.watch.some(w=>w.k=='band'),'超出目標範圍：提醒');ok(R.watch.some(w=>w.k=='mg'),'7 天內的保證金公告：提醒');
 ok(!E.futTodo(St,{F:Ft,L,hol:[],seenMg:'2026-12-10'},'2026-12-11',M2).watch.some(w=>w.k=='mg'),'保證金公告看過了就不再提醒');
 ok(E.futTodo(St,{F:E.futAt(St,'2026-12-17',M2),L,hol:[],seenMg:''},'2026-12-17',M2).watch.some(w=>w.k=='exp'),'過了結算日還有部位：提醒記平倉')}

// ---- 5) F3：預測線用曝險、流動性扣準備金、大跌試算、虧損上限的期貨動作
{const raw=JSON.parse(rd('tools/test/fixtures/b-detail.json')),S=E.migrate(J(raw)).o,r0=E.settle(S,S.cur),r1=E.settle(S,Object.assign({},S.cur,{c:S.cur.c-20,f:20,fx:40}));
 const o0=E.snapInit(S,r0),o1=E.snapInit(S,r1),q=r0.scope>0?(r0.scope-r0.nle)/r0.scope:0,sum=a=>a.reduce((x,y)=>x+y,0);
 near(sum(o1.etf)-sum(o0.etf),40*1e4*q,'預測線：被動用曝險（多出期貨曝險 40 萬 × 信貸占比）',1e-3);near(o0.cash-o1.cash,40*1e4*q,'預測線：現金扣掉轉進期貨的 20 萬和曝險超過權益的 20 萬',1e-3);
 near(sum(o1.etf)+o1.cash,sum(o0.etf)+o0.cash,'預測線：被動＋現金的合計不變（只是換成曝險）',1e-3);
 const r2=E.settle(S,Object.assign({},S.cur,{f:0}));eq(JSON.stringify(E.snapInit(S,r2)),JSON.stringify(o0),'沒有曝險欄位：預測起點和原本相同')}
{const S={fut:mk({resv:{cash:100000,codes:['00720B']}})},F={eq:180000};const L=E.futLiqOut(S,F,300000,c=>c=='00720B'?50000:0);eq([L.eq,L.t1,L.t2,L.t],[180000,100000,50000,330000],'可撐月數要扣：期貨權益＋準備金');
 S.fut.set.resvLiq=1;eq(E.futLiqOut(S,F,300000,()=>0).t,0,'設定改成計入時不扣');
 const d=E.futDrop({eq:186000,ex:372000},{mm:26900},0.4,0.5);near(d.eq1,186000-148800,'跌 40%：權益剩多少');near(d.toR,372000*0.6*0.5-(186000-148800),'跌 40%：補回 50% 要多少');eq(d.call,false,'跌 40%：還沒到維持保證金');
 const d2=E.futDrop({eq:100000,ex:372000},{mm:26900},0.3,0.5);eq(d2.call,true,'權益少時跌 30% 會被追繳');near(d2.toMm,26900-(100000-111600),'補到維持保證金的金額');
 const St={fut:mk({})};eq(E.futTierNow(St,40),null,'虧損上限用不到 50%：沒有期貨動作');eq(E.futTierNow(St,60).act,'noadd','用到 50%：預設不加口數');eq(E.futTierNow(St,120).act,'noadd','100% 預設不動：沿用前面最嚴的');eq(E.futTierNow(St,160).act,'close','150%：預設全部平倉');
 St.fut.tier={l2:'half'};eq(E.futTierNow(St,80).act,'half','自己改成 75% 口數減半')}

// ---- 6) F4：績效（同曝險 0050）、對帳調整、對帳比較
{const mkS=tr=>({fut:mk({trades:tr,flows:[{id:'w1',dt:'2027-01-04',acct:'f1',amt:200000,src:'p'}]})});
 // 2027-01-04 開 2 口 @20000（曝險 40 萬）；2027-02-01 平 1 口 @21000；2027-03-01 結算價 22000
 const M={hist:{'202703':[['2027-01-04',20000],['2027-02-01',21000],['2027-03-01',22000]]}};
 const B={'2027-01-04':100,'2027-02-01':104,'2027-03-01':108},bm={px:d=>{let k='';for(const x in B)if(x<=d&&x>k)k=x;return k?B[k]:null},divs:[{d:'2027-02-10',dps:1}]};
 const S=mkS([{id:'x1',dt:'2027-01-04',acct:'f1',k:'open',prod:'TMF',ym:'202703',side:1,q:2,px:20000,fee:0,tax:0},{id:'x2',dt:'2027-02-01',acct:'f1',k:'close',prod:'TMF',ym:'202703',side:1,q:1,px:21000,fee:0,tax:0}]);
 const P=E.futPerf(S,'2027-03-01',M,bm);
 // 期貨：平倉賺 1000×10＝1 萬、未實現 2000×10＝2 萬 → 3 萬
 near(P.plF,30000,'績效：期貨損益＝權益 − 淨轉入');
 // 0050：1/4 買 40 萬（4000 股 @100）；2/1 曝險剩 21 萬 → 調成 2019.23 股（賣 1980.77 股 @104）；2/10 配息 2019.23；3/1 @108
 const u2=210000/104,plB=u2*108+u2*1-(400000-(4000-u2)*104);near(P.plB,plB,'績效：同曝險 0050 損益（口數變動才調整、含配息）',1e-6);
 near(P.diff,30000-plB,'效率差＝期貨損益 − 同曝險 0050 損益',1e-6);
 near(P.avgEx,(400000*28+210000*28)/56,'平均曝險（依天數加權）',1e-6);eq([P.days,P.ann],[56,null],'未滿半年不換算年化');
 const S3=mkS([{id:'x1',dt:'2027-01-04',acct:'f1',k:'open',prod:'TMF',ym:'202703',side:1,q:2,px:20000,fee:30,tax:8},{id:'a1',dt:'2027-01-31',acct:'f1',k:'adj',amt:-12}]);
 const P3=E.futPerf(S3,'2027-03-01',M,bm),plB3=4000*108-400000;
 near(P3.plF,40000-38-12,'手續費、期交稅、對帳調整算進期貨損益');near(P3.other,P3.diff+38+12,'其他＝效率差扣掉費用與調整');near(P3.plB,plB3+4000,'口數沒變：0050 一直持有、領配息',1e-6);
 eq(E.futPerf(mkS([]),'2027-03-01',M,bm).none,'empty','沒有交易：不算');
 const Sn=mkS([]);Sn.fut.accts[0].mode='snap';eq(E.futPerf(Sn,'2027-03-01',M,bm).none,'snap','只有快照帳戶：不算');
 const Sm=mkS([{id:'x1',dt:'2027-01-04',acct:'f1',k:'open',prod:'TMF',ym:'202703',side:1,q:2,px:20000,fee:0,tax:0}]);eq(E.futPerf(Sm,'2027-03-01',M,{px:()=>null,divs:[]}).plB,null,'沒有基準價格：0050 損益不算');
 // 對帳比較
 const c=E.futRecCmp(S3,'f1','2027-03-01',39900,M);near(c.est,39950+200000,'對帳：App 估算權益');eq(c.ok,false,'券商權益和估算差很多 → 對不上');
 const c2=E.futRecCmp(S3,'f1','2027-03-01',239920,M);near(c2.diff,-30,'對帳：差 30 元');eq(c2.ok,true,'100 元內算對得上');
 const Ss=mkS([]);Ss.fut.accts[0].mode='snap';eq(E.futRecCmp(Ss,'f1','2027-03-01',100000,M).mode,'snap','快照帳戶只記不比')}

// ---- 7) F4：AI 匯入期貨（解析、重複、寫入、整批復原）
{ctx.futMk=()=>({});ctx.toast=()=>{};
 const S0={fut:mk({trades:[{id:'x1',dt:'2027-01-04',acct:'f1',k:'open',prod:'TMF',ym:'202703',side:1,q:2,px:20000}]})};E.setS(S0);
 const L=E.futAiPlan({trades:[{date:'2027-01-04',type:'open',product:'TMF',month:'202703',side:'long',qty:2,price:20000},{date:'2027-02-01',type:'轉倉',product:'微台',month:'2027/03',month2:'202706',side:'多',qty:2,spread:-85},{date:'2027-02-02',type:'close',product:'TMF',month:'202703',side:'long',qty:1.5,price:21000}],
  transfers:[{date:'2027-01-05',amount:150000,from:'passive'},{date:'2027-01-06',amount:15,from:'bank'}],check:{date:'2027-02-28',equity:350000,positions:[{product:'TMF',month:'202706',side:'long',qty:2}]}});
 eq(L.map(z=>z.kind),['tr','tr','tr','fl','fl','ck'],'期貨匯入：交易、移轉、對帳都解析出來');
 eq([L[0].dup,L[0].on],[1,0],'同一天一樣的開倉：可能重複、預設不勾');
 eq([L[1].err.length,L[1].x.k,L[1].x.ym,L[1].x.ym2,L[1].x.spr,L[1].x.side],[0,'roll','202703','202706',-85,1],'中文欄位值也認得（轉倉、微台、多、2027/03）');
 ok(L[2].err.some(s=>/正整數/.test(s)),'口數不是整數：擋下');ok(L[3].err.length==0&&L[3].x.src=='p'&&L[3].x.amt==150000,'移轉：被動交割戶轉進');
 ok(L[4].err.length==0&&L[4].x.src=='ext'&&L[4].warn.some(s=>/單位是元/.test(s)),'移轉：銀行算追蹤範圍外；金額太小提醒單位');
 ok(L[5].err.length==0&&L[5].x.pos.length==1&&L[5].x.eq==350000,'對帳：權益與部位');
 const B={id:'b1'};E.futAiApplyTo({fu:L},B);const S1=E.getS();
 eq([S1.fut.trades.length,S1.fut.flows.length,S1.fut.rec.length],[2,2,1],'寫入：勾選的交易、移轉、對帳');ok(S1.fut.trades[1].batch=='b1'&&S1.fut.trades[1].src=='ai','寫入：標來源與批次');
 E.futAiUndo(B);eq([S1.fut.trades.length,S1.fut.flows.length,S1.fut.rec.length,S1.fut.on],[1,0,0,true],'整批復原：只拿掉這批');
 const S2={};E.setS(S2);const L2=E.futAiPlan({transfers:[{date:'2027-01-05',amount:100000}]});ok(L2[0].info.some(s=>/建一個/.test(s)),'沒有期貨帳戶：提醒會建一個');
 const B2={id:'b2'};E.futAiApplyTo({fu:L2},B2);eq([!!S2.fut,S2.fut.accts.length,S2.fut.flows[0].acct,B2.fuNew],[true,1,'f1',1],'沒有期貨資料：建立期貨與帳戶');eq([S2.fut.flows[0].src,S2.fut.flows[0].by],['p','ai'],'匯入的轉錢：保留錢從哪個帳戶來（不會被批次標記蓋掉，交割戶才會扣）');
 E.futAiUndo(B2);eq(S2.fut,undefined,'整批復原：連期貨資料一起拿掉');
 E.setS({fut:mk({accts:[Object.assign(E.futAcctDef('f1','A'),{mode:'snap'})]})});ok(E.futAiPlan({trades:[{date:'2027-01-04',type:'open',month:'202703',qty:1,price:1}]})[0].err.some(s=>/快照/.test(s)),'只有快照帳戶：交易擋下')}

// ---- 試算（2026-12-24）：幾口、幾倍 → 要放多少錢
{const im=70100,mm=53800,b={ex:740000,eqT:0.5,im,mm,eq:0,cash:800000,t2:0};
 let P=E.futPlan({...b,x:1});eq([P.need,P.acct,P.rest,P.move,P.short],[740000,370000,370000,370000,0],'2 口、1 倍：曝險 74 萬，一半放期貨帳戶、一半備用');near(P.call,(370000-mm)/740000,'追繳跌幅只看期貨帳戶的錢');near(P.callAll,(740000-mm)/740000,'備用的錢都補進去可以撐到');
 near(P.call,E.futCall(P.acct,b.ex,im,mm).call,'和期貨區塊的離追繳同一個算法');
 P=E.futPlan({...b,x:2});eq([P.acct,P.rest],[370000,0],'2 倍：剛好全部放期貨帳戶');P=E.futPlan({...b,x:4});eq([P.acct,P.rest,P.low],[185000,0,false],'4 倍：不到曝險的一半，全部放期貨帳戶');
 ok(E.futPlan({...b,x:15}).low,'低於原始保證金：標記下不了單');P=E.futPlan({...b,x:1,cash:500000});near(P.short,240000,'現金不夠：差多少');ok(E.futPlan({...b,x:1,cash:null}).short==null,'沒填現金：不說夠不夠');
 P=E.futPlan({...b,x:1,t2:100000});eq([P.t2,P.rest],[100000,270000],'已經標記成備用的代號先抵');P=E.futPlan({...b,x:1,t2:900000});eq([P.t2,P.rest],[370000,0],'代號比需要的多：不用留現金');
 P=E.futPlan({...b,x:1,eq:450000,cash:400000});eq([P.move,P.rest,P.short],[-80000,370000,0],'期貨帳戶的錢比需要的多：可以轉回');
 P=E.futPlan({...b,x:1.2,eq:350000,cash:400000,keep:1});eq([P.acct,P.move],[350000,0],'比例還在範圍內：期貨帳戶先不動');near(P.rest,740000/1.2-350000,'只改備用的錢');
 P=E.futPlan({...b,ex:0,x:1,eq:100000});eq([P.need,P.move,P.call],[0,-100000,null],'全部平倉：錢都可以轉回');ok(E.futPlan({...b,im:null,mm:null,x:1}).call==null,'沒有保證金資料：不算追繳');
 // 記下來之後，期貨組合倍數＝選的倍數
 for(const x of[1,1.2,1.5,2,3]){const Q=E.futPlan({...b,x});near(E.futLevs({pMv:0,aMv:0,cashP:800000-Q.acct,cashA:0,rem:0,eq:Q.acct,ex:b.ex,resv:Q.rest}).fut,x,`照試算放錢：倍數就是 ${x} 倍`,1e-9)}
 eq(E.futMonths('2026-12-24'),['202701','202702','202703','202706','202709','202712'],'可以交易的月份：最近 3 個月份＋3 個季月，過了結算日的不列');eq(E.futMonths('2026-12-16')[0],'202612','結算日當天還算');eq(E.futMonths('2026-11-05'),['202611','202612','202701','202703','202706','202709'],'季月不重複');
 eq([E.futBack('2027-01-20',5,[]),E.futBack('2027-02-17',5,['2027-02-10','2027-02-11'])],['2027-01-13','2027-02-08'],'提醒轉倉的日子：往前數交易日，跳過休市日');
 const S={fut:Object.assign(E.futDef(),{accts:[E.futAcctDef('f1','測試')]})};eq([E.futMonDef(S,'2026-12-24',[]),E.futMonDef(S,'2027-01-14',[])],['202701','202702'],'新部位的月份：快結算時預設下一個月');
 ok(!E.futHas(S),'只打開過試算：不算有期貨');S.fut.flows.push({id:'f1',dt:'2026-12-01',acct:'f1',amt:1,src:'p'});ok(E.futHas(S),'有轉錢紀錄：算有期貨');S.fut.on=false;ok(!E.futHas(S),'關掉功能：不算');
 const Z={fut:Object.assign(E.futDef(),{accts:[Object.assign(E.futAcctDef('f1','快照'),{mode:'snap'})]})};ok(!E.futHas(Z),'快照帳戶還沒填：不算');Z.fut.accts[0].eq=100000;ok(E.futHas(Z),'快照帳戶填過權益：算')}

console.log(`\n${n-bad}／${n} 通過`);if(bad)process.exit(1);
