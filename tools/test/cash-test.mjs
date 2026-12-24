// 帳戶現金測試（數字都是虛構的）：node tools/test/cash-test.mjs
// 1) 交割日 T+2 跳過週末、休市日；春節前「只辦交割」的日子照算；沒有休市日曆時只跳過週末
// 2) 還沒入帳的錢：依交割日列出，和 cashAt、pendAt、結算的數字一致
// 3) 只填一格現金：另一格換成推算的今天餘額，總額不會多算
// 4) 填的數字已經含了還沒入帳的錢：提醒
// 5) 帳戶間轉帳：合計不變、過去的餘額不變、刪掉會復原
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8'),CAL=JSON.parse(rd('data/mkt/holidays.json'));
let bad=0,n=0;const ok=(c,m,x)=>{n++;if(!c){bad++;console.log('✗ '+m+(x?'：'+x:''))}else console.log('✓ '+m)},eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m,`得到 ${JSON.stringify(a)}，預期 ${JSON.stringify(b)}`),r2=v=>Math.round(v*100)/100;
function eng(TODAY,HOL){const src=rd('js/engine.js').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
 const c=vm.createContext({console,HOL});vm.runInContext(src+'\n;globalThis.__E={migrate,settle,addBD,cashLast,cashAt,pendAt,pendList,cashFill,xferAdd,xferDel};',c);return c.__E}
// ---- 1) 交割日
{const E=eng('2026-12-24',CAL),W=eng('2026-12-24',null);
 eq(['2026-12-22','2026-12-23','2026-12-24','2026-12-29','2026-12-30','2026-12-31'].map(d=>E.addBD(d,2)),['2026-12-24','2026-12-28','2026-12-29','2026-12-31','2027-01-04','2027-01-05'],'12/25、1/1 休市：交割往後延');
 eq(['2026-12-23','2026-12-30'].map(d=>W.addBD(d,2)),['2026-12-25','2027-01-01'],'沒有休市日曆：只跳過週末（和以前一樣）');
 eq(['2027-01-28','2027-01-29','2027-02-01','2027-02-11'].map(d=>E.addBD(d,2)),['2027-02-01','2027-02-02','2027-02-03','2027-02-15'],'春節前兩天不交易、只辦交割：照算');
 eq(['2026-02-10','2026-02-11'].map(d=>E.addBD(d,2)),['2026-02-12','2026-02-13'],'2026 春節前兩天也照算');
 ok(CAL.twSettle.every(d=>CAL.tw.includes(d))&&CAL.tw.every(d=>new Date(d+'T00:00:00Z').getUTCDay()%6),'休市日曆：twSettle 都在 tw 裡、tw 都是平日')}
// ---- 虛構帳戶：11/17 填主動 50 萬、被動 80 萬；之後主動 12/01 買 10 萬、12/23 賣 20 萬買 5 萬、12/24 賣 10 萬；被動 12/10 買 30 萬
const T=(dt,ac,k,q,px)=>({id:dt+k+ac+q,dt,ac,k,n:ac=='a'?'2330':'0050',q,px,fee:0,tax:0,thesisId:'',rs:''});
const base=()=>Object.assign(JSON.parse(rd('tools/test/fixtures/b-detail.json')),{dd:'2026-10-05',initMode:'none',init:[],snaps:[],feeMode:'now',cashD:'2026-11-17',cur:{dt:'2026-12-24',ca:50,cp:80,c:130},
 trades:[T('2026-11-10','a','buy',1000,1000),T('2026-12-01','a','buy',100,1000),T('2026-12-10','p','buy',3000,100),T('2026-12-23','a','sell',200,1000),T('2026-12-23','a','buy',50,1000),T('2026-12-24','a','sell',100,1000)]});
const mk=(TODAY,o)=>{const E=eng(TODAY,CAL),S=E.migrate(Object.assign(base(),o||{})).o;return[E,S]},w=v=>r2(v/1e4);
// ---- 2) 還沒入帳
{const[E,S]=mk('2026-12-24'),N=E.cashAt(S),P=E.pendList(S,'2026-12-24');
 eq(P.L.map(o=>[o.d,o.ac,w(o.v),o.n]),[['2026-12-28','a',15,2],['2026-12-29','a',10,1]],'同一個交割日、同一個帳戶合起來（賣 20 萬買 5 萬＝收 15 萬）');
 eq([w(N.a),w(N.p),w(P.a),w(P.p)],[65,50,25,0],'推算的現金已經含未入帳');const A=E.pendAt(S,'2026-12-24');eq(w(A.rcv-A.pay),25,'和結算用的 pendAt 相同');
 for(const d of['2026-12-25','2026-12-26','2026-12-27'])ok(w(E.pendList(S,d).a)==25,d+' 休市或週末：還沒入帳');eq([w(E.pendList(S,'2026-12-28').a),w(E.pendList(S,'2026-12-29').a)],[10,0],'12/28、12/29 各入帳一筆');
 S.trades.push({id:'d1',dt:'2026-12-22',pdt:'2027-01-08',ac:'p',k:'div',n:'0050',q:3000,dps:2,px:''},{id:'d2',dt:'2026-12-22',pdt:'2027-01-08',ac:'a',k:'div',n:'2330',px:9000,out:1});
 eq(E.pendList(S,'2026-12-24').L.at(-1),{d:'2027-01-08',ac:'p',div:1,v:6000,n:1},'配息：發放日入帳；匯到追蹤範圍以外的不列')}
{// 休市日更新餘額：12/26 交割帳戶裡還沒有 12/23、12/24 的錢（主動 40、被動 50）
 const[E,S]=mk('2026-12-26'),r=()=>{const s=E.settle(S,Object.assign({p:0,a:0},S.cur,{dt:'2026-12-26',p:0,a:0}));return r2(s.c)};E.cashFill(S,'ca',40);E.cashFill(S,'cp',50);S.cur.c=90;
 eq([w(E.cashAt(S).a),w(E.cashAt(S).p),r()],[65,50,115],'休市日填餘額：結算的現金沒有少算 25 萬')}
// ---- 3) 只填一格
{const[E,S]=mk('2026-12-24'),W=E.cashFill(S,'ca',40);eq([S.cur.ca,S.cur.cp,S.cashE,S.cashD,W],[40,50,'p','2026-12-24',null],'只填主動：被動換成推算的 50 萬（不是 11/17 的 80 萬）');
 eq([w(E.cashAt(S).a),w(E.cashAt(S).p)],[65,50],'兩個帳戶的現金都沒有多算');
 E.cashFill(S,'ca',41);eq([S.cur.cp,S.cashE],[50,'p'],'同一天再改一次主動：被動不變');E.cashFill(S,'cp',49.5);eq([S.cur.ca,S.cur.cp,S.cashE],[41,49.5,undefined],'接著填被動：用填的數字、不再標推算')}
{const[E,S]=mk('2026-12-24');E.cashFill(S,'cp',52);eq([S.cur.ca,S.cur.cp,S.cashE],[40,52,'a'],'只填被動：主動換成推算的交割帳戶餘額（不含未入帳 25 萬）')}
{const[E,S]=mk('2026-12-24',{cur:{dt:'2026-12-24'},cashD:'',snaps:[{dt:'2026-12-15',ca:40,cp:50,c:90,p:1,a:1}]});E.cashFill(S,'ca',39);eq([S.cur.ca,S.cur.cp],[39,50],'剛結算過、這一期還沒填：另一格沿用上次結算推算，不會變成 0')}
{const[E,S]=mk('2026-12-24',{cur:{dt:'2026-12-24',c:130}});E.cashFill(S,'ca',40);ok(S.cur.cp==null||S.cur.cp==='','舊資料只有合計：不猜另一格，請使用者填')}
{const[E,S]=mk('2026-12-24');E.cashFill(S,'ca','');eq([S.cur.ca,S.cur.cp],['',50],'清掉一格：另一格也不會留著舊餘額')}
// ---- 4) 多算一次的提醒
{const t=(k,v)=>{const[E,S]=mk('2026-12-24');return E.cashFill(S,k,v)};
 eq([t('ca',65),t('ca',64),t('ca',40),t('ca',41.5),t('ca',90),t('cp',50),t('cp',75)].map(x=>x&&[x.ac,x.v,x.w]),[['a',65,25],['a',64,25],null,null,null,null,null],'填的剛好多出未入帳的 25 萬才提醒；沒有未入帳的帳戶不提醒');
 const[E,S]=mk('2026-12-24');E.cashFill(S,'ca',65);eq(E.cashFill(S,'ca',40),null,'改回正確的數字就不再提醒')}
// ---- 5) 帳戶間轉帳
{const[E,S]=mk('2026-12-24'),b4=E.cashAt(S,'2026-12-05');eq(E.xferAdd(S,{dt:'2026-12-20',from:'p',amt:200000}),null,'記一筆被動 → 主動 20 萬');
 const N=E.cashAt(S);eq([w(N.a),w(N.p),w(N.t)],[85,30,115],'兩邊一起加減、合計不變');const o=E.cashAt(S,'2026-12-05');eq([o.a,o.p],[b4.a,b4.p],'轉帳以前的日子不變');
 E.cashFill(S,'ca',60);eq([S.cur.ca,S.cur.cp],[60,30],'之後只填一格：推算的另一格有算到轉帳');const p=E.cashAt(S,'2026-12-05');eq([w(p.a),w(p.p)],[w(b4.a),w(b4.p)],'重填餘額後，過去的線不會平移');
 E.xferDel(S,S.xfer[0].id);eq([S.xfer.length,S.cur.ca],[0,60],'刪掉以前的轉帳：後來填的餘額不動')}
{const[E,S]=mk('2026-12-24');E.cashFill(S,'ca',40);ok(/轉帳前還是轉帳後/.test(E.xferAdd(S,{dt:'2026-12-24',from:'a',amt:100000})),'和填餘額同一天：先問填的是轉帳前還是後');
 E.xferAdd(S,{dt:'2026-12-24',from:'a',amt:100000,inc:false});eq([S.cur.ca,S.cur.cp,S.xfer[0].adj],[30,60,1],'轉帳前的餘額：直接加減');E.xferDel(S,S.xfer[0].id);eq([S.cur.ca,S.cur.cp],[40,50],'刪掉就改回來');
 E.xferAdd(S,{dt:'2026-12-24',from:'a',amt:100000,inc:true});eq([S.cur.ca,S.cur.cp,w(E.cashAt(S,'2026-12-20').a)],[40,50,50],'轉帳後的餘額：不動，前一天的主動多 10 萬');
 eq([E.xferAdd(S,{dt:'2026-12-25',from:'a',amt:1}),E.xferAdd(S,{dt:'2026-12-20',from:'a',amt:0})],['日期不能是未來','請填日期和金額'],'未來日期、金額 0：擋下');
 const S2=E.migrate(JSON.parse(JSON.stringify(S))).o;eq(S2.xfer,S.xfer,'匯出再匯入：轉帳紀錄還在')}
console.log(`${n-bad}／${n} 通過`);if(bad)process.exit(1);
