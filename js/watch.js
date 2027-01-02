// 👀 觀察名單：代號＋策略＋一句理由。不是論點、不算績效、沒有上限 5 個的限制；
// 每天用同一套策略規則（eval.js 的 evCheck）判斷，依「還差幾項」排序，條件都符合時在「今日」提醒。
// 資料存在設定檔頂層的 watch（舊版本會原樣保留）；信貸與損益的計算不讀它。
// 依賴 eval.js（evCheck、evPx、evOpen、evRender）、check.js（CK）、strategy-engine.js（stStrat）、asset-engine.js（asThesisOf）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

const WL_MAX=30,WL_X='X';let WLC={k:'',L:[]};
// 工具自選（2026-11-21）：和自己的策略無關、由晨報每週候選或 Claude 研究挑出來的；不跑策略檢核，只追蹤價格與理由
// 自己從「先看公司」加的（src:'self'，2026-12-25）也不跑策略檢核，只是名稱不同
const wlSidN=(sid,w)=>sid==WL_X?(w&&w.src=='self'?'不套策略':'工具自選'):sid;
const wlAll=()=>Array.isArray(S.watch)?S.watch:[];
const wlHas=(c,sid)=>wlAll().some(w=>w.c==cU(c)&&w.sid==sid);
window.wlAdd=(c,sid,src)=>{c=cU(c);if(!c||!sid||wlHas(c,sid))return;if(wlAll().length>=WL_MAX){toast(`觀察名單最多 ${WL_MAX} 檔，先移除不看的`,0);return}
 const px=typeof evPx=='function'?evPx(c):null;const w={c,sid,d:TODAY,px0:px!=null?px:null,note:''};if(src)w.src=src;S.watch=wlAll().concat([w]);save();toast(`已加入觀察名單：${c} ${nameOf(c)}（${wlSidN(sid,w)}）`,0);wlRe()};
window.wlDel=(c,sid)=>{S.watch=wlAll().filter(w=>!(w.c==c&&w.sid==sid));save();wlRe()};
window.wlNote=(c,sid)=>{const w=wlAll().find(x=>x.c==c&&x.sid==sid);if(!w)return;const v=prompt(`${c} ${nameOf(c)}：為什麼想觀察？（一句話，可留空）`,w.note||'');if(v===null)return;w.note=v.trim().slice(0,80);save();wlRe()};
// ---------- 🎯 觀察買價（2027-01-02）----------
// 每檔可以設「拉回到多少以下」（bp.lo）、「站上多少」（bp.hi）、「站上均線」（bp.ma），任一個到了就提醒；wt＝在等什麼事（一句話）；bpD＝設定日
// 只看最新收盤，不是策略條件、不算論點；到價只代表可以回來評估。配股、減資、分割後固定價會照設定日之後的股數變動換算
// 換算只算到「手上這個股價的日期」：除權、分割的事件會提早一天進資料，當天早上股價還是前一天的，先換算會誤報到價
const BP_MA={m20:'月線',m60:'季線',m120:'半年線'},BP_NEAR=3;
function bpClean(b){const o={};if(!b)return null;for(const k of['lo','hi']){const v=num(b[k]);if(v>0)o[k]=v}if(BP_MA[b.ma])o.ma=b.ma;return Object.keys(o).length?o:null}
// 均線：大跳動落在計算期間內才不算（月線約 32 天、季線 95 天、半年線 190 天），更早的不影響
const BP_MAD={m20:32,m60:95,m120:190},bpMa=(m,k,to)=>!m||m.jp&&dDays(m.jp[0],to)<=BP_MAD[k]?null:num(m[k]);
const bpK=(m,d,to)=>m&&d&&Array.isArray(m.adj)?m.adj.filter(e=>e[0]>d&&e[0]<=to&&e[2]>0).reduce((a,e)=>a*e[2],1):1;
// 設定日之後有解釋不了的大跳動（檢核資料的 jp）、又沒有對應的股數變動：可能是分割還沒換算，照比但要提醒先確認
const bpJp=(m,d,to)=>m&&m.jp&&d&&m.jp[0]>d&&m.jp[0]<=to&&!(m.adj||[]).some(e=>e[0]>d&&e[0]<=to&&Math.abs(e[2]-1)>0.02)?`${ckMD(m.jp[0])} 單日 ${m.jp[1]>=0?'+':'−'}${Math.abs(m.jp[1]).toFixed(1)}%，可能是分割或減資還沒換算，先確認價位`:'';
// 一筆的現況：L 每個價位 {k,t 說明,px 價位,ok 到了,g 股價還要漲跌幾 %}，best 最接近的那個（到了的優先）
function bpEval(w){const b=bpClean(w&&w.bp),wt=String(w&&w.wt||'').trim();if(!b&&!wt)return null;
 let P=null;try{P=pxNow(w.c)}catch(e){}const px=P?P.v:null,m=typeof CK!='undefined'&&CK&&CK.s&&typeof ckM=='function'?ckM(w.c):null,to=P&&P.d||TODAY,K=bpK(m,w.bpD,to),fx=v=>K==1?v:+(v*K).toFixed(2),L=[];
 const add=(k,t,v,ok,miss)=>L.push({k,t,px:v,ok:!!ok,g:v!=null&&px>0?(v/px-1)*100:null,miss:miss||''});
 if(b){if(b.lo){const v=fx(b.lo);add('lo',`拉回到 ${f2(v)}`,v,px!=null&&px<=v)}if(b.hi){const v=fx(b.hi);add('hi',`站上 ${f2(v)}`,v,px!=null&&px>=v)}
  if(b.ma){const v=bpMa(m,b.ma,to),n=BP_MA[b.ma];v==null?add('ma',`站上${n}`,null,0,m&&num(m[b.ma])!=null?'近期有大跳動，均線先不算':`${n}資料不足`):add('ma',`站上${n} ${f2(v)}`,v,px!=null&&px>v)}}
 const best=L.slice().sort((x,y)=>(y.ok-x.ok)||(x.g==null)-(y.g==null)||Math.abs(x.g)-Math.abs(y.g))[0]||null;
 // 等的事和月營收有關：附上最新一個月的年增率，才知道等的那個月公布了沒
 let rev='';if(/營收/.test(wt)&&m&&Array.isArray(m.ry)&&m.ry.length&&CK.rM){const r=num(m.ry[m.ry.length-1]);if(r!=null)rev=`最新 ${+String(CK.rM).slice(5,7)} 月營收年增 ${r>=0?'+':''}${r.toFixed(1)}%`}
 return{w,px,d:P?P.d:'',L,best,ok:!!(best&&best.ok),near:!!(best&&!best.ok&&best.g!=null&&Math.abs(best.g)<=BP_NEAR),wt,rev,K,jp:b&&(b.lo||b.hi)?bpJp(m,w.bpD,to):''}}
// 收尾（2027-01-02）：設定之後記了這檔的買進，就把觀察買價收起來（今日頁、晨報不再列；資料留著，刪掉那筆買進會再出現）
// bpT＝最後一次設定或按「留著」的日期、bpN＝那時候從那天起已經有幾筆買進（同一天先買再設的不算）；沒有 bpT 的是舊資料，看基準日之後有沒有買進
const bpBuys=(c,d,eq)=>(S.trades||[]).filter(x=>x&&x.k=='buy'&&cU(x.n)==c&&(eq?String(x.dt||'')>=d:String(x.dt||'')>d)).length;
const bpDone=w=>!!(w&&(bpClean(w.bp)||w.wt))&&(w.bpT?bpBuys(w.c,w.bpT,1)>(+w.bpN||0):bpBuys(w.c,w.bpD||w.d||TODAY)>0);
const bpMark=w=>{w.bpT=TODAY;w.bpN=bpBuys(w.c,TODAY,1)};
// 設了滿 30 天還沒動作：今日頁問留著還是移除；按留著就再等 30 天，不會自動刪
const BP_ASK=30,bpAge=w=>{const d=w.bpT||w.bpD||w.d;return d?Math.round(dDays(d,TODAY)):0},bpOld=x=>bpAge(x.w)>=BP_ASK;
window.bpKeep=(c,sid)=>{const w=wlAll().find(x=>x.c==c&&x.sid==sid);if(!w)return;bpMark(w);save();toast(`留著，${BP_ASK} 天後再問`,0);if(typeof asCalc=='function')asCalc()};
window.bpRm=(c,sid)=>{if(confirm(`把 ${c} ${nameOf(c)} 從觀察名單移除？寫過的理由和草稿會一起刪掉。`))wlDel(c,sid)};
// 排序：到價的在前，再照還差多少；算不出距離的在後；只寫等什麼事、沒設價位的在最後
function bpList(){const r=x=>x.ok?0:x.best?x.best.g==null?2:1:3;return wlAll().filter(w=>!bpDone(w)).map(bpEval).filter(Boolean).sort((a,b)=>r(a)-r(b)||Math.abs(a.best&&a.best.g||0)-Math.abs(b.best&&b.best.g||0)||(a.w.c<b.w.c?-1:1))}
const bpGap=x=>x.g==null?'':`還要${x.g>=0?'漲':'跌'} ${Math.abs(x.g).toFixed(1)}%`;
// 一行說明：到了哪個、還差多少、其他價位
function bpTxt(x){if(!x.best)return'';const y=x.L.filter(o=>o!==x.best).map(o=>o.t+(o.ok?'（到了）':o.g!=null?`（${bpGap(o)}）`:''));
 return`${x.ok?`<b class=ok>到了：${esc(x.best.t)}</b>`:x.best.g==null?`${esc(x.best.t)}（${esc(x.px==null?'沒有股價':x.best.miss)}）`:`${esc(x.best.t)}，<b${x.near?' class=wn':''}>${bpGap(x.best)}</b>`}${y.length?`；${esc(y.join('、'))}`:''}${x.K!=1?' <span class=h>（配股或分割後已換算）</span>':''}${x.jp?` <span class=wn>⚠️ ${esc(x.jp)}</span>`:''}`}
const bpWait=x=>x.wt?`⏳ 等：${esc(x.wt.replace(/^等\s*(?=[^待於等])/,''))}${x.rev?` <span class=h>（${esc(x.rev)}）</span>`:''}`:'';
// 觀察名單裡的那一行
const bpLine=w=>{const x=bpEval(w),go=t=>`<button class=lk onclick="bpOpen('${w.c}','${w.sid}')">${t}</button>`;return x&&bpDone(w)?`<div class=h>🎯 已經買進，觀察買價收起來了 ${go('重新設')}</div>`:x?`<div>🎯 ${x.best?`觀察買價：${bpTxt(x)}`:'還沒設價位'}${x.wt?`<br>${bpWait(x)}`:''} ${go('改')}</div>`:`<div>${go('🎯 設觀察買價')}</div>`};
// 轉成規劃時帶過去，當作進場訊號
const bpEntry=w=>{const b=w&&!bpDone(w)&&bpEval(w);return b?[{t:b.L.length?'觀察買價：'+b.L.map(o=>o.t).join('、或 '):'等的事',chk:b.wt}]:[]};
// 現在的價位（換算過的）：表單帶入、比對有沒有改、匯入時和新的合併，都用這個，不能用存的原始值
function bpCur(w){const b=bpClean(w&&w.bp);if(!b)return null;const x=bpEval(w);for(const o of x.L)if((o.k=='lo'||o.k=='hi')&&o.px!=null)b[o.k]=o.px;return b}
const bpWord=b=>!b?[]:[b.lo&&`拉回到 ${f2(b.lo)}`,b.hi&&`站上 ${f2(b.hi)}`,b.ma&&`站上${BP_MA[b.ma]}`].filter(Boolean);
// 匯入時和已經設的合併：只換這次有給的，其他留著；留下來的和新的矛盾（拉回到 ≥ 站上）就拿掉舊的那個。keep／drop 給預覽寫清楚
function bpMerge(w,bp){const c=bpCur(w),n=bpClean(bp),r=Object.assign({},c||{},n||{}),drop={};if(!n)return{bp:c,keep:[],drop:[]};
 if(r.lo&&r.hi&&r.lo>=r.hi){const k=n.lo?'hi':'lo';drop[k]=r[k];delete r[k]}
 const keep={};for(const k of['lo','hi','ma'])if(c&&c[k]&&!n[k]&&r[k])keep[k]=c[k];return{bp:bpClean(r),keep:bpWord(keep),drop:bpWord(drop)}}
// 新價位的基準日：使用者看著哪一天的股價設的（資料是昨天的就算昨天，今天才除權的會照樣換算）
const bpBase=c=>{let P=null;try{P=pxNow(c)}catch(e){}const k=typeof CK!='undefined'&&CK&&CK.d||'';return P&&P.d&&k&&P.d>=k&&P.d<=TODAY?P.d:TODAY};
window.bpOpen=(c,sid)=>{const w=wlAll().find(x=>x.c==c&&x.sid==sid);if(!w)return;const b=bpCur(w)||{},P=pxNow(c),m=typeof CK!='undefined'&&CK&&CK.s?ckM(c):null,ma=m?Object.keys(BP_MA).filter(k=>bpMa(m,k,CK.d||TODAY)!=null).map(k=>`${BP_MA[k]} ${f2(m[k])}`).join('、'):'',i=(id,v,ph)=>`<input id=${id} type=number step=any inputmode=decimal value="${v??''}" placeholder="${ph}">`;
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>🎯 ${esc(c)} ${esc(nameOf(c))} 觀察買價</b></div>
  <div class=h>${P&&P.v!=null?`現價 ${f2(P.v)}${P.d?`（${ckMD(P.d)}）`:''}`:'還沒有股價'}${ma?`；${ma}`:''}</div>
  <div class=h>填一個就好；填兩個以上，任一個到了就提醒。只看收盤價。</div>
  <div class=g style="margin-top:8px"><label>拉回到（元以下）${i('bpLo',b.lo,'例如 90')}</label><label>站上（元以上）${i('bpHi',b.hi,'例如 120')}</label><label>站上均線<select id=bpMa><option value="">不用</option>${Object.keys(BP_MA).map(k=>`<option value=${k} ${b.ma==k?'selected':''}>${BP_MA[k]}（每天自動更新）</option>`).join('')}</select></label></div>
  <label style="display:block;margin-top:8px">在等什麼事（可不填）<input id=bpWt maxlength=80 value="${esc(w.wt||'')}" placeholder="例如：下個月營收年增轉正"></label>
  <div class=asbtn style="margin-top:10px"><button class=pri onclick="bpSave('${c}','${sid}')">儲存</button>${bpClean(w.bp)||w.wt?`<button onclick="bpSave('${c}','${sid}',1)">清掉</button>`:''}<button onclick="evOpen({mode:'stock'})">← 回觀察名單</button></div>
  <div class=h style="margin-top:6px">到價只是提醒你回來看，不是買進訊號：先看等的事有沒有成立，再評估、決定停損。</div>`)};
// 存：bp 是現在的價位（換算後）；沒填任何價位就拿掉，有變才整組換掉並更新基準日，沒變就留著原本的
function bpSet(w,bp,wt){const b=bpClean(bp),t=String(wt||'').trim().slice(0,80),same=JSON.stringify(b)==JSON.stringify(bpCur(w));if(b){if(!same||!w.bpD){w.bp=b;w.bpD=bpBase(w.c)}}else{delete w.bp;delete w.bpD}if(t)w.wt=t;else delete w.wt;if(b||t)bpMark(w);else{delete w.bpT;delete w.bpN}}
window.bpSave=(c,sid,clr)=>{const w=wlAll().find(x=>x.c==c&&x.sid==sid);if(!w)return;const v=id=>{const e=$(id);return e?String(e.value||'').trim():''},lo=num(v('bpLo')),hi=num(v('bpHi'));
 if(!clr){if(v('bpLo')&&!(lo>0)||v('bpHi')&&!(hi>0)){toast('價格要大於 0',0);return}if(lo>0&&hi>0&&lo>=hi){toast('「拉回到」要比「站上」低',0);return}}
 bpSet(w,clr?null:{lo,hi,ma:v('bpMa')},clr?'':v('bpWt'));save();WLC.k='';if(typeof asCalc=='function')asCalc();toast(clr?'已清掉觀察買價':'已儲存觀察買價',0);evOpen({mode:'stock'})};
// 所屬主題（2026-11-23）：還沒持有的股票也能設定（族群上限、主題占比用），存在 S.attr[代號].theme，優先於產業別
window.grpAsk=c=>{c=cU(c);const a=(S.attr||{})[c]||{},ind=typeof indOf=='function'?indOf(c):'',L=typeof asThemeL=='function'?asThemeL():[];
 const v=prompt(`${c} ${nameOf(c)} 的所屬主題（族群上限、主題占比用）。留空＝用產業別「${ind||'未分類'}」${L.length?'\n目前有的主題：'+L.join('、'):''}`,a.theme||'');if(v===null)return;
 S.attr=S.attr||{};const x=S.attr[c]=S.attr[c]||{};x.theme=v.trim();x.d=TODAY;save();toast(v.trim()?`${c} 主題設成「${v.trim()}」`:`${c} 改回用產業別`,0);
 if($('asOv').style.display=='flex'&&typeof evRender=='function')evRender();else if(typeof asCalc=='function')asCalc()};
const wlRe=()=>{WLC.k='';if($('asOv').style.display=='flex'&&($('wlBox')||document.querySelector('#asOvB .evc'))&&typeof evRender=='function'){const y=$('asOvB').scrollTop;evRender();$('asOvB').scrollTop=y;wlAfter()}else if(typeof asCalc=='function')asCalc()};
// 每一筆的判斷；結果在檢核資料或名單沒變時沿用
function wlEval(){if(typeof CK=='undefined'||!CK||!CK.s||typeof evCheck!='function')return null;const k=[CK._t,CK.d,TODAY,JSON.stringify(wlAll()),(S.theses||[]).length,(S.trades||[]).length].join('|');if(WLC.k==k)return WLC.L;
 const L=wlAll().map(w=>{const X=w.sid==WL_X,st=X?null:stStrat(S,w.sid),T=typeof asThesisOf=='function'?asThesisOf(S,w.c):null;let r=null;try{if(st)r=evCheck(w.c,st)}catch(e){}
  const px=typeof evPx=='function'?evPx(w.c):null,dr=w.draft||{};return{w,st,T,v:X?'tool':r?r.v:'bad',why:X?(dr.why||w.note||`${wlSidN(w.sid,w)}：只追蹤價格與理由`):r?r.why:'這個策略已經不存在',n:X?50:r?r.lack.length:99,px,chg:px!=null&&w.px0>0?(px/w.px0-1)*100:null}});
 const o={ok:0,wait:1,tool:1.5,bad:2};L.sort((a,b)=>o[a.v]-o[b.v]||a.n-b.n||(a.w.c<b.w.c?-1:1));WLC={k,L};return L}
// 🔍 評估畫面最上面的名單
function wlHtml(){const A=wlAll();if(!A.length)return`<div id=wlBox class=evdrop><div class=sub>👀 觀察名單</div><div class=h>還沒有。評估一檔股票${evNS()?'':'，或用「從策略找股票」找到想追蹤的'}，按「👀 加入觀察」。${evNS()?'':'有選策略的，每天會用策略規則重新判斷。'}</div></div>`;
 const L=wlEval();if(!L)return`<div id=wlBox class=evdrop><div class=sub>👀 觀察名單（${A.length}）</div><div class=h>檢核資料讀取中…</div></div>`;const ic={ok:'✅',wait:'⏳',bad:'⛔',tool:'🧭'},nOk=L.filter(x=>x.v=='ok'&&!x.T&&!nbPz(x.st)).length;
 return`<div id=wlBox class=evdrop><div class=sub>👀 觀察名單（${A.length}）${nOk?`　<span class=ok>${nOk} 檔可以準備買</span>`:''}</div>${L.map(x=>{const w=x.w,age=Math.round((Date.parse(TODAY)-Date.parse(w.d||TODAY))/864e5);
  const X=w.sid==WL_X,op=X?`evOpen({codes:['${w.c}'],mode:'stock'})`:`evOpen({codes:['${w.c}'],sid:'${w.sid}',mode:'stock'})`,dr=w.draft||{};
  return`<div class=tmr><a href="#" onclick="${op};return false"><b>${ic[x.v]} ${esc(w.c)} ${esc(nameOf(w.c))}</b></a>（${esc(wlSidN(w.sid,w))}）${x.T?` <span class="thc on">已有 ${esc(x.T.id)}</span>`:''}${x.chg!=null?` <span class=h>加入後</span> <b class="${x.chg>=0?'up':'dn'}">${x.chg>=0?'+':''}${x.chg.toFixed(1)}%</b>`:''} <span class=h>${age} 天</span>
   <div class="${x.v=='ok'&&!nbPz(x.st)?'ok':'h'}">${x.v=='ok'?nbPz(x.st)?`條件都符合；⏸ ${esc(x.st.id)} 暫停新買進`:'條件都符合，可以準備買':(X?'💡 ':'')+esc(String(x.why).slice(0,X?140:90))}</div>${dr.tag?`<div class=h>🏷 AI 標籤：<b>${esc(dr.tag)}</b>（${esc(ckMD(dr.tagD||''))}${dr.tagPx!=null?`，當時 ${f2(dr.tagPx)}${x.px>0?`，到現在 ${aaPct((x.px/dr.tagPx-1)*100)}`:''}`:''}）</div>`:''}${(dr.entry||[]).length?`<div class=h>🎯 進場訊號：${dr.entry.map(e=>esc(String(e.t).slice(0,60))+(e.chk?`（${esc(String(e.chk).slice(0,60))}）`:'')).join('；')}</div>`:''}${dr.risk?`<div class=h>⚠️ 風險：${esc(String(dr.risk).slice(0,90))}</div>`:''}${(dr.pillars||[]).length?`<div class=h>支柱草稿 ${dr.pillars.length} 根${(dr.peers||[]).length?`｜同業 ${esc(dr.peers.join('、'))}`:''}</div>`:''}${dr.src?`<div class=h>來源：${esc(String(dr.src).slice(0,80))}</div>`:''}${w.note?`<div class=h>📝 ${esc(w.note)}</div>`:''}${bpLine(w)}
   <button onclick="${op}">🔍 ${X?'評估':'看條件'}</button>${x.T||evNS()?'':`<button onclick="wlPlan('${w.c}','${w.sid}')">📋 轉成規劃中</button>`}<button onclick="wlNote('${w.c}','${w.sid}')">📝</button><button onclick="grpAsk('${w.c}')" title="所屬主題">🏷 ${esc(stGrpOf(S,w.c)[0])}</button><button onclick="wlDel('${w.c}','${w.sid}')">移除</button></div>`}).join('')}
  <div class=h>${evNS()?'只是追蹤，不影響任何數字。':`依「可以買 → 還差幾項 → 不套策略 → 不買」排序。只是追蹤，不是論點，不算進策略績效。「📋 轉成規劃中」會建立規劃中論點並帶入草稿（買進理由、錯了條件、支柱、同業），打開表單讓你改。`}</div></div>`}
// 觀察名單 → 規劃中論點（2026-11-21）：選策略（工具自選的要選一個，或「U 不歸類」）→ 建立論點、帶入草稿 → 從觀察名單移除 → 打開論點表單
const wlPlanN=()=>(S.theses||[]).filter(T=>T.status=='plan').length,WL_PMAX=()=>typeof EV_PLAN_MAX!='undefined'?EV_PLAN_MAX:5;
window.wlPlan=(c,sid)=>{c=cU(c);const w=wlAll().find(x=>x.c==c&&x.sid==sid);if(!w)return;
 if(wlPlanN()>=WL_PMAX()){toast(`規劃中論點已有 ${wlPlanN()} 個（上限 ${WL_PMAX()}）：先在「🔍 評估 → 規劃中」放棄一個`,0);return}
 const on=(S.strategies||[]).filter(s=>+s.on),pre=sid!=WL_X&&stStrat(S,sid)?sid:'';
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>📋 ${esc(c)} ${esc(nameOf(c))} 轉成規劃中</b></div>
  <div class=h>選這筆投資要照哪個策略。App 判斷不是 ✅ 的會標「規則外觀察」，績效另外算；「U 不歸類」不套策略規則，下一步要自己填停損和重新評估日。</div>
  <div class=chips style="margin-top:8px">${on.map(st=>`<button class="${st.id==pre?'pri':''}" onclick="wlPlanGo('${c}','${sid}','${st.id}')">${nbIc(st)}${esc(st.id)} ${esc(typeof evNm=='function'?evNm(st):st.name||'')}</button>`).join('')}<button onclick="wlPlanGo('${c}','${sid}','${ST_U}')">U 不歸類</button></div>
  <div class=asbtn style="margin-top:8px"><button onclick="evOpen({mode:'stock'})">← 回觀察名單</button></div>`)};
window.wlPlanGo=(c,sid,nsid)=>{const w=wlAll().find(x=>x.c==c&&x.sid==sid);if(!w)return;if(wlPlanN()>=WL_PMAX())return;
 // 不歸類要自己填停損和重新評估日，用同一張表單（company.js）
 if(nsid==ST_U&&typeof coPlan=='function'){coPlan(c,sid);return}
 const dr=w.draft||{},st=nsid==ST_U?null:stStrat(S,nsid),T=stNewThesis(S,{code:c,sid:nsid,status:'plan'});if(st)T.sver=st.ver;
 T.why=String(dr.why||w.note||'');T.wrongIf=String(dr.wrongIf||'');if(dr.risk)T.riskNote=String(dr.risk);
 if(Array.isArray(dr.pillars)&&dr.pillars.length)T.pillars=dr.pillars.slice(0,3).map(p=>({t:String(p.t||''),chk:String(p.chk||'')}));
 if(Array.isArray(dr.peers)&&dr.peers.length)T.peers=dr.peers.slice(0,5);if(typeof coEntryTo=='function')coEntryTo(T,dr,w);T.src0=w.src=='weekly'?'weekly':sid==WL_X?'tool':'watch';if(w.wk)T.wk=w.wk;if(w.px0!=null)T.wpx0=w.px0;
 if(st&&typeof evCheck=='function'){try{const r=evCheck(c,st);if(r.v!='ok')T.ovr={d:TODAY,v:r.v,why:r.why}}catch(e){}}
 S.theses.push(T);if(typeof tlNewM=='function')tlNewM(T,w.src=='weekly'?'從週報候選轉成規劃中':'從觀察名單轉成規劃中');S.watch=wlAll().filter(x=>x!==w);asClose();stOpen.add(T.id);stFilter='all';if(stTab!='th'){stTab='th';ls('lcst','th')}setWs('st');upd();
 toast(`已建立規劃中論點 ${T.id}（${c} ${nameOf(c)}）${T.ovr?'，標「規則外觀察」':''}：請補停損、分批，確認草稿`,0)};
// 評估卡、篩選結果上的按鈕
const wlBtn=(c,sid)=>wlHas(c,sid)?`<button onclick="wlDel('${cU(c)}','${sid}')">👀 觀察中（移除）</button>`:`<button onclick="wlAdd('${cU(c)}','${sid}')">👀 加入觀察</button>`;
const wlMini=(c,sid)=>wlHas(c,sid)?' <span class=h>👀 觀察中</span>':` <button onclick="wlAdd('${cU(c)}','${sid}')">👀</button>`;
// 「今日」：有條件都符合、而且還沒建論點的才提醒；有設觀察買價的列出還差多少（2027-01-02）
const BP_TOP=5;
function bpToday(){const L=bpList();if(!L.length)return'';const n=L.filter(x=>x.ok).length,D=[...new Set(L.map(x=>x.d).filter(Boolean))].sort().pop()||'',top=Math.max(BP_TOP,n),
  row=x=>`<div class=tmr><a href="#" onclick="bpOpen('${x.w.c}','${x.w.sid}');return false"><b>${x.ok?'🎯 ':''}${esc(x.w.c)} ${esc(nameOf(x.w.c))}</b></a>${x.px!=null?` ${f2(x.px)}${x.d&&x.d!=D?` <span class=h>（${ckMD(x.d)}）</span>`:''}`:''}${x.best?`　${bpTxt(x)}`:''}${x.wt?`<div>${bpWait(x)}</div>`:''}</div>`;
 return`<div class=p style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;align-items:center"><span><b>🎯 觀察買價</b>${tipI('觀察名單裡有設價位的股票，用最新收盤算還要漲跌多少，最接近的排前面。到價只是提醒你回來評估，不是買進訊號。在「🔍 評估」的觀察名單設定。','觀察買價')} <span class=h>${D?ckMD(D)+' 收盤':''}${n?`｜<b class=ok>${n} 檔到了</b>`:''}</span></span><button onclick="evOpen({mode:'stock'})">名單 ›</button></div>${L.slice(0,top).map(row).join('')}${L.length>top?`<details><summary class=h>其他 ${L.length-top} 檔</summary>${L.slice(top).map(row).join('')}</details>`:''}${L.filter(bpOld).map(x=>`<div class=tmr>⏳ <b>${esc(x.w.c)} ${esc(nameOf(x.w.c))}</b> 設了 ${bpAge(x.w)} 天，還要等嗎？ <button onclick="bpKeep('${x.w.c}','${x.w.sid}')">留著</button><button onclick="bpRm('${x.w.c}','${x.w.sid}')">移除</button></div>`).join('')}</div>`}
function wlAfter(){const el=$('wlToday');if(!el)return;if(typeof isS=='function'&&isS()||!wlAll().length){el.innerHTML='';return}const L=wlEval(),G=(L||[]).filter(x=>x.v=='ok'&&!x.T&&!nbPz(x.st));
 el.innerHTML=(G.length?`<div class=p style="margin-bottom:10px"><div class="asl alll" onclick="evOpen({mode:'stock'})"><span><b>👀 觀察名單：${G.length} 檔可以準備買</b> <span class=h>${G.slice(0,4).map(x=>esc(x.w.c)+' '+esc(nameOf(x.w.c))+'（'+esc(x.w.sid)+'）').join('、')}</span></span><button>看 ›</button></div></div>`:'')+bpToday()}
