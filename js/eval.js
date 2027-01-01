// ================= 🔍 評估新股票（2026-11-13）=================
// App 先給結論：策略矩陣（只列【選什麼】沒有 ❌ 的策略，依證據等級排序）→ 選一個策略的完整檢核與第 1 批買進試算 → 結論（⛔／⏳／✅）。
// 三種開法：從股票（輸入代號，最多 3 檔、同一個策略）、從策略（全市場今天【選什麼】沒有 ❌、【何時買】成立的股票）、
// 📰 週報候選（2026-12-02，wk-cand.js：財報情報週報的全部候選，每檔標符合或最接近的策略）。
// 從股票有兩種看法（EV.view）：先看公司（不套策略，company.js；第一次輸入代號時的預設）、用策略檢核（帶策略進來時的預設）；同一次使用會記得上次選的。
// 不建論點、不記交易；問 AI、建立規劃中論點在 PR 乙。
const EV_GR=[['pre','有初步證據'],['neu','中性'],['few','樣本太少'],['none','沒有回測']];
// 按鈕上的策略名稱：括號裡的補充說明省略
const evNm=st=>String(st.name||'').replace(/\s*[（(].*$/,'').trim()||st.id,evGrS=sid=>evGr(sid)?evGrN(sid):'';
const evGr=sid=>(S.stEvid||{})[sid]||'',evGrN=sid=>(EV_GR.find(x=>x[0]==evGr(sid))||[0,'證據未標'])[1],evRank=sid=>{const i=EV_GR.findIndex(x=>x[0]==evGr(sid));return i<0?8:i};
const EV_TECH=/電子|半導體|光電|電腦|通信|資訊服務|數位雲端/;
let EV={mode:'stock',view:'co',codes:[],sid:'',all:0,tech:1,scan:null,scanSid:''};
// 條件狀態：1 符合、0 不符合、-1 缺資料（可以補）、-2 要自己判斷、-3 等資料累積
const evOne=i=>i.r?(i.r.v===true?1:i.r.v===false?0:typeof ckFixable=='function'&&ckFixable(i.r)?-1:-3):-2;
// 一檔 × 一個策略
function evCheck(c,st){c=cU(c);const G=ckGroups(st,c),out={c,st,G,sel:null,lack:[],no:[],bad:[],v:'',why:''};
 for(const g of G){const L=g.items.map(i=>Object.assign({s:evOne(i)},i));g.L=L;
  if(g.need=='none'){for(const i of L)if(i.s==1)out.no.push(i.t);continue}
  const its=/依序/.test(g.rule||'')?L.slice(0,1):L,n=g.need=='all'?its.length:Math.min(+g.need||0,its.length);if(!n)continue;
  const ok=its.filter(i=>i.s==1).length,bad=its.filter(i=>i.s==0),pend=its.filter(i=>i.s<0);
  if(/選什麼/.test(g.sec))out.sel={ok,bad:bad.length,pend:pend.length,n:its.length,badT:bad.map(i=>i.t)};
  if(ok>=n)continue;if(its.length-bad.length<n)out.bad.push({sec:g.sec,t:bad.map(i=>i.t)});else out.lack.push(...pend.slice(0,n-ok).map(i=>({sec:g.sec,t:i.t,s:i.s})))}
 const cl=t=>String(t).replace(/〔.〕/g,'');
 if(out.no.length){out.v='bad';out.why='【不買】成立：'+out.no.map(cl).join('、')}
 else if(out.bad.length){const b=out.bad[0];out.v='bad';out.why=(/選什麼/.test(b.sec)?'【選什麼】不符合：':/何時買|進場|第/.test(b.sec)?`【${b.sec}】還沒到：`:`【${b.sec}】不符合：`)+b.t.map(cl).join('、')}
 else if(out.lack.length){out.v='wait';out.why=`還差 ${out.lack.length} 項要補：`+out.lack.map(x=>cl(x.t)).join('、')}
 else{out.v='ok';out.why='條件都符合'}
 // 再用論點卡的同一套判斷核對一次（暫時的規劃中論點，不存檔）
 if(out.v=='ok'&&typeof ckVerdict=='function')try{const v=ckVerdict({id:'__ev',code:c,sid:st.id,sver:st.ver,status:'plan',met:[],plan:[]});if(v&&v.cls!='ok'){out.v=v.cls=='bad'?'bad':'wait';out.why=String(v.t||'').replace(/^\S+\s*/,'')}}catch(e){}
 return out}
// 現價：存的價格和網頁最新收盤取比較新的（pxNow），都沒有時用檢核資料的收盤
const evPx=c=>{try{const P=pxNow(c);return P?P.v:null}catch(e){return null}};
// 第 1 批買進試算
// 第 1 批買進試算（2026-11-23 改用共用的 stBuyQty：停損太近用預設停損算、受個股／主題／壓力虧損上限限制、風險上限擋下）
function evBuy(c,st){const px=evPx(c);if(px==null)return null;const sc=typeof stStopCalc=='function'?stStopCalc(st,c,px):null,stop=sc&&sc.v!=null?sc.v:null;
 const E=stExposure(S),pl=stPlanDef(st),f1=pl&&pl.length?(+pl[0].pct||100)/100:1,z=stBuyQty(S,c,st,px,stop,f1),all=stBuyQty(S,c,st,px,stop,1);
 const q=z?z.q:null,by=z?z.by:'',g=stGrpOf(S,c)[0],H=z?z.H:null,room=z?z.room:null,add=q?q*px:0,rg=z?z.gap:null;
 return{px,stop,stopT:sc&&sc.t,q,by,warn:z?z.warn:'',block:z?z.block:'',rwarn:z?z.rwarn:'',qAll:all&&all.q0,f1,batches:pl?pl.length:1,pct0:E.tot>0?(E.by[c]||0)/E.tot*100:0,pct1:E.tot>0?((E.by[c]||0)+add)/E.tot*100:0,cap:stCapStock(S,c,st),g,g0:g&&E.tot>0?(E.grp[g]||0)/E.tot*100:null,g1:g&&E.tot>0?((E.grp[g]||0)+add)/E.tot*100:null,gc:g?stCapGroup(S,g,st):null,dH:H&&H.q!=null&&q&&rg!=null?q*(px*rg/100)*H.q:null,room}}
const evOn=()=>(S.strategies||[]).filter(s=>+s.on).sort((a,b)=>evRank(a.id)-evRank(b.id)||(a.id<b.id?-1:1));
// 策略矩陣：每個策略【選什麼】的狀態
function evMatrix(c){return evOn().map(st=>{const r=evCheck(c,st);return{st,r,fit:!!r.sel&&r.sel.bad==0}})}
// 從策略：全市場今天【選什麼】沒有 ❌、【何時買】也成立（只剩缺資料或要自己判斷的也列，標出差幾項）
function evScan(st){const out=[];if(!CK||!CK.s)return out;const iJ=CK.f.indexOf('jp');
 for(const c in CK.s){if(!/^\d{4}$/.test(c))continue;if(iJ>=0&&CK.s[c][iJ])continue;if(EV.tech&&!EV_TECH.test((typeof IND!='undefined'&&IND[c])||''))continue;
  const r=evCheck(c,st);if(r.v=='bad')continue;out.push({c,r,n:r.lack.length})}
 return out.sort((a,b)=>a.n-b.n||(a.c<b.c?-1:1))}
const evIc=s=>s==1?'✅':s==0?'❌':s==-2?'✋':'⏳';
// 美股：App 沒有美股策略規則，選了就整理問題給 AI（us-ui.js 的 usAskText）
const evUsOn=()=>typeof avOn=='function'&&avOn()&&typeof usAsk=='function';
function evUsHits(V){if(!evUsOn()||!/^[A-Z][A-Z.\-]{0,6}$/.test(V))return[];const P=USDT.px&&USDT.px.px||{},H=[...new Set(S.us.accts.flatMap(a=>usClean(a.items).map(x=>x.n)))],L=[...new Set(H.concat(Object.keys(P)))].filter(c=>c.startsWith(V)&&!STK[c]);return L.sort((a,b)=>(b==V)-(a==V)||a.length-b.length||(a<b?-1:1)).slice(0,4)}
function evCodeIn(){return`<div class=chips>${EV.codes.map(c=>`<span class="thc on">${esc(c)} ${esc(nameOf(c))} <a href="#" onclick="evDel('${c}');return false">✕</a></span>`).join('')}</div>${EV.codes.length<3?`<input id=evIn placeholder="代號或名字（最多 3 檔）${evUsOn()?'；美股打代號':''}" oninput="evSug(this.value)" style="width:100%"><div class=chips id=evSug></div>`:''}`}
window.evSug=v=>{const el=$('evSug');if(!el)return;v=String(v||'').trim();const V=v.toUpperCase(),hits=[];if(v){if(STK[V]&&!EV.codes.includes(V))hits.push(V);const asc=/^[0-9A-Z]+$/.test(V);for(const c in STK){if(hits.length>=6)break;if(c!=V&&(asc?c.startsWith(V):STK[c].includes(v))&&!EV.codes.includes(c))hits.push(c)}}
 el.innerHTML=hits.map(c=>`<button onclick="evAdd('${c}')">${c} ${esc(STK[c]||'')}</button>`).join('')+evUsHits(V).map(c=>`<button onclick="usAsk('eval','${esc(c)}')">${esc(c)} 美股 → 問 AI</button>`).join('')};
window.evAdd=c=>{c=cU(c);if(!EV.codes.includes(c)&&EV.codes.length<3)EV.codes.push(c);evRender()};
window.evDel=c=>{EV.codes=EV.codes.filter(x=>x!=c);evRender()};
window.evSet=(k,v)=>{EV[k]=v;if(k=='mode'||k=='tech')EV.scan=null;evRender()};
window.evOpen=o=>{o=o||{};EV=Object.assign({},EV,{src0:o.src0||'stock',codes:(o.codes||[]).map(cU).slice(0,3),sid:stStrat(S,o.sid)?o.sid:EV.sid||'',view:o.view||(stStrat(S,o.sid)?'st':o.codes&&o.codes.length?'co':EV.view),mode:o.mode||(o.codes&&o.codes.length?'stock':EV.mode),scan:null});evRender()};
window.evRunScan=()=>{const st=stStrat(S,EV.sid);if(!st)return;$('evScan').innerHTML='<div class=h>計算中…</div>';setTimeout(()=>{EV.scan=evScan(st);EV.scanSid=st.id;evRender()},30)};
// 一檔的完整檢核卡
function evCard(c,st){const r=evCheck(c,st),b=evBuy(c,st),ic={ok:'✅',wait:'⏳',bad:'⛔'}[r.v],T0=asThesisOf(S,c);
 const grp=r.G.map(g=>`<div class=sub>【${esc(g.sec)}】${g.need=='none'?'（任一項成立就不買）':''}</div>${g.L.map((i,k)=>`<div class=ckl>${/依序/.test(g.rule||'')&&k>0?'<span class=h>':''}${evIc(g.need=='none'?(i.s==1?0:i.s==0?1:i.s):i.s)} ${typeof ckT=='function'?ckT(i.t):esc(i.t)}${i.r&&(i.r.why||i.r.miss)?`<div class=h>${esc(i.r.why||'')}${i.r.miss?' '+esc(i.r.miss):''}</div>`:''}${/依序/.test(g.rule||'')&&k>0?'</span>':''}</div>`).join('')}`).join('');
 const by=b?`<div class=sub>第 1 批買進試算（收盤確認、隔天開盤執行）</div>${b.block?`<div class=bad>⛔ ${esc(b.block)}</div>`:''}${b.warn?`<div class=wn>⚠️ ${esc(b.warn)}</div>`:''}${b.rwarn?`<div class=wn>⚠️ ${esc(b.rwarn)}</div>`:''}<div class=tmr>參考價 ${f2(b.px)}｜停損 ${b.stop!=null?f2(b.stop)+'（'+esc(b.stopT||'')+'）':'—'}｜${b.q?`第 1 批 <b>${b.q.toLocaleString()} 股</b>（約 ${W2(b.q*b.px)} 萬；受限於${esc(b.by)}${b.batches>1?`；${b.batches} 批全部約 ${b.qAll.toLocaleString()} 股`:''}）`:'算不出建議股數'}</div>${b.q?`<div class=tmr>買進後占主動 ${b.pct0.toFixed(1)}% → ${b.pct1.toFixed(1)}%（上限 ${b.cap}%）${b.g?`；主題「${esc(b.g)}」${b.g0.toFixed(1)}% → ${b.g1.toFixed(1)}%（上限 ${b.gc}%）`:''}${b.dH!=null?`；壓力虧損 +${W2(b.dH)} 萬（剩下 ${b.room!=null?W2(b.room):'—'} 萬）`:''}</div>`:''}`:'<div class=h>沒有現價，算不出買進試算</div>';
 const pz=nbPz(st)&&!(T0&&T0.status=='hold'),go=r.v=='ok'&&b&&b.q>0&&!b.block&&!T0?`<button${pz?'':' class=pri'} onclick="asClose();asTradeOpen({k:'buy',c:'${c}',ac:'a',sid:'${st.id}',q:${b.q}})">＋記交易（第 1 批 ${b.q.toLocaleString()} 股）</button>`:'';
 return`<div class="asth evc"><b>${esc(c)} ${esc(nameOf(c))}</b> <button class=lk onclick="grpAsk('${c}')" title="所屬主題：族群上限、主題占比用">🏷 ${esc(stGrpOf(S,c)[0])}</button> ${T0?`<span class="thc on">已有 ${esc(T0.id)}（${esc(stSidN(T0))}）</span>`:''}${(CK&&CK.s&&CK.s[c])?'':' <span class=wn>不在檢核資料裡：條件都是「資料不足」，不能當成通過</span>'}
  <div class="${r.v=='ok'?pz?'wn':'ok':r.v=='bad'?'wn':'h'}" style="margin:4px 0"><b>${pz&&r.v=='ok'?'⏸ 先不買':ic+' '+(r.v=='ok'?'可以買':r.v=='bad'?'現在不買':'只差資料')}</b>：${esc(r.why)}${pz?`${r.v=='ok'?'，但':'。另外，'}${esc(st.id)} 目前暫停新買進`:''}</div>${nbCorHtml(c)}
  ${by}<details><summary>完整條件（${esc(st.id)}）</summary>${grp}</details><div class=asbtn>${go}<button onclick="evAsk('${c}')">🤖 ${EV_ASK[r.v]}</button>${typeof wlBtn=='function'?wlBtn(c,st.id):''}</div>${r.v!='ok'?`<div class=h>策略還在測試。想先寫成規劃：按「👀 加入觀察」，再從觀察名單「📋 轉成規劃中」；判斷不是 ✅ 的會標「規則外觀察」，績效另外算。想了解公司本身，切到「先看公司」。</div>`:''}<div id="evAi_${c}"></div></div>`}
// 關掉策略頁的人：只留「先看公司」
const evNS=()=>typeof asNS=='function'&&asNS();
function evRender(){const L=evOn(),c0=EV.codes[0];if(evNS()){EV.view='co';if(EV.mode=='strat')EV.mode='stock'}let h=`<div class=ovh><button onclick="asClose()">✕</button><div><b>🔍 評估</b></div></div>
 <div class=h>先看公司：只列數字，不套策略。${evNS()?'':'用策略檢核：App 照你的策略規則判斷能不能買。'}${evUsOn()?'美股選了會整理成問題給 AI。':''}</div>
 <div class=chips><button class="${EV.mode=='stock'?'pri':''}" onclick="evSet('mode','stock')">從股票</button>${evNS()?'':`<button class="${EV.mode=='strat'?'pri':''}" onclick="evSet('mode','strat')">從策略找股票</button>`}${typeof wkHtml=='function'&&typeof prvOn=='function'&&prvOn()?`<button class="${EV.mode=='wk'?'pri':''}" onclick="evSet('mode','wk')">📰 週報候選</button>`:''}</div>`;
 if(typeof wlHtml=='function'&&(EV.mode=='strat'||EV.mode=='stock'&&!EV.codes.length))h+=wlHtml();
 if(!L.length&&EV.mode!='stock'){asOvOpen(h+stEmptyHtml());return}
 if(EV.mode=='stock'){h+=evCodeIn();
  if(EV.codes.length&&!evNS())h+=`<div class=aiseg style="margin:8px 0"><button class="${EV.view=='co'?'on':''}" onclick="evSet('view','co')">先看公司</button><button class="${EV.view=='st'?'on':''}" onclick="evSet('view','st')">用策略檢核</button></div>`;
  if(EV.codes.length&&EV.view=='co'){coLoad();const n=coAskL().length;h+=(n>1?`<div class=asbtn><button class=pri onclick="coAsk()">🤖 問 AI：這 ${n} 檔一起</button></div>`:'')+EV.codes.map(coCard).join('')}
  else if(EV.codes.length&&!L.length)h+=stEmptyHtml();
  else if(EV.codes.length){nbAfter(EV.codes);const M=evMatrix(c0),fit=M.filter(x=>x.fit),no=M.filter(x=>!x.fit);if(!EV.sid||!L.some(s=>s.id==EV.sid))EV.sid=(fit.find(x=>!nbPz(x.st))||fit[0]||M[0]||{st:{}}).st.id||'';
   h+=`<div class=sub>${esc(c0)} ${esc(nameOf(c0))} 適合哪個策略（【選什麼】沒有 ❌；依證據等級排序）</div>${fit.length?fit.map(x=>`<div class=tmr><button class="${EV.sid==x.st.id?'pri':''}" onclick="evSet('sid','${x.st.id}')">${nbIc(x.st)}${esc(x.st.id+' '+evNm(x.st))}</button> <span class=h>${evGrS(x.st.id)?esc(evGrS(x.st.id))+'｜':''}選什麼 ✅ ${x.r.sel.ok}／${x.r.sel.n}${x.r.sel.pend?`，${x.r.sel.pend} 項要補`:''}</span></div>`).join(''):'<div class=wn>目前沒有策略的【選什麼】適合這檔。</div>'}
   ${no.length?`<details ${EV.all?'open':''} ontoggle="EV.all=this.open?1:0"><summary class=h>不適合：${no.map(x=>esc(x.st.id)).join('、')}</summary>${no.map(x=>`<div class=tmr><button class="${EV.sid==x.st.id?'pri':''}" onclick="evSet('sid','${x.st.id}')">${nbIc(x.st)}${esc(x.st.id+' '+evNm(x.st))}</button> <span class=h>${evGrS(x.st.id)?esc(evGrS(x.st.id))+'｜':''}❌ ${esc(x.r.sel?x.r.sel.badT.map(t=>t.replace(/〔.〕/g,'')).join('、'):'沒有【選什麼】')}</span></div>`).join('')}</details>`:''}`;
   const st=stStrat(S,EV.sid);if(st){if(evGr(st.id)&&evRank(st.id)>=2)h+=`<div class=wn>${esc(st.id)} 的證據等級是「${esc(evGrN(st.id))}」；新資金建議優先給證據等級較高的策略。</div>`;h+=EV.codes.map(c=>evCard(c,st)).join('')}}
  else h+='<div class=h>輸入代號或名字，最多 3 檔。</div>';h+=evPlanHtml()}
 else if(EV.mode=='wk')h+=wkHtml();
 else{const st=stStrat(S,EV.sid)||L[0];if(st)EV.sid=st.id;
  h+=`<div class=chips>${L.map(s=>`<button class="${EV.sid==s.id?'pri':''}" onclick="evSet('sid','${s.id}');EV.scan=null;evRender()">${nbIc(s)}${esc(s.id+' '+evNm(s))}${evGrS(s.id)?` <small>${esc(evGrS(s.id))}</small>`:''}</button>`).join('')}</div>
  ${nbPz(st)?`<div class=wn>⏸ ${esc(st.id)} 目前暫停新買進：找到的先追蹤，不買。</div>`:''}<label class=ck><input type=checkbox ${EV.tech?'checked':''} onchange="evSet('tech',this.checked?1:0)">只看科技類（電子、半導體、光電、電腦、通信、資訊服務、數位雲端）</label>
  <div class=h>列出全市場今天【選什麼】沒有 ❌、【何時買】成立、【不買】沒有成立的股票（缺資料或要自己判斷的也列，標出差幾項）。檢核資料是 ${CK?esc(asD(CK.d)):'—'} 收盤；跳動保險標記的股票不列。</div>
  <div class=asbtn><button class=pri onclick="evRunScan()">🔎 找 ${esc(st?st.id:'')} 今天符合的股票</button></div><div id=evScan>${EV.scan&&EV.scanSid==EV.sid?(EV.scan.length?`<div class=sub>${EV.scan.length} 檔（全部符合 ${EV.scan.filter(x=>!x.n).length} 檔）</div>`+EV.scan.slice(0,EV.more?9999:40).map(x=>`<div class=tmr><a href="#" onclick="evOpen({codes:['${x.c}'],sid:'${EV.sid}',mode:'stock',src0:'screen'});return false"><b>${esc(x.c)} ${esc(nameOf(x.c))}</b></a> ${x.n?`<span class=h>差 ${x.n} 項：${esc(x.r.lack.map(z=>z.t.replace(/〔.〕/g,'')).join('、').slice(0,60))}</span>`:'<span class=ok>✅ 條件都符合</span>'}${typeof wlMini=='function'?wlMini(x.c,EV.sid):''}</div>`).join('')+(EV.scan.length>40?`<div class=asbtn><button onclick="EV.more=EV.more?0:1;evRender()">${EV.more?'只列前 40 檔':`顯示全部 ${EV.scan.length} 檔`}</button></div>`:''):'<div class=h>今天沒有符合的股票。</div>'):''}</div>`}
 asOvOpen(h)}

// ================= 問 AI（q:'eval'，2026-11-13 乙）=================
// 三種結論都可以問，問的事不同：⏳ 只補缺的資料；⛔ 核對造成不買的資料、什麼時候會符合；✅ 核對資料和不買的理由。
// 2026-12-25 縮短：只補資料、核對資料；公司本身好不好改問「先看公司」（company.js）
const EV_ASK={wait:'問 AI：補缺的資料',bad:'問 AI：核對不買的原因',ok:'問 AI：核對資料和不買的理由'};
window.evAsk=c=>{const cs=c?[cU(c)]:EV.codes.slice();if(!cs.length||!EV.sid)return;AA_CTX={from:'eval',view:'st',src0:EV.src0||'stock'};asClose();aiOpen({q:'eval',codes:cs,sid:EV.sid,from:'eval'})};
// 問 AI 畫面裡的股票與策略
function aaEvPick(){const L=evOn();return`<div class=sub>股票與策略</div>${AA.codes.length?`<div>${AA.codes.map(c=>esc(c+' '+nameOf(c))).join('、')}</div>`:'<div class=wn>先到資產頁底下「🔍 評估」選股票，再按「問 AI」。</div>'}
 <select onchange="aaSet('sid',this.value)">${L.map(s=>`<option value="${s.id}" ${AA.sid==s.id?'selected':''}>${esc(s.id+' '+s.name)}（${esc(evGrN(s.id))}）</option>`).join('')}</select>`}
// 第 1 批買進試算（文字版）
function aaEvLine(c,st){const b=evBuy(c,st);if(b&&b.block)return`第 1 批買進試算（App 算的）：⛔ ${b.block}，現在不能買`;if(!b||!b.q)return'';return`第 1 批買進試算（App 算的）：參考價 ${f2(b.px)}、停損 ${b.stop!=null?f2(b.stop)+'（'+b.stopT+'）':'—'}、第 1 批 ${AA.amt?b.q.toLocaleString()+' 股（受限於'+b.by+'）':'（股數不附）'}；買進後這檔占主動 ${b.pct0.toFixed(1)}% → ${b.pct1.toFixed(1)}%（上限 ${b.cap}%）${b.g?`；主題「${b.g}」${b.g0.toFixed(1)}% → ${b.g1.toFixed(1)}%（上限 ${b.gc}%）`:''}${b.warn?`；⚠️ ${b.warn}`:''}${b.rwarn?`；⚠️ ${b.rwarn}`:''}`}
// 回答格式裡依判斷多出來的段落：⛔ 什麼時候會符合、✅ 不買的理由
function aaEvAF(){const st=stStrat(S,AA.sid);if(!st)return[];const v=aaCodes().map(c=>evCheck(c,st).v),o=[];if(v.includes('bad'))o.push('什麼時候會符合：⛔ 的每檔一行，寫條件和最快的日期，用【推論】開頭。');if(v.includes('ok'))o.push('不買的理由：✅ 的每檔 2 點，每點一行，附數字或事實。');return o}
function aaEvAsk(ex){const st=stStrat(S,AA.sid),C=aaCodes();if(!st)return'【要你做的事】（先選策略）';if(!C.length)return'【要你做的事】（先到「🔍 評估」選股票）';
 const R=C.map(c=>({c,r:evCheck(c,st)})),by=k=>R.filter(x=>x.r.v==k),cl=t=>String(t).replace(/〔.〕/g,''),nm=x=>`${x.c} ${nameOf(x.c)}`;
 const L=[`【App 的判斷】（照 ${st.id} ${st.name} v${st.ver} 的規則；證據等級：${evGrN(st.id)}）`];
 for(const x of R)L.push(`- ${nm(x)}：${{ok:'✅ 可以買',wait:'⏳ 只差資料',bad:'⛔ 現在不買'}[x.r.v]}｜${x.r.why}`);if(nbPz(st))L.push(`- 這個策略我目前暫停新買進：條件符合也先不買，這次只是核對`);
 L.push('','【要你做的事】每一項都附來源和日期');let n=0;const N=()=>++n,W=by('wait'),B=by('bad'),O=by('ok'),who=X=>X.length<R.length?`（${X.map(nm).join('、')}）`:'';
 if(W.length)L.push(`${N()}. 只查還缺的項目${who(W)}：${[...new Set(W.flatMap(x=>x.r.lack.map(z=>cl(z.t))))].join('、')}。`);
 if(B.length)L.push(`${N()}. 造成「不買」的那幾條，App 用的資料對不對${who(B)}。`,`${N()}. 要變成怎樣、最快哪一天，這幾條才會符合${who(B)}（引用上面的條件原文）。`);
 if(O.length)L.push(`${N()}. App 用的資料對不對，有沒有一次性因素讓數字失真（存貨跌價、匯兌、業外、認列時點）${who(O)}。`,`${N()}. 最強的 2 個不買理由，各附一個數字或事實${who(O)}。`);
 L.push(`回答開頭請先用三行：① 資料有沒有錯 ② ${W.length?'缺的項目查到幾項、查不到幾項':B.length?'造成「不買」的那幾條對不對':'有沒有一次性因素'} ③ App 的判斷會不會改變。之後才寫細節。${ex?'\n補充：'+ex:''}`);
 return L.join('\n')}

// ---------- 匯入檢查（ai-import.js 呼叫）
const EV_PLAN_MAX=5;
// EPS 沒有寫明機構和日期的剔除（評估新股票時是錯誤，不只是疑點）
function evImpPre(P){for(const it of P.ol||[]){if(it.err.length||!it.eps)continue;const bad=it.eps.filter(e=>aiNoSrc(e.src)||e.noD);if(!bad.length)continue;
 it.eps=it.eps.filter(e=>!bad.includes(e));it.warn.push(`❌ 剔除 ${bad.map(e=>`${e.y} 年 EPS ${e.v}`).join('、')}：沒有寫明機構和日期`);if(!it.eps.length&&!it.guide&&!(it.attr&&Object.keys(it.attr).length))it.err.push('剔除沒有來源的 EPS 後，沒有可以匯入的內容')}}
// 條件狀態：好＝一般條件符合、【不買】沒有成立
const evGood=(g,i)=>g.need=='none'?i.s==0:i.s==1;
function evStat(c,st){const m={};for(const g of evCheck(c,st).G)for(const i of g.L)m[g.sec+'｜'+i.t]=evGood(g,i);return m}
function evImpFlag(P,sus){const sidOf=c=>{const t=(P.th||[]).find(z=>z.c==c&&z.sid);return t?t.sid:(AA&&AA.q=='eval'&&AA.sid?AA.sid:(asThesisOf(S,c)||{}).sid)};
 const pairs=c=>{const sid=sidOf(c),st=sid&&stStrat(S,sid);return st?[[c,st]]:[]};
 // 只因為這一筆 AI 資料才變成符合的條件 → 這一筆預設不勾，逐條列出
 const items=[...(P.ol||[]).map(it=>[it,pairs(it.c)]),...(P.tm||[]).map(it=>[it,[...new Set((P.th||[]).map(z=>z.c).concat(AA&&AA.q=='eval'?AA.codes:[]))].filter(c=>((S.attr||{})[c]||{}).theme==it.n).flatMap(pairs)])];
 for(const[it,PR]of items){if(it.err.length||!PR.length)continue;const fl=[];
  for(const[c,st]of PR){const a=evStat(c,st),S0=S,on=new Map();for(const t of['tr','th','up','ev','ol','tm','sg','rv','mn'])for(const z of P[t]||[]){on.set(z,z.on);z.on=z===it?1:0}
   let b=null;try{S=clone(S0);if(typeof CKM!='undefined')for(const k in CKM)delete CKM[k];aiApplyTo(P);b=evStat(c,st)}catch(e){console.warn('evImpFlag',e)}finally{S=S0;for(const[z,v]of on)z.on=v;if(typeof CKM!='undefined')for(const k in CKM)delete CKM[k]}
   if(b)for(const k in b)if(b[k]&&!a[k])fl.push(`${c} ${k.split('｜')[1].replace(/〔.〕/g,'')}`)}
  if(fl.length){it.evFlip=fl;sus(it,[`只因為這筆 AI 資料才變成符合：${fl.join('；')}`])}}
 // 論點：App 判斷是 ✅ 才預設勾；規劃中論點上限 5 個
 let n=(S.theses||[]).filter(T=>T.status=='plan').length;
 for(const it of P.th||[]){if(it.err.length||!it.st)continue;if(!it.merge&&!(it.conv&&it.conv.status=='plan')){if(++n>EV_PLAN_MAX){it.err.push(`規劃中論點已有 ${n-1} 個（上限 ${EV_PLAN_MAX}）：先在「🔍 評估 → 規劃中」放棄不要的，再匯入`);continue}}
  const r=evCheck(it.c,it.st);it.evV=r.v;if(r.v!='ok')sus(it,[`App 判斷${r.v=='bad'?'⛔ 現在不買':'⏳ 還差資料'}（${r.why}）；勾了會標「規則外觀察」，績效另外算`])}}

// ---------- 規劃中論點：放棄（不刪除，留紀錄看之後的變化）
window.evDrop=id=>{const T=stThesis(S,id);if(!T||T.status!='plan')return;const why=prompt(`放棄 ${T.id} ${cU(T.code)} ${nameOf(T.code)}？寫一句原因（可不填）`,'');if(why===null)return;
 const px=evPx(T.code);T.status='exit';T.exit=Object.assign({},T.exit||{},{date:TODAY,reason:'drop',px:px??'',note:String(why||'').trim()});save();toast(`已放棄 ${T.id}；在「🔍 評估」的放棄紀錄看之後的變化`,0);if(typeof stBuild=='function')try{stBuild()}catch(e){}if(typeof asCalc=='function')try{asCalc()}catch(e){}if($('asOvB')&&EV&&document.querySelector('#asOvB .evdrop'))evRender()};
const evDropped=()=>(S.theses||[]).filter(T=>T.status=='exit'&&T.exit&&T.exit.reason=='drop').sort((a,b)=>(b.exit.date||'')<(a.exit.date||'')?-1:1);
function evPlanHtml(){const P=(S.theses||[]).filter(T=>T.status=='plan'),D=evDropped();if(!P.length&&!D.length)return'';
 const pxN=evPx;
 return`<div class=evdrop><div class=sub>規劃中（${P.length}／${EV_PLAN_MAX}）</div>${P.length?P.map(T=>{const age=dDays(T.created||TODAY,TODAY);return`<div class=tmr><b>${esc(T.id)} ${esc(cU(T.code))} ${esc(nameOf(T.code))}</b>（${esc(stSidN(T))}${T.ovr?'，<span class=wn>規則外觀察</span>':''}）建立 ${age} 天${age>=60?' <span class=wn>超過 60 天沒有動作</span>':''} <button onclick="evOpen({codes:['${cU(T.code)}'],sid:'${T.sid}'})">🔍</button><button onclick="evDrop('${T.id}')">放棄</button></div>`}).join(''):'<div class=h>沒有</div>'}
 ${D.length?`<details><summary class=sub>放棄紀錄（${D.length}）</summary>${D.slice(0,20).map(T=>{const p0=num(T.exit.px),p1=pxN(T.code);return`<div class=tmr>${esc(T.exit.date||'')} ${esc(T.id)} ${esc(cU(T.code))} ${esc(nameOf(T.code))}（${esc(T.sid||'')}）：放棄時 ${p0!=null?f2(p0):'—'} → 現在 ${p1!=null?f2(p1):'—'}${p0&&p1?` <b class="${stCls(p1-p0)}">${aaPct?aaPct((p1/p0-1)*100):''}</b>`:''}${T.exit.note?`<div class=h>${esc(T.exit.note)}</div>`:''}</div>`}).join('')}<div class=h>放棄的論點不算策略績效；用來回頭看「不買」的決定對不對。</div></details>`:''}</div>`}
