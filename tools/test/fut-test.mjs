// 期貨計算測試（數字都是虛構的）：node tools/test/fut-test.mjs
// 1) 設定檔有 fut 但沒有部位、沒有移轉（或 on 不是 true）：信貸與台股資產的輸出和沒有 fut 時逐字相同
// 2) 資金移轉：和交割戶之間是帳戶內移動（真實淨資產不變）；和追蹤範圍外之間算入金／出金
// 3) 帳本計算（開倉、平倉、轉倉）、價格優先順序、四種曝險倍數、槓桿試算、追繳距離和手算答案一致
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),TODAY='2026-11-10';
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const src=['js/engine.js','js/strategy-engine.js','js/asset-engine.js','js/fut-engine.js'].map(rd).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
const noop=()=>null,el={style:{},classList:{add(){},remove(){},toggle(){}},appendChild(){},setAttribute(){}};
const ctx=vm.createContext({console,document:{getElementById:noop,querySelector:noop,querySelectorAll:()=>[],addEventListener(){},createElement:()=>el,body:el},localStorage:{getItem:noop,setItem(){}},navigator:{},location:{href:''},setTimeout,fetch:async()=>({ok:false})});ctx.window=ctx;
vm.runInContext(src+'\n;globalThis.__E={migrate,settle,project,planInit,forecast,loanS,aprLoan,breakeven,cashflow,asSum,asRows,asVsBm,asGroups,asOpenRisk,asTrend,netBuy,cashAt,twr,futDef,futAcctDef,futOn,futBook,futMark,futAt,futLevs,futCalcN,futCall,futExp,futCost,futResv,futPl,futMgOf,futTd,futTodo,futYmAdd,snapInit,futLiqOut,futDrop,futTierNow};',ctx);const E=ctx.__E;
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

console.log(`\n${n-bad}／${n} 通過`);if(bad)process.exit(1);
