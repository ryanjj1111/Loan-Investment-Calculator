// 期貨（F4）：AI 匯入格式（期貨交易、資金移轉、對帳）、問 AI 的期貨摘要、晨報同步的期貨一行
// 「投資帳本 v1」多一個最外層欄位 futures：{trades:[…], transfers:[…], check:{…}|[…]}，格式說明在 FUT_AI_FMT
// 沒有期貨資料時，問 AI 和晨報同步的內容和沒有這個檔案時相同。
// 依賴 fut-engine.js、fut-ui.js（futMk）、ai-import.js（aiNum、aiDate）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

const FUT_AI_FMT=`期貨（有期貨交易、資金移轉或要對帳才寫；沒有就不要寫 futures）：
"futures":{
 "trades":[{"date":"YYYY-MM-DD","type":"open（開倉）|close（平倉）|roll（轉倉）","product":"TMF（微台）|MTX（小台）|TX（大台）","month":"YYYYMM（契約月份）","side":"long|short","qty":口數,"price":成交價（開倉、平倉）,"month2":"轉倉的遠月 YYYYMM","spread":轉倉價差單成交價（遠月 − 近月，可以是負的）,"fee":手續費（元，沒有就不寫，App 依設定估）,"tax":期交稅（元，沒有就不寫）,"account":"帳戶名稱（只有一個帳戶可以不寫）"}],
 "transfers":[{"date":"YYYY-MM-DD","amount":金額（元；轉進期貨帳戶是正的，轉出是負的）,"from":"passive（被動交割戶）|active（主動交割戶）|external（追蹤範圍以外，算入金／出金）","account":"…"}],
 "check":{"date":"YYYY-MM-DD","account":"…","equity":期貨商 App 的權益數（元，含未實現）,"positions":[{"product":"TMF","month":"YYYYMM","side":"long|short","qty":口數}]}
}
規則：轉倉只填價差單成交價（spread），不要拆成兩筆；期貨的數字不要放進 trades（trades 只放股票）。`;

// 複製給 AI 的期貨格式（每天記期貨交易時，連同「投資帳本 v1」一起給 AI）
window.futAiCopy=()=>{const tx='請用「投資帳本 v1」格式輸出（放在 ```json 區塊，最外層 {"format":"投資帳本 v1", …}）。\n'+FUT_AI_FMT,ok=()=>toast('已複製期貨的 AI 匯入格式',0),fb=()=>{const e=document.createElement('textarea');e.value=tx;document.body.appendChild(e);e.select();try{document.execCommand('copy');ok()}catch(x){toast('複製失敗',1)}e.remove()};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(tx).then(ok,fb);else fb()};
const FAI_K={open:'open','開倉':'open','新倉':'open',buy:'open',close:'close','平倉':'close',sell:'close',roll:'roll','轉倉':'roll'};
const FAI_P={TMF:'TMF','微台':'TMF','微型台指':'TMF',MTX:'MTX','小台':'MTX','小型台指':'MTX',MXF:'MTX',TX:'TX','大台':'TX','台指期':'TX',TXF:'TX'};
const FAI_SD={long:1,'多':1,'多單':1,buy:1,short:-1,'空':-1,'空單':-1,sell:-1};
const FAI_SRC={passive:'p','被動':'p','被動交割戶':'p',p:'p',active:'a','主動':'a','主動交割戶':'a',a:'a',external:'ext',bank:'ext','外部':'ext','銀行':'ext',ext:'ext'};
const faiYm=v=>{const m=String(v??'').trim().match(/^(\d{4})[-/.年]?\s*(\d{1,2})月?$/);return m&&+m[2]>=1&&+m[2]<=12?m[1]+m[2].padStart(2,'0'):null};
const faiD=v=>typeof aiDate=='function'?aiDate(v):(/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?String(v):null);
const faiN=v=>typeof aiNum=='function'?aiNum(v):(v==null||v===''||isNaN(+v)?null:+v);
// 帳戶：名稱或代號；沒寫時，只有一個（逐筆）帳戶就用它；完全沒有帳戶時匯入會建一個
function faiAcct(name,needLedger){const A=(S.fut&&S.fut.accts)||[],n=String(name??'').trim();
 if(n){const a=A.find(x=>x.name==n||x.id==n);return a?{a}:{err:`找不到期貨帳戶「${n}」`}}
 const L=needLedger?A.filter(x=>x.mode!='snap'):A;if(!A.length)return{a:null,auto:1};if(L.length==1)return{a:L[0]};if(!L.length)return{err:'只有快照帳戶：快照模式不記交易，到「📈 期貨 → 設定」照券商畫面更新'};return{err:'有好幾個期貨帳戶，要寫 account'}}

// 解析：回傳 {it:[預覽項目], meta}；項目 {kind:'tr'|'fl'|'ck', x, err, warn, info, on, tg}
function futAiPlan(jf){const out=[];if(jf==null)return out;if(typeof jf!='object'||Array.isArray(jf)){out.push({kind:'tr',x:{},err:['futures 要是 { trades:[…], transfers:[…], check:{…} }'],warn:[],info:[],on:0,tg:3});return out}
 const has=(S.fut&&S.fut.trades)||[],hasF=(S.fut&&S.fut.flows)||[],M=typeof futMk=='function'?futMk(S):{};
 (Array.isArray(jf.trades)?jf.trades:[]).forEach((o,i)=>{const it={kind:'tr',err:[],warn:[],info:[],on:1,tg:1},lb=`期貨交易第 ${i+1} 筆`;out.push(it);
  const k=FAI_K[String(o.type??o.k??'').trim().toLowerCase()]||FAI_K[String(o.type??o.k??'').trim()],p=FAI_P[String(o.product??o.prod??'TMF').trim().toUpperCase()]||FAI_P[String(o.product??o.prod??'').trim()],ym=faiYm(o.month??o.ym),dt=faiD(o.date??o.dt),q=faiN(o.qty??o.q),sd=FAI_SD[String(o.side??'long').trim().toLowerCase()]||FAI_SD[String(o.side??'').trim()];
  if(!dt)it.err.push(`${lb}：date 要是 YYYY-MM-DD`);if(!k)it.err.push(`${lb}：type 要是 open、close 或 roll`);if(!p)it.err.push(`${lb}：product 要是 TMF、MTX 或 TX`);if(!ym)it.err.push(`${lb}：month 要是契約月份 YYYYMM`);if(!sd)it.err.push(`${lb}：side 要是 long 或 short`);
  if(!(q>0)||Math.round(q)!=q)it.err.push(`${lb}：qty 要是正整數口數`);
  const px=faiN(o.price??o.px),ym2=faiYm(o.month2??o.ym2),spr=faiN(o.spread??o.spr);
  if(k&&k!='roll'&&!(px>0))it.err.push(`${lb}：price 要填成交價`);if(k=='roll'){if(!ym2)it.err.push(`${lb}：轉倉要填 month2（遠月）`);else if(ym&&ym2<=ym)it.err.push(`${lb}：month2 要比 month 晚`);if(spr==null)it.err.push(`${lb}：轉倉要填 spread（價差單成交價）`)}
  const ac=faiAcct(o.account??o.acct,1);if(ac.err)it.err.push(`${lb}：${ac.err}`);if(ac.auto)it.info.push('還沒有期貨帳戶：匯入時會建一個「期貨帳戶」（逐筆）');
  it.x={dt,acct:ac.a?ac.a.id:'',k,prod:p,ym,side:sd,q,note:String(o.note||'').slice(0,80)};if(k!='roll')it.x.px=px;else{it.x.ym2=ym2;it.x.spr=spr}
  const fe=faiN(o.fee),tx=faiN(o.tax);if(fe!=null)it.x.fee=fe;if(tx!=null)it.x.tax=tx;
  if(it.err.length)return;
  if(dt>TODAY)it.warn.push('日期在今天之後');
  if(has.some(z=>z.dt==dt&&z.k==k&&String(z.ym)==ym&&+z.q==q&&(k=='roll'?+z.spr==spr:+z.px==px)&&(z.acct||'')==it.x.acct)){it.dup=1;it.on=0;it.warn.push('可能重複：同一天已經有一樣的期貨交易，預設不匯入')}
  if(k!='roll'&&typeof futMark=='function'&&S.fut){const mk=futMark(S,ym,dt,M);if(mk&&mk.src!='est'&&mk.d&&Math.abs(Date.parse(dt)-Date.parse(mk.d))<=5*864e5&&Math.abs(px/mk.v-1)>0.1)it.warn.push(`成交價和 ${mk.d} 的價格 ${Math.round(mk.v)} 差超過 10%，確認有沒有打錯`)}
  if(k=='close'&&S.fut&&typeof futBook=='function'&&ac.a){const B=futBook(S,ac.a,dt),h=B.pos.filter(o2=>o2.prod==p&&o2.ym==ym&&o2.side==sd).reduce((t,o2)=>t+o2.q,0);if(q>h+out.filter(z=>z!==it&&z.kind=='tr'&&z.x&&z.x.k=='open'&&z.x.ym==ym&&z.x.dt<=dt).reduce((t,z)=>t+(z.x.q||0),0))it.warn.push(`平倉 ${q} 口，但 ${dt} 只持有 ${h} 口`)}});
 (Array.isArray(jf.transfers)?jf.transfers:Array.isArray(jf.flows)?jf.flows:[]).forEach((o,i)=>{const it={kind:'fl',err:[],warn:[],info:[],on:1,tg:1},lb=`期貨資金移轉第 ${i+1} 筆`;out.push(it);
  const dt=faiD(o.date??o.dt),v=faiN(o.amount??o.amt),src=FAI_SRC[String(o.from??o.src??'passive').trim().toLowerCase()]||FAI_SRC[String(o.from??o.src??'').trim()];
  if(!dt)it.err.push(`${lb}：date 要是 YYYY-MM-DD`);if(v==null||v==0)it.err.push(`${lb}：amount 要填金額（元，轉進正、轉出負）`);if(!src)it.err.push(`${lb}：from 要是 passive、active 或 external`);
  const ac=faiAcct(o.account??o.acct,0);if(ac.err)it.err.push(`${lb}：${ac.err}`);if(ac.auto)it.info.push('還沒有期貨帳戶：匯入時會建一個「期貨帳戶」（逐筆）');
  it.x={dt,acct:ac.a?ac.a.id:'',amt:v,src,note:String(o.note||'').slice(0,80)};if(it.err.length)return;
  if(Math.abs(v)<1000)it.warn.push('金額小於 1,000 元：單位是元，不是萬');
  if(hasF.some(z=>z.dt==dt&&+z.amt==v&&(z.acct||'')==it.x.acct)){it.dup=1;it.on=0;it.warn.push('可能重複：同一天已經有同金額的移轉，預設不匯入')}
  if(src=='ext')it.info.push('追蹤範圍以外：算入金／出金');else if(typeof futCashSame=='function'&&futCashSame(S,dt,src))it.warn.push('和填交割戶餘額同一天：當成填的是轉錢前，會另外扣掉；填的如果是轉錢後，匯入後重填一次餘額')});
 const CK=jf.check==null?[]:Array.isArray(jf.check)?jf.check:[jf.check];
 CK.forEach((o,i)=>{const it={kind:'ck',err:[],warn:[],info:[],on:1,tg:3},lb=`期貨對帳第 ${i+1} 筆`;out.push(it);
  const dt=faiD(o.date??o.dt)||TODAY,eq=faiN(o.equity??o.eq),ac=faiAcct(o.account??o.acct,0);
  if(eq==null)it.err.push(`${lb}：equity 要填期貨商的權益數（元）`);if(ac.err)it.err.push(`${lb}：${ac.err}`);if(ac.auto)it.err.push(`${lb}：還沒有期貨帳戶，先記交易或在期貨設定建帳戶`);
  const pos=(Array.isArray(o.positions)?o.positions:[]).map(z=>({prod:FAI_P[String(z.product??z.prod??'TMF').trim().toUpperCase()]||FAI_P[String(z.product??'').trim()]||'TMF',ym:faiYm(z.month??z.ym),side:FAI_SD[String(z.side??'long').trim().toLowerCase()]||FAI_SD[String(z.side??'').trim()]||1,q:faiN(z.qty??z.q)})).filter(z=>z.ym&&z.q>0);
  it.x={dt,acct:ac.a?ac.a.id:'',eq,pos,hasPos:Array.isArray(o.positions)}});
 return out}

// 對帳：先套用這次勾選的期貨交易與移轉，再比權益與部位
function futAiCkCalc(P,it){const S0=S;let r=null;try{S=clone(S0);futAiApplyTo(P,null,1);const a=(S.fut.accts||[]).find(z=>z.id==it.x.acct);if(!a)return null;const M=futMk(S),c=futRecCmp(S,a.id,it.x.dt,it.x.eq,M),z=futAcctAt(S,a,it.x.dt,M);
  const G=pp=>{const o={};for(const p of pp){const k=p.prod+'|'+p.ym+'|'+p.side;o[k]=(o[k]||0)+p.q}return o},app=G(z.pos),bk=G(it.x.pos),keys=[...new Set(Object.keys(app).concat(Object.keys(bk)))].sort();
  r={c,mode:a.mode=='snap'?'snap':'ledger',rows:keys.map(k=>{const[p,ym,sd]=k.split('|');return{lb:`${(FUT_P[p]||{}).n||p} ${futYm(ym)} ${+sd<0?'空':'多'}`,app:app[k]||0,bk:bk[k]||0}})}}finally{S=S0}return r}
const faiLb=x=>x.k=='roll'?`轉倉 ${(FUT_P[x.prod]||{}).n} ${futYm(x.ym)} → ${futYm(x.ym2)}　${x.side<0?'空':'多'} ${x.q} 口　價差 ${x.spr}`:`${x.k=='open'?'開倉':'平倉'} ${(FUT_P[x.prod]||{}).n} ${futYm(x.ym)}　${x.side<0?'空':'多'} ${x.q} 口 @ ${x.px}`;
function futAiHtml(P){if(!P.fu||!P.fu.length)return'';const msgs=it=>typeof aiMsgs=='function'?aiMsgs(it):'',tg=it=>typeof aiTg=='function'?aiTg(it):'',ck=(i,it)=>typeof aiCk=='function'?aiCk('f'+i,it):'';
 return`<div class=sub>期貨（${P.fu.length}）</div>`+P.fu.map((it,i)=>{const x=it.x||{};let body='';
  if(it.kind=='tr')body=`<b>${esc(x.dt||'?')} ${esc(x.k?faiLb(x):'?')}</b>${tg(it)}${x.k&&!it.err.length?`<div class=h>${(()=>{const c=futCost(S.fut?S:{fut:{set:{}}},x,x.px||0,(x.px||0)+(x.spr||0));return`手續費 ${R(c.fee)}・期交稅 ${R(c.tax)} 元${x.fee==null?'（手續費依設定估）':''}`})()}${(S.fut&&(S.fut.accts||[]).length>1)?'｜'+esc(futAcctN(x.acct)):''}</div>`:''}`;
  else if(it.kind=='fl')body=`<b>${esc(x.dt||'?')} 資金移轉 ${x.amt>0?'轉進':'轉出'} ${x.amt!=null?W2(Math.abs(x.amt))+' 萬':'?'}</b>${tg(it)}<div class=h>${{p:'被動交割戶',a:'主動交割戶',ext:'追蹤範圍以外'}[x.src]||''}</div>`;
  else{const r=!it.err.length?futAiCkCalc(P,it):null;body=`<b>${esc(x.dt)} 期貨對帳：券商權益 ${x.eq!=null?W2(x.eq)+' 萬':'?'}</b>${tg(it)}`+(r?(r.mode=='snap'?'<div class=h>快照帳戶：匯入後權益更新成這個數字'+(x.hasPos?'、部位照這份':'')+'</div>':r.c&&r.c.diff!=null?(r.c.ok?'<div class=ok>✓ 權益和 App 估算對得上（已套用這次的期貨交易）</div>':`<div class=wn>權益差 ${(r.c.diff>=0?'+':'')+R(r.c.diff)} 元（券商 − App，已套用這次的期貨交易）：先找有沒有漏記；找不到原因可以到「📈 期貨 → 詳情 → 月結對帳」記一筆調整</div>`):'')+(r.rows.length&&x.hasPos?`<div class=w><table class=stt><thead><tr><th>部位</th><th>App</th><th>券商</th></tr></thead><tbody>${r.rows.map(z=>`<tr class="${z.app!=z.bk?'bad':''}"><td>${esc(z.lb)}</td><td>${z.app}</td><td>${z.bk}</td></tr>`).join('')}</tbody></table></div>`:''):'')}
  return`<label class="aii ${it.err.length?'aie':''} ${it.dup?'aid':''}">${ck(i,it)}<div>${body}${msgs(it)}</div></label>`}).join('')}

// 寫入：期貨交易、移轉、對帳（B＝批次紀錄；dry＝只在副本上試算，不記批次）
function futAiApplyTo(P,B,dry){const L=(P.fu||[]).filter(it=>it.on&&!it.err.length);if(!L.length)return;
 if(!S.fut){S.fut=futDef();if(B)B.fuNew=1}if(S.fut.on!==true){S.fut.on=true;if(B&&!B.fuNew)B.fuOn=1}
 if(!(S.fut.accts||[]).length&&L.some(it=>it.kind!='ck')){S.fut.accts=[futAcctDef('f1','期貨帳戶')];if(B)B.fuAcct='f1'}
 const def=()=>{const A=S.fut.accts.filter(a=>a.mode!='snap');return(A[0]||S.fut.accts[0]).id},bid=B?B.id:'dry';
 for(const it of L){if(it.kind=='tr'){const x=Object.assign({id:futNewId(S.fut.trades,'x')},it.x,{acct:it.x.acct||def(),src:'ai',batch:bid});S.fut.trades.push(x);if(B)(B.fu=B.fu||[]).push('x:'+x.id)}
  else if(it.kind=='fl'){const x=Object.assign({id:futNewId(S.fut.flows,'f')},it.x,{acct:it.x.acct||def(),by:'ai',batch:bid});S.fut.flows.push(x);futCashXo(S,x,!!futCashSame(S,x.dt,x.src));if(B)(B.fu=B.fu||[]).push('f:'+x.id)}}
 if(dry)return;
 const M=futMk(S);S.fut.rec=S.fut.rec||[];
 for(const it of L){if(it.kind!='ck')continue;const a=S.fut.accts.find(z=>z.id==it.x.acct);if(!a)continue;const c=futRecCmp(S,a.id,it.x.dt,it.x.eq,M);
  if(a.mode=='snap'){if(B)(B.fuSnap=B.fuSnap||[]).push({id:a.id,o:JSON.stringify({eq:a.eq,eqD:a.eqD,pos:a.pos})});a.eq=it.x.eq;a.eqD=it.x.dt;if(it.x.hasPos)a.pos=it.x.pos.map(p=>({prod:p.prod,ym:p.ym,side:p.side,q:p.q,avg:''}))}
  const r={id:futNewId(S.fut.rec,'r'),dt:it.x.dt,acct:a.id,eq:it.x.eq,est:c?c.est:null,mode:a.mode=='snap'?'snap':'ledger',src:'ai',batch:bid};S.fut.rec.push(r);if(B)(B.fu=B.fu||[]).push('r:'+r.id)}}
// 整批復原
function futAiUndo(B){if(!S.fut)return;const ids=new Set(B.fu||[]);
 S.fut.trades=(S.fut.trades||[]).filter(x=>!ids.has('x:'+x.id));for(const x of S.fut.flows||[])if(ids.has('f:'+x.id))futCashXoDel(S,x.id);S.fut.flows=(S.fut.flows||[]).filter(x=>!ids.has('f:'+x.id));S.fut.rec=(S.fut.rec||[]).filter(x=>!ids.has('r:'+x.id));
 for(const z of (B.fuSnap||[]).slice().reverse()){const a=S.fut.accts.find(x=>x.id==z.id);if(a)Object.assign(a,JSON.parse(z.o))}
 if(B.fuNew&&!S.fut.trades.length&&!S.fut.flows.length&&!(S.fut.rec||[]).length)delete S.fut;else{if(B.fuAcct&&!S.fut.trades.some(x=>x.acct==B.fuAcct)&&!S.fut.flows.some(x=>x.acct==B.fuAcct)){const i=S.fut.accts.findIndex(a=>a.id==B.fuAcct);if(i>=0)S.fut.accts.splice(i,1)}if(B.fuOn)S.fut.on=false}}

// ---------- 問 AI：期貨摘要（只有口數、倍數、比例；不附金額）
function futAiSum(){if(typeof futOn!='function'||!futOn(S)||typeof futCtx!='function')return'';const C=futCtx();if(!C||!C.F||!C.F.pos.length)return'';const F=C.F,G={};
 for(const o of F.pos){const k=o.prod+'|'+o.ym+'|'+o.side;(G[k]||(G[k]={prod:o.prod,ym:o.ym,side:o.side,q:0})).q+=o.q}
 const pos=Object.values(G).map(g=>`${(FUT_P[g.prod]||{}).n} ${futYm(g.ym)} ${g.side<0?'空':'多'} ${g.q} 口（${futExp(g.ym)} 結算）`).join('、'),L=C.L||{},f=v=>v!=null?v.toFixed(2)+' 倍':'—';
 const mg=typeof futMg=='function'?futMg(S,F):null,cl=mg&&F.ex>0?futCall(F.eq,F.ex,mg.im,mg.mm):null;
 return`【期貨部位】${pos}。曝險倍數：期貨組合 ${f(L.fut)}、被動部位 ${f(L.pas)}、台股全部 ${f(L.tw)}、全帳戶 ${f(L.all)}；期貨權益占曝險 ${F.ex?(F.eq/Math.abs(F.ex)*100).toFixed(0)+'%':'—'}${cl&&cl.call!=null?`；大盤再跌 ${(cl.call*100).toFixed(1)}% 會被追繳`:''}。期貨用加權指數期貨，看大盤時把曝險算進被動部位。`}

// ---------- 晨報同步：期貨一行（只放口數、期貨組合倍數、離追繳 %），寫進 brief/holdings.json 的 fut
function futBrief(){const s=futAiSum();if(!s)return null;const C=futCtx(),F=C.F,mg=typeof futMg=='function'?futMg(S,F):null,cl=mg&&F.ex>0?futCall(F.eq,F.ex,mg.im,mg.mm):null;
 const n=p=>F.pos.filter(o=>o.prod==p).reduce((t,o)=>t+o.side*o.q,0),q=Object.keys(FUT_P).map(p=>({p,v:n(p)})).filter(z=>z.v);
 const lev=C.L&&C.L.fut!=null?Math.round(C.L.fut*100)/100:null,call=cl&&cl.call!=null?Math.round(cl.call*1000)/10:null;
 return{d:TODAY,pos:q.map(z=>({prod:z.p,n:(FUT_P[z.p]||{}).n,q:z.v})),lev,call,line:`📈 期貨：${q.map(z=>`${(FUT_P[z.p]||{}).n}${z.v>0?'多':'空'} ${Math.abs(z.v)} 口`).join('、')}｜期貨組合 ${lev!=null?lev.toFixed(2):'—'} 倍｜離追繳 ${call!=null?call.toFixed(1)+'%':'—'}`}}
