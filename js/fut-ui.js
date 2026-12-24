// 期貨（F1，2026-12-16；2026-12-24 簡化流程）：台股那一格的「📈 期貨」區塊、試算、記一筆、設定、詳情、四種倍數與提醒
// 規格：專案文件〈規劃_微台取代0050〉第五～七節。App 只量測、試算、提醒，不擋任何操作；限制都是自己設、可關的提醒。
// 依賴 ui.js（$、esc、save、toast、W2、R、num、TODAY）、asset-ui.js（fold、asOvOpen、asClose、asCalc、asSum、asCash、asRows、asM、asC）、engine.js（settle、curEff）、fut-engine.js、prices.js（pxGet）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

let FUTMK=null,futMkBusy=0,FUTE=null;
async function futMkLoad(){if(futMkBusy||(FUTMK&&Date.now()-FUTMK._t<18e5))return;futMkBusy=1;try{const j=await pxGet('mkt/tw.json');if(j){j._t=Date.now();FUTMK=j;if(typeof asCalc=='function')asCalc();if($('fcYw')&&$('asOv')&&$('asOv').style.display!='none')futCalc(FC)}}catch(e){}finally{futMkBusy=0}}
const futPx=v=>v==null||!isFinite(v)?'—':Math.round(v).toLocaleString();
const futX=v=>v==null||!isFinite(v)?'—':v.toFixed(2)+' 倍';
const futSrcN={avg:'沒有價格，暫用均價',m:'手填',st:'結算價',tx:'台指期近月結算價',ix:'加權指數收盤暫代',est:'依基準 ETF 換算'};
const futAcctN=(id)=>{const a=(S.fut.accts||[]).find(x=>x.id==id);return a?(a.name||a.id):id};

// 目前的狀態：期貨、準備金、四種倍數需要的數字（元）
function futCtx(){const F=futAt(S,TODAY,futMk(S));if(!F)return null;const z=asSum(S),CS=asCash(),cashP=CS.v!=null?Math.max(0,(CS.p||0)*1e4):0,cashA=CS.v!=null?Math.max(0,(CS.a||0)*1e4):0;
 const rows=asRows(S),mvOf=c=>{const r=rows.find(x=>x.open&&x.c==cU(c));return r&&r.mv?r.mv:0},RV=futResv(S,CS.v!=null?cashP:null,mvOf);
 let rem=0;try{const r=settle(S,curEff());if(r)rem=r.rem}catch(e){}
 const X={pMv:z.p.mv,aMv:z.a.mv,cashP,cashA,rem,eq:F.eq,ex:F.ex,resv:RV.t};return{F,X,RV,L:futLevs(X),cashKnown:CS.v!=null}}
// 保證金（元）：設定有填用設定（微台每口，小台、大台依每點金額換算），沒填用期交所公告
const futMg=(S,F)=>futMgOf(S,F.pos,futMk(S));
// 明天要做的事用（asset-ui.js 的 asTmr 呼叫）
function futTmr(){if(!futOn(S))return null;const C=futCtx();if(!C)return null;const M=futMk(S),hol=typeof HOL!='undefined'&&HOL?HOL.tw:[];let seen='';try{seen=ls('lcfmg')||''}catch(e){}
 const R=futTodo(S,{F:C.F,L:C.L,hol,seenMg:seen},TODAY,M),st=S.fut.set||{},sc=FUT_SC[st.main]?st.main:'fut',mg=futMg(S,C.F),cl=C.F.ex>0?futCall(C.F.eq,C.F.ex,mg&&mg.im,mg&&mg.mm):null;
 try{const H=typeof asHeatCap=='function'?asHeatCap(S):null,tn=H&&H.L?futTierNow(S,H.L.used):null;if(tn&&tn.act&&C.F.pos.length)R.watch.unshift({k:'tier',t:`信貸虧損上限已用 ${H.L.used.toFixed(0)}%（到 ${tn.th}% 那一段）：期貨照你設的「${FUT_TIER[tn.act]}」`})}catch(e){}
 R.line=C.F.pos.length?`期貨：${FUT_SC[sc]} ${futX(C.L[sc])}${C.F.ex>0?`｜權益占曝險 ${(C.F.eq/C.F.ex*100).toFixed(0)}%`:''}${cl?`｜離追繳 ${(-cl.call*100).toFixed(0)}%`:''}`:'';return R}
// 下一次轉倉：持有中最近到期的月份
function futNextRoll(F){const L=[...new Set(F.pos.map(o=>o.ym))].map(ym=>({ym,exp:futExp(ym)})).filter(o=>o.exp).sort((a,b)=>a.exp<b.exp?-1:1);return L[0]||null}

// ---------- 區塊：平常只看部位、離追繳、轉倉；其他收在「進階」
const futHol=()=>typeof HOL!='undefined'&&HOL?HOL.tw||[]:[];
const futMD=d=>d?String(d).slice(5).split('-').map(Number).join('/'):'';
const futEqT=()=>{const st=S.fut.set||{};return((num(st.eqLo)??35)+(num(st.eqHi)??65))/200};
let FUTADV=0;   // 「進階」開著時，重畫後維持打開
function futDraw(){const el=$('asFut');if(!el)return;el.style.display='';
 // 還沒有部位：只有一行，從試算開始
 if(!futHas(S)){const off=S.fut&&!futOn(S)&&Array.isArray(S.fut.accts)&&S.fut.accts.length;el.innerHTML=`<div class=asl style="margin:0;display:flex;justify-content:space-between;align-items:center;gap:8px"><span>📈 期貨 <span class=h>${off?'功能已關閉，資料還在':'微台、小台、大台'}</span></span><button onclick="futStart()">${off?'打開期貨':'🧮 試算要放多少錢'}</button></div>${futOn(S)?`<div class=h style="margin-top:4px">還沒有部位。已經下單了可以<button class=lk onclick="futTr()">直接記</button>，或到<button class=lk onclick="futSet()">設定</button></div>`:''}`;if(futOn(S))futMkLoad();return}futMkLoad();
 const C=futCtx();if(!C){el.innerHTML='';return}const{F,X,RV,L}=C,st=S.fut.set||{},sc=FUT_SC[st.main]?st.main:'fut',main=L[sc],tg=(S.fut.tgt||{})[sc];
 const mg=futMg(S,F),call=F.ex>0?futCall(F.eq,F.ex,mg&&mg.im,mg&&mg.mm):null,nr=futNextRoll(F),snapEst=F.accts.some(a=>a.eqSrc=='est'),rd=Math.max(1,num(st.roll)??5);
 const sum=`${F.pos.length?futPosTxt(F.pos)+'｜':''}曝險 ${W2(F.ex)} 萬｜權益 ${W2(F.eq)} 萬`;
 const r=F.ex>0?F.eq/F.ex:null,lo=num(st.eqLo)??35,hi=num(st.eqHi)??65,eqOn=+st.eqOn!==0;
 const bar=eqOn&&r!=null?`<div class=rkr><span>權益占曝險</span><span><b class="${r*100<lo?'bad':r*100>hi?'wn':''}">${(r*100).toFixed(0)}%</b> <span class=h>提醒範圍 ${lo}～${hi}%</span></span></div><div style="position:relative;height:8px;border-radius:4px;background:var(--line);margin:2px 0 6px"><div style="position:absolute;left:${Math.min(100,lo)}%;width:${Math.max(0,Math.min(100,hi)-Math.min(100,lo))}%;top:0;bottom:0;background:var(--okbg);border-radius:4px"></div><div style="position:absolute;left:0;width:${Math.max(0,Math.min(100,r*100))}%;top:3px;height:2px;background:var(--pri)"></div></div>`:'';
 const posL=F.pos.map(o=>`<div class=rkr><span>${esc((FUT_P[o.prod]||{}).n||o.prod)} ${esc(futYm(o.ym))}</span><span>${o.side>0?'多':'<b class=wn>空</b>'} ${o.q} 口${o.avg!=null?'｜均 '+futPx(o.avg):''}${o.mk?`｜現 ${futPx(o.mk.v)} <span class=h>${esc(futSrcN[o.mk.src]||'')} ${esc(String(o.mk.d||'').slice(5))}</span>`:'｜<span class=wn>沒有價格</span>'}</span></div>`).join('');
 const others=Object.keys(FUT_SC).filter(k=>k!=sc).map(k=>{const t=(S.fut.tgt||{})[k];return`<div class=rkr><span>${FUT_SC[k]}</span><span>${futX(L[k])}${t&&num(t.L)!=null?` <span class=h>目標 ${(+t.L).toFixed(2)}</span>`:''}</span></div>`}).join('');
 const warn=[];if(F.noEq.length)warn.push(`快照帳戶「${F.noEq.map(esc).join('、')}」還沒填權益`);if(F.miss.length)warn.push(`${F.miss.map(futYm).join('、')} 沒有價格，暫用均價算曝險（設定裡可以手填）`);if(F.warn.length)warn.push(F.warn.map(esc).join('、'));if(!C.cashKnown)warn.push('還沒填交割戶現金，被動、台股、全帳戶的倍數不含現金');
 if(F.src.includes('ix'))warn.push('沒有同月份的結算價，暫用加權指數收盤估');if(snapEst)warn.push('快照帳戶的權益用填了之後的價格變動估算');
 const band=tg&&num(tg.L)!=null&&num(tg.band)!=null&&main!=null&&Math.abs(main-tg.L)>tg.band?`<div class=wn>超出目標範圍：${FUT_SC[sc]} ${futX(main)}，目標 ${(+tg.L).toFixed(2)} ± ${(+tg.band).toFixed(2)}</div>`:'';
 const warnLine=tg&&num(tg.warn)!=null&&main!=null&&main>=tg.warn?`<div class=wn>到了你設的提醒線 ${(+tg.warn).toFixed(2)} 倍</div>`:'';
 // 記了部位、沒記轉進去的錢：權益會少一大截
 const noFl=F.pos.length&&F.accts.some(a=>a.mode!='snap'&&a.pos.length&&!(S.fut.flows||[]).some(f=>f.acct==a.id))?`<div class=wn>還沒記轉進期貨帳戶的錢，權益和離追繳會不準。<button onclick="futTr('flow')">記轉錢</button></div>`:'';
 el.innerHTML=fold('fut','📈 期貨'+tipI('曝險＝口數 × 價格 × 每點金額，也就是等於買了多少大盤。倍數＝曝險 ÷（期貨帳戶的錢＋留著備用的錢）。\n金額用期貨帳戶權益（帳戶裡實際有的錢，已算進資產與信貸的被動部位），風險用曝險。\nApp 只計算和提醒，不擋任何操作。其他倍數、大跌要補多少在「進階」。','期貨'),sum,`
  ${F.pos.length?`<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:4px 0 6px"><span class=h>${sc=='fut'?'這筆錢開幾倍':FUT_SC[sc]}</span><b style="font-size:24px">${futX(main)}</b></div>`:''}
  ${band}${warnLine}${noFl}
  <div class=rkr><span>部位</span><span>${F.pos.length?`<b>${futPosTxt(F.pos)}</b><br>曝險 ${W2(F.ex)} 萬｜未實現 <span class="${asC(F.un)}">${asM(F.un)}</span>`:'<span class=h>目前沒有部位</span>'}</span></div>
  <div class=rkr><span>期貨帳戶</span><span><b>${W2(Math.abs(F.eq)<50?0:F.eq)} 萬</b>${call&&call.call!=null?`｜大盤再跌 <b class="${call.call<0.1?'bad':call.call<0.2?'wn':''}">${Math.max(0,call.call*100).toFixed(0)}%</b> 會被追繳`:F.ex>0?'｜<span class=h>沒有保證金資料，算不出離追繳多遠</span>':''}</span></div>
  ${nr?`<div class=rkr><span>轉倉</span><span>${esc(futMD(nr.exp))} 結算${nr.exp<TODAY?' <b class=wn>已過結算日</b>':nr.exp==TODAY?' <b class=wn>今天結算</b>':`，${esc(futMD(futBack(nr.exp,rd,futHol())))} 起提醒`}</span></div>`:''}
  <div class=asbtn><button onclick="futTr()">＋記一筆</button><button onclick="futCalc()">🧮 試算</button></div>
  <details style="margin-top:8px" ${FUTADV?'open':''} ontoggle="FUTADV=this.open?1:0"><summary class=h>進階</summary>
  <div class=ast><div class=c><small>曝險</small><b>${W2(F.ex)} 萬</b><small>${F.long?'多 '+F.long+' 口':''}${F.short?' 空 '+F.short+' 口':''}</small></div>
  <div class=c><small>備用的錢</small><b>${W2(RV.t)} 萬</b><small>${RV.t?`現金 ${W2(RV.t1)}${RV.t2?`｜${esc((S.fut.resv.codes||[]).join('、'))} ${W2(RV.t2)}`:''}`:'沒有標記'}</small></div></div>
  ${bar}${posL}
  ${call?`<div class=rkr><span>離追繳／強制平倉</span><span>大盤 ${call.call!=null?(-call.call*100).toFixed(0)+'%':'—'}／${call.liq!=null?(-call.liq*100).toFixed(0)+'%':'—'} <span class=h>${mg?mg.src=='set'?'用你填的保證金':'期交所公告保證金':''}</span></span></div>`:''}
  ${others}
  ${F.ex>0?`<div class=sub>大跌時要補多少</div>${(()=>{const r0=futEqT(),R=[0.1,0.2,0.3,0.4].map(d=>futDrop(F,mg,d,r0));return`<table class=ftb><thead><tr><th scope=col style="width:16%">大盤</th><th scope=col style="width:22%">權益剩</th><th scope=col style="width:18%">占曝險</th><th scope=col style="width:22%">補到維持</th><th scope=col style="width:22%">補回 ${(r0*100).toFixed(0)}%</th></tr></thead><tbody>${R.map(x=>`<tr><th scope=row>−${(x.d*100).toFixed(0)}%</th><td class="${x.eq1<0?'bad':''}">${W2(x.eq1)} 萬</td><td>${x.r1!=null?(x.r1*100).toFixed(0)+'%':'—'}</td><td class="${x.call?'bad':''}">${x.toMm!=null?(x.toMm>0?W2(x.toMm)+' 萬':'不用'):'—'}</td><td>${x.toR>0?W2(x.toR)+' 萬':'不用'}</td></tr>`).join('')}</tbody></table><div class=h>備用的錢 ${W2(RV.t)} 萬${RV.t1?`（現金 ${W2(RV.t1)} 萬，當天就能轉）`:''}。保證金${mg?(mg.src=='set'?'用你填的':'用期交所公告'):'沒有資料，補到維持那欄不算'}。</div>`})()}`:''}
  <div class=asbtn><button onclick="futDet()">詳情與對帳</button><button onclick="futAdv()">四種倍數與提醒</button><button onclick="futSet()">設定</button></div></details>
  ${warn.length?`<div class=h style="margin-top:4px">${warn.join('；')}</div>`:''}`)}
// 部位一句話：多 2 口微台 2027/01
const futPosTxt=L=>L.map(o=>`${o.side>0?'多':'空'} ${o.q} 口${esc((FUT_P[o.prod]||{}).n||o.prod)} ${esc(futYm(o.ym))}`).join('、');

window.futStart=()=>{if(!futOn(S)){if(S.fut&&Array.isArray(S.fut.accts)&&S.fut.accts.length)S.fut.on=true;else{S.fut=futDef();S.fut.accts.push(futAcctDef('f1','期貨帳戶'))}save();if(typeof setWs=='function')setWs('as');if(typeof avSet=='function')avSet('tw');asCalc();if(futHas(S))return}futCalc()};
const futAcctSel=(v,on)=>{const A=(S.fut.accts||[]).filter(a=>on!='ftA'||a.mode!='snap');return A.length>1?`<label>帳戶<select id=${on}>${A.map(a=>`<option value="${esc(a.id)}" ${a.id==v?'selected':''}>${esc(a.name||a.id)}</option>`).join('')}</select></label>`:''};
const futV=id=>{const e=$(id);return e?e.value:''};
// 契約月份下拉（附結算日）；清單以外的月份（舊資料）也列出來
const futYmSel=(id,sel,min,js)=>{const L=[...new Set([...futMonths(TODAY),...(sel?[String(sel)]:[])])].filter(ym=>!min||ym>min).sort();return`<select id=${id}${js?` onchange="${js}"`:''}>${L.map(ym=>`<option value=${ym} ${ym==sel?'selected':''}>${esc(futYm(ym))}（${esc(futMD(futExp(ym)))} 結算）</option>`).join('')}</select>`};
const futNb=(id,ph,v,js)=>`<input id=${id} type=number step=any inputmode=decimal placeholder="${esc(ph)}" value="${esc(v??'')}"${js?` oninput="${js}"`:''}>`;
const futSrcSel=v=>`<select id=flS onchange="futPre()">${[['p',asAcL('p')+'交割戶'],['a',asAcL('a')+'交割戶'],['ext','追蹤範圍以外（銀行、其他帳戶）']].map(([k,l])=>`<option value=${k} ${k==(v||'p')?'selected':''}>${l}</option>`).join('')}</select>`;
const futFee2=`<label>手續費（元）${futNb('ftF','空白＝依設定估')}</label><label>期交稅（元）${futNb('ftT','空白＝0.002% 估')}</label><label style="grid-column:span 2">備註<input id=ftN></label>`;

// ---------- 試算：選幾口、幾倍 → 期貨帳戶要放多少、另外留多少備用（只算給你看，不會擋下單）
// 在一份複製的資料上模擬「記下來之後」：倍數、壓力虧損用畫面同一套程式算，所以和真的記了以後一樣
function futSim(o){const S0=S;try{S=JSON.parse(JSON.stringify(S0));const f=S.fut;f.accts.push({id:'_sim',name:'',mode:'ledger',eq:'',eqD:'',pos:[]});if(o.px)f.px=Object.assign({},f.px,{[o.ym]:{v:o.px,d:TODAY}});
  if(o.d)f.trades.push({id:'_s',dt:TODAY,acct:'_sim',k:'open',prod:o.prod,side:o.d>0?1:-1,ym:o.ym,q:Math.abs(o.d),px:o.px||o.v,fee:0,tax:0});if(o.move){const x={id:'_s',dt:TODAY,acct:'_sim',amt:o.move,src:'p'};f.flows.push(x);futCashXo(S,x,!!futCashSame(S,TODAY,'p'))}if(o.rest!=null)f.resv=Object.assign({codes:[]},f.resv,{cash:Math.round(o.rest)||''});
  return{C:futCtx(),H:typeof asHeatCap=='function'?asHeatCap(S):null}}catch(e){console.error(e);return null}finally{S=S0}}
let FC=null;
window.futCalc=o=>{let C=futCtx();if(!C)return futStart();futMkLoad();const M=futMk(S),pas=asAcL('p'),hol=futHol(),roll=Math.max(1,num(S.fut.set.roll)??5);o=o||{};
 if(num(o.px)>0&&o.ym){const Z0=futSim({ym:o.ym,px:num(o.px)});if(Z0&&Z0.C)C=Z0.C}const F=C.F;
 const h0=F.pos.find(p=>p.side>0&&(!o.prod||p.prod==o.prod)),prod=FUT_P[o.prod]?o.prod:(h0||{}).prod||'TMF',H=F.pos.filter(p=>p.prod==prod&&p.side>0),held=H.reduce((t,p)=>t+p.q,0);
 const hY=H.map(p=>p.ym).sort()[0],ym=o.ym||(hY&&futTd(TODAY,futExp(hY),hol)>roll?hY:futMonDef(S,TODAY,hol)),   // 快結算的月份不再加碼
  mk=futMark(S,ym,TODAY,M),pxU=num(o.px),v=pxU>0?pxU:mk?mk.v:null,tg=(S.fut.tgt||{}).fut;
 const n=Math.max(held?0:1,Math.min(200,Math.round(num(o.n)??(held||1)))),x=num(o.x)??(tg&&num(tg.L))??1,okX=x>=0.2&&x<=10,d=n-held;
 FC={prod,ym,px:pxU,n,x,held,P:null,more:o.more};const name=(FUT_P[prod]||{}).n,set=k=>`futCalc(Object.assign({},FC,{${k}}))`;
 const chip=(on,t,js)=>`<button class="${on?'on':''}" aria-pressed="${!!on}" onclick="${js}">${t}</button>`;
 let body='';
 if(!(v>0))body='<div class=wn style="margin-top:8px">沒有價格資料，先在下面「商品、月份、價格」填現在的點數。</div>';
 else if(!okX)body='<div class=wn style="margin-top:8px">倍數請填 0.2～10。</div>';
 else{const per=v*futMul(prod),hEx=H.reduce((t,p)=>t+(p.ex||0),0),ex=F.ex+d*(d<0&&held?hEx/held:per),mg=futMgOf(S,[...F.pos.filter(p=>!H.includes(p)),...(n?[{prod,q:n}]:[])],M);
  const rNow=F.ex>0?F.eq/F.ex:null,keep=!d&&rNow!=null&&rNow*100>=(num(S.fut.set.eqLo)??35)&&rNow*100<=(num(S.fut.set.eqHi)??65)&&F.eq<=ex/x+1000?1:0;
  const P=futPlan({keep,ex,x,eqT:futEqT(),im:mg&&mg.im,mm:mg&&mg.mm,eq:F.eq,cash:C.cashKnown?C.X.cashP:null,t2:C.RV.t2});FC.P=P;FC.d=d;FC.v=v;
  const sY=d<0&&hY?hY:ym,sM=sY==ym?mk:futMark(S,sY,TODAY,M),Z=futSim({prod,ym:sY,d,px:sY==ym?pxU:null,v:sY==ym?v:sM?sM.v:v,move:P.move,rest:P.rest}),H0=typeof asHeatCap=='function'?asHeatCap(S):null,L0=C.L,L1=Z&&Z.C?Z.C.L:{},pc=q=>(q*100).toFixed(0)+'%',w1=q=>(q/1e4).toFixed(1),al=C.X.rem>0?'all':'tw';
  const row=(a,b)=>`<div class=rkr><span>${a}</span><span>${b}</span></div>`,off=L1.fut!=null&&Math.abs(L1.fut-x)>0.05,chg=!tg||num(tg.L)!==x||Math.abs((num((S.fut.resv||{}).cash)||0)-P.rest)>=1000;
  if(ex<0)body='<div class=wn style="margin-top:8px">合計是空單，這一頁只算多單。</div>';
  else body=`<div class=ast style="margin-top:10px"><div class=c><small>${keep?'期貨帳戶現在有':'放進期貨帳戶'}</small><b style="font-size:20px">${w1(P.acct)} 萬</b><small>${keep?`占曝險 ${pc(rNow)}，夠用，不用轉`:Math.abs(F.eq)>=1000?`現在有 ${w1(F.eq)}，${P.move>=0?'再轉進':'可以轉回'} ${w1(Math.abs(P.move))} 萬`:mg?`至少要 ${w1(mg.im)} 萬才能下單`:''}</small></div>
   <div class=c><small>留在${pas}現金備用</small><b style="font-size:20px">${w1(P.rest)} 萬</b><small>${P.t2?`另有 ${esc((S.fut.resv.codes||[]).join('、'))} ${w1(P.t2)} 萬`:'大跌時補保證金用，不要拿去買股票'}</small></div></div>
   ${P.short==null?`<div class=wn style="margin-top:6px">還沒填${pas}交割戶現金，不知道夠不夠。</div>`:P.short>=1000?`<div class=wn style="margin-top:6px">${pas}現金 ${w1(C.X.cashP)} 萬不夠，還差 ${w1(P.short)} 萬。減少口數，或把倍數調高（風險也變高）。</div>`:`<div class=ok style="margin-top:6px">✓ ${pas}現金 ${w1(C.X.cashP)} 萬夠用</div>`}
   ${off?`<div class=wn style="margin-top:4px">照這樣放，實際會是 <b>${futX(L1.fut)}</b>：${L1.fut>x?`${pas}現金不夠留備用的錢`:C.RV.t2>P.t2+1000?`已經標記成備用的 ${esc((S.fut.resv.codes||[]).join('、'))}（${w1(C.RV.t2)} 萬）全部算在裡面`:'期貨帳戶的錢比需要的多'}。</div>`:''}
   ${P.low?`<div class=bad style="margin-top:4px">低於期交所原始保證金 ${w1(mg.im)} 萬，下不了單。</div>`:''}
   <div style="margin-top:8px">${row('等於買了多少大盤',w1(ex)+' 萬')}
   ${n||ex?row('大盤跌多少會被追繳',P.call!=null?`<b class="${P.call<0.1?'bad':P.call<0.2?'wn':''}">−${pc(Math.max(0,P.call))}</b>${P.spare>=1000?` <span class=h>備用的錢都補進去 −${pc(Math.min(1,P.callAll))}</span>`:''}`:'<span class=h>沒有保證金資料</span>'):''}
   ${row('大盤 −20% 時虧',w1(ex*0.2)+' 萬')}
   ${row(FUT_SC.pas.replace('被動',pas),`${futX(L0.pas)} → <b>${futX(L1.pas)}</b>`)}
   ${L1[al]!=null?row(FUT_SC[al],`${futX(L0[al])} → <b>${futX(L1[al])}</b>`):''}
   ${H0&&H0.tot!=null&&Z&&Z.H&&Z.H.tot!=null?row('信貸壓力虧損',`${W2(H0.tot)} → <b class="${Z.H.over?'bad':''}">${W2(Z.H.tot)}</b> 萬 <span class=h>剩下額度 ${W2(Z.H.cap)} 萬${Z.H.over?'，<span class=bad>超過</span>':''}</span>`):''}</div>
   ${d||Math.abs(P.move)>=1000?`<div class=sub>怎麼做</div><ol style="margin:4px 0 0;padding-left:20px;font-size:13px;line-height:1.7">${P.move>=1000?`<li>從${pas}交割戶轉 ${w1(P.move)} 萬到期貨帳戶</li>`:''}${d?`<li>${d>0?'買進':'賣出'} ${Math.abs(d)} 口${name}${d>0?' '+esc(futYm(ym)):''}（限價單）${d>0&&hY&&hY!=ym?` <span class=h>${esc(futYm(hY))} ${futExp(hY)<TODAY?'已經結算，記得先記平倉':'快結算了，買下一個月份'}</span>`:''}</li>`:''}${P.move<=-1000?`<li>從期貨帳戶轉回 ${w1(-P.move)} 萬</li>`:''}<li>做完回來按下面的按鈕，一次記好</li></ol>
   <div class=asbtn><button class=pri onclick="futGo()">做完了，記下來</button></div>`:ex>0&&chg&&!(P.short>=1000)?`<div class=asbtn><button class=pri onclick="futGo()">存成新的倍數</button></div>`:''}`}
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>🧮 期貨試算</b>${tipI('要準備的錢＝曝險 ÷ 倍數。1 倍＝每一塊曝險都有一塊錢在後面，和直接買 0050 的風險差不多；倍數越高，同樣的錢買越多，跌的時候也虧越多。\n放進期貨帳戶的錢最多是曝險的 '+(futEqT()*100).toFixed(0)+'%（提醒範圍的中間，設定可以改），其他留在交割戶備用，大跌時再補。\n只算給你看，不會下單，也不會擋下單。','期貨試算')}</div>
 <div class=h style="margin:6px 0 4px">總共幾口${name}${held?`（現在 ${held} 口）`:''}</div>
 <div class=asgs>${chip(0,'－',set('n:'+(n-1)))}<b style="min-width:64px;text-align:center;font-size:18px;align-self:center">${n} 口</b>${chip(0,'＋',set('n:'+(n+1)))}</div>
 <div class=h style="margin:10px 0 4px">這筆錢開幾倍</div>
 <div class=asgs style="align-items:center">${[1,1.2,1.5,2].map(k=>chip(Math.abs(x-k)<1e-9,k+' 倍',set('x:'+k))).join('')}<label class=h>其他 <input type=number step=0.1 inputmode=decimal value="${[1,1.2,1.5,2].includes(x)?'':esc(x)}" style="width:64px" onchange="futCalc(Object.assign({},FC,{x:this.value}))"></label></div>
 ${body}
 <details style="margin-top:10px" ${o.more||pxU>0||!(v>0)?'open':''}><summary class=h>商品、月份、價格${v>0?`：${name} ${esc(futYm(ym))}　${futPx(v)}（${pxU>0?'你填的':esc((mk.d?futMD(mk.d)+' ':'')+(futSrcN[mk.src]||''))}）`:''}</summary>
 <div class=g><label>商品<select onchange="futCalc({prod:this.value,x:FC.x,more:1})">${Object.keys(FUT_P).map(p=>`<option value=${p} ${p==prod?'selected':''}>${FUT_P[p].n}（每點 ${FUT_P[p].m} 元）</option>`).join('')}</select></label>
 <label>月份<span id=fcYw></span></label><label>用這個價格算（點）<input type=number step=any inputmode=decimal value="${esc(pxU??'')}" placeholder="${mk?futPx(mk.v):'例 20000'}" onchange="futCalc(Object.assign({},FC,{px:this.value,more:1}))"></label></div></details>`);
 const w=$('fcYw');if(w){w.innerHTML=futYmSel('fcY',ym);$('fcY').onchange=e=>futCalc(Object.assign({},FC,{ym:e.target.value,more:1}))}};
// 試算之後記下來：轉錢＋開倉（或平倉）＋備用的錢＋倍數，一次存好
const futLedA=()=>(S.fut.accts||[]).filter(a=>a.mode!='snap');
// 逐筆帳戶現在持有的部位（平倉、轉倉用）
function futHeld(){const A=futLedA(),L=[];for(const a of A)for(const o of futBook(S,a,TODAY).pos)L.push(Object.assign({acct:a.id,k:[a.id,o.prod,o.ym,o.side].join('|')},o));return L.sort((a,b)=>a.ym<b.ym?-1:a.ym>b.ym?1:0)}
const futHeldSel=(L,sel,js)=>`<select id=ftH ${js?`onchange="${js}"`:''}>${L.map(o=>`<option value="${esc(o.k)}" ${o.k==sel?'selected':''}>${futPosTxt([o])}${futLedA().length>1?'｜'+esc(futAcctN(o.acct)):''}</option>`).join('')}</select>`;
window.futGo=()=>{const c=FC;if(!c||!c.P)return;const A=futLedA(),P=c.P,d=c.d,HL=futHeld().filter(o=>o.prod==c.prod&&o.side>0),head=`<div class=ovh><button onclick="futCalc(FC)">‹</button><b>記下來</b></div>`,mv=futMv(P);
 if(!d&&!mv){futGoSave();return}
 if(!A.length||(d<0&&!HL.length)){asOvOpen(head+`<div class=h>這個帳戶是「快照」：下單後到設定照券商畫面更新部位和權益就好，不用逐筆記。</div><div class=asbtn><button class=pri onclick="futSet()">到設定更新</button></div>`);return}
 // 平倉：從最近的月份開始分，每個部位各填口數和成交價
 let left=-d;c.HL=d<0?HL.map(o=>{const q=Math.min(left,o.q);left-=q;return Object.assign({},o,{q0:q})}):[];
 asOvOpen(`${head}<div class=g><label>日期<input id=ftD type=date value="${TODAY}" max="${TODAY}" onchange="futPre()"></label>
 ${d>0?`<label>月份${futYmSel('ftY',c.ym)}</label><label>買進口數${futNb('ftQ','',d,'futGoMv()')}</label><label>成交價（點）${futNb('ftX','例 '+Math.round(c.v))}</label>`:''}
 ${c.HL.map((o,i)=>`<label>賣出 ${esc(futYm(o.ym))}${A.length>1?'｜'+esc(futAcctN(o.acct)):''}（持有 ${o.q} 口）${futNb('gQ'+i,'0',o.q0||'','futGoMv()')}</label><label>成交價（點）${futNb('gX'+i,o.q0?'':'沒賣就空著')}</label>`).join('')}
 <label>${P.move<0?`轉回${asAcL('p')}交割戶（萬）`:'轉進期貨帳戶（萬）'}${futNb('flV','沒有轉就填 0',mv,"this.dataset.me='1'")}</label>${futPreHtml('0')}</div>
 <details style="margin-top:6px"><summary class=h>其他欄位（可以不填）</summary><div class=g><label>${P.move<0?'轉到':'從哪裡轉'}${futSrcSel()}</label>${d>=0?futAcctSel(A[0].id,'ftA'):''}${d?futFee2:''}</div></details>
 <div class=h style="margin-top:6px">會一起把另外留的${asAcL('p')}現金標記成備用的錢，倍數目標設成 ${c.x} 倍。之後都可以在「進階 → 設定」改。</div>
 <div class=asbtn><button class=pri onclick="futGoSave()">儲存</button></div>`);futPre()};
const futMv=P=>Math.abs(P.move)<1000?0:(P.move<0?Math.floor:Math.ceil)(Math.abs(P.move)/1000)/10;
// 口數改了（只成交一部分）：要轉的錢跟著重算；自己改過金額就不動
window.futGoMv=()=>{const c=FC,e=$('flV');if(!c||!c.P||!e||e.dataset.me)return;const C=futCtx(),q=c.d>0?num(futV('ftQ'))||0:-c.HL.reduce((t,o,i)=>t+(num(futV('gQ'+i))||0),0);if(!C)return;
 const per=c.d?(c.P.ex-C.F.ex)/c.d:0,P=futPlan({ex:C.F.ex+q*per,x:c.x,eqT:futEqT(),eq:C.F.eq,t2:C.RV.t2});e.value=(P.move<0)==(c.P.move<0)?futMv(P):0};
// 轉錢那天剛好填過交割戶餘額：問填的是轉錢前還是轉錢後（def＝預設）
const futPreHtml=def=>`<label id=fpI style="grid-column:span 2;display:none"><span id=fpQ></span><select id=fpN><option value="">請選</option><option value=0 ${def==='0'?'selected':''}>轉錢前（App 幫我加減）</option><option value=1>轉錢後（已經含這筆）</option></select></label>`;
window.futPre=()=>{const e=$('fpI');if(!e)return'';const dt=futV('ftD')||futV('flD'),k=dt?futCashSame(S,dt,futV('flS')||'p'):'';e.style.display=k?'':'none';if(k)$('fpQ').innerText=`${asD(dt)} 填的${asAcL(k)}交割戶餘額，是轉錢前還是轉錢後？`;return k};
// 只有合計的舊現金資料分不出是哪個帳戶的錢
const futOldCash=src=>{const L=cashLast(S);return(src=='a'||src=='p')&&L&&L.old};
window.futGoSave=()=>{const c=FC,P=c.P,d=c.d,dt=$('ftD')?futV('ftD'):TODAY,f=S.fut,T=[],old=(f.tgt||{}).fut;if(!dt||dt>TODAY){toast('日期要填今天或之前',1);return}
 const fee=num(futV('ftF')),tax=num(futV('ftT')),note=futV('ftN');
 if(d>0){const q=num(futV('ftQ')),px=num(futV('ftX'));if(!(q>0)||q%1||!(px>0)){toast('請填口數（整數）和成交價',1);return}T.push({acct:futV('ftA')||futLedA()[0].id,k:'open',prod:c.prod,side:1,ym:futV('ftY'),q,px})}
 else if(d<0){for(let i=0;i<c.HL.length;i++){const o=c.HL[i],q=num(futV('gQ'+i))||0,px=num(futV('gX'+i));if(!q)continue;if(q<0||q%1||!(px>0)){toast(`請填 ${futYm(o.ym)} 的口數（整數）和成交價`,1);return}if(q>o.q){toast(`${futYm(o.ym)} 只有 ${o.q} 口`,1);return}T.push({acct:o.acct,k:'close',prod:o.prod,side:o.side,ym:o.ym,q,px})}if(!T.length){toast('請填賣出的口數和成交價',1);return}}
 const w=num(futV('flV'))??0;if(w<0){toast('轉錢的金額要填 0 以上',1);return}const amt=Math.round(w*1e4),src=futV('flS')||'p',C=futCtx(),pre=amt?futPre():'';
 if(amt&&futOldCash(src)){toast('先把主動、被動的現金分開填一次，再記轉錢',1);return}if(pre&&futV('fpN')===''){toast('請選填的餘額是轉錢前還是轉錢後',1);return}
 if(amt&&P.move>=0&&src!='ext'&&C&&C.cashKnown&&futV('fpN')!=='1'){const have=src=='a'?C.X.cashA:C.X.cashP;if(amt>have+50&&!confirm(`${asAcL(src)}交割戶現金大約 ${(have/1e4).toFixed(1)} 萬，不夠轉 ${w} 萬。還是要記嗎？`))return}
 T.forEach((t,i)=>{const x=Object.assign({id:futNewId(f.trades,'x'),dt},t,{note});if(fee!=null)x.fee=i?0:fee;if(tax!=null)x.tax=i?0:tax;f.trades.push(x)});
 if(amt){const x={id:futNewId(f.flows,'f'),dt,acct:(T[0]||futLedA()[0]).acct||futLedA()[0].id,amt:P.move<0?-amt:amt,src,note:''};futCashXo(S,x,!!pre&&futV('fpN')==='0');f.flows.push(x)}
 // 備用的錢＝要準備的錢 − 期貨帳戶實際的錢（成交價、口數、轉的錢和試算不同時，倍數一樣會是選的那個）
 const C1=futCtx();if(C1){const P1=futPlan({keep:1,ex:C1.F.ex,x:c.x,eq:C1.F.eq,t2:C1.RV.t2});f.resv=Object.assign({cash:'',codes:[]},f.resv,{cash:Math.round(P1.rest)||''})}
 if(!old||+old.L!==c.x){f.tgt=Object.assign({},f.tgt,{fut:{L:c.x,band:old?old.band:null,warn:old?old.warn:null,d:TODAY}});f.tlog=(f.tlog||[]).concat({dt:TODAY,sc:'fut',from:old?old.L:null,to:c.x,why:'試算後記下來'})}
 save();upd();asClose();toast(d||amt?'已記下來':`已存成 ${c.x} 倍`,0)};
// 兩個月份最近一次的結算價差（遠月 − 近月），日期相同才算
function futSprOf(a,b){const h=futMk(S).hist||{},z=L=>L&&L.length?L[L.length-1]:null,x=z(h[a]),y=z(h[b]);return x&&y&&x[0]==y[0]?{v:Math.round((y[1]-x[1])*100)/100,d:x[0]}:null}

// ---------- 記一筆：開倉、平倉、轉倉、轉錢（資金移轉）
window.futTr=(k,pre)=>{k=k||'open';pre=pre||{};const A=futLedA(),tab=(x,t)=>`<button class="${x==k?'on':''}" onclick="futTr('${x}')">${t}</button>`;
 const head=`<div class=ovh><button onclick="asClose()">✕</button><b>＋記期貨</b></div><div class=asgs>${tab('open','開倉')}${tab('close','平倉')}${tab('roll','轉倉')}${tab('flow','轉錢')}</div>`,more=h=>`<details style="margin-top:6px"><summary class=h>其他欄位（可以不填）</summary><div class=g>${h}</div></details>`,btn=js=>`<div class=asbtn><button class=pri onclick="${js}">儲存</button></div>`,D=(id,js)=>`<label>日期<input id=${id} type=date value="${TODAY}" max="${TODAY}"${js?` onchange="${js}"`:''}></label>`;
 if(k=='flow'){const B=S.fut.accts||[];if(!B.length)return futStart();asOvOpen(`${head}<div class=g style="margin-top:8px">${D('flD','futPre()')}<label>方向<select id=flK><option value=1>轉進期貨帳戶</option><option value=-1 ${+pre.dir==-1?'selected':''}>從期貨帳戶轉出</option></select></label>
  <label>金額（萬）${futNb('flV','')}</label><label>另一邊${futSrcSel()}</label>${futPreHtml()}</div>${more(futAcctSel(B[0].id,'flA')+'<label style="grid-column:span 2">備註<input id=flN></label>')}
  <div class=h style="margin-top:6px">和交割戶之間轉錢，總資產和信貸的真實淨資產不變；和「追蹤範圍以外」之間轉錢算入金／出金。</div>${btn('futFlSave()')}`);futPre();return}
 if(!A.length){asOvOpen(`${head}<div class=h style="margin-top:8px">快照模式的帳戶不用記交易：到「設定」照券商畫面更新部位與權益。要逐筆記，先在設定把帳戶改成「逐筆」。</div>`);return}
 if(k=='open'){asOvOpen(`${head}<div class=g style="margin-top:8px">${D('ftD')}<label>月份${futYmSel('ftY',pre.ym||futMonDef(S,TODAY,futHol()))}</label><label>口數${futNb('ftQ','1',pre.q)}</label><label>成交價（點）${futNb('ftX','')}</label></div>
  ${more(`<label>商品<select id=ftP>${Object.keys(FUT_P).map(p=>`<option value=${p} ${pre.prod==p?'selected':''}>${FUT_P[p].n}（每點 ${FUT_P[p].m} 元）</option>`).join('')}</select></label><label>多／空<select id=ftS><option value=1>多</option><option value=-1 ${+pre.side==-1?'selected':''}>空</option></select></label>${futAcctSel(A[0].id,'ftA')}${futFee2}`)}
  <div class=h style="margin-top:6px">預設是微台多單。轉進期貨帳戶的錢另外在「轉錢」記一筆；用「🧮 試算」可以一次記好。</div>${btn("futTrSave('open')")}`);return}
 const HL=futHeld();if(!HL.length){asOvOpen(`${head}<div class=h style="margin-top:8px">目前沒有部位。</div>`);return}
 const h=HL.find(o=>o.k==pre.h)||HL.find(o=>pre.ym&&o.ym==pre.ym&&(!pre.prod||o.prod==pre.prod)&&(!pre.side||o.side==+pre.side))||HL[0],sel=`<label style="grid-column:span 2">${k=='roll'?'把哪一個轉走':'平掉哪一個'}${futHeldSel(HL,h.k,`futTr('${k}',{h:this.value})`)}</label>`;
 if(k=='close')asOvOpen(`${head}<div class=g style="margin-top:8px">${sel}${D('ftD')}<label>口數${futNb('ftQ','持有 '+h.q,pre.q!=null?Math.min(pre.q,h.q):h.q==1?1:'')}</label><label>成交價（點）${futNb('ftX','')}</label></div>${more(futFee2)}${btn("futTrSave('close')")}`);
 else{const y2=pre.ym2||futYmAdd(h.ym,1);asOvOpen(`${head}<div class=g style="margin-top:8px">${sel}<label>轉到${futYmSel('ftY2',y2,h.ym,`futSpTip('${h.ym}')`)}</label><label>價差（遠月 − 近月）${futNb('ftSp',futSpPh(h.ym,y2))}</label>${HL.length>1?`<label>口數（持有 ${h.q}）${futNb('ftQ','',Math.min(pre.q??h.q,h.q))}</label>`:''}</div>
  ${more(`${D('ftD')}${HL.length>1?'':`<label>口數${futNb('ftQ','',Math.min(pre.q??h.q,h.q))}</label>`}<label>近月平倉價（分兩筆下單時填）${futNb('ftX','')}</label>${futFee2}`)}
  <div class=h style="margin-top:6px">填價差單的成交價就好，其他都帶好了。價差不算成本，會反映在之後的損益。</div>${btn("futTrSave('roll')")}`)}};
window.futTrSave=k=>{const H=$('ftH')?futHeld().find(o=>o.k==futV('ftH')):null,q=num(futV('ftQ')),x={id:futNewId(S.fut.trades,'x'),dt:futV('ftD'),acct:H?H.acct:futV('ftA')||(futLedA()[0]||{}).id||'',k,prod:H?H.prod:futV('ftP')||'TMF',side:H?H.side:+futV('ftS')==-1?-1:1,ym:H?H.ym:String(futV('ftY')).trim(),q,note:futV('ftN')};
 if(!x.dt||!/^\d{6}$/.test(x.ym)||!(q>0)||q%1){toast('請填日期、月份和口數（整數）',1);return}if(H&&q>H.q){toast(`這個部位只有 ${H.q} 口`,1);return}
 if(k=='roll'){x.ym2=String(futV('ftY2')).trim();x.spr=num(futV('ftSp'));const p=num(futV('ftX'));if(p!=null)x.px=p;if(!/^\d{6}$/.test(x.ym2)||x.spr==null){toast('請填價差單的成交價',1);return}}
 else{x.px=num(futV('ftX'));if(!(x.px>0)){toast('請填成交價',1);return}}
 const f=num(futV('ftF')),t=num(futV('ftT'));if(f!=null)x.fee=f;if(t!=null)x.tax=t;
 S.fut.trades.push(x);save();upd();asClose();toast('已記下期貨'+({open:'開倉',close:'平倉',roll:'轉倉'}[k]),0)};
const futSpPh=(a,b)=>{const s=futSprOf(a,b);return s?`${futMD(s.d)} 是 ${s.v}`:'例 -35'};
window.futSpTip=a=>{const e=$('ftSp');if(e)e.placeholder=futSpPh(a,futV('ftY2'))};
window.futFl=()=>futTr('flow');
window.futFlSave=()=>{const v=num(futV('flV')),d=futV('flD');if(!d||!(v>0)){toast('請填日期和金額',1);return}
 const src=['p','a','ext'].includes(futV('flS'))?futV('flS'):'p',pre=futPre();if(futOldCash(src)){toast('先把主動、被動的現金分開填一次，再記轉錢',1);return}if(pre&&futV('fpN')===''){toast('請選填的餘額是轉錢前還是轉錢後',1);return}
 const x={id:futNewId(S.fut.flows,'f'),dt:d,acct:futV('flA')||S.fut.accts[0].id,amt:(+futV('flK')==-1?-1:1)*Math.round(v*1e4),src,note:futV('flN')};futCashXo(S,x,!!pre&&futV('fpN')==='0');S.fut.flows.push(x);save();upd();asClose();toast('已記下轉錢',0)};

// ---------- 設定：平常只有三格；帳戶、保證金、提醒、手填價格收在「進階」
window.futSet=()=>{const f=S.fut,st=f.set,MK=futMk(S),tm=MK.mg&&MK.mg.TMF,pas=asAcL('p');if(MK.mg&&MK.mg.d)try{ls('lcfmg',MK.mg.d)}catch(e){}const F=futAt(S,TODAY,MK),yms=[...new Set([...(F?F.pos.map(o=>o.ym):[]),...Object.keys(f.px||{})])].sort(),snap=(f.accts||[]).some(a=>a.mode=='snap');
 const acc=(f.accts||[]).map((a,i)=>`<div class=c style="padding:8px;margin-top:6px;border:1px solid var(--line);border-radius:8px;text-align:left">
  <div class=g><label>帳戶名稱<input value="${esc(a.name)}" onchange="futAE(${i},'name',this.value)"></label><label>記錄方式<select onchange="futAE(${i},'mode',this.value)"><option value=ledger ${a.mode!='snap'?'selected':''}>逐筆（記每筆交易）</option><option value=snap ${a.mode=='snap'?'selected':''}>快照（照券商畫面填）</option></select></label>
  ${a.mode=='snap'?`<label>帳戶權益（元）<input type=number step=any value="${esc(a.eq)}" onchange="futAE(${i},'eq',this.value)"></label><label>權益日期<input type=date value="${esc(a.eqD)}" onchange="futAE(${i},'eqD',this.value)"></label>`:''}</div>
  ${a.mode=='snap'?`<div class=h style="margin-top:4px">部位（照券商畫面）</div>${(a.pos||[]).map((o,j)=>`<div class=g style="grid-template-columns:1fr 1fr 1fr 1fr 1fr auto;gap:4px;margin-top:4px"><select onchange="futPE(${i},${j},'prod',this.value)">${Object.keys(FUT_P).map(p=>`<option value=${p} ${o.prod==p?'selected':''}>${FUT_P[p].n}</option>`).join('')}</select><input value="${esc(o.ym)}" placeholder="YYYYMM" onchange="futPE(${i},${j},'ym',this.value)"><select onchange="futPE(${i},${j},'side',this.value)"><option value=1 ${+o.side!=-1?'selected':''}>多</option><option value=-1 ${+o.side==-1?'selected':''}>空</option></select><input type=number value="${esc(o.q)}" placeholder="口數" onchange="futPE(${i},${j},'q',this.value)"><input type=number step=any value="${esc(o.avg)}" placeholder="均價" onchange="futPE(${i},${j},'avg',this.value)"><button aria-label="刪除這列" onclick="futPE(${i},${j},'del')">✕</button></div>`).join('')}<button class=lk onclick="futPE(${i},-1,'add')">＋新增一列</button>`:''}
  ${(f.accts||[]).length>1?`<button class=lk onclick="futAE(${i},'del')">刪除這個帳戶</button>`:''}</div>`).join('');
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>📈 期貨設定</b></div>
 <div class=g style="margin-top:8px"><label>每口每邊手續費（元）<input type=number step=any inputmode=decimal value="${esc(st.fee)}" placeholder="期貨商報價" onchange="S.fut.set.fee=this.value;save()"></label>
 <label>結算前幾個交易日提醒轉倉<input type=number inputmode=numeric value="${esc(st.roll??5)}" onchange="S.fut.set.roll=this.value;save()"></label>
 <label style="grid-column:span 2">留在${pas}現金備用的錢（萬）<input type=number step=any inputmode=decimal value="${num(f.resv.cash)!=null?num(f.resv.cash)/1e4:''}" placeholder="用「試算」記下來時會自動填" onchange="futResvW(this.value)"></label></div>
 <div class=h>備用的錢只是標記，不另外記帳：大跌時補保證金用，算「這筆錢開幾倍」時會算進去。</div>
 <details style="margin-top:10px" id=fsMore ${snap||window._fsMore?'open':''} ontoggle="window._fsMore=this.open?1:0"><summary class=h>進階設定（都有預設值，不改也能用）</summary>
 <div class=ash style="margin-top:8px">帳戶</div>${acc}<button class=lk onclick="futAE(-1,'add')">＋新增期貨帳戶</button>
 <div class=ash style="margin-top:10px">保證金</div>
 <div class=g><label>微台每口原始保證金（元）<input type=number step=any value="${esc(st.im)}" placeholder="${tm?'期交所 '+Math.round(tm.im):'期貨商網站查'}" onchange="S.fut.set.im=this.value;save()"></label><label>微台每口維持保證金（元）<input type=number step=any value="${esc(st.mm)}" placeholder="${tm?'期交所 '+Math.round(tm.mm):''}" onchange="S.fut.set.mm=this.value;save()"></label></div>
 <div class=h>空白＝用期交所公告${MK.mg&&MK.mg.d?'（'+esc(MK.mg.d)+'）':''}；你的期貨商收得比較多時填期貨商的數字，兩格都要填（小台、大台依每點金額換算）。</div>
 <div class=ash style="margin-top:10px">期貨帳戶放多少${tipI('期貨帳戶的錢占曝險的比例。低於下限、高於上限時在「明天要做的事」提醒；試算時放進期貨帳戶的錢用這個範圍的中間。','權益占曝險')}</div>
 <div class=g><label>下限 %<input type=number value="${esc(st.eqLo)}" onchange="S.fut.set.eqLo=this.value;save()"></label><label>上限 %<input type=number value="${esc(st.eqHi)}" onchange="S.fut.set.eqHi=this.value;save()"></label><label class=ck style="grid-column:span 2"><input type=checkbox ${+st.eqOn!==0?'checked':''} onchange="S.fut.set.eqOn=this.checked?1:0;save()"> 超出範圍時提醒</label></div>
 <div class=ash style="margin-top:10px">備用的錢</div>
 <div class=g><label style="grid-column:span 2">也當成備用的代號（用、分隔，用市值算）<input value="${esc((f.resv.codes||[]).join('、'))}" placeholder="例如 00720B" onchange="S.fut.resv.codes=this.value.split(/[、,，\\s]+/).map(cU).filter(Boolean);save()"></label>
 <label class=ck style="grid-column:span 2"><input type=checkbox ${+st.resvLiq===1?'checked':''} onchange="S.fut.set.resvLiq=this.checked?1:0;save()"> 期貨帳戶和備用的錢也算進「可撐月數」「月付金保留」</label></div>
 <div class=h>預設不算：大跌時這些錢要拿去補保證金，不能同時拿來付月付金。</div>
 <div class=ash style="margin-top:10px">信貸虧損上限到了時，期貨要做什麼${tipI('只提醒，不會自動下單。到了那一段，「明天要做的事 → 要注意」會寫出你選的動作；同時到好幾段時取最嚴的。','虧損上限的期貨動作')}</div>
 <div class=g>${['l1','l2','l3','l4'].map(k=>{const v=Object.assign({},FUT_TIER_DEF,f.tier||{})[k];return`<label>用掉 ${FUT_TIER_TH[k]}%<select onchange="S.fut.tier=Object.assign({},FUT_TIER_DEF,S.fut.tier||{},{${k}:this.value});save()">${Object.keys(FUT_TIER).map(a=>`<option value="${a}" ${a==v?'selected':''}>${FUT_TIER[a]}</option>`).join('')}</select></label>`}).join('')}</div>
 <div class=ash style="margin-top:10px">大字顯示哪一種倍數</div>
 <div class=g><label style="grid-column:span 2"><select onchange="S.fut.set.main=this.value;save()">${Object.keys(FUT_SC).map(k=>`<option value=${k} ${(st.main||'fut')==k?'selected':''}>${FUT_SC[k]}</option>`).join('')}</select></label></div>
 <div class=ash style="margin-top:10px">手填結算價${tipI('每個交易日抓期交所各月份的一般交易時段結算價（微台、小台和大台同月份相同）；沒有資料的月份暫用加權指數收盤。手填的價格日期比較新時用手填的。','手填結算價')}</div>
 ${yms.length?yms.map(ym=>{const p=(f.px||{})[ym]||{};return`<div class=g style="grid-template-columns:auto 1fr 1fr;gap:6px;align-items:end"><span>${esc(futYm(ym))}</span><input type=number step=any value="${esc(p.v)}" placeholder="點" onchange="futPxE('${ym}','v',this.value)"><input type=date value="${esc(p.d)}" onchange="futPxE('${ym}','d',this.value)"></div>`}).join(''):'<div class=h>有部位後才列出月份。</div>'}</details>
 <div class=asbtn><button onclick="futOff()">關閉期貨功能</button></div><div class=h>關閉只是不顯示、不計算；資料保留，在台股「🛡️ 風險」下面按「打開期貨」再打開。</div>`)};
window.futResvW=v=>{const w=num(v);S.fut.resv.cash=w==null||w<0?'':Math.round(w*1e4);save()};
window.futAE=(i,k,v)=>{const A=S.fut.accts;if(k=='add'){A.push(futAcctDef(futNewId(A,'f'),'期貨帳戶 '+(A.length+1)));save();futSet();return}
 if(k=='del'){const a=A[i];if((S.fut.trades||[]).some(x=>x.acct==a.id)||(S.fut.flows||[]).some(x=>x.acct==a.id)){toast('這個帳戶有交易或資金移轉，先在「詳情」刪掉才能刪帳戶',1);return}A.splice(i,1);save();futSet();return}
 A[i][k]=v;if(k=='mode'&&v=='snap'&&!A[i].pos)A[i].pos=[];save();if(k=='mode')futSet()};
window.futPE=(i,j,k,v)=>{const a=S.fut.accts[i];a.pos=a.pos||[];if(k=='add'){a.pos.push({prod:'TMF',ym:'',side:1,q:'',avg:''});save();futSet();return}if(k=='del'){a.pos.splice(j,1);save();futSet();return}a.pos[j][k]=v;save()};
window.futPxE=(ym,k,v)=>{const p=S.fut.px[ym]||(S.fut.px[ym]={v:'',d:TODAY});p[k]=v;if(k=='v'&&!p.d)p.d=TODAY;if(String(p.v).trim()==='')delete S.fut.px[ym];save()};
window.futOff=()=>{if(!confirm('關閉期貨功能？資料會保留，之後可以再打開。'))return;S.fut.on=false;save();asClose()};

// ---------- 詳情：時間軸、累計、槓桿目標紀錄
// 基準 ETF 價格（某天以前最近的收盤）與配息：給期貨績效用
function futBmUI(){const c=bmC(S);return{px:d=>{const v=stBmPx(S,d,null);if(v!=null)return v;if(d>=TODAY&&num((S.px||{})[c])!=null)return num(S.px[c]);let bd='',b=null;if(typeof PXH!='undefined')for(const k in PXH)if(k<=d&&k>bd&&num(PXH[k][c])!=null){bd=k;b=num(PXH[k][c])}return b},divs:typeof stBmDivs=='function'?stBmDivs(S):[]}}
// 績效（F4）：期貨損益 vs 同曝險 0050、效率差與拆解
function futPerfHtml(){const P=futPerf(S,TODAY,futMk(S),futBmUI()),bm=esc(bmC(S));if(!P)return'';
 const tip=tipI(`同曝險 ${bm}：每次開倉、平倉（口數變動）那天，假設改用現金持有和期貨曝險同金額的 ${bm}，之後股數不動，除息日領現金股利（不再投入、不扣稅，和資產頁「和 ${bm} 比」同一套）。轉倉口數不變，不調整。<br>效率差＝期貨損益 − 同曝險 ${bm} 損益，也就是「微台組合報酬 − 平均槓桿 × ${bm} 報酬」換成金額；正的代表用期貨比直接買 ${bm} 划算。<br>其他＝價差收斂（逆價差時多單會賺到）、${bm} 的內扣費用與追蹤差異、指數成分不同。準備金放在被動部位，收益已經算在被動，不重複算。<br>只算逐筆記錄的帳戶；快照帳戶沒有交易紀錄。`,'期貨績效');
 if(P.none=='snap')return`<div class=ash style="margin-top:10px">績效 ${tip}</div><div class=h>只有快照模式的帳戶，沒有交易紀錄，算不了和 ${bm} 比；月結對帳的權益變化就是期貨損益。</div>`;
 if(P.none)return`<div class=ash style="margin-top:10px">績效 ${tip}</div><div class=h>還沒有開倉紀錄。</div>`;
 const per=P.days<182.6?'期間':'年化',pv=P.days<182.6?P.pct:P.ann,row=(a,b,c)=>`<div class=rkr><span>${a}</span><span class="${c||''}">${b}</span></div>`;
 return`<div class=ash style="margin-top:10px">績效（從 ${esc(P.first)}，${Math.round(P.days)} 天）${tip}</div>
 ${row('期貨損益（權益 − 淨轉入）',asM(P.plF),asC(P.plF))}
 ${row(`同曝險 ${bm} 損益（含配息）`,P.plB!=null?asM(P.plB):'—（缺 '+bm+' 價格）',P.plB!=null?asC(P.plB):'')}
 ${P.diff!=null?row('<b>效率差</b>',`<b>${asM(P.diff)}</b>${pv!=null?`<br><span class=h>占平均曝險 ${W2(P.avgEx)} 萬的 ${pv>=0?'+':''}${pv.toFixed(2)}%（${per}）</span>`:''}`,asC(P.diff))
  +`<div class=h style="margin:2px 0 0 10px">拆解：手續費＋期交稅 ${asM(-P.fee)}${P.adj?'、對帳調整 '+asM(P.adj):''}、其他（價差收斂、${bm} 內扣與追蹤差異） ${asM(P.other)}</div>`:''}
 ${row('轉倉次數／成本',`${P.rolls} 次／${R(P.rollCost)} 元`)}
 ${P.snapN?`<div class=h>另有 ${P.snapN} 個快照帳戶沒有算進來。</div>`:''}${P.miss.length?`<div class=wn>${esc(P.miss.join('、'))} 沒有 ${bm} 價格，那幾天沒有調整。</div>`:''}`}

window.futDet=()=>{const f=S.fut,F=futAt(S,TODAY,futMk(S)),E=[];
 for(const x of f.trades||[]){if(x.k=='adj'){E.push({d:x.dt,id:x.id,t:'x',h:`對帳調整　${(+x.amt||0)>=0?'+':''}${R(+x.amt||0)} 元`,s:`${(f.accts||[]).length>1?esc(futAcctN(x.acct))+'｜':''}${esc(x.note||'券商權益和 App 估算的差額')}`});continue}
  E.push({d:x.dt,id:x.id,t:'x',h:`${{open:'開倉',close:'平倉',roll:'轉倉'}[x.k]||x.k}　${esc((FUT_P[x.prod]||{}).n||x.prod)} ${esc(futYm(x.ym))}${x.k=='roll'?' → '+esc(futYm(x.ym2))+'　價差 '+(x.spr??'—'):''}　${+x.side==-1?'空':'多'} ${x.q} 口${x.k!='roll'?' @ '+futPx(x.px):''}`,s:(()=>{const c=futCost(S,x,x.px||0,(x.px||0)+(x.spr||0));return`${(f.accts||[]).length>1?esc(futAcctN(x.acct))+'｜':''}手續費 ${R(c.fee)}・期交稅 ${R(c.tax)}${x.note?'｜'+esc(x.note):''}`})()})}
 for(const x of f.flows||[])E.push({d:x.dt,id:x.id,t:'f',h:`資金移轉　${x.amt>0?'轉進':'轉出'} ${W2(Math.abs(x.amt))} 萬`,s:`${{p:'被動交割戶',a:'主動交割戶',ext:'追蹤範圍以外'}[x.src]||''}${x.src=='ext'?'（算入金／出金）':'（帳戶內移動）'}${x.note?'｜'+esc(x.note):''}`});
 for(const x of f.rec||[])E.push({d:x.dt,id:x.id,t:'r',h:`月結對帳　券商權益 ${W2(x.eq)} 萬`,s:`${(f.accts||[]).length>1?esc(futAcctN(x.acct))+'｜':''}${x.est!=null&&x.mode!='snap'?`App 估算 ${W2(x.est)} 萬，差 ${(x.eq-x.est>=0?'+':'')+R(x.eq-x.est)} 元`:'快照帳戶：權益照券商更新'}`});
 E.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>期貨詳情</b></div>
 ${F?`<div class=rkr><span>已實現損益</span><span class="${asC(F.real)}">${asM(F.real)}</span></div><div class=rkr><span>手續費＋期交稅</span><span>${R(F.fee+F.tax)} 元</span></div><div class=rkr><span>期貨損益合計（權益 − 淨轉入）</span><span class="${asC(futPl(S,F,TODAY))}">${asM(futPl(S,F,TODAY))}</span></div>`:''}
 ${futPerfHtml()}
 <div class=asbtn style="margin-top:8px"><button onclick="futRec()">月結對帳</button><button onclick="futAiCopy()">📋 複製 AI 匯入格式</button></div><div class=h>期貨交易、資金移轉、對帳也可以請 AI 照這個格式整理，貼到「🤖 AI 討論 → 📥 貼上回覆」。</div>
 <div class=ash style="margin-top:10px">時間軸</div>${E.length?E.map(e=>`<div class=rkr><span>${esc(e.d)}</span><span>${e.h}<br><span class=h>${e.s}</span> <button class=lk onclick="futDel('${e.t}','${esc(e.id)}')">刪除</button></span></div>`).join(''):'<div class=h>還沒有紀錄。</div>'}
 <div class=ash style="margin-top:10px">槓桿目標紀錄</div>${(f.tlog||[]).length?f.tlog.slice().reverse().map(o=>`<div class=rkr><span>${esc(o.dt)}</span><span>${FUT_SC[o.sc]||o.sc}：${o.from!=null?(+o.from).toFixed(2):'—'} → ${(+o.to).toFixed(2)} 倍<br><span class=h>${esc(o.why||'')}</span></span></div>`).join(''):'<div class=h>還沒有設過目標。用「試算」記下部位，或在「四種倍數與提醒」設定時會記在這裡。</div>'}`)};
window.futDel=(t,id)=>{const L=t=='x'?S.fut.trades:t=='r'?(S.fut.rec||[]):S.fut.flows,i=L.findIndex(o=>o.id==id);if(i<0||!confirm('刪除這筆？'))return;L.splice(i,1);if(t=='f')futCashXoDel(S,id);save();futDet()};

// ---------- 月結對帳（F4）：照券商畫面填權益。逐筆帳戶比對 App 估算，差額可以記一筆調整；快照帳戶直接更新權益
// back＝'ms'：從月結精靈打開，存完回精靈
function futRecRows(){const A=S.fut.accts||[],M=futMk(S),d=futV('rcD')||TODAY;return A.map((a,i)=>{const z=futAcctAt(S,a,d,M),v=futV('rcE'+i),c=v!==''?futRecCmp(S,a.id,d,num(v),M):null;
 return`<div class=msr style="display:block"><div><b>${esc(a.name||a.id)}</b> <small class=h>${a.mode=='snap'?'快照':'逐筆'}</small>　<span class=h>App ${a.mode=='snap'?'上次填的權益':'估算'}：${z.eq!=null?W2(z.eq)+' 萬':'—'}</span></div>
  <div class=g><label>券商權益（元）<input id=rcE${i} type=number step=any inputmode=decimal value="${esc(v)}" onchange="futRecDraw()"></label></div>
  ${c&&c.mode=='ledger'?(c.ok?'<div class=ok>✓ 對得上</div>':`<div class=wn>差 ${(c.diff>=0?'+':'')+R(c.diff)} 元（券商 − App）。常見原因：漏記交易、手續費和設定不同、利息。找不到原因可以記一筆調整，之後的權益就和券商一致。</div><div class=asbtn><button onclick="futRecSave(${i},1)">記一筆調整並存對帳</button></div>`):''}</div>`}).join('')}
// 重畫時輸入框失焦會再觸發 change：用 FUTRD 擋住重複進入
let FUTRD=0;window.futRecDraw=()=>{const el=$('rcRows');if(!el||FUTRD)return;FUTRD=1;try{const keep=(S.fut.accts||[]).map((a,i)=>futV('rcE'+i));el.innerHTML=futRecRows();keep.forEach((v,i)=>{const e=$('rcE'+i);if(e)e.value=v})}finally{FUTRD=0}};
window.futRec=back=>{const A=S.fut.accts||[];if(!A.length)return futSet();FUTRECB=back||'';
 asOvOpen(`<div class=ovh><button onclick="${back=='ms'?'msOpen()':'asClose()'}">✕</button><b>期貨月結對帳</b></div>
 <div class=h>打開期貨商 App 的「權益數」（含未實現損益的帳戶淨值），每個帳戶填一次。逐筆帳戶會和 App 用交易紀錄、結算價估的比；快照帳戶直接更新成這個數字。</div>
 <div class=g><label>日期<input id=rcD type=date value="${TODAY}" onchange="futRecDraw()"></label></div><div id=rcRows>${futRecRows()}</div>
 <div class=asbtn><button class=pri onclick="futRecSave()">存對帳</button></div>`)};
let FUTRECB='';
window.futRecSave=(only,adj)=>{const A=S.fut.accts||[],d=futV('rcD')||TODAY,M=futMk(S);S.fut.rec=S.fut.rec||[];let n=0;
 A.forEach((a,i)=>{if(only!=null&&i!==only)return;const v=num(futV('rcE'+i));if(v==null)return;const c=futRecCmp(S,a.id,d,v,M);
  if(adj&&c&&c.mode=='ledger'&&c.diff){S.fut.trades.push({id:futNewId(S.fut.trades,'x'),dt:d,acct:a.id,k:'adj',amt:Math.round(c.diff),note:'月結對帳調整'})}
  if(a.mode=='snap'){a.eq=v;a.eqD=d}
  S.fut.rec=S.fut.rec.filter(r=>!(r.acct==a.id&&r.dt==d));S.fut.rec.push({id:futNewId(S.fut.rec,'r'),dt:d,acct:a.id,eq:v,est:c?c.est:null,mode:a.mode=='snap'?'snap':'ledger'});n++});
 if(!n){toast('請填券商權益',1);return}save();toast(adj?'已記調整並存對帳':'已存對帳',0);if(FUTRECB=='ms'&&typeof msOpen=='function')msOpen();else asClose()};

// ---------- 進階：四種倍數、目標與提醒線（從目標倍數反推口數）
window.futAdv=(sc,Lt,prod,side)=>{const C=futCtx();if(!C)return;const st=S.fut.set;sc=FUT_SC[sc]?sc:'pas';prod=FUT_P[prod]?prod:'TMF';side=+side==-1?-1:1;
 const tg=(S.fut.tgt||{})[sc],L=num(Lt)??(tg&&num(tg.L))??1,F=C.F,M=futMk(S),ym=(F.pos.find(o=>o.prod==prod)||F.pos[0]||{}).ym||futMonDef(S,TODAY,futHol()),mk=futMark(S,ym,TODAY,M);
 const held=F.pos.filter(o=>o.prod==prod&&o.side==side).reduce((t,o)=>t+o.q,0),per=mk?mk.v*futMul(prod):null,R0=per&&sc!='fut'?futCalcN(C.X,sc,L,per,side,-held):null,eqT=futEqT(),H0=typeof asHeatCap=='function'?asHeatCap(S):null;
 const row=o=>{const ex=Math.abs(o.ex),eqN=o.n==0?F.eq:Math.max(F.eq,ex*eqT),Z=o.n?futSim({prod,ym,d:o.n*side,v:mk.v,move:eqN-F.eq}):null,dh=Z&&Z.H&&Z.H.tot!=null&&H0&&H0.tot!=null?Z.H.tot-H0.tot:null,mg=futMgOf(S,[...F.pos.filter(p=>!(p.prod==prod&&p.side==side)),...(held+o.n>0?[{prod,q:held+o.n}]:[])],M),cl=mg&&o.ex>0?futCall(eqN,ex,mg.im,mg.mm):null;
  return`<tr${o.n==R0.best?' style="font-weight:600"':''}><th scope=row>${o.n>0?'加 ':o.n<0?'減 ':''}${Math.abs(o.n)} 口${side<0?'（空）':''}</th><td>${futX(o.v)}</td><td>${W2(ex)} 萬</td><td>${dh!=null?(dh>=0?'+':'−')+W2(Math.abs(dh))+' 萬':'—'}</td><td>${cl&&cl.call!=null?(-cl.call*100).toFixed(0)+'%':'—'}</td></tr>`};
 const sel=(id,opts,v)=>`<select id=${id} onchange="futAdv(futV('fcS'),futV('fcL'),futV('fcP'),futV('fcD'))">${opts.map(([a,b])=>`<option value="${a}" ${a==v?'selected':''}>${b}</option>`).join('')}</select>`;
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>四種倍數與提醒</b>${tipI('期貨組合＝期貨曝險 ÷（期貨權益＋備用的錢）；被動＝（被動持股＋期貨曝險）÷（被動持股＋被動現金＋期貨權益）；台股全部、全帳戶（含信貸，分母再扣剩餘本金）同理。','四種倍數')}</div>
 ${Object.keys(FUT_SC).map(k=>{const t=(S.fut.tgt||{})[k];return`<div class=rkr><span>${FUT_SC[k]}</span><span><b>${futX(C.L[k])}</b>${t&&num(t.L)!=null?` <span class=h>目標 ${(+t.L).toFixed(2)}</span>`:''}</span></div>`}).join('')}
 <div class=ash style="margin-top:10px">從目標倍數反推口數</div>
 <div class=g style="margin-top:6px"><label>用哪一種${sel('fcS',Object.keys(FUT_SC).map(k=>[k,FUT_SC[k]]),sc)}</label><label>目標倍數<input id=fcL type=number step=0.01 value="${L}" onchange="futAdv(futV('fcS'),this.value,futV('fcP'),futV('fcD'))"></label>
 <label>商品${sel('fcP',Object.keys(FUT_P).map(p=>[p,FUT_P[p].n]),prod)}</label><label>方向${sel('fcD',[['1','加多單'],['-1','加空單']],String(side))}</label></div>
 ${sc=='fut'?`<div class=h style="margin-top:6px">「期貨組合」看你放多少錢，不是只看口數：用 <button class=lk onclick="futCalc({x:${L}})">🧮 試算</button> 選口數和倍數，會算出要放多少錢。這裡可以設它的提醒。</div>`
 :R0&&R0.rows.length?`<table class=ftb style="margin-top:6px"><thead><tr><th scope=col style="width:20%">口數</th><th scope=col style="width:20%">${FUT_SC[sc]}</th><th scope=col style="width:20%">期貨曝險</th><th scope=col style="width:20%">壓力虧損</th><th scope=col style="width:20%">離追繳</th></tr></thead><tbody>${R0.rows.map(row).join('')}</tbody></table>
 <div class=h style="margin-top:4px">每口 ${W2(per)} 萬（${esc(futYm(ym))} ${esc(futSrcN[mk.src]||'')} ${futPx(mk.v)}）。加口數時，期貨帳戶補到曝險的 ${(eqT*100).toFixed(0)}%；壓力虧損＝風險卡的數字會變多少（只算信貸資金的部分）。</div>`:'<div class=h>沒有價格資料，算不出每口曝險。到設定手填結算價。</div>'}
 <div class=ash style="margin-top:10px">設為目標${tipI('目標只用來提醒：超出你設的範圍時，期貨區塊會標出來。每次設定都會記下日期、從幾倍到幾倍和原因，季復盤時回顧。','設為目標')}</div>
 <div class=g><label>容許範圍 ±<input id=fcB type=number step=0.01 value="${esc(tg&&tg.band!=null?tg.band:'')}" placeholder="不設就不提醒"></label><label>提醒線（倍）<input id=fcW type=number step=0.01 value="${esc(tg&&tg.warn!=null?tg.warn:'')}" placeholder="不設就不提醒"></label>
 <label style="grid-column:span 2">原因（會記進槓桿目標紀錄）<input id=fcY placeholder="例如：被動部位放大到 1.2 倍"></label></div>
 <div class=asbtn><button class=pri onclick="futTgtSave()">設為 ${FUT_SC[sc]} 目標</button>${tg?`<button onclick="futTgtClr('${sc}')">取消這個目標</button>`:''}</div>`)};
window.futTgtSave=()=>{const sc=futV('fcS'),L=num(futV('fcL'));if(!FUT_SC[sc]||L==null){toast('請填目標倍數',1);return}S.fut.tgt=S.fut.tgt||{};S.fut.tlog=S.fut.tlog||[];const old=S.fut.tgt[sc];
 S.fut.tgt[sc]={L,band:num(futV('fcB')),warn:num(futV('fcW')),d:TODAY};S.fut.tlog.push({dt:TODAY,sc,from:old?old.L:null,to:L,why:futV('fcY')});save();asClose();toast('已設定目標，並記下原因',0)};
window.futTgtClr=sc=>{const old=(S.fut.tgt||{})[sc];if(!old)return;delete S.fut.tgt[sc];S.fut.tlog.push({dt:TODAY,sc,from:old.L,to:old.L,why:'取消目標'});save();asClose()};

// 配置卡的「曝險配置」（F3）：資金配置（期貨用權益）和曝險配置（期貨用曝險，現金扣掉曝險超過權益的部分）並列
function futAllocHtml(z,cash){if(!futOn(S))return'';const F=futAt(S,TODAY,futMk(S));if(!F||!F.pos.length)return'';const c=cash||0,eq=F.eq,ex=F.ex,mon=z.p.mv+z.a.mv+c+eq;if(!(mon>0))return'';
 const cE=c+eq-ex,pc=v=>(v/mon*100).toFixed(0)+'%',sum=z.p.mv+z.a.mv+ex+Math.max(0,cE),seg=(v,col,l)=>v>0?`<span style="width:${Math.min(100,v/Math.max(mon,sum)*100)}%;background:${col}" title="${l}"></span>`:'';
 return`<div class=sub>資金配置（期貨用權益）</div><div class=asbar>${seg(z.p.mv,'var(--c2)','被動持股')}${seg(eq,'var(--c5)','期貨權益')}${seg(z.a.mv,'var(--c3)','主動')}${seg(c,'var(--c8)','現金')}</div>
 <div class=asl>被動持股 ${pc(z.p.mv)}｜期貨權益 ${pc(eq)}｜主動 ${pc(z.a.mv)}｜現金 ${pc(c)}</div>
 <div class=sub>曝險配置（期貨用曝險）${tipI('分母都是資金（持股＋現金＋期貨權益）。期貨用曝險算，現金扣掉曝險超過權益的部分；有槓桿時現金會是負的、股票曝險合計會超過 100%。','曝險配置')}</div><div class=asbar>${seg(z.p.mv,'var(--c2)','被動持股')}${seg(ex,'var(--c5)','期貨曝險')}${seg(z.a.mv,'var(--c3)','主動')}${seg(Math.max(0,cE),'var(--c8)','現金')}</div>
 <div class=asl>被動持股 ${pc(z.p.mv)}｜期貨曝險 ${pc(ex)}｜主動 ${pc(z.a.mv)}｜現金 ${pc(cE)}${cE<0?' <span class=h>（負的＝曝險超過資金的部分）</span>':''}<br>股票曝險合計 <b class="${z.p.mv+z.a.mv+ex>mon*1.001?'wn':''}">${pc(z.p.mv+z.a.mv+ex)}</b> <span class=h>（超過 100%＝有槓桿）</span></div>`}
