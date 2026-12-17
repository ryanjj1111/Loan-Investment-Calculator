// 期貨（F1，2026-12-16）：台股那一格的「📈 期貨」區塊、記期貨、資金移轉、設定、詳情、槓桿試算
// 規格：專案文件〈規劃_微台取代0050〉第五～七節。App 只量測、試算、提醒，不擋任何操作；限制都是自己設、可關的提醒。
// 依賴 ui.js（$、esc、save、toast、W2、R、num、TODAY）、asset-ui.js（fold、asOvOpen、asClose、asCalc、asSum、asCash、asRows、asM、asC）、engine.js（settle、curEff）、fut-engine.js、prices.js（pxGet）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

let FUTMK=null,futMkBusy=0,FUTE=null;
async function futMkLoad(){if(futMkBusy||(FUTMK&&Date.now()-FUTMK._t<18e5))return;futMkBusy=1;try{const j=await pxGet('mkt/tw.json');if(j){j._t=Date.now();FUTMK=j;if(typeof asCalc=='function')asCalc()}}catch(e){}finally{futMkBusy=0}}
const futPx=v=>v==null||!isFinite(v)?'—':Math.round(v).toLocaleString();
const futX=v=>v==null||!isFinite(v)?'—':v.toFixed(2)+' 倍';
const futSrcN={avg:'沒有價格，暫用均價',m:'手填',st:'結算價',tx:'台指期近月結算價',ix:'加權指數收盤暫代',est:'依基準 ETF 換算'};
const futAcctN=(id)=>{const a=(S.fut.accts||[]).find(x=>x.id==id);return a?(a.name||a.id):id};

// 目前的狀態：期貨、準備金、四種倍數需要的數字（元）
function futCtx(){const F=futAt(S,TODAY,futMk(S));if(!F)return null;const z=asSum(S),CS=asCash(),cashP=CS.v!=null?Math.max(0,(CS.p||0)*1e4):0,cashA=CS.v!=null?Math.max(0,(CS.a||0)*1e4):0;
 const rows=asRows(S),mvOf=c=>{const r=rows.find(x=>x.open&&x.c==cU(c));return r&&r.mv?r.mv:0},RV=futResv(S,cashP,mvOf);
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

// ---------- 區塊
function futDraw(){const el=$('asFut');if(!el)return;el.style.display='';
 // 入口（F3）：沒有期貨時只有一行，不放在頁面最下面
 if(!futOn(S)){const off=S.fut&&Array.isArray(S.fut.accts)&&S.fut.accts.length;el.innerHTML=`<div class=asl style="margin:0;display:flex;justify-content:space-between;align-items:center;gap:8px"><span>📈 期貨 <span class=h>${off?'功能已關閉，資料還在':'大台、小台、微台'}</span></span><button onclick="futStart()">${off?'打開期貨':'＋新增期貨帳戶'}</button></div>`;return}futMkLoad();
 const C=futCtx();if(!C){el.innerHTML='';return}const{F,X,RV,L}=C,st=S.fut.set||{},sc=FUT_SC[st.main]?st.main:'fut',main=L[sc],tg=(S.fut.tgt||{})[sc];
 const mg=futMg(S,F),call=F.ex>0?futCall(F.eq,F.ex,mg&&mg.im,mg&&mg.mm):null,nr=futNextRoll(F),snapEst=F.accts.some(a=>a.eqSrc=='est');
 const sum=`${FUT_SC[sc]} ${futX(main)}｜曝險 ${W2(F.ex)} 萬｜權益 ${W2(F.eq)} 萬`;
 const r=F.ex>0?F.eq/F.ex:null,lo=num(st.eqLo)??35,hi=num(st.eqHi)??65,eqOn=+st.eqOn!==0;
 const bar=eqOn&&r!=null?`<div class=rkr><span>權益占曝險</span><span><b class="${r*100<lo?'bad':r*100>hi?'wn':''}">${(r*100).toFixed(0)}%</b> <span class=h>提醒範圍 ${lo}～${hi}%</span></span></div><div style="position:relative;height:8px;border-radius:4px;background:var(--line);margin:2px 0 6px"><div style="position:absolute;left:${Math.min(100,lo)}%;width:${Math.max(0,Math.min(100,hi)-Math.min(100,lo))}%;top:0;bottom:0;background:var(--okbg);border-radius:4px"></div><div style="position:absolute;left:0;width:${Math.min(100,r*100)}%;top:3px;height:2px;background:var(--pri)"></div></div>`:'';
 const posL=F.pos.length?F.pos.map(o=>`<div class=rkr><span>${esc((FUT_P[o.prod]||{}).n||o.prod)} ${esc(futYm(o.ym))}</span><span>${o.side>0?'多':'<b class=wn>空</b>'} ${o.q} 口${o.avg!=null?'｜均 '+futPx(o.avg):''}${o.mk?`｜現 ${futPx(o.mk.v)} <span class=h>${esc(futSrcN[o.mk.src]||'')} ${esc(String(o.mk.d||'').slice(5))}</span>`:'｜<span class=wn>沒有價格</span>'}</span></div>`).join(''):`<div class=h>目前沒有部位。</div>`;
 const others=Object.keys(FUT_SC).filter(k=>k!=sc).map(k=>{const t=(S.fut.tgt||{})[k];return`<div class=rkr><span>${FUT_SC[k]}</span><span>${futX(L[k])}${t&&num(t.L)!=null?` <span class=h>目標 ${(+t.L).toFixed(2)}</span>`:''}</span></div>`}).join('');
 const warn=[];if(F.noEq.length)warn.push(`快照帳戶「${F.noEq.map(esc).join('、')}」還沒填權益`);if(F.miss.length)warn.push(`${F.miss.map(futYm).join('、')} 沒有價格，暫用均價算曝險（設定裡可以手填）`);if(F.warn.length)warn.push(F.warn.map(esc).join('、'));if(!C.cashKnown)warn.push('還沒填交割戶現金，被動、台股、全帳戶的倍數不含現金');
 if(F.src.includes('ix'))warn.push('沒有同月份的結算價，暫用加權指數收盤估');if(snapEst)warn.push('快照帳戶的權益用填了之後的價格變動估算');
 const band=tg&&num(tg.L)!=null&&num(tg.band)!=null&&main!=null&&Math.abs(main-tg.L)>tg.band?`<div class=wn>超出目標範圍：${FUT_SC[sc]} ${futX(main)}，目標 ${(+tg.L).toFixed(2)} ± ${(+tg.band).toFixed(2)}</div>`:'';
 const warnLine=tg&&num(tg.warn)!=null&&main!=null&&main>=tg.warn?`<div class=wn>到了你設的提醒線 ${(+tg.warn).toFixed(2)} 倍</div>`:'';
 el.innerHTML=fold('fut','📈 期貨'+tipI('金額用期貨帳戶權益（帳戶裡實際有的錢，已算進資產與信貸的被動部位），風險用曝險（口數 × 價格 × 每點金額）。四種曝險倍數：期貨組合＝期貨曝險 ÷（期貨權益＋準備金）；被動＝（被動持股＋期貨曝險）÷（被動持股＋被動現金＋期貨權益）；台股全部、全帳戶（含信貸，分母再扣剩餘本金）同理。價格：手填 → 台指期近月結算價 → 加權指數收盤暫代。App 只計算和提醒，不擋任何操作。','期貨'),sum,`
  <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:4px 0 8px"><span class=h>${FUT_SC[sc]}（主要顯示）</span><b style="font-size:24px">${futX(main)}</b></div>
  ${band}${warnLine}
  <div class=ast><div class=c><small>曝險</small><b>${W2(F.ex)} 萬</b><small>${F.long?'多 '+F.long+' 口':''}${F.short?' 空 '+F.short+' 口':''}</small></div>
  <div class=c><small>期貨帳戶權益</small><b>${W2(F.eq)} 萬</b><small>未實現 <span class="${asC(F.un)}">${asM(F.un)}</span></small></div>
  <div class=c><small>準備金</small><b>${W2(RV.t)} 萬</b><small>${RV.t?`現金 ${W2(RV.t1)}｜${esc((S.fut.resv.codes||[]).join('、')||'—')} ${W2(RV.t2)}`:'設定裡標記'}</small></div></div>
  ${bar}${posL}
  ${call?`<div class=rkr><span>離追繳／強制平倉</span><span>大盤 ${(-call.call*100).toFixed(0)}%／${(-call.liq*100).toFixed(0)}% <span class=h>${mg.src=='set'?'用你填的保證金':'期交所公告保證金'}</span></span></div>`:F.ex>0?`<div class=rkr><span>離追繳</span><span class=h>沒有保證金資料，可以在設定填</span></div>`:''}
  ${nr?`<div class=rkr><span>下次結算</span><span>${esc(futYm(nr.ym))}：${esc(nr.exp)}${nr.exp<TODAY?' <b class=wn>已過結算日</b>':nr.exp==TODAY?' <b class=wn>今天結算</b>':''}</span></div>`:''}
  <details style="margin-top:4px"><summary class=h>其他曝險倍數</summary>${others}</details>
  ${F.ex>0?`<details style="margin-top:4px"><summary class=h>大跌時要補多少</summary>${(()=>{const r0=((num(st.eqLo)??35)+(num(st.eqHi)??65))/200,R=[0.1,0.2,0.3,0.4].map(d=>futDrop(F,mg,d,r0));return`<table class=ftb><thead><tr><th scope=col style="width:16%">大盤</th><th scope=col style="width:22%">權益剩</th><th scope=col style="width:18%">占曝險</th><th scope=col style="width:22%">補到維持</th><th scope=col style="width:22%">補回 ${(r0*100).toFixed(0)}%</th></tr></thead><tbody>${R.map(x=>`<tr><th scope=row>−${(x.d*100).toFixed(0)}%</th><td class="${x.eq1<0?'bad':''}">${W2(x.eq1)} 萬</td><td>${x.r1!=null?(x.r1*100).toFixed(0)+'%':'—'}</td><td class="${x.call?'bad':''}">${x.toMm!=null?(x.toMm>0?W2(x.toMm)+' 萬':'不用'):'—'}</td><td>${x.toR>0?W2(x.toR)+' 萬':'不用'}</td></tr>`).join('')}</tbody></table><div class=h>準備金 ${W2(RV.t)} 萬${RV.t1?`（第一層現金 ${W2(RV.t1)} 萬，當天就能轉）`:''}。保證金${mg?(mg.src=='set'?'用你填的':'用期交所公告'):'沒有資料，補到維持那欄不算'}。</div>`})()}</details>`:''}
  ${warn.length?`<div class=h style="margin-top:4px">${warn.join('；')}</div>`:''}
  <div class=asbtn><button onclick="futTr()">＋記期貨</button><button onclick="futFl()">資金移轉</button><button onclick="futCalc()">槓桿試算</button><button onclick="futDet()">詳情</button><button onclick="futSet()">設定</button></div>`)}

window.futStart=()=>{if(!futOn(S)){if(S.fut&&Array.isArray(S.fut.accts)&&S.fut.accts.length){S.fut.on=true;save()}else{S.fut=futDef();S.fut.accts.push(futAcctDef('f1','期貨帳戶'));save()}if(typeof setWs=='function')setWs('as');if(typeof avSet=='function')avSet('tw');asCalc();futSet();return}futSet()};
const futAcctSel=(v,on)=>{const A=S.fut.accts||[];return A.length>1?`<label>帳戶<select id=${on}>${A.map(a=>`<option value="${esc(a.id)}" ${a.id==v?'selected':''}>${esc(a.name||a.id)}</option>`).join('')}</select></label>`:''};
const futV=id=>{const e=$(id);return e?e.value:''};

// ---------- 記期貨（開倉／平倉／轉倉）
window.futTr=(k,pre)=>{k=k||'open';pre=pre||{};const A=(S.fut.accts||[]).filter(a=>a.mode!='snap');if(!A.length){asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>＋記期貨</b></div><div class=h>快照模式的帳戶不用記交易：到「設定」照券商畫面更新部位與權益。要逐筆記，先在設定把帳戶改成「逐筆」。</div>`);return}
 const F=futAt(S,TODAY,futMk(S)),held=F?F.pos:[],ymNear=held.length?held.map(o=>o.ym).sort()[0]:'',nb=(id,ph,v)=>`<input id=${id} type=number step=any inputmode=decimal placeholder="${ph}" value="${esc(v??'')}">`;
 const tab=(x,t)=>`<button class="${x==k?'on':''}" onclick="futTr('${x}')">${t}</button>`;
 if(k=='roll'&&!pre.ym){const nr=F?futNextRoll(F):null;if(nr){const g=F.pos.filter(o=>o.ym==nr.ym);pre=Object.assign({ym:nr.ym,q:g.reduce((t,o)=>t+o.q,0),prod:(g[0]||{}).prod,side:(g[0]||{}).side},pre)}}
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>＋記期貨</b></div>
 <div class=asgs>${tab('open','開倉')}${tab('close','平倉')}${tab('roll','轉倉')}</div>
 <div class=g style="margin-top:8px"><label>日期<input id=ftD type=date value="${TODAY}"></label>${futAcctSel(A[0].id,'ftA')}
 <label>商品<select id=ftP>${Object.keys(FUT_P).map(p=>`<option value=${p} ${pre.prod==p?'selected':''}>${FUT_P[p].n}（每點 ${FUT_P[p].m} 元）</option>`).join('')}</select></label>
 <label>多／空<select id=ftS><option value=1>多</option><option value=-1 ${+pre.side==-1?'selected':''}>空</option></select></label>
 <label>${k=='roll'?'從（近月，YYYYMM）':'月份（YYYYMM）'}<input id=ftY inputmode=numeric placeholder="例 202701" value="${esc(pre.ym||(k=='open'?'':ymNear))}"></label>
 ${k=='roll'?`<label>到（遠月，YYYYMM）<input id=ftY2 inputmode=numeric placeholder="例 202702" value="${esc(pre.ym2||(ymNear?futYmAdd(ymNear,1):''))}"></label>`:''}
 <label>口數${nb('ftQ','1',pre.q)}</label>
 ${k=='roll'?`<label>價差單成交價（遠月 − 近月）${nb('ftSp',pre.spr!=null?'昨日結算價差 '+pre.spr:'例 -35')}</label>`:`<label>成交價（點）${nb('ftX','')}</label>`}
 ${k=='roll'?`<label>近月平倉價（選填）${nb('ftX','分兩筆下單時填')}</label>`:''}
 <label>手續費（元，選填）${nb('ftF','空白＝依設定估')}</label><label>期交稅（元，選填）${nb('ftT','空白＝0.002% 估')}</label>
 <label style="grid-column:span 2">備註<input id=ftN></label></div>
 ${k=='roll'?'<div class=h style="margin-top:6px">價差不算成本：是兩個月份之間的價格差，會反映在之後的損益。只填價差時，近月用持有均價平倉，總權益不受影響。</div>':''}
 <div class=asbtn><button class=pri onclick="futTrSave('${k}')">儲存</button></div>`)};
window.futTrSave=k=>{const q=num(futV('ftQ')),ym=String(futV('ftY')).trim(),x={id:futNewId(S.fut.trades,'x'),dt:futV('ftD'),acct:futV('ftA')||((S.fut.accts.find(a=>a.mode!='snap')||{}).id||''),k,prod:futV('ftP')||'TMF',side:+futV('ftS')==-1?-1:1,ym,q,note:futV('ftN')};
 if(!x.dt||!/^\d{6}$/.test(ym)||!(q>0)){toast('請填日期、月份（YYYYMM）和口數',1);return}
 if(k=='roll'){x.ym2=String(futV('ftY2')).trim();x.spr=num(futV('ftSp'));const p=num(futV('ftX'));if(p!=null)x.px=p;if(!/^\d{6}$/.test(x.ym2)||x.spr==null){toast('轉倉要填遠月和價差單成交價',1);return}}
 else{x.px=num(futV('ftX'));if(!(x.px>0)){toast('請填成交價',1);return}}
 const f=num(futV('ftF')),t=num(futV('ftT'));if(f!=null)x.fee=f;if(t!=null)x.tax=t;
 S.fut.trades.push(x);save();asClose();toast('已記下期貨'+({open:'開倉',close:'平倉',roll:'轉倉'}[k]),0)};

// ---------- 資金移轉
window.futFl=()=>{const A=S.fut.accts||[];if(!A.length)return futSet();
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>資金移轉</b></div>
 <div class=g><label>日期<input id=flD type=date value="${TODAY}"></label>${futAcctSel(A[0].id,'flA')}
 <label>方向<select id=flK><option value=1>轉進期貨帳戶</option><option value=-1>從期貨帳戶轉出</option></select></label>
 <label>金額（元）<input id=flV type=number step=any inputmode=decimal></label>
 <label style="grid-column:span 2">另一邊<select id=flS><option value=p>被動交割戶</option><option value=a>主動交割戶</option><option value=ext>追蹤範圍以外（銀行、其他帳戶）</option></select></label>
 <label style="grid-column:span 2">備註<input id=flN></label></div>
 <div class=h style="margin-top:6px">和交割戶之間的移轉是帳戶內移動：交割戶現金減少、期貨權益增加，信貸的真實淨資產不變。和追蹤範圍以外之間的移轉算入金／出金。期貨權益算在被動部位，所以轉進期貨帳戶也算被動的淨投入。</div>
 <div class=asbtn><button class=pri onclick="futFlSave()">儲存</button></div>`)};
window.futFlSave=()=>{const v=num(futV('flV')),d=futV('flD');if(!d||!(v>0)){toast('請填日期和金額',1);return}
 S.fut.flows.push({id:futNewId(S.fut.flows,'f'),dt:d,acct:futV('flA')||S.fut.accts[0].id,amt:(+futV('flK')==-1?-1:1)*v,src:['p','a','ext'].includes(futV('flS'))?futV('flS'):'p',note:futV('flN')});save();asClose();toast('已記下資金移轉',0)};

// ---------- 設定：帳戶、準備金、保證金、提醒、手填價格
window.futSet=()=>{const f=S.fut,st=f.set,MK=futMk(S),tm=MK.mg&&MK.mg.TMF;if(MK.mg&&MK.mg.d)try{ls('lcfmg',MK.mg.d)}catch(e){}const F=futAt(S,TODAY,MK),yms=[...new Set([...(F?F.pos.map(o=>o.ym):[]),...Object.keys(f.px||{})])].sort();
 const acc=(f.accts||[]).map((a,i)=>`<div class=c style="padding:8px;margin-top:6px;border:1px solid var(--line);border-radius:8px">
  <div class=g><label>帳戶名稱<input value="${esc(a.name)}" onchange="futAE(${i},'name',this.value)"></label><label>記錄方式<select onchange="futAE(${i},'mode',this.value)"><option value=ledger ${a.mode!='snap'?'selected':''}>逐筆（記每筆交易）</option><option value=snap ${a.mode=='snap'?'selected':''}>快照（照券商畫面填）</option></select></label>
  ${a.mode=='snap'?`<label>帳戶權益（元）<input type=number step=any value="${esc(a.eq)}" onchange="futAE(${i},'eq',this.value)"></label><label>權益日期<input type=date value="${esc(a.eqD)}" onchange="futAE(${i},'eqD',this.value)"></label>`:''}</div>
  ${a.mode=='snap'?`<div class=h style="margin-top:4px">部位（照券商畫面）</div>${(a.pos||[]).map((o,j)=>`<div class=g style="grid-template-columns:1fr 1fr 1fr 1fr 1fr auto;gap:4px;margin-top:4px"><select onchange="futPE(${i},${j},'prod',this.value)">${Object.keys(FUT_P).map(p=>`<option value=${p} ${o.prod==p?'selected':''}>${FUT_P[p].n}</option>`).join('')}</select><input value="${esc(o.ym)}" placeholder="YYYYMM" onchange="futPE(${i},${j},'ym',this.value)"><select onchange="futPE(${i},${j},'side',this.value)"><option value=1 ${+o.side!=-1?'selected':''}>多</option><option value=-1 ${+o.side==-1?'selected':''}>空</option></select><input type=number value="${esc(o.q)}" placeholder="口數" onchange="futPE(${i},${j},'q',this.value)"><input type=number step=any value="${esc(o.avg)}" placeholder="均價" onchange="futPE(${i},${j},'avg',this.value)"><button aria-label="刪除這列" onclick="futPE(${i},${j},'del')">✕</button></div>`).join('')}<button class=lk onclick="futPE(${i},-1,'add')">＋新增一列</button>`:''}
  ${(f.accts||[]).length>1?`<button class=lk onclick="futAE(${i},'del')">刪除這個帳戶</button>`:''}</div>`).join('');
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>📈 期貨設定</b></div>
 <div class=ash>帳戶</div>${acc}<button class=lk onclick="futAE(-1,'add')">＋新增期貨帳戶</button>
 <div class=ash style="margin-top:10px">準備金${tipI('標記哪些錢是期貨的準備金，算「期貨組合」倍數用。第一層：被動交割戶裡保留的現金（元）；第二層：被動部位裡當準備金的代號（例如債券 ETF），用市值算。不另外記帳，只是標記。','準備金')}</div>
 <div class=g><label>第一層：被動現金中保留（元）<input type=number step=any value="${esc(f.resv.cash)}" onchange="S.fut.resv.cash=this.value;save()"></label><label>第二層：代號（用、分隔）<input value="${esc((f.resv.codes||[]).join('、'))}" placeholder="例如 00720B" onchange="S.fut.resv.codes=this.value.split(/[、,，\\s]+/).map(cU).filter(Boolean);save()"></label></div>
 <div class=g><label class=ck style="grid-column:span 2"><input type=checkbox ${+st.resvLiq===1?'checked':''} onchange="S.fut.set.resvLiq=this.checked?1:0;save()"> 期貨權益和準備金也算進「可撐月數」「月付金保留」</label></div>
 <div class=h>預設不算：大跌時這些錢要拿去補保證金，不能同時拿來付月付金。</div>
 <div class=ash style="margin-top:10px">信貸虧損上限到了時，期貨要做什麼${tipI('只提醒，不會自動下單。到了那一段，「明天要做的事 → 要注意」會寫出你選的動作；同時到好幾段時取最嚴的。','虧損上限的期貨動作')}</div>
 <div class=g>${['l1','l2','l3','l4'].map(k=>{const v=Object.assign({},FUT_TIER_DEF,f.tier||{})[k];return`<label>用掉 ${FUT_TIER_TH[k]}%<select onchange="S.fut.tier=Object.assign({},FUT_TIER_DEF,S.fut.tier||{},{${k}:this.value});save()">${Object.keys(FUT_TIER).map(a=>`<option value="${a}" ${a==v?'selected':''}>${FUT_TIER[a]}</option>`).join('')}</select></label>`}).join('')}</div>
 <div class=ash style="margin-top:10px">保證金與費用</div>
 <div class=g><label>微台每口原始保證金（元）<input type=number step=any value="${esc(st.im)}" placeholder="${tm?'期交所 '+Math.round(tm.im):'期貨商網站查'}" onchange="S.fut.set.im=this.value;save()"></label><label>微台每口維持保證金（元）<input type=number step=any value="${esc(st.mm)}" placeholder="${tm?'期交所 '+Math.round(tm.mm):''}" onchange="S.fut.set.mm=this.value;save()"></label>
 <label>每口每邊手續費（元）<input type=number step=any value="${esc(st.fee)}" placeholder="期貨商報價" onchange="S.fut.set.fee=this.value;save()"></label><label>主要顯示<select onchange="S.fut.set.main=this.value;save()">${Object.keys(FUT_SC).map(k=>`<option value=${k} ${st.main==k?'selected':''}>${FUT_SC[k]}</option>`).join('')}</select></label></div>
 <div class=h>空白＝用期交所公告${MK.mg&&MK.mg.d?'（'+esc(MK.mg.d)+'）':''}；你的期貨商收得比較多時填期貨商的數字（小台、大台依每點金額換算）。</div>
 <div class=g><label>結算前幾個交易日提醒轉倉<input type=number value="${esc(st.roll??5)}" onchange="S.fut.set.roll=this.value;save()"></label></div>
 <div class=ash style="margin-top:10px">提醒（可關）</div>
 <div class=g><label class=ck><input type=checkbox ${+st.eqOn!==0?'checked':''} onchange="S.fut.set.eqOn=this.checked?1:0;save()"> 權益占曝險的提醒範圍</label><span></span><label>下限 %<input type=number value="${esc(st.eqLo)}" onchange="S.fut.set.eqLo=this.value;save()"></label><label>上限 %<input type=number value="${esc(st.eqHi)}" onchange="S.fut.set.eqHi=this.value;save()"></label></div>
 <div class=ash style="margin-top:10px">手填結算價${tipI('每個交易日抓期交所各月份的一般交易時段結算價（微台、小台和大台同月份相同）；沒有資料的月份暫用加權指數收盤。手填的價格日期比較新時用手填的。','手填結算價')}</div>
 ${yms.length?yms.map(ym=>{const p=(f.px||{})[ym]||{};return`<div class=g style="grid-template-columns:auto 1fr 1fr;gap:6px;align-items:end"><span>${esc(futYm(ym))}</span><input type=number step=any value="${esc(p.v)}" placeholder="點" onchange="futPxE('${ym}','v',this.value)"><input type=date value="${esc(p.d)}" onchange="futPxE('${ym}','d',this.value)"></div>`}).join(''):'<div class=h>有部位後才列出月份。</div>'}
 <div class=asbtn><button onclick="futOff()">關閉期貨功能</button></div><div class=h>關閉只是不顯示、不計算；資料保留，在台股「🛡️ 風險」下面按「打開期貨」再打開。</div>`)};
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
 <div class=ash style="margin-top:10px">槓桿目標紀錄</div>${(f.tlog||[]).length?f.tlog.slice().reverse().map(o=>`<div class=rkr><span>${esc(o.dt)}</span><span>${FUT_SC[o.sc]||o.sc}：${o.from!=null?(+o.from).toFixed(2):'—'} → ${(+o.to).toFixed(2)} 倍<br><span class=h>${esc(o.why||'')}</span></span></div>`).join(''):'<div class=h>還沒有設過目標。用「槓桿試算」設定時會記下原因。</div>'}`)};
window.futDel=(t,id)=>{const L=t=='x'?S.fut.trades:t=='r'?(S.fut.rec||[]):S.fut.flows,i=L.findIndex(o=>o.id==id);if(i<0||!confirm('刪除這筆？'))return;L.splice(i,1);save();futDet()};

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

// ---------- 槓桿試算（只算給你看，不會擋下單）
window.futCalc=(sc,Lt,prod,side)=>{const C=futCtx();if(!C)return;const st=S.fut.set;sc=FUT_SC[sc]?sc:(FUT_SC[st.main]?st.main:'pas');prod=FUT_P[prod]?prod:'TMF';side=+side==-1?-1:1;
 const tg=(S.fut.tgt||{})[sc],L=num(Lt)??(tg&&num(tg.L))??1,F=C.F,M=futMk(S),ym=(F.pos.find(o=>o.prod==prod)||F.pos[0]||{}).ym||'',mk=ym?futMark(S,ym,TODAY,M):(M.ix?{v:M.ix.v,d:M.ix.d,src:'ix'}:null);
 const held=F.pos.filter(o=>o.prod==prod&&o.side==side).reduce((t,o)=>t+o.q,0),per=mk?mk.v*futMul(prod):null,R0=per?futCalcN(C.X,sc,L,per,side,-held):null,eqT=((num(st.eqLo)??35)+(num(st.eqHi)??65))/200,sp=(num(S.stressP)??25)/100;
 const im=num(st.im),mm=num(st.mm),k=futMul(prod)/10;
 const row=o=>{const ex=Math.abs(o.ex),eqN=o.n==0?F.eq:Math.max(F.eq,ex*eqT),add=o.n*per,nq=per>0?ex/per:0,cl=im>0&&mm>0&&ex>0?futCall(eqN,ex,im*k*nq,mm*k*nq):null;
  return`<tr${o.n==R0.best?' style="font-weight:600"':''}><th scope=row>${o.n>0?'加 ':o.n<0?'減 ':''}${Math.abs(o.n)} 口${side<0?'（空）':''}</th><td>${futX(o.v)}</td><td>${W2(ex)} 萬</td><td>${o.n?(add>0?'+':'−')+W2(Math.abs(add*sp))+' 萬':'—'}</td><td>${cl?(-cl.call*100).toFixed(0)+'%':'—'}</td></tr>`};
 const sel=(id,opts,v)=>`<select id=${id} onchange="futCalc(futV('fcS'),futV('fcL'),futV('fcP'),futV('fcD'))">${opts.map(([a,b])=>`<option value="${a}" ${a==v?'selected':''}>${b}</option>`).join('')}</select>`;
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>槓桿試算</b></div><div class=h>只算給你看，不會擋下單。新增口數的錢假設從被動現金轉進期貨帳戶。</div>
 <div class=g style="margin-top:6px"><label>用哪一種算法${sel('fcS',Object.keys(FUT_SC).map(k=>[k,FUT_SC[k]]),sc)}</label><label>目標倍數<input id=fcL type=number step=0.01 value="${L}" onchange="futCalc(futV('fcS'),this.value,futV('fcP'),futV('fcD'))"></label>
 <label>商品${sel('fcP',Object.keys(FUT_P).map(p=>[p,FUT_P[p].n]),prod)}</label><label>方向${sel('fcD',[['1','加多單'],['-1','加空單']],String(side))}</label></div>
 <div class=rkr><span>現在</span><span>${FUT_SC[sc]} ${futX(C.L[sc])}</span></div>
 ${R0?`<table class=ftb style="margin-top:6px"><thead><tr><th scope=col style="width:20%">口數</th><th scope=col style="width:20%">${FUT_SC[sc]}</th><th scope=col style="width:20%">期貨曝險</th><th scope=col style="width:20%">壓力虧損多</th><th scope=col style="width:20%">離追繳</th></tr></thead><tbody>${R0.rows.map(row).join('')}</tbody></table>
 <div class=h style="margin-top:4px">每口 ${W2(per)} 萬（${esc(futSrcN[mk.src]||'')} ${futPx(mk.v)}）。不動口數時用現在的權益；加口數時權益至少補到提醒範圍中間（${(eqT*100).toFixed(0)}%）；壓力虧損＝多出來的曝險 × 被動壓力跌幅 ${(sp*100).toFixed(0)}%；離追繳要在設定填保證金。</div>`:'<div class=h>沒有價格資料，算不出每口曝險。到設定手填結算價。</div>'}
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
