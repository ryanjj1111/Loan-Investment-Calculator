// 帳戶現金測試（數字、日期都是虛構的）：node tools/test/cash-test.mjs
// 1) 交割日 T+2 跳過週末、休市日；春節前「只辦交割」的日子照算；沒有休市日曆時只跳過週末
// 2) 還沒入帳的錢：依交割日列出，和 cashAt、pendAt、結算的數字一致
// 3) 只填一格現金：另一格從自己上次填的那天推算；補記較早的紀錄會跟著變
// 4) 結算日在過去、載入舊結算、開新一期：現金照那一天的
// 5) 填的數字已經含了還沒入帳的錢：提醒，兩格各自保留到處理掉
// 6) 帳戶間轉帳：合計不變、過去的餘額不變、刪掉會復原，和只填一格、存結算、載入一起用也對
// 7) 存過的結算：數字不變；載入、開新一期、之後補記都對
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8'),CAL=JSON.parse(rd('data/mkt/holidays.json'));
let bad=0,n=0;const ok=(c,m,x)=>{n++;if(!c){bad++;console.log('✗ '+m+(x?'：'+x:''))}else console.log('✓ '+m)},eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m,`得到 ${JSON.stringify(a)}，預期 ${JSON.stringify(b)}`),r2=v=>Math.round(v*100)/100,w=v=>r2(v/1e4);
// 取出 ui.js 的 curCash、cashLoad、cashSync（結算用的現金）一起測
const uiFn=n=>{const s=rd('js/ui.js'),i=s.indexOf('function '+n+'(');if(i<0)throw new Error('ui.js 找不到 '+n);let d=0,j=s.indexOf('{',i);for(;j<s.length;j++){if(s[j]=='{')d++;else if(s[j]=='}'&&!--d)break}return s.slice(i,j+1)};
function eng(TODAY,HOL){const src=rd('js/engine.js').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
 const c=vm.createContext({console,HOL});vm.runInContext(src+`\n;let S=null;${uiFn('curCash')}\n${uiFn('cashLoad')}\n${uiFn('cashSync')}\n;globalThis.__E={migrate,settle,addBD,cashLast,cashAt,cashBal,pendAt,pendList,cashFill,cashWarnFix,cashDone,cashFillD,xferAdd,xferDel,xferSame,futCashSame,futCashXo,futCashXoDel,use:x=>{S=x},curCash,cashLoad,cashSync};`,c);return c.__E}
// ---- 1) 交割日
{const E=eng('2027-06-10',CAL),W=eng('2027-06-10',null);
 eq(['2026-12-29','2026-12-30','2026-12-31','2027-06-07','2027-06-08','2027-09-13','2027-09-14'].map(d=>E.addBD(d,2)),['2026-12-31','2027-01-04','2027-01-05','2027-06-10','2027-06-11','2027-09-16','2027-09-17'],'元旦、端午、中秋休市：交割往後延');
 eq(['2027-06-07','2026-12-30'].map(d=>W.addBD(d,2)),['2027-06-09','2027-01-01'],'沒有休市日曆：只跳過週末（和以前一樣）');
 eq(['2027-01-28','2027-01-29','2027-02-01','2027-02-11'].map(d=>E.addBD(d,2)),['2027-02-01','2027-02-02','2027-02-03','2027-02-15'],'春節前兩天不交易、只辦交割：照算');
 eq(['2026-02-10','2026-02-11'].map(d=>E.addBD(d,2)),['2026-02-12','2026-02-13'],'2026 春節前兩天也照算');
 ok(CAL.twSettle.every(d=>CAL.tw.includes(d))&&CAL.tw.every(d=>new Date(d+'T00:00:00Z').getUTCDay()%6)&&CAL.tw.every((d,i,a)=>!i||a[i-1]<d),'休市日曆：twSettle 都在 tw 裡、tw 都是平日、照順序沒有重複')}
// ---- 虛構帳戶（6/9 端午休市）：5/3 填主動 50 萬、被動 80 萬；之後主動 5/10 買 10 萬、6/7 賣 20 萬買 5 萬、6/8 賣 10 萬；被動 5/20 買 30 萬
const T=(dt,ac,k,q,px,o)=>Object.assign({id:dt+k+ac+q,dt,ac,k,n:ac=='a'?'2330':'0050',q,px,fee:0,tax:0,thesisId:'',rs:''},o||{});
const TR=()=>[T('2027-04-12','a','buy',1000,1000),T('2027-04-12','p','buy',9000,100),T('2027-05-10','a','buy',100,1000),T('2027-05-20','p','buy',3000,100),T('2027-06-07','a','sell',200,1000),T('2027-06-07','a','buy',50,1000),T('2027-06-08','a','sell',100,1000)];
const mk=(TODAY,o)=>{const E=eng(TODAY,CAL),S=E.migrate(Object.assign(JSON.parse(rd('tools/test/fixtures/b-detail.json')),{dd:'2027-04-01',initMode:'none',init:[],snaps:[],feeMode:'now',cashD:'2027-05-03',cur:{dt:TODAY,ca:50,cp:80,c:130},trades:TR()},o||{})).o;E.use(S);return[E,S]};
const D0='2027-06-08',both=(E,S,d)=>{const N=E.cashAt(S,d);return[w(N.a),w(N.p)]},stl=(E,S)=>{const s=Object.assign({p:0,a:0},S.cur,{p:0,a:0});s.c=r2((+S.cur.ca||0)+(+S.cur.cp||0));E.curCash(s,S.cur.dt);const r=E.settle(S,s);return r&&r2(r.c)};
// ---- 2) 還沒入帳
{const[E,S]=mk(D0),P=E.pendList(S,D0);
 eq(P.L.map(o=>[o.d,o.ac,w(o.v),o.n]),[['2027-06-10','a',15,2],['2027-06-11','a',10,1]],'同一個交割日、同一個帳戶合起來（賣 20 萬買 5 萬＝收 15 萬）');
 eq([...both(E,S),w(P.a),w(P.p)],[65,50,25,0],'推算的現金已經含未入帳');const A=E.pendAt(S,D0);eq([w(A.rcv-A.pay),w(E.pendAt(S,D0,'a').due),w(E.pendAt(S,D0,'p').due)],[25,25,0],'和結算用的 pendAt 相同，也能只看一個帳戶');
 eq(['2027-06-09','2027-06-10','2027-06-11'].map(d=>w(E.pendList(S,d).a)),[25,10,0],'休市日還沒入帳，之後兩天各入帳一筆');eq([E.cashBal(S,'a',D0),E.cashBal(S,'p',D0)],[40,50],'交割帳戶的實際餘額＝扣掉還沒入帳的');
 // 配息：發放日入帳；匯到追蹤範圍以外的不列、也不進交割帳戶
 S.trades.push(T('2027-06-07','p','div',3000,'',{dps:2,pdt:'2027-07-08'}),T('2027-06-07','a','div',900,'',{dps:10,pdt:'2027-07-08',out:1}));const Q=E.pendList(S,D0);
 eq(Q.L.filter(o=>o.div).length,1,'配息：只列會進交割帳戶的那一筆');ok(Q.L.at(-1).d=='2027-07-08'&&Q.L.at(-1).ac=='p','配息：照發放日');eq(E.cashBal(S,'a',D0),40,'匯到追蹤範圍以外的配息不影響交割帳戶餘額')}
{const[E,S]=mk('2027-06-09');E.cashFill(S,'ca',40);E.cashFill(S,'cp',50);eq([...both(E,S),stl(E,S)],[65,50,115],'休市日填餘額：結算的現金沒有少算 25 萬')}
// ---- 3) 只填一格
{const[E,S]=mk(D0);E.cashFill(S,'ca',40);eq([S.cur.ca,S.cur.cp,S.cashDa,S.cashDp],[40,80,D0,'2027-05-03'],'只填主動：被動留著原本的數字和日期');eq([...both(E,S),stl(E,S)],[65,50,115],'被動從 5/3 推算：沒有多算那 30 萬');
 S.trades.push(T('2027-06-01','p','div',1000,'',{dps:10,pdt:'2027-06-04'}));eq(both(E,S),[65,51],'之後才補記較早的配息：被動跟著多 1 萬');
 E.cashFill(S,'cp',51.2);eq([...both(E,S),S.cashDp],[65,51.2,D0],'接著填被動：用填的數字')}
{const[E,S]=mk(D0);E.cashFill(S,'cp',52);eq(both(E,S),[65,52],'只填被動：主動從 5/3 推算')}
{const[E,S]=mk(D0,{trades:[...TR(),T('2027-06-01','p','div',9000,'',{dps:2,pdt:'2027-07-08',out:1})]});for(const v of[40,41,42])E.cashFill(S,'ca',v);eq(E.cashBal(S,'p',D0),50,'有匯到追蹤範圍以外的配息：連填三次，被動不會越加越多')}
{const o=(dt,pdt)=>T(dt,'p','div',9000,'',{dps:2,pdt,out:1}),[E,S]=mk(D0,{trades:[...TR(),o('2027-04-28','2027-05-12'),o('2027-05-24','2027-06-02')]});eq(both(E,S),[65,50],'匯到追蹤範圍以外的配息：發放後不留在推算的現金裡（填現金前、後除息都一樣）');eq(both(E,S,'2027-05-26'),[40,51.8],'除息到發放之間算應收，和結算一致')}
{const[E,S]=mk(D0,{cur:{dt:D0,ca:50,cp:''}});E.cashFill(S,'ca',40);eq([...both(E,S),stl(E,S)],[65,0,65],'被動從沒填過：和主動同一天從 0 算起（只有一個交割帳戶、全部填在主動的人，被動的買進不會重複扣）');ok(!E.cashDone(S,'2027-06-01'),'被動有在用但沒填：月結這一步不算完成')}
{const[E,S]=mk(D0,{cur:{dt:D0,c:130}});E.cashFill(S,'ca',40);ok(S.cur.cp==null||S.cur.cp==='','舊資料只有合計：不猜另一格');ok(!E.cashDone(S,'2027-06-01'),'舊資料只填一格：月結不算完成')}
{const[E,S]=mk(D0,{trades:TR().filter(x=>x.ac=='a'),cur:{dt:D0,ca:50}});E.cashFill(S,'ca',40);ok(E.cashDone(S,'2027-06-01')&&E.cashLast(S).d==D0,'沒有用到被動帳戶：只填主動就算完成')}
{const[E,S]=mk(D0);E.cashFill(S,'ca',40);ok(!E.cashDone(S,'2027-06-01'),'只填一格：月結不算完成');E.cashFill(S,'cp',50);ok(E.cashDone(S,'2027-06-01'),'兩格都填：完成')}
{const[E,S]=mk(D0);S.cashDa='2027-05-01';S.cashDp='2027-05-01';eq([E.cashLast(S).da,E.cashLast(S).dp],['2027-05-03','2027-05-03'],'用舊版 App 填過（共用日期比較新）：照共用的日期')}
// ---- 4) 結算日在過去、舊結算、開新一期
{const[E,S]=mk(D0,{cur:{dt:'2027-05-14',dtFix:1,ca:40,cp:80,c:120},cashD:'2027-05-14'});E.cashFill(S,'ca',41);eq([S.cur.ca,S.cur.cp,S.cashDa,stl(E,S)],[41,80,'2027-05-14',121],'結算日固定在 5/14、只改主動：被動不會變成今天的推算值');eq(both(E,S),[66,50],'資產頁從 5/14 推算到今天')}
{const[E,S]=mk(D0,{cur:{dt:'2027-05-25',dtFix:1,ca:50,cp:80,c:130}});E.cashFill(S,'ca',40);eq(stl(E,S),90,'結算日固定在 5/25、被動是 5/3 填的：推算到 5/25')}
{const[E,S]=mk(D0),s={dt:'2027-05-25',dtFix:1,ca:50,cp:80,c:90,cEst:'2027-05-03',p:1,a:1};E.cashLoad(s);eq([s.ca,s.cp,S.cashD],[40,50,'2027-05-25'],'載入以前用推算現金存的結算：兩格換成那天的，合計維持存下來的 90')}
{const sn={dt:'2027-05-25',ca:40,cp:50,c:90,p:1,a:1},[E,S]=mk(D0,{cur:{dt:D0},cashD:'',snaps:[sn]});E.cashFill(S,'ca',39);eq([...both(E,S),stl(E,S)],[64,50,114],'開新一期只填一格：另一格沿用上次結算推算，不會變成 0')}
{const sn={dt:'2027-05-25',ca:50,cp:80,c:90,cEst:'2027-05-03',p:1,a:1},[E,S]=mk(D0,{cur:{dt:D0},cashD:'',snaps:[sn]});eq(both(E,S),[65,50],'上次結算是推算的：從當時真正填的那天算')}
{const[E,S]=mk(D0),c=Object.assign({},S.cur);E.curCash(c,D0);eq([c.ca,c.cp,c.c],[40,50,90],'存結算時兩格一起換成推算的，和合計一致')}
// ---- 5) 多算一次的提醒
{const t=(k,v)=>{const[E,S]=mk(D0);E.cashFill(S,k,v);return S.cashW};
 eq([t('ca',65),t('ca',64),t('ca',40),t('ca',41.5),t('ca',90),t('cp',50),t('cp',75)],[{a:25},{a:25},undefined,undefined,undefined,undefined,undefined],'填的剛好多出未入帳的 25 萬才提醒；沒有未入帳的帳戶不提醒');
 const[E,S]=mk(D0);E.cashFill(S,'ca',65);E.cashFill(S,'cp',50);eq(S.cashW,{a:25},'接著填第二格：第一格的提醒還在');ok(!E.cashDone(S,'2027-06-01'),'提醒沒處理：月結不算完成');
 E.cashWarnFix(S,'a',1);eq([S.cur.ca,S.cashDa,S.cashW,E.cashDone(S,'2027-06-01')],[40,D0,undefined,true],'按「改成」：扣掉多含的，日期不變，月結完成');
 E.cashFill(S,'ca',65);E.cashWarnFix(S,'a',0);eq([S.cur.ca,S.cashW],[65,undefined],'按「沒有含」：數字不動');E.cashFill(S,'ca',40);E.cashFill(S,'ca',65);eq(S.cashW,{a:25},'改填成又多含的：再提醒');E.cashFill(S,'ca',40);eq(S.cashW,undefined,'重填正確的數字：提醒消失')}
{const[E,S]=mk(D0);E.cashFill(S,'ca',65);E.cashFill(S,'ca',65.2);eq(S.cashW,{a:25},'沒處理又重填差不多的數字：提醒還在');
 const[E2,S2]=mk('2027-06-09',{cur:S.cur,cashD:S.cashD,cashDa:S.cashDa,cashDp:S.cashDp,cashW:S.cashW});E2.cashFill(S2,'ca',65);eq(S2.cashW,{a:25},'隔天還沒入帳又填一樣的：提醒還在');
 const[E3,S3]=mk('2027-06-11',{cur:S.cur,cashD:S.cashD,cashDa:S.cashDa,cashDp:S.cashDp,cashW:S.cashW});E3.cashFill(S3,'ca',65);eq([S3.cashW,...both(E3,S3)],[undefined,65,50],'都入帳後填一樣的：數字是對的，提醒消失')}
{const[E,S]=mk(D0,{trades:TR().filter(x=>x.ac=='a'),cur:{dt:D0,ca:50,c:50}});E.cashFill(S,'ca','');E.cashSync();eq([S.cur.ca,S.cur.cp,S.cur.c,E.cashDone(S,'2027-06-01')],['','','',false],'只填過一格又清空：兩格都是沒填，不會剩下舊合計')}
{const[E,S]=mk(D0,{cashD:D0,cashE:'p',cur:{dt:D0,ca:40,cp:50,c:90}});ok(!E.cashDone(S,'2027-06-01'),'前一版自動換成推算值的那格：不算填過');E.cashFill(S,'cp',50);ok(E.cashDone(S,'2027-06-01'),'填了那格：完成')}
// ---- 6) 帳戶間轉帳（被動 → 主動 20 萬）
{const[E,S]=mk(D0),b4=both(E,S,'2027-05-15');eq(E.xferAdd(S,{dt:'2027-06-04',from:'p',amt:200000}),null,'記一筆轉帳');eq([...both(E,S),stl(E,S)],[85,30,115],'兩邊一起加減、合計不變');eq(both(E,S,'2027-05-15'),b4,'轉帳以前的日子不變');
 E.cashFill(S,'ca',60);eq(both(E,S),[85,30],'之後只填主動：被動照樣有扣到轉帳');eq(both(E,S,'2027-05-15'),b4,'重填餘額後，過去的線不會平移');
 E.xferDel(S,S.xfer[0].id);eq([S.cur.ca,...both(E,S)],[60,85,50],'刪掉轉帳：填的餘額不動，被動改回沒扣的')}
{const[E,S]=mk(D0);E.cashFill(S,'ca',60);eq(E.xferSame(S,D0),['a'],'同一天只填過主動：只問主動');ok(/轉帳前還是轉帳後/.test(E.xferAdd(S,{dt:D0,from:'p',amt:200000})),'和填餘額同一天：先問');
 E.xferAdd(S,{dt:D0,from:'p',amt:200000,inc:true});eq(both(E,S),[85,30],'先只填主動（已含轉入）再記轉帳：被動自動扣，合計還是 115')}
{const[E,S]=mk(D0),b4=both(E,S,'2027-05-15');E.cashFill(S,'ca',40);E.cashFill(S,'cp',50);E.xferAdd(S,{dt:D0,from:'p',amt:200000,inc:false});eq([S.cur.ca,S.cur.cp,...both(E,S),stl(E,S)],[40,50,85,30,115],'填的是轉帳前：填的數字不改，推算、結算時加減');eq(both(E,S,'2027-05-15'),b4,'過去的線不變');
 E.cashFill(S,'ca',60);E.cashFill(S,'cp',30);eq([...both(E,S),stl(E,S),S.cur.xo],[85,30,115,undefined],'同一天重填成轉帳後的餘額：不會再加一次');E.xferDel(S,S.xfer[0].id);eq(both(E,S),[85,30],'再刪掉轉帳：填的餘額不動');
 eq([E.xferAdd(S,{dt:'2027-06-10',from:'a',amt:1}),E.xferAdd(S,{dt:'2027-06-04',from:'a',amt:0})],['日期不能是未來','請填日期和金額'],'未來日期、金額 0：擋下')}
// 轉帳前＋只填一格、重填其中一格、存結算、載入
const snapIt=(E,S)=>{const c=Object.assign({},S.cur,{p:1,a:1});c.c=r2((+S.cur.ca||0)+(+S.cur.cp||0));E.curCash(c,S.cur.dt);delete c._cashEst;S.snaps=(S.snaps||[]).filter(s=>s.dt!=c.dt).concat([JSON.parse(JSON.stringify(c))]);return S.snaps.at(-1)};
const loadIt=(E,S,i)=>{const s=JSON.parse(JSON.stringify(S.snaps[i]));s.dtFix=1;E.cashLoad(s);S.cur=s},fresh=(S,D)=>{S.cur={dt:D,ca:'',cp:'',c:''};delete S.cashE;delete S.cashW};
{const[E,S]=mk(D0);E.cashFill(S,'ca',40);E.xferAdd(S,{dt:D0,from:'p',amt:200000,inc:false});eq([...both(E,S),stl(E,S)],[85,30,115],'只填主動（轉帳前）再記轉帳：結算沒有少算');E.cashFill(S,'ca',60);eq([...both(E,S),stl(E,S)],[85,30,115],'主動改填成轉帳後：結算沒有多算')}
{const[E,S]=mk(D0);E.cashFill(S,'ca',40);E.cashFill(S,'cp',50);E.xferAdd(S,{dt:D0,from:'p',amt:200000,inc:false});E.cashFill(S,'ca',60);eq([...both(E,S),stl(E,S)],[85,30,115],'兩格都填（轉帳前）、只重填主動：被動那格還是會扣');
 const s=snapIt(E,S);eq([s.ca,s.cp,s.c],[60,30,90],'存結算：兩格是轉帳後的餘額');fresh(S,D0);eq(both(E,S),[85,30],'開新一期：沿用這次結算，轉帳不重複加減');loadIt(E,S,0);eq([...both(E,S),stl(E,S)],[85,30,115],'再載入這次結算：不重複加減')}
{const[E,S]=mk(D0);E.cashFill(S,'ca',40);E.cashFill(S,'cp',50);const s=snapIt(E,S);E.xferAdd(S,{dt:D0,from:'p',amt:200000,inc:false});eq([S.snaps[0].ca,S.snaps[0].c],[40,90],'先存結算再記轉帳（轉帳前）：存過的數字不變');fresh(S,D0);eq(both(E,S),[85,30],'之後開新一期：有算到這筆轉帳')}
// 先存結算，同一天再記「轉帳前」的轉帳：載入的合計不變、開新一期有算到
{const go=(o,f)=>{const[E,S]=mk(D0,o);f(E,S);const s=snapIt(E,S),c=s.c;return[E,S,c]},chk=(E,S,c,t,m)=>{const S2=JSON.parse(JSON.stringify(S));E.use(S2);fresh(S2,D0);const n=both(E,S2);loadIt(E,S2,0);eq([r2(n[0]+n[1]),stl(E,S2),S2.cur.c],[t,t,c],m)},X={dt:D0,from:'p',amt:200000,inc:false};
 {const[E,S,c]=go({},(E,S)=>E.cashFill(S,'ca',40));E.xferAdd(S,X);chk(E,S,c,115,'只填主動 → 存結算 → 記轉帳：載入、開新一期都沒有多算')}
 {const[E,S,c]=go({},(E,S)=>{E.cashFill(S,'ca',40);E.cashFill(S,'cp',50)});E.cashFill(S,'ca',41);E.xferAdd(S,X);chk(E,S,c,115,'存結算後改填主動，再記轉帳：那次結算也沒有少算')}
 {const[E,S,c]=go({},()=>{});E.xferAdd(S,{dt:D0,from:'p',amt:200000});loadIt(E,S,0);eq([...both(E,S),S.cur.c],[85,30,c],'兩格都是推算的結算，存完才記同一天的轉帳：載入後兩邊都有加減')}
 {const[E,S,c]=go({trades:TR().filter(x=>x.ac=='a'),cur:{dt:D0,ca:50,cp:'',c:50}},(E,S)=>E.cashFill(S,'ca',40));E.xferAdd(S,X);chk(E,S,c,65,'只用一格的人：存結算後記轉帳，載入的合計不變')}}
{const[E,S]=mk(D0,{cur:{dt:D0,ca:50,cp:''},trades:TR().filter(x=>x.ac=='a')});E.cashFill(S,'ca',40);E.xferAdd(S,{dt:D0,from:'p',amt:200000,inc:false});eq(both(E,S),[85,-20],'被動沒填過、記轉帳（轉帳前）：合計不會多 20 萬')}
// ---- 7) 存過的結算
{const sn=[{dt:'2027-05-14',ca:40,cp:'',c:40,p:1,a:1},{dt:'2027-05-25',ca:41,cp:50,c:91,p:1,a:1}],[E,S]=mk(D0,{cur:{dt:D0},snaps:sn});loadIt(E,S,0);eq([S.cur.ca,S.cur.cp,stl(E,S)],[40,'',40],'載入只存一格的舊結算：另一格照樣空白、當 0 算，不會拿更晚的結算來補');
 S.cur={dt:'2027-05-20',dtFix:1};E.cashFill(S,'ca',42);eq(E.cashLast(S).p,0,'結算日固定在 5/20、只填主動：不會用 5/25 的結算')}
{const[E,S]=mk(D0,{cur:{dt:D0},snaps:[{dt:'2027-05-14',ca:40,cp:'',c:40,p:1,a:1}]});loadIt(E,S,0);S.cur.dtFix=0;S.cur.dt=D0;E.cashFill(S,'ca',40);eq([E.cashLast(S).hp,...both(E,S)],[0,65,0],'只用一格的人載入舊結算、回到今天、重填：另一格還是沒填過，不會重複扣買進')}
{const[E,S]=mk(D0);E.cashFill(S,'ca',40);const s=snapIt(E,S);eq([s.ca,s.cp,s.c,s.cr.p,s.cr.dp],[40,50,90,80,'2027-05-03'],'存結算：被動存推算的，原本填的數字和日期另外留著');fresh(S,D0);eq(both(E,S),[65,50],'開新一期沿用上次結算');
 S.trades.push(T('2027-06-01','p','buy',500,100));eq(both(E,S),[65,45],'存結算後補記較早的買進：推算跟著變');eq(E.settle(S,s).c,115,'存過的結算數字不變');loadIt(E,S,0);eq([S.cur.ca,S.cur.cp,S.cur.cr],[40,50,undefined],'載入：用存下來的數字')}
{const[E,S]=mk(D0,{cashD:'2027-05-31',cur:{dt:D0,ca:50,cp:80,c:130},trades:TR().filter(x=>x.dt<'2027-05-31')});const s=snapIt(E,S);eq([s.ca,s.cp,s.cr.da],[50,80,'2027-05-31'],'填完到結算之間沒有買賣：也留著填的日期');fresh(S,D0);S.trades.push(T('2027-06-02','p','buy',500,100));eq(both(E,S),[50,75],'之後補記中間的買進：推算跟著變')}
{const[E,S]=mk(D0,{cur:{dt:D0,ca:50,cp:'',c:50}});const s=snapIt(E,S);fresh(S,D0);E.cashFill(S,'cp',50);eq([E.cashLast(S).ha,...both(E,S)],[2,65,50],'一格從沒填過也能存結算，之後補填那格')}
// 期貨資金移轉：主動、被動各照自己的日期
{const fut={v:1,on:true,accts:[{id:'f1',name:'期貨'}],trades:[],flows:[{id:'x',dt:'2027-05-28',acct:'f1',amt:100000,src:'p'}]},[E,S]=mk(D0,{fut});eq(both(E,S),[65,40],'轉進期貨帳戶：被動少 10 萬');E.cashFill(S,'ca',40);eq(both(E,S),[65,40],'只填主動：被動的期貨移轉還是有扣');E.cashFill(S,'cp',40);eq(both(E,S),[65,40],'填被動：已含移轉，不再扣一次')}
// 轉錢和填餘額同一天（2026-12-24）：填的是轉錢前，要另外扣；不然錢會同時算在現金和期貨帳戶
{const F=()=>({v:1,on:true,accts:[{id:'f1',name:'期貨'}],trades:[],flows:[]}),go=(E,S,b4,src='p',amt=200000)=>{const f={id:'f1',dt:D0,acct:'f1',amt,src};E.futCashXo(S,f,b4);S.fut.flows.push(f)};
 {const[E,S]=mk(D0,{fut:F()});E.cashFill(S,'ca',40);E.cashFill(S,'cp',50);eq(E.futCashSame(S,D0,'p'),'p','今天填過被動：要問轉錢前還是轉錢後');eq([E.futCashSame(S,'2027-06-07','p'),E.futCashSame(S,D0,'ext')],['',''],'別天、範圍以外的錢：不用問');
  go(E,S,true);eq([...both(E,S),stl(E,S),S.cur.cp],[65,30,95,50],'轉錢前：推算和結算的現金都扣 20 萬，填的數字不改');E.cashFill(S,'cp',30);eq([...both(E,S),stl(E,S)],[65,30,95],'重填成轉錢後的餘額：不會再扣一次')}
 {const[E,S]=mk(D0,{fut:F()});E.cashFill(S,'cp',30);go(E,S,false);eq(both(E,S),[65,30],'轉錢後：填的已經扣掉了')}
 {const[E,S]=mk(D0,{fut:F()});E.cashFill(S,'cp',50);go(E,S,true,'p',-100000);eq(both(E,S),[65,60],'從期貨帳戶轉回：加回來')}
 {const[E,S]=mk(D0,{fut:F()});E.cashFill(S,'cp',50);go(E,S,true);E.futCashXoDel(S,'f1');S.fut.flows=[];eq([both(E,S),S.cur.xo],[[65,50],undefined],'刪掉轉錢：記號一起拿掉');go(E,S,false);eq(both(E,S),[65,50],'同一個 id 再用：不會套到舊的記號')}
 {const[E,S]=mk(D0,{fut:F(),trades:TR().filter(x=>x.ac=='a'),cur:{dt:D0,ca:50,cp:'',c:50}});E.cashFill(S,'ca',40);eq(E.futCashSame(S,D0,'p'),'a','被動沒填過：看主動那格');go(E,S,true);const N=both(E,S);eq(r2(N[0]+N[1]),45,'只用一格的人：合計一樣少 20 萬')}
 {const[E,S]=mk(D0,{fut:F()});E.cashFill(S,'ca',40);E.cashFill(S,'cp',50);const s=snapIt(E,S);go(E,S,true);eq(s.c,90,'先存結算再轉錢：存過的數字不變');loadIt(E,S,0);eq([...both(E,S),stl(E,S)],[65,30,95],'載入那次結算：現金有扣到（錢在期貨帳戶）')}
 {const[E,S]=mk(D0,{fut:F()});const s=snapIt(E,S);go(E,S,false);loadIt(E,S,0);eq(both(E,S),[65,30],'結算是推算的、之後才轉錢：載入也有扣到')}}
{const[E,S]=mk(D0);E.xferAdd(S,{dt:'2027-06-04',from:'a',amt:50000});E.cashFill(S,'ca',35);const S2=E.migrate(JSON.parse(JSON.stringify(S))).o;eq([S2.xfer,S2.cashDa,S2.cashDp,...both(E,S2)],[S.xfer,D0,'2027-05-03',...both(E,S)],'匯出再匯入：轉帳、各自的日期都在')}
console.log(`${n-bad}／${n} 通過`);if(bad)process.exit(1);
