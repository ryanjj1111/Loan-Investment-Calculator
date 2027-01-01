// 新資金規則（2027-01-01）：買進先有論點、策略可以「暫停新買進」、不歸類單獨算成績、目標價照策略規則算、和現有持股的相關
// 依賴 engine.js（num、cU、holdings、TODAY）、strategy-engine.js（stAgg、stThesisItems、stUntagged、stBuyQty）、check.js（exTrig）、prices.js（pxMonth）、company.js（coQtyHtml）
// 存檔多的欄位：strategies[].pz＝1 暫停新買進（不是規則內容，改了不升版本）。其他沿用論點的 stop、reviewD、tgtPx
const NB_FROM='2027-01-01',NB_BACK=14,NB_LAG=15,NB_COR=0.7,NB_DAYS=60,NB_MIN=40,NB_REV=90;
const nbOff=()=>typeof asNS=='function'&&asNS();   // 關掉策略頁的人不用論點

// ---------- 暫停新買進（策略庫的勾選）：只擋「新的一檔」，已經持有的照原本的計畫
const nbPz=st=>!!(st&&+st.pz),nbIc=st=>nbPz(st)?'⏸ ':'';
// 這筆買進算不算新的一檔：還沒有論點，或論點還在規劃中。回傳要用的策略編號，不是新的＝null
function nbNewSid(a){if(a.i!=null||a.ac!='a'||a.k!='buy'||!cU(a.c))return null;const T=asThesisOf(S,cU(a.c));return T?(T.status=='plan'?T.sid||'':null):a.sid||''}

// ---------- 買進要有論點
// 只管最近的新買進：規則開始以前的、補記兩週以前的交易不擋（沒有論點的另外提醒）
const nbRecent=a=>!nbOff()&&a.i==null&&a.ac=='a'&&a.k=='buy'&&!!cU(a.c)&&(a.dt||TODAY)>=NB_FROM&&dDays(a.dt||TODAY,TODAY)<=NB_BACK;
const nbNeed=a=>nbRecent(a)&&!asThesisOf(S,cU(a.c));
const nbU=a=>a.i==null&&a.ac=='a'&&a.k=='buy'&&a.sid==ST_U&&!asThesisOf(S,cU(a.c));
// 存之前檢查，回傳錯誤文字
// 不歸類的停損用自己的欄位 ustop：和策略算出來的 stop 分開，來回切換不會互相蓋掉
function nbErr(a){if(nbU(a)){const s=num(a.ustop),p=num(a.px);if(!(s>0))return'不歸類要先填停損價';if(p!=null&&s>=p)return`停損價要低於成交價 ${f2(p)}`;if(!/^\d{4}-\d{2}-\d{2}$/.test(a.rev||'')||a.rev<=TODAY)return'重新評估日要在今天之後';return''}
 if(nbNeed(a))return stStrat(S,a.sid)?'':'這檔還沒有論點：先選一個策略，或按「不歸類」填停損價和重新評估日';
 return nbPlanErr(a)}
// 規劃中的論點第一次買：該填的要先補齊
function nbPlanErr(a){const T=nbRecent(a)?asThesisOf(S,cU(a.c)):null;if(!T||T.status!='plan')return'';if(!stIsU(T))return stStrat(S,T.sid)?'':`${T.id} 還沒選策略：先到個股頁「完整論點」選策略或「不歸類」`;
 const no=[num(T.stop)>0?'':'停損價',T.reviewD?'':'重新評估日'].filter(Boolean);return no.length?`${T.id} 是不歸類的規劃，先到個股頁填${no.join('和')}`:''}
// 規則開始以後買進、到現在還持有，卻沒有論點的（從交易紀錄表、AI 匯入這些地方記的）
function nbNoTh(S){if(nbOff()||S.demo)return[];const M=new Map(),H=new Set(holdings(S).filter(h=>h.ac=='a'&&h.q>0).map(h=>cU(h.n)));
 for(const x of S.trades||[]){const c=cU(x.n);if(x.ac=='a'&&x.k=='buy'&&!x.thesisId&&x.dt>=NB_FROM&&H.has(c)&&!asThesisOf(S,c))M.set(c,x.dt>(M.get(c)||'')?x.dt:M.get(c))}
 return[...M].map(([c,d])=>({c,d}))}
// 記買進時選了「不歸類」：建立論點，這檔原本沒有論點的交易、期初持股一起歸入
function nbMkU(a,x){const c=cU(a.c),h=holdings(S).find(o=>o.ac=='a'&&cU(o.n)==c),T=stNewThesis(S,{code:c,sid:ST_U,status:'hold',created:x.dt,why:String(a.why||'').trim(),wrongIf:String(a.wrongIf||'').trim(),stop:num(a.ustop),useInit:nbIni(c,h)});
 T.reviewD=a.rev;nbTake(T);S.theses.push(T);if(typeof tlNewM=='function')tlNewM(T,'記交易時建立（不歸類）');if(typeof asTagDef=='function')asTagDef(c);return T}
// 期初持股只能歸給一個論點：以前的論點納入過、而且真的賣完了（之後又買回），新的就不再算。
// 出場的論點還剩股數（賣出記錯、後來刪掉）的，期初持股還在，照算
const nbIni=(c,h)=>h&&h.iq>0&&!(S.theses||[]).some(t=>+t.useInit&&cU(t.code)==cU(c)&&(t.status!='exit'||!(stPerf(S,t).q>0.0001)))?1:0;
function nbTake(T){let n=0;for(const x of S.trades||[])if(x.ac=='a'&&cU(x.n)==cU(T.code)&&!x.thesisId&&x.k!='div'){x.thesisId=T.id;n++}return n}

// ---------- 不歸類的成績：不屬於任何策略的主動部位（不歸類論點、沒有論點的買進和期初持股），和同樣的錢同時間買基準 ETF 比
// 成績一律從撥款日收盤（期初持股）和實際買價算，不從建立論點那天重新起算：不然補建一個論點，之前的虧損就不見了
const nbPerf=(S,T)=>stRun(S,cU(T.code),stThesisEvents(S,T,null),{exitDate:T.status=='exit'&&T.exit&&T.exit.date||null});
// 買進當天還沒收盤、或缺現價的，基準 ETF 算不出來：先不算進來（skip 幾檔）
function nbScore(S){const u=stUntagged(S,'a'),P=stThesisItems(S).filter(o=>stIsU(o.T)||!stStrat(S,o.T.sid)).map(o=>nbPerf(S,o.T)).concat(u.unc,u.ini).filter(p=>p.inv>0),K=P.filter(p=>p.pl!=null&&p.bmRet!=null);
 const inv=K.reduce((a,p)=>a+p.inv,0),pl=K.reduce((a,p)=>a+p.pl,0),bm=K.reduce((a,p)=>a+p.bmRet/100*p.inv,0),ret=inv>0?pl/inv*100:null,ex=inv>0?(pl-bm)/inv*100:null;return{n:P.length,skip:P.length-K.length,inv,pl,ret,ex,over:ex!=null&&ex<=-NB_LAG}}
function nbScoreTxt(z){if(!z.n)return'還沒有不歸類的部位。';if(z.ex==null)return`和同金流 ${bmC(S)} 的比較還算不出來（缺現價，或缺買進當天的 ${bmC(S)} 收盤價）。`;
 return`不歸類目前 ${stPct(z.ret)}，同樣的錢買 ${bmC(S)} 是 ${stPct(z.ret-z.ex)}，${z.ex>=0?'領先':'落後'} ${Math.abs(z.ex).toFixed(1)} 個百分點。${z.skip?`（${z.skip} 檔缺價格，先沒算）`:''}`}
const nbScoreTip=()=>`不歸類沒有策略規則，也沒有回測，所以單獨算成績。算的是所有不屬於策略的主動部位：不歸類的論點、沒有論點的買進和期初持股（從撥款日收盤起算），含已經賣掉的。下面表格的「不歸類」，撥款前就有的持股是從建立論點那天起算，所以數字會不一樣。\n落後同金流 ${bmC(S)} ${NB_LAG} 個百分點，就先暫停不歸類的新買進。App 只提醒，不會擋。`;
function nbScoreHtml(big){const z=nbScore(S);if(big&&!z.n)return'';return`<div class="${z.over?'wn':big?'':'h'}">${big?'<b>不歸類的成績</b>：':''}${esc(nbScoreTxt(z))}${z.over?`<b>⏸ 落後超過 ${NB_LAG} 個百分點，照規則先暫停不歸類的新買進。</b>`:''}${big&&!z.over&&z.ex!=null?`<span class=h>落後 ${NB_LAG} 個百分點就暫停新買進。</span>`:''}${tipI(nbScoreTip(),'不歸類的成績')}</div>`}

// ---------- 暫停中還要買：存之前問一句（可以不填；按取消就不記）。回傳要問的話，不用問＝空字串
const nbWhy=a=>{const sid=nbNewSid(a);if(sid==null||nbOff())return'';const st=stStrat(S,sid);if(nbPz(st))return`${st.id} 目前暫停新買進`;return sid==ST_U&&nbScore(S).over?`不歸類落後同金流 ${bmC(S)} 超過 ${NB_LAG} 個百分點，照規則先暫停`:''};
const nbNote=(a,v)=>`暫停新買進時買的${v?'：'+v:''}${String(a.note||'').trim()?'｜'+String(a.note).trim():''}`;
const nbAskQ=a=>{const w=/^暫停新買進時買的/.test(String(a.note||''))?'':nbWhy(a);return w?`⏸ ${w}。\n還沒下單就按取消。已經買了，寫一句原因，復盤會用到（可不填）：`:''};

// ---------- AI 匯入：買進的論點有錯、或預覽裡沒勾，都算沒有論點，不能匯入
const nbImpTh=(P,it)=>it.ref?P.th.find(z=>z.ref==it.ref&&!z.err.length)||null:null,nbImpA=(P,it)=>({i:null,ac:it.x.ac,k:it.x.k,c:it.x.n,dt:it.x.dt,sid:(nbImpTh(P,it)||{}).sid||''});
const nbImpNo=(P,it)=>!it.err.length&&!(nbImpTh(P,it)||{}).on&&(!it.tid&&nbNeed(nbImpA(P,it))||!!nbPlanErr(nbImpA(P,it)));
function nbImpChk(P){for(const it of P.tr){if(it.err.length)continue;const h=nbImpTh(P,it),w=nbWhy(nbImpA(P,it));
  if(!h&&nbImpNo(P,it)){it.err.push(nbPlanErr(nbImpA(P,it))||`${it.x.n} 還沒有論點${P.th.some(z=>z.c==it.x.n&&z.err.length)?'（回覆裡的論點有錯）':''}：到「＋記交易」選策略或「不歸類」來記，或先建好論點再匯入`);continue}
  if(w){it.pz=1;it.warn.push(`⏸ ${w}。已經買了才匯入，備註會寫明`)}if(nbImpNo(P,it))it.on=0}}
// 預覽裡論點和買進連著勾：取消論點，沒有論點的買進也取消；勾買進，論點一起勾。回傳跟著改的 [[種類, 第幾筆, 勾不勾]]
function nbImpTog(P,k,i){const out=[];if(k=='h'&&!P.th[i].on)P.tr.forEach((t,j)=>{if(t.on&&t.ref==P.th[i].ref&&nbImpNo(P,t)){t.on=0;out.push(['t',j,0])}});
 if(k=='t'&&P.tr[i].on&&nbImpNo(P,P.tr[i])){const h=nbImpTh(P,P.tr[i]);if(h){h.on=1;out.push(['h',P.th.indexOf(h),1])}}return out}

// ---------- 目標價：有策略的照策略規則算，只有不歸類（和沒有指定策略的）才手填
const nbOwn=(T,X)=>!T||stIsU(T)||!stStrat(X||S,T.sid);
const nbTgPx=(T,X)=>nbOwn(T,X)?num(T&&T.tgtPx):null;   // 手填的目標價；有策略的論點，以前手填的不再用
const nbTg=T=>{try{return typeof exTrig=='function'?exTrig(T).filter(o=>o.dir=='≥'):[]}catch(e){return[]}};
const nbTgTxt=T=>nbOwn(T)?String(num(T.tgtPx)??'—'):nbTg(T).map(o=>`${o.ap?'約 ':''}${f2(o.px)}（${o.what}）`).join('、')||'照策略規則';
function nbTgHtml(T,inpH){if(nbOwn(T))return`<label>目標價（選填）${inpH}</label>`;const L=nbTg(T),old=num(T.tgtPx);
 return`<div class=nbtg><span>目標價${tipI('照這個策略的【何時賣】算：App 算得出價位的（回到前高、本益比或股價淨值比到區間上緣）。會跟著股價和財報更新；已經到了的看「要做的事」。','目標價')}</span>${L.length?L.map(o=>`<div><b>${o.ap?'約 ':''}${f2(o.px)}</b> <span class=h>${esc(o.what)}${o.act?' → '+esc(o.act):''}</span></div>`).join(''):'<div class=h>沒有還沒到價的停利價位（已經到價的看「要做的事」）</div>'}${old!=null?`<div class=h>以前手填的 ${f2(old)} 不再用</div>`:''}</div>`}

// ---------- 和現有主動持股的相關：近 60 個交易日的每日漲跌，逐檔算相關係數再平均。只提醒，不影響能不能買
let NB_PX={K:new Set(),D:{}},NB_Q=null,NB_F={};
const nbHeld=c=>[...new Set(holdings(S).filter(h=>h.ac=='a'&&h.q>0).map(h=>cU(h.n)))].filter(x=>x!=cU(c));
const nbHas=c=>[cU(c),...nbHeld(c)].every(x=>NB_PX.K.has(x));
// 要讀的都有了就不重讀；回傳要不要重畫。讀不到（離線）的 5 分鐘內不重試
async function nbLoad(C){if(typeof pxMonth!='function'||nbOff())return 0;if(NB_Q)await NB_Q;C=C.map(cU).filter(c=>c&&nbHeld(c).length&&!nbHas(c)&&!(Date.now()-(NB_F[c]||0)<3e5));if(!C.length)return 0;
 const run=async()=>{const K=new Set([...NB_PX.K,...C.flatMap(c=>[c,...nbHeld(c)])]),D={},ms=[];let[y,m]=TODAY.slice(0,7).split('-').map(Number);for(let i=0;i<5;i++){ms.push(y+'-'+String(m).padStart(2,'0'));if(--m<1){m=12;y--}}
  const J=await Promise.all(ms.map(x=>pxMonth(x).catch(()=>null)));
  // 少一個月會把不相鄰的兩天當成隔一天，所以少了就不算；月初還沒有這個月的檔案除外
  if(!J.slice(1).every(Boolean)||!J[0]&&typeof CK!='undefined'&&CK&&CK.d>ms[0]+'-05'){for(const c of C)NB_F[c]=Date.now();return 1}
  for(const j of J){if(!j)continue;const ix=[];j.codes.forEach((c,i)=>{if(K.has(c))ix.push([c,i])});for(const d in j.d){const a=j.d[d],o=D[d]=D[d]||{};for(const[c,i]of ix)if(a[i]!=null)o[c]=+a[i]}}
  NB_PX={K,D};return 1};
 NB_Q=run();try{return await NB_Q}finally{NB_Q=null}}
// 兩組漲跌的相關係數（-1～1）；沒有變化的算不出來＝null
function nbR(A,B){const n=A.length;if(n<2)return null;const a=A.reduce((s,v)=>s+v,0)/n,b=B.reduce((s,v)=>s+v,0)/n;let p=0,x=0,y=0;for(let i=0;i<n;i++){p+=(A[i]-a)*(B[i]-b);x+=(A[i]-a)**2;y+=(B[i]-b)**2}return x>0&&y>0?p/Math.sqrt(x*y):null}
// {avg 平均, n 算了幾檔, top:[代號, 相關], less:[代號…] 資料不夠的, d 到哪一天}；算不出來＝null
function nbCor(c){c=cU(c);const H=nbHeld(c);if(!H.length||!nbHas(c))return null;const D=NB_PX.D,T=Object.keys(D).sort().slice(-NB_DAYS-1);if(T.length<NB_MIN+1)return null;
 const F={},px=(x,d)=>{const v=D[d][x];return v>0?v*(F[x+d]??(F[x+d]=typeof ckAdjF=='function'?ckAdjF(x,d,'f'):1)):null},R=x=>T.slice(1).map((d,i)=>{const a=px(x,T[i]),b=px(x,d);return a&&b?b/a-1:null}),me=R(c),L=[],less=[];
 for(const h of H){const r=R(h),A=[],B=[];me.forEach((v,i)=>{if(v!=null&&r[i]!=null){A.push(v);B.push(r[i])}});const z=A.length>=NB_MIN?nbR(A,B):null;z==null?less.push(h):L.push([h,z])}
 if(!L.length)return null;L.sort((a,b)=>b[1]-a[1]);return{avg:L.reduce((s,x)=>s+x[1],0)/L.length,n:L.length,top:L[0],less,d:T[T.length-1]}}
const nbCorTxt=(c,z)=>`和主動持股近 ${NB_DAYS} 日的相關：平均 ${z.avg.toFixed(2)}，最像 ${z.top[0]} ${nameOf(z.top[0])}（${z.top[1].toFixed(2)}）`;
function nbCorHtml(c){if(nbOff()||!nbHeld(c).length)return'';const z=nbCor(c);if(!z)return nbHas(c)?'<div class=h>和主動持股的相關：歷史股價不夠，算不出來。</div>':NB_F[cU(c)]?'<div class=h>和主動持股的相關：讀不到歷史股價，連上網路再看。</div>':'';const hi=z.avg>NB_COR;
 return`<div class="${hi?'wn':'tmr'}">${hi?'⚠️ ':''}${esc(nbCorTxt(c,z))}${hi?'。漲跌太同步，多買這檔分散不了風險。':''}${tipI(`這檔和你每一檔主動持股，每天漲跌的相似程度：1＝同漲同跌，0＝沒有關係。平均超過 ${NB_COR} 會提醒。\n只是提醒，不影響能不能買。大盤急跌的期間，所有股票的相關都會偏高。${z.less.length?'\n歷史股價不夠、沒有算進來的：'+z.less.join('、'):''}`,'相關')}</div>`}
// 評估頁畫好之後載入；載好重畫（正在打字就不畫）
function nbAfter(C){nbLoad(C).then(n=>{if(!n||!$('asOv')||$('asOv').style.display!='flex'||!document.querySelector('#asOvB .evc')||($('evIn')||{}).value)return;const b=$('asOvB'),y=b.scrollTop;evRender();b.scrollTop=y},()=>{})}

// ---------- 畫面：記買進選「不歸類」時要填的
function nbUForm(a,c){if(!a.rev)a.rev=ckAddD(TODAY,NB_REV);const h=holdings(S).find(o=>o.ac=='a'&&cU(o.n)==c&&o.q>0),w=nbWhy(a);
 return`<div class=h>不歸類＝不套策略，只看停損和重新評估日，績效單獨算。</div>${nbScoreHtml()}${h?`<div class=h>這檔原本的 ${R(h.q)} 股還沒有論點，會一起歸入。</div>`:''}
  <label>停損價（一定要填）${asAtIn('ustop','number','收盤跌破就全部賣出')}</label><div id=nbQ></div>
  <label>重新評估日${asAtIn('rev','date')}</label><label>為什麼買${asAtIn('why','','例如：新產品明年放量，估值比同業低')}</label><label>什麼情況代表我錯了${asAtIn('wrongIf','','寫得出數字和日期最好')}</label>`}
// 停損離成交價多遠、最多可以買幾股、每筆風險有沒有超過
function nbQPrev(a){const el=$('nbQ');if(!el)return;const c=cU(a.c),s=num(a.ustop),p=num(a.px),q=num(a.q);if(!(s>0)||!(p>0)){el.innerHTML='<div class=h>填停損價後，算最多可以買幾股。</div>';return}if(s>=p){el.innerHTML=`<div class=wn>停損價要低於成交價 ${f2(p)}</div>`;return}
 const z=stBuyQty(S,c,coU(),p,s,1),g=`停損離成交價 −${((1-s/p)*100).toFixed(1)}%`;el.innerHTML=!z||z.q==null?`<div class=h>${g}</div>`:z.block?`<div class=h>${g}</div><div class=bad>⛔ ${esc(z.block)}</div>`:`<div class=h>${g}｜最多 <b>${R(z.q)} 股</b>（受限於${esc(z.by)}；每筆最多虧主動部位的 ${ST_U_RISK}%）</div>${z.warn?`<div class=wn>⚠️ ${esc(z.warn)}</div>`:''}${z.rwarn?`<div class=wn>⚠️ ${esc(z.rwarn)}</div>`:''}${q>z.q?`<div class=wn>⚠️ 這筆 ${R(q)} 股，超過 ${R(z.q)} 股</div>`:''}`}

// ---------- 已經持有、沒有論點的股票建「不歸類」論點（個股頁）：先填停損和重新評估日才建立
let NBU=null;
window.nbUOpen=c=>{c=cU(c);if(asThesisOf(S,c))return;NBU={c,stop:'',rev:ckAddD(TODAY,NB_REV),why:'',wrongIf:''};const px=evPx(c);
 asOvOpen(`<div class=ovh><button onclick="asStock('${c}','a')">✕</button><b>📌 ${esc(c)} ${esc(nameOf(c))}：不歸類</b></div>
  <div class=h>不套策略，只看停損和重新評估日，績效單獨算。原本的交易和撥款前的持股會一起歸入。</div>
  <label>停損價（收盤跌破就全部賣出）<input type=number step=any inputmode=decimal oninput="NBU.stop=this.value;nbUHint()"></label><div class=h id=nbUH>${px!=null?'現價 '+f2(px):''}</div>
  <label>重新評估日<input type=date value="${NBU.rev}" min="${ckAddD(TODAY,1)}" oninput="NBU.rev=this.value"></label>
  <label>為什麼買<textarea rows=2 style="width:100%" oninput="NBU.why=this.value"></textarea></label><label>什麼情況代表我錯了<textarea rows=2 style="width:100%" placeholder="寫得出數字和日期最好" oninput="NBU.wrongIf=this.value"></textarea></label>
  <div class=asbtn><button class=pri onclick="nbUGo()">建立論點</button><button onclick="asStock('${c}','a')">取消</button></div>`)};
window.nbUHint=()=>{const el=$('nbUH');if(!el||!NBU)return;const s=num(NBU.stop),px=evPx(NBU.c);el.innerHTML=px==null?'':`現價 ${f2(px)}`+(s>0?s>=px?'｜<b class=bad>現價已經跌破這個停損：建立後會馬上列進要賣的單</b>':`｜離停損 −${((1-s/px)*100).toFixed(1)}%`:'')};
window.nbUGo=()=>{const z=NBU;if(!z||asThesisOf(S,z.c))return;const s=num(z.stop);if(!(s>0)){toast('請先填停損價',0);return}if(!/^\d{4}-\d{2}-\d{2}$/.test(z.rev)||z.rev<=TODAY){toast('重新評估日要在今天之後',0);return}NBU=null;asNewTh(z.c,ST_U,{stop:s,reviewD:z.rev,why:z.why.trim(),wrongIf:z.wrongIf.trim()})};
