// 先看公司（2026-12-25，js/company.js）：不套策略的數字、同族群比較、不歸類的規劃與股數、問 AI 的文字、匯入更新觀察名單草稿
//   node tools/test/company-test.mjs　（代號和數字都是虛構的，0050 只當 ETF 的例子）
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),D=path.join(ROOT,'tools/test/ai');
const TODAY='2026-11-12';
const files=[...fs.readFileSync(path.join(ROOT,'index.html'),'utf8').matchAll(/<script src="((?:data|js)\/[^"?]+)/g)].map(m=>m[1]).filter(f=>!/main\.js|back\.js|theme\.js|icons\.js|tip\.js|cloud\.js|brief-sync\.js|month\.js/.test(f));
let src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
const el=()=>new Proxy(function(){},{get:(t,k)=>k==='style'||k==='dataset'||k==='classList'?new Proxy({},{get:()=>()=>{}}):k==='value'||k==='innerHTML'||k==='textContent'?'':k==='children'||k==='options'?[]:k===Symbol.toPrimitive?()=>'':el(),set:()=>true,apply:()=>el()});
const ctx=vm.createContext({console,Math,JSON,Date,Intl,Promise,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,document:new Proxy({},{get:(t,k)=>k==='querySelectorAll'||k==='getElementsByClassName'?()=>[]:k==='getElementById'||k==='querySelector'?()=>el():k==='addEventListener'?()=>{}:el()}),
 localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{userAgent:''},location:{href:'',protocol:'file:',search:''},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),indexedDB:{open(){return{}}},fetch:async()=>({ok:false,json:async()=>({}),text:async()=>''}),requestAnimationFrame:()=>0,getComputedStyle:()=>({getPropertyValue:()=>''}),alert(){},confirm:()=>true,ResizeObserver:class{observe(){}},IntersectionObserver:class{observe(){}},TextEncoder,TextDecoder,URL,Blob,crypto:globalThis.crypto,AbortController});
ctx.window=ctx;ctx.globalThis=ctx;ctx.AS_HOUR=20;ctx.__ASK=[];ctx.__ANS='';ctx.prompt=q=>{ctx.__ASK.push(q);return ctx.__ANS};
vm.runInContext(src,ctx,{filename:'app.js'});const run=c=>vm.runInContext(c,ctx),J=c=>JSON.parse(run(`JSON.stringify(${c})`)??'null');
ctx.__S=JSON.parse(fs.readFileSync(path.join(D,'settings.json'),'utf8'));ctx.__US=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/test/us/us-block.json'),'utf8'));
let bad=0;const T=(c,m)=>{console.log(`${c?'✓':'✗'} ${m}`);if(!c)bad++},ask=a=>{ctx.__ASK=[];ctx.__ANS=a};
// 畫面更新的部分這裡不測，換成空的
run(`S=migrate(__S).o;stSync(S);for(const k of['upd','stBuild','renderTrades','save','asCalc','asStock','asTradeDone','asOvOpen','toast','pxApply'])try{eval(k+'=()=>{}')}catch(e){}window.asStock=()=>{};window.asClose=()=>{};asCur=null;`);

// 虛構的檢核資料：同族群 7 檔（9001 是要看的那檔）、金融 6 檔、ETF、只有 3 檔的小族群
const F=['c','m20','m60','m120','rsi','hi250','lo250','v','av20','fi','it','mg','ry','rLag','bh','pe','pb','peMed5','peHi5','pbPct10','dps3','pay3','gm','gmQ','eps4','epsY','epsQ','debt','fcf','jp','eqK'];
const mk=o=>F.map(k=>k in o?o[k]:null),base={c:100,m20:98,m60:95,m120:90,rsi:50,hi250:125,lo250:80,v:1000,av20:2000,fi:[10,-5],it:[3,4],mg:[90,95,100],bh:[50,51,52],rLag:0,dps3:2,pay3:40,gmQ:'115-3',eps4:5,epsY:[3,4,5],epsQ:[1,1,1,1,1.2,1.3,1.4,1.5],debt:40,fcf:5e5,eqK:'115-3',peMed5:15,peHi5:25,pbPct10:0.5};
const s={'9001':mk({...base,pe:20,pb:2,ry:[1,2,3,10,20,30],gm:[30,31,32,33]})};
[10,12,14,16,18,null].forEach((pe,i)=>s['901'+i]=mk({...base,av20:1000*(i+1),pe,pb:1+i,ry:[0,0,0,i,i,i],gm:[20,20,20,20+i]}));
for(let i=0;i<6;i++)s['28'+(10+i)]=mk({...base,pe:9+i,eps4:100/(9+i),pb:1,ry:[30,20,10,5,-5,-9],gm:null,gmQ:null,eqK:'115-1',fcf:-9e6,debt:92});
for(let i=0;i<3;i++)s['950'+i]=mk({...base,pe:10,pb:1,ry:[1,1,1,1,1,1],gm:[10,9,8,7]});
s['0050']=mk({...base});ctx.__CK={_t:1,d:'2026-11-11',rM:'2026-10',f:F,s,mkt:{taiex:{c:20000,hi250:25000,m20:21000,m60:22000}},ind:{}};
const G={prim:Object.fromEntries(Object.keys(s).filter(c=>/^9/.test(c)).map(c=>[c,c[1]=='5'?'T02':'T01'])),th:{T01:'測試族群',T02:'小族群'}};ctx.__G=G;
run(`CK=__CK;GRPP=__G;for(const k in CKM)delete CKM[k];for(let i=0;i<6;i++)IND['28'+(10+i)]='金融保險業';S.px={};S.pxd={};S.pxa={};PXL={};S.watch=[];S.theses=[];S.trades=[];S.init=[];S.attr={};S.tags={};EV.codes=[];`);
const row=(d,g,t)=>((d.G.find(x=>x.g==g)||{L:[]}).L.find(x=>x.t==t))||null;

// ---- 1) 數字和同族群
let X=J(`coData('9001')`);
T(row(X,'估值','本益比').v==='20 倍'&&row(X,'估值','本益比').n[0]==='同族群中位數 14 倍（5 檔）','本益比：和同族群中位數比，不含自己、沒有本益比的不算');
T(row(X,'成長','月營收年增').v==='10 月 +30%'&&row(X,'成長','月營收年增').n.some(x=>/近 3 個月平均 \+20%/.test(x))&&/5 月 \+1%/.test(row(X,'成長','月營收年增').n.join()),'月營收：月份對得上，近 3 個月平均');
T(row(X,'成長','單季 EPS').v==='26Q3 1.5 元'&&/去年同季 1 元（\+50%）/.test(row(X,'成長','單季 EPS').n[0]),'單季 EPS 和去年同季比');
T(row(X,'賺錢能力','毛利率').n[0]==='同族群中位數 22.5%（6 檔）'&&/中位數 \+1\.7%|中位數 \+2\.5%/.test(row(X,'成長','月營收年增').n.join())&&row(X,'現金與負債','負債占資產').n[0]==='同族群中位數 40%（6 檔）','毛利率、營收年增、負債也和同族群比');
T(X.W.length===0&&X.cnt===6,'沒有要留意的就不列');T(X.top.length===6&&X.top[0].c==='9015'&&X.top[0].pe===null,'同族群成交值由大到小');
T(row(J(`coData('9500')`),'估值','本益比').n.every(x=>!/同族群/.test(x)),'同族群不到 5 檔就不比');
{const W=J(`coData('9500')`).W;T(W.some(x=>/毛利率連 2 季下降/.test(x)),'毛利率連 2 季下降會提醒')}
X=J(`coData('2810')`);T(X.W.length===1&&/停在 26Q1（應有 26Q2）/.test(X.W[0])&&row(X,'成長','單季 EPS').v==='26Q1 1.5 元','EPS 季別用自己的，過期會寫清楚');
T(!row(X,'賺錢能力','毛利率')&&!row(X,'現金與負債','自由現金流')&&X.fin===true,'金融業：不列毛利率、現金流，營收變小不提醒');
run(`__e=CK.s['9001'][CK.f.indexOf('eqK')];CK.s['9001'][CK.f.indexOf('eqK')]=null;for(const k in CKM)delete CKM[k]`);T(row(J(`coData('9001')`),'成長','單季 EPS').v==='最近一季 1.5 元','檢核資料還沒有季別欄位時不亂標');run(`CK.s['9001'][CK.f.indexOf('eqK')]=__e;for(const k in CKM)delete CKM[k]`);
T(run(`coData('0050')`)===null&&run(`coData('1234')`)===null,'ETF、沒有資料的股票不硬算');
run(`__k=CK.s['9001'].slice();const set=(k,v)=>CK.s['9001'][CK.f.indexOf(k)]=v;set('pe',30);set('eps4',-1);set('epsQ',[1,1,1,2,1,1,1,1.5]);set('fcf',-5e6);set('ry',[1,40,30,20,10,5]);set('jp',['2026-11-02',-30]);set('rLag',1);for(const k in CKM)delete CKM[k]`);
{const W=J(`coData('9001')`).W.join('｜');T(['合計虧損','比去年同季少','連 3 個月變小','高於自己近 5 年上緣','單日漲跌 -30%','還沒公布'].every(x=>W.includes(x)),`要留意的都列出來（${W.split('｜').length} 項）`)}
T(/9 月 \+5%/.test(run(`JSON.stringify(coData('9001').G)`)),'最新月營收還沒公布時，月份往前推一個月');run(`CK.s['9001']=__k;for(const k in CKM)delete CKM[k]`);
// 近 4 季 EPS 和本益比反推的對不上（虛構：1 股變 3 股沒換算好）
{const W=v=>{run(`CK.s['9001']=__k.slice();CK.s['9001'][CK.f.indexOf('eps4')]=${v};for(const k in CKM)delete CKM[k]`);return J(`coData('9001')`).W.filter(x=>/對不上/.test(x))};
 T(W(15).length===1&&/15 元.*5 元/.test(W(15)[0])&&W(5.8).length===0&&W(3).length===1,'近 4 季 EPS 和本益比反推的差 25% 以上會提醒');
 run(`CK.s['9001'][CK.f.indexOf('pe')]=1000;CK.s['9001'][CK.f.indexOf('eps4')]=0.4;for(const k in CKM)delete CKM[k]`);T(!J(`coData('9001')`).W.some(x=>/對不上/.test(x)),'EPS 只有幾毛錢、差不到 0.5 元的不提醒');
 run(`CK.s['9001']=__k;for(const k in CKM)delete CKM[k]`)}

// ---- 選股票：換一檔清掉原本的、再加一檔留著、兩檔以上一起問
{run(`if(typeof tipI=='undefined')window.tipI=()=>'';__O=[];__E=evOpen;evOpen=o=>__O.push(o);aiOpen=o=>__O.push(o);AA=Object.assign({},AA,{q:'co',codes:['9001']})`);const p1=run('aaCoPick()');run(`AA.codes=['9001','9011','9012']`);const p3=run('aaCoPick()');run('AA.codes=[]');const p0=run('aaCoPick()');
 T(/evOpen\(\{codes:\[\],[^>]*>🔍 換一檔/.test(p1)&&/evOpen\(\{codes:AA\.codes,[^>]*>＋再加一檔/.test(p1),'換一檔會清掉原本的；再加一檔留著');
 T(!/再加一檔/.test(p3)&&/換一檔/.test(p3)&&/選股票/.test(p0)&&!/再加一檔/.test(p0),'已經 3 檔不能再加；還沒選時只有「選股票」');
 run(`EV.codes=['9001','0050','9011'];coAsk();coAsk('9011')`);const O=J('__O');T(O[0].codes.join()==='9001,9011'&&O[1].codes.join()==='9011','一起問：選好的都放進去（ETF 不放）；卡片上的按鈕照舊只問那一檔');
 const html=(...c)=>{run(`__H='';asOvOpen=h=>{__H=h};EV=Object.assign({},EV,{mode:'stock',view:'co',codes:${JSON.stringify(c)}});evRender()`);return run('__H')};
 T(/onclick="coAsk\(\)">🤖 問 AI：這 2 檔一起/.test(html('9001','9011'))&&!/一起<\/button>/.test(html('9001'))&&!/一起<\/button>/.test(html('9001','0050')),'評估頁：2 檔個股以上才有「一起問」');
 T((html('9001','9011').match(/🤖 問 AI：查這家公司/g)||[]).length===2,'每張卡片的按鈕不變');
 const tx=(...c)=>run(`AA=Object.assign({},AA,{q:'co',codes:${JSON.stringify(c)},free:''});aaCoText('x')`),t2=tx('9001','9011'),t1=tx('9001');
 T(/這 2 家公司/.test(t2)&&/■ 9001/.test(t2)&&/■ 9011/.test(t2)&&/對照表/.test(t2)&&/不說該選哪一檔/.test(t2)&&/\n4\. 最後一句：每檔現在/.test(t2)&&/這家公司/.test(t1)&&!/對照表/.test(t1)&&/\n3\. 最後一句：現在/.test(t1),'兩檔以上多一張對照表；只問一檔時文字照舊');
 run(`evOpen=__E;asOvOpen=()=>{};EV.codes=[]`)}

// ---- 2) 不歸類的股數：和策略同一套算法，每筆風險 1.5%，受個股、族群上限和風險上限限制
run(`S.Wa=100;S.cashA='';S.cashDa='';asHeatCap=()=>({});ST_RG=null;stExposure=()=>({tot:1e6,mv:0,by:{},grp:{},noPx:[],after:()=>1e6})`);
T(run(`coQty('9001',90).q`)===1500&&run(`coQty('9001',90).z.by`)==='每筆風險','停損 −10%：100 萬 × 1.5% ÷ 10 元＝1,500 股');
T(run(`coQty('9001',96).q`)===2000&&run(`coQty('9001',96).z.by`)==='個股上限','停損近、股數變多時被個股上限 20% 擋下（2,000 股）');
T(run(`coQty('9001',90).q===stBuyQty(S,'9001',{id:'S9',riskPct:1.5},100,90,1).q`),'和同樣風險的策略算出來相同');
T(run(`coQty('9001',90).w1`)===15&&/0\.0% → 15\.0%（上限 20%）/.test(run(`coQtyHtml('9001',90)`))&&/「測試族群」0\.0% → 15\.0%（上限 40%）/.test(run(`coQtyHtml('9001',90)`)),'買滿後的占比：這檔和族群');
T(/低於現價/.test(run(`coQty('9001',100).err`))&&run(`coQty('9001','').err`)===''&&/沒有現價/.test(run(`coQty('1234',5).err`)),'停損高於現價、沒填、沒有現價');
run(`ST_RG={t:Date.now()+1e9,H:{tot:2,cap:1}}`);T(run(`coQty('9001',90).q`)===0&&/⛔/.test(run(`coQtyHtml('9001',90)`)),'超過風險上限：不能買');run('ST_RG={t:Date.now()+1e9,H:null}');

// ---- 漲跌拆開看：這檔、同族群、基準 ETF；還原分割；挑出和同族群差最多的日子
{const day=i=>new Date(Date.parse('2026-11-11')-i*864e5).toISOString().slice(0,10),D={};
 // 70 個交易日：前 40 天 200 元，之後每天跌 1 元；第 10 天前那天單日再多跌 20 元。同族群每檔都跌 5%（最後一天），0050 不動。更早以前 1 股變 2 股（帳面價是兩倍）
 for(let i=69;i>=0;i--){const o=D[day(i)]={},v=i>=30?200:200-(30-i)-(i<=10?20:0);o['9001']=i>=50?v*2:v;for(let k=0;k<6;k++)o['901'+k]=i==0?95:100;o['0050']=50}
 ctx.__D=D;run(`__af=ckAdjF;ckAdjF=(c,d)=>c=='9001'&&d<='${day(50)}'?0.5:1;__px=CO_PX;CO_PX={K:new Set(coMvCodes('9001')),D:__D,n:1}`);const M=J(`coMv('9001')`),w=t=>M.W.find(x=>x.t.startsWith(t));
 T(M.d==='2026-11-11'&&M.bm==='0050'&&Math.abs(w('近 60').s-(-25))<.01&&Math.abs(w('近 60').p+5)<.01&&w('近 60').n===6&&w('近 60').b===0,'近 60 個交易日：這檔 −25%、同族群 −5%、0050 0%（分割前的價格換算過）');
 T(Math.abs(w('近 10').s+6.25)<.01,'近 10 個交易日 −6.25%');T(M.dn&&M.X.length>=1&&M.X.some(o=>o.d===day(10)&&o.s<-10),'和同族群差最多的日子：抓到單日多跌的那天');
 T(!M.X.some(o=>o.d===day(0)),'同族群一起跌的那天不算公司自己的');T(/高點（/.test(M.W[0].t)&&M.W[0].d===day(30),'高點以來：從最高收盤那天算');
 const x=run(`coMvTxt('9001').join('\\n')`);T(/\| 近 60 個交易日 \| -25\.0% \| -5\.0% \| \+0\.0% \|/.test(x)&&/比同族群多跌最多的日子/.test(x),'問 AI 的文字有表和日期');
 T(/可以盯的價位/.test(x)&&/月線 98｜季線 95｜半年線 90/.test(x),'可以盯的價位是實際價格');const h=run(`coMvHtml('9001')`);T(/<table>/.test(h)&&/class="dn"/.test(h),'畫面也有同一張表');
 for(const d in D)for(let k=0;k<6;k++)delete D[d]['901'+k];const N=J(`coMv('9001')`);T(N.W.every(q=>q.p===null)&&N.X.length>=1&&!/同族群/.test(run(`coMvTxt('9001')[0]`)),'同族群沒有資料：只和 0050 比');
 for(const d in D)if(d<day(5))delete D[d]['9001'];T(run(`coMv('9001')`)===null&&/歷史股價太少/.test(run(`coMvTxt('9001')[0]`)),'掛牌不久、天數太少：不硬算，也不說成還沒讀到');
 run(`CO_PX={K:new Set(),D:{},n:0}`);T(run(`coMv('9001')`)===null&&run(`coMv('0050')`)===null,'還沒讀到、ETF：不算');run('ckAdjF=__af;CO_PX=__px')}
// 高點在 60 日以前、而且跌很多：更早那段也挑日子；這檔自己沒什麼動的日子不列；近 60 日反彈也照跌的方向挑
{const day=i=>new Date(Date.parse('2026-11-11')-i*864e5).toISOString().slice(0,10),D={};let v=200;
 for(let i=99;i>=0;i--){if(i===90)v*=.8;if(i===80)v*=.85;if(i===30)v*=.9;if(i<20)v*=1.012;const o=D[day(i)]={'9001':v,'0050':50};for(let k=0;k<6;k++)o['901'+k]=i===50?103:100}
 ctx.__D=D;run(`__px=CO_PX;CO_PX={K:new Set(coMvCodes('9001')),D:__D}`);const M=J(`coMv('9001')`);
 T(M.W.find(w=>/^近 60/.test(w.t)).s>0&&M.W[0].s<-20&&M.dn===true&&M.X.map(o=>o.d).join()===day(30),'近 60 日反彈但離高點還很遠：照「跌」的方向挑，只有 1 天符合');
 T(M.X0.length===(M.W[0].s<=-25?2:0),'更早那段的日子只在跌 25% 以上時列');
 for(const d in D)if(d>=day(30))D[d]['9001']*=.8;const N=J(`coMv('9001')`);T(N.W[0].s<=-25&&N.X0.map(o=>o.d).join()===[day(80),day(90)].join()&&/更早（高點到 60 個交易日前）/.test(run(`coMvTxt('9001').join()`)),'跌 25% 以上：高點到 60 日前也挑，AI 才查得到主跌段');
 T(!N.X.some(o=>o.d===day(50)),'同族群漲、這檔沒動的日子不列');run('CO_PX=__px')}
// 讀月份檔：少一個月就當沒讀到（不能拿缺一段的資料算），5 分鐘內不重試；這個月還沒有檔案沒關係
{run(`__pm=pxMonth;__px=CO_PX;__n=0;__miss='';pxMonth=async m=>{__n++;return __miss===m?null:{codes:['9001','9011','0050'],d:{[m+'-05']:[10,20,30]}}};CO_PX={K:new Set(),D:{}};CO_MVF={};CO_MVQ=null`);
 run(`__miss='2026-08'`);const a=await run(`coMvLoad(['9001'])`),n=run('__n');T(a===1&&run('CO_PX.K.size')===0&&run(`coMv('9001')`)===null,'中間少一個月：不存、不算，要重畫（把「讀取中」拿掉）');
 T(await run(`coMvLoad(['9001'])`)===0&&run('__n')===n,'剛失敗過：不馬上重試，也不會一直重畫');
 run(`__miss='2026-11';CO_MVF={};__d0=CK.d;CK.d='2026-10-30'`);T(await run(`coMvLoad(['9001'])`)===1&&run('Object.keys(CO_PX.D).length')===13&&run('Object.keys(CO_PX.D[Object.keys(CO_PX.D)[0]]).length')===3,'月初這個月還沒有檔案：用前面 13 個月');run('CK.d=__d0');
 run(`CO_PX={K:new Set(),D:{}};CO_MVF={};__d=CK.d;CK.d='2026-11-11'`);await run(`coMvLoad(['9001'])`);T(run('CO_PX.K.size')===0,'月中讀不到這個月的檔案：當成沒讀到，不拿上個月底的充數');run(`CK.d=__d;CO_MVF={};__miss='';`);await run(`coMvLoad(['9001'])`);
 const n2=run('__n');T(await run(`coMvLoad(['9001'])`)===0&&run('__n')===n2,'讀過的不再下載');run('pxMonth=__pm;CO_PX=__px;CO_MVF={}')}
// 情境估值的本益比由 App 給
{const E=J(`coPE('9001')`);T(E.lo[0]===14&&/同族群/.test(E.lo[1])&&E.mid[0]===15&&/自己/.test(E.mid[1])&&E.hi[0]===25&&Math.abs(E.eps-100/15)<1e-9,'低、中、高本益比：同族群中位數、自己中位數、自己上緣');
 T(row(J(`coData('9001')`),'估值','現價相當於').v==='每股賺 6.67 元'&&run(`coPE('2810')`)===null&&run(`coPE('0050')`)===null,'倒推現價相當於賺多少；ETF、資料不夠的不算');
 run(`__m=ckM;ckM=c=>{const o=__m(c);return o&&c=='2810'?Object.assign({},o,{pb:1.25,pbQ:[.9,1.1]}):o&&c=='9001'?Object.assign({},o,__o):o};__o={}`);const F=J(`coPE('2810')`);T(F.k==='pb'&&F.lo[0]===.9&&F.mid[0]===1&&/同族群/.test(F.mid[1])&&F.hi[0]===1.1&&F.bv===80&&/情境表用的股價淨值比：低 0\.9 倍.*每股淨值約 80 元/.test(run(`aaCoStock('2810')`)),'金融業：用股價淨值比，三個數由小到大');
 run(`__o={peMed5:6,peHi5:9}`);const G=J(`coPE('9001')`);T(G.mid[0]===6&&G.lo===null&&G.hi[0]===9,'同族群超過自己 2 倍：不拿來乘（景氣循環股）');run(`__o={eps4:-1}`);T(run(`coPE('9001')`)===null&&/沒有（近 4 季虧損），不用做情境表/.test(run(`aaCoStock('9001')`)),'近 4 季虧損：不給倍數，文字寫清楚');run('ckM=__m')}

// ---- 我的條件：寫進文字、會記住；亂填的用預設
{run(`AA=Object.assign({},AA,{q:'co',codes:['9001'],free:''})`);const a=run(`aaCoText('x')`);T(/打算放 3～12 個月/.test(a)&&/最多接受從買價跌 15%/.test(a),'我的條件：預設');run(`coPrefSet('dd',20);coPrefSet('h','1～3 年')`);const b=run(`aaCoText('x')`);T(/打算放 1～3 年/.test(b)&&/最多接受從買價跌 20%/.test(b)&&/能接受的 20%/.test(b)&&J('S.coPref').dd===20,'改了會記住，題目裡的數字一起變');T(/2027 年 EPS/.test(b)&&!/明年/.test(b),'EPS 寫出年份，不寫「明年」');run(`S.coPref={h:'x',dd:999}`);T(J('coPref()').dd===15,'不認得的值用預設');run('delete S.coPref')}

// ---- 3) 加入觀察 → 匯入 AI 回覆更新草稿 → 復原
run(`wlAdd('9001','X','self')`);T(J('S.watch').length===1&&J('S.watch[0]').src==='self'&&run(`wlSidN('X',S.watch[0])`)==='不套策略'&&run(`wlSidN('X',{src:'ai'})`)==='工具自選','從先看公司加入：顯示不套策略，原本的工具自選不變');
run(`S.watch[0].note='我寫的備註';S.watch[0].draft={why:'舊理由',src:'舊來源'};`);
const rep=q=>({format:'投資帳本 v1',ai:'T',q,watch:[{code:'9001',why:'新理由',wrongIf:'錯了條件',risk:'風險',pillars:[{t:'支柱',chk:'檢查'}],peers:['9011']},{code:'9012',why:'第二檔'}],outlook:[{code:'9001',eps:[{year:2027,eps:6,src:'測試投顧',date:TODAY},{year:2027,eps:9,src:'法人',date:TODAY}]}],theses:[{code:'9012',strategy:'S01',why:'x'}]});
ctx.__R=rep('co');run('AA_CTX=null;__P=aiPlan(__R)');
T(run('__P.wl.every(x=>x.on&&!x.err.length)')&&run('__P.wl[0].mergeW')===1&&!run('__P.wl[1].mergeW'),'已在觀察名單的會更新草稿，預設勾');T(run('__P.th[0].on')==0&&run(`__P.qBad.join()`)==='theses','先看公司的回覆有論點 → 預設不勾');T(run('__P.ol[0].eps.length')===1,'EPS 沒寫明機構的剔除');
run('__B=aiApplyTo(__P)');{const w=J('S.watch');T(w.length===2&&w[0].draft.why==='新理由'&&w[0].draft.src==='舊來源'&&w[0].note==='我寫的備註'&&w[0].src==='self'&&w[1].src==='self','更新草稿：新內容蓋過去，沒給的欄位和備註留著')}
run(`rpSave=async()=>{};aiOpen=()=>{};confirm=()=>true;S.imports=[__B]`);await run('aiUndo(__B.id)');{const w=J('S.watch');T(w.length===1&&w[0].draft.why==='舊理由'&&!w[0].draft.wrongIf,'整批復原：草稿回到匯入前')}
ctx.__R=rep('');run('__P=aiPlan(__R)');T(run('__P.wl[0].on')==0,'其他來源的匯入照舊：已在名單的預設不匯入');

// 標籤和進場訊號（2026-12-30）
{const w=(code,o)=>({code,why:'理由',...o}),imp=W=>{ctx.__R={format:'投資帳本 v1',ai:'T',q:'co',watch:W};run('__P=aiPlan(__R)')},en=[{t:'站回月線',chk:'收盤 > 98'},{t:'投信轉買',chk:'連 3 日'}];
 run(`__w=clone(S.watch);S.watch=[{c:'9001',sid:'X',d:'2026-11-01',src:'self',draft:{why:'舊',tag:'等價位',tagD:'2026-11-01',tagPx:120,entry:[{t:'舊訊號',chk:''}]}}]`);
 imp([w('9001',{tag:'等訊號',entry:en}),w('9012',{tag:'先跳過'}),w('9013',{tag:'強力買進'}),w('9014',{tag:'條件到了'})]);
 T(run('__P.wl.map(x=>+x.on).join()')==='1,0,1,1'&&run('__P.wl[2].warn.some(x=>/不是固定的 5 種/.test(x))')&&!run('__P.wl[2].w.draft.tag'),'標籤：先跳過預設不加入；不是固定 5 種的不存');
 run('__B=aiApplyTo(__P)');const d=J('S.watch[0].draft');T(d.tag==='等訊號'&&d.tagD===TODAY&&d.tagPx===100&&d.entry.length===2&&d.entry[0].t==='站回月線'&&!d.pillars,'更新標籤、當天日期和價格；進場訊號不混進支柱');
 const h=run('wlHtml()');T(/AI 標籤：<b>等訊號/.test(h)&&/進場訊號：站回月線/.test(h),'觀察名單看得到');
 imp([w('9001',{tag:'等價位'})]);run('aiApplyTo(__P)');T(!J('S.watch[0].draft').entry,'新的回覆沒有進場訊號：舊的不留著');
 imp([w('9001',{tag:'等訊號',entry:en})]);run('aiApplyTo(__P)');run(`coPlan('9001','X');CO_P.stop='90';coPlanGo()`);const t=J('S.theses[S.theses.length-1]');T(t.code==='9001'&&t.entry.length===2&&t.entry[1].chk==='連 3 日'&&!(t.pillars||[]).length&&t.aiTag.tag==='等訊號'&&t.aiTag.d===TODAY&&t.aiTag.px===100,'建成規劃：標籤和進場訊號帶過去，支柱不動');run('S.theses=[];S.watch=__w')}

// ---- 4) 建成不歸類的規劃
run(`coPlan('9001','X');CO_P.stop='90';CO_P.rev='${TODAY}'`);run('coPlanGo()');T(run('S.theses.length')===0,'重新評估日不能是今天');
run(`CO_P.rev='2027-02-10';CO_P.stop='100'`);run('coPlanGo()');T(run('S.theses.length')===0,'停損不能高於現價');
run(`CO_P.stop='90'`);run('coPlanGo()');{const t=J('S.theses[0]');T(t.sid==='U'&&t.status==='plan'&&+t.stop===90&&t.reviewD==='2027-02-10'&&t.why==='舊理由'&&t.wpx0===100&&run('S.watch.length')===0,'建立規劃：帶入草稿、停損、重新評估日，並從觀察名單移除')}
T(run(`stThesisItems(S,'S01').length`)===0&&!run('S.theses[0].ovr'),'不算進任何策略、不標規則外');
run(`coPlan('9001');`);T(run('S.theses.length')===1,'同一檔已有論點就不能再建');
run(`S.theses=[];for(let k=0;k<5;k++)S.theses.push(stNewThesis(S,{code:'990'+k,sid:'U',status:'plan'}));CO_P=null;coPlan('9001')`);T(run('CO_P')===null,'規劃中最多 5 個');
run(`S.theses=[];S.watch=[{c:'9001',sid:'X',d:TODAY,draft:{why:'a'}}];wlPlanGo('9001','X','U')`);T(run('CO_P.why')==='a'&&run('S.theses.length')===0,'觀察名單選「U 不歸類」：走同一張表單，要先填停損');

// 同一檔已經用策略觀察：先看公司用自己的那筆，不動策略那筆
run(`S.theses=[];S.watch=[{c:'9001',sid:'S01',d:TODAY,note:'策略那筆'},{c:'9001',sid:'X',d:TODAY,src:'self',draft:{why:'AI 查到的',wrongIf:'錯',risk:'最大風險',pillars:[{t:'支柱',chk:'檢查'}],peers:['9011']}}];coPlan('9001');CO_P.stop='90'`);
T(run('CO_P.why')==='AI 查到的'&&/wlDel\('9001','X'\)/.test(run(`coCard('9001')`))&&!/wlDel\('9001','S01'\)/.test(run(`coCard('9001')`))&&/也用 S01 觀察中/.test(run(`coCard('9001')`)),'帶不套策略那筆的草稿；移除鍵不會刪到策略那筆');
run('coPlanGo()');{const t=J('S.theses[0]');T(J('S.watch').map(w=>w.sid).join()==='S01'&&t.riskNote==='最大風險'&&t.pillars[0].chk==='檢查'&&t.peers[0]==='9011','建立後只移除那一筆；風險、支柱、同業都帶過去')}
run(`S.theses=[];S.watch=[{c:'9001',sid:'S01',d:TODAY,note:'策略那筆'}];coPlan('9001');CO_P.stop='90'`);T(run('CO_P.why')==='策略那筆','只有策略那筆時借用它的理由');run('coPlanGo()');T(run('S.watch.length')===1,'但不移除策略那筆');
run(`S.theses=[];S.watch=[];__h=holdings;holdings=()=>[{ac:'a',n:'9001',q:1,cost:1}];CO_P=null;coPlan('9001')`);T(run('CO_P')===null&&!/建成規劃/.test(run(`coCard('9001')`)),'已經持有的不從這裡建規劃');run('holdings=__h');

// ---- 5) 看法的預設：有帶策略看檢核，沒帶（或不歸類）先看公司；關掉策略頁只留先看公司
run(`evRender=()=>{};EV.view='st'`);const v=o=>{run(`evOpen(${JSON.stringify(o)})`);return run('EV.view')};
run(`__n=asNS;asNS=()=>true`);T(!/建成規劃/.test(run(`coCard('9001')`)),'關掉策略頁：沒有建規劃');run('asNS=__n');
T(v({codes:['9001']})==='co'&&v({codes:['9001'],sid:'S01'})==='st'&&v({codes:['9001'],sid:'U'})==='co'&&v({})==='co','預設的看法');

// ---- 6) 問 AI 的文字：不放股數金額、不提策略、數字來自 App
run(`S.theses=[];S.watch=[];stExposure=()=>({tot:1e6,mv:0,by:{'9001':123456},grp:{'測試族群':223456},noPx:[],after:()=>1e6});holdings=()=>[{ac:'a',n:'9001',q:7777,cost:1},{ac:'a',n:'9011',q:8888,cost:1}];AA.amt=1;AA_CTX=null;aaInit({q:'co',codes:['9001'],from:'eval'})`);
const t=run('aaText()');T(!/7,?777|8,?888|123,?456|12\.35 萬|S0\d|策略規則/.test(t)&&/占主動 12\.3%/.test(t)&&/9011/.test(t),'只放占比和代號，勾了附金額也不放');
T(/本益比 20 倍/.test(t)&&/9015 /.test(t)&&/增資/.test(t)&&/上修還是下修/.test(t)&&!/最多問我 3 題/.test(t)&&/"q":"co"/.test(t),'App 的數字、同業、地雷、預估修正都在，不再反問');T(t.length<4700,`一檔 ${t.length} 字`);
run(`holdings=()=>[{ac:'p',n:'9001',q:7777,cost:1},{ac:'p',n:'9012',q:1,cost:1}];stExposure=()=>({tot:1e6,mv:0,by:{},grp:{},noPx:[],after:()=>1e6})`);{const x=run('aaText()');T(/被動帳戶已持有/.test(x)&&!/還沒持有/.test(x)&&!/9012 /.test(x.split('我的部位')[1].split('\n')[0]),'只有被動帳戶持有時照實寫；重疊只看主動')}
run(`__c=CK;CK=null`);T(/還沒讀到/.test(run(`coCard('9001')`))&&/還沒讀到/.test(run(`aaCoStock('9001')`)),'檢核資料還沒讀到：不說成沒有這檔');run('CK=__c');

// ---- 7) 策略檢核的提示詞：三種判斷都有位置放答案
run(`holdings=()=>[];__v=evCheck;aaInit({q:'eval',codes:['9001'],sid:'S01',from:'eval'})`);const ev=k=>{run(`evCheck=(c,st)=>({v:'${k}',why:'原因',lack:[{sec:'選什麼',t:'缺的項目甲'}],G:[],sel:null})`);return run('aaText()')};
{const a=ev('wait'),b=ev('bad'),c=ev('ok');T(/只查還缺的項目：缺的項目甲/.test(a)&&!/不買的理由：|什麼時候會符合：/.test(a),'⏳ 只問缺的');T(/App 用的資料對不對/.test(b)&&/什麼時候會符合：/.test(b)&&!/缺的項目查到/.test(b),'⛔ 核對資料、什麼時候會符合');T(/最強的 2 個不買理由/.test(c)&&/不買的理由：/.test(c)&&/一次性因素/.test(c)&&!/缺的項目查到/.test(c),'✅ 核對資料、不買的理由');T([a,b,c].every(x=>/最多問我 3 題/.test(x)&&!/"theses"/.test(x)),'三種都反問 3 題，不請 AI 建論點')}run('evCheck=__v');
console.log(bad?`${bad} 項失敗`:'先看公司：全部通過');process.exit(bad?1:0);
