// 策略日誌：畫面（只在專業版顯示）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/
// 依賴 ui.js 的 $、esc、inp、dIn、nameOf、W、W2、R、P1、upd、save、build、renderTrades、trEd、toast

let stTab=ls('lcst')||'perf',stFilter='all';const stOpen=new Set(),stLibOpen=new Set();
const stWs=()=>isS()?'loan':(['as','st','loan'].includes(ls('lcw'))?ls('lcw'):'as');
function stApplyWs(){const w=stWs();document.body.classList.toggle('ws-st',w=='st');document.body.classList.toggle('ws-as',w=='as');[['wsAS','as'],['wsST','st'],['wsLN','loan']].forEach(([id,k])=>{const e=$(id);if(e)e.className=w==k?'on':''})}
window.setWs=w=>{ls('lcw',w);stApplyWs();if(w=='st'){stBuild();stCalc()}else{try{lastHK=''}catch(e){}renderTrades();calc()}scrollTo(0,0)};
// 交易依據的小標籤（快速記交易時點選的）
const stRsChip=x=>x&&x.rs&&typeof asRsN=='function'?`<span class=rsc>${asRsN(x.rs)}</span>`:'';
window.setStTab=t=>{stTab=t;ls('lcst',t);stBuild();stCalc()};
const stTi=id=>(S.theses||[]).findIndex(t=>t.id==id),stSi=id=>(S.strategies||[]).findIndex(s=>s.id==id);
const stTxt=(p,v,ph,rows)=>`<textarea data-p="${p}" data-t="s" rows="${rows||2}" placeholder="${esc(ph||'')}">${esc(v||'')}</textarea>`;
const stSel=(p,v,opts)=>`<select data-p="${p}" data-t="s">${opts.map(([k,l])=>`<option value="${esc(k)}" ${String(v)==String(k)?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
const stPct=v=>v==null||isNaN(v)?'—':(v>=0?'+':'')+v.toFixed(1)+'%';
const stPp=v=>v==null||isNaN(v)?'—':(v>=0?'+':'')+v.toFixed(1)+' 個百分點';
const stCls=v=>v==null?'':v<0?'dn':'up';

// ---------- 交易紀錄的連動（結算頁）
function stChip(i){const x=S.trades[i];if(!x)return'';const T=x.thesisId?stThesis(S,x.thesisId):null;if(x.ac!='a'&&!T)return stRsChip(x);return stRsChip(x)+`<span class="thc ${T?'on':''}" onclick="edTr(${i})" title="投資論點（點 ✎ 修改）">${T?esc(T.id):'未分類'}</span><span id="ths${i}"></span>`}
function stTradeEd(i){const x=S.trades[i],c=cU(x.n),L=(S.theses||[]).slice().sort((a,b)=>(cU(b.code)==c)-(cU(a.code)==c));
 return`<div class=tre style="margin-top:2px"><label>投資論點${stSel('trades.'+i+'.thesisId',x.thesisId||'',[['','未分類']].concat(L.map(T=>[T.id,T.id+' '+cU(T.code)+' '+nameOf(T.code)+'｜'+stStatusN(T.status)])))}</label>${x.k=='buy'||x.k=='sell'?stBmField(x,'trades.'+i+'.bmPx'):''}</div>`}
// 交易當天的基準 ETF 價格：自動帶得到就只顯示，帶不到（或手動填過）才給輸入欄
function stBmField(x,p){const a=stBmPx(S,x.dt,null);return num(x.bmPx)==null&&a!=null?`<label>當天 ${esc(bmC(S))} 價格<span class=h>自動 ${a}</span></label>`:`<label>當天 ${esc(bmC(S))} 價格${a==null?'（自動帶不到，可手填）':''}${inp(p,x.bmPx,'o',`placeholder="${a!=null?'自動 '+a:'需補'}"`)}</label>`}
window.stAssign=(i,id)=>{S.trades[i].thesisId=id;renderTrades();upd()};

// ---------- 輸入事件：結構性欄位改變時重畫
function stOnIn(p,v){if(/^theses\.\d+\.code$/.test(p)){const T=S.theses[+p.split('.')[1]],g=T?stDups(S).find(g=>g.c==cU(v)&&g.L.some(z=>z.id==T.id)):null;if(g)setTimeout(()=>toast(`${cU(v)} 已經有 ${g.L.filter(z=>z.id!=T.id).map(z=>z.id).join('、')}；同一檔同時間只能有一個論點，到個股頁按「合併…」`,1),0)}
 if(/^theses\.\d+\.(status|sid|useInit)$/.test(p)||/^strategies\.\d+\.(on|pz)$/.test(p)||/^trades\.\d+\.(thesisId|k|dt)$/.test(p)){if(/^theses\.\d+\.status$/.test(p)){const T=S.theses[+p.split('.')[1]];if(v=='exit'&&T&&!T.exit.date)T.exit.date=TODAY}setTimeout(()=>{stBuild();if(/^trades/.test(p))renderTrades()},0)}
 {const m=/^theses\.(\d+)\.code$/.exec(p);if(m){const T=S.theses[+m[1]],e=$('stn_'+T.id);if(e)e.innerText=nameOf(v)}}}
document.addEventListener('change',e=>{const p=e.target.dataset&&e.target.dataset.p;if(p&&/^theses\.\d+\.code$/.test(p)){const T=S.theses[+p.split('.')[1]];if(T)T.code=cU(T.code);stBuild();stCalc();renderTrades();save()}});
// 同業（2026-11-21）：T.peers=['2301','VRT']，最多 5 個；離開欄位時才整理（打字中不改）
const stPeers=(v,self)=>[...new Set(String(v||'').toUpperCase().split(/[\s,，、;；]+/).map(x=>x.trim()).filter(x=>/^[0-9A-Z][0-9A-Z.\-]{0,9}$/.test(x)&&x!=cU(self||'')))].slice(0,5);
document.addEventListener('change',e=>{const d=e.target.dataset;if(d.peer===undefined)return;const T=stThesis(S,d.peer);if(!T)return;const P=stPeers(e.target.value,T.code);if(P.length)T.peers=P;else delete T.peers;stBuild();upd()});
// 支柱（2026-11-21）：T.pillars=[{t,chk}]，最多 3 個；後面空白的不存
document.addEventListener('input',e=>{const d=e.target.dataset;if(d.pl===undefined)return;const[id,j,f]=d.pl.split('|'),T=stThesis(S,id);if(!T)return;const P=Array.isArray(T.pillars)?T.pillars.slice(0,3):[];while(P.length<=+j)P.push({t:'',chk:''});P[+j]=Object.assign({t:'',chk:''},P[+j],{[f]:e.target.value});while(P.length&&!String(P[P.length-1].t||'').trim()&&!String(P[P.length-1].chk||'').trim())P.pop();if(P.length)T.pillars=P;else delete T.pillars;upd()});
document.addEventListener('input',e=>{const d=e.target.dataset;if(d.tag===undefined)return;const c=d.tag,a=e.target.value.split(/[、,，]/).map(s=>s.trim()).filter(Boolean);S.tags=S.tags||{};if(a.length)S.tags[c]=a;else delete S.tags[c];upd()});
document.addEventListener('toggle',e=>{const t=e.target;if(!t.dataset)return;if(t.dataset.th){t.open?stOpen.add(t.dataset.th):stOpen.delete(t.dataset.th)}else if(t.dataset.sl){t.open?stLibOpen.add(t.dataset.sl):stLibOpen.delete(t.dataset.sl)}},true);

// ---------- 動作
window.stAddTh=()=>{const T=stNewThesis(S,{sid:(S.strategies||[]).filter(s=>+s.on)[0]?.id||''});const st=stStrat(S,T.sid);if(st)T.sver=st.ver;S.theses.push(T);if(typeof tlNewM=='function')tlNewM(T,'策略頁新增');stOpen.add(T.id);stFilter='all';stBuild();upd()};
window.stDelTh=id=>{const i=stTi(id);if(i<0)return;const n=(S.trades||[]).filter(x=>x.thesisId==id).length;if(!confirm(`刪除論點 ${id}？${n?`有 ${n} 筆交易會改回「未分類」（交易本身不會刪除）。`:''}`))return;(S.trades||[]).forEach(x=>{if(x.thesisId==id)x.thesisId=''});{const m=/^T(\d+)$/.exec(id);if(m)S.thMax=Math.max(+S.thMax||0,+m[1])}S.theses.splice(i,1);stBuild();renderTrades();upd()};
window.stAddPlan=id=>{const T=stThesis(S,id);T.plan=T.plan||[];T.plan.push({n:T.plan.length+1,cond:'',pct:'',tid:''});stBuild();upd()};
window.stDelPlan=(id,j)=>{const T=stThesis(S,id);T.plan.splice(j,1);T.plan.forEach((r,k)=>r.n=k+1);stBuild();upd()};
window.stAddRev=(id,kind)=>{const T=stThesis(S,id);T.reviews=T.reviews||[];T.reviews.unshift({date:TODAY,kind:kind||'營收',ok:1,note:''});stOpen.add(id);if(stTab!='th')stTab='th';stBuild();upd();setTimeout(()=>{const el=document.querySelector(`details[data-th="${id}"]`);if(el)el.scrollIntoView({behavior:'smooth',block:'start'})},50)};
window.stDelRev=(id,j)=>{const T=stThesis(S,id);T.reviews.splice(j,1);stBuild();upd()};
window.stAddTr=id=>{const T=stThesis(S,id);if(!cU(T.code)){toast('請先填論點的股票代號',0);return}const n=NEW.trades();Object.assign(n,{ac:'a',n:cU(T.code),thesisId:id,dt:TODAY});S.trades.push(n);if(T.status=='plan')T.status='hold';stBuild();renderTrades();upd()};
window.stExit=id=>{const T=stThesis(S,id);T.status='exit';T.exit=T.exit||{};if(!T.exit.date)T.exit.date=TODAY;stOpen.add(id);stBuild();upd()};
window.stOpenTh=id=>{stOpen.add(id);stTab='th';stFilter='all';stBuild();stCalc();setTimeout(()=>{const el=document.querySelector(`details[data-th="${id}"]`);if(el)el.scrollIntoView({behavior:'smooth',block:'start'})},50)};
window.stUpVer=id=>{const T=stThesis(S,id),st=stStrat(S,T.sid);if(!st)return;if(!confirm(`把 ${T.id} 改為跟隨 ${st.id} v${st.ver}？會在檢查紀錄留下一筆。`))return;T.reviews=T.reviews||[];T.reviews.unshift({date:TODAY,kind:'其他',ok:1,note:`改用策略 ${st.id} v${st.ver}（原 v${T.sver}）`});T.sver=st.ver;stBuild();upd()};
window.stAddSt=()=>{const v=$('stTpl')?$('stTpl').value:'';const tpl=v===''?null:ST_TPL[+v];const st=stNewStrategy(S,tpl);S.strategies.push(st);stLibOpen.add(st.id);stBuild();upd()};
window.stDelSt=id=>{const i=stSi(id);if((S.theses||[]).some(t=>t.sid==id)){toast('還有論點屬於這個策略，不能刪除',0);return}if(!confirm('刪除策略 '+id+'？'))return;S.strategies.splice(i,1);stBuild();upd()};
window.stMinor=id=>{const st=stStrat(S,id);const h=st.hist[st.hist.length-1];h.snap=stSnapOf(st);h.minor=(h.minor||0)+1;h.mdate=TODAY;stBuild();upd();toast('已存為 v'+st.ver+' 的小修正',0)};
window.stNewVer=id=>{const st=stStrat(S,id),r=($('str_'+id)||{}).value||'';if(!r.trim()){toast('請先填改版原因',0);return}st.ver+=1;st.hist.push({ver:st.ver,date:TODAY,reason:r.trim(),snap:stSnapOf(st)});stBuild();upd();toast('已建立 '+id+' v'+st.ver,0)};

// ---------- 畫面
function stThCard(T){const i=stTi(T.id),c=cU(T.code),st=stStrat(S,T.sid),sopt=[['','（未指定策略）']].concat((S.strategies||[]).map(s=>[s.id,s.id+' '+s.name]),[[ST_U,'不歸類（只有停損與重新評估日）']]),tr=(S.trades||[]).map((x,j)=>({x,j})).filter(o=>o.x.thesisId==T.id).sort((a,b)=>(a.x.dt||'')<(b.x.dt||'')?-1:1);
 const hasIni=hasInit(S)&&(S.init||[]).some(r=>r.ac=='a'&&cU(r.n)==c&&(+r.q||0)>0),trOpt=[['','（尚未執行）']].concat(tr.filter(o=>o.x.k=='buy').map(o=>[o.x.id,o.x.dt+' '+R(num(o.x.q)||0)+' 股 @'+(o.x.px||'')]));
 return`<details class=stc data-th="${T.id}" data-st="${T.status}" ${stOpen.has(T.id)?'open':''}><summary id="sth_${T.id}"></summary><div class=stm id="stm_${T.id}"></div>
 <div class=g>
  <label>股票代號${inp(`theses.${i}.code`,T.code,'s','autocomplete=off placeholder="例如 2330"')}<span class=h id="stn_${T.id}">${esc(nameOf(c))}</span></label>
  <label><span>族群標籤（套用到這檔股票，用「、」分隔）${tipI('空白時用所屬主題，沒有主題用產業別；要同時算進好幾個族群才需要填。','族群標籤')}</span><input data-tag="${esc(c)}" value="${esc(((S.tags||{})[c]||[]).join('、'))}" placeholder="${c?esc('空白＝用「'+stGrpOf(S,c)[0]+'」'):'例如 AI 硬體'}" ${c?'':'disabled'}></label>
  <label>所屬策略${stSel(`theses.${i}.sid`,T.sid,sopt)}<span class=h>跟隨 v${T.sver||1}${st&&st.ver>(T.sver||1)?` <button onclick="stUpVer('${T.id}')">改用 v${st.ver}</button>`:''}</span></label>
  <label>狀態<span style="padding:5px 0">${stStatusN(T.status)}${stPlanProg(T)?'｜'+stPlanProg(T):''} <span class=h>（依股數自動）</span>${T.status=='plan'&&typeof evDrop=='function'?` <button onclick="evDrop('${T.id}')">放棄</button>`:''}${T.exit&&T.exit.reason=='drop'?` <span class=h>放棄（${esc(T.exit.date||'')}，當時 ${esc(T.exit.px??'—')}）</span>`:''}</span></label>${T.ovr?`<div class=wn>規則外觀察：${esc(T.ovr.d)} App 判斷${T.ovr.v=='bad'?'⛔':'⏳'}（${esc(T.ovr.why||'')}）；績效另外算</div>`:''}${T.riskNote?`<div class=h>AI 提的最大風險：${esc(T.riskNote)}</div>`:''}${T.aiTag&&T.aiTag.tag?`<div class=h>問 AI 時的標籤：${esc(T.aiTag.tag)}（${esc(ckMD(T.aiTag.d||''))}${T.aiTag.px!=null?`，當時 ${f2(T.aiTag.px)}`:''}）</div>`:''}${T.status=='plan'&&(T.entry||[]).length?`<div class=h>AI 提的進場訊號：${T.entry.map(e=>esc(e.t)+(e.chk?`（${esc(e.chk)}）`:'')).join('；')}</div>`:''}
  ${stIsU(T)?`<label>重新評估日${dIn(`theses.${i}.reviewD`,T.reviewD,'重新評估日')}<span class=h>不歸類的論點沒有策略出場規則，到這天要重新決定</span></label>`:''}<label>${T.df?'最後防線':'停損價'}(元)${inp(`theses.${i}.stop`,T.stop,'o')}${T.status=='hold'?'<span class=h>持有中只能往上調；往下改整檔只有 1 次</span>':''}</label>
  ${nbTgHtml(T,inp(`theses.${i}.tgtPx`,T.tgtPx,'o'))}
  <label>現價(元，與資產頁共用)<input type=number step=any data-px="${esc(c)}" value="${esc((S.px||{})[c]??'')}" ${c?'':'disabled'}></label>
 </div>
 ${typeof dfHtml=='function'?dfHtml(T):''}
 ${typeof tlHtml=='function'?tlHtml(T):''}
 ${stCondBox(T,st)}
 <label>補充一句為什麼買（選填）${stTxt(`theses.${i}.why`,T.why,'勾選的條件之外，還想補充的理由',2)}</label>
 <label>什麼情況代表我錯了${stTxt(`theses.${i}.wrongIf`,T.wrongIf,st?'預設帶入策略的「理由失效」規則':'例如：連續兩個月營收年減、法人下修 EPS')}</label>
 <div class=sub>支柱（2～3 個）${tipI('這筆投資要成立，哪 2～3 件事必須是真的；每件事寫一個「可以檢查的標準」，之後有新消息時逐一對照，看哪根支柱被加分或扣分。有連私人 repo 並打開自動上傳時，也會上傳到那個 repo。','支柱')}</div>
 ${[0,1,2].map(j=>{const P=(T.pillars||[])[j]||{};return`<div class=g><label>支柱 ${j+1}<input data-pl="${T.id}|${j}|t" value="${esc(P.t||'')}" placeholder="${j?'':'例如：AI 伺服器電源需求續強'}" autocomplete=off></label><label>怎麼檢查<input data-pl="${T.id}|${j}|chk" value="${esc(P.chk||'')}" placeholder="${j?'':'例如：資料中心營收占比不降、月營收年增 > 20%'}" autocomplete=off></label></div>`}).join('')}
 <label>同業（比價用，最多 5 個）${tipI('和這檔做估值、毛利、成長比較的公司：台股代號或美股代號，用逗號或空白分隔（例如 2301, VRT, ETN）。每月的週六回顧會用它寫「估值與同業」。會自動上傳到晨報用的私人 repo。','同業')}<input data-peer="${T.id}" value="${esc((T.peers||[]).join(', '))}" placeholder="例如：2301, VRT, ETN" autocomplete=off></label>${(T.peers||[]).length?`<div class=h>${(T.peers||[]).map(c=>esc(c+(nameOf(c)?' '+nameOf(c):''))).join('、')}</div>`:''}
 <details class=more><summary class=h>更多欄位（建立日、預計期間、目標估值、分批計畫${hasIni?'、期初持股':''}）</summary>
 <div class=g><label>建立日${dIn(`theses.${i}.created`,T.created,'建立日')}</label><label>預計幾個月會反映${inp(`theses.${i}.expectM`,T.expectM,'o',`placeholder="${st&&st.holdMax?'策略預設 '+st.holdMax:''}"`)}</label></div>
 <label>目標估值或出場條件${stTxt(`theses.${i}.target`,T.target,'例如：本益比回到 5 年中位數')}</label>
 ${hasIni?`<label class=ck><input type=checkbox data-p="theses.${i}.useInit" data-t="b" ${+T.useInit?'checked':''}>納入撥款前的期初持股</label>${+T.useInit?`<div class=g><label>策略起算日${dIn(`theses.${i}.baseD`,T.baseD||T.created,'起算日')}</label><label>起算價（空白＝起算日收盤價）${inp(`theses.${i}.basePx`,T.basePx,'o')}</label></div><div class=h>策略的損益、持有天數、vs ${esc(bmC(S))}、均價都從起算日開始算，預設是建立論點那天；起算日填撥款日（${esc(S.dd||'')}）或更早，就改用撥款日收盤價。實際帳戶損益看資產頁的「💼 損益總覽」。</div>`:''}`:''}
 <div class=sub>分批計畫</div>${(T.plan||[]).map((r,j)=>`<div class=r-pl><span class=h>第 ${r.n} 批</span>${inp(`theses.${i}.plan.${j}.cond`,r.cond,'s','placeholder="價位或條件"')}${inp(`theses.${i}.plan.${j}.pct`,r.pct,'o','placeholder="比例%"')}${stSel(`theses.${i}.plan.${j}.tid`,r.tid||'',trOpt)}<button onclick="stDelPlan('${T.id}',${j})">✕</button></div>`).join('')}<button onclick="stAddPlan('${T.id}')">＋新增一批</button><div class=h>買進時會依序自動對應到還沒執行的批次。</div></details>
 <div class=sub>交易（與結算頁的交易紀錄是同一份）</div>${tr.length?tr.map(({x,j})=>x.k=='buy'||x.k=='sell'?`<div class=r-tr><label>日期${dIn('trades.'+j+'.dt',x.dt,'日期')}</label><label>類型${stSel('trades.'+j+'.k',x.k,[['buy','買進'],['sell','賣出']])}</label><label>股數${inp('trades.'+j+'.q',x.q,'o','placeholder="股數"')}</label><label>成交價${inp('trades.'+j+'.px',x.px,'o','placeholder="成交價"')}</label>${stBmField(x,'trades.'+j+'.bmPx')}</div>`:`<div class="r-tr h">${esc(x.dt||'')}　${esc((TK.find(z=>z[0]==x.k)||['',''])[1])}　${x.k=='div'?R(tradeAmt(S,x).cash)+' 元':R(num(x.q)||0)+' 股'}</div>`).join(''):'<div class=h>還沒有交易。</div>'}
 <button onclick="stAddTr('${T.id}')">＋記一筆這個論點的交易</button> <span class=h>（其他欄位與手續費可在結算頁的交易紀錄修改）</span>
 <div class=sub>檢查紀錄</div><div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:4px"><button onclick="stAddRev('${T.id}','營收')">＋營收檢查</button><button onclick="stAddRev('${T.id}','財報')">＋財報檢查</button><button onclick="stAddRev('${T.id}','其他')">＋其他</button></div>
 ${(T.reviews||[]).map((r,j)=>`<div class=r-rv>${dIn(`theses.${i}.reviews.${j}.date`,r.date,'日期')}${stSel(`theses.${i}.reviews.${j}.kind`,r.kind,[['營收','營收'],['財報','財報'],['其他','其他']])}${stSel(`theses.${i}.reviews.${j}.ok`,String(r.ok),[['1','論點仍成立'],['0','有疑慮']])}${inp(`theses.${i}.reviews.${j}.note`,r.note,'s','placeholder="說明（有疑慮請寫一句原因）"')}<button onclick="stDelRev('${T.id}',${j})">✕</button></div>`).join('')}
 <div class=sub>出場</div>${T.status=='exit'?`<div class=g><label>出場日${dIn(`theses.${i}.exit.date`,T.exit.date,'出場日')}</label><label>出場原因${stSel(`theses.${i}.exit.reason`,T.exit.reason||'',[['','（請選擇）']].concat(ST_EXIT))}</label><label>有沒有照規則做${stSel(`theses.${i}.exit.followed`,String(T.exit.followed??''),[['','（請選擇）'],['1','是'],['0','否']])}</label></div><label>說明${stTxt(`theses.${i}.exit.note`,T.exit.note,'例如：提前出場的原因、哪裡沒照規則')}</label>`:`<button onclick="stExit('${T.id}')">標記為已出場</button>`}
 <div style="margin-top:8px;text-align:right"><button onclick="stDelTh('${T.id}')">刪除論點</button></div></details>`}
window.stEvSet=(sid,v)=>{S.stEvid=S.stEvid||{};if(v)S.stEvid[sid]=v;else delete S.stEvid[sid];save()};
function stLibCard(st){const i=stSi(st.id),n=(S.theses||[]).filter(t=>t.sid==st.id).length,h=st.hist||[];
 const diff=(a,b)=>ST_FIELDS.filter(k=>String(a?.[k]??'')!=String(b?.[k]??'')),LB={name:'名稱',logic:'邏輯說明',term:'期別',screen:'篩選條件',entry:'進場規則',exit:'出場規則',holdMin:'持有下限',holdMax:'持有上限',capStock:'個股上限',capGroup:'族群上限',capStrat:'策略合計上限',stopPct:'預設停損',stopTech:'技術停損',riskPct:'每筆風險',sizeStop:'算股數的停損距離',sysStop:'系統性下跌停損',rr:'檢查賺賠比',addDays:'加碼間隔',addPx:'加碼價差方向',addPxPct:'加碼價差',addHalt:'暫停加碼'};
 return`<details class=stc data-sl="${st.id}" ${stLibOpen.has(st.id)?'open':''}><summary>${esc(st.id)} ${esc(st.name)} <b>v${st.ver}</b>${evGr(st.id)?'｜'+esc(evGrN(st.id)):''}${st.term?'｜'+esc(st.term)+'期':''}｜論點 ${n}${+st.on?nbPz(st)?'｜⏸ 暫停新買進':'':'｜停用'} <span id="stdy_${st.id}" class=wn></span></summary>
 <div class=asbtn style="margin:4px 0 8px"><button class=pri onclick="seOpen('${st.id}')">✏️ 用選的改條件</button><span class=h style="align-self:center">邊改邊看今天幾檔符合；也可以在下面直接改文字。</span></div>
 <div class=g><label>策略名稱${inp(`strategies.${i}.name`,st.name,'s')}</label><label class=ck style="align-self:end"><input type=checkbox data-p="strategies.${i}.on" data-t="b" ${+st.on?'checked':''}>啟用（新增論點時可選）</label>
  <label class=ck style="align-self:end"><input type=checkbox data-p="strategies.${i}.pz" data-t="b" ${nbPz(st)?'checked':''}><span>暫停新買進${tipI('評估和記買進時會提醒：這個策略先不買新的一檔。已經持有的照原本的計畫分批、出場。觀察名單、影子帳本照常判斷。不是規則，改了不會升版本。','暫停新買進')}</span></label>
  <label><span>證據等級${tipI('回測或實際紀錄的證據強弱；🔍 評估時依這個排序。不是規則，改了不會升版本。','證據等級')}</span><select onchange="stEvSet('${st.id}',this.value)">${[['','（未標）']].concat(EV_GR).map(([k,l])=>`<option value="${k}" ${evGr(st.id)==k?'selected':''}>${l}</option>`).join('')}</select></label>
  <label>期別${stSel(`strategies.${i}.term`,st.term||'',[['','（未設定）']].concat(ST_TERM))}<span class=h>記交易時先選期別，只列出對應的策略</span></label><label>策略合計上限(%)${inp(`strategies.${i}.capStrat`,st.capStrat,'o','placeholder="選填，例如 10"')}<span class=h>這個策略所有持股合計占主動部位的上限</span></label>
  <label>預計持有期間下限(月)${inp(`strategies.${i}.holdMin`,st.holdMin,'o')}</label><label>預計持有期間上限(月)${inp(`strategies.${i}.holdMax`,st.holdMax,'o')}</label>
  <label>單一個股占主動部位上限(%)${inp(`strategies.${i}.capStock`,st.capStock,'o')}</label><label>單一族群占主動部位上限(%)${inp(`strategies.${i}.capGroup`,st.capGroup,'o')}</label>
  <label>預設停損(%)${inp(`strategies.${i}.stopPct`,st.stopPct,'o','placeholder="例如 20"')}<span class=h>買進時自動算停損價＝成交價 ×（1 − 這個 %）</span></label><label>每筆風險(%)${inp(`strategies.${i}.riskPct`,st.riskPct,'o','placeholder="例如 2"')}<span class=h>每筆最多虧主動部位的幾 %，用來建議股數</span></label><label><span>算股數的停損距離至少(%)${tipI('建議股數＝每筆最多虧 ÷ 停損距離。實際停損離現價比這個 % 近時，改用這個 % 算股數，避免停損很近時股數變很大；停損價本身不變。空白＝照實際停損距離算。','算股數的停損距離')}</span>${inp(`strategies.${i}.sizeStop`,st.sizeStop,'o','placeholder="選填"')}</label><label><span>系統性下跌停損：均價 −(%)${tipI('三項客觀檢查（加權離一年高點 ≤ −10%、個股沒有比同族群跌太多、理由失效沒有成立）都成立時，停損改用均價 −這個 %；跌破停損價、跌破均線、從高點回落的出場先暫停。只套用到跟隨有填這個欄位的版本的論點（舊論點不變）。空白＝不用。','系統性下跌停損')}</span>${inp(`strategies.${i}.sysStop`,st.sysStop,'o','placeholder="選填"')}</label><label><span>壓力跌幅(%)${tipI('沒設停損或已跌破停損時，「風險 › 停損同時觸發」用這個跌幅估虧損。建議填這個策略回測時最差 10% 的跌幅。不是規則，改了不會升版本。','壓力跌幅')}</span>${inp(`strategies.${i}.stressP`,st.stressP,'o','placeholder="空白＝20"')}</label>
  <label>技術停損${stSel(`strategies.${i}.stopTech`,st.stopTech||'',ST_STOPT)}<span class=h>和固定 % 一起算，取離現價比較近的</span></label><label class=ck style="align-self:end"><input type=checkbox data-p="strategies.${i}.rr" data-t="b" ${+st.rr?'checked':''}>買進前檢查賺賠比 ≥ 2（目標＝近一年最高收盤）</label><label class=ck style="align-self:end"><input type=checkbox data-p="strategies.${i}.ownCash" data-t="b" ${+st.ownCash?'checked':''}><span>只用原有資金${tipI('信貸虧損用量到「停止加碼」門檻時，這個策略不擋買進、只提醒：用的是沒有動到信貸的錢。不是規則，改了不會升版本。','只用原有資金')}</span></label>
  <label>加碼間隔(交易日)${inp(`strategies.${i}.addDays`,st.addDays,'o','placeholder="選填，例如 5"')}<span class=h>距上一批至少幾個交易日才能再加碼（只扣週末）</span></label><label>暫停加碼(%)${inp(`strategies.${i}.addHalt`,st.addHalt,'o','placeholder="選填，例如 12"')}<span class=h>現價跌破第 1 批買價 −這個 % 就提醒暫停加碼</span></label>
  <label>加碼價差${stSel(`strategies.${i}.addPx`,st.addPx||'',[['','不限'],['down','比上一批低'],['up','比上一批高']])}<span class=h>左側（越跌越買）選「低」；右側（賺錢才加碼）選「高」</span></label><label>加碼價差(%)${inp(`strategies.${i}.addPxPct`,st.addPxPct,'o','placeholder="例如 5"')}</label></div>
 <label>邏輯說明${stTxt(`strategies.${i}.logic`,st.logic,'這個策略賺的是什麼錢？',3)}</label><label><span>選什麼（篩選條件）${tipI('一行一個條件（1. 2. 3.）；第一行寫【選什麼：全部符合】或【何時買：至少 2 項】設定門檻。買進時就能直接勾選，之後自動檢核卡也會用到。','條件怎麼寫')}</span>${stTxt(`strategies.${i}.screen`,st.screen,'【選什麼：全部符合】\n1. 條件一\n2. 條件二',4)}</label>
 <label>何時買＋買多少（進場規則）${stTxt(`strategies.${i}.entry`,st.entry,'【何時買：至少 2 項】\n1. 條件一\n2. 條件二\n【買多少】分 3 批、每批 1/3',4)}<span class=h>寫「分 N 批」會自動建立分批計畫。</span></label><label>出場規則${stTxt(`strategies.${i}.exit`,st.exit,'例如：達到估值、理由失效、停損、超過期限')}</label>
 <div class=stv><button onclick="stMinor('${st.id}')">儲存為小修正（不升版）</button><input id="str_${st.id}" placeholder="改版原因（建立新版本時必填）"><button onclick="stNewVer('${st.id}')">建立新版本 v${st.ver+1}</button></div>
 <details style="margin-top:6px"><summary>版本紀錄（${h.length}）</summary>${h.slice().reverse().map((v,k,a)=>{const prev=a[k+1],d=prev?diff(prev.snap,v.snap):[];return`<div class=hb style="margin-top:4px"><b>v${v.ver}</b>　${esc(v.date)}　${esc(v.reason)}${v.minor?`<span class=h>（小修正 ${v.minor} 次，最後 ${esc(v.mdate||'')}）</span>`:''}${prev?`<div class=h>變更：${d.length?d.map(k=>LB[k]).join('、'):'無'}</div>`:''}<details><summary class=h>這一版的內容</summary><div class=h style="white-space:pre-wrap">${ST_FIELDS.map(k=>LB[k]+'：'+esc(String(v.snap[k]??''))).join('\n')}</div></details></div>`}).join('')}</details>
 <div style="margin-top:8px;text-align:right"><button onclick="stDelSt('${st.id}')" ${n?'disabled title="還有論點屬於這個策略"':''}>刪除策略</button></div></details>`}
function stBuild(){if(!$('pgST'))return;
 // 🧪 影子帳本：有連私人 repo 才有這個分頁（shadow-view.js）
 const shOn=typeof prvOn=='function'&&prvOn()&&typeof shRender=='function'&&!!$('st_sh');if(stTab=='sh'&&!shOn)stTab='perf';
 $('stTabs').innerHTML=[['perf','📈 績效'],['lib','📚 策略庫'],['th','📌 論點']].concat(shOn?[['sh','🧪 影子帳本']]:[]).map(([k,l])=>`<button class="${stTab==k?'on':''}" onclick="setStTab('${k}')">${l}</button>`).join('');
 ['th','lib','perf','sh'].forEach(k=>{const e=$('st_'+k);if(e)e.style.display=stTab==k?'':'none'});
 if(stTab=='sh')shLoad();
 const L=(S.theses||[]).slice().sort((a,b)=>{const o={build:0,hold:1,plan:2,exit:3};return(o[a.status]-o[b.status])||((b.created||'')>(a.created||'')?1:-1)});
 $('stList').innerHTML=L.length?L.map(stThCard).join(''):`<div class=h style="margin:8px 0">還沒有投資論點。先到「📚 策略庫」建立策略，再按「＋新增論點」記下一檔股票的建倉計畫。</div>`;
 $('stChips').innerHTML=[['all','全部']].concat(ST_STATUS).map(([k,l])=>`<button class="${stFilter==k?'on':''}" onclick="stFilter='${k}';stBuild();stCalc()">${l} <span id="stc_${k}"></span></button>`).join('');
 $('stLib').innerHTML=`<div class=asbtn style="margin:4px 0"><button onclick="expMenu()">📤 匯出策略</button></div><details class=stc data-sl="_doc" ${stLibOpen.has('_doc')?'open':''}><summary>📝 共同規則與依據 <span class=h>${S.stratDoc?'已填':'還沒填'}</span></summary><div class=h>不要寫持股名稱和金額。${tipI('放策略本身沒有欄位的東西：共同規則、證據分級、回測數字、待回測清單。「🤖 AI 討論 → 策略檢討」會附上這一段。','共同規則與依據')}</div>${stTxt('stratDoc',S.stratDoc,'例如：停損一律收盤判斷、隔天開盤執行；某策略只有初步證據…',8)}</details>`+(typeof olThemesHtml=='function'?olThemesHtml():'')+((S.strategies||[]).map(stLibCard).join('')||stEmptyHtml());
 $('stTplW').innerHTML=`<select id="stTpl"><option value="">空白策略</option>${ST_TPL.map((t,k)=>`<option value="${k}">${esc(t.name)}</option>`).join('')}</select><button onclick="stAddSt()">＋新增策略</button><button class=pri onclick="seOpen('')">✏️ 用選的建立</button>`}
function stMet(p){if(!p||!p.first)return'<span class=h>尚未買進</span>';const t=xirrT0(p),B=p.base;
 return`${B?`<span class=h>${stBaseTxt(B)}</span><br>`:''}投入 ${W2(p.inv)} 萬｜${B?'起算後損益':'損益'} ${p.pl==null?'<span class=wn>需填現價</span>':`<span class="${stCls(p.pl)}">${p.pl>=0?'+':''}${R(p.pl)}（${stPct(p.ret)}）</span>`}｜${B?'起算後':'持有'} ${Math.round(p.days)} 天｜${t}<br>vs ${esc(bmC(S))}：${p.ex!=null?`<span class="${stCls(p.ex)}">${stPp(p.ex)}</span>`:p.miss.length?`<span class=wn>需補 ${p.miss.length} 筆交易當天的 ${esc(bmC(S))} 價格</span>`:p.bmNowMiss?`<span class=wn>需填 ${esc(bmC(S))} 現價</span>`:'—'}${p.open?`｜現價 ${p.px??'—'}`:''}`}
const stBaseTxt=B=>`策略從 ${B.d.slice(5).replace('-','/')} 起算，起算價 ${B.px}${B.src=='暫用現價'?'（暫用現價，收盤後換成當天收盤價）':B.src=='填'?'（自己填的）':'（當天收盤價）'}；實際帳戶損益看資產頁的「💼 損益總覽」`;
const xirrT0=p=>p.days<182.6?`期間報酬 ${stPct(p.ret)}（未年化）`:`年化報酬 ${p.xr!=null?stPct(p.xr):'—'}`;
function stCalc(){if(!$('pgST'))return;if(stSync(S))save();const A=stAlerts(S),bd=$('stBadge');if(bd)bd.innerHTML='';  // 2026-11-30：不再在「🧭 策略」按鈕上顯示提醒數字（和資產頁「明天要做的事」是同一批提醒，看起來像策略頁有事要處理）
 (S.trades||[]).forEach((x,i)=>{const s=$('ths'+i);if(s){const o=!x.thesisId&&x.ac=='a'&&(S.theses||[]).find(T=>T.status!='exit'&&cU(T.code)==cU(x.n)&&cU(x.n));s.innerHTML=o?`<button class=ths onclick="stAssign(${i},'${o.id}')">歸入 ${o.id}？</button>`:''}
  const q=$('tq'+i);if(q){let t='';if(x.ac=='a'&&x.k=='buy'&&x.dt==TODAY&&cU(x.n)){const E=stExposure(S),c=cU(x.n),p=E.tot>0?(E.by[c]||0)/E.tot*100:0,cap=stCapStock(S,c);t=`買進後 ${c} ${nameOf(c)} 占主動部位 ${p.toFixed(1)}%（個股上限 ${cap}%）`+(p>cap?' ⚠️ 超過上限':'');for(const g of(S.tags||{})[c]||[]){const gp=(E.grp[g]||0)/E.tot*100,gc=stCapGroup(S,g);t+=`｜族群「${g}」${gp.toFixed(1)}%（上限 ${gc}%）${gp>gc?' ⚠️':''}`}}q.innerText=t;q.className='h'+(t.includes('⚠️')?' wn':'')}});
 if(stWs()!='st')return;
 $('stAl').innerHTML=A.length?`<div class=stal><b>⚠️ 提醒（${A.length}）</b>${typeof ssAlHtml=='function'?ssAlHtml(A):A.map(a=>typeof asAlRow=='function'?asAlRow(a):`<div>· ${esc(a.t)}</div>`).join('')}</div>`:'<div class="h ok">✅ 目前沒有需要處理的提醒。</div>';
 const cnt={all:0};ST_STATUS.forEach(([k])=>cnt[k]=0);for(const T of S.theses||[]){cnt.all++;cnt[T.status]=(cnt[T.status]||0)+1;
  const el=document.querySelector(`details[data-th="${T.id}"]`);if(el)el.style.display=stFilter=='all'||T.status==stFilter?'':'none';
  const p=stPerf(S,T),st=stStrat(S,T.sid),c=cU(T.code),tg=((S.tags||{})[c]||[]).join('、');
  const h=$('sth_'+T.id);if(h)h.innerHTML=`<b>${esc(T.id)}</b> ${esc(c)} ${esc(nameOf(c))}｜${st?esc(st.id)+' v'+(T.sver||1):esc(stIsU(T)?'不歸類':'未指定策略')}｜<span class="stS ${T.status}">${stStatusN(T.status)}</span>${T.ovr?'｜<span class=wn>規則外</span>':''}${T.exit&&T.exit.reason=='drop'?'｜放棄':''}${tg?'｜'+esc(tg):''}${(()=>{const p=stPerf(S,T),px=p.px,sp=num(T.stop),A=stAlerts(S).filter(a=>a.th==T.id),v=typeof ckVerdict=='function'?ckVerdict(T):null,o=[];
  if(p.first&&p.ret!=null)o.push(`${p.base?'起算後 ':''}<span class="${stCls(p.pl)}">${stPct(p.ret)}</span>`);if(px!=null&&sp!=null&&T.status!='exit')o.push(stStopBroken(sp,px)?`<span class=bad>${stStopTxt(sp,px,1)}</span>`:`離停損 ${((sp/px-1)*100).toFixed(1)}%`);if(A.length)o.push(`⚠️${A.length}`);
  return(o.length?' <span class=h>｜'+o.join('｜')+'</span>':'')+(v?`<div class="stv1 ${v.cls}">依 ${esc(st?st.id:'')}：${esc(v.t)}</div>`:'')})()}`;
  const m=$('stm_'+T.id);if(m)m.innerHTML=stMet(p)}
 for(const k in cnt){const e=$('stc_'+k);if(e)e.innerText=cnt[k]||''}
 for(const st of S.strategies||[]){const e=$('stdy_'+st.id);if(e)e.innerText=stDirty(st)?'● 有修改尚未存成版本':''}
 if(stTab=='perf')stPerfRender()}
// 不照做對照（2026-11-23）：每一次「不照做」和照規則在訊號日收盤賣出相比，現在差多少
// 同一論點、同一條規則，7 天內連續的不照做（停損每天重新確認）合併成一筆，訊號日取第一天
function stSkipRows(S){const out=[];const clAt=(c,d)=>{if(typeof PXH=='undefined')return null;let best=null,bd='';for(const k in PXH)if(k<=d&&k>bd&&num(PXH[k][c])!=null){bd=k;best=num(PXH[k][c])}return best};
 for(const T of S.theses||[]){const c=cU(T.code),X=(T.exLog||[]).filter(x=>x.k=='skip'&&x.d).sort((a,b)=>a.d<b.d?-1:1);if(!X.length)continue;const st=stStrat(S,T.sid);
  const ep=[];for(const x of X){const e=ep.find(z=>z.key==x.key&&dDays(z.last,x.d)<=7);if(e){e.last=x.d;e.n++;if(x.n)e.why=x.n;if(e.sys==null&&x.sys!=null)e.sys=x.sys}else ep.push({key:x.key,lb:x.lb||(x.key=='stop'?'跌破停損':x.key),d:x.d,last:x.d,n:1,why:x.n||'',sys:x.sys})}
  for(const e of ep){const B=(S.trades||[]).filter(t=>t.thesisId==T.id&&t.k=='buy'&&t.dt<=e.d&&num(t.px)!=null&&num(t.q)),bq=B.reduce((a,t)=>a+num(t.q),0),avg=bq?B.reduce((a,t)=>a+num(t.q)*num(t.px),0)/bq:num(T.basePx);
   const sig=clAt(c,e.d),sells=(S.trades||[]).filter(t=>cU(t.n)==c&&t.k=='sell'&&t.dt>e.d&&num(t.px)!=null).sort((a,b)=>a.dt<b.dt?-1:1),done=T.status=='exit'&&sells.length,now=done?num(sells[sells.length-1].px):num((S.px||{})[c]);
   const r1=avg&&sig!=null?(sig/avg-1)*100:null,r2=avg&&now!=null?(now/avg-1)*100:null;out.push({T,st,c,e,sig,now,done,avg,r1,r2,dd:r1!=null&&r2!=null?r2-r1:null})}}
 return out.sort((a,b)=>a.e.d<b.e.d?1:-1)}
function stSkipHtml(){const L=stSkipRows(S);if(!L.length)return'<tbody><tr><td class=h>還沒有「不照做」的紀錄。</td></tr></tbody>';const pc=v=>v==null?'—':(v>=0?'+':'')+v.toFixed(1)+'%';
 const sum=L.filter(x=>x.dd!=null),better=sum.filter(x=>x.dd>0).length;
 return`<thead><tr><th>論點</th><th>規則</th><th>訊號日</th><th>訊號日收盤</th><th>現價／賣出價</th><th>照規則</th><th>不照做</th><th>差</th><th>原因</th></tr></thead><tbody>${L.map(x=>`<tr onclick="stOpenTh('${x.T.id}')" style="cursor:pointer"><td>${esc(x.T.id)} ${esc(x.c)} ${esc(nameOf(x.c))}</td><td>${esc(x.e.lb)}${x.e.sys===1?'<br><small class=h>系統性下跌 ✓</small>':x.e.sys===0?'<br><small class=h>不是系統性下跌</small>':''}</td><td>${esc(x.e.d.slice(5).replace('-','/'))}${x.e.n>1?`<small class=h>（${x.e.n} 次，到 ${esc(x.e.last.slice(5).replace('-','/'))}）</small>`:''}</td><td>${x.sig!=null?f2(x.sig):'—'}</td><td>${x.now!=null?f2(x.now):'—'}${x.done?' <small class=h>賣出</small>':''}</td><td class="${stCls(x.r1)}">${pc(x.r1)}</td><td class="${stCls(x.r2)}">${pc(x.r2)}</td><td>${x.dd==null?'—':x.dd>=0?`<span class=ok>不照做多 ${x.dd.toFixed(1)} 點</span>`:`<span class=bad>照規則多 ${(-x.dd).toFixed(1)} 點</span>`}</td><td class=h>${esc(String(x.e.why||'').slice(0,60))}</td></tr>`).join('')}
 <tr class=nt><td colspan=9 class=h>${sum.length} 筆可以比較：不照做比較好 ${better} 筆、照規則比較好 ${sum.length-better} 筆（點、＝百分點，相對策略均價）。</td></tr></tbody>`}
function stPerfRender(){{const t=$('stSkipT');if(t){t.innerHTML=stSkipHtml();const H=[...t.querySelectorAll('thead th')].map(x=>x.textContent);t.querySelectorAll('tbody tr').forEach(r=>{if(r.children.length==H.length)[...r.children].forEach((d,k)=>d.dataset.l=H[k]);else r.classList.add('nt')})}}
if($('stPerfTop')&&typeof asVsBm=='function'){const v=asVsBm(S,'a'),bm=esc(bmC(S));$('stPerfTop').innerHTML=`<b>⚡ 主動部位有沒有贏 ${bm}？</b> ${v.inv?asBmTxt(v)+`<span class=h>（同樣的錢、同樣的時間點買 ${bm}${v.days>=182.6?'；你的年化 '+asPct(v.xr):''}）</span>`:'<span class=h>還沒有主動部位。</span>'}${tipI('這是借錢投資最關鍵的一個數字：長期沒贏 '+bm+'，代表自己選股的錢放到被動部位會更好。','主動 vs '+bm)}`}
 const PNOTE=[],rows=[],fmtRow=(lb,a,mdd,note)=>`<tr><td>${lb}</td><td>${a.n?a.open+'／'+a.closed:'—'}</td><td>${a.win!=null?a.win.toFixed(0)+'%':'—'}</td><td>${a.rr!=null?a.rr.toFixed(2):'—'}</td><td>${a.n?W2(a.inv):'—'}</td><td class="${stCls(a.n&&a.plOk?a.pl:null)}">${a.n?(a.plOk?(a.pl>=0?'+':'')+W2(a.pl):'<span class=wn>需填現價</span>'):'—'}</td><td class="${stCls(a.n&&a.plOk?a.ret:null)}">${a.n&&a.plOk?stPct(a.ret):'—'}</td><td class="${stCls(a.ex)}">${a.ex!=null?stPp(a.ex).replace(' 個百分點',''):a.bmPart?'<span class=wn>部分</span>':'—'}</td><td>${mdd!=null?mdd.toFixed(1):'—'}</td><td>${a.sn?`訊號 ${a.sf}／${a.sn}`:''}${a.sn&&a.fol!=null?'<br>':''}${a.fol!=null?'出場 '+a.fol.toFixed(0)+'%':(a.sn?'':'—')}</td></tr>`+(note?(PNOTE.push(lb.replace(/<[^>]*>/g,'')+'：'+note.replace(/<[^>]*>/g,'')),''):'');
 // 2026-11-10：撥款前就有、事後歸入策略的論點（納入期初持股）另外列，不算進各策略的筆數、勝率
 const adopted=T=>stBk(T)&&!stIsU(T),ovr=T=>!!T.ovr&&!adopted(T)&&!stIsU(T);
 for(const st of S.strategies||[]){const it=stThesisItems(S,st.id).filter(o=>!adopted(o.T)&&!ovr(o.T)),a=stAgg(it),md=stMDD(S,(S.theses||[]).filter(T=>T.sid==st.id&&T.status!='plan'&&!adopted(T)&&!ovr(T)));rows.push(fmtRow(`${esc(st.id)} ${esc(st.name)} v${st.ver}`,a,md))}
 const ad=stThesisItems(S).filter(o=>adopted(o.T));if(ad.length)rows.push(fmtRow('補記論點（撥款前持股歸入策略）',stAgg(ad),null,`${ad.map(o=>esc(o.T.id)+' '+esc(o.T.sid||'')).join('、')}：不是照策略進場，不算進上面各策略的筆數和勝率；能看的是出場有沒有照規則。`))
 const ov=stThesisItems(S).filter(o=>ovr(o.T));if(ov.length)rows.push(fmtRow('規則外觀察',stAgg(ov),null,`${ov.map(o=>esc(o.T.id)+' '+esc(o.T.sid||'')).join('、')}：App 判斷不買（或還差資料）時照樣建立或買進的，不算進上面各策略的筆數和勝率；用來看「不照規則」的結果。`));
 {const e=$('stPerfU');if(e)e.innerHTML=nbScoreHtml(1)}
 const un=stThesisItems(S).filter(o=>stIsU(o.T));if(un.length)rows.push(fmtRow('不歸類',stAgg(un),null,`${un.map(o=>esc(o.T.id)).join('、')}：進不了任何策略的持股，只有停損和重新評估日，不算策略績效。`));
 const noS=stThesisItems(S).filter(o=>!stStrat(S,o.T.sid)&&!stIsU(o.T));if(noS.length)rows.push(fmtRow('（論點未指定策略）',stAgg(noS),null));
 const ua=stUntagged(S,'a'),up=stUntagged(S,'p'),pz=list=>stAgg(list.map(p=>({p,closed:!p.open})));
 rows.push(fmtRow('未分類（主動）',pz(ua.unc),null,'撥款後沒有歸到論點的主動部位交易，每一檔算一筆；用來看出有沒有不照策略買。'));
 rows.push(fmtRow('期初持股（主動）',pz(ua.ini),null,'撥款前就有、沒有納入論點的主動持股，成本用撥款日收盤價。'));
 rows.push(fmtRow('被動（依配置）',pz(up.unc.concat(up.ini)),null,'被動 ETF 依資金配置買進，不列入策略評估。'));
 {const tp=$('stPerfTip');if(tp)tp.innerHTML=tipI(['進行／出場：論點數。勝率、賺賠比只算已出場的論點（賺賠比＝平均賺的報酬率 ÷ 平均賠的報酬率）。','超額＝報酬率減去「同樣的錢、同樣的時間點買賣基準 ETF」的報酬率（含基準 ETF 配息）。','最大回撤：用各次結算當時填的現價與今天的現價取樣，合計報酬率從高點最多回落幾個百分點。','照規則＝已出場且有填「有沒有照規則做」的論點中，填「是」的比例。',''].concat(PNOTE).join('\n'),'依策略')}
 $('stPerfT').innerHTML=`<thead><tr><th>策略／類別</th><th>進行／出場</th><th>勝率</th><th>賺賠比</th><th>投入(萬)</th><th>損益(萬)</th><th>報酬率</th><th>超額(百分點)</th><th>最大回撤(百分點)</th><th>照規則</th></tr></thead><tbody>${rows.join('')}</tbody>`;
  {const H=[...$('stPerfT').querySelectorAll('thead th')].map(t=>t.textContent);$('stPerfT').querySelectorAll('tbody tr').forEach(r=>{if(r.children.length==H.length)[...r.children].forEach((d,k)=>d.dataset.l=H[k]);else r.classList.add('nt')})}
 const L=(S.theses||[]).filter(T=>T.status!='plan'&&!(T.exit&&T.exit.reason=='drop')).map(T=>({T,p:stPerf(S,T)})).sort((a,b)=>(b.p.ret??-1e9)-(a.p.ret??-1e9));
 $('stThT').innerHTML=L.length?`<thead><tr><th>論點</th><th>代號</th><th>策略</th><th>狀態</th><th>持有天數</th><th>投入(萬)</th><th>損益(萬)</th><th>報酬率</th><th>年化／期間</th><th>vs ${esc(bmC(S))}</th><th>照規則</th></tr></thead><tbody>${L.map(({T,p})=>{const st=stStrat(S,T.sid);return`<tr onclick="stOpenTh('${T.id}')" style="cursor:pointer"><td>${esc(T.id)}${stBk(T)?` <small class=h>補記${stBkPost(S,T)?`（含撥款後加碼 ${stBkPost(S,T)} 筆）`:''}</small>`:''}${T.exit&&T.exit.reason=='conv'?' <small class=h>已轉換</small>':''}</td><td>${esc(cU(T.code))} <small>${esc(nameOf(T.code))}</small></td><td>${st?esc(st.id)+' v'+(T.sver||1):stIsU(T)?'不歸類':'—'}</td><td>${stStatusN(T.status)}</td><td>${Math.round(p.days)}</td><td>${W2(p.inv)}</td><td class="${stCls(p.pl)}">${p.pl==null?'—':(p.pl>=0?'+':'')+W2(p.pl)}</td><td class="${stCls(p.ret)}">${stPct(p.ret)}</td><td>${p.days<182.6?'期間 '+stPct(p.ret):p.xr!=null?'年化 '+stPct(p.xr):'—'}</td><td class="${stCls(p.ex)}">${p.ex!=null?stPp(p.ex).replace(' 個百分點',''):'—'}</td><td>${(()=>{const L=(T.exLog||[]).filter(x=>x.k=='sell'||x.k=='skip'),f=L.filter(x=>x.k=='sell').length;return(L.length?`訊號 ${f}／${L.length} `:'')+(T.status=='exit'?(T.exit&&T.exit.followed!==''&&T.exit.followed!=null?(+T.exit.followed?'是':'否'):'未填'):'')})()}</td></tr>`}).join('')}</tbody>`:'<tbody><tr><td class=h>還沒有已建倉的論點。</td></tr></tbody>'}

// 論點的策略條件勾選（＝買進理由）
// 完整論點的條件：和個股頁的「📋 今日條件檢核」相同；自動判斷得出來的只顯示結果，要自己判斷的才有「確認符合」
function stCondBox(T,st){if(!st||!stConds(st).length)return'';return`<div class=sub>策略條件</div>${typeof ckExitHtml=='function'?ckExitHtml(T,st):''}${typeof ckCardHtml=='function'?ckCardHtml(T,st):''}${typeof ckMetRec=='function'?ckMetRec(T,st):''}`}
window.stMetT=(id,t,on)=>{const T=stThesis(S,id);if(!T)return;T.met=(T.met||[]).filter(x=>x!=t);if(on)T.met.push(t);T.pend=(T.pend||[]).filter(x=>x!=t);if(!T.metAt)T.metAt=TODAY;stBuild();upd()};

// ================= 匯出策略（2026-11-12）=================
// 「只有策略」：欄位白名單，不含論點、交易、持股、金額、前瞻資料、股票屬性、信貸設定（tools/test/ai-text-test.mjs 會檢查）
// 不是備份：不能用「⬆️ 匯入 JSON」還原；匯入請用「📥 從 AI 貼上」（會先預覽、編號撞到時讓你選更新或新增）
const ST_EXP_KEYS=['id','ver','on'].concat(ST_FIELDS);
function stExpObj(S,o){o=o||{};const L=(S.strategies||[]).filter(s=>!o.ids||o.ids.includes(s.id)).map(s=>{const x={};for(const k of ST_EXP_KEYS)if(s[k]!==undefined&&s[k]!==''&&s[k]!==null)x[k]=s[k];if(o.hist)x.hist=(s.hist||[]).map(h=>({ver:h.ver,date:h.date||'',reason:h.reason||''}));return x});
 return{format:'投資帳本 v1',kind:'strategies',note:'只有策略，不是備份：不含持股、交易、金額；不能用「⬆️ 匯入 JSON」還原。要匯入請用「📥 從 AI 貼上」。',exported:TODAY,strategies:L}}
const stTechN=k=>{const f=(typeof ST_STOPT!='undefined'?ST_STOPT:[]).find(x=>x[0]==k);return f?f[1]:k};
function stMdOne(s,o){o=o||{};const L=[`## ${s.id} ${s.name||''}（v${s.ver}）${+s.on?'':'（停用）'}`,''];if(s.logic)L.push(`- **定位**：${s.logic}`);
 const m=[];if(s.term)m.push(`期別：${s.term}期`);if(s.holdMin||s.holdMax)m.push(`預計持有：${s.holdMin||'?'}～${s.holdMax||'?'} 個月`);
 const cap=[s.capStock?'個股 '+s.capStock+'%':'',s.capGroup?'族群 '+s.capGroup+'%':'',s.capStrat?'策略合計 '+s.capStrat+'%':''].filter(Boolean);if(cap.length)m.push('上限：'+cap.join('、'));
 const sp=[s.stopPct?'固定 −'+s.stopPct+'%':'',s.stopTech?String(s.stopTech).split('|').filter(Boolean).map(stTechN).join('、'):''].filter(Boolean);if(sp.length)m.push('停損：'+sp.join('、')+'（取比較近的）');
 if(s.riskPct)m.push('每筆風險：'+s.riskPct+'%');if(s.sizeStop)m.push('算股數的停損距離：至少 '+s.sizeStop+'%');if(s.sysStop)m.push('系統性下跌停損：均價 −'+s.sysStop+'%');if(s.stressP)m.push('壓力跌幅：'+s.stressP+'%');if(+s.ownCash)m.push('停止加碼時：只用原有資金（只提醒）');m.push('賺賠比檢查：'+(+s.rr?'要':'不用'));
 if(s.addDays)m.push('加碼間隔：'+s.addDays+' 個交易日');if(s.addPxPct)m.push(`加碼價差：比上一批${s.addPx=='up'?'高':'低'} ${s.addPxPct}%`);if(s.addHalt)m.push('暫停加碼：跌破第 1 批買價 −'+s.addHalt+'%');
 if(m.length)L.push('- '+m.join('｜'));L.push('','**選什麼／何時買**','```',String(s.screen||'').trim(),String(s.entry||'').trim(),'```','','**何時賣**','```',String(s.exit||'').trim(),'```');
 if(o.hist&&(s.hist||[]).length)L.push('','版本紀錄：',...(s.hist||[]).map(h=>`- v${h.ver}（${h.date||''}）：${h.reason||''}`));return L.join('\n')}
function stExpMd(S,o){o=o||{};return[`# 策略範本（App 匯出）`,'',`> 由「投資帳本」App 匯出，${TODAY}。規則（條件、數字、每版的改動原因）以 App 為準；共同規則、證據分級、回測數字見〈策略說明與依據〉。`,''].concat((S.strategies||[]).map(s=>stMdOne(s,o)+'\n\n---\n')).join('\n')}
window.expMenu=()=>{asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><div><b>⬇️ 匯出</b></div></div>
 <div class=asth><b>全部（備份）</b><div class=h>不要貼給其他公司的 AI。${tipI('整份設定檔，含持股、交易、金額。存到雲端硬碟當備份，用「⬆️ 匯入 JSON」還原。','全部（備份）')}</div><div class=asbtn><button class=pri onclick="exp();asClose()">⬇️ 匯出設定檔（全部）</button>${typeof expShare=='function'&&expCanShare()?`<button onclick="expShare()">📤 分享到雲端硬碟</button>`:''}</div></div>
 <div class=asth><b>只有策略</b><div class=h>只有策略的條件、上限、停損 %、每筆風險、加碼規則，<b>不是備份</b>：不含論點、交易、持股、金額。可以貼給 AI 討論或分享給朋友；匯入請用「📥 從 AI 貼上」。</div>
  <label class=ck><input type=checkbox id=expHist onchange="if(this.checked)toast('版本紀錄的改版原因是自由文字，可能寫到持股名稱；分享前請先看過',1)">附版本紀錄（每次改版的原因，預設不附）</label>
  <div class=asbtn><button onclick="expStrat('json')">⬇️ 策略（.json）</button><button onclick="expStrat('md')">⬇️ 策略範本（.md）</button></div>${tipI('策略範本（.md）和專案的〈策略範本〉同樣段落；App 改策略後匯出，上傳專案取代舊的那份。','策略範本')}</div>`)};
window.expStrat=k=>{const h=!!($('expHist')&&$('expHist').checked);if(k=='md')dl(`策略範本_${TODAY}.md`,stExpMd(S,{hist:h}),'text/markdown');else dl(`策略_${TODAY}.json`,JSON.stringify(stExpObj(S,{hist:h}),null,1),'application/json');toast(`已匯出${k=='md'?'策略範本':'策略'}${h?'（含版本紀錄）':''}，不是備份`,0)};

// ---------- 策略庫是空的（2026-11-15）：載入範例，或請 AI 幫忙寫第一個策略
function stEmptyHtml(){return`<div class=stal style="margin:6px 0"><b>策略庫是空的</b><div class=h>評估、策略檢討都要先有策略。可以先載入範例試用，或請 AI 問你幾個問題、幫你寫第一個策略。</div><div class=asbtn><button class=pri onclick="stSeedBtn()">載入 3 個範例策略</button><button onclick="seOpen('')">✏️ 用選的自己建</button><button onclick="stAiNew()">🤖 請 AI 幫我寫第一個策略</button></div></div>`}
window.stSeedBtn=()=>{const n=stSeed(S,1);stBuild();upd();if(typeof asCalc=='function')asCalc();if($('asOv')&&$('asOv').style.display=='flex'&&typeof evRender=='function'&&typeof EV!='undefined')evRender();if($('aiAsk')&&typeof aaRender=='function')aaRender();toast(n?`已載入 ${n} 個範例策略（📚 策略庫可以改或刪）`:'範例策略已經在策略庫裡',0)};
function stAiNewText(){const id=stNextId(S.strategies||[],'S',2);
 return`請你當我的投資策略教練，幫我寫「第一個」買賣策略，最後輸出成我的記帳 App（投資帳本）能匯入的格式。

【先問我，不要直接給答案】
一次問一題，問完 5 題再寫：
1. 打算持有多久（幾週、幾個月、一年以上）
2. 一筆最多能接受虧多少 %
3. 偏好哪一類股票（大型穩定、成長、低基期、高股息…）
4. 有沒有不碰的股票或產業
5. 願意花多少時間看盤（每天、每週、每月）

【寫法】
- 選什麼、何時買、何時賣都用條列，盡量用下面這些 App 能自動判斷的寫法（數字可以改）；寫不進去的條件可以照常寫，App 會標成「要自己判斷」。
- 選什麼：近3年EPS穩定、近4季EPS合計>0、負債比<60%、自由現金流為正、月營收年增率連3個月>20%、毛利率沒有連2季下滑、殖利率≥4%、近3年平均配息率>50%、股價淨值比落在近10年區間的下1/3、近20日平均成交量≥1,000張
- 何時買：本益比≤近5年本益比中位數、股價位於季線與半年線之上、收盤站回月線、突破前波高點或整理區、外資近5日合計買超、投信連3日買超、月營收年增率由負轉正、大盤從高點回檔≥10%、RSI<30
- 不買（任一項成立就不買）：融資餘額近10日增加超過20%
- 何時賣：本益比到近5年區間上緣、股價淨值比到近10年區間上1/3、月營收年增率轉負連2個月、EPS連2季年減、收盤跌破季線、從最高收盤回落15%、跌破均價−15%、持有超過12個月
- 每一條賣出規則寫成「條件：動作」，動作是「全部賣出」「賣出一半」或「重新評估」。停損寫成「停損：跌破均價−15%」。

【輸出】
寫完先用白話說明這個策略的邏輯和缺點，再輸出下面的 JSON（放在一個程式碼區塊裡，欄位名稱不要改）：
{"format":"投資帳本 v1","ai":"你的名稱","q":"strat","strategies":[{"id":"${id}","name":"策略名稱","term":"短／中／長 選一個","logic":"一兩句話說明為什麼這樣做會賺錢","screen":"【選什麼：全部符合】\\n1. …\\n2. …","entry":"【何時買：至少 1 項】\\n1. …\\n2. …\\n【買多少】分 2 批、每批 1/2","exit":"1. 理由失效：…\\n2. …：賣出一半\\n3. 停損：跌破均價−15%","holdMin":3,"holdMax":12,"capStock":15,"capGroup":35,"stopPct":15,"riskPct":1}]}
- holdMin／holdMax：持有月數下限／上限；capStock：單一個股占主動部位上限 %；capGroup：單一族群上限 %；stopPct：預設停損 %；riskPct：每筆最多虧主動部位幾 %；sizeStop（選填）：算股數時停損距離至少幾 %；sysStop（選填）：系統性下跌時停損改用均價 −幾 %。
- 這是記帳工具用的規則，請不要推薦特定股票。`}
window.stAiNew=()=>{const t=stAiNewText(),ok=()=>{toast('已複製。貼到 AI 對話；AI 回覆後到「🤖 AI 討論 → 📥 貼上回覆」匯入',1)},fb=()=>{const e=document.createElement('textarea');e.value=t;document.body.appendChild(e);e.select();try{document.execCommand('copy')}catch(x){}e.remove();ok()};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,fb);else fb()};
