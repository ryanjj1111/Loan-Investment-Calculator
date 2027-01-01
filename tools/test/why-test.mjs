// 「當下為什麼這樣做」的紀錄（2026-12-25）：明日動作長期保留、有疑慮和沒寫原因的買賣問一句、美股買賣的理由；兩條停損的寫法、計畫對帳
//   node tools/test/why-test.mjs　（代號用 2330、2454、0050 和虛構的 AAA；數字都是虛構的）
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),D=path.join(ROOT,'tools/test/ai');
const TODAY='2026-11-12';
const files=[...fs.readFileSync(path.join(ROOT,'index.html'),'utf8').matchAll(/<script src="((?:data|js)\/[^"?]+)/g)].map(m=>m[1]).filter(f=>!/main\.js|back\.js|theme\.js|icons\.js|tip\.js|cloud\.js|brief-sync\.js|month\.js/.test(f));
let src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
const el=()=>new Proxy(function(){},{get:(t,k)=>k==='style'||k==='dataset'||k==='classList'?new Proxy({},{get:()=>()=>{}}):k==='value'||k==='innerHTML'||k==='textContent'?'':k==='children'||k==='options'?[]:k===Symbol.toPrimitive?()=>'':el(),set:()=>true,apply:()=>el()});
const ctx=vm.createContext({console,Math,JSON,Date,Intl,Promise,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,document:new Proxy({},{get:(t,k)=>k==='querySelectorAll'||k==='getElementsByClassName'?()=>[]:k==='getElementById'||k==='querySelector'?()=>el():k==='addEventListener'?()=>{}:el()}),
 localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{userAgent:''},location:{href:'',protocol:'file:',search:''},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),indexedDB:{open(){return{}}},fetch:async()=>({ok:false,json:async()=>({}),text:async()=>''}),requestAnimationFrame:()=>0,getComputedStyle:()=>({getPropertyValue:()=>''}),alert(){},confirm:()=>true,ResizeObserver:class{observe(){}},IntersectionObserver:class{observe(){}},TextEncoder,TextDecoder,URL,Blob,crypto:globalThis.crypto,AbortController});
ctx.window=ctx;ctx.globalThis=ctx;ctx.AS_HOUR=20;ctx.__ASK=[];ctx.tipI=()=>'';ctx.__ANS='';ctx.prompt=q=>{ctx.__ASK.push(q);return ctx.__ANS};
vm.runInContext(src,ctx,{filename:'app.js'});const run=c=>vm.runInContext(c,ctx),J=c=>JSON.parse(run(`JSON.stringify(${c})`)??'null');
ctx.__S=JSON.parse(fs.readFileSync(path.join(D,'settings.json'),'utf8'));ctx.__US=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/test/us/us-block.json'),'utf8'));
let bad=0;const T=(c,m)=>{console.log(`${c?'✓':'✗'} ${m}`);if(!c)bad++},ask=a=>{ctx.__ASK=[];ctx.__ANS=a};
// 畫面更新的部分這裡不測，換成空的
run(`S=migrate(__S).o;stSync(S);for(const k of['upd','stBuild','renderTrades','save','asCalc','asStock','asTradeDone','asOvOpen','toast','pxApply'])try{eval(k+'=()=>{}')}catch(e){}window.asStock=()=>{};window.asClose=()=>{};asCur=null;`);

// ---- 1) 明日動作：長期保留；提醒照舊只看最近 30 份
const day=i=>new Date(Date.UTC(2026,7,3+i)).toISOString().slice(0,10);
run(`S.tmrLog=[]`);for(let i=0;i<90;i++)run(`asTmrLog({D:{final:1,d:'${day(i)}'},orders:[{c:'2330',side:'賣',q:1,th:'TZ',key:'stop'}]})`);
T(run('S.tmrLog.length')===90&&run('S.tmrLog[0].d')===day(89)&&run('S.tmrLog[89].d')===day(0),'90 個交易日的清單都留著，新的在前');
run(`asTmrLog({D:{final:1,d:'${day(89)}'},orders:[]});asTmrLog({D:{final:0,d:'2026-12-31'},orders:[]})`);T(run('S.tmrLog.length')===90,'同一天不重複記、還沒定案不記');
{const old=run(`__T0=S.theses.find(t=>t.status=='hold');__K=S.theses;S.trades=(S.trades||[]).filter(x=>cU(x.n)!='2330');S.theses=[Object.assign(stNewThesis(S,{code:'2330',sid:'S01',status:'hold',stop:1}),{id:'TZ'})];JSON.stringify(asTmrMiss().map(m=>[m.T.id,m.n,m.first,m.last]))`);
 const cut=run(`(()=>{const a=S.tmrLog;S.tmrLog=a.slice(0,30);const r=JSON.stringify(asTmrMiss().map(m=>[m.T.id,m.n,m.first,m.last]));S.tmrLog=a;return r})()`);
 T(old===cut&&JSON.parse(old).length===1&&JSON.parse(old)[0][1]<=30,`沒照做的提醒和只留 30 份時完全相同（${old}）`);run('S.theses=__K');}

// ---- 2) 有疑慮：問一句，可不填；取消不記；仍成立不問；以前的可以補
const id=run(`S.theses.find(t=>t.status=='hold').id`);ctx.__id=id;run(`__R=()=>stThesis(S,__id).reviews;stThesis(S,__id).reviews=[]`);
ask(' 毛利率連兩季下滑 ');run(`asRev(__id,'財報',0)`);T(ctx.__ASK.length===1&&/哪裡有疑慮/.test(ctx.__ASK[0])&&J('__R()[0]').note==='毛利率連兩季下滑'&&J('__R()[0]').ok===0,'有疑慮：問一句並存進說明');
ask('');run(`asRev(__id,'營收',0)`);T(run('__R().length')===2&&J('__R()[0]').note==='','不填也能記');
ask(null);run(`asRev(__id,'營收',0)`);T(run('__R().length')===2,'按取消就不記');
ask('x');run(`asRev(__id,'營收',1)`);T(ctx.__ASK.length===0&&J('__R()[0]').ok===1&&J('__R()[0]').note==='','仍成立不問');
ask('需求轉弱');run(`asRevNote(__id,1)`);T(J('__R()[1]').note==='需求轉弱'&&run('__R().length')===3,'補以前的原因，不會多一筆');ask(null);run(`asRevNote(__id,1)`);T(J('__R()[1]').note==='需求轉弱','補原因時按取消，不會清掉');
{const c=run('stThesis(S,__id).code');ctx.__c=c;run(`stThesis(S,__id).reviews=[1,1,1,0,0,1].map((ok,j)=>({date:'2026-11-0'+(9-j),kind:'營收',ok,note:j==4?'有寫':''}))`);const h=run(`asStockHtml(cU(__c),'a')`);T((h.match(/補原因/g)||[]).length===1&&h.includes(`asRevNote('${id}',3)`),'個股頁：第 3 筆以後沒寫原因的「有疑慮」也列出來，有寫的不列')}

// ---- 3) 記交易：逢低加碼、其他、沒選依據才問
const q=o=>run(`asWhyQ(Object.assign({i:null,ac:'a',k:'buy',c:cU(__c),rs:'',note:'',sid:''},${JSON.stringify(o)}))`);
T(/逢低加碼/.test(q({rs:'dip'}))&&/其他/.test(q({rs:'oth'}))&&/還沒選依據/.test(q({}))&&/為什麼賣/.test(q({k:'sell',rs:'oth'})),'逢低加碼、其他、沒選依據會問，賣出也問');
T([q({rs:'plan'}),q({k:'sell',rs:'tp'}),q({k:'sell',rs:'sl'}),q({rs:'dip',note:'跌到季線'}),q({rs:'dip',ac:'p'}),q({i:0,rs:'dip'}),q({k:'div'}),q({c:'9999',sid:'S01'})].every(x=>x===''),'照計畫、停利停損、已寫備註、被動、修改舊交易、配息、用策略新建論點都不問');
// 規劃中論點已寫好為什麼買、關掉策略頁、沒有論點
{const pl=w=>run(`(()=>{const k=S.theses;S.theses=[Object.assign(stNewThesis(S,{code:'0050',sid:'S01',status:'plan',why:'${w}'}),{id:'TP'})];const r=asWhyQ({i:null,ac:'a',k:'buy',c:'0050',rs:'',note:'',sid:''});S.theses=k;return r})()`);
 T(pl('估值回到中位數')===''&&/還沒選依據/.test(pl('')),'規劃中論點：寫好為什麼買就不問，沒寫才問');
 T(/^為什麼買？/.test(q({c:'9999'})),'沒有論點的買進：表單上沒有依據可選，只問為什麼買');
 run('__use=S.use;S.use={loan:1,strat:0}');T(q({})===''&&q({c:'9999'})===''&&/逢低加碼/.test(q({rs:'dip'})),'關掉策略頁：沒選依據不問，選了逢低加碼照問');run('S.use=__use');}
const save=(o,a)=>{ask(a);run(`AT=Object.assign({i:null,k:'buy',dt:'${TODAY}',c:cU(__c),cOk:1,ac:'a',q:'1',px:'10',rs:'dip',note:'',sid:'',fol:'1',met:[]},${JSON.stringify(o||{})});__N=S.trades.length;asTradeSave()`);return[ctx.__ASK.length,run('S.trades.length-__N')]};
T(JSON.stringify(save({},'跌到季線、營收沒變差'))==='[1,1]'&&run('S.trades[S.trades.length-1].note')==='跌到季線、營收沒變差','寫了就存進備註');
T(JSON.stringify(save({},''))==='[1,1]'&&run('S.trades[S.trades.length-1].note')==='','不填也能存');T(JSON.stringify(save({},null))==='[1,0]'&&run('!!AT')===true,'按取消回到表單，沒有存');
T(JSON.stringify(save({q:''},'x'))==='[0,0]','股數沒填：先提示錯誤，不先問原因');T(JSON.stringify(save({rs:'plan'},'x'))==='[0,1]','照計畫加碼不問、直接存');

// ---- 4) 美股理由：有寫才存；金額、股數、現金、已實現損益都不變
run(`S.us=migrate(Object.assign({},__S,{us:__US.us||__US})).o.us||(__US.us||__US);__A=S.us.accts.find(a=>usClean(a.items).length);__I=usClean(__A.items)[0].n;__U0=JSON.stringify(S.us)`);
const us=(k,why)=>JSON.parse(run(`S.us=JSON.parse(__U0);(()=>{const A=S.us.accts.find(a=>a.id==__A.id),r=usTxDo({k:'${k}',n:__I,acct:A.id,d:'${TODAY}',q:'1',px:'10',fee:'1',cost:'',cash:0${why===undefined?'':`,why:${JSON.stringify(why)}`}});const t=S.us.tx[0];return JSON.stringify({err:r.err,t:Object.assign({},t,{id:'',why:undefined}),why:t.why,has:'why' in t,items:A.items,cash:A.cash,log:S.us.log[0].t})})()`));
for(const k of['b','s']){const a=us(k),b=us(k,'  財報後拉回，\n需求沒變 ');T(!a.err&&a.has===false&&b.why==='財報後拉回， 需求沒變'&&JSON.stringify([a.t,a.items,a.cash,a.log])===JSON.stringify([b.t,b.items,b.cash,b.log]),`${k=='b'?'買進':'賣出'}：有寫理由才多一個欄位，其他完全相同`)}
T(us('b','   ').has===false&&us('b','字'.repeat(300)).why.length===200,'只有空白不存、太長截到 200 字');
run(`__t=S.us.tx[0].id;usTxWhy(__t,'換到更看好的')`);T(run('S.us.tx[0].why')==='換到更看好的','事後補理由');run(`usTxWhy(__t,'')`);T(run(`'why' in S.us.tx[0]`)===false,'清空就拿掉欄位');
run(`S.us.tx[0].why='<b>"x"</b>'`);T(run('usTxRow(S.us.tx[0])').includes('&lt;b>&quot;x&quot;'),'理由裡的符號會轉義');
// ---- 5) 一次記好幾筆、AI 匯入的美股：理由跟著存；每次補理由都有存檔
run(`S.us=JSON.parse(__U0);for(const k of['usHistSync','avApply'])try{eval(k+'=()=>{}')}catch(e){}rpSave=async()=>{}`);
const row=o=>JSON.stringify(Object.assign({on:1,err:[],warn:[],info:[],need:[],q:1,px:10,dt:TODAY,k:'buy',rs:'',src:''},o));
ask('');run(`QT.rows=[${row({mk:'tw',ac:'a',note:' 台股理由 '})},${row({mk:'us',note:'美股理由'})},${row({mk:'us'})}];QT.rows[0].c=cU(__c);QT.rows[1].c=QT.rows[2].c=__I;QT.rows[1].acct=QT.rows[2].acct=__A.id;QT.rows[1].cash=QT.rows[2].cash=0;QT.busy=0;__H='';asOvOpen=h=>{__H=h};qtList()`);
T((run('__H').match(/為什麼買（一句話，選填）/g)||[]).length===3&&run('__H').includes('value="美股理由"'),'多筆預覽：主動台股、美股每筆都有一格');
await run('qtSave()');T(ctx.__ASK.length===0&&run('S.trades[S.trades.length-1].note')==='台股理由'&&JSON.stringify(J('S.us.tx.slice(0,2).map(x=>x.why||"")').sort())==='["","美股理由"]','多筆存檔：理由各自存進去，不會問');
run(`qtFromAi([{code:__I,side:'buy',qty:1,price:10,date:'2026-11-11',note:'AI 帶來的理由'}])`);T(run('QT.rows[0].note')==='AI 帶來的理由','AI 匯入的美股交易：備註帶進理由');
run(`__SV=0;save=()=>{__SV++};usTxWhy(S.us.tx[0].id,'打字中',1)`);T(run('__SV')===0&&run('S.us.tx[0].why')==='打字中','打字時先記在記憶體');run(`usTxWhy(S.us.tx[0].id,'打完')`);T(run('__SV')===1,'打完存檔');
// ---- 6) 策略停損和論點填的停損價是兩條（2026-12-31）：提醒寫清楚是哪一條；停損寫過「不照做」，計畫對帳算「有寫決定」
//   畫面真的產生一次：均價 100 → 策略停損 80（−20%），論點填 70
run(`__OLD=[S.trades,S.theses,S.px,S.pxd,S.tmrLog,S.strategies];CK=null;if(typeof ic=='undefined')globalThis.ic=()=>''`);
const scr=(px,stop,o={})=>run(`(()=>{S.strategies=[{id:'S01',name:'測試',ver:1,entry:'',screen:'',exit:'1. 停利：收盤突破 999：先賣一半\\n2. 停損：跌破均價 −20%'}];
 S.trades=[{id:'q1',dt:'2026-10-01',ac:'a',k:'buy',n:'2330',q:'100',px:'100',fee:'0',thesisId:'TZ'}];S.theses=[Object.assign(stNewThesis(S,{code:'2330',sid:'S01',status:'hold',stop:${JSON.stringify(stop)}}),{id:'TZ',exLog:${JSON.stringify(o.log||[])},exAck:${JSON.stringify(o.ack||{})}})];
 S.px={2330:${px}};S.pxd={2330:TODAY};S.tmrLog=${JSON.stringify(o.tmr||[])};CK={d:TODAY,dC:TODAY,dM:TODAY,rM:'2026-10',f:['c'],s:{2330:[${px}]},mkt:{}};for(const k in CKM)delete CKM[k];return asTmrHtml()})()`).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
{const h=scr(82,70);T(/S01 停損：跌破均價 −20% 8\d(\.\d+)?（你填的停損價是 70）/.test(h)&&!/開盤要下的單/.test(h),'接近策略停損：寫出策略編號，附上填的停損價');}
{const h=scr(82,'');T(/跌破均價 −20% 8\d/.test(h)&&!/你填的停損價/.test(h),'沒有填停損價：照舊只寫規則');}
{const a=run(`(()=>{const p=stPerf(S,S.theses[0]);return +(p.cost/p.q*0.8).toFixed(2)})()`),h=scr(82,a);T(/（＝論點停損價）/.test(h)&&!/你填的停損價/.test(h),'兩條同價：合成一條，不重複寫');}
{const h=scr(82,81);T(/論點停損價 81/.test(h)&&/S01 停損：跌破均價 −20% 8\d(\.\d+)?（你填的停損價是 81）/.test(h),'兩條都接近：分成兩行，各寫各的');}
{const h=scr(75,70);T(/開盤要下的單/.test(h)&&/S01 停損成立/.test(h)&&/你填的停損價是 70/.test(h),'策略停損已跌破、填的還沒：單子上也寫清楚');}
{const h=scr(69,70);T(/跌破停損 70/.test(h)&&!/你填的停損價/.test(h),'跌破填的停損價：照舊');}
{const it=[{c:'2330',s:'賣',q:100,th:'TZ',k:'stop',b:0,st:85}],tmr=[{d:'2026-11-10',it}],log=[{d:'2026-11-11',key:'stop',lb:'跌破停損',k:'skip',n:'改看 70',pd:'2026-11-10'}];
 const a=scr(90,70,{tmr,log,ack:{stop:log[0]}}),b=scr(90,70,{tmr}),c=scr(90,70,{tmr,log:[{...log[0],pd:'2026-11-07',d:'2026-11-08'}]});
 T(/有寫決定 1/.test(a)&&!/沒做/.test(a)&&!/列在最上面/.test(a)&&!/該賣沒賣|還沒確認/.test(a),'停損寫過不照做：對帳顯示「有寫決定 1」，不說列在最上面');
 T(/沒做 1（列在最上面）/.test(b)&&/該賣沒賣|還沒確認/.test(b),'沒寫原因：照舊列在最上面');
 T(/沒做 1（列在最上面）/.test(c),'更早那次的不照做，不算這次的決定');
 const d=run(`(()=>{S.trades.push({id:'q2',dt:TODAY,ac:'a',k:'sell',n:'2330',q:'10',px:'90',fee:'0',thesisId:'TZ'});S.tmrLog=[{d:'2026-11-09',it:${JSON.stringify(it)}}];return asTmrHtml()})()`);T(/沒做 1/.test(d)&&!/列在最上面/.test(d),'晚幾天才賣：當天算沒做，但最上面沒有東西就不寫');}
run(`[S.trades,S.theses,S.px,S.pxd,S.tmrLog,S.strategies]=__OLD;CK=null`);
console.log(bad?`✗ ${bad} 項沒過`:'全部通過');process.exit(bad?1:0);
