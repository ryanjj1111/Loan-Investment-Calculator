// 最後防線與期限（2027-01-01）：不照做要填原因、防線、期限；停損只能往下改 1 次；到期要重新決定；加碼後停損只能往上
//   node tools/test/stopline-test.mjs　（代號用 2330、2454；數字都是虛構的）
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),D=path.join(ROOT,'tools/test/ai');
const TODAY='2026-11-12';
const files=[...fs.readFileSync(path.join(ROOT,'index.html'),'utf8').matchAll(/<script src="((?:data|js)\/[^"?]+)/g)].map(m=>m[1]).filter(f=>!/main\.js|back\.js|theme\.js|icons\.js|tip\.js|cloud\.js|brief-sync\.js|month\.js/.test(f));
let src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`let TODAY='${TODAY}';`).replace("DF_FROM='2027-01-01'","DF_FROM='2026-10-01'");
if(!src.includes(`let TODAY='${TODAY}'`)||!src.includes("DF_FROM='2026-10-01'"))throw new Error('engine.js 的 TODAY 或 stopline.js 的 DF_FROM 寫法改了，請更新測試');
const el=()=>new Proxy(function(){},{get:(t,k)=>k==='style'||k==='dataset'||k==='classList'?new Proxy({},{get:()=>()=>{}}):k==='value'||k==='innerHTML'||k==='textContent'?'':k==='children'||k==='options'?[]:k===Symbol.toPrimitive?()=>'':el(),set:()=>true,apply:()=>el()});
// 「現在」固定在測試日，可以往後撥
class FD extends Date{constructor(...a){a.length?super(...a):super(FD.now())}static now(){return Date.parse(ctx.__NOW)}}
const ctx=vm.createContext({console,Math,JSON,Intl,Promise,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,document:new Proxy({},{get:(t,k)=>k==='querySelectorAll'||k==='getElementsByClassName'?()=>[]:k==='getElementById'||k==='querySelector'?()=>el():k==='addEventListener'?()=>{}:el()}),
 localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{userAgent:''},location:{href:'',protocol:'file:',search:''},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),indexedDB:{open(){return{}}},fetch:async()=>({ok:false,json:async()=>({}),text:async()=>''}),requestAnimationFrame:()=>0,getComputedStyle:()=>({getPropertyValue:()=>''}),confirm:()=>true,alert(){},Blob:class{},URL:{createObjectURL:()=>''},Date:FD});
ctx.__NOW=TODAY+'T12:00:00Z';ctx.window=ctx;ctx.globalThis=ctx;ctx.AS_HOUR=20;ctx.__ASK=[];ctx.__ANS='';ctx.prompt=q=>{ctx.__ASK.push(q);return ctx.__ANS};
vm.runInContext(src,ctx,{filename:'app.js'});const run=c=>vm.runInContext(c,ctx),J=c=>JSON.parse(run(`JSON.stringify(${c})`)??'null');
ctx.__S=JSON.parse(fs.readFileSync(path.join(D,'settings.json'),'utf8'));
let bad=0;const T=(c,m)=>{console.log(`${c?'✓':'✗'} ${m}`);if(!c)bad++},ask=a=>{ctx.__ASK=[];ctx.__ANS=a};
run(`S=migrate(__S).o;stSync(S);__TO=[];__OV='';for(const k of['upd','stBuild','renderTrades','save','asCalc','asTradeDone','pxApply'])try{eval(k+'=()=>{}')}catch(e){}toast=t=>{__TO.push(t)};asOvOpen=h=>{__OV=h};window.asStock=()=>{};window.asClose=()=>{};asCur=null;if(typeof ic=='undefined')globalThis.ic=()=>'';if(typeof tipI=='undefined')globalThis.tipI=()=>''`);
const day=d=>{ctx.__NOW=d+'T12:00:00Z';run(`TODAY='${d}'`)};
// 造一個論點：10/01 以 100 買 100 股；entry 有「依序」＝分批計畫；mk＝加權離高點（%）
const mk=(o={})=>{day(o.d||TODAY);run(`(()=>{const o=${JSON.stringify(o)};S.strategies=[{id:'S01',name:'測試',ver:1,on:1,stopPct:20,riskPct:2,stressP:20,entry:o.seq?'【何時買：依序加碼】\\n1. 第 1 批\\n2. 第 2 批\\n【買多少】分 2 批':'',screen:'',exit:'1. 停利：收盤突破 999：先賣一半\\n2. 理由失效：收盤跌破月線\\n3. 停損：跌破均價 −20%'}];
 S.trades=[{id:'q1',dt:'2026-10-01',ac:'a',k:'buy',n:'2330',q:'100',px:'100',fee:'0',thesisId:'TZ'}];S.init=[];S.thLog=[];S.tmrLog=[];S.events=o.ev||[];
 S.theses=[Object.assign(stNewThesis(S,{code:'2330',sid:o.sid||'S01',status:'hold',stop:o.stop===undefined?85:o.stop}),{id:'TZ',created:'2026-10-01',plan:o.seq?[{n:1,cond:'',pct:50,tid:'q1'},{n:2,cond:'',pct:50,tid:''}]:[],exLog:[],exAck:{}},o.T||{})];})()`);px(o.px??90,o.mk)};
const px=(v,g)=>run(`S.px={2330:${v}};S.pxd={2330:TODAY};S.pxa={2330:'證交所'};CK={d:TODAY,dC:TODAY,dM:TODAY,rM:'2026-10',f:['c','m20'],s:{2330:[${v},60]},mkt:{taiex:{c:${100+(g??-5)},hi250:100,m20:100,m60:100}}};for(const k in CKM)delete CKM[k]`);
const Z='S.theses[0]',put=(key,o,m='')=>run(`dfPut(${Z},'${key}',${JSON.stringify(o)},'${m}')`),al=()=>J(`stAlerts(S).filter(a=>/exit|stop/.test(a.k)).map(a=>[a.k,a.key||'',a.due||0])`),by='2026-12-20';
const txt=()=>run('asTmrHtml()').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');

// ---- 1) 不照做：三樣都要填
mk({px:84});T(JSON.stringify(al())==='[["stop","",0]]','跌破停損 85：提醒');
T(/原因/.test(put('stop',{n:'',px:75,by}))&&/最後防線/.test(put('stop',{n:'x',px:'',by}))&&/低於現價/.test(put('stop',{n:'x',px:84,by}))&&/今天之後/.test(put('stop',{n:'x',px:75,by:TODAY}))&&/最長 120 天/.test(put('stop',{n:'x',px:75,by:'2027-06-01'})),'少填、防線不低於現價、期限不對都擋');
T(run(`${Z}.stop`)===85&&J(`${Z}.exLog`).length===0,'擋下來時什麼都沒改');
T(put('stop',{n:'同族群一起跌',px:75,by})===''&&run(`${Z}.stop`)===75&&J(`${Z}.df`).by===by&&J(`${Z}.df`).from===85,'第一次：停損價改成最後防線，記下期限和原本的停損');
{const L=J(`${Z}.exLog`);T(L.length===1&&L[0].k==='skip'&&L[0].df.px===75&&L[0].df.low===undefined&&L[0].df.more===900,'出場紀錄記一筆，附防線、期限、多賠多少（100 股 × 9 元）');}
T(run(`dfLow(${Z}).length`)===0&&J('S.thLog')[0].w==='df0','第一次設的防線不算「往下改」');
T(al().length===0&&/不照做中：收盤跌破 75 就賣，期限 12\/20/.test(txt()),'之後不再每天問，列在「要注意」');

// ---- 2) 防線只能再往下改 1 次；大盤回檔 10% 以上不能用
px(74);T(JSON.stringify(al())==='[["stop","",0]]'&&/跌破最後防線 75/.test(txt()),'跌破最後防線：再提醒');
px(74,-12);T(/回檔 10% 以上/.test(put('stop',{n:'x',px:65,by}))&&run(`${Z}.stop`)===75,'加權離高點 −12%：不能往下改');
T(/還是沒賣…/.test(txt())&&!/不照做…/.test(txt()),'不能改時沒有「不照做」，只能賣或寫原因');
px(74);T(put('stop',{n:'x2',px:65,by})===''&&run(`dfLow(${Z}).length`)===1&&run(`${Z}.df.from`)===85,'平常可以往下改 1 次，原本的停損仍是 85');
px(64);T(/已經往下改過 1 次/.test(put('stop',{n:'x3',px:55,by}))&&run(`${Z}.stop`)===65,'第 2 次就不行');
ask('還是想等');run(`dfOpen('TZ','stop','')`);{const L=J(`${Z}.exLog`);T(ctx.__ASK.length===1&&L[L.length-1].vio===1&&run(`${Z}.stop`)===65&&/今天已決定不照做/.test(txt()),'還是沒賣：只記原因（沒有照規則），防線不動');}
day('2026-11-13');px(64);T(al().length===1&&!/今天已決定不照做/.test(txt()),'隔天還沒賣：再提醒');
mk({px:74,T:{}});run(`tlAdd(S,{id:'TZ',f:'stop',o:90,n:85,src:'m',at:'2026-11-01T03:00:00Z'})`);px(84);T(/已經往下改過 1 次/.test(put('stop',{n:'x',px:75,by})),'以前手動改低過的，算已經用掉');

// ---- 3) 期限
mk({px:84});put('stop',{n:'營收還在成長',px:75,by:'2026-11-20'});day('2026-11-20');px(82);
T(JSON.stringify(al())==='[["exit","stop",1]]'&&/不照做的期限 11\/20 到了/.test(txt())&&/延長…/.test(txt())&&/開盤要下的單 1/.test(txt()),'到期、還在原本的停損下面：列進要賣的單');
T(/有數字/.test(put('stop',{n:'再看看',px:75,by},'ext'))&&/一樣/.test(run(`(()=>{${Z}.df.n='毛利率 30%';return dfPut(${Z},'stop',{n:'毛利率 30%',px:75,by:'${by}'},'ext')})()`)),'延長要有數字、不能和上次一樣');
T(/不能往下改/.test(put('stop',{n:'營收年增 20%',px:70,by},'ext')),'延長時防線不能往下');
T(put('stop',{n:'營收年增 20%',px:78,by},'ext')===''&&al().length===0&&run(`${Z}.stop`)===78&&J(`${Z}.exLog`).pop().ext===1,'延長：防線可以往上，期限更新');
run(`asTmrLog({D:{final:1,d:'2026-11-19'},orders:[{side:'賣',c:'2330',q:100,key:'3',th:'TZ',due:1}]})`);T(run(`S.tmrLog[0].it[0].du`)===1,'計畫紀錄標到期');
run(`exUndo('TZ','stop')`);T(run(`${Z}.stop`)===75&&run(`${Z}.df.by`)==='2026-11-20'&&J(`${Z}.exAck.stop`).k==='skip','撤銷延長：回到延長前的防線和期限');
run(`exUndo('TZ','stop')`);T(run(`${Z}.stop`)===75&&/只能在當天撤銷/.test(run('__TO[__TO.length-1]')),'隔天以後不能撤銷（不然撤銷再重填，等於可以一直往下改）');
mk({px:84});put('stop',{n:'x',px:75,by:'2026-11-20'});run(`exUndo('TZ','stop')`);T(run(`${Z}.stop`)===85&&run(`${Z}.df`)===undefined&&J('S.thLog').length===0&&J(`${Z}.exLog`).length===0&&al().length===1,'當天撤銷：停損價回到 85，兩邊的紀錄都拿掉，重新提醒');
mk({px:84});put('stop',{n:'x',px:75,by:'2026-11-20'});T(/不能往後延/.test(put('3',{n:'y',px:75,by})),'沒到期前，不能用另一條規則把期限往後延');

// ---- 4) 兩條停損同時成立：只記一次
mk({px:79});put('stop',{n:'x',px:70,by});T(al().length===0&&J(`${Z}.exLog`).length===1&&J(`${Z}.df.keys`).join()==='stop,3','停損價和均價 −20% 同時跌破：一次決定、只記一筆');
px(86);run('stSync(S)');T(run(`${Z}.df`)===undefined&&J(`${Z}.exAck`).stop===undefined&&run(`${Z}.stop`)===85&&run(`${Z}.dfL`)===70&&run(`dfLow(${Z}).length`)===0,'漲回原本的停損之上：結束，停損回到 85，記得上次的防線是 70');
px(79);T(JSON.stringify(al())==='[["stop","",0]]','之後又跌破 85：重新提醒');
T(put('stop',{n:'x',px:70,by})===''&&run(`dfLow(${Z}).length`)===0,'再次不照做，防線設在上次的 70：不算往下改');px(86);run('stSync(S)');px(79,-12);T(/最後防線最低 70/.test(put('stop',{n:'x',px:65,by}))&&put('stop',{n:'x',px:72,by})==='','大盤回檔期間：不能低於上次的 70，但 70 以上可以');
px(86);run('stSync(S)');px(79);T(put('stop',{n:'x',px:65,by})===''&&run(`dfLow(${Z}).length`)===1,'低於上次的防線：算往下改 1 次');px(86);run('stSync(S)');px(79);T(/已經往下改過 1 次/.test(put('stop',{n:'x',px:60,by}))&&put('stop',{n:'x',px:66,by})==='','用掉之後：不能再低，設在上次以上還是可以');
mk({px:84,stop:80});run(`${Z}.stop=80`);px(79);T(/不能比它低/.test((()=>{mk({px:79,stop:70});return put('3',{n:'x',px:65,by})})())&&put('3',{n:'x',px:70,by})==='','論點停損還沒破：防線不能比它低');

// ---- 5) 其他規則（理由失效）：防線預設是現在的停損價
mk({px:59,stop:55});T(al().some(a=>a[1]==='2')&&run(`dfOpen('TZ','2','')`)===true&&/value="55"/.test(run('__OV'))&&/期限/.test(run('__OV')),'表單帶入現在的停損價和預設期限');
T(run('DFF.by')==='2026-11-14','預設期限：法定財報公布期限比 60 天早就用它');
mk({px:84,ev:[{code:'2330',date:'2026-11-13',type:'法說'}]});T(J(`dfBy(${Z})`).d==='2026-11-13','行事曆有更早的法說就用它');
day('2026-11-16');T(J(`dfBy(${Z})`).d==='2027-01-15','沒有更早的財報：60 天');
mk({px:90});ask('補的原因');run(`exDecide('TZ','2','skip')`);T(ctx.__ASK.length===1&&J(`${Z}.exLog`).length===1&&run(`${Z}.df`)===undefined,'規則已經不成立：只問原因，不用填防線');

// ---- 6) 改版前的不照做：提醒補填，不多算一次
mk({px:59,stop:55,T:{exAck:{2:{d:'2026-11-05',k:'skip',n:'看好'}},exLog:[{d:'2026-11-05',key:'2',lb:'理由失效',k:'skip',n:'看好'}]}});
T(/之前選了不照做，還沒有最後防線和期限/.test(txt()),'以前的不照做：在「要注意」提醒補');T(put('2',{n:'看好',px:55,by},'fill')===''&&J(`${Z}.exLog`).length===1&&J(`${Z}.exLog`)[0].df.px===55&&!/還沒有最後防線/.test(txt()),'補填：接在原本那筆後面');

// ---- 7) 手動改停損價
const edit=(o,n)=>run(`(()=>{const T=${Z};T.stop=${JSON.stringify(n)};tlChanged({id:'TZ',f:'stop',o:${JSON.stringify(o)}});return T.stop})()`);
mk({px:90});ask('放寬');T(edit(85,88)===88&&ctx.__ASK.length===0,'往上改：不問');T(edit(88,85)===85&&ctx.__ASK.length===0&&run(`dfLow(${Z}).length`)===0,'當天打錯改回來：不問、不算');
T(edit(85,80)===80&&ctx.__ASK.length===1&&/多賠約 500 元/.test(ctx.__ASK[0])&&run(`dfLow(${Z}).length`)===1&&J('S.thLog').pop().why==='放寬','往下改：要寫原因，算 1 次');
T(edit(80,78)===80&&/已經往下改過/.test(run('__TO[__TO.length-1]')),'第 2 次：改不了，回到原本的');
mk({px:90});ask('');T(edit(85,80)===85,'沒寫原因就不改');T(edit(85,'')===85,'持有中不能清空');mk({px:90,mk:-15});ask('x');T(edit(85,80)===85&&ctx.__ASK.length===0,'大盤回檔期間改不了');
mk({px:90});run(`${Z}.status='plan'`);T(edit(85,60)===60,'規劃中的可以隨便改');

// ---- 8) 買進後的停損
const buy=(o={})=>J(`asTradeDo(Object.assign({i:null,ac:'a',k:'buy',c:'2330',dt:TODAY,q:'100',px:'110',rs:'dip',note:'x',sid:'',met:[]},${JSON.stringify(o)}))`);
mk({px:110});{const r=buy();T(run(`${Z}.stop`)>=84&&run(`${Z}.stop`)===85,'加碼後均價 −20% 沒有比較高：停損不動');}
mk({px:140});{const r=buy({px:'140'});const v=run(`${Z}.stop`);T(Math.abs(v-96)<0.2&&/停損 9/.test(r.msg),'往上加碼：停損跟著均價往上（約 96）');run(`AT={i:1}`);run('asTradeDel()');T(run(`${Z}.stop`)===85&&run('S.trades.length')===1,'刪掉那筆加碼：停損回到之前');}
mk({px:140});buy({px:'1400'});T(run(`${Z}.stop`)===85,'價格打錯、算出來在現價之上：停損不動');buy({i:1,px:'140'});T(Math.abs(run(`${Z}.stop`)-96)<0.2,'改回正確價格：停損照新的算');buy({i:1,px:'140',note:'只改備註'});T(Math.abs(run(`${Z}.stop`)-96)<0.2,'只改備註：停損不動');
run(`S.trades[1].px='120';stSync(S)`);T(Math.abs(run(`${Z}.stop`)-88)<0.2,'在交易表格改價格：下次計算時停損照新的算');run(`S.trades.splice(1,1);stSync(S)`);T(run(`${Z}.stop`)===85&&!J('S.thLog').some(r=>r.src=='app'),'在表格刪掉那筆：停損回到買進前');
mk({px:86,stop:80});buy({px:'86'});{const X=J(`(({avg,avgS})=>({avg,avgS}))(exCtx(${Z}))`);T(run(`${Z}.stop`)===80&&X.avg<94&&X.avgS>=100,'往下加碼：停損不降，均價 −20% 也照加碼前的均價算');T(/加碼前的 100/.test(run(`ckExitHtml(${Z},stStrat(S,'S01'))`)),'出場條件寫明用加碼前的均價');
 px(78);T(run(`exEval(${Z}).find(x=>x.key=='3').r.v`)===true&&J(`exTrig(${Z})`).some(o=>/論點停損價/.test(o.what)),'78：照加碼前的均價算已經跌破');}
mk({px:86,stop:80,seq:1});buy({px:'86',rs:'plan'});T(run(`${Z}.stop`)<75&&run(`dfLow(${Z}).length`)===0&&Math.abs(run(`exCtx(${Z}).avgS-exCtx(${Z}).avg`))<1e-6,'依序加碼的計畫批次：停損照新均價算，不算往下改');
mk({px:86,stop:80,seq:1});run(`tlAdd(S,{id:'TZ',f:'stop',o:82,n:80,src:'m',at:'2026-11-01T03:00:00Z'})`);buy({px:'86',rs:'plan'});T(run(`${Z}.stop`)===80,'停損自己改低過的：計畫批次也不再往下帶');
mk({px:90,stop:50});run(`${Z}.status='plan';S.trades=[]`);{const r=buy({px:'90'});T(Math.abs(run(`${Z}.stop`)-72)<0.01&&/停損 72/.test(r.msg),'規劃中的第一次買：停損照策略用成交價算，不用先前填的');}
mk({px:90,stop:50,sid:'U'});run(`${Z}.status='plan';S.trades=[]`);buy({px:'90'});T(run(`${Z}.stop`)===50,'不歸類：用自己填的');
// ---- 9) 已跌破停損不能加碼
mk({px:84});T(/已跌破停損 85/.test(run(`dfNoAdd(${Z})`))&&/照規則不能加碼/.test(run(`dfAddQ({i:null,ac:'a',k:'buy',c:'2330',note:''})`)),'跌破停損：記加碼時要先問');
T(run(`dfAddQ({i:null,ac:'a',k:'sell',c:'2330'})`)===''&&run(`dfAddQ({i:0,ac:'a',k:'buy',c:'2330'})`)===''&&run(`dfAddQ({i:null,ac:'p',k:'buy',c:'2330'})`)==='','賣出、改舊交易、被動不問');
const save=(a)=>{ask(a);run(`AT=Object.assign({i:null,ac:'a',k:'buy',c:'2330',dt:TODAY,q:'10',px:'84',rs:'plan',note:'',sid:'',met:[]},{});asTradeSave()`);return run('S.trades.length')};
T(save(null)===1&&save('')===1,'取消或沒寫原因：不存');T(save('已經買了')===2&&run('S.trades[1].note')==='規則外加碼：已經買了','寫了原因：存，備註標「規則外加碼」');
mk({px:84});put('stop',{n:'x',px:75,by});T(/不照做中/.test(run(`dfNoAdd(${Z})`)),'不照做期間也不能加碼');px(90);run('stSync(S)');T(run(`dfNoAdd(${Z})`)==='','漲回來就可以');
// ---- 10) 壓力虧損用最後防線算
mk({px:84});{const a=run(`asOpenRisk(S).L.find(x=>x.c=='2330').v`);put('stop',{n:'x',px:80,by});const b=run(`asOpenRisk(S).L.find(x=>x.c=='2330').v`);T(Math.abs(a-1680)<1&&Math.abs(b-400)<1,'跌破停損還沒賣用壓力跌幅估；設了防線 80 就用 84 到 80 算');}
T(/最後防線/.test(run(`dfHtml(${Z})`)+run(`asStockHtml('2330','a')`))&&/不照做中/.test(run(`asStockHtml('2330','a')`)),'個股頁有不照做的狀態');
// ---- 12) 獨立審查找到的漏洞（2027-01-01）
mk({px:78,stop:80,seq:1});buy({px:'78',rs:'plan',note:'規則外加碼：已經買了'});T(run(`${Z}.stop`)===80&&al().length===1,'跌破停損才加碼：就算接到計畫的下一批，停損也不降');
mk({px:86,stop:80,seq:1});buy({px:'86',rs:'dip'});T(run(`${Z}.stop`)===80&&J(`exCtx(${Z}).avgS`)>=100,'依序加碼的策略，依據選「逢低加碼」：不算計畫批次，停損不降');
{const it=k=>[{c:'2330',s:'賣',q:100,th:'TZ',k,b:0,st:85}];for(const[plan,key,n]of[['stop','3','計畫列「跌破停損」、從均價那條填'],['3','stop','計畫列均價那條、從「跌破停損」填']]){mk({px:79});run(`S.tmrLog=[{d:'2026-11-12',it:${JSON.stringify(it(plan))}}]`);put(key,{n:'x',px:70,by});day('2026-11-13');px(79);const h=txt();T(!/還沒確認|該賣沒賣/.test(h)&&/有寫決定 1/.test(h),n+'：隔天不會說沒處理');}}
mk({px:79,stop:60});put('3',{n:'x',px:72,by});px(86);run('stSync(S)');run(`${Z}.stop=90`);day('2026-11-13');px(78);put('stop',{n:'y',px:70,by});run(`exUndo('TZ','3')`);T(run(`${Z}.stop`)===90&&J(`${Z}.exLog`).length===1&&J(`${Z}.exLog`)[0].n==='x','從另一條規則撤銷：撤的是最近一次，不是更早那次');
mk({px:84});put('stop',{n:'x',px:75,by});day('2026-11-13');px(74);run(`exUndo('TZ','stop')`);T(run(`${Z}.stop`)===75&&run(`dfLow(${Z}).length`)===0&&/只能在當天/.test(run('__TO[__TO.length-1]')),'隔天撤銷再重填往下改：擋下來');
mk({px:59,stop:55,T:{}});put('3',{n:'x',px:55,by:'2026-11-20'});day('2026-11-20');px(59);T(/有數字/.test(put('2',{n:'再看看',px:55,by:'2027-02-28'}))&&run(`${Z}.df.by`)==='2026-11-20','到期後從另一條規則進來，一樣要有數字的新理由');
run(`exDecide('TZ','3','na')`);T(!!J(`${Z}.df`)&&/不能改成不適用/.test(run('__TO[__TO.length-1]')),'不照做中的規則不能按「不適用」解除');T(!/不適用/.test(run(`asAlRow(stAlerts(S).find(a=>a.due))`)),'到期那一列沒有「不適用」');
mk({px:74});put('stop',{n:'x',px:70,by});run(`tlAdd(S,{id:'TZ',f:'stop',o:80,n:78,src:'m',at:'2026-11-05T03:00:00Z'})`);px(69);ask('還沒賣');run(`dfVio('TZ','stop')`);run(`exUndo('TZ','stop')`);run('stSync(S)');T(!!J(`${Z}.df`)&&J(`${Z}.exAck.stop`).k==='skip'&&J(`${Z}.exLog`).length===1,'撤銷「還是沒賣」：不照做的期限還在');
mk({px:84});put('stop',{n:'x',px:75,by:'2026-11-20'});day('2026-11-20');px(74);{const h=txt();T(/期限 11\/20 到了，又跌破最後防線 75/.test(h)&&/還是沒賣…/.test(h)&&!/延長…|不照做…/.test(h),'到期又跌破最後防線：只能賣，或寫原因');ask('先記著');T(run(`dfOpen('TZ','stop','')`)===true&&J(`${Z}.exLog`).pop().vio===1,'這時按下去是記原因，不會開出存不了的表單');}
{mk({px:74,stop:85,mk:-12});run(`S.strategies[0].sysStop=25;S.strategies[0].hist=[{ver:1,date:'2026-10-01',snap:stSnapOf(S.strategies[0])}];__SYS=exSys;exSys=T=>({sys:true,txt:'',res:''})`);const on=run(`!!exSysStop(${Z})`);T(on&&run(`exSysStop(${Z}).px`)===75&&JSON.stringify(al())==='[["stop","",0]]','系統性下跌停損生效：看均價 −25%');
 T(put('stop',{n:'x',px:65,by})===''&&al().length===0&&run(`${Z}.df.from`)===85,'填了最後防線：不再用均價 −25% 提醒，改看 65');px(64,-12);T(/跌破最後防線 65/.test(txt()),'跌破 65 才提醒');
 mk({px:74,stop:70,mk:-12});run(`S.strategies[0].sysStop=25;S.strategies[0].hist=[{ver:1,date:'2026-10-01',snap:stSnapOf(S.strategies[0])}]`);T(run(`dfOpen('TZ','stop','')`)===true&&/最後防線價/.test(run('__OV')),'論點停損沒破、只破系統性下跌停損：一樣要填三樣');run('exSys=__SYS');}
mk({px:140});buy({px:'140'});ask('x');day('2026-11-20');px(140,-15);T(edit(96,85)===96,'App 調高的停損，之後不能免費改回去');
mk({px:84,d:'2026-10-01'});ask('');T(edit(80,30)===80&&edit(80,'')===80,'策略論點買進當天也不能隨便改低、不能清空');ask('x');T(edit(80,70)===70&&run(`dfLow(${Z}).length`)===1,'買進當天寫原因改低：一樣算 1 次');
mk({px:140});run(`S.theses=[];S.trades=[];S.thLog=[]`);buy({px:'1000',sid:'S01',dt:'2026-11-11'});T(run(`${Z}.stop`)===800,'用策略新建：停損照成交價算');buy({i:0,px:'100',dt:'2026-11-11'});T(run(`${Z}.stop`)===80,'第一筆價格打錯再改回：停損跟著重算');
mk({px:83,stop:75});run(`S.strategies[0].stopPct=10`);buy({px:'83',q:'10'});T(run(`${Z}.stop`)===75,'加碼算出來的停損在現價之上：不動');
mk({px:84});{const P=run(`(()=>{const P=aiPlan({format:'投資帳本 v1',ai:'Claude',q:'fill',trades:[{date:TODAY,code:'2330',side:'買進',qty:10,price:84,acct:'主動'}]});globalThis.__P=P;return JSON.stringify([P.tr[0].on,P.tr[0].warn.join()])})()`);T(/^\[0,/.test(P)&&/照規則不能加碼/.test(P),'AI 匯入加碼：跌破停損時預設不勾、寫明原因');run(`__P.tr[0].on=1;aiApplyTo(__P)`);T(/^規則外加碼/.test(run('S.trades[1].note')),'勾了匯入：標「規則外加碼」');}
{mk({px:140});const r=J(`(()=>{const P=aiPlan({format:'投資帳本 v1',ai:'Claude',q:'fill',theses:[{ref:'a',code:'2454',strategy:'S01',stop:95}],trades:[{date:TODAY,code:'2454',side:'買進',qty:10,price:100,acct:'主動',thesis:'a'}]});P.th[0].on=P.tr[0].on=1;const i=P.th[0].info.join();aiApplyTo(P);return[i,S.theses.find(t=>t.code=='2454').stop]})()`);T(/AI 給的 95 不採用/.test(r[0])&&r[1]===80,'匯入新論點：停損照策略用買價算，預覽先說');}
mk({px:84});put('stop',{n:'x',px:75,by});run(`S.strategies.push(Object.assign({},S.strategies[0],{id:'S02',stopPct:30}));__N=stConvert(S,'TZ','S02',84,TODAY)`);T(run('__N.stop')===75&&run('__N.df.by')===by&&run('__N.dfL')===75&&run('__N.df.from')===85,'換策略：停損不會往下重設，期限和次數跟著走');
mk({px:84});put('stop',{n:'x',px:75,by:'2026-11-20'});day('2026-11-20');px(82);run(`S.trades.push({id:'q9',dt:TODAY,ac:'a',k:'sell',n:'2330',q:'50',px:'82',fee:'0',thesisId:'TZ'});exMark(${Z},'stop','sell','',TODAY);stSync(S)`);T(!!J(`${Z}.df`)&&al().some(a=>a[2]===1),'到期只賣一半：剩下的還是提醒');
mk({px:84});put('stop',{n:'x',px:75,by});run(`S.px={2330:86};S.pxa={};for(const k in CKM)delete CKM[k];stSync(S)`);T(!!J(`${Z}.df`),'自己填的盤中價漲過原本的停損：不算結束');
mk({px:84});put('stop',{n:'x',px:75,by:'2026-11-20'});run(`S.tmrLog=[{d:'2026-11-20',it:[{c:'2330',s:'賣',q:100,th:'TZ',k:'stop',b:0,st:75,du:1}]}]`);day('2026-11-23');px(82);T(!/一鍵|放寬停損/.test(txt())&&/該賣沒賣/.test(txt()),'到期沒照做：不會出現「放寬停損」的一鍵確認');
mk({px:84});{const h=(put('stop',{n:'x',px:57,by}),run(`dfHtml(${Z})`));T(/撤銷（只限今天）/.test(h),'當天填錯：個股頁可以撤銷');}
// ---- 13) 第 2 輪審查找到的（逐字輸入、復原、換策略的結束條件）
{mk({px:140});buy({px:'140'});for(const v of['1','15','150'])run(`S.trades[1].px='${v}';stSync(S)`);T(Math.abs(run(`${Z}.stop`)-100)<0.3,'表格裡一個字一個字改成 150：停損照最後的價格算');
 const t=J('S.trades[1]');run(`S.trades.splice(1,1);stSync(S)`);const a=run(`${Z}.stop`);ctx.__t=t;run(`S.trades.push(__t);stSync(S)`);T(a===85&&Math.abs(run(`${Z}.stop`)-100)<0.3,'刪掉再復原：停損跟著回來');}
mk({px:90,stop:60});run(`S.trades[0].q='101';S.trades[0].dt='2026-10-02';stSync(S)`);buy({i:0,q:'102',px:'100',dt:'2026-10-02'});T(run(`${Z}.stop`)===60,'更正舊的買進（改版前的）：自己設的停損不動');
{const sys=(o)=>{mk({px:74,stop:85,mk:-12,...o});run(`S.strategies[0].sysStop=25;S.strategies[0].hist=[{ver:1,date:'2026-10-01',snap:stSnapOf(S.strategies[0])}]`)};run(`__SYS=exSys;exSys=T=>({sys:true,txt:'',res:''})`);
 sys();put('stop',{n:'x',px:65,by});px(76,-12);run('stSync(S)');T(!!J(`${Z}.df`),'系統性下跌：從 74 反彈到 76，還沒回到原本的 85，不算結束');run('exSys=__SYS');px(82,-5);run('stSync(S)');T(!!J(`${Z}.df`)&&run(`${Z}.df.s0`)===85,'大盤恢復後：還是不照做中，原本的停損 85 沒有被換掉');
 run(`exSys=T=>({sys:true,txt:'',res:''})`);sys({px:80});put('2',{n:'x',px:75,by});const n=run(`dfLow(${Z}).length`);run('exSys=__SYS');run(`S.px={2330:90};CK.s={2330:[90,60]};for(const k in CKM)delete CKM[k];${Z}.exAck={};stSync(S)`);T(n===0&&run(`${Z}.df`)===undefined&&run(`${Z}.stop`)===85,'系統性下跌期間對別的規則不照做：不算往下改，結束後停損回到 85');
 run(`exSys=T=>({sys:true,txt:'',res:''})`);sys({px:80});run(`S.strategies.push(Object.assign({},S.strategies[0],{id:'S02',stopPct:30,sysStop:''}));__N=stConvert(S,'TZ','S02',80,TODAY)`);T(run('__N.stop')===85,'系統性下跌期間換策略：停損是 85，不是暫停用的 75');run('exSys=__SYS');}
mk({px:59,stop:55});put('2',{n:'x',px:55,by});{const e0=run('S.strategies[0].exit');ctx.__e0=e0;for(const v of['. 理由失效：收盤跌破月線','2. 理由失效：收盤跌破月線'])run(`S.strategies[0].exit=__e0.replace('2. 理由失效：收盤跌破月線',${JSON.stringify(v)});for(const k in CKM)delete CKM[k];stSync(S)`);T(!!J(`${Z}.df`)&&run(`${Z}.df.by`)===by,'改策略文字打到一半：期限還在');}
mk({px:59,stop:55});put('2',{n:'x',px:55,by});run(`S.strategies.push(Object.assign({},S.strategies[0],{id:'S02'}));__N=stConvert(S,'TZ','S02',59,TODAY)`);T(run('__N.df')===undefined&&run('__N.stop')===55,'理由失效的不照做，換策略後不帶走（不然永遠不會結束）；停損不會往下');
mk({px:84});run(`S.pxa={}`);put('stop',{n:'x',px:75,by});day('2026-11-13');run(`S.px={2330:86};stSync(S)`);T(run(`${Z}.df`)===undefined,'一直自己填價格的股票：隔天可以算數，會結束');
mk({px:84});put('stop',{n:'x',px:75,by:'2026-11-20'});put('3',{n:'x',px:75,by:'2026-11-20'});day('2026-11-20');run(`S.tmrLog=[{d:'2026-11-20',it:[{c:'2330',s:'賣',q:100,th:'TZ',k:'3',b:0,st:75,du:1}]}]`);day('2026-11-23');px(74);ask('還沒賣');run(`dfOpen('TZ','3','')`);T(!/該賣沒賣/.test(txt())&&J(`${Z}.exLog`).pop().ks.includes('stop'),'到期沒賣、又跌破防線：補寫原因一次就清掉');
mk({px:59,stop:65});run(`tlAdd(S,{id:'TZ',f:'stop',o:70,n:65,src:'m',at:'2026-11-05T03:00:00Z'})`);ask('還沒賣');run(`dfOpen('TZ','2','')`);{const L=J(`${Z}.exLog`).pop();T(L.key==='2'&&L.vio===1&&al().every(a=>a[1]!=='2')&&/今天已決定不照做/.test(txt()),'停損鎖住時對理由失效寫原因：兩張卡今天都收起來');}
{mk({px:59,stop:55});run(`S.strategies[0].exit=S.strategies[0].exit.replace('收盤跌破月線','收盤跌破月線，或收盤跌破季線');CK.f=['c','m20','m60'];CK.s={2330:[59,60,61]};for(const k in CKM)delete CKM[k]`);put('2',{n:'a',px:55,by});put('2',{n:'b',px:56,by});run(`exUndo('TZ','2');stSync(S)`);T(!!J(`${Z}.df`)&&J(`${Z}.exAck['2']`).hits.length===2&&run(`${Z}.stop`)===55,'兩段都成立的規則：撤銷第二次，第一次的還在');}
mk({px:84});put('stop',{n:'x',px:75,by});px(82);run(`S.trades.push({id:'q9',dt:TODAY,ac:'a',k:'sell',n:'2330',q:'50',px:'82',fee:'0',thesisId:'TZ',sig:'TZ|stop'});exMark(${Z},'stop','sell','',TODAY);${Z}.exAck.stop.tr='q9';AT={i:1};asTradeDel();stSync(S)`);T(!!J(`${Z}.df`)&&J(`${Z}.exAck.stop`).k==='skip','記錯的賣出刪掉：回到不照做中');
mk({px:84});put('stop',{n:'x',px:75,by});run(`S.strategies.push(Object.assign({},S.strategies[0],{id:'S02',stopPct:30}));__N=stConvert(S,'TZ','S02',84,TODAY);exUndo(__N.id,'stop')`);T(!!J('__N.df')&&run('__N.stop')===75&&/只能在當天撤銷/.test(run('__TO[__TO.length-1]'))&&!/撤銷/.test(run('dfHtml(__N)')),'換策略之後不能用撤銷繞過');
mk({px:59,stop:55,T:{exAck:{2:{d:'2026-11-05',k:'skip',n:'看好'}},exLog:[{d:'2026-11-05',key:'2',lb:'理由失效',k:'skip',n:'看好'}]}});put('2',{n:'看好',px:57,by},'fill');run(`exUndo('TZ','2')`);T(run(`${Z}.stop`)===55&&run(`${Z}.df`)===undefined&&J(`${Z}.exLog`).length===1&&J(`${Z}.exAck['2']`).k==='skip','補填填錯：當天可以撤銷，原本那筆留著');
mk({px:90});run(`S.theses.push(Object.assign(stNewThesis(S,{code:'2330',sid:'S01',status:'plan',stop:70}),{id:'TY',created:'2026-10-01'}));tlAdd(S,{id:'TY',f:'stop',o:80,n:70,src:'m',at:'2026-11-01T03:00:00Z'});stMerge(S,'TZ','TY')`);T(run(`dfLow(${Z}).length`)===0,'合併規劃中的論點：規劃時調低的停損不算');
// ---- 14) 第 3 輪審查找到的
mk({px:140});buy({px:'140'});px(95.5);run('stSync(S)');{const t=J('S.trades[1]');ctx.__t=t;run(`S.trades.splice(1,1);stSync(S);S.trades.push(__t);stSync(S)`);T(Math.abs(run(`${Z}.stop`)-96)<0.2&&al().length>=1,'跌破之後誤刪買進再復原：停損還是原本的，提醒還在');run(`S.trades[1].dt='2026-11-11';stSync(S)`);T(Math.abs(run(`${Z}.stop`)-96)<0.2,'只改日期：停損一樣');}
mk({px:100});run(`S.strategies[0].stopTech='ma20';S.theses=[];S.trades=[];S.thLog=[];CK.s={2330:[100,95]};for(const k in CKM)delete CKM[k]`);buy({px:'100',sid:'S01'});{const a=run(`${Z}.stop`);run(`CK.s={2330:[110,105]};for(const k in CKM)delete CKM[k];S.trades[0].q='101';stSync(S)`);const b=run(`${Z}.stop`);run(`S.trades[0].px='98';stSync(S)`);T(a===95&&b===95&&run(`${Z}.stop`)===95,'有技術停損：之後改股數、價格，用買進當時的月線算，不用今天的');}
mk({px:59,stop:55});put('2',{n:'x',px:55,by});px(140);run(`CK.s={2330:[140,150]};for(const k in CKM)delete CKM[k]`);buy({px:'140'});run(`S.trades[1].px='120';stSync(S)`);{const a=run(`${Z}.stop`);run(`S.trades.splice(1,1);stSync(S)`);T(Math.abs(a-88)<0.2&&run(`${Z}.stop`)===55&&!!J(`${Z}.df`),'不照做中加碼、價格打錯：改價、刪掉都會照新的算');}
mk({px:84});put('stop',{n:'x',px:75,by:'2026-11-20'});run(`S.theses.push(Object.assign(stNewThesis(S,{code:'2330',sid:'S01',status:'plan',stop:70}),{id:'TY',created:'2026-10-01'}));stMerge(S,'TY','TZ');stSync(S)`);day('2026-11-20');px(82);T(run(`${Z}.id`)==='TY'&&run(`${Z}.stop`)===75&&run(`${Z}.df.by`)==='2026-11-20'&&al().some(a=>a[2]===1),'合併時留下規劃中的：停損取比較高的，期限和到期提醒都在');
mk({px:84});put('stop',{n:'x',px:75,by});run(`${Z}.exAck['1']={d:TODAY,k:'sell',n:'',tr:'zz'}`);run(`exUndo('TZ','stop')`);T(J(`${Z}.exAck['1']`).k==='sell'&&run(`${Z}.stop`)===85,'撤銷不照做：同一天另外照規則賣出的紀錄還在');
mk({px:59,stop:55});put('2',{n:'x',px:55,by});px(140);run(`CK.s={2330:[140,150]};for(const k in CKM)delete CKM[k]`);buy({px:'140'});run(`exUndo('TZ','2')`);T(Math.abs(run(`${Z}.stop`)-96)<0.2&&run(`${Z}.df`)===undefined,'撤銷時，之後加碼帶高的停損不倒回去');
mk({px:59,stop:55});put('2',{n:'看好',px:55,by:'2026-11-20'});day('2026-11-20');px(59);run(`S.strategies.push(Object.assign({},S.strategies[0],{id:'S02'}));${Z}.sid='S02';stSync(S);${Z}.sid='S01';stSync(S)`);T(run(`${Z}.df.by`)==='2026-11-20'&&/一樣|有數字/.test(put('2',{n:'看好',px:55,by:'2027-02-28'})),'策略切走再切回來：期限還在，一樣要新理由');
mk({px:59,stop:55});put('2',{n:'x',px:55,by:'2026-11-20'});run(`S.strategies[0].exit='1. 停利：收盤突破 999：先賣一半\\n3. 停損：跌破均價 −20%';stSync(S)`);const d1=!!J(`${Z}.df`);day('2026-11-13');px(150);run('stSync(S)');T(d1&&run(`${Z}.df`)===undefined,'策略拿掉那條規則：當天先留著，隔天結束，不會一直叫賣');
run(`exSys=T=>({sys:true,txt:'',res:''})`);mk({px:80,mk:-12});run(`S.strategies[0].sysStop=25;S.strategies[0].hist=[{ver:1,date:'2026-10-01',snap:stSnapOf(S.strategies[0])}]`);put('2',{n:'x',px:75,by});run(`S.strategies.push(Object.assign({},S.strategies[0],{id:'S02',stopPct:30,sysStop:''}));__N=stConvert(S,'TZ','S02',80,TODAY)`);T(run('__N.stop')===85,'系統性下跌中對別的規則不照做、再換策略：停損是原本的 85');run('exSys=__SYS');
mk({px:90});run(`S.theses.push(Object.assign(stNewThesis(S,{code:'2330',sid:'S01',status:'plan',stop:70}),{id:'TY',created:'2026-10-01'}));tlAdd(S,{id:'TY',f:'stop',o:80,n:70,src:'m',at:'2026-11-01T03:00:00Z'});S.trades.push({id:'q5',dt:'2026-11-05',ac:'a',k:'buy',n:'2330',q:'10',px:'95',fee:'0',thesisId:'TY'});S.theses[1].status='hold';stMerge(S,'TZ','TY')`);T(run(`dfLow(${Z}).length`)===0,'合併時，被併那邊規劃期間調低的不算次數');
// ---- 11) 沒有用到這套的人：數字不變
mk({px:90});{const X=J(`(({avg,avgS})=>({avg,avgS}))(exCtx(${Z}))`);T(X.avg===X.avgS&&run(`${Z}.df`)===undefined&&run(`dfSync(${Z})`)===0,'只買一次的論點：停損用的均價和均價相同');}
console.log(bad?`✗ ${bad} 項沒過`:'全部通過');process.exit(bad?1:0);
