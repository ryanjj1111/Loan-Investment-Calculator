// 📊 資產首頁、個股頁、快速記交易（只在專業版顯示）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/
// 依賴 ui.js（$、esc、R、W2、nameOf、toast、upd、save、calc、renderTrades、NEW）、strategy-ui.js（stWs、stTxt、stTi）與 asset-engine.js

let asG=ls('lcag')||'ac',asSo=ls('lcas')||'mv',asF=ls('lcaf')||'all',asCl=ls('lcac')=='1',AT=null,asCur=null;
const asPct=v=>v==null||isNaN(v)?'—':(v>=0?'+':'')+v.toFixed(1)+'%';
const asM=v=>v==null||isNaN(v)?'—':(v>=0?'+':'−')+W2(Math.abs(v))+' 萬';
const asY=v=>v==null||isNaN(v)?'—':(v>=0?'+':'−')+R(Math.abs(v));
const asC=v=>v==null||isNaN(v)?'':v<0?'dn':'up';
const asD=d=>d?String(d).slice(5).replace('-','/'):'';
// 依用途（設定精靈 S.use）：沒有信貸、沒有策略的人不畫那些區塊；舊設定檔都照舊（setup.js）
function asNL(){return typeof suNL=='function'&&suNL()}function asNS(){return typeof suNS=='function'&&suNS()}
function asAcL(ac){return typeof acL=='function'?acL(ac):ac=='p'?'被動':'主動'}
const asKN=k=>({buy:'買進',sell:'賣出',div:'配息',sdiv:'配股'})[k]||k;

function asBuild(){if(!$('pgA'))return;const cdd=$('cardsD');if(cdd){cdd.open=isS()||ls('lccd')!='0';cdd.ontoggle=()=>{if(!isS())ls('lccd',cdd.open?'1':'0');asCardsSum()}}if(typeof pxApply=='function'&&typeof PXL!='undefined'&&Object.keys(PXL).length)setTimeout(pxApply,0);const sel=(v,f,L)=>`<select onchange="${f}(this.value)">${L.map(([k,l])=>`<option value="${k}" ${v==k?'selected':''}>${l}</option>`).join('')}</select>`;
 const ns=asNS();if(ns&&asG=='st')asG='ac';if(ns&&(asSo=='stop'||asSo=='v'))asSo='mv';if(ns&&(asF=='ok'||asF=='bad'))asF='all';
 $('asGrp').innerHTML=`<label>分組 ${sel(asG,'asSetG',[['ac',asNL()?'類型':'部位'],...(ns?[]:[['st','策略']]),['tag','族群'],['no','不分組']])}</label><label>排序 ${sel(asSo,'asSetSo',[['mv','市值'],['pl','損益 %'],['w','占比'],...(ns?[]:[['stop','離停損'],['v','判斷結果']]),['my','自訂']])}</label>${asSo=='my'&&typeof ordTog=='function'?ordTog('tw'):''}`;
 $('asFlt').innerHTML=(ns?[['all','全部'],['al','⚠️ 有提醒']]:[['all','全部'],['ok','✅ 可以買／加碼'],['bad','⛔ 不買'],['al','⚠️ 有提醒']]).map(([k,l])=>`<button class="${asF==k?'on':''}" onclick="asSetF('${k}')">${l}</button>`).join('');$('asClosed').checked=asCl;asCalc()}
window.asSetG=k=>{asG=k;ls('lcag',k);asBuild()};window.asSetSo=k=>{asSo=k;ls('lcas',k);asBuild()};window.asSetF=k=>{asF=k;ls('lcaf',k);asBuild()};
window.asShowClosed=v=>{asCl=!!v;ls('lcac',v?'1':'0');asCalc()};

// ---------- 首頁
// 期間報酬或年化（滿半年）的文字
const asRetTxt=v=>v.days>=182.6?'年化 '+asPct(v.xr):v.few==2?'大部分已經賣出，不算報酬率':v.few?'大部分的錢最近才投入，先不算報酬率':'期間報酬 '+asPct(v.ret);
function asBmTxt(v){const bm=esc(bmC(S));if(v.bmDiff!=null&&v.bmVal){const pp=v.ret!=null&&v.bmRet!=null?v.ret-v.bmRet:null;return`你 <b class="${asC(v.tot)}">${asM(v.tot)}</b>、${bm} <b class="${asC(v.bmTot)}">${asM(v.bmTot)}</b> → <b class="${asC(v.bmDiff)}">${v.bmDiff>=0?'多':'少'} ${W2(Math.abs(v.bmDiff))} 萬</b>${pp!=null?` <span class=h>（期間報酬 ${asPct(v.ret)} 對 ${asPct(v.bmRet)}，${pp>=0?'多':'少'} ${Math.abs(pp).toFixed(1)} 個百分點）</span>`:''}`}if(!v.inv)return'—';if(v.miss.length)return'<span class=h>需要全部現價</span>';if(v.bmMiss)return`你 <b class="${asC(v.tot)}">${asM(v.tot)}</b>；<span class=wn>缺 ${v.bmMiss} 筆交易當天的 ${bm} 價格</span>`;return`<span class=wn>需要 ${bm} 現價</span>`}
// ⓘ 裡的市值：現在的持股（加領到的配息）和改買基準 ETF 會有多少
const asBmMv=(l,v)=>v.bmVal?`${l}：持股 ${W2(v.mv)} 萬${v.div?`＋配息 ${W2(v.div)} 萬`:''}，改買 ${bmC(S)} 會是 ${W2(v.bmVal)} 萬${v.bmDiv?`（含配息 ${W2(v.bmDiv)} 萬）`:''}。`:'';
// 還沒記的配息：撥款後除息、有持股、沒有配息紀錄（和月結「配息」那一步同一份清單）
function asDivMiss(){let L=null;try{L=typeof msDivTodo=='function'?msDivTodo():null}catch(e){}L=(L||[]).filter(x=>(x.k=='div'||x.also)&&(!S.dd||x.d>S.dd));return{n:L.length,v:L.reduce((t,x)=>t+(x.dps?x.q*x.dps:0),0)}}
// 信貸重點卡片收合時的一行摘要（每張卡片取標題與第一行數字）
// 策略編號標籤（第二批）
const asSid=T=>!T?'':typeof stIsU=='function'&&stIsU(T)?'<span class=sid>不歸類</span>':T.sid?`<span class=sid>${esc(T.sid)}</span>`:'';
const asFirstTxt=el=>{let t='';for(const n of el.childNodes){if(n.nodeType==3)t+=n.textContent;else if(/^(BR|SMALL|DIV)$/.test(n.nodeName))break;else t+=n.textContent}return t.trim()};
function asCardsSum(){const d=$('cardsD'),s=$('cardsS');if(!d||!s)return;if(isS()){d.open=true;return}const L=[...document.querySelectorAll('#cards .c')].slice(0,3).map(c=>{const t=c.querySelector('small'),b=c.querySelector('b');return((t?t.firstChild&&t.firstChild.textContent||'':'')+' '+(b?asFirstTxt(b):'')).trim()}).filter(Boolean);s.innerHTML=`📋 信貸重點卡片${d.open?' <span class=h>（點這裡收合）</span>':` <span class=h>｜${esc(L.join('｜'))}｜點這裡展開</span>`}`}
// ---------- 收合：每一區的標題可以點，收合時顯示一行摘要；狀態記在這台裝置
let FOLD={};try{FOLD=JSON.parse(localStorage.getItem('lcfold')||'{}')||{}}catch(e){}
const asFolded=k=>!!FOLD[k];
function fold(k,title,sum,body){const c=asFolded(k);return`<div class=fh onclick="foldT('${k}')"><b>${c?'▸':'▾'} ${title}</b><span class=h>${c?sum||'':''}</span></div>${c?'':body}`}
window.foldT=k=>{FOLD[k]=FOLD[k]?0:1;try{localStorage.setItem('lcfold',JSON.stringify(FOLD))}catch(e){}if(k=='inv')asFoldInv();else asCalc()};
function asFoldInv(){const p=$('asInv');if(p){p.classList.toggle('fd',asFolded('inv'));const b=$('asInvT');if(b)b.textContent=(asFolded('inv')?'▸':'▾')+' 📦 持股'}}
// ---------- 💼 損益總覽的卡片：台股、美股各自勾選要顯示哪些（S.pc，存在設定檔；沒設定＝預設四張）
const PC_CAT={tw:[['mv','持股市值','券商成本、沒有現價的檔數'],['un','未實現損益','和券商 App 的預估損益相同'],['rd','已實現與股利','賣出損益與配息'],['tot','總損益','未實現＋已實現與股利'],['day','今日漲跌','和前一個交易日收盤比，用目前股數算'],['asset','總資產','持股＋帳戶現金'],['post','撥款後損益','撥款日起的損益與報酬'],['bm','和基準比','同金流買基準 ETF，全部與主動'],['ytd','今年報酬','時間加權，扣掉買賣金額；附最大回撤'],['divy','今年配息','今年已入帳的現金股利']],
 us:[['mv','持股市值','券商成本'],['un','未實現損益','含公司給的股票'],['rd','已實現與股利','記賣出的損益＋記現金的股利'],['tot','總損益','未實現＋已實現與股利'],['day','今日漲跌','有自動收盤價的持股和前一日收盤比'],['val','帳戶總值','持股＋現金'],['cash','現金','各帳戶的美元現金'],['yr','今年已實現＋股利','新台幣，報海外所得時參考'],['free','公司給的股票','成本 0 的股票（RSU 等）市值'],['top','最大一檔占比','附前三大合計']]};
const PC_DEF={tw:['mv','un','rd','day'],us:['mv','un','rd','day']};
const pcOn=m=>new Set(S.pc&&Array.isArray(S.pc[m])?S.pc[m]:PC_DEF[m]);
// cards＝{k: ()=>卡片 HTML}；照清單順序、只算有勾的；單數張時最後一張在手機上占滿一行
function pcGrid(m,cards){const on=pcOn(m),L=PC_CAT[m].filter(([k])=>on.has(k)&&cards[k]).map(([k])=>cards[k]());if(!L.length)return`<div class=h style="margin-top:6px">沒有選卡片，按標題旁的 ⚙ 選。</div>`;
 if(L.length%2)L[L.length-1]=L[L.length-1].replace('<div class=c>','<div class="c pcw">');return`<div class=ast>${L.join('')}</div>`}
const pcGear=m=>`<button class="lk pcg" onclick="event.stopPropagation();pcOpen('${m}')" title="選要顯示的卡片">⚙</button>`;
window.pcOpen=m=>{const on=pcOn(m);asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>💼 ${m=='tw'?'台股':'美股'}損益總覽：選卡片</b></div>
 <div class=h>勾選要顯示的卡片，照下面的順序排。設定存在設定檔裡，換裝置、雲端備份都會帶著。</div>
 ${PC_CAT[m].map(([k,l,d])=>`<label class=ck style="font-size:14px;margin:8px 0;align-items:flex-start"><input type=checkbox ${on.has(k)?'checked':''} onchange="pcSet('${m}','${k}',this.checked)" style="margin-top:3px"><span><b>${l}</b><br><span class=h>${d}</span></span></label>`).join('')}
 <div class=asbtn><button class=pri onclick="asClose()">完成</button><button onclick="pcReset('${m}')">回到預設</button></div>
 <div class=h>預設：${PC_DEF[m].map(k=>PC_CAT[m].find(x=>x[0]==k)[1]).join('、')}</div>`)};
const pcRe=()=>{asCalc();if(typeof avAfter=='function')avAfter()};
window.pcSet=(m,k,v)=>{const s=pcOn(m);v?s.add(k):s.delete(k);S.pc=Object.assign({},S.pc||{},{[m]:PC_CAT[m].map(x=>x[0]).filter(x=>s.has(x))});save();pcRe()};
window.pcReset=m=>{if(S.pc){delete S.pc[m];if(!Object.keys(S.pc).length)delete S.pc}save();pcOpen(m);pcRe()};
// 今年報酬（時間加權）：資產趨勢的點，從去年最後一點（或撥款後第一點）到最新一點
function asYtd(){let T=null;try{T=asTrend(S)}catch(e){}if(!T||!T.pts||T.pts.length<2)return null;const y0=TODAY.slice(0,4)+'-01-01',P=T.pts,pre=P.filter(p=>p.d<y0),a=pre.length?pre[pre.length-1]:P[0],L=P.filter(p=>p.d>=a.d),b=L[L.length-1];if(!a.twr||L.length<2)return null;
 let pk=0,mdd=0;for(const p of L){pk=Math.max(pk,p.twr);mdd=Math.min(mdd,p.twr/pk-1)}return{ret:(b.twr/a.twr-1)*100,mdd:mdd*100,from:pre.length?'':a.d}}
function asCalc(){asCardsSum();if(!$('pgA'))return;const sp=$('sPxNote');if(sp)sp.innerHTML='現價：'+(typeof pxStatus=='function'?pxStatus():'')+` <button class=lk onclick="setWs('as');if(typeof avSet=='function')avSet('tw')">到資產頁看持股 ›</button>`;
 if(stWs()!='as')return;
 const z=asSum(S),all=asVsBm(S),act=asVsBm(S,'a'),bm=esc(bmC(S));let loan='💰 信貸：結算填了現金後顯示 A／C',loanN='';
 try{const r=settle(S,curEff());if(r)loan=`💰 信貸：比定投 <b class="${asC(r.ao)}">${asM(r.ao)}</b>｜比不投資 <b class="${asC(r.af)}">${asM(r.af)}</b>`;const dm=r?asDivMiss():null;if(dm&&dm.n)loanN=`<div class=h>有 ${dm.n} 筆配息還沒記${dm.v?`（約 ${W2(dm.v)} 萬）`:''}，補記後信貸這兩個數字才準。<button class=lk onclick="msOpen()">到月結補記 ›</button></div>`}catch(e){}
 const DY=asDayChg(S),CSx=asCash(),cashY=CSx.v!=null?CSx.v*1e4:null,Y=TODAY.slice(0,4);
 const C={mv:()=>`<div class=c><small>持股市值</small><b>${W2(z.mv)} 萬</b><small>${z.miss.length?`<span class=wn>${z.miss.length} 檔沒有現價</span>`:'成本 '+W2(z.cb)+' 萬'}</small></div>`,
  un:()=>`<div class=c><small>未實現損益</small><b class="${asC(z.ub)}">${asM(z.ub)}</b><small>${asPct(z.cb?z.ub/z.cb*100:null)}</small></div>`,
  rd:()=>`<div class=c><small>已實現與股利</small><b class="${asC(z.realB+z.div)}">${asM(z.realB+z.div)}</b><small>賣出損益與配息</small></div>`,
  tot:()=>`<div class=c><small>總損益</small><b class="${asC(z.totB)}">${asM(z.totB)}</b><small>${z.noC0?`<span class=wn>${z.noC0} 檔沒填成本</span>`:'未實現損益＋已實現與股利'}</small></div>`,
  day:()=>`<div class=c><small>今日漲跌${DY?' '+esc(asD(DY.d)):''}</small><b class="${asC(DY?DY.amt:null)}">${DY?asM(DY.amt):'—'}</b><small>${DY?[asPct(DY.pct),DY.top?esc(nameOf(DY.top.c)||DY.top.c)+' '+asPct(DY.top.p):'',DY.late.length?`<span class=wn>${DY.late.length} 檔還沒更新</span>`:'',DY.man?`${DY.man} 檔手填沒算`:''].filter(Boolean).join('｜'):'讀不到前一日收盤'}</small></div>`,
  asset:()=>`<div class=c><small>總資產</small><b>${W2(z.mv+(cashY||0))} 萬</b><small>${cashY!=null?`持股 ${W2(z.mv)}＋現金 ${W2(cashY)} 萬`:'<span class=wn>沒填帳戶現金</span>'}</small></div>`,
  post:()=>S.dd?`<div class=c><small>撥款後損益</small><b class="${asC(all.tot)}">${asM(all.tot)}</b><small>${asRetTxt(all)}</small></div>`:`<div class=c><small>撥款後損益</small><b>—</b><small>沒有撥款日</small></div>`,
  bm:()=>`<div class=c><small>和 ${bm} 比</small><b class="${asC(all.bmDiff)}">${all.bmDiff!=null?asM(all.bmDiff):'—'}</b><small>${all.bmDiff!=null?'全部｜主動 '+(act.bmDiff!=null?asM(act.bmDiff):'—'):'缺基準價格'}</small></div>`,
  ytd:()=>{const r=asYtd();return`<div class=c><small>今年報酬${r&&r.from?' <span class=h>'+esc(asD(r.from))+' 起</span>':''}</small><b class="${asC(r?r.ret:null)}">${r?asPct(r.ret):'—'}</b><small>${r?'最大回撤 '+r.mdd.toFixed(1)+'%':'資料讀取中'}</small></div>`},
  divy:()=>{let v=0,n=0;for(const x of S.trades||[])if(x.k=='div'){const pd=x.pdt||x.dt||'';if(pd.slice(0,4)==Y&&pd<=TODAY){v+=tradeAmt(S,x).cash||0;n++}}return`<div class=c><small>今年配息</small><b class="${asC(n?v:null)}">${n?asM(v):'—'}</b><small>${n?n+' 筆已入帳':'今年還沒有入帳的配息'}</small></div>`}};
 $('asTop').innerHTML=fold('top','💼 損益總覽'+tipI('未實現損益和券商 App 的「預估損益」是同一個數字：用券商成本，已扣預估賣出手續費與證交稅。\n今日漲跌：每檔現價和前一個交易日收盤比，用目前股數算（今天買賣的不另外算）；除息日用平盤價。收盤價還沒更新到最新一天的股票（上櫃通常比上市晚）先不算，會寫「N 檔還沒更新」；手填的現價也不算。\n按 ⚙ 選要顯示哪些卡片。','損益總覽')+pcGear('tw'),`持股市值 ${W2(z.mv)} 萬｜未實現損益 ${asM(z.ub)}${DY?'｜今日 '+asM(DY.amt):''}`,`${pcGrid('tw',C)}
  ${asNL()?'':asPostOn()?`<div class=ash2 style="margin-top:10px">📅 撥款後績效 <span class=h>（${esc(asD(S.dd))} 起；撥款前持股以撥款日收盤價計，和信貸頁一致）</span> <button class=lk onclick="asPostSet(0)">隱藏</button></div>
  <div class=asl>撥款後損益 <b class="${asC(all.tot)}">${asM(all.tot)}</b>（${asRetTxt(all)}）${all.divN?` <span class=h>含配息 ${asM(all.div)}</span>`:''}${tipI('撥款後損益＝未實現＋已實現＋配息。\n期間報酬＝損益 ÷ 平均投入的錢（每筆錢照放了幾天加權）。資產趨勢圖下面的報酬是時間加權，不管每天投入多少錢，所以兩個數字會不一樣：大跌之後才買比較多，這裡會比較好。\n配息用公開的除權息資料，除息日當天就算（除息日前一天的股數 × 每股現金股利），不用記配息、不看月結；和下面「和 '+bm+' 比」同一套。💼 損益總覽的「已實現與股利」用配息紀錄（App 會自動記，可以改）。','撥款後損益的配息')}</div>
  ${(()=>{const s=asPostSplit(S);return s.n1&&s.n0?`<div class=asl>其中：撥款後有買賣的 ${s.n1} 檔 <b class="${asC(s.v1)}">${asM(s.v1)}</b>｜撥款前持股（之後沒有再買賣）${s.n0} 檔 <b class="${asC(s.v0)}">${asM(s.v0)}</b>${s.miss?' <span class=h>（'+s.miss+' 檔需現價）</span>':''}</div>`:''})()}
  <div class=asl>和 ${bm} 比：如果撥款日的持股和之後每一筆買賣，都改成同一天、同金額買賣 ${bm} ${tipI(['左邊是你的損益，右邊是改買 '+bmC(S)+' 的損益，都含配息；兩邊的錢進出完全相同。',asBmMv('全部',all),asBmMv('主動',act)].filter(Boolean).join('\n'),'和 '+bm+' 比')}<div>・全部：${asBmTxt(all)}</div><div>・主動：${asBmTxt(act)}</div></div>
  <div class=asl>${loan} <button class=lk onclick="setWs('loan')">看信貸 ›</button>${loanN}</div>`:`<div class=asl style="margin-top:8px"><button class=lk onclick="asPostSet(1)">📅 顯示撥款後績效</button> ${tipI('有用信貸投資時，看撥款日之後的損益和 vs '+bm+'。','撥款後績效')}</div>`}
  <div class=asl>現價：${pxStatus()} <button class=lk onclick="pxRefresh()">🔄 更新</button></div>`);
 const fx=$('asFix');if(fx)fx.innerHTML=typeof ckTodoHtml=='function'?ckTodoHtml():'';{const so=$('suToday');if(so)so.innerHTML=typeof suObHtml=='function'?suObHtml():''}try{$('asAl').innerHTML=asStaleHtml()+asTmrHtml()}catch(e){console.error(e);const A=stAlerts(S);$('asAl').innerHTML=A.length?`<div class=stal>${fold('al',`⚠️ 提醒（${A.length}）`,esc(A[0].t).slice(0,24)+'…',`${A.slice(0,4).map(asAlRow).join('')}`)}</div>`:''}
 // 配置
 const CS=asCash(),cash=CS.v!=null?Math.max(0,CS.v*1e4):null,tot=z.p.mv+z.a.mv+(cash||0),seg=(v,c,l)=>tot>0&&v>0?`<span style="width:${v/tot*100}%;background:${c}" title="${l}"></span>`:'';
 const G=asGroups(S);
 $('asAlloc').innerHTML=tot>0?fold('alloc','🧩 配置',`${asAcL('p')} ${(z.p.mv/tot*100).toFixed(0)}%｜${asAcL('a')} ${(z.a.mv/tot*100).toFixed(0)}%${cash!=null?'｜現金 '+(cash/tot*100).toFixed(0)+'%':''}`,`${typeof pieHtml=='function'?pieHtml('tw',pieTwTabs()):''}<div class=asbar>${seg(z.p.mv,'var(--c2)',asAcL('p'))}${seg(z.a.mv,'var(--c3)',asAcL('a'))}${seg(cash,'var(--c8)','現金')}</div>
  <div class=asl><span class=dot style="background:var(--c2)"></span>${asAcL('p')} ${(z.p.mv/tot*100).toFixed(0)}%　<span class=dot style="background:var(--c3)"></span>${asAcL('a')} ${(z.a.mv/tot*100).toFixed(0)}%${cash!=null?`　<span class=dot style="background:var(--c8)"></span>現金 ${(cash/tot*100).toFixed(0)}%`:''}</div>
  ${typeof futAllocHtml=='function'?futAllocHtml(z,cash):''}
  <div class=asl>現金 ${CS.v==null?'<span class=h>還沒填</span>':`現在約 <b>${asAcL('a')} ${CS.a.toFixed(1)} 萬｜${asAcL('p')} ${CS.p.toFixed(1)} 萬</b> <span class="${CS.old?'wn':'h'}">（上次填 ${esc(cashDTxt(CS.L))}${CS.est?'；之後的買賣、配息已自動加減，買進在交易當天就先扣':''}${CS.old?'；超過 30 天沒更新':''}）</span>`}
   <div class="h cashln">更新交割帳戶餘額：${asAcL('a')} <input type=number step=any value="${S.cur&&S.cur.ca!=null?S.cur.ca:''}" data-cash=ca placeholder="${CS.L&&CS.L.ha==2?CS.L.a:''}" onchange="asCashSet('ca',this.value)"> 萬<span style="width:6px"></span>${asAcL('p')} <input type=number step=any value="${S.cur&&S.cur.cp!=null?S.cur.cp:''}" data-cash=cp placeholder="${CS.L&&CS.L.hp==2?CS.L.p:''}" onchange="asCashSet('cp',this.value)"> 萬${tipI('照交割帳戶今天的餘額填。\n還沒入帳的賣股款、配息不用自己加，App 會照買賣紀錄算進去。\n兩格各記自己的填寫日期：只填一格也可以，另一格會從上次填的那天推算到今天。\n信貸結算用的就是這兩格；兩格合計就是信貸頁的「追蹤帳戶現金合計」。','帳戶現金')}</div>${cashNote()}<div><button class=lk onclick="asXfer()">⇄ 帳戶間轉帳</button></div>
   ${CS.legacy?`<div class=wn>舊資料只有現金合計 ${CS.L.t} 萬，先全部算在主動帳戶；請分成主動、被動兩格各填一次。</div>`:''}</div>
  ${G.length&&!asNS()?`<div class=asl>族群（占主動）：${G.map(g=>`<span class="${g.p>g.cap?'wn':''}">${esc(g.g)} ${g.p.toFixed(0)}%${g.p>g.cap?'（上限 '+g.cap+'%）':''}</span>`).join('、')}</div>`:''}`):'';
 if($('asRisk')){const H=asHeatCap(S);$('asRisk').innerHTML=asNL()&&asNS()?'':fold('risk','🛡️ 風險',H.tot!=null&&!asNL()?`壓力虧損 ${W2(H.tot)}／剩 ${W2(H.cap)} 萬${H.over?' ⚠️':''}`:`主動停損合計 ${W2(H.R.tot)} 萬`,asRiskHtml())}
 asFoldInv();
 if($('asTrend'))asTrendDraw();
 // 庫存
 const E=stExposure(S),grp={},AL=typeof stAlerts=='function'?stAlerts(S):[];
 // 每檔的判斷結果、提醒、離停損（篩選與排序用）
 const L=asRows(S).filter(r=>r.open||(asCl&&(Math.abs(r.real)>0.5||r.div>0))).map(r=>{const T=r.ac=='a'?asThesisOf(S,r.c):null,v=T&&typeof ckVerdict=='function'?ckVerdict(T):null,sp=T?num(T.stop):null;
  r.vd=v;r.al=T?AL.filter(a=>a.th==T.id).length:0;r.sd=sp!=null&&r.px?(sp/r.px-1)*100:null;r.w=r.ac=='a'?(E.tot>0&&E.by[r.c]?E.by[r.c]/E.tot*100:null):(r.mv!=null&&z.p.mv>0?r.mv/z.p.mv*100:null);return r})
  .filter(r=>asF=='all'||(asF=='ok'?r.vd&&r.vd.cls=='ok':asF=='bad'?r.vd&&r.vd.cls=='bad':r.al>0||(r.sd!=null&&r.sd>=0)));
 const VR={ok:0,wn:1,h:2,bad:3};
 const so=(a,b)=>asSo=='my'&&typeof ordIx=='function'?(ordIx('tw',a.ac+'|'+a.c)-ordIx('tw',b.ac+'|'+b.c))||(b.mv||0)-(a.mv||0):asSo=='pl'?(b.ubp??-1e9)-(a.ubp??-1e9):asSo=='w'?(b.w??-1)-(a.w??-1):asSo=='stop'?(b.sd??-1e9)-(a.sd??-1e9):asSo=='v'?((a.vd?VR[a.vd.cls]??2:9)-(b.vd?VR[b.vd.cls]??2:9))||(b.mv||0)-(a.mv||0):(b.mv||0)-(a.mv||0);
 for(const r of L){const T=r.ac=='a'?asThesisOf(S,r.c):null;let k,l;
  if(asG=='st'){if(r.ac=='p'){k='~p';l='🛡️ '+asAcL('p')+'（依配置）'}else if(T&&stStrat(S,T.sid)){const st=stStrat(S,T.sid);k=st.id;l='🧭 '+st.id+' '+st.name}else{k='~u';l='⚡ '+asAcL('a')+'・未分類'}}
  else if(asG=='tag'){if(r.ac=='p'){k='~p';l='🛡️ '+asAcL('p')}else{const G=stGrpOf(S,r.c),t=G[0];r.also=G.slice(1);k=t=='未分類'?'~u':'t'+t;l=t=='未分類'?'⚡ '+asAcL('a')+'・未分類':'🏷️ '+t}}
  else if(asG=='no'){k='0';l='全部持股'}
  else{k=r.ac=='p'?'1':'2';l=r.ac=='p'?'🛡️ '+asAcL('p'):'⚡ '+asAcL('a')}
  (grp[k]=grp[k]||{l,L:[]}).L.push(r)}
 $('asList').innerHTML=Object.keys(grp).sort().map(k=>{const g=grp[k],mv=g.L.reduce((a,r)=>a+(r.mv||0),0),un=g.L.reduce((a,r)=>a+(r.ub||0),0);g.L.sort(so);
  const act=g.L.every(r=>r.ac=='a'),gp=act&&k!='2'&&k!='0'&&E.tot>0?mv/E.tot*100:null;
  return`<div class=asgh data-gk="${esc(k)}"><span>${esc(g.l)}${gp!=null?' <small class=h>占'+asAcL('a')+' '+gp.toFixed(0)+'%</small>':''}</span><span>${W2(mv)} 萬　<span class="${asC(un)}">${asY(un)}</span></span></div>${g.L.map(r=>asRow(r,z.p.mv,E)).join('')}`}).join('')||(asF!='all'?'<div class=h style="margin:8px 0">沒有符合這個篩選的持股。</div>':'')||(asNL()?'<div class=asl style="margin:8px 0">還沒有持股。<button class=lk onclick="asTradeOpen()">＋記交易</button>記下第一筆；之後的買賣也從這裡記。</div>':'<div class=h style="margin:8px 0">還沒有持股。按「＋記交易」記下第一筆，或在信貸頁的「撥款前狀態」填期初持股。</div>');
 if(asCur&&$('asStopD')){const T=asThesisOf(S,asCur.c),px=num((S.px||{})[asCur.c]),st=T?num(T.stop):null;$('asStopD').innerText=px&&st?(stStopBroken(st,px)?stStopTxt(st,px):`現價距離停損 ${((st/px-1)*100).toFixed(1)}%`):''}
 // 📈 期貨區塊：fut-ui.js（沒有期貨資料時不顯示）
 if(typeof futDraw=='function')try{futDraw()}catch(e){console.error(e)}
 // 導覽（今日｜總覽｜台股｜美股）與美股、總覽兩格：us-ui.js
 if(typeof avAfter=='function')avAfter()}
// 帳戶現金（萬）：這一期結算填的；還沒填就沿用最近一次儲存的結算
function asCash(){const L=typeof cashLast=='function'?cashLast(S):null,N=cashAt(S);if(!L)return{v:null,cur:null,d:'',old:false};
 return{v:N.t/1e4,a:N.a/1e4,p:N.p/1e4,est:N.est,legacy:L.old,cur:L.src=='cur'?L.t:null,d:L.d,old:dDays(L.d,TODAY)>30,L}}
// 填交割帳戶餘額：主動、被動各記自己的日期，沒填的那格從上次填的那天推算（engine.js 的 cashFill）
window.asCashSet=(k,v)=>{cashFill(S,k,v);cashSync();document.querySelectorAll('[data-cash='+k+']').forEach(e=>e.value=S.cur[k]??'');upd();if($('msBody'))msRender()};
window.asCashWarn=(ac,ok)=>{cashWarnFix(S,ac,!ok);cashSync();document.querySelectorAll('[data-cash=c'+ac+']').forEach(e=>e.value=S.cur['c'+ac]??'');upd();if($('msBody'))msRender()};
const cashDTxt=L=>L.old||(L.da==L.dp&&L.ha&&L.hp)?`${asD(L.d)}：${asAcL('a')} ${L.a.toFixed(1)}、${asAcL('p')} ${L.p.toFixed(1)} 萬`:['a','p'].map(k=>L['h'+k]?`${asAcL(k)} ${asD(L['d'+k])} ${L[k].toFixed(1)} 萬`:`${asAcL(k)}還沒填`).join('、');
// 餘額下面的說明（資產頁、月結共用；ms＝月結）：填的數字有沒有多算、哪一格還是舊的、還沒入帳的錢哪天會進來
const cashW2=v=>W2(Math.abs(v)),cashPend=()=>pendList(S,TODAY).L.map(o=>`${asD(o.d)} ${asAcL(o.ac)}${o.v>0?'收':'付'} <b>${cashW2(o.v)}</b> 萬${o.div?o.pe?'（配息，日期是估的）':'（配息）':''}`).join('、');
function cashNote(ms){const P=pendList(S,TODAY),L=cashLast(S),h=[],AC=['a','p'],fd=cashFillD(S);
 if(L&&!L.old){
  if(fd<TODAY)h.push(`<div class=wn>⚠️ 結算日固定在 ${esc(asD(fd))}，這裡填的會當成 ${esc(asD(fd))} 的餘額。要填今天的，先按 <button onclick="curToday();if($('msBody'))msRender()">回到今天</button></div>`);
  for(const k of AC){const w=(S.cashW||{})[k];if(w!=null&&L['h'+k]==1)h.push(`<div class=wn>⚠️ ${asAcL(k)}填的 ${L[k].toFixed(2)} 萬，看起來已經${w>0?'含了還沒入帳的':'扣掉還沒扣款的'} ${Math.abs(w).toFixed(2)} 萬。這裡填交割帳戶現在的餘額就好，未入帳的 App 會自己算；照這個數字會算兩次。<br><button onclick="asCashWarn('${k}',0)">改成 ${(L[k]-w).toFixed(2)} 萬</button> <button onclick="asCashWarn('${k}',1)">沒有含，不用改</button></div>`)}
  for(const k of AC)if(L['h'+k]==0&&cashUsed(S,k)&&L.src=='cur')h.push(`<div class=wn>⚠️ ${asAcL(k)}還沒填，先當成 0 萬算。</div>`);
  const mix=AC.some(k=>L['d'+k]>=fd);
  for(const k of AC)if(L['h'+k]&&L['d'+k]<fd&&(ms||mix)){const e=cashBal(S,k,fd);h.push(`<div class=h>${asAcL(k)}是 ${esc(asD(L['d'+k]))} 填的 ${L[k].toFixed(2)} 萬，推算現在的餘額約 <b>${e.toFixed(2)}</b> 萬。<button onclick="asCashSet('c${k}',${e})">和券商一樣，用這個</button></div>`)}}
 if(P.L.length){h.push(`<div>⏳ 還沒入帳：${cashPend()}。已自動算進去，不用自己加。</div>`)}
 if(L&&!L.old){const pm=(v,l)=>v?` ${v>0?'＋':'−'} ${l}${cashW2(v)}`:'',X={a:cashX(S,L,'a'),p:cashX(S,L,'p')},t=AC.filter(c=>(P[c]||X[c])&&L['h'+c]&&L['d'+c]==TODAY).map(c=>`${asAcL(c)} ${L[c].toFixed(2)}${pm(P[c],'')}${pm(X[c],'轉帳 ')} ＝ <b>${W2(L[c]*1e4+P[c]+X[c])}</b> 萬`);if(t.length)h.push(`<div class=h>填的餘額${P.L.length?P.L.some(o=>o.v<0)?'加減未交割':'＋未入帳':'加減轉帳'}：${t.join('；')}</div>`)}
 return h.length?`<div class=cashn>${h.join('')}</div>`:''}
// ---------- 帳戶間轉帳（主動 ↔ 被動）：兩邊一起加減，趨勢圖過去的線不會跟著平移
let XFB=0;   // 從月結打開的，關掉後回到月結
window.asXferEnd=()=>{asClose();if(XFB){XFB=0;msOpen()}};
window.asXfer=b=>{XFB=b?1:0;const X=(S.xfer||[]).slice().sort((a,b)=>a.dt<b.dt?1:a.dt>b.dt?-1:0);
 asOvOpen(`<div class=ovh><button onclick="asXferEnd()">✕</button><b>⇄ 帳戶間轉帳</b></div>
 <div class=g><label style="grid-column:span 2">方向<select id=xfF onchange="asXferTip()"><option value=p>${asAcL('p')} → ${asAcL('a')}</option><option value=a>${asAcL('a')} → ${asAcL('p')}</option></select></label>
 <label>日期<input id=xfD type=date value="${TODAY}" max="${TODAY}" onchange="asXferTip()"></label><label>金額（萬）<input id=xfV type=number step=any inputmode=decimal></label>
 <label id=xfI style="grid-column:span 2;display:none"><span id=xfQ></span><select id=xfN><option value="">請選</option><option value=0>轉帳前（App 幫我加減）</option><option value=1>轉帳後（已經含這筆）</option></select></label></div>
 <div class=h id=xfT style="margin-top:6px"></div>
 <div class=asbtn><button class=pri onclick="asXferSave()">儲存</button></div>
 ${X.length?`<div class=sub>轉帳紀錄</div>${X.map(f=>`<div class=asr><div class=a1><b>${esc(asD(f.dt))}　${asAcL(f.from)} → ${asAcL(f.from=='a'?'p':'a')}</b><span>${W2(num(f.amt))} 萬 <button class=lk onclick="asXferDel('${esc(f.id)}')">刪除</button></span></div></div>`).join('')}`:''}
 <div class=h style="margin-top:8px">只記兩個交割帳戶之間的轉帳。從銀行轉進來或提走的錢，記在信貸頁「結算紀錄」的「出入金紀錄」。</div>`);asXferTip()};
window.asXferTip=()=>{const d=$('xfD')&&$('xfD').value,L=cashLast(S);if(!$('xfT'))return;const same=d?xferSame(S,d):[];$('xfI').style.display=same.length?'':'none';$('xfQ').innerText=same.length?`${asD(d)} 填的${same.map(asAcL).join('、')}餘額，是轉帳前還是轉帳後？`:'';
 if(!d||!L||L.old||!(L.ha||L.hp)){$('xfT').innerText=!d?'':'還沒填過現金：先記下來，之後填餘額時會一起算。';return}
 $('xfT').innerText=['a','p'].filter(k=>!same.includes(k)).map(k=>!L['h'+k]?`${asAcL(k)}：還沒填過餘額。`:L['d'+k]<d?`${asAcL(k)}：自動${$('xfF').value==k?'扣掉':'加上'}這筆。`:`${asAcL(k)}：${asD(L['d'+k])} 填的餘額已經含這筆，不會變。`).join('')};
window.asXferSave=()=>{const v=num($('xfV').value),d=$('xfD').value,from=$('xfF').value,n=$('xfN').value,L=cashLast(S);
 if(v>0&&d&&L&&!L.old&&L['h'+from]&&(L['d'+from]<d||(L['d'+from]==d&&n==='0'))){const b=cashBal(S,from,TODAY);if(v>b+0.005&&!confirm(`${asAcL(from)}帳戶現在的餘額大約 ${b.toFixed(2)} 萬，不夠轉 ${v} 萬。還是要記嗎？`))return}
 const e=xferAdd(S,{dt:d,from,amt:v==null?null:Math.round(v*1e4),inc:n===''?null:n==='1'});if(e){toast(e);return}save();upd();asXferEnd();toast('已記下轉帳')};
window.asXferDel=id=>{if(!confirm('刪除這筆轉帳？推算的現金會改回沒有這筆的樣子。'))return;const old=xferDel(S,id);save();upd();asXfer(XFB);if(old)toast('這筆是舊版記的，請重新填一次兩個帳戶的餘額')};
// 在結算頁改現金時，也記下填的日期
document.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.p=='cur.c')S.cashD=TODAY});
function asAlRow(a){let b='';if(a.k=='dfold')return` <button onclick="dfOpen('${a.th}','${a.key}','','fill')">補填</button>`;if(a.k=='dup'){b=` <button onclick="asMergeOpen('${a.c}')">合併…</button>`}else if(a.k=='noth'){b=` <button onclick="asStock('${a.c}','a')">建論點</button>`}else if(a.k=='adj'){b=` <button onclick="stAdjApply('${a.th}')">換算</button><button onclick="stAdjSkip('${a.th}')">不用</button>`}else if(a.k=='ev'){b=(a.et=='除息'?(typeof divGot=='function'&&divGot(a.ev)?' <span class=h>配息已記</span>':` <button onclick="evDiv('${a.ev}')">記配息</button>`):'')+` <button onclick="evDone('${(a.evs||[a.ev]).join(',')}')">✓ 完成</button>`}else if(a.k=='exit'&&a.due){b=` <button onclick="asStockTh('${a.th}')">查看</button><button onclick="exDecide('${a.th}','${a.key}','sell')">照規則賣出</button><button onclick="dfOpen('${a.th}','${a.key}','','ext')">延長…</button>`}else if(a.k=='exit'){b=` <button onclick="asStockTh('${a.th}')">查看</button><button onclick="exDecide('${a.th}','${a.key}','sell')">照規則賣出</button><button onclick="exDecide('${a.th}','${a.key}','na')">不適用</button><button onclick="exDecide('${a.th}','${a.key}','skip')">不照做</button><button onclick="aiOpen({q:'exit',th:'${a.th}',rule:'${a.key}'})" title="問 AI">🤖</button>`}else if(a.k=='pend'){b=` <button onclick="asClose();setWs('st');stOpenTh('${a.th}')">確認</button>`}else if(a.k=='exr'){b=` <button onclick="asClose();setWs('st');stOpenTh('${a.th}')">補填</button>`}else if(a.th&&(a.k=='rev'||a.k=='fin')){const kd=a.k=='rev'?'營收':'財報';b=` <button onclick="asRev('${a.th}','${kd}',1)">✅ 仍成立</button><button onclick="asRev('${a.th}','${kd}',0)">⚠️ 有疑慮</button>`}else if(a.th)b=` <button onclick="asStockTh('${a.th}')">查看</button>`;return`<div class="${a.lv||''}">· ${esc(a.t)}${b}</div>`}
function asRow(r,tot,E){const T=r.ac=='a'?asThesisOf(S,r.c):null,st=T?stStrat(S,T.sid):null,fl=[];
 if(T&&num(T.stop)!=null&&r.px!=null&&r.px<=num(T.stop))fl.push('🔻 跌破停損 '+T.stop);
 if(T&&nbTgPx(T)!=null&&r.px!=null&&r.px>=nbTgPx(T))fl.push('🎯 達到目標價 '+nbTgPx(T));
 if(r.ac=='a'&&r.open&&E.tot>0&&!asNS()){const p=(E.by[r.c]||0)/E.tot*100,cap=stCapStock(S,r.c);if(p>cap)fl.push(`⚠️ 占主動 ${p.toFixed(1)}%，超過上限 ${cap}%`)}
 const w=r.ac=='a'?(E.tot>0&&E.by[r.c]?E.by[r.c]/E.tot*100:null):(r.mv!=null&&tot>0?r.mv/tot*100:null),wl='占比',wd=asAcL(r.ac=='a'?'a':'p');
 const om=typeof ORDM!='undefined'&&ORDM=='tw';
 return`<div class=asr data-ok="${r.ac}|${r.c}" onclick="${om?'':`asStock('${r.c}','${r.ac}')`}"><div class=a1><span><b>${esc(r.c)}</b> ${esc(nameOf(r.c))}${T?` ${asSid(T)} <small class=h>${T.id}</small>`:r.ac=='a'&&r.open?' <span class=thc>未分類</span>':''}${r.vd&&(r.vd.cls=='ok'||r.vd.cls=='bad')?` <small class="${r.vd.cls=='ok'?'ok':'bad'}">${r.vd.cls=='ok'?'✅ 可'+(T&&T.status=='plan'?'買':'加碼'):'⛔ 不買'}</small>`:''}</span><span class="${asC(r.open?r.ub:r.realB+r.div)}">${r.open?(r.ub!=null?asY(r.ub)+' <small>'+asPct(r.ubp)+'</small>':'<small class=wn>需現價</small>'):'已出清 '+asY(r.realB+r.div)}</span>${om?ordBtn('tw',r.ac+'|'+r.c):''}</div>
 <div class=a2><span>${r.open?R(r.q)+' 股｜均 '+(r.avgB!=null?r.avgB.toFixed(2):'—'):'0 股'}</span><span>${r.px!=null?'現 '+r.px+' <small>'+(r.auto?'收盤 ':'手填 ')+asD(r.pxd)+'</small>':''}</span></div>
 ${r.open?`<div class=a2><span>市值 ${r.mv!=null?W2(r.mv)+' 萬':'—'}${w!=null?'｜'+wl+' '+w.toFixed(1)+'% <small class=h>'+wd+'</small>':''}</span><span>${r.un!=null&&asPostOn()&&asHasPost(r)?'撥款後 <span class="'+asC(r.un)+'">'+asY(r.un)+'</span>':''}${r.div?'｜股利 '+R(r.div):''}${r.noC0?' <small class=wn>未填成本</small>':''}</span></div>`:''}
 ${asG=='tag'&&r.also&&r.also.length?`<div class=a2><span class=h>也算在 ${esc(r.also.join('、'))}</span></div>`:''}
 ${fl.length?`<div class="a2 wn">${fl.join('　')}</div>`:''}</div>`}

// 撥款後績效：S.postOn 沒設定時，有填信貸金額就顯示
const asPostOn=()=>S.postOn!=null?!!+S.postOn:(+S.L||0)>0;
window.asPostSet=v=>{S.postOn=v;save();asCalc()};
// 這檔在撥款日之後有沒有買賣（只有撥款前持股、之後沒有再買賣的，不顯示個股的撥款後損益）
const asHasPost=r=>(S.trades||[]).some(x=>(x.k=='buy'||x.k=='sell')&&cU(x.n)==r.c&&(x.ac=='a'?'a':'p')==r.ac&&x.dt&&(!S.dd||x.dt>=S.dd));
// 撥款後損益拆成：撥款後有買賣的、撥款前持股（之後沒有再買賣）
// 配息和撥款後損益同一套（2026-12-11）：公開除權息資料、除息日入帳
function asPostSplit(S){const o={n1:0,v1:0,n0:0,v0:0,miss:0},DV={};for(const e of asDivPub(S))DV[e.ac+'|'+e.c]=(DV[e.ac+'|'+e.c]||0)+e.v;
 for(const r of asRows(S)){const dv=DV[r.ac+'|'+r.c]||0,v=(r.un||0)+(r.real||0)+dv;r.div=dv;if(r.open&&r.un==null)o.miss++;if(asHasPost(r)){o.n1++;o.v1+=v}else if(r.open||r.real||r.div){o.n0++;o.v0+=v}}return o}

// ---------- 個股頁
function asOvOpen(h,v){$('asOvB').innerHTML=h;$('asOvB').dataset.v=v||'';$('asOv').style.display='flex';$('asOvB').scrollTop=0;document.body.style.overflow='hidden'}
window.asClose=()=>{$('asOv').style.display='none';document.body.style.overflow='';asCur=null;AT=null;asCalc()};
window.asStockTh=id=>{const T=stThesis(S,id);if(T)asStock(cU(T.code),'a')};
// ---------- 合併同一檔的論點（2026-11-12）：讓使用者選留哪一個，列出會留下／搬過去／丟掉的東西；合併前自動存還原點
window.asMergeOpen=(c,keep)=>{const g=stDups(S).find(g=>g.c==cU(c));if(!g){toast('這檔只有一個論點，不用合併',0);return}keep=keep||g.L[0].id;
 const D=g.L.filter(T=>T.id!=keep),Pl=D.map(T=>stMergePlan(S,keep,T.id)).filter(Boolean),li=a=>a.length?'<ul>'+a.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<div class=h>（沒有）</div>';
 asOvOpen(`<div class=ovh><button onclick="asStock('${esc(g.c)}','a')">✕</button><div><b>合併 ${esc(g.c)} ${esc(nameOf(g.c))} 的論點</b></div></div>
 <div class=h>同一檔同時間只能有一個論點。選要留下的那一個，其他的交易、出場決定紀錄、檢查紀錄會搬過去，然後刪掉。合併前會自動存還原點（「🤖 AI 討論 → 📥 貼上回覆 → 還原點」可以復原）。</div>
 <div class=chips>${g.L.map(T=>`<label class=ck><input type=radio name=mgk ${T.id==keep?'checked':''} onchange="asMergeOpen('${esc(g.c)}','${T.id}')"><span>留 ${T.id}（${esc(T.sid||'未指定')}，${stBk(T)?'補記，':''}停損 ${esc(T.stop||'—')}，${esc(asD(T.created||''))} 建立）</span></label>`).join('')}</div>
 ${Pl.map(P=>`<div class=asth><b>${P.D.id} 併入 ${P.K.id}</b><div class=sub>會留下（${P.K.id}）</div>${li(P.keep)}<div class=sub>會搬過去</div>${li(P.move)}<div class=sub>會丟掉</div>${li(P.lose)}</div>`).join('')}
 <div class=asbtn><button class=pri onclick="asMergeGo('${esc(g.c)}','${keep}')">確定合併</button><button onclick="asStock('${esc(g.c)}','a')">取消</button></div>`)};
window.asMergeGo=async(c,keep)=>{const g=stDups(S).find(g=>g.c==cU(c));if(!g)return;try{if(typeof rpSave=='function')await rpSave(`合併 ${c} 的論點前`)}catch(e){}
 const D=g.L.filter(T=>T.id!=keep).map(T=>T.id);for(const id of D)stMerge(S,keep,id);stBuild();renderTrades();upd();toast(`已把 ${D.join('、')} 併入 ${keep}（合併前已存還原點）`,0);asStock(cU(c),'a')};
// ---------- 轉換論點（換策略）：舊論點以「轉換」結案（不產生交易），新論點用當天收盤當起算價
window.asConvOpen=(id,sid)=>{const O=stThesis(S,id);if(!O)return;const c=cU(O.code),px=num((S.px||{})[c]),pd=(S.pxd||{})[c]||'',L=(S.strategies||[]).filter(s=>+s.on&&s.id!=O.sid),p=stPerf(S,O);
 const ck=sid&&typeof stConds=='function'?(()=>{const st=stStrat(S,sid),g=stConds(st).find(g=>/選什麼/.test(g.sec));if(!g||typeof ckEval!='function')return'';const r=g.items.map(t=>{const v=ckEval(c,t,st);return`<li>${v?(v.v===true?'✅':v.v===false?'❌':'⏳'):'❔'} ${esc(t)}</li>`}).join('');return`<div class=sub>${esc(sid)}【選什麼】今天的自動檢核</div><ul>${r}</ul><div class=h>改歸類的紀律：描述公司本身的條件（屬性、成長、獲利、財務）今天要通過；估值與價格位置可以不看。從今天起完整接受 ${esc(sid)} 的出場規則。</div>`})():'';
 asOvOpen(`<div class=ovh><button onclick="asStock('${c}','a')">✕</button><div><b>🔁 ${esc(O.id)} ${esc(c)} ${esc(nameOf(c))} 換策略</b></div></div>
 <div class=h>${esc(O.id)}（${esc(O.sid||'未指定')}）以「轉換」結案：不產生交易，用 ${px!=null?esc(asD(pd))+' 收盤 '+f2(px):'現價'} 結算績效。新論點承接 ${R(p.q)} 股，用同一個價格當起算價，停損依新策略重算。${stBk(O)?'舊論點是補記，新論點也算補記（不算策略績效）。':''}放寬的改歸類（新策略停損比較寬）只適用之後的新部位；大盤從高點回檔 10% 以上時不建議。</div>
 <div class=chips>${L.map(s=>`<button class="${s.id==sid?'pri':''}" onclick="asConvOpen('${O.id}','${s.id}')">${esc(s.id+' '+s.name)}</button>`).join('')}</div>${ck}
 ${sid&&px!=null?`<div class=asbtn><button class=pri onclick="asConvGo('${O.id}','${sid}')">轉換到 ${esc(sid)}</button><button onclick="asStock('${c}','a')">取消</button></div>`:px==null?'<div class=wn>還沒有現價，不能轉換</div>':''}`)};
window.asConvGo=async(id,sid)=>{const O=stThesis(S,id);if(!O)return;const c=cU(O.code),px=num((S.px||{})[c]);try{if(typeof rpSave=='function')await rpSave(`${id} 轉換前`)}catch(e){}
 const N=stConvert(S,id,sid,px,TODAY);if(!N){toast('轉換失敗：沒有持股或沒有現價',1);return}stBuild();renderTrades();upd();toast(`${id} 已轉換結案，新論點 ${N.id}（${sid}），起算價 ${px}`,0);asStock(c,'a')};
window.asStock=(c,ac)=>{asCur={c,ac};AT=null;asOvOpen(asStockHtml(c,ac),'stk');asCalc()};
// 按「有疑慮」時問一句原因（2026-12-25）：可以不填；按取消＝不記這一筆
const AS_RVQ='哪裡有疑慮？寫一句，之後復盤會用到（可不填）。';
window.asRev=(id,kind,ok)=>{const T=stThesis(S,id);if(!T)return;let note='';if(!ok){note=prompt(`${T.id} ${cU(T.code)} ${nameOf(T.code)}\n${AS_RVQ}按取消就不記這一筆。`,'');if(note===null){toast('沒有記下（要記的話，也可以到「完整論點」新增檢查）',0);return}note=note.trim()}
 T.reviews=T.reviews||[];T.reviews.unshift({date:TODAY,kind,ok,note});upd();toast(`${T.id} 已記錄：${ok?'✅ 論點仍成立':'⚠️ 有疑慮'}${note?'':'（可在論點補說明）'}`,0);if(asCur)asStock(asCur.c,asCur.ac)};
// 補以前沒寫原因的「有疑慮」
window.asRevNote=(id,j)=>{const T=stThesis(S,id),r=T&&(T.reviews||[])[j];if(!r)return;const v=prompt(`${asD(r.date)} ${r.kind}：${AS_RVQ}`,r.note||'');if(v===null)return;r.note=v.trim();upd();if(asCur)asStock(asCur.c,asCur.ac)};
window.asNewTh=(c,sid,o)=>{const st=stStrat(S,sid),h=holdings(S).find(o=>o.ac=='a'&&cU(o.n)==c),T=stNewThesis(S,{code:c,sid,sver:st?st.ver:1,status:h&&h.q>0?'hold':'plan',useInit:nbIni(c,h),...(o||{})});
 let n=0;for(const x of S.trades||[])if(x.ac=='a'&&cU(x.n)==c&&!x.thesisId&&x.k!='div'){x.thesisId=T.id;n++}
 if(st&&num(st.stopPct)&&h&&h.q>0)T.stop=+(h.cost/h.q*(1-num(st.stopPct)/100)).toFixed(2);stThDefaults(S,T,null);(S.trades||[]).filter(x=>x.thesisId==T.id&&x.k=='buy').sort((a,b)=>(a.dt||'')<(b.dt||'')?-1:1).forEach(x=>stLinkPlan(T,x));if(typeof asTagDef=='function')asTagDef(c);
 S.theses.push(T);if(typeof tlNewM=='function')tlNewM(T,'從持股建立');stBuild();renderTrades();upd();toast(`已建立 ${T.id}${n?`，${n} 筆交易已歸入`:''}${T.useInit?'，含撥款前的期初持股':''}`,0);asStock(c,'a')};
function asStockHtml(c,ac){const r=asRows(S).find(o=>o.c==c&&o.ac==ac)||{c,ac,q:0,iq:0,cost:0,real:0,div:0,fee:0,open:false,px:num((S.px||{})[c]),pxd:(S.pxd||{})[c]||'',auto:!!(S.pxa||{})[c]};
 const T=ac=='a'?asThesisOf(S,c):null,st=T?stStrat(S,T.sid):null,ti=T?stTi(T.id):-1,p=T?stPerf(S,T):null,past=(S.theses||[]).filter(t=>t.status=='exit'&&cU(t.code)==c);
 let th='';
 if(ac=='a'&&T){const rv=(T.reviews||[]).map((v,j)=>({v,j})).filter(({v,j})=>j<3||!+v.ok&&!String(v.note||'').trim());   // 最近 3 筆，加上還沒寫原因的「有疑慮」
  th=`<div class=asth><div><b>📌 ${T.id}</b>｜${st?esc(st.id+' '+st.name)+' v'+(T.sver||1):esc(stSidN(T))}${stIsU(T)?`｜重新評估 ${esc(T.reviewD?asD(T.reviewD):'還沒填')}`:''}｜<span class="stS ${T.status}">${stStatusN(T.status)}</span>${T.ovr?'｜<span class=wn>規則外觀察（績效另外算）</span>':''}${T.status=='plan'?` <button class=lk onclick="evDrop('${T.id}')">放棄</button>`:''}${stBk(T)?`｜<span class=h>補記${stBkPost(S,T)?`（含撥款後加碼 ${stBkPost(S,T)} 筆）`:''}，不算策略績效</span>`:''}${T.convFrom?`｜<span class=h>由 ${esc(T.convFrom.id)} 轉換（${esc(asD(T.convFrom.d))} 起算 ${f2(T.convFrom.px)}）</span>`:''}${p&&p.first?(p.base?'｜策略起算後 '+Math.round(p.days)+' 天':'｜持有 '+Math.round(p.days)+' 天'):''}</div>${(()=>{const v=typeof ckVerdict=='function'?ckVerdict(T):null;return v?`<div class="stv1 ${v.cls}">依 ${esc(st?st.id:'')}：${esc(v.t)}</div>`:''})()}
   ${asMetHtml(T,st)}
   ${typeof olHtml=='function'?olHtml(c):''}
   <label>為什麼買（補充一句）${stTxt(`theses.${ti}.why`,T.why,'一句話就好',2)}</label>
   <label>什麼情況代表我錯了${stTxt(`theses.${ti}.wrongIf`,T.wrongIf,'例如：月營收連 2 個月年減',2)}</label>
   <div class=g><label><span>${T.df?'最後防線':'停損價'}${T.status=='hold'&&typeof tipI=='function'?tipI('持有中只能往上調。往下改整檔只有 1 次，要寫原因，大盤離一年高點 10% 以上的期間不能用。「不照做」設的最後防線，沒有低於上次的就不算。','停損價'):''}</span>${inp(`theses.${ti}.stop`,T.stop,'o')}<span class=h id=asStopD></span></label>${nbTgHtml(T,inp(`theses.${ti}.tgtPx`,T.tgtPx,'o'))}${stIsU(T)?`<label>重新評估日${dIn(`theses.${ti}.reviewD`,T.reviewD,'重新評估日')}</label>`:''}</div>${typeof dfHtml=='function'?dfHtml(T):''}
   ${st?`<details><summary class=h>${esc(st.id)} 的規則</summary><div class=h style="white-space:pre-wrap;margin-top:4px">${st.screen?'選什麼：\n'+esc(st.screen)+'\n':''}${st.entry?'何時買：\n'+esc(st.entry)+'\n':''}${st.exit?'何時賣：\n'+esc(st.exit):''}</div></details>`:''}
   ${typeof tlHtml=='function'?tlHtml(T):''}
   <div class=asbtn><button onclick="asRev('${T.id}','其他',1)">✅ 論點仍成立</button><button onclick="asRev('${T.id}','其他',0)">⚠️ 有疑慮</button><button onclick="asClose();setWs('st');stOpenTh('${T.id}')">完整論點 ›</button>${T.status=='hold'?`<button onclick="asConvOpen('${T.id}')">🔁 換策略</button>`:''}</div>
   ${rv.length?`<div class=h>最近檢查：${rv.map(({v,j})=>`${asD(v.date)} ${esc(v.kind)} ${+v.ok?'✅':'⚠️'}${v.note?' '+esc(v.note):+v.ok?'':` <button class=lk onclick="asRevNote('${T.id}',${j})">補原因</button>`}`).join('｜')}</div>`:''}</div>`}
 else if(ac=='a'){const L=(S.strategies||[]).filter(s=>+s.on);th=`<div class=asth>這檔還沒有投資論點。選一個策略就會建立，原本的交易${r.iq?'和撥款前的期初持股':''}會一起歸入：<div class=chips>${L.map(s=>`<button onclick="asNewTh('${c}','${s.id}')">${r.open?'':nbIc(s)}${esc(s.id+' '+s.name)}</button>`).join('')||'<span class=h>先到「🧭 策略」建立策略</span>'}${r.open?`<button onclick="nbUOpen('${c}')">不歸類</button>${tipI('進不了任何策略的持股選「不歸類」：只有停損價和重新評估日，不算策略績效。','不歸類')}`:''}</div></div>`}
 // 撥款後損益的配息：公開除權息資料、除息日入帳（2026-12-11，和資產頁「撥款後績效」同一套）；「已實現｜股利」照券商用配息紀錄
 const dvP=asDivPub(S,ac).filter(e=>e.c==cU(c)).reduce((a,e)=>a+e.v,0),tot=r.open&&r.un!=null?r.un+r.real+dvP:(!r.open?r.real+dvP:null);
 const tl=(S.trades||[]).map((x,i)=>({x,i})).filter(o=>cU(o.x.n)==c&&(o.x.ac=='a'?'a':'p')==ac).sort((a,b)=>(b.x.dt||'')>(a.x.dt||'')?1:(b.x.dt||'')<(a.x.dt||'')?-1:b.i-a.i);
 const ini=hasInit(S)?(S.init||[]).filter(z=>(z.ac=='a'?'a':'p')==ac&&cU(z.n)==c&&(+z.q||0)>0):[];
 return`<div class=ovh><button onclick="asClose()">✕</button><div><b>${esc(c)} ${esc(nameOf(c))}</b> <span class=h>${ac=='a'?'⚡ '+asAcL('a'):'🛡️ '+asAcL('p')}</span></div>${ac=='a'?`<button class=aiq onclick="aiOpen({q:${(()=>{try{const T0=asThesisOf(S,c);return T0&&exEval(T0).some(x=>x.r&&x.r.v===true&&!exAckOf(T0,x.key))?"'exit'":"'buy'"}catch(e){return"'buy'"}})()},codes:['${esc(c)}']})">🤖 問 AI</button>`:''}</div>
 <div class=asl>現價 <input type=number step=any data-px="${esc(c)}" value="${r.px??''}" placeholder="現價" style="width:100px"> <span class=h>${r.px!=null?(r.auto?'自動 '+asD(r.pxd)+' 收盤':'手填 '+asD(r.pxd)):'尚未填'}</span>${r.open&&r.mv!=null?` <span class=h>｜${r.ac=='a'?'占主動 '+(()=>{const E2=stExposure(S);return E2.tot>0?((E2.by[c]||0)/E2.tot*100).toFixed(1):'—'})():'占被動 '+(()=>{const p=asSum(S,'p').mv;return p>0?(r.mv/p*100).toFixed(1):'—'})()}%｜占全部持股 ${(()=>{const t=asSum(S).mv;return t>0?(r.mv/t*100).toFixed(1):'—'})()}%</span>`:''}</div>
 ${(()=>{const g=ac=='a'?stDups(S).find(g=>g.c==cU(c)):null;return g?`<div class="asal bad">⚠️ 這檔有 ${g.L.length} 個沒出場的論點：${g.L.map(T=>`${T.id}（${esc(T.sid||'未指定')}，${stBk(T)?'補記，':''}停損 ${esc(T.stop||'—')}）`).join('、')}。同一檔同時間只能有一個。 <button onclick="asMergeOpen('${esc(cU(c))}')">合併…</button></div>`:''})()}
 ${th}
 <div class=ast>
  <div class=c><small>股數｜均價</small><b>${R(r.q)}</b><small>${r.avgB!=null?'均 '+r.avgB.toFixed(2):'—'}｜成本 ${R(r.cb||0)}</small></div>
  <div class=c><small>未實現損益（和券商 App 一樣）</small><b class="${asC(r.ub)}">${r.open&&r.ub!=null?asY(r.ub):'—'}</b><small>${asPct(r.ubp)}${r.est?'｜已扣賣出費用 '+R(r.est):''}</small></div>
  <div class=c><small>已實現｜股利</small><b class="${asC((r.realB||0)+r.div)}">${asY((r.realB||0)+r.div)}</b><small>已實現 ${asY(r.realB||0)}｜股利 ${R(r.div)}</small></div>
  ${asPostOn()&&asHasPost(r)?(()=>{const z=r.iq>0?asPostSplit2(S,c,ac):null,sp=z&&z.tot!=null&&tot!=null&&Math.abs(z.tot-tot)<1&&z.p.q>0;
   return`<div class="c${sp?' aspc':''}"${sp?` onclick="this.classList.toggle('on')"`:''}><small>撥款後損益${sp?' <span class=aspa>▸</span>':''}</small><b class="${asC(tot)}">${asY(tot)}</b><small>${p&&p.ex!=null?'vs '+esc(bmC(S))+' '+(p.ex>=0?'+':'')+p.ex.toFixed(1)+' 個百分點':'從 '+esc(asD(S.dd))+' 起算'}</small>${sp?`<div class=aspd><div>撥款前持股 ${R(z.i.q)} 股（從 ${esc(asD(S.dd))} 收盤${z.i.px!=null?' '+f2(z.i.px):''}）<b class="${asC(z.i.pl)}">${asY(z.i.pl)}</b></div><div>撥款後買進 ${R(Math.round(z.p.q))} 股（從成交價）<b class="${asC(z.p.pl)}">${asY(z.p.pl)}</b></div></div>`:''}</div>`})():''}</div>
 ${r.noC0?`<div class=h>這檔是撥款前就有的持股，還沒填券商成本，成本暫用撥款日收盤價；到「💰 信貸 → 撥款前狀態」填券商 App 上的付出成本。</div>`:''}
 <div class=asbtn><button class=pri onclick="asTradeOpen({c:'${c}',ac:'${ac}',k:'buy'})">＋買進</button><button onclick="asTradeOpen({c:'${c}',ac:'${ac}',k:'sell'})">－賣出</button><button onclick="asTradeOpen({c:'${c}',ac:'${ac}',k:'div'})">💰 配息</button></div>
 <div class=sub>交易時間軸</div>
 ${tl.map(({x,i})=>{const m=tradeAmt(S,x),Tn=x.thesisId?stThesis(S,x.thesisId):null;return`<div class=astl><span>${esc(x.dt||'（未填日期）')}</span><span><b>${asKN(x.k)}</b> ${x.k=='div'?(x.dps?'每股 '+esc(x.dps)+' 元｜':'')+R(m.cash)+' 元'+(x.au||x.pe?' '+divTag(x)+' <small class=h>'+divPdT(x)+'</small>':''):x.k=='sdiv'?R(num(x.q)||0)+' 股':R(num(x.q)||0)+' 股 @'+esc(x.px??'')}${x.rs?` <span class=rsc>${asRsN(x.rs)}</span>`:''}${Tn?` <span class="thc on">${Tn.id}</span>`:''}${x.src=='ai'?' <small title="從 AI 對話匯入">🤖</small>':''}${x.note?' <small class=h>'+esc(x.note)+'</small>':''}</span><button onclick="asTradeOpen({id:'${esc(x.id)}'})">✎</button></div>`}).join('')}
 ${ini.map(z=>`<div class=astl><span>${esc(S.dd)}</span><span><b>期初持股</b> ${R(+z.q)} 股 @${esc(z.px)} <small class=h>撥款前就有</small></span><span></span></div>`).join('')}
 ${!tl.length&&!ini.length?'<div class=h>還沒有交易。</div>':''}
 ${past.length?`<div class=sub>過去的論點</div>${past.map(t=>{const pp=stPerf(S,t);return`<div class=astl><span>${t.id}</span><span>${esc(t.exit.date||'')} 出場｜${esc((ST_EXIT.find(e=>e[0]==t.exit.reason)||['','未填原因'])[1])}｜報酬 ${asPct(pp.ret)}｜照規則：${t.exit.followed===''||t.exit.followed==null?'未填':+t.exit.followed?'是':'否'}</span><span></span></div>`}).join('')}`:''}`}

// ---------- 快速記交易（買進點策略自動建論點；賣出顯示當初理由；股數歸零自動出場）
window.asTradeOpen=o=>{o=o||{};if(o.id!=null){const i=(S.trades||[]).findIndex(x=>x.id==o.id);if(i<0){toast('這筆已經不在了',0);return}o={i}}if(typeof qtReset=='function')qtReset();if(o.i!=null){const x=S.trades[o.i];AT={i:o.i,k:x.k,dt:x.dt||TODAY,c:cU(x.n),ac:x.ac=='a'?'a':'p',q:x.q??'',px:x.px??'',dps:x.dps??'',pdt:x.pdt??'',rs:x.rs||'',note:x.note||'',sid:'',why:'',stop:'',stopEd:0,fol:'1',met:[],from:asCur,sig:x.sig||'',rule:x.sig?x.sig.split('|')[1]:'',ruleEd:x.sig?1:0}}
 else{const c=cU(o.c||''),h=c?holdings(S).find(z=>cU(z.n)==c&&(!o.ac||z.ac==o.ac)):null;AT={i:null,k:o.k||'buy',dt:o.dt||TODAY,c,ac:o.ac||(h?h.ac:(c?(/^00/.test(c)?'p':'a'):'a')),q:o.q!=null?String(o.q):'',px:c?String(num((S.px||{})[c])??(typeof PXL!='undefined'&&PXL[c]?PXL[c].v:'')):'',dps:o.dps!=null?String(o.dps):'',pdt:o.k=='div'&&o.dt&&typeof payOf=='function'?payOf(c,o.dt):'',rs:'',note:'',sid:o.sid||'',why:'',stop:'',stopEd:0,fol:'1',met:[],from:asCur}}
 asOvOpen(asTradeHtml());asTh();asPrev()};
const asAtIn=(f,t,ph,x)=>`<input ${t?'type='+t:''} ${t=='number'?'step=any':''} data-at="${f}" value="${esc(AT[f]??'')}" placeholder="${esc(ph||'')}" ${x||''}>`;
const asSeg=(f,opts)=>`<div class="seg sm">${opts.map(([k,l])=>`<button class="${AT[f]==k?'on':''}" onclick="asAtSet('${f}','${k}',1)">${l}</button>`).join('')}</div>`;
function asTradeHtml(){const a=AT;return`<div class=ovh><button onclick="asBack()">✕</button><b>${a.i!=null?'修改交易':'記一筆交易'}</b></div>
 ${a.i==null&&typeof qtBox=='function'?qtBox('tw')+qtSw('tw'):''}
 ${asSeg('k',[['buy','買進'],['sell','賣出'],['div','配息']])}
 <div class=g><label>${a.k=='div'?'除息日':'日期'}${asAtIn('dt','date')}</label><label>代號${asAtIn('c','','例如 2330','autocomplete=off')}<span class=h id=atNm>${asNmHtml()}</span></label></div>
 <div class=chips id=atSug></div>
 <label>${asNL()?'類型':'部位'}${asSeg('ac',[['p','🛡️ '+asAcL('p')],['a','⚡ '+asAcL('a')]])}</label>
 <div class=g>${a.k=='div'?`<label>每股配息(元)${asAtIn('dps','number')}</label><label>發放日${asAtIn('pdt','date')}</label>`:`<label>股數${asAtIn('q','number','股數')}</label><label>成交價(元)${asAtIn('px','number','成交價')}</label>`}</div>
 <div class=h id=atFee></div><div id=atTh></div>
 <label>備註（選填）${asAtIn('note','','')}</label>
 <div class=asbtn><button class=pri onclick="asTradeSave()">儲存</button><button onclick="asBack()">取消</button>${a.i!=null?`<button onclick="asTradeDel()">刪除這筆</button>`:''}${tipI('手續費與證交稅依信貸頁「稅費與手續費」自動計算；要改成成交回報的實際金額，到下方「📒 交易紀錄」按 ✎。','手續費')}</div>`}
window.asBack=()=>{if(typeof qtSoloEnd=='function'&&qtSoloEnd())return;const f=AT&&AT.from;AT=null;if(f)asStock(f.c,f.ac);else asClose()};
window.asAtSet=(f,v,re)=>{AT[f]=v;if(f=='k'){AT.rs=''}if(f=='sid'&&!AT.stopEd)AT.stop='';if(re&&(f=='k'||f=='ac')){const h=$('asOvB').scrollTop;$('asOvB').innerHTML=asTradeHtml();$('asOvB').scrollTop=h}asTh();asPrev()};
window.asAtPick=c=>{if(c!=AT.c){AT.ustop='';AT.stop='';AT.stopEd=0}AT.c=c;const h=holdings(S).find(z=>cU(z.n)==c);AT.ac=h?h.ac:(/^00/.test(c)?'p':'a');if(!AT.px){const v=num((S.px||{})[c])??(typeof PXL!='undefined'&&PXL[c]?PXL[c].v:null);if(v!=null)AT.px=String(v)}$('asOvB').innerHTML=asTradeHtml();asTh();asPrev()};
// 有效代號（2026-11-11）：今天的全市場收盤檔、檢核資料或自己的持股裡有的才算；內建名單是手動更新的，不拿來判斷
const asCodeOk=c=>{c=cU(c);return!!c&&(!!(typeof PXL!='undefined'&&PXL[c])||!!(CK&&CK.s&&CK.s[c])||holdings(S).some(o=>cU(o.n)==c))};
function asNmHtml(){const c=cU(AT&&AT.c);if(!c)return'';if(asCodeOk(c)||AT.cOk)return esc(nameOf(c))+(AT.cOk&&!asCodeOk(c)?' <span class=wn>（不在今天的全市場收盤檔，照你填的用）</span>':'');
 return`<span class=wn>找不到代號「${esc(c)}」：請從下面的建議選一檔</span> <button class=lk onclick="AT.cOk=1;$('atNm').innerHTML=asNmHtml();asTh();asPrev()">仍要使用</button>`}
document.addEventListener('input',e=>{const f=e.target.dataset&&e.target.dataset.at;if(!f||!AT)return;const c0=AT.c;AT[f]=e.target.value;
 if(f=='c'){const v=e.target.value.trim(),V=v.toUpperCase();if(V!=c0){AT.ustop='';AT.stop='';AT.stopEd=0}AT.c=V;AT.cOk=0;$('atNm').innerHTML=asNmHtml();const el=$('atSug');if(el){const hits=[];if(v&&!STK[V]){const asc=/^[0-9A-Z]+$/.test(V);for(const c in STK){if(asc?c.startsWith(V):STK[c].includes(v)){hits.push(c);if(hits.length>=6)break}}}el.innerHTML=hits.map(c=>`<button onclick="asAtPick('${c}')">${c} ${esc(STK[c])}</button>`).join('')}asTh()}
 if(f=='stop')AT.stopEd=1;if(f=='dt')asTh();asPrev()});
// 記交易建新論點時選所屬主題（族群上限用主題算）
function asThemeL(){const s=new Set(Object.keys(S.themes||{}));for(const c in S.attr||{}){const t=(S.attr[c]||{}).theme;if(t)s.add(t)}return[...s].sort()}
function asThemeSel(c){const cur=AT.theme??(((S.attr||{})[c]||{}).theme||''),ind=typeof indOf=='function'?indOf(c):'',L=asThemeL();if(cur&&!L.includes(cur))L.push(cur);
 return`<label>所屬主題 <span class=h>（族群上限用主題算）</span><select onchange="if(this.value=='__new'){const v=(prompt('新的主題名稱（例如 半導體）')||'').trim();if(!v){this.value=AT.theme||'';return}AT.theme=v;asTh();asPrev();return}AT.theme=this.value;asPrev()"><option value="" ${!cur?'selected':''}>（不設，用產業別${ind?'：'+esc(ind):''}）</option>${L.map(t=>`<option ${t==cur?'selected':''}>${esc(t)}</option>`).join('')}<option value="__new">＋ 新增主題…</option></select></label>`}
// 論點相關區塊（依類型、部位、代號）
function asTh(){const el=$('atTh');if(!el||!AT)return;const a=AT,c=cU(a.c);if(a.ac!='a'||a.k=='div'||!c){el.innerHTML='';return}
 if(a.i==null&&!asCodeOk(c)&&!a.cOk){el.innerHTML='<div class=asth><span class=h>先選一個有效的代號，才會找對應的論點和策略條件。</span></div>';return}
 const x=a.i!=null?S.trades[a.i]:null,T=x&&x.thesisId?stThesis(S,x.thesisId):asThesisOf(S,c),st=T?stStrat(S,T.sid):null,chip=(f,k,l)=>`<button class="${String(a[f])==String(k)?'on':''}" onclick="asAtSet('${f}','${k}')">${l}</button>`;
 if(a.k=='buy'){if(T){el.innerHTML=`<div class=asth>歸入 <b>${T.id}</b>（${st?esc(st.id+' '+st.name):esc(stSidN(T))}）${typeof dfNoAdd=='function'&&dfNoAdd(T)?`<div class=bad>⛔ ${esc(dfNoAdd(T))}：照規則不能加碼。已經買了的話，儲存時要寫一句原因。</div>`:''}${stIsU(T)&&T.status=='plan'?`<div class=h>不歸類的規劃：只看停損和重新評估日，績效不算進任何策略。</div>${typeof coQtyHtml=='function'?coQtyHtml(c,T.stop):''}`:+T.useInit===1||stIsU(T)?`<div class=wn>⚠️ ${stIsU(T)?'這是不歸類的論點':'這是撥款前持股歸入策略的論點（補記）'}：加碼不算進策略績效。新資金建議優先給通過【選什麼】的新部位。</div>`:''}${T.ovr?`<div class=wn>⚠️ 規則外觀察（${esc(T.ovr.d)} App 判斷${T.ovr.v=='bad'?'⛔':'⏳'}：${esc(T.ovr.why||'')}）：績效另外算，不算進 ${esc(T.sid||'')} 的勝率。</div>`:T.status=='plan'?asOvrWarn(T):''}${nbWhy(a)?`<div class=wn>⏸ ${esc(nbWhy(a))}。</div>`:''}<div class=chips>依據：${AS_RS.buy.filter(z=>z[0]!='new').map(([k,l])=>chip('rs',k,l)).join('')}</div><div class=h>當初為什麼買：${esc(T.why||'（還沒寫）')}｜停損 ${esc(T.stop||'—')}</div></div>`;return}
  const L0=(S.strategies||[]).filter(s=>+s.on),L=L0.filter(s=>!a.term||!s.term||s.term==a.term||s.id==a.sid);
  el.innerHTML=`<div class=asth>${nbNeed(a)?'買進要先有論點：選一個策略，或按「不歸類」。':'這檔還沒有論點，先選打算持有多久，再選一個策略就會自動建立：'}${L0.some(s=>s.term)?`<div class=chips>期別：${chip('term','','全部')}${ST_TERM.map(([k,l])=>chip('term',k,l)).join('')}</div>`:''}<div class=chips>${L.map(s=>chip('sid',s.id,nbIc(s)+esc(s.id+' '+s.name)+(s.term?' <span class=h>'+s.term+'</span>':''))).join('')}${nbOff()?chip('sid','','不歸類'):chip('sid',ST_U,'不歸類')+(nbNeed(a)?'':chip('sid','','先不建論點'))}</div>${a.sid==ST_U?nbUForm(a,c):a.sid&&nbWhy(a)?`<div class=wn>⏸ ${esc(nbWhy(a))}：現在不建議用這個策略買新的一檔。</div>`:''}${a.sid&&a.sid!=ST_U?asCondPick(stStrat(S,a.sid))+asOvrWarn({id:'__at',code:c,sid:a.sid,sver:(stStrat(S,a.sid)||{}).ver,status:'plan',met:(a.met||[]).slice(),plan:[]}):''}${a.sid&&a.sid!=ST_U?`${asThemeSel(c)}<label>補充一句為什麼買（選填）${asAtIn('why','','例如：本益比回到區間下緣、營收連 3 月成長')}</label>${stHasStop(stStrat(S,a.sid))?`<div>停損價 <b id=atStopV>—</b> <span class=h id=atStopH></span>${tipI('照策略算，不用填：固定 % 和技術停損取離成交價比較近的。買進後只能往上調。','停損價')}</div>`:`<label>停損價 <span class=h id=atStopH>（這個策略沒有設預設停損）</span>${asAtIn('stop','number','')}</label>`}<div class=h id=atSize></div>`:''}</div>`;return}
 // 賣出
 const p=T?stPerf(S,T):null;
 el.innerHTML=`<div class=asth>${T?`<b>當初的依據（${T.id}｜${st?esc(st.id+' '+st.name):'未指定策略'}）</b>
  <div>為什麼買：${esc(T.why||'（沒寫）')}</div><div>什麼情況代表我錯了：${esc(T.wrongIf||'（沒寫）')}</div>
  <div>停損 ${esc(T.stop||'—')}｜目標 ${esc(nbTgTxt(T))}${p&&p.first?`｜${p.base?'策略起算後':'目前'} ${p.pl!=null?asY(p.pl)+'（'+asPct(p.ret)+'）':'需現價'}｜${p.base?'起算後':'持有'} ${Math.round(p.days)} 天`:''}</div>`:'<span class=h>這檔沒有進行中的論點。</span>'}
  <div class=chips>賣出依據：${AS_RS.sell.map(([k,l])=>chip('rs',k,l)).join('')}</div>
  ${T?`<div class=chips>有沒有照規則做：${chip('fol','1','是')}${chip('fol','0','否')}</div>${a.fol=='1'?asRulePick(T,st,a):''}<div class=h id=atLeft></div>`:''}</div>`}
// 賣出照哪一條出場規則（2026-12-10）：連上規則後，那條規則記成「已照規則賣出」，接近觸發、要動作不再列；
// 剩下的部位只看其他出場條件，之後加碼才重新判斷。沒選過時自動選：已成立或距離 5% 內、而且和賣出依據同類的規則只有一條
function asRuleCand(T,st){if(!T||typeof exRules!='function')return[];const E=exEval(T),G=exTrig(T),L=[];
 if(num(T.stop)!=null)L.push({key:'stop',lb:'跌破停損',act:'全部賣出'});
  for(const x of st?exRules(st):[]){if((exAckOf(T,x.key)||{}).k=='na')continue;L.push({key:x.key,lb:x.lb||'出場條件',act:x.act||''})}
 for(const o of L){const e=E.find(z=>z.key==o.key),g=G.filter(z=>z.key==o.key&&z.gap!=null).sort((a,b)=>Math.abs(a.gap)-Math.abs(b.gap))[0];
  o.hot=!!(e&&e.r&&e.r.v===true)||!!(g&&Math.abs(g.gap)<=5);o.sold=o.key!='stop'&&exSold(T,o.key)}
 return L}
function asRulePick(T,st,a){const L=asRuleCand(T,st);if(!L.length)return'';
 if(!a.ruleEd){const own=a.sig&&a.sig.split('|')[0]==T.id?a.sig.split('|')[1]:'',m=L.filter(o=>o.hot&&!o.sold&&EX_RS(o.lb)==a.rs);a.rule=own||(m.length==1?m[0].key:'')}
 const b=(k,l)=>`<button class="${String(a.rule||'')==k?'on':''}" onclick="AT.ruleEd=1;asAtSet('rule','${k}')">${l}</button>`;
 return`<div class=chips>照哪一條規則：${L.filter(o=>!o.sold||o.key==a.rule).map(o=>b(o.key,esc(o.lb)+(o.act?' → '+esc(o.act):'')+(o.hot?'（接近或已成立）':''))).join('')}${b('','都不是')}</div>${a.rule?`<div class=h>這條會記成「已照規則賣出」：接近觸發、要動作不再列，剩下的部位看其他出場條件；之後加碼才重新判斷。</div>`:''}`}
// 買進時 App 判斷 ⛔：照樣買會標「規則外觀察」（2026-11-13）
function asOvrWarn(T){if(typeof ckVerdict!='function')return'';let v=null;try{v=ckVerdict(T)}catch(e){}return v&&v.cls=='bad'?`<div class=wn>⚠️ App 判斷${esc(v.t)}。照樣買會標「規則外觀察」，績效另外算。</div>`:''}
// 即時試算：手續費、建議股數、停損價、買進後占比
// 策略有沒有預設停損（固定 % 或技術停損）：有就照策略算，不手填（2027-01-01）
const stHasStop=st=>!!(st&&(num(st.stopPct)||String(st.stopTech||'').split('|').filter(Boolean).length));
const E0loss=st=>{const E=stExposure(S);return E.tot>0&&num(st.riskPct)?E.tot*num(st.riskPct)/100:0};
// 成交價超過前一日收盤 ±10%（漲跌停）時警告：多半是價格打錯（2026-11-11）
function asLimitWarn(c,px,dt){const o=typeof PXL!='undefined'?PXL[cU(c)]:null;if(!o||!(o.v>0)||!(o.d<dt))return'';const d=(px/o.v-1)*100;
 return Math.abs(d)>10.05?`<div class=bad>⚠️ 成交價比前一日（${esc(asD(o.d))}）收盤 ${o.v} ${d>0?'高':'低'} ${Math.abs(d).toFixed(1)}%，超過漲跌停 10%：請確認價格</div>`:''}
function asPrev(){if(!AT)return;const a=AT,c=cU(a.c),q=num(a.q),px=num(a.px),fe=$('atFee');nbQPrev(a);
 if(fe){if(a.k=='div'){const sh=(sharesAt(S,a.dt||TODAY)[a.ac+'|'+c]||0),d=num(a.dps);fe.innerText=d!=null&&sh?`除息前持有 ${R(sh)} 股，約 ${R(d*sh)} 元`:''}
  else if(q&&px){const m=tradeAmt(S,{k:a.k,ac:a.ac,n:c,q,px,fee:'',tax:''});fe.innerHTML=`手續費 ${R(m.fee)} 元${a.k=='sell'?'｜證交稅 '+R(m.tax)+' 元':''}｜${a.k=='buy'?'付出':'收到'} ${R(Math.abs(m.cash))} 元`+asLimitWarn(c,px,a.dt||TODAY)}else fe.innerText=''}
 const st=a.sid?stStrat(S,a.sid):null,sh=$('atStopH'),sz=$('atSize');
 if(st&&px){const sc=stStopCalc(st,c,px);if(sc&&(!a.stopEd||stHasStop(st))){a.stop=sc.v.toFixed(2);const el=document.querySelector('[data-at=stop]');if(el)el.value=a.stop;const sv=$('atStopV');if(sv)sv.innerText=a.stop}
  if(sh)sh.innerText=sc?`（${st.id} 預設：${sc.t}${sc.all.length>1?'，取比較近的':''}）`:'';const stp=num(a.stop),effPct=stp!=null&&stp<px?(1-stp/px)*100:num(st.stopPct),rr=stp!=null?stRR(c,px,stp):null;
  if(sz){const Z=a.k=='buy'?stBuyQty(S,c,st,px,stp,1):null,H=Z&&Z.q!=null?{q:Z.q,by:Z.by,warn:Z.warn,block:Z.block,rwarn:Z.rwarn,loss:E0loss(st)}:null,E=stExposure(S),add=(q||0)*px,w=E.after(add)>0?((E.by[c]||0)+add)/E.after(add)*100:0,cap=stCapStock(S,c,st);
   sz.innerHTML=(rr?`賺賠比 <b class="${+st.rr&&rr.rr<2?'bad':''}">${rr.rr.toFixed(1)}</b>（目標＝近一年最高收盤 ${rr.tgt}，停損 ${stp}）${+st.rr&&rr.rr<2?' ⛔ 低於 2':''}<br>`:'')+(Z&&Z.block?`<b class=bad>⛔ ${esc(Z.block)}</b><br>`:'')+(Z&&Z.warn?`<span class=wn>⚠️ ${esc(Z.warn)}</span><br>`:'')+(Z&&!Z.block&&Z.rwarn?`<span class=wn>⚠️ ${esc(Z.rwarn)}</span><br>`:'')+(H&&!Z.block?`建議最多 ${R(H.q)} 股（受限於${esc(H.by)}；每筆最多虧 ${R(H.loss)} 元＝主動部位 × ${st.riskPct}%）<br>`:'')+(q?`買進後占主動部位 <b class="${w>cap?'wn':''}">${w.toFixed(1)}%</b>（上限 ${cap}%）${w>cap?' ⚠️ 超過上限':''}`:'')+(()=>{if(!q)return'';const g=a.theme||stGrpOf(S,c)[0],cur=(E.grp[g]||0)-(stGrpOf(S,c).includes(g)?0:0),gw=E.after(add)>0?(cur+add)/E.after(add)*100:0,gc=stCapGroup(S,g,st);return`<br>買進後「${esc(g)}」占主動 <b class="${gw>gc?'wn':''}">${gw.toFixed(1)}%</b>（族群上限 ${gc}%）${gw>gc?' ⚠️ 超過上限':''}`})()}}
 const lf=$('atLeft');if(lf&&a.k=='sell'){const h=holdings(S).find(z=>z.ac=='a'&&cU(z.n)==c),own=(h?h.q:0)+(a.i!=null&&S.trades[a.i].k=='sell'?num(S.trades[a.i].q)||0:0),left=own-(q||0);lf.innerText=q?(left<=0?'賣完後股數歸零，論點會自動標記為「已出場」。':`賣出後剩 ${R(left)} 股。`):''}}
// 賣出連到出場規則（2026-12-10）：x.sig＝論點|規則；那條規則記 exAck＝sell（附股數、價格、交易 id）。改成「都不是」或「沒照規則」就拿掉
function asRuleLink(x,a,isNew){const old=x.sig||'',T=!isNew&&x.thesisId?stThesis(S,x.thesisId):asThesisOf(S,cU(x.n)),key=T&&a.fol=='1'?(a.rule!=null?a.rule:(a.sig&&a.sig.split('|')[0]==T.id?a.sig.split('|')[1]:'')):'',nw=key?T.id+'|'+key:'';
 if(old&&old!=nw){const[tid,k0]=old.split('|'),T0=stThesis(S,tid),v=T0&&T0.exAck&&T0.exAck[k0];if(v&&v.k=='sell'&&(v.tr==null||v.tr==x.id))delete T0.exAck[k0]}
 if(!nw){delete x.sig;return}x.sig=nw;
 const v0=(T.exAck||{})[key];if(old!=nw||!v0||v0.k!='sell'){exMark(T,key,'sell','',x.dt);const L=T.exLog[T.exLog.length-1];if(L){L.q=x.q;L.px=x.px}}
 Object.assign(T.exAck[key],{q:x.q,px:x.px,tr:x.id})}
// 把一筆交易寫進資料（表單和「打一句話」共用，2026-12-24 從 asTradeSave 拆出）：回傳 {err} 或 {x,msg}；畫面更新在 asTradeDone
function asTradeErr(a){const c=cU(a.c);if(!c)return'請填代號';
 if(a.i==null&&!asCodeOk(c)&&!a.cOk)return`找不到代號「${c}」：請從建議選一檔，或按「仍要使用」`;
 if(a.k!='div'&&(!(num(a.q)>0)||!(num(a.px)>0)))return'請填股數與成交價';
 if(a.k=='div'&&num(a.dps)==null)return'請填每股配息';return nbErr(a)}
function asTradeDo(a){const err=asTradeErr(a);if(err)return{err};const c=cU(a.c);
 const isNew=a.i==null,x=isNew?NEW.trades():S.trades[a.i];if(isNew)S.trades.push(x);
 Object.assign(x,{dt:a.dt||TODAY,ac:a.ac,k:a.k,n:c,note:a.note||'',rs:a.rs||''});if(a.k=='div'){x.dps=a.dps;x.pdt=a.pdt||'';x.q='';x.px=''}else{x.q=a.q;x.px=a.px}
 if(a.k=='sell'&&a.ac=='a'&&typeof exMark=='function')asRuleLink(x,a,isNew);
 let msg=isNew?'已記錄':'已修改';
 if(a.ac=='a'&&a.k!='div'){let T=!isNew&&x.thesisId?stThesis(S,x.thesisId):asThesisOf(S,c);const hadT=!!T;
  if(isNew&&a.k=='buy'&&!T&&a.sid==ST_U){T=nbMkU(a,x);if(!x.rs)x.rs='new';msg+=`，並建立論點 ${T.id}（不歸類）`}
  if(a.k=='buy'&&T&&T.status=='plan'&&!T.ovr&&typeof ckVerdict=='function'){try{const v=ckVerdict(T);if(v&&v.cls=='bad')T.ovr={d:x.dt,v:'bad',why:v.t}}catch(e){}}
  if(a.k=='buy'&&!T&&a.sid){const st=stStrat(S,a.sid);T=stNewThesis(S,{code:c,sid:a.sid,sver:st?st.ver:1,status:'hold',created:x.dt,why:a.why||'',stop:a.stop||'',met:(a.met||[]).slice(),metAt:x.dt});if(typeof ckEval=='function'&&CK){T.metNote=T.metNote||{};for(const t of T.met){const r=ckEval(c,t);if(r&&r.v===true)T.metNote[t]=`自動 ${ckMD(CK.d)}：${r.why}`}}stThDefaults(S,T,num(a.px));if(typeof ckVerdict=='function')try{const v=ckVerdict(Object.assign({},T,{status:'plan'}));if(v&&v.cls=='bad')T.ovr={d:x.dt,v:'bad',why:v.t}}catch(e){}S.theses.push(T);
   // 停損是照這一筆成交價算的：記下來，之後價格改了會跟著重算
   if(stHasStop(st)&&num(T.stop)!=null&&typeof dfSb=='function'){const B=dfSb(T,x,'plan');T.sb=Object.assign(B,{o:'',sg0:dfSg(x),sg:dfSg(x),n0:T.stop,n:T.stop})}if(typeof tlNewM=='function')tlNewM(T,'記交易時建立');if(a.theme){S.attr=S.attr||{};const at=S.attr[c]=S.attr[c]||{};if(at.theme!=a.theme){at.theme=a.theme;at.d=x.dt}}for(const t of T.met){const h=asHintOf(c,t);if(h&&h.ok===true&&!(T.metNote||{})[t]){T.metNote=T.metNote||{};T.metNote[t]=`${h.ai||'AI'} ${typeof ckMD=='function'?ckMD(h.d):h.d}：${h.why||'認為符合'}${(h.src||[]).length?'（'+h.src.join('；')+'）':''}`}}
   if(a.preAI&&!a.preAI.ok){const g=stCondEval(st,T.met).find(g=>/選什麼/.test(g.sec));if(g&&g.ok)T.metLate=`買進當下問 AI 後才補齊「選什麼」（${a.preAI.d}）`}if(typeof asTagDef=='function')asTagDef(c);if(!x.rs)x.rs='new';msg+=`，並建立論點 ${T.id}`}
  if(T){const was=T.status;x.thesisId=T.id;if(T.status=='plan')T.status='hold';stLinkPlan(T,x);
   // 買進後的停損（2027-01-01）：規劃中的第一次買照策略算；加碼只能往上，依序加碼的計畫批次照新均價算
   if(a.k=='buy'&&typeof dfOnBuy=='function'){const o0=T.stop;if(!isNew)dfReBuy(T);else if(hadT)dfOnBuy(T,x,was=='plan'?'plan':'hold');if(num(T.stop)!==num(o0))msg+=`，停損 ${T.stop}`}
   if(a.k=='sell'){const h=holdings(S).find(z=>z.ac=='a'&&cU(z.n)==c);if(!h||h.q<=0){T.status='exit';T.exit=Object.assign(T.exit||{},{date:x.dt,reason:AS_RS2EXIT[x.rs]||'other',followed:a.fol});msg+=`，${T.id} 已標記為已出場`}}}}
 else if(a.ac!='a')x.thesisId='';
 return{x,msg}}
function asTradeDone(){stBuild();renderTrades();upd();if(typeof pxApply=='function')pxApply()}
// 主動的新交易，依據是「逢低加碼」「其他」或沒選，又沒寫備註：存之前問一句（2026-12-25）。回傳要問的話，不用問就是空的
// 不問：修改舊交易；用策略新建論點、買進已寫好「為什麼買」的規劃中論點（理由在論點裡）；關掉策略頁的人沒選依據（asNS）
function asWhyQ(a){if(a.i!=null||a.ac!='a'||a.k!='buy'&&a.k!='sell'||String(a.note||'').trim())return'';const T=asThesisOf(S,cU(a.c));if(a.k=='buy'&&(T?T.status=='plan'&&String(T.why||'').trim():a.sid==ST_U?String(a.why||'').trim():a.sid))return'';
 if(a.rs?a.rs!='dip'&&a.rs!='oth':asNS())return'';const s=a.k=='buy'?'買':'賣';
 return`${a.rs=='dip'?'為什麼選在這裡逢低加碼':a.rs=='oth'?`依據選「其他」：為什麼${s}`:a.k=='buy'&&!T?'為什麼買':`還沒選依據：為什麼${s}`}？寫一句，之後復盤會用到（可不填）。按取消會回到表單，還不會儲存。`}
window.asTradeSave=()=>{const a=AT,z=asTradeErr(a)||typeof dfAddQ!='function'?'':dfAddQ(a);
 if(z){const v=prompt(z,'');if(v===null){toast('還沒儲存',0);return}if(!v.trim()){toast('停損已經跌破，要寫一句原因才能記',0);return}a.note=`規則外加碼：${v.trim()}${String(a.note||'').trim()?'｜'+String(a.note).trim():''}`}
 const pq=asTradeErr(a)?'':nbAskQ(a);if(pq){const v=prompt(pq,'');if(v===null){toast('還沒儲存',0);return}a.note=nbNote(a,v.trim())}
 const q=asTradeErr(a)?'':asWhyQ(a);if(q){const v=prompt(q,'');if(v===null){toast('還沒儲存。也可以直接在「備註」寫一句再按儲存',0);return}a.note=v.trim()}const r=asTradeDo(a);if(r.err){toast(r.err,0);return}asTradeDone();toast(r.msg,0);if(typeof qtSoloEnd=='function'&&qtSoloEnd(1,cU(a.c)))return;asStock(cU(a.c),a.ac)};
window.asTradeDel=()=>{if(!confirm('刪除這筆交易？'))return;const x=S.trades[AT.i];S.trades.splice(AT.i,1);if(x.thesisId&&typeof dfReBuy=='function'&&stThesis(S,x.thesisId))dfReBuy(stThesis(S,x.thesisId));
 // 這筆賣出連到出場規則的話，一起拿掉「已照規則賣出」（2026-12-10）
 if(x.sig){const[tid,k0]=x.sig.split('|'),T0=stThesis(S,tid),v=T0&&T0.exAck&&T0.exAck[k0];if(v&&v.k=='sell'&&(v.tr==null||v.tr==x.id)){delete T0.exAck[k0];const L=T0.exLog||[];for(let i=L.length-1;i>=0;i--)if(L[i].key==k0&&L[i].k=='sell'){L.splice(i,1);break}}}if(typeof trEd!='undefined')trEd.clear();renderTrades();upd();toast('已刪除',0);asStock(cU(x.n),x.ac=='a'?'a':'p')};

// 當初符合的策略條件（個股頁）
function asMetHtml(T,st){if(!st)return'';const ev=asEvHtml(cU(T.code));
 return`${ev?`<div class=asck>${ev}</div>`:''}${typeof ckExitHtml=='function'?ckExitHtml(T,st):''}${typeof ckCardHtml=='function'?ckCardHtml(T,st):''}${typeof ckMetRec=='function'?ckMetRec(T,st):''}`}
// 這檔股票接下來的事件（除息、財報…）
// 個股頁的事件：同一天同類型合併；每一筆都可以按完成（2026-12-09 起不用等到期，例如賣掉了、不用再看）
function asEvHtml(c){const L=evMerge((S.events||[]).filter(e=>cU(e.code)==cU(c)&&!e.done).sort((a,b)=>a.date<b.date?-1:1));return L.length?`<div style="margin-top:4px"><b>📅 事件</b>${L.map(e=>`<div class=h>${esc(e.date)} ${esc(e.type)}${e.note?'：'+esc(e.note):''} <button onclick="evDone('${e.ids.join(',')}')">✓ ${e.date<=TODAY?'完成':'不用再看'}</button></div>`).join('')}</div>`:''}
// 快速記交易：勾選符合的策略條件（＝買進理由）
// AI 對「要自己判斷」條件的看法（匯入的 manual）：只顯示、不自動打勾（2026-11-11）
const asHintN=t=>String(t||'').replace(/〔.〕/g,'').replace(/\s+/g,'');
function asHintOf(c,t){const L=(S.aiHint||{})[cU(c)]||[],k=asHintN(t);return L.filter(h=>asHintN(h.t)==k).slice(-1)[0]||null}
function asHintHtml(c,t,gi,ix,on){const h=asHintOf(c,t);if(!h)return'';const src=(h.src||[]).join('；');
 return`<div class="h aih">🤖 ${esc(h.ai||'AI')} ${esc(asD(h.d))} 認為${h.ok===true?'<b class=ok>符合</b>':h.ok===false?'<b class=wn>不符合</b>':'查不到'}${h.why?'：'+esc(h.why):''}${src?'（'+esc(src)+'）':''}${h.ok===true&&!on?` <button class=lk onclick="event.preventDefault();asAtMet(${gi},${ix},true)">勾選</button>`:''}</div>`}
function asCondPick(st){if(!st)return'';const C=stConds(st);if(!C.length)return'<div class=h>這個策略的規則還沒寫成「一行一個條件」，到「🧭 策略 → 策略庫」整理後就能用勾選的。</div>';
 // 自動檢核：換策略或代號時，把今天自動判斷符合的條件先勾好（可以取消）
 const c=cU(AT.c),ckOn=typeof ckEval=='function',key=st.id+'|'+c+'|'+(ckOn&&CK?CK.d:'');AT.ck=AT.ck||{};
 const back=!!(AT.dt&&AT.dt<TODAY),later=new Set(C.filter(g=>/依序/.test(g.rule||'')).flatMap(g=>g.items.slice(1)));
 // 預先打勾只限：今天的交易、自動判斷符合、不是用月營收代替的前瞻條件、依序加碼的第 1 批（2026-11-11）
 if(ckOn&&CK&&AT._ck!=key){AT._ck=key;const auto=[];for(const g of C){if(g.need=='none')continue;for(const t of g.items){const r=ckEval(c,t,st);AT.ck[t]=r;if(r&&r.v===true&&!r.proxy&&!back&&!later.has(t))auto.push(t)}}AT.met=[...new Set((AT.met||[]).concat(auto))]}
 if(later.size)AT.met=(AT.met||[]).filter(t=>!later.has(t));
 const NB=stNoBuy(st),nbR=NB.map(t=>({t,r:ckOn?ckEval(c,t,st):null})),nbHit=nbR.filter(o=>o.r&&o.r.v===true);
 const E=stCondEval(st,AT.met),M=new Set(AT.met||[]),bad=E.filter(g=>!g.ok),m0=ckOn&&CK?ckM(c):null,tpx=num(AT.px),stp2=num(AT.stop)??(tpx?((stStopCalc(st,c,tpx)||{}).v??null):null),rr2=tpx&&m0&&m0.c&&tpx>m0.c*1.01&&stp2!=null?stRR(c,tpx,stp2):null;
 return`<div class=asck><div class=h>勾選現在符合的條件（會存成這次的買進理由）${ckOn&&CK?'；標「自動」的是用公開資料判斷的（'+esc(ckAsOf())+'）'+(back?'':'，已先幫你勾好'):''}：</div>${typeof aaFromTrade=='function'?`<div class=asbtn style="margin:4px 0"><button class=aiq onclick="aaFromTrade()">🤖 問 AI（帶著這張表單）</button> <span class=h>要自己判斷的條件、EPS 預估可以先問；回來時表單會保留</span></div>`:''}${back?`<div class=wn>補登 ${esc(asD(AT.dt))} 的交易：自動判斷用的是今天的資料，不會預先打勾，請照當天的情況勾。</div>`:''}${E.map((g,gi)=>`<div style="margin-top:4px"><b>${esc(g.sec)}</b> <span class="${g.ok?'ok':'wn'}">${g.n}／${g.tot}${g.need?'（需要 '+(g.need>=g.tot?'全部':g.need+' 項')+'）':''}</span>${g.items.map((t,ix)=>later.has(t)?`<label class=ck style="opacity:.45"><input type=checkbox disabled><span>${typeof ckT=='function'?ckT(t):esc(t)} <span class=h>（第 2 批以後：加碼時才看，第一次買不算）</span></span></label>`:`<label class=ck><input type=checkbox onchange="asAtMet(${gi},${ix},this.checked)" ${M.has(t)?'checked':''}><span>${typeof ckT=='function'?ckT(t):esc(t)}${ckOn?ckBadge(ckEval(c,t,st),1):''}${ckOn&&(ckEval(c,t,st)||{}).proxy?' <span class=h>（代替判斷，不預先打勾，請自己確認）</span>':''}</span></label>${asHintHtml(c,t,gi,ix,M.has(t))}`).join('')}</div>`).join('')}${NB.length?`<div style="margin-top:4px"><b>⛔ 不買</b> <span class=h>任何一項成立就不買</span>${nbR.map(o=>`<div class=ckl>${o.r?(o.r.v===true?'<b class=bad>⛔ 成立</b>':o.r.v===false?'✓ 沒有':'❔'):'·'} ${typeof ckT=='function'?ckT(o.t):esc(o.t)}${o.r&&(o.r.why||o.r.miss)?`<div class=h>${esc(o.r.why)}${o.r.miss?' <i>'+esc(o.r.miss)+'</i>':''}</div>`:''}</div>`).join('')}</div>`:''}${rr2&&+st.rr?`<div class="${rr2.rr<2?'bad':'h'}" style="margin-top:4px">${rr2.rr<2?'⛔ ':''}用成交價 ${tpx} 算（比收盤 ${m0.c} 高 ${((tpx/m0.c-1)*100).toFixed(1)}%）：賺賠比 ${rr2.rr.toFixed(1)}（目標 ${rr2.tgt}、停損 ${(+stp2).toFixed(2)}）${rr2.rr<2?'，低於 2':''}</div>`:''}${nbHit.length?`<div class=bad style="margin-top:4px">⛔ 有「不買」條件成立：${nbHit.map(o=>esc(o.t.replace(/〔.〕/g,''))).join('、')}。仍可以儲存，但會記錄下來。</div>`:''}${bad.length?`<div class=wn style="margin-top:4px">⚠️ ${bad.map(g=>g.sec).join('、')}還沒達到策略的門檻。仍可以儲存，會記錄下來，之後檢討時看得到。</div>`:''}</div>`}
window.asAtMet=(gi,ix,on)=>{const st=stStrat(S,AT.sid),g=stCondEval(st,AT.met)[gi];if(!g)return;const t=g.items[ix];AT.met=(AT.met||[]).filter(x=>x!=t);if(on)AT.met.push(t);const h=$('asOvB').scrollTop;asTh();asPrev();$('asOvB').scrollTop=h};

// 個股頁開著時改了現價（例如填盤中價），重畫個股頁，讓價格條件用新價格試算
document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.px&&asCur&&e.target.closest&&e.target.closest('#asOvB')){setTimeout(()=>{const b=$('asOvB'),h=b?b.scrollTop:0;asStock(asCur.c,asCur.ac);const b2=$('asOvB');if(b2)b2.scrollTop=h},0)}});

// ---------- 🛡️ 風險：未平倉風險、曝險倍數、離虧損上限、今天要注意的價位
// 壓力虧損（2026-11-10 審查 v6）：只算信貸資金那一塊，和「剩下的虧損額度」直接比
// ＝ 信貸占比 × 主動所有停損同時觸發的虧損 ＋ 信貸資金裡的被動 × 壓力跌幅（預設 25%：回測 v6 五次大跌 0050 最大跌幅中位數 −23%）
// 撥款前就有的持股下跌時，撥款前淨資產也一起跌，不會用掉虧損額度，所以只算信貸占比
function asHeatCap(S){const R=asOpenRisk(S),sp=num(S.stressP)??25;let L=null,q=null,pas=null,rb=null;
 try{const r=settle(S,curEff());if(r&&typeof slCalc=='function'&&lossB(S)>0){const z=slSplit(r);L=slCalc(r.af,z.act,z.pas);rb=Math.max(0,L.rb);q=r.scope>0?Math.max(0,(r.scope-r.nle)/r.scope):0;pas=z.pas}}catch(e){}
 const act=q!=null?R.tot*q:null,ps=pas!=null?pas*sp/100:null,tot=act!=null?act+ps:null;
 return{R,L,q,act,pas,ps,sp,tot,cap:rb,over:tot!=null&&rb!=null&&tot>rb}}
// 出場訊號的決定：照規則賣出／不照做（不適用的不算）
function asExitStat(S){let f=0,n=0,na=0;for(const T of S.theses||[])for(const x of T.exLog||[]){if(x.k=='sell'){f++;n++}else if(x.k=='skip')n++;else if(x.k=='na')na++}return{f,n,na}}
function asRiskHtml(){const H=asHeatCap(S),R=H.R,L=H.L;let lvX=null,lq=null;
 try{const r=settle(S,curEff());if(r){const nw=r.scope-r.rem,fe=r.f||0,fx=r.fx||0,ex=r.p-fe+r.a+fx;lvX=nw>0?{x:(ex*1e4/nw).toFixed(2),t:`曝險倍數（全帳戶）＝（持股市值${fe||fx?'＋期貨曝險':''}）÷（持股＋現金${fe||fx?'＋期貨帳戶權益':''} − 剩餘本金）。${fe||fx?`持股 ${W2((r.p-fe+r.a)*1e4)} 萬、期貨曝險 ${W2(fx*1e4)} 萬；`:''}持股＋現金${fe||fx?'＋期貨權益':''} ${W2(r.scope)} 萬，扣掉剩餘本金 ${W2(r.rem)} 萬後是 ${W2(nw)} 萬；曝險是它的 ${(ex*1e4/nw).toFixed(2)} 倍。和信貸頁的「負債比」（剩餘本金 ÷ 帳戶總值）不同。`}:null;if(typeof liqOf=='function')lq=liqOf(r)}}catch(e){}
 const lr=(S.rules||[]).find(x=>x.k=='liq'),l1=(S.rules||[]).find(x=>x.k=='loss1');
 const nG=typeof lossLog=='function'?lossLog().length:0,mx=typeof lossRbMax=='function'?lossRbMax():1;
 const es=asExitStat(S);
 const row=(l,v,sub)=>`<div class=rkr><span>${l}</span><span>${v}</span></div>${sub||''}`;
 const stIn=`<div class=rks>被動${typeof futOn=='function'&&futOn(S)?'（含期貨曝險）':''}壓力跌幅 <input type=number step=any value="${num(S.stressP)??25}" onchange="S.stressP=this.value===''?25:+this.value;save();asCalc()" style="width:52px"> %</div>`;
 const r1=H.tot!=null?row('壓力虧損',`<b class="${H.over?'bad':H.tot>H.cap*ST_HEAT_WARN?'wn':''}">${W2(H.tot)}</b>／${W2(H.cap)} 萬${H.over?' <span class=bad>超過</span>':' ✓'}${tipI(`只算信貸資金。左邊是壓力虧損，右邊是剩下的虧損額度；壓力虧損低於額度就打 ✓，超過時先降風險再加碼。\n壓力虧損＝主動停損合計 ${W2(R.tot)} 萬 × 信貸占比 ${(H.q*100).toFixed(0)}%（${W2(H.act)} 萬）＋ 信貸資金裡的被動 ${W2(H.pas)} 萬 × 被動壓力跌幅（${W2(H.ps)} 萬）。`,'壓力虧損')}`,stIn)
  :row('壓力虧損','<span class=h>先在上方「更新交割帳戶餘額」填現金</span>');
 const r2=row('停損同時觸發',`<b>${W2(R.tot)} 萬</b>${R.pct!=null?`（主動 ${R.pct.toFixed(1)}%）`:''}${tipI(`主動部位（含撥款前持股）全部碰到停損時，一共會虧多少。${R.pct!=null?`\n括號是占主動資本的比例，分母 ${W2(R.base)} 萬＝${R.baseSrc}。`:''}`,'停損同時觸發')}`,
  `${R.broken||R.noStop?`<div class=rks>${R.broken?`<span class=bad>${R.broken} 檔已跌破停損還沒賣</span> `:''}${R.noStop?`<span class=wn>${R.noStop} 檔沒設停損</span>`:''}</div>`:''}${R.L.length?`<details style="margin:0 0 4px"><summary class=h>逐檔（${R.L.length} 檔）</summary>${R.L.map(x=>`<div class=rkl>${esc(x.c)} ${esc(nameOf(x.c)||'')}：${W2(x.v)} 萬 <span class=h>${esc(x.how)}</span></div>`).join('')}</details>`:''}`);
 const lqB=lq&&lr&&lr.on&&lq.m<+lr.th;
 const r3=lq?row('月付金保留',`<b class="${lqB?'bad':''}">${isFinite(lq.m)?lq.m.toFixed(1):'—'} 個月</b>${lr&&lr.on&&!lqB?' ✓':''}${tipI(`現金${S.lossTo&&S.lossTo!='__cash'?'＋'+S.lossTo:''} ${W2(lq.lo)} 萬 ÷ 月付金 ${Math.round(lq.pay).toLocaleString()} 元／月。${lr&&lr.on?`門檻 ${lr.th} 個月；低於門檻時先補現金、不再加碼。`:''}`,'月付金保留')}`):'';
 const r4=L?row(`<button class=lk onclick="setWs('loan');tab('R')">虧損上限 ›</button>`,`已用 <b class="${L.used>=75?'bad':L.used>=50?'wn':''}">${L.used.toFixed(0)}%</b>${L.Y!=null?'・約再跌 '+L.Y.toFixed(1)+'%':''}${tipI(`上限 ${W2(L.B)} 萬，剩 ${W2(Math.max(0,L.rb))} 萬${L.Y!=null?'，約可再跌 '+L.Y.toFixed(1)+'%':''}。\n買回後重新起算 ${nG}／${mx} 次${num(S.lossRef)?'（'+(S.lossRefD||'')+'）':''}。`,'虧損上限')}`,l1&&l1.on&&L.used>=+l1.th?`<div class="rks wn">① ${esc(l1.a||'停止加碼')}</div>`:''):'';
 const r5=lvX?row('曝險倍數（全帳戶）',`<b>${lvX.x} 倍</b>${tipI(lvX.t,'曝險倍數（全帳戶）')}`):row('曝險倍數（全帳戶）','<span class=h>先在上方「更新交割帳戶餘額」填現金</span>');
 const r6=es.n||es.na?row('出場紀律',`照規則 <b>${es.f}／${es.n}</b>${es.n?'（'+(es.f/es.n*100).toFixed(0)+'%）':''}${es.na?tipI(`出場訊號標為不適用 ${es.na} 次，不算在裡面。`,'出場紀律'):''}`):'';
 const nl=asNL(),ns=asNS();
 return`<div>${(nl?'':r1)+(ns?'':r2)+(nl?'':r3+r4+r5)+(ns?'':r6)}</div>`}

// ---------- 📈 資產趨勢（每天收盤畫一個點）
function asTrendDraw(){const el=$('asTrend');if(!el)return;if(typeof pxHistNew=='function'&&pxHistNew())pxHist();const T=asTrend(S),F=b=>fold('trend','📈 資產趨勢',TRS,b);let TRS='';
 if(!T){el.innerHTML=F(`<div class=h>${asNL()?'收盤價資料讀取中，或開始記錄後還不到 2 個交易日（明天收盤後開始畫）。':S.dd?'收盤價資料讀取中，或撥款後還不到 2 個交易日。':'在信貸頁填撥款日後顯示。'}</div>`);return}
 // 分頁：資產｜帳戶（和美股一樣）；淨資產是扣掉信貸後的錢，沒用信貸就不顯示
 const V=[['as','資產'],['ac','帳戶']].concat(asNL()?[]:[['nw','淨資產']]),rg=S.trR||'all',vw=V.some(x=>x[0]==S.trV)?S.trV:'as',head=trHead(V,vw,rg,'asTrSet');
 const P=T.pts.filter(p=>p.d>=trFrom(rg));if(P.length<2){el.innerHTML=F(head+'<div class=h>這段期間的資料不足 2 天。</div>');return}
 const b0=P[P.length-1],st=trStat(P);TRS=`${trStatSum(st)}總資產 ${W2(b0.tot)} 萬`;if(asFolded('trend')){el.innerHTML=F('');return}
 const SER=vw=='nw'?[{k:'real',n:'真實淨資產',c:'var(--c1)',g:p=>p.real},{k:'base0',n:'撥款前淨資產',c:'var(--c2)',dash:'2 3',w:1.2,g:()=>T.base0}]
  :vw=='ac'?[{k:'vp',n:asAcL('p'),c:'var(--c1)',g:p=>p.p+(p.cp||0)},{k:'va',n:asAcL('a'),c:'var(--c3)',g:p=>p.a+(p.ca||0)}].concat(P.some(p=>p.fe!=null)?[{k:'vf',n:'期貨',c:'var(--c4)',g:p=>p.fe??null}]:[])
  :[...(T.hasCash?[{k:'tot',n:'總資產（持股＋現金）',c:'var(--c1)',g:p=>p.tot}]:[]),{k:'mv',n:'持股市值',c:'var(--c2)',g:p=>p.mv},{k:'bm',n:'同金流 '+bmC(S),c:'var(--c8)',dash:'5 3',g:p=>p.bm}].concat(T.hasCash?[{k:'cash',n:'現金',c:'var(--c5)',dash:'2 3',g:p=>p.cash}]:[]);
 const mk={};if(vw=='as')P.forEach((p,i)=>{if(p.tr)mk[i]=1});
 el.innerHTML=F(head+trDraw({id:'tw',P,SER,hid:trHid(S.trHide),mk:vw=='as'?mk:null,ax:v=>(v/1e4).toFixed(1),at:v=>Math.round(v/1e4),full:v=>W2(v)+' 萬',unit:'萬',tog:'asTrTog',
  tip:'點圖例可以開關線條；手指在圖上拖動，看每天的數字與當天的交易。\n\n每天收盤價來自網站的收盤價檔。'+(T.hasCash?'現金用你最近一次填的金額，依之後的買賣與配息推算。':'還沒填現金，所以只有持股市值。')
   +(vw=='nw'?'\n真實淨資產＝持股＋現金－剩餘本金－累計已繳月付金－開辦費－淨入金－外部費用（和結算相同）。':vw=='ac'?'\n每條線＝那個部位的持股＋現金。':`\n同金流 ${bmC(S)}＝同一天、同金額改買賣 ${bmC(S)}，現在會是多少。`),
  extra:i=>(S.trades||[]).filter(x=>x.dt==P[i].d&&(x.k=='buy'||x.k=='sell')).map(x=>`${x.k=='buy'?'買':'賣'} ${esc(cU(x.n))} ${esc(nameOf(cU(x.n))||'')} ${x.q} 股`).join('、'),
  none:vw=='nw'?'真實淨資產要先在結算填現金。':''})+trStatHtml(st)+(T.miss?`
  <div class=h>有 ${T.miss} 天缺部分收盤價，沒有畫。</div>`:''))}
window.asTrSet=(k,v)=>{S[k=='v'?'trV':'trR']=v;save();asTrendDraw()};
window.asTrTog=k=>{S.trHide=trTog(S.trHide,k);save();asTrendDraw()};

// ================= 📅 明天要做的事（2026-11-12）=================
// 取代資產頁的「⚠️ 提醒」：同樣的資料，改成「明天做什麼」排列。用資料日期檢查，不用固定時間（網頁只能在打開時計算）。
// 規則一律收盤確認、隔天開盤執行（和回測一致）；固定停損價也一樣。
const asWd=d=>new Date(d+'T00:00:00Z').getUTCDay();
const asPrevTd=d=>{let x=ckAddD(d,-1);for(let k=0;k<30&&(asWd(x)==0||asWd(x)==6||twHol(x));k++)x=ckAddD(x,-1);return x};
const asNextTd=d=>{let x=ckAddD(d,1);for(let k=0;k<30&&(asWd(x)==0||asWd(x)==6||twHol(x));k++)x=ckAddD(x,1);return x};
// 下一個要收盤的交易日怎麼稱呼（2026-12-11）：週五晚上、連假前不是「明天」。d＝資料日（最後一個收盤）
// 回傳 {d, w:'今天'|'明天'|'下一個交易日', lb:'12/14 週一', t:'下一個交易日 12/14 週一', tom:是不是明天}
function asTdNext(d){const x=asNextTd(d||TODAY),lb=`${asD(x)} 週${'日一二三四五六'[asWd(x)]}`,w=x==TODAY?'今天':x==ckAddD(TODAY,1)?'明天':'下一個交易日';return{d:x,w,lb,tom:w=='明天',t:`${w} ${lb}`}}
// 應該已經有收盤資料的交易日：平日 15:00 後是今天，否則是前一個交易日（國定假日無法判斷）
const asHour=()=>typeof AS_HOUR!='undefined'?AS_HOUR:new Date().getHours();// 測試時可以固定
function asExpTd(){const w=asWd(TODAY),h=asHour();return w>=1&&w<=5&&!twHol(TODAY)&&h>=15?TODAY:(w>=1&&w<=5?asPrevTd(TODAY):asPrevTd(asNextTd(TODAY)))}
function asDataStat(){const ex=asExpTd(),px=Object.entries(S.pxd||{}).filter(([c])=>(S.pxa||{})[c]).map(([,d])=>d).sort().pop()||'',ck=CK||{};
 const it=[['收盤價',px,1],['指標',ck.d||'',1],['法人',ck.dC||'',0],['融資',ck.dM||'',0]].map(([n,d,need])=>({n,d,need,ok:!!d&&d>=ex}));
 const final=it.filter(x=>x.need).every(x=>x.ok),w=asWd(TODAY),late=w>=1&&w<=5&&asHour()>=15&&px<TODAY;
 return{ex,it,final,late,rM:ck.rM||'',bW:(ck.bW||[]).slice(-1)[0]||'',dC:ck.dC||'',dM:ck.dM||'',d:ck.d||''}}
// 「暫定」：條件用到法人或融資，但那份資料比指標舊
const asProv=(t,D)=>(/投信|外資|法人/.test(t)&&D.dC<D.d)||(/融資/.test(t)&&D.dM<D.d);
function asTmr(){const D=asDataStat(),A=stAlerts(S),E=stExposure(S),act=[],near=[],watch=[],orders=[],H=typeof asHeatCap=='function'?asHeatCap(S):null;
 const qOf=T=>{const p=stPerf(S,T);return p&&p.q>0?p.q:0},pxOf=c=>num((S.px||{})[cU(c)]);
 // ① 要動作：收盤已觸發的出場規則、跌破停損
 for(const a of A){if(a.k!='exit'&&a.k!='stop')continue;const T=stThesis(S,a.th);if(!T)continue;const c=cU(T.code),px=pxOf(c),x=a.key?(exRules(stStrat(S,T.sid))||[]).find(z=>z.key==a.key):null,fr=a.k=='stop'?1:(x&&x.frac!=null?x.frac:1),q=Math.floor(qOf(T)*fr);
  // 跌破停損：今天（這個計畫日）已經寫了不照做 → 不列成下單，只在下面顯示「今天已決定不照做」
  const key=a.key||'stop',ak=a.k=='stop'&&typeof exAckOf=='function'?exAckOf(T,'stop'):null,dec=ak&&ak.k=='skip'&&ak.pd&&ak.pd==D.d&&(ak.vio||!T.df)?ak:null;
  act.push({a,T,c,q,px,key,fr,dec,amt:px!=null?q*px:null,due:a.due?1:0,lb:a.due?`不照做的期限 ${asD(T.df.by)} 到了${x?`（${x.lb}）`:''}`:a.k=='stop'?(a.sys?`系統性下跌：跌破均價停損 ${a.sys}`:`跌破${T.df?'最後防線':'停損'} ${T.stop}`):(x?x.lb+'成立':'出場條件成立'),why:(String(a.t).match(/（([^（）]*)）$/)||[])[1]||'',act:a.k=='stop'||a.due&&key=='stop'?'全部賣出':(x&&x.act)||'照規則處理',prov:x?asProv(x.cond,D):false});if(q>0&&fr>0&&!dec)orders.push({side:'賣',c,q,px,why:`${T.id} ${a.due?'不照做的期限到了':a.k=='stop'?(a.sys?'系統性下跌停損':'跌破停損'):(x&&x.lb)||'出場條件'}`,key:a.key||'stop',th:T.id,...(a.due?{due:1}:{})})}
 // ② 接近觸發：下一個交易日收盤碰到就會成立的價位（距現價 5% 內；畫面寫出是哪一天，週五晚上是下週一）
 for(const T of S.theses||[]){if(T.status!='hold')continue;const c=cU(T.code);for(const o of(typeof exTrig=='function'?exTrig(T):[])){if(o.hit||o.gap==null||Math.abs(o.gap)>5)continue;const fr=o.what=='論點停損價'?1:(typeof exFrac=='function'?exFrac(o.act||''):null),q=fr?Math.floor(qOf(T)*fr):null;near.push({T,c,o,q})}}
 near.sort((a,b)=>Math.abs(a.o.gap)-Math.abs(b.o.gap));
 // ③ 要注意：事件、資料公布日、重新評估日、大盤、虧損上限，以及其他提醒
 const d7=ckAddD(TODAY,7);for(const e of evMerge((S.events||[]).filter(evLive(S)))){if(e.done||!e.date||e.date<TODAY||e.date>d7)continue;watch.push({d:e.date,t:`${e.code?cU(e.code)+' '+nameOf(e.code)+' ':''}${e.type||'事件'}${e.note?'：'+String(e.note).slice(0,40):''}`})}
 {const m=+TODAY.slice(5,7),y=+TODAY.slice(0,4),dd=+TODAY.slice(8,10);if(dd>=6&&dd<=10)watch.push({d:`${y}-${String(m).padStart(2,'0')}-10`,t:`${m==1?12:m-1} 月營收公布期限（持股的營收條件會更新）`});
  for(const[md,n]of[['03-31','年報（第四季）'],['05-15','第一季財報'],['08-14','第二季財報'],['11-14','第三季財報']]){const x=`${y}-${md}`;if(x>=TODAY&&x<=d7)watch.push({d:x,t:n+'公布期限'})}}
 // 不照做的最後防線和期限（2027-01-01）；以前的不照做沒有填的，提醒補
 if(typeof dfOld=='function')for(const T of S.theses||[]){if(T.status!='hold')continue;const n=`${T.id} ${cU(T.code)} ${nameOf(T.code)}`;if(T.df){if(!dfDue(T))watch.push({t:`${n} 不照做中：收盤跌破 ${f2(num(T.stop))} 就賣，期限 ${asD(T.df.by)}`})}else{const x=dfOld(T);if(x)watch.push({a:{k:'dfold',th:T.id,key:x.key},t:`${n}「${x.lb||'出場條件'}」之前選了不照做，還沒有最後防線和期限`})}}
 for(const T of S.theses||[])if(T.status=='hold'&&T.reviewD&&T.reviewD<=d7)watch.push({d:T.reviewD,t:`${T.id} ${cU(T.code)} ${nameOf(T.code)} 重新評估日${T.reviewD<=TODAY?'（到了）':''}`});
 {const t=CK&&CK.mkt&&CK.mkt.taiex;if(t&&t.c&&t.hi250){const g=(t.c/t.hi250-1)*100,ids=(S.strategies||[]).filter(s=>/大盤|加權/.test(s.entry||'')&&/回檔|跌/.test(s.entry||'')).map(s=>s.id);if(g<=-10&&(ids.length||(S.theses||[]).some(T=>T.status=='hold')))watch.push({t:`大盤離 250 日高點 ${g.toFixed(1)}%${ids.length?`（${ids.join('、')} 的進場條件可能成立）`:''}`})}}
 if(H&&H.L){const u=H.L.used;if(u>=50)watch.push({t:`信貸虧損上限已用 ${u.toFixed(0)}%：${u>=150?'④ 被動也出':u>=100?'③ 主動全出':u>=75?'② 主動減半':'① 停止加碼'}`})}
 if(H&&H.over)watch.push({t:'壓力虧損超過剩下的虧損額度：先降風險再加碼'});
 for(const a of A)if(a.k!='exit'&&a.k!='stop')watch.push({a,t:a.t});
 // 期貨（F2）：轉倉卡放在「開盤要下的單」；其他（權益比例、目標、保證金公告、到期）放要注意
 let FT=null;try{FT=typeof futTmr=='function'?futTmr():null}catch(e){console.error(e)}if(FT)for(const w of FT.watch)watch.push({d:w.k=='mg'?w.d:undefined,t:w.t});
 // 還能買多少：壓力虧損剩餘、各候選最多幾股（風險、個股上限、主題上限、壓力虧損取最小）
 const room=H&&H.cap!=null&&H.tot!=null?H.cap-H.tot:null,cand=[];
 for(const T of S.theses||[]){if(T.status=='exit'||typeof dfNoAdd=='function'&&dfNoAdd(T))continue;const v=typeof ckVerdict=='function'?ckVerdict(T):null;if(!v||v.cls!='ok')continue;const c=cU(T.code),px=pxOf(c),st=stStrat(S,T.sid);if(px==null||!st)continue;
  const sc=typeof stStopCalc=='function'?stStopCalc(st,c,px):null,stop=num(T.status=='hold'?T.stop:null)??(sc&&sc.v!=null?sc.v:null);if(stop==null||stop>=px)continue;
  // 股數和評估、記交易共用 stBuyQty（2026-11-23：停損太近用預設停損算，受各種上限限制）
  const z=stBuyQty(S,c,st,px,stop,1);if(!z||z.q==null)continue;const rq=z.q0,mn=[z.by,z.q];
  const pr=(T.plan||[]).find(r=>!r.tid),bq=pr&&num(pr.pct)?Math.min(mn[1],Math.floor(rq*num(pr.pct)/100)):mn[1];cand.push({T,c,px,stop,q:mn[1],by:mn[0],v,bq,bn:pr?pr.n:null,warn:z.warn,rwarn:z.rwarn});if(mn[1]>0)orders.push({side:'買',c,q:mn[1],px,why:`${T.id} ${v.t.replace(/^✅\s*/,'')}（最多 ${mn[1]} 股，受限於${mn[0]}）`,th:T.id,buy:1})}
 return{D,act,near,watch,orders,room,cand,H,FT}}
// 計畫和實際對帳：資料定案時存當天的清單（只存代號、買賣、股數），隔天比對實際交易
// 2026-12-25：清單長期保留（原本只留 30 個交易日，不夠看一季）；畫面上的提醒照舊只看最近 TMR_N 份
const TMR_N=30;
function asTmrLog(R){if(!R.D.final)return;const d=R.D.d;S.tmrLog=S.tmrLog||[];if(S.tmrLog.some(x=>x.d==d))return;
 S.tmrLog.unshift({d,it:R.orders.map(o=>{const T=o.th?stThesis(S,o.th):null,st=T?num(T.stop):null;return{c:o.c,s:o.side,q:o.q,th:o.th||'',k:o.key||'',b:o.buy?1:0,...(st!=null&&!o.buy?{st}:{}),...(o.due?{du:1}:{})}})});try{save()}catch(e){}}
// 這份計畫（資料日 d）之後，這條規則有沒有寫過決定：對帳和「該賣沒賣」共用（停損看決定的計畫日 pd）
const asTmrDec=(T,k,d,ks)=>(T.exLog||[]).some(z=>(z.key==k||z.df&&(z.df.keys||[]).includes(k)||(z.ks||[]).includes(k))&&ks.includes(z.k)&&(z.pd||z.d)>=d);   // 一次不照做可以涵蓋好幾條同時成立的停損
function asTmrCheck(){const L=(S.tmrLog||[]).filter(x=>x.d<asExpTd()&&x.it.length).slice(0,1)[0];if(!L)return null;const nx=asNextTd(L.d);let done=0,dec=0,miss=[];
 for(const o of L.it){const tr=(S.trades||[]).some(x=>cU(x.n)==o.c&&x.dt>L.d&&x.dt<=nx&&(o.s=='賣'?x.k=='sell':x.k=='buy'));const T=o.th?stThesis(S,o.th):null,ak=T&&o.k&&o.k!='stop'&&!o.du?(T.exAck||{})[o.k]:null;
  if(tr)done++;else if((ak&&(ak.k=='skip'||ak.k=='na'))||(T&&!o.b&&asTmrDec(T,o.k||'stop',L.d,['skip','na'])))dec++;else if(!o.b)miss.push(o)}
 const sells=L.it.filter(o=>!o.b).length;return{d:L.d,nx,n:L.it.length,sells,done,dec,miss}}
// 該賣沒賣、也沒寫原因（2026-11-23）：看最近 30 份計畫，一直列到處理為止。
// 處理＝之後有賣出這檔、論點已出場，或這條規則之後寫了決定（不照做／不適用；停損看決定的計畫日 pd）
function asTmrMiss(){const ex=asExpTd(),out={};
 for(const L of(S.tmrLog||[]).slice(0,TMR_N).filter(x=>x.d<ex&&x.it.length)){const nx=asNextTd(L.d);if(nx>TODAY)continue;
  for(const o of L.it){if(o.b||o.s!='賣')continue;const T=o.th?stThesis(S,o.th):null;if(!T||T.status=='exit')continue;
   if((S.trades||[]).some(x=>cU(x.n)==o.c&&x.k=='sell'&&x.dt>L.d))continue;const k=o.k||'stop';
   if(asTmrDec(T,k,L.d,['skip','na','sell']))continue;
   if(k!='stop'&&!o.du){const ak=(T.exAck||{})[k];if(ak&&(typeof ak=='string'||ak.k=='skip'||ak.k=='na'))continue}
   const id=T.id+'|'+k,m=out[id]||(out[id]={T,c:o.c,k,first:L.d,last:L.d,n:0,occ:[]});m.n++;m.occ.push({d:L.d,o});if(L.d<m.first)m.first=L.d;if(L.d>m.last)m.last=L.d}}
 // 計畫之後停損改過（2026-12-22）：每一次沒賣的那天，收盤都沒跌破現在的停損價（或現在的停損價比當時低）→ 顯示改了什麼、可以一鍵確認
 for(const m of Object.values(out)){if(m.k!='stop'||m.occ.some(x=>x.o.du))continue;const cs=num(m.T.stop);if(cs==null)continue;
  const lg=(S.thLog||[]).filter(z=>z.id==m.T.id&&z.f=='stop'&&String(z.at).slice(0,10)>=m.first);
  const chk=x=>{const pc=typeof PXH!='undefined'&&PXH[x.d]?num(PXH[x.d][m.c]):null,ps=x.o.st!=null?num(x.o.st):null;return{pc,ps,ok:(pc!=null&&pc>cs)||(pc==null&&ps!=null&&cs<ps)}};
  const R=m.occ.map(chk);if(!R.length||!R.every(x=>x.ok))continue;const f=R[m.occ.findIndex(x=>x.d==m.first)]||R[0];
  m.ls={from:f.ps??(lg.length?num(lg[0].o):null),to:cs,pc:f.pc,at:lg.length?String(lg[lg.length-1].at).slice(0,10):''}}
 return Object.values(out).sort((a,b)=>a.first<b.first?-1:1)}
// 計畫之後放寬了停損、收盤也沒跌破新的停損：一鍵記成「不照做：放寬停損」，提醒就不再出現（紀錄留著給季復盤）
window.asMissAck=(id,d)=>{const m=asTmrMiss().find(z=>z.T.id==id&&z.k=='stop');if(!m||!m.ls)return;const x=m.ls;
 const n=`${asD(d)}${m.n>1?` 起 ${m.n} 次`:''}收盤${x.pc!=null?' '+x.pc+' ':''}跌破當時的停損${x.from!=null?' '+x.from:''}，沒有賣；之後停損改成 ${x.to}${x.at?`（${asD(x.at)}）`:''}。放寬停損，一鍵確認`;
 exMark(m.T,'stop','skip',n,TODAY,m.last);
 // 停損已經放寬的，期限照預設補上（2027-01-01）
 if(!m.T.df&&typeof dfBy=='function'&&x.from!=null&&dfPx(m.T)!=null&&dfPx(m.T)<=x.from){const by=dfBy(m.T).d,L=m.T.exLog[m.T.exLog.length-1];m.T.df={d:TODAY,by,keys:['stop'],from:x.from,s0:num(m.T.stop),n,sid:m.T.sid,aid:''};m.T.dfL=num(m.T.stop);L.df={px:num(m.T.stop),by,keys:['stop']}}
 save();if(typeof asCalc=='function')asCalc();toast('已記成不照做：放寬停損')};
const asAlBtns=a=>{const m=asAlRow(a).match(/<button[\s\S]*<\/button>/);return m?' '+m[0]:''};
// 自動資料過期警示：資料比應該要到的交易日舊（當天 19:00 前只看前一個交易日，因為當天的資料可能還在路上）
function asStaleHtml(){const D=asDataStat(),ex=D.ex,ds=[D.it[0].d,D.d].filter(Boolean).sort(),old=ds[0]||'';if(!old)return'';
 const due=ex<TODAY||asHour()>=19;if(!(old<ex&&due))return'';
 return`<div class=stale>⚠️ 自動資料停在 <b>${asD(old)}</b>（應該要有 ${asD(ex)}）：均線、本益比、法人、觸發價和問 AI 的數字都是舊的。通常是 GitHub 排程延誤，「資料補跑」會自動補上；急用可以先手動填現價。</div>`}
// 策略規則的停損（例如均價 −20%）和論點填的停損價是兩條，分開提醒（2026-12-31）：策略那條寫出策略編號，並附上填的停損價。
// 只改顯示，什麼時候提醒不變；不是停損類的規則、沒有填停損價、或就是填的那一條，回傳 null
function asStopTwo(T,key){const v=num(T&&T.stop);if(v==null||!key||key=='stop')return null;const x=(exRules(stStrat(S,T.sid))||[]).find(z=>z.key==key);return x&&/停損/.test(x.lb)?{sid:T.sid,t:`${T.df?'最後防線':'你填的停損價'}是 ${f2(v)}`}:null}
// 明天要做的事（2026-11-23 改版）：要動作和下單合成「開盤要下的單」，一筆一張卡；沒照做的提醒放最上面；要注意、還能買多少收成一行
function asTmrHtml(){const R=asTmr();asTmrLog(R);const D=R.D,cm=asTmrCheck(),miss=asTmrMiss(),money=v=>v==null?'':`約 ${W2(v)} 萬`,nm=c=>`${esc(c)} ${esc(nameOf(c))}`;
 const allOk=D.it.every(x=>x.ok)&&D.final&&!D.late;
 const st=allOk?`<div class=tmd>${ic('tick')}資料 ${asD(D.d)}<span class=h>｜月營收 ${esc(D.rM)}｜股權分散 ${D.bW?asD(D.bW):'—'} 週</span></div>`
  :`<div class=tmst>${D.it.map(x=>`<span class="${x.ok?'ok':x.need?'wn':'h'}">${x.n} ${x.ok?'✓':'⏳'} ${x.d?asD(x.d):'—'}</span>`).join('')}<span class=h>月營收 ${esc(D.rM)}｜股權分散 ${D.bW?asD(D.bW):'—'} 週</span></div>${D.late?'<div class=wn>今天的資料還沒到，或今天休市；下面是用上一個交易日算的。</div>':D.final?'':`<div class=wn>檢核資料還是 ${asD(D.d)}：均線、法人類的判斷是<b>暫定</b>，資料到了會再變。</div>`}`;
 const dec=(T,k,lab)=>`<button onclick="exDecide('${T.id}','${k}','sell')">${lab||'記賣出'}</button>`;
 const see=c=>`<button onclick="asStock('${c}','a')">看個股</button>`;
 // ① 沒照做、也沒寫原因（處理之前一直列在最上面）
 const ms=miss.length?`<div class=tmmiss>${miss.map(m=>`<div class=tmmr><div>${ic('triangle-exclamation-point')}<b>${nm(m.c)}</b> ${asSid(m.T)}：${m.ls?`${asD(m.first)}${m.n>1?` 起 ${m.n} 次`:''}收盤${m.ls.pc!=null?' '+m.ls.pc+' ':''}跌破當時的停損${m.ls.from!=null?' '+m.ls.from:''}，沒有賣；之後停損改成 <b>${m.ls.to}</b>${m.ls.at?`（${asD(m.ls.at)}）`:''}，還沒確認`:`${asD(m.first)} 起該賣沒賣，也沒寫原因${m.n>1?`（${m.n} 次）`:''}`}</div><div class=bt>${m.ls?`<button class=pri onclick="asMissAck('${m.T.id}','${m.first}')">確認（記成不照做：放寬停損）</button>`:dec(m.T,m.k)}<button onclick="exDecide('${m.T.id}','${m.k}','skip')">${m.ls?'自己寫原因':'補寫原因'}</button></div></div>`).join('')}</div>`:'';
 // ② 開盤要下的單：賣（照規則）、要自己判斷、買
 const sells=R.act.filter(x=>!x.dec&&x.q>0&&x.fr>0),judge=R.act.filter(x=>!x.dec&&!(x.q>0&&x.fr>0)),done=R.act.filter(x=>x.dec),buys=R.cand.filter(x=>x.q>0);
 const two=x=>asStopTwo(x.T,x.key);
 // 不照做：最後防線還能改才有「不照做…」；不能再改的只剩賣，或寫原因（記成沒有照規則）
 const skB=x=>{const lk=x.a.k=='stop'&&typeof dfLock=='function'?dfLock(x.T):'';return x.due?`<button onclick="dfOpen('${x.T.id}','${x.key}','','ext')">延長…</button>`:!lk?`<button onclick="exDecide('${x.T.id}','${x.key}','skip')">不照做…</button>`:`<button onclick="dfVio('${x.T.id}','${x.key}')">還是沒賣…</button>`};
 const skT=x=>{const lk=x.a.k=='stop'&&typeof dfLock=='function'?dfLock(x.T):'';return lk?`<div class=r3>${esc(lk)}</div>`:''};
 const sCard=x=>`<div class=tmc><div class=r1><span><span class="sd sd-s">賣</span>${nm(x.c)} ${asSid(x.T)}${x.prov?' <span class=wn>暫定</span>':''}</span><span>${x.q.toLocaleString()} 股</span></div>
  <div class=r2><span>${two(x)?esc(two(x).sid)+' ':''}${esc(x.lb)}${x.fr<1?` → ${esc(x.act)}`:''}${x.px!=null?`・參考價 ${f2(x.px)}`:''}</span><span>${money(x.amt)}</span></div>${x.why?`<div class=r3>${esc(x.why)}</div>`:''}${two(x)?`<div class=r3>${esc(two(x).t)}</div>`:''}${skT(x)}${typeof exSysHtml=='function'?exSysHtml(x.T):''}
  <div class=bt>${dec(x.T,x.key)}${skB(x)}${see(x.c)}</div></div>`;
 const jCard=x=>`<div class=tmc><div class=r1><span><span class="sd sd-j">要自己判斷</span>${nm(x.c)} ${asSid(x.T)}${x.prov?' <span class=wn>暫定</span>':''}</span></div>
  <div class=r2><span>${esc(x.lb)} → ${esc(x.act)}</span></div>${x.why?`<div class=r3>${esc(x.why)}</div>`:''}${typeof exSysHtml=='function'?exSysHtml(x.T):''}
  <div class=bt>${dec(x.T,x.key,'賣出…')}${x.due?skB(x):`<button onclick="exDecide('${x.T.id}','${x.key}','skip','keep')">續抱…</button>`}${see(x.c)}</div></div>`;
 const bCard=x=>`<div class=tmc><div class=r1><span><span class="sd sd-b">買</span>${nm(x.c)} ${asSid(x.T)}</span><span>最多 ${x.q.toLocaleString()} 股</span></div>
  <div class=r2><span>受限於${esc(x.by)}・停損 ${f2(x.stop)}・參考價 ${f2(x.px)}</span><span>${money(x.q*x.px)}</span></div>
  <div class=bt>${x.bq>0?`<button class=pri onclick="asTradeOpen({k:'buy',c:'${x.c}',ac:'a',q:${x.bq}})">記買進${x.bn?`（第 ${x.bn} 批 ${x.bq.toLocaleString()} 股）`:`（${x.bq.toLocaleString()} 股）`}</button>`:''}${see(x.c)}</div></div>`;
 const rolls=R.FT?R.FT.cards:[],rCard=x=>`<div class=tmc><div class=r1><span><span class="sd sd-j">轉倉</span>${esc((FUT_P[x.prod]||{}).n||x.prod)} ${esc(futYm(x.ym))} → ${esc(futYm(x.ym2))}${x.side<0?'（空）':''}</span><span>${x.q} 口</span></div>
  <div class=r2><span>${x.today?'今天結算（13:30 收盤前轉完）':`${esc(x.exp)} 結算（還有 ${x.td} 個交易日）`}${x.spr!=null?`・${asD(x.sprD)} 結算價差 ${x.spr>0?'+':''}${x.spr}`:''}</span></div>
  <div class=bt><button class=pri onclick='futTr("roll",${esc(JSON.stringify({ym:x.ym,ym2:x.ym2,q:x.q,prod:x.prod,side:x.side,spr:x.spr}))})'>記轉倉</button></div></div>`;
 const nO=sells.length+judge.length+buys.length+rolls.length,sumS=sells.reduce((a,x)=>a+(x.amt||0),0);
 const ord=nO||done.length?`<div class=tmsh id=tmO>開盤要下的單 <span>${nO}</span>${sells.length&&sumS?`<em>合計賣出 ${money(sumS)}</em>`:''}</div>${sells.map(sCard).join('')}${judge.map(jCard).join('')}${rolls.map(rCard).join('')}${buys.map(bCard).join('')}
  ${done.map(x=>`<div class=tmdone>${ic('circle-pause')}今天已決定不照做：<b>${nm(x.c)}</b> ${esc(x.lb)}（${esc(x.dec.n)}） <button class=lk onclick="exUndo('${x.T.id}','stop')">撤銷</button></div>`).join('')}`:'';
 // ③ 接近觸發：全部列出，按距離排序
 const nl=x=>{const z=/論點停損價/.test(x.o.what)?null:asStopTwo(x.T,x.o.key),w=`${esc(x.T.df?x.o.what.replace('論點停損價','最後防線'):x.o.what)} ${x.o.ap?'約 ':''}${f2(x.o.px)}`;return z?`${esc(z.sid)} 停損：${w}（${esc(z.t)}）`:w};
 const nr=R.near.length?`<div class=tmsh id=tmN>接近觸發 <span>${R.near.length}</span><em>${asTdNext(D.d).t}收盤碰到就成立</em></div>${R.near.map(x=>`<div class=tmn><b>${nm(x.c)} ${asSid(x.T)}</b><span class=tg>距 ${x.o.gap>=0?'+':''}${x.o.gap.toFixed(1)}%</span>
  <span class=h>${nl(x)}</span><span class=h>${esc(x.o.act||'照規則')}${x.q?` ${x.q.toLocaleString()} 股`:''}</span>${x.o.key?`<div class=bt>${dec(x.T,x.o.key,'盤中已賣：記賣出')}</div>`:''}</div>`).join('')}`:'';
 // ④ 要注意、還能買多少：收起來，只顯示一行摘要
 const wt=R.watch.length?`<details class=tmx id=tmW><summary><b>要注意</b> <span class=h>${R.watch.length}｜${esc(String(R.watch[0].t).slice(0,22))}${String(R.watch[0].t).length>22||R.watch.length>1?'…':''}</span></summary>${R.watch.map(x=>`<div class=tmr>${x.d?asD(x.d)+' ':''}${esc(x.t)}${x.a?asAlBtns(x.a):''}</div>`).join('')}</details>`:'';
 const cap=(R.FT&&R.FT.line?`<div class=tmcap>${esc(R.FT.line)}</div>`:'')+(!(S.theses||[]).some(T=>T.status!='exit')?'':`<div class=tmcap>還能買：壓力虧損剩 ${R.room!=null?`<b>${W2(R.room)} 萬</b>`:'—（先在結算填現金）'}${buys.length?`｜可以買 ${buys.length} 檔（上面「買」）`:'｜沒有可以買的論點'}</div>`);
 const ck=cm?`<div class=tmplan>${ic('clipboard-list')}${asD(cm.d)} 的計畫（${asD(cm.nx)} 執行）：${cm.n} 項，照做 ${cm.done}${cm.dec?`、有寫決定 ${cm.dec}`:''}${cm.miss.length?`、沒做 ${cm.miss.length}${cm.miss.some(o=>miss.some(m=>m.T.id==o.th&&m.k==(o.k||'stop')))?'（列在最上面）':''}`:''}</div>`:'';
 const chip=(n,t,cl,id)=>n?`<button class="tmchip ${cl}" onclick="const e=document.getElementById('${id}');if(e){if(e.tagName=='DETAILS')e.open=true;e.scrollIntoView({behavior:'smooth',block:'center'})}">${t} ${n}</button>`:'';
 const none=!nO&&!R.near.length&&!R.watch.length&&!miss.length;
 const chips=none?'':`<div class=tmchips>${chip(nO,'下單','tc-o','tmO')}${chip(R.near.length,'接近','tc-n','tmN')}${chip(R.watch.length,'注意','tc-w','tmW')}</div>`;
 const body=`${st}${typeof bsWarn=='function'?bsWarn():''}${typeof tokWarn=='function'?tokWarn():''}${chips}${ms}${none?`<div class=tmnone>${ic('tick')}明天沒有要下的單</div>`:''}${!nO&&!none&&!done.length?`<div class=tmnone>${ic('tick')}明天沒有要下的單</div>`:''}${ord}${nr}${wt}${cap}${ck}
 <div class=asbtn style="margin-top:8px"><button class=aiq onclick="aiOpen({q:'pre'})">🤖 盤前問 AI</button></div>`;
 const sum=none?'明天沒有要做的事':[miss.length?`沒照做 ${miss.length}`:'',nO?`下單 ${nO}`:'',R.near.length?`接近 ${R.near.length}`:'',R.watch.length?`注意 ${R.watch.length}`:''].filter(Boolean).join('｜');
 return`<div class="stal tmbox">${fold('tmr',`📅 明天要做的事${(()=>{const N=asTdNext(D.d);return N.tom?'':` <span class=h>（${N.w=='今天'?'今天收盤':'下一個交易日'} ${N.lb}）</span>`})()}${D.final?'':' <span class=wn>暫定</span>'}`,sum,body)}</div>`}
