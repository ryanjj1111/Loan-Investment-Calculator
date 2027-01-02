// 觀察買價（2027-01-02，js/watch.js）：算還差多少、排序、分割換算、等的事附營收、匯入與整批復原、轉成規劃、上傳私人 repo 的欄位
//   node tools/test/watch-test.mjs　（代號和數字都是虛構的）
import fs from 'fs';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),D=path.join(ROOT,'tools/test/ai'),TODAY='2026-11-12';
const files=[...fs.readFileSync(path.join(ROOT,'index.html'),'utf8').matchAll(/<script src="((?:data|js)\/[^"?]+)/g)].map(m=>m[1]).filter(f=>!/main\.js|back\.js|theme\.js|icons\.js|cloud\.js|month\.js/.test(f));
const src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n').replace(/const TODAY=\(\(\)=>\{[^\n]*?\}\)\(\);/,`const TODAY='${TODAY}';`);
if(!src.includes(`const TODAY='${TODAY}'`))throw new Error('engine.js 的 TODAY 寫法改了，請更新測試');
// 畫面元素：同一個 id 永遠拿到同一個，才看得到寫進去的內容
const E={},mkEl=()=>({value:'',innerHTML:'',innerText:'',textContent:'',checked:false,style:{},dataset:{},children:[],classList:{add(){},remove(){},toggle(){},contains:()=>false},appendChild(){},addEventListener(){},setAttribute(){},querySelector:()=>null,querySelectorAll:()=>[]});
const noId=new Set(['wlBox']);
const ctx=vm.createContext({console,Math,JSON,Date,Intl,Promise,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,document:{getElementById:id=>noId.has(id)?null:E[id]||(E[id]=mkEl()),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},createElement:mkEl,body:mkEl(),documentElement:mkEl()},
 localStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{userAgent:''},location:{href:'',protocol:'file:',search:''},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),indexedDB:{open(){return{}}},fetch:async()=>({ok:false}),confirm:()=>true,alert(){},prompt:()=>null});
ctx.window=ctx;ctx.globalThis=ctx;ctx.AS_HOUR=20;ctx.__TO=[];
vm.runInContext(src,ctx,{filename:'app.js'});const run=c=>vm.runInContext(c,ctx),J=c=>JSON.parse(run(`JSON.stringify(${c})`)??'null');
ctx.__S=JSON.parse(fs.readFileSync(path.join(D,'settings.json'),'utf8'));
run(`S=migrate(__S).o;stSync(S);for(const k of['upd','stBuild','renderTrades','save','asCalc','asStock','evOpen','setWs','aiOpen'])try{eval(k+'=()=>{}')}catch(e){}window.asClose=()=>{};toast=t=>__TO.push(t);rpSave=async()=>{};wlEval=()=>[];`);
let bad=0;const T=(c,m)=>{console.log(`${c?'✓':'✗'} ${m}`);if(!c)bad++},near=(a,b)=>Math.abs(a-b)<1e-9;
const F=['c','m20','m60','m120','ry','jp','adj','hi250'],mk=o=>F.map(k=>k in o?o[k]:null),s={9001:mk({c:100,m20:98,m60:105,m120:110,ry:[1,2,-3.24]}),9002:mk({c:50,m20:51}),9003:mk({c:200,m20:180,jp:['2026-11-10',-50]}),9004:mk({c:25,m20:26,adj:[['2026-11-10',.25,.25]]}),9005:mk({c:80})};
ctx.__CK={_t:1,d:'2026-11-11',rM:'2026-10',f:F,s,mkt:{taiex:{c:2e4,hi250:25e3,m20:21e3,m60:22e3}},ind:{}};
run(`CK=__CK;for(const k in CKM)delete CKM[k];S.px={};S.pxd={};S.pxa={};PXL={};S.watch=[];S.theses=[];S.trades=[];S.init=[];S.attr={};`);
const px=(c,v,d='2026-11-11')=>run(`S.px['${c}']='${v}';S.pxd['${c}']='${d}';S.pxa['${c}']=1`);px(9001,100);px(9002,50);px(9003,200);px(9004,25);px(9005,80);
const PD='2026-11-11';   // 現價的日期（昨天的收盤）
const ev=w=>{ctx.__w=w;return J('bpEval(__w)')};

// 一、還差多少
{const a=ev({c:'9001',bp:{lo:95}}),b=ev({c:'9001',bp:{lo:100}}),c=ev({c:'9001',bp:{hi:104}}),d=ev({c:'9001',bp:{hi:100}});
 T(!a.ok&&near(a.best.g,-5)&&!a.near&&b.ok&&!c.ok&&near(c.best.g,4)&&d.ok,'拉回到、站上：剛好碰到就算到了；還差多少有正負號');}
{const a=ev({c:'9001',bp:{ma:'m20'}}),b=ev({c:'9001',bp:{ma:'m60'}});T(a.ok&&!b.ok&&near(b.best.g,5)&&b.best.t==='站上季線 105','站上均線：用檢核資料的均線，每天跟著變');}
{const a=ev({c:'9001',bp:{lo:90,hi:102}}),b=ev({c:'9001',bp:{lo:90,hi:99}});T(a.best.k==='hi'&&a.near&&b.ok&&b.best.k==='hi'&&b.L.length===2,'兩個價位：任一個到了就算，沒到顯示比較近的；3% 以內標接近');}
{const a=ev({c:'9003',bp:{ma:'m20'}}),b=ev({c:'9005',bp:{ma:'m20'}}),c=ev({c:'9999',bp:{lo:10}});T(!a.ok&&a.best.g===null&&/近期有大跳動/.test(a.best.miss)&&/月線資料不足/.test(b.best.miss)&&!c.ok&&c.px===null&&c.best.g===null,'均線沒資料、股價沒還原、沒有股價：不算到了，寫出原因');}
T(ev({c:'9001'})===null&&ev({c:'9001',bp:{lo:0,hi:'x',ma:'m5'}})===null&&ev({c:'9001',wt:'等法說'}).best===null,'沒設的不列；亂填的當作沒設；只寫等什麼事也可以');
{const a=ev({c:'9004',bp:{lo:96,hi:120},bpD:'2026-11-09'}),b=ev({c:'9004',bp:{lo:24},bpD:'2026-11-10'});T(near(a.L[0].px,24)&&near(a.L[1].px,30)&&!a.ok&&near(b.L[0].px,24),'分割後：設定日之前設的價位會換算，之後設的不動');}
{const a=ev({c:'9001',bp:{lo:95},wt:'10 月營收年增轉正'}),b=ev({c:'9001',bp:{lo:95},wt:'法說會'}),c=ev({c:'9002',bp:{lo:45},wt:'營收'});T(a.rev==='最新 10 月營收年增 -3.2%'&&b.rev===''&&c.rev==='','等的事寫到營收：附上最新一個月的年增率；沒資料就不寫');}

// 除權、分割當天早上：事件已經進資料，股價還是前一天的 → 先不換算，等股價更新了才換
{s['9006']=mk({c:100,adj:[[TODAY,.25,.25]]});run(`CK.s['9006']=${JSON.stringify(s['9006'])};delete CKM['9006']`);px(9006,100);const w={c:'9006',bp:{lo:90,hi:120},bpD:'2026-11-01'},a=ev(w);px(9006,25,TODAY);const b=ev(w);T(!a.ok&&a.K===1&&a.L[1].px===120&&!b.ok&&near(b.L[0].px,22.5)&&near(b.L[1].px,30),'除權、分割當天早上：股價還是前一天的，先不換算，不會誤報到價');}
// 大跳動（jp）：設定日之後、沒有對應的股數變動才提醒；照樣比
{const J1=(jp,adj)=>{run(`CK.s['9007']=${JSON.stringify(mk({c:25,jp,...(adj?{adj}:{})}))};delete CKM['9007']`);px(9007,25);return ev({c:'9007',bp:{lo:90},bpD:'2026-11-01'})},a=J1(['2026-11-10',-75]),b=J1(['2026-03-02',-12]),c=J1(['2026-11-10',-12],[['2026-11-10',.5,.5]]);
 T(a.ok&&/11\/10 單日 −75\.0%.*先確認價位/.test(a.jp)&&!/⚠️/.test(run('bpTxt(bpEval(__w))'))&&b.ok&&b.jp===''&&c.jp==='','大跳動：設定之後、沒有對應的股數變動才提醒先確認；很久以前的不管');
 J1(['2026-11-10',-75]);T(/⚠️ 11\/10 單日/.test(run('bpTxt(bpEval(__w))')),'大跳動的提醒有顯示出來');}

{run(`CK.s['9008']=${JSON.stringify(mk({c:100,m20:98,m60:105,jp:['2026-09-01',-12]}))};delete CKM['9008']`);px(9008,100);const a=ev({c:'9008',bp:{ma:'m20'}}),b=ev({c:'9008',bp:{ma:'m60'}});T(a.ok&&b.best.g===null,'大跳動在 72 天前：月線照算，季線不算');}

// 二、今日頁
run(`S.watch=[{c:'9001',sid:'X',bp:{lo:90}},{c:'9002',sid:'X',bp:{hi:51}},{c:'9003',sid:'X',bp:{lo:210},wt:'<b>x</b>'},{c:'9005',sid:'X',bp:{ma:'m20'}},{c:'9004',sid:'X',wt:'等法說'},{c:'9001',sid:'S01'}]`);
T(J('bpList().map(x=>x.w.c)').join()==='9003,9002,9001,9005,9004','排序：到了 → 還差最少 → 算不出來 → 只寫等什麼事；沒設的不列');
run('wlAfter()');{const h=E.wlToday.innerHTML;T(/1 檔到了/.test(h)&&/11\/11 收盤/.test(h)&&/到了：拉回到 210/.test(h)&&!/<b>x/.test(h)&&/&lt;b>x/.test(h)&&!/其他/.test(h),'今日頁：列出到價的和日期；文字有跳脫');}
run(`S.watch=S.watch.concat([1,2].map(i=>({c:'800'+i,sid:'X',bp:{lo:1}})))`);run('wlAfter()');T(/其他 2 檔/.test(E.wlToday.innerHTML),'超過 5 檔收起來');
run(`S.watch=[{c:'9001',sid:'X'}]`);run('wlAfter()');T(E.wlToday.innerHTML===''&&/設觀察買價/.test(run('bpLine(S.watch[0])')),'沒有人設觀察買價時，今日頁不出現；名單裡有設定的連結');

// 三、表單
const form=(o)=>{for(const k of['bpLo','bpHi','bpMa','bpWt'])(E[k]=E[k]||mkEl()).value=o[k]??''};
form({bpLo:'95',bpWt:' 等營收 '});run(`bpSave('9001','X')`);T(JSON.stringify(J('S.watch[0]'))===JSON.stringify({c:'9001',sid:'X',bp:{lo:95},bpD:PD,wt:'等營收',bpT:TODAY,bpN:0}),'儲存：只存有填的；基準日是現價那一天');
run(`S.watch[0].bpD='2026-11-01'`);form({bpLo:'95',bpWt:'改文字'});run(`bpSave('9001','X')`);T(J('S.watch[0].bpD')==='2026-11-01'&&J('S.watch[0].wt')==='改文字','只改文字：設定日不變');
form({bpLo:'96'});run(`bpSave('9001','X')`);T(J('S.watch[0].bpD')===PD&&J('S.watch[0].wt')===null,'改價位：基準日換成現價那一天；文字清空就拿掉');
form({bpLo:'110',bpHi:'100'});run(`bpSave('9001','X')`);form({bpLo:'-5'});run(`bpSave('9001','X')`);T(J('S.watch[0].bp.lo')===96&&ctx.__TO.slice(-2).every(t=>/低|大於/.test(t)),'拉回到比站上高、負數：不存');
run(`bpSave('9001','X',1)`);T(JSON.stringify(J('S.watch[0]'))===JSON.stringify({c:'9001',sid:'X'}),'清掉：三個欄位都拿掉');

// 分割後再打開表單：帶入換算後的價位；沒改就不動，改了其中一個，另一個用換算後的存
run(`S.watch=[{c:'9004',sid:'X',bp:{lo:96},bpD:'2026-11-09'}]`);run(`bpOpen('9004','X')`);T(/id=bpLo[^>]*value="24"/.test(E.asOvB.innerHTML),'分割後：表單帶入換算後的價位');
form({bpLo:'24',bpWt:'只改文字'});run(`bpSave('9004','X')`);T(J('S.watch[0].bp.lo')===96&&J('S.watch[0].bpD')==='2026-11-09'&&J('bpEval(S.watch[0]).L[0].px')===24,'分割後只改文字：原本的價位和基準日不動');
form({bpLo:'24',bpHi:'30'});run(`bpSave('9004','X')`);T(JSON.stringify(J('S.watch[0].bp'))==='{"lo":24,"hi":30}'&&J('S.watch[0].bpD')===PD&&J('bpEval(S.watch[0]).L.map(o=>o.px)').join()==='24,30','分割後補一個價位：兩個都用現在的價位存，不會再換算一次');

// 四、匯入與復原
const imp=(W,q)=>{ctx.__R={format:'投資帳本 v1',ai:'T',...(q?{q}:{}),watch:W};run('__P=aiPlan(__R)');return J('__P.wl')};
run(`S.watch=[{c:'9001',sid:'S07',d:'2026-11-01',note:'我的備註',draft:{why:'舊理由'},bp:{lo:80},bpD:'2026-11-01',wt:'舊的'},{c:'9002',sid:'X',d:'2026-11-01'}]`);
{const P=imp([{code:'9001',buyDip:95,waitFor:'新的事'},{code:'9002',buyAbove:'1,051 元'},{code:'9005',buyMa:'月線',why:'理由'},{code:'9003',buyDip:10,buyAbove:5},{code:'9004',buyMa:'五日線'}]);
 T(P[0].on===1&&P[0].mergeB===1&&P[0].w.sid==='S07'&&P[1].mergeB===1&&P[1].w.bp.hi===1051&&P[2].on===1&&!P[2].mergeB&&P[2].w.bp.ma==='m20','匯入：已在名單的（不管哪個策略）只更新觀察買價；新的加進名單');
 T(P[3].err.length===1&&P[4].warn.some(t=>/看不懂/.test(t))&&!P[4].bpOn,'匯入：拉回到比站上高擋下；看不懂的均線不存、有提醒');}
run('__P.wl[4].on=0;__B=aiApplyTo(__P)');{const w=J('S.watch');T(w.length===3&&w[0].bp.lo===95&&w[0].wt==='新的事'&&w[0].bpD===PD&&w[0].note==='我的備註'&&w[0].draft.why==='舊理由'&&w[0].d==='2026-11-01'&&w[1].bp.hi===1051&&w[2].c==='9005'&&w[2].bp.ma==='m20'&&w[2].bpD===PD&&w[2].wt===undefined,'匯入後：備註、理由、加入日期不變');}
run('S.imports=[__B]');await run('aiUndo(__B.id)');{const w=J('S.watch');T(w.length===2&&w[0].bp.lo===80&&w[0].bpD==='2026-11-01'&&w[0].wt==='舊的'&&w[1].bp===undefined&&w[1].wt===undefined,'整批復原：回到原本的觀察買價');}
run(`S.trades=[];S.watch=[{c:'9001',sid:'X',bp:{lo:80},bpD:'2026-10-01',bpT:'2026-10-02',bpN:3}]`);imp([{code:'9001',buyDip:95}]);run('__B2=aiApplyTo(__P)');const t1=J('[S.watch[0].bpT,S.watch[0].bpN]');run('S.imports=[__B2]');await run('aiUndo(__B2.id)');T(t1.join()===TODAY+',0'&&J('[S.watch[0].bpT,S.watch[0].bpN]').join()==='2026-10-02,3','匯入重新算設定日；復原一起回到原本');run(`S.watch=[{c:'9001',sid:'S07'},{c:'9002',sid:'X'}]`);
{const P=imp([{code:'9002',why:'x'},{code:'9001',why:'x'}]);T(P[0].on===0&&!P[0].mergeB&&P[1].on===1&&P[1].w.sid==='X','沒有觀察買價的匯入照舊');}
run(`S.watch=[{c:'9001',sid:'X',d:'2026-11-01',bp:{lo:80},bpD:'2026-11-01'}]`);{const P=imp([{code:'9001',why:'新理由',waitFor:'等法說'}],'co');T(P[0].mergeW===1&&!P[0].mergeB,'先看公司的回覆：更新草稿');run('aiApplyTo(__P)');const w=J('S.watch[0]');T(w.draft.why==='新理由'&&w.wt==='等法說'&&w.bp.lo===80&&w.bpD==='2026-11-01','先看公司的回覆沒寫價位：原本的價位和設定日留著');}

// 匯入和原本的合併：沒給的留著；矛盾的拿掉舊的；預覽都寫出來
run(`S.watch=[{c:'9001',sid:'X',bp:{lo:80,hi:120},bpD:'2026-11-01'},{c:'9002',sid:'X',bp:{lo:45,hi:55},bpD:'2026-11-01'}]`);{const P=imp([{code:'9001',buyAbove:110},{code:'9002',buyDip:60}]);run('aiApplyTo(__P)');const w=J('S.watch');
 T(JSON.stringify(w.map(x=>x.bp))==='[{"lo":80,"hi":110},{"lo":60}]'&&P[0].info.some(t=>/「拉回到 80」會留著/.test(t))&&P[1].info.some(t=>/「站上 55」.*會拿掉/.test(t)),'匯入：只換有給的價位，其他留著；和新的矛盾才拿掉，預覽都有寫');}
run(`S.watch=[{c:'9001',sid:'X',bp:{lo:80},bpD:'2026-11-01'}]`);{const P=imp([{code:'9001',tag:'先跳過',why:'x',buyDip:70}],'co');T(P[0].on===1&&P[0].mergeW===1,'先看公司：已在名單的照樣更新，標籤是先跳過也一樣');}

// 收尾：記了買進就收起來；刪掉那筆買進會再出現；滿 30 天問一次
const buy=(c,dt,k='buy')=>run(`S.trades.push({id:'t'+S.trades.length,n:'${c}',dt:'${dt}',k:'${k}',ac:'a',q:'1',px:'1'})`),shown=()=>J('bpList().map(x=>x.w.c)').join();
run(`S.trades=[];S.watch=[{c:'9001',sid:'X',bp:{lo:90},bpD:'2026-11-11'}]`);form({bpLo:'91'});buy('9001',TODAY);run(`bpSave('9001','X')`);T(shown()==='9001'&&J('S.watch[0].bpN')===1,'同一天先買進再設定：照樣列');
buy('9002',TODAY);buy('9001',TODAY,'sell');T(shown()==='9001','別檔的買進、這檔的賣出都不算');
buy('9001',TODAY);run('wlAfter()');T(shown()===''&&E.wlToday.innerHTML===''&&/已經買進，觀察買價收起來了/.test(run('bpLine(S.watch[0])'))&&J('S.watch[0].bp.lo')===91&&JSON.stringify(J('bsBp(S,S.watch[0])'))==='{}'&&J('bpEntry(S.watch[0])').length===0,'設定之後記了買進：今日頁、上傳都不再列，資料留著');
run('S.trades.pop()');T(shown()==='9001','刪掉那筆買進：再出現');
buy('9001',TODAY);run(`bpSave('9001','X')`);T(shown()==='9001'&&J('S.watch[0].bpN')===2,'買進後按「重新設」存檔：重新開始');
run(`S.trades=[];S.watch=[{c:'9001',sid:'X',d:'2026-10-01',bp:{lo:90},bpD:'2026-11-06'},{c:'9002',sid:'X',d:'2026-11-06',wt:'等法說'}]`);buy('9001','2026-11-06');T(shown()==='9001,9002','舊資料（沒有設定日）：基準日當天的買進不算');buy('9001','2026-11-09');buy('9002','2026-11-09');T(shown()==='','舊資料：基準日之後有買進就收起來');
run(`S.trades=[];S.watch=[{c:'9001',sid:'X',bp:{lo:90},bpD:'2026-10-12',bpT:'2026-10-13',bpN:0},{c:'9002',sid:'X',bp:{lo:40},bpD:'2026-10-14',bpT:'2026-10-14',bpN:0}]`);run('wlAfter()');{const h=E.wlToday.innerHTML;T(/9001[^<]*<\/b> 設了 30 天，還要等嗎？/.test(h)&&(h.match(/還要等嗎/g)||[]).length===1,'滿 30 天才問、還沒滿的不問');}
run(`bpKeep('9001','X')`);run('wlAfter()');T(!/還要等嗎/.test(E.wlToday.innerHTML)&&J('S.watch[0].bpT')===TODAY&&J('S.watch[0].bpD')==='2026-10-12'&&J('S.watch.length')===2,'按留著：價位和換算的基準日不變，重新算 30 天');
run('S.trades=[]');

// 五、轉成規劃、上傳
run(`S.watch=[{c:'9001',sid:'X',d:TODAY,bp:{lo:90,ma:'m60'},bpD:TODAY,wt:'等營收',draft:{why:'a',entry:[{t:'站上月線',chk:''}]}}];S.strategies[0].on=1;S.theses=[]`);
{const sid=run('S.strategies[0].id');run(`wlPlanGo('9001','X','${sid}')`);const t=J('S.theses[0]');T(t&&t.entry.length===2&&t.entry[1].t==='觀察買價：拉回到 90、或 站上季線 105'&&t.entry[1].chk==='等營收'&&J('S.watch').length===0,'轉成規劃：觀察買價帶進進場訊號');}
run(`S.theses=[];S.watch=[{c:'9001',sid:'X',bp:{lo:90,ma:'m60'},bpD:'2026-11-01',wt:'營收 30 億元以上。'},{c:'9002',sid:'X'}]`);
{const H=JSON.parse(run('bsBuild(S,()=>"").hold'));T(JSON.stringify(H.watch)===JSON.stringify([{code:'9001',name:'',sid:'X',lo:90,ma:'m60',wt:'營收 30 億元以上',d:'2026-11-01'},{code:'9002',name:'',sid:'X'}]),'上傳：價位和等什麼事；沒設的和以前一樣');}
{const q=t=>{ctx.__t=t;return run('bsWait(__t,[88])')},X='（有股數或金額，看 App）';T(q('等外資買超 1,000 張')==='等外資買超 1,000 張'&&q('營收超過 30 萬。')==='營收超過 30 萬'&&q('等賣掉 3 張再買')===X&&q('營收轉正，我成本 88 元')===X&&q('回到 88 再說')===X&&q('')==='','上傳「在等什麼事」：市場數字完整保留；有自己的張數、成本、買進價就整句換成提示，不會只剩半句');}
console.log(bad?`\n${bad} 項失敗`:'\n全部通過');process.exit(bad?1:0);
