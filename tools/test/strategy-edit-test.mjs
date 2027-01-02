// 策略編輯器（2027-01-02，js/strategy-edit.js）：選單每一條 App 都看得懂、文字來回不變、改數字、關掉與加條件、檔數和評估頁一致、存檔
//   node tools/test/strategy-edit-test.mjs　（代號和數字都是虛構的；全市場資料用固定的亂數產生）
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),D=path.join(ROOT,'tools/test/ai'),TODAY='2026-11-12';
const files=[...fs.readFileSync(path.join(ROOT,'index.html'),'utf8').matchAll(/<script src="((?:data|js)\/[^"?]+)/g)].map(m=>m[1]).filter(f=>!/main\.js|back\.js|theme\.js|icons\.js|cloud\.js|month\.js/.test(f));
const src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
// 畫面元素：同一個 id 永遠拿到同一個，才看得到寫進去的內容
const E={},mkEl=()=>({value:'',innerHTML:'',innerText:'',textContent:'',checked:false,style:{},dataset:{},children:[],classList:{add(){},remove(){},toggle(){},contains:()=>false},appendChild(){},focus(){},scrollIntoView(){},addEventListener(){},setAttribute(){},querySelector:()=>null,querySelectorAll:()=>[]});
const noId=new Set(['wlBox']);
const ctx=vm.createContext({console,Math,JSON,Date,Intl,Promise,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,document:{getElementById:id=>noId.has(id)?null:E[id]||(E[id]=mkEl()),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},createElement:mkEl,body:mkEl(),documentElement:mkEl()},
 localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{userAgent:''},location:{href:'',protocol:'file:',search:''},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),indexedDB:{open(){return{}}},fetch:async()=>({ok:false}),confirm:()=>true,alert(){},prompt:()=>null});
ctx.window=ctx;ctx.globalThis=ctx;ctx.AS_HOUR=20;ctx.__TO=[];ctx.__CF=true;
vm.runInContext(src,ctx,{filename:'app.js'});const run=c=>vm.runInContext(c,ctx),J=c=>JSON.parse(run(`JSON.stringify(${c})`)??'null');
ctx.__S=JSON.parse(fs.readFileSync(path.join(D,'settings.json'),'utf8'));
run(`S=migrate(__S).o;stSync(S);for(const k of['upd','stBuild','renderTrades','save','asCalc','asStock','setWs'])try{eval(k+'=()=>{}')}catch(e){}window.asClose=()=>{};toast=t=>__TO.push(t);confirm=()=>__CF;`);
let bad=0;const T=(c,m)=>{console.log(`${c?'✓':'✗'} ${m}`);if(!c)bad++};

// 固定亂數的全市場資料：400 檔，每個欄位有 7% 缺資料
let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,U=(a,b)=>a+rnd()*(b-a),mis=v=>rnd()<.07?null:v;
const F=['c','m20','m60','m120','m20p','m60p','m120p','rsi','rsiLo','mh','mhLo','hi60','hi20','hi250','n','v','av20','fi','it','mg','ry','rHi','rLag','bh','dNL','pe','peMed5','peHi5','pbPct10','pb','dps3','pay3','gm','gmQ','eps4','epsY','epsQ','debt','fcf','jp','adj','lo20','lo250'],s={};
for(let i=0;i<400;i++){const c=String(1000+i),p=U(20,500),L=(n,a,b)=>Array.from({length:n},()=>Math.round(U(a,b))),o={c:p,m20:mis(p*U(.85,1.15)),m60:mis(p*U(.8,1.2)),m120:mis(p*U(.7,1.3)),rsi:mis(U(10,90)),rsiLo:U(5,50),mh:mis(U(-2,2)),mhLo:U(-2,1),hi60:mis(p*U(.9,1.3)),hi20:mis(p*U(.9,1.2)),hi250:mis(p*U(1,2)),n:250,v:U(50,9000),av20:mis(U(50,5000)),fi:L(11,-500,500),it:L(11,-200,200),mg:mis(L(3,100,5000)),ry:mis(L(6,-40,80)),rHi:rnd()<.2?1:0,rLag:0,bh:L(5,20,60),dNL:mis(Math.floor(U(0,20))),pe:mis(U(5,60)),peMed5:mis(U(8,40)),peHi5:U(20,60),dps3:mis(U(0,15)),pay3:mis(U(10,110)),gm:mis(L(5,5,60)),gmQ:'115-3',eps4:mis(U(-3,20)),epsY:mis([U(-1,9),U(-1,9),U(-1,9)]),epsQ:L(8,-1,5),debt:mis(U(10,90)),fcf:mis(U(-9e5,9e5))};o.m20p=o.m20&&o.m20*.99;o.m60p=o.m60&&o.m60*U(.98,1.02);o.m120p=o.m120;s[c]=F.map(k=>o[k]??null)}
s['1399'][F.indexOf('jp')]=['2026-11-10',-50];
ctx.__CK={_t:1,d:'2026-11-11',rM:'2026-10',rFrom:'2024-01',fQ:'115-3',f:F,s,mkt:{taiex:{c:2e4,hi250:25e3,m20:21e3,m60:19e3},fx:{d:'2026-11-11',v:-300,rank:3,n:240}},ind:{}};
run(`CK=__CK;for(const k in CKM)delete CKM[k];S.px={};S.pxd={};S.pxa={};PXL={};S.watch=[];S.theses=[];S.trades=[];S.init=[];S.attr={};S.outlook={};S.strategies=[];S.stSeed=0;stSeed(S,1)`);
const ids=J('S.strategies.map(s=>s.id)'),open=id=>{run(`SE=null;seOpen('${id||''}')`)},it=(f,i)=>J(`SE.L['${f}'].filter(l=>l.k=='i')[${i}].id`),hd=(f,i)=>J(`SE.L['${f}'].filter(l=>l.k=='h')[${i}].id`),out=f=>run(`seTxt()['${f}']`);

// 一、選單
{const C=J('SE_CAT.flatMap(([n,L])=>L.map(([g,t,nd])=>[n,g,t,nd||0,ckAuto(t),seSigT(t),seNums(t).map(x=>x.v),seTagOf(t)]))'),bad1=C.filter(x=>!x[4]||!/^[1-9]\d*\/0$/.test(x[5]));T(C.length>=55&&!bad1.length,`選單 ${C.length} 條，App 全部看得懂${bad1.length?'：'+bad1.map(x=>x[2]).join('、'):''}`);
 T(C.every(x=>x[7]===x[1]),'沒寫小標籤時猜的分類和選單一樣'+C.filter(x=>x[7]!==x[1]).map(x=>x[2]+x[7]).join('、'));
 const nx=J(`SE_CAT.flatMap(([n,L])=>L.flatMap(([g,t])=>seNums(t).flatMap(x=>[-1,1].map(d=>{const v=seNext(x,t,d);return v==null?null:[t,v,x.put(v),x.fine(v)&&ckAuto(x.put(v))]})))).filter(Boolean)`);T(nx.length>60&&nx.every(x=>x[3]),'每個數字按一次 − 或 ＋，App 還是看得懂'+nx.filter(x=>!x[3]).map(x=>x[2]).join('、'));}
{const X=J(`SE_EXIT.map(([lb,c,a])=>{const t=lb+'：'+c+'，'+SE_ACT[a],r=exRules({exit:'1. '+t});return[t,r.length,r[0]&&r[0].frac,ckAuto(exNorm(r[0]?r[0].cond:'x')),a,stWrongDef({exit:'1. '+t})]})`),b=X.filter(x=>x[1]!==1||!x[3]||x[2]!==[1,.5,0][x[4]]);T(X.length>=18&&!b.length,`賣出條件 ${X.length} 條：看得懂、動作讀得對${b.map(x=>x[0]).join('、')}`);}

// 二、文字來回不變
{const odd='說明第一行\n\n【選什麼：全部符合】（備註）\n 1． 怪編號\n1. 〔基〕負債比 < 50%（註 2 個）  \n  2、〔技〕RSI < 30\n- 中間的說明\n4) 〔籌〕外資近 5 日合計買超\n【空的】\n';ctx.__o=odd;
 T(run(`(SE={n:1},seOut(seParse(__o,'screen'))===__o)`)&&J(`S.strategies.every(s=>['screen','entry','exit'].every(f=>seOut(seParse(s[f],f))===s[f]))`)&&run(`seOut(seParse('','entry'))===''`),'沒有改：存回去一個字都不變（含說明文字、怪編號、空行）');}

// 三、改數字、換詞
const num=t=>{ctx.__t=t;return J('seNums(__t).map(x=>x.v)')};
T(num('月營收年增率連 3 個月 > 20%').join()==='3,20'&&num('近 20 日平均成交量 ≥ 1,000 張').join()==='1000'&&num('從 52 週高點回落 ≥ 20%').join()==='20'&&num('股價淨值比落在近 10 年區間的下 1/3').length===0&&num('投信近 5 日合計買超 ≥ 近 20 日平均成交量的 5%').join()==='5,5'&&num('融資餘額近 10 日沒有增加').join()==='10'&&num('產業有 2 年以上結構性成長（股票屬性）').length===0&&num('新產品 3 月出貨').length===0,'只有改了有作用的數字可以改；看不懂的條件不給改');
T(num('第 1 批（跌深）：3 項中至少 2 項：〔技〕從 52 週高點回落 ≥ 25%；〔技〕收盤低於季線 20% 以上；〔技〕RSI < 30').join()==='2,25,20,30','「幾項中至少幾項」：批次、總項數不給改');
T(run(`seNums('近 20 日平均成交量 ≥ 500 張')[0].put(2000)`)==='近 20 日平均成交量 ≥ 2,000 張'&&J(`seSwaps('收盤站上季線，且季線上彎')`)[0].op.join()==='月線,季線,半年線'&&J(`seSwaps('加權指數站上季線')`)[0].op.join()==='月線,季線'&&J(`seSwaps('股價位於季線與半年線之上')`).length===0&&J(`seSwaps('投信連 3 日買超')`)[0].op.join()==='投信,外資','千分位、可以換的均線和法人（換了看不懂的不列）');
const g2=ids[J('S.strategies.findIndex(s=>/營收成長/.test(s.name))')];open(g2);const E0=J(`stStrat(S,'${g2}').entry`);
run(`seStep('${it('screen',0)}',1,1)`);T(out('screen')==='【選什麼：全部符合】\n1. 月營收年增率連3個月>25%\n2. 毛利率沒有連2季下滑\n3. 近20日平均成交量≥1,000張'&&out('entry')===E0&&J(`stStrat(S,'${g2}').screen`).includes('>20%'),'按 ＋：只動那個數字，還沒存檔前策略不變');
run(`sePut('${it('screen',0)}',1,'18')`);run(`sePut('${it('screen',0)}',1,'abc')`);T(out('screen').includes('>18%')&&/沒有改/.test(ctx.__TO.at(-1)),'直接打數字；打錯不改');
run(`seAcc('${it('screen',0)}',true)`);T(out('screen').includes('>18% 且加速')&&run(`ckAuto('月營收年增率連3個月>18% 且加速')`),'一個月比一個月高');run(`seAcc('${it('screen',0)}',false)`);
T(JSON.stringify(J('seChg()'))===JSON.stringify([['選什麼','月營收年增率連3個月>20%','月營收年增率連3個月>18%']])&&J(`seDiff('連 3 個月 > 20%','連 3 個月 > 25%')`).join('|')==='連 3 個月 > |20|25|%'&&J(`seDiff('近 10 日','近 110 日')`).join('|')==='近 |10|110| 日','改了什麼：只標不同的地方，數字整個標');

// 四、關掉、加條件、門檻
run(`seTog('${it('screen',1)}')`);T(out('screen')==='【選什麼：全部符合】\n1. 月營收年增率連3個月>18%\n2. 近20日平均成交量≥1,000張','關掉一條：存檔時拿掉、重新編號');
run(`seTog('${it('screen',1)}')`);T(out('screen').includes('2. 毛利率沒有連2季下滑\n3. '),'再打開：回到原本');
run(`seNeed('${hd('entry',0)}',1)`);T(out('entry').startsWith('【何時買：至少 3 項】'),'至少幾項');run(`seNeed('${hd('entry',0)}',1)`);T(out('entry').startsWith('【何時買：至少 3 項】'),'門檻不超過條件數');
run(`seTog('${it('entry',0)}')`);T(out('entry').startsWith('【何時買：至少 2 項】\n1. 突破前波高點'),'條件變少，門檻跟著降');run(`seTog('${it('entry',0)}');seNeed('${hd('entry',0)}',-1)`);T(out('entry')===E0,'全部改回來：和原本一模一樣');
run(`seTog('${it('entry',3)}')`);T(!out('entry').includes('【不買')&&out('entry').includes('【買多少】'),'整組都關掉：標題一起拿掉');
run(`seAdd('${hd('entry',0)}');sePick('3.0');seSwap('new','季線','月線');seAddOk()`);T(out('entry').includes('3. 外資近5日合計買超\n4. 收盤站上月線\n'),'加條件：接在那一組最後面');
run(`seAdd('${hd('entry',0)}');sePick('3.0');seSwap('new','季線','月線');seAddOk()`);T((out('entry').match(/收盤站上月線/g)||[]).length===1&&/已經有了/.test(ctx.__TO.at(-1)),'同一組重複的不加');
run('seGo("main")');run(`seAdd('exit');sePick('e0');seStep('new',0,1);SE.add.act=1;seAddOk()`);T(out('exit').endsWith('\n5. 停損：跌破均價 −20%，賣出一半'),'加賣出條件：標題、條件、動作');
run(`seTxt1('buy');`);(E.seTx=E.seTx||mkEl()).value='分 3 批、每批 1/3\n';run('seBuyOk()');T(out('entry').endsWith('【買多少】分 3 批、每批 1/3'),'買多少：改文字');
ctx.__s=JSON.parse(JSON.stringify(J(`stStrat(S,'${g2}')`)));run(`__s.screen='';__s.entry='【買多少】分 2 批';S.strategies.push(Object.assign(__s,{id:'S90'}))`);open('S90');run(`seAdd('+選什麼');sePick('0.10');seAddOk();seAdd('+不買');sePick('3.5');seAddOk();seAdd('+何時買');sePick('own')`);(E.seOwn=E.seOwn||mkEl()).value='2. 新產品已經出貨';run('seAddOk()');
T(out('screen')==='【選什麼：全部符合】\n1. 近 3 年 EPS 穩定'&&out('entry')==='【何時買：至少 1 項】\n1. 新產品已經出貨\n【不買】\n1. 距季線乖離 > 15%\n【買多少】分 2 批','沒有那一段：自動加標題，不買放在買多少前面；自己寫的去掉編號');
ctx.__s2={id:'S91',ver:1,on:1,name:'t',screen:'【選什麼：全部符合】\n1. 〔基〕負債比 < 50%',entry:'【何時買：依序加碼】\n1. 第 1 批：〔技〕RSI < 40\n2. 第 2 批：〔技〕RSI > 90',exit:'',stopPct:10,hist:[]};run('S.strategies.push(__s2)');open('S91');run(`seAdd('${hd('screen',0)}');sePick('0.10');seAddOk()`);T(out('screen').endsWith('2. 〔基〕近 3 年 EPS 穩定'),'原本有小標籤的策略，新加的也有');

// 五、檔數和評估頁同一套判斷（沒有部位，不會碰到個人上限）；依序加碼：評估頁把第 1 批還沒到的算「還差」，這裡算不符合
const cmp=id=>J(`(()=>{const st=stStrat(S,'${id}'),r=seTotal(st),a={ok:[],wait:[]};for(const c of seUni()){const v=evCheck(c,st).v;if(a[v])a[v].push(c)}return[JSON.stringify(a.ok)==JSON.stringify(r.ok),JSON.stringify(a.wait)==JSON.stringify(r.wait),r.ok.length,r.wait.length,r.near,r.N,[...r.by].reduce((n,x)=>n+x[1].length,0),r.wait.every(c=>a.wait.includes(c))]})()`);
run(`S.init=[];S.trades=[];S.theses=[];S.strategies.push({id:'S92',ver:1,on:1,name:'混合',screen:'【選什麼：全部符合】\\n1. 近 4 季 EPS 合計 > 0\\n2. 產業龍頭或寡占（股票屬性）',entry:'【何時買：至少 1 項】\\n1. RSI < 40\\n2. 自己看的\\n【不買】\\n1. 距季線乖離 > 10%\\n2. 賺賠比 < 2',exit:'',stopPct:10,hist:[]})`);
{const R=ids.concat(['S92']).map(cmp),o=cmp('S91');T(R.every(r=>r[0]&&r[1]&&r[4]===r[6]&&r[5]===399)&&R.some(r=>r[2]>0)&&R.some(r=>r[3]>0),`全部符合、只差資料的名單和評估頁一樣（${R.map(r=>r[2]+'／'+r[3]).join('、')}）；跳動標記的股票不算`);
 T(o[0]&&o[2]>0&&o[7]&&o[2]<J(`seTotal(Object.assign({},stStrat(S,'S91'),{entry:''})).ok.length`),`依序加碼：只看第 1 批，全部符合的名單和評估頁一樣（${o[2]} 檔）`);}
{const near=(e,sc)=>J(`(()=>{const r=seTotal({id:'x',screen:'${sc||''}',entry:'${e}',stopPct:10});return[r.near,r.ok.length,[...r.by.keys()]]})()`),t='1. RSI < 30\\\\n2. RSI < 40\\\\n3. RSI < 50'.replace(/\\\\n/g,'\\n'),a=near('【何時買：至少 2 項】\\n'+t),b=J(`seUni().filter(c=>{const r=ckM(c).rsi;return r!=null&&r>=40&&r<50}).length`);T(a[0]===b&&b>0,`至少幾項：差 2 項以上的不算「差一項」（${a[0]}）`);
 const d=near('','【選什麼：全部符合】\\n1. RSI < 40\\n2. RSI<40'),e=near('','【選什麼：全部符合】\\n1. RSI < 40');T(d[0]===e[0]&&e[0]>0,'同一條寫兩次：只差那一條的還是算差一項');}
{const r=J(`(()=>{const st=Object.assign({},stStrat(S,'S91'),{screen:'【選什麼：全部符合】\\n1. 大盤從高點回檔 ≥ 30%'}),r=seTotal(st);return[r.ok.length,r.mk]})()`);T(r[0]===0&&/大盤/.test(r[1])&&run(`seCnt(seVec('大盤從高點回檔 ≥ 10%',{}),'大盤從高點回檔 ≥ 10%')`)==='今天成立'&&run(`seCnt(seVec('自己看的',{}),'自己看的')`)==='自己判斷'&&run(`seCnt(seVec('產業龍頭或寡占（股票屬性）',{}),'產業龍頭或寡占（股票屬性）')`)==='要先補資料','大盤條件、自己判斷、缺資料的顯示');}

// 六、存檔
open(g2);run('seSave()');T(/請先寫為什麼改/.test(ctx.__TO.at(-1))&&J(`stStrat(S,'${g2}').ver`)===1,'沒寫原因不能存新版本');
run(`seStep('${it('exit',3)}',0,1)`);run(`SE.why=' 停損太緊 ';seSave()`);{const s=J(`stStrat(S,'${g2}')`);T(s.ver===2&&s.exit.includes('跌破均價−15%')&&+s.stopPct===15&&s.hist.length===2&&s.hist[1].reason==='停損太緊'&&+s.hist[1].snap.stopPct===15&&s.hist[1].snap.exit===s.exit&&+s.hist[0].snap.stopPct===12&&run('SE===null'),'存成新版本：停損 % 一起改，舊版本留著');}
open(g2);run(`sePut('${it('exit',3)}',0,'20')`);ctx.__CF=false;run('seSave(1)');T(J(`stStrat(S,'${g2}').hist.at(-1).minor??0`)===0,'條件有變要存小修正：會先問，按取消不存');ctx.__CF=true;run('seSave(1)');{const s=J(`stStrat(S,'${g2}')`);T(s.ver===2&&s.hist.length===2&&s.hist[1].minor===1&&s.hist[1].snap.exit.includes('−20%'),'小修正：版本號不變');}
run(`stStrat(S,'${g2}').stopPct=8`);open(g2);run(`sePut('${it('exit',3)}',0,'25');SE.why='x';seSave()`);T(+J(`stStrat(S,'${g2}').stopPct`)===8,'預設停損原本就和規則不同：不動它');
open(g2);run(`sePut('${it('exit',3)}',0,'30');stStrat(S,'${g2}').screen+='\\n9. 別處加的';SE.why='x';seSave()`);T(!J(`stStrat(S,'${g2}').exit`).includes('30%')&&/別的地方改過/.test(ctx.__TO.at(-1)),'開著編輯時別的地方改過：不覆蓋');
{const n=J('S.strategies.length');open('');run('seSave()');T(J('S.strategies.length')===n&&/策略名稱/.test(ctx.__TO.at(-1)),'新策略要有名稱');run(`SE.name='我的';SE.logic='理由';seSave()`);const s=J('S.strategies.at(-1)');T(J('S.strategies.length')===n+1&&s.name==='我的'&&s.ver===1&&s.hist.length===1&&s.hist[0].reason==='初版'&&s.hist[0].snap.screen===s.screen&&+s.stopPct===15&&J('stConds(S.strategies.at(-1)).length')===2,'建立新策略：初版、停損照規則');}
open(g2);run(`sePut('${it('exit',3)}',0,'35')`);ctx.__CF=false;run('seClose()');T(run('SE!==null'),'沒存檔要離開會先問');ctx.__CF=true;run('seClose()');run(`seOpen('${g2}')`);T(out('exit').includes('−35%')&&/接著上次/.test(ctx.__TO.at(-1)),'離開後再打開：接著上次的修改');
// 何時賣：編號不變，論點記的「不適用」「不照做」不會跑到別條
run(`S.strategies.push({id:'S98',ver:1,on:1,name:'賣',term:'中',screen:'【選什麼：全部符合】\\n1. 負債比 < 50%',entry:'【買多少】\\n分 4 批、每批 1/4\\n- 說明',exit:'1. 停利：回到前高，賣出一半\\n2. 收盤跌破季線：全部賣出\\n3. 停損：跌破均價 −10%，全部賣出',stopPct:10,hist:[{ver:1,date:'2026-01-01',reason:'初版',snap:{exit:'1. a\\n7. 舊的'}}]})`);
open('S98');run(`seTog('${it('exit',0)}');seAdd('exit');sePick('e1');seAddOk()`);T(out('exit')==='2. 收盤跌破季線：全部賣出\n3. 停損：跌破均價 −10%，全部賣出\n8. 跌破均線：收盤跌破季線，全部賣出'&&J(`exRules({exit:seTxt().exit}).map(x=>x.key)`).join()==='2,3,8','拿掉、加賣出條件：原本的編號不變，新的不用舊版本用過的編號');
run('seReset()');T(out('exit').startsWith('1. 停利')&&!J('seDirty()'),'放棄修改：回到存檔的樣子');
T(run('seBuyT()')==='分 4 批、每批 1/4\n- 說明','買多少寫在下一行也讀得到');run(`seTxt1('buy')`);E.seTx.value='分 5 批\n- 說明';run('seGo("save")');T(out('entry')==='【買多少】\n分 5 批\n- 說明'&&JSON.stringify(J('seChg()').map(x=>x[0]))==='["買多少"]','打到一半直接按存檔：先套用，原本分行的寫法不變');
run(`seGo('main');seTxt1('${it('screen',0)}')`);E.seTx.value='負債比 < 45%';run(`seTog('${it('exit',1)}')`);T(out('screen').endsWith('1. 負債比 < 45%')&&!out('exit').includes('跌破季線'),'改文字到一半點別的：先套用');
open(g2);run(`seOpen('S98')`);T(out('screen').endsWith('45%'),'中間開過別的策略，草稿還在');run(`stStrat(S,'S98').exit+='\\n9. 別處加的';seOpen('S98')`);T(out('screen').endsWith('50%')&&/不接了/.test(ctx.__TO.at(-1)),'別的地方改過：不接舊草稿，會說');
// 搜尋、負的門檻
T(run(`seHit('收盤站上月線','均線')`)==='收盤站上月線'&&run(`seHit('收盤站上月線','季線')`)==='收盤站上季線'&&run(`seHit('投信連 3 日買超','外資')`)==='外資連 3 日買超'&&run(`seHit('負債比 < 50%','外資')`)===''&&num('月營收年增率 > −10%').length===0,'搜尋：俗稱、可以換的詞都找得到；負的門檻不給按鈕調');
T(run(`seLine('1.5 倍以上')`)==='1.5 倍以上'&&run(`seLine('3. 條件')`)==='條件','自己寫的：去掉編號，小數不動');
// 引號和角括號
open('S91');run(`seTxt1('${it('screen',0)}')`);(E.seTx=E.seTx||mkEl()).value='"><img src=x onerror=1> 條件';run(`seTxOk('${it('screen',0)}')`);{const h=E.asOvB.innerHTML;T(!/<img/.test(h)&&!/="[^"]*"><img/.test(h),'自己寫的文字有跳脫');}
console.log(bad?`\n${bad} 項失敗`:'\n全部通過');process.exit(bad?1:0);
