// ================= 先看公司（不套策略，2026-12-25）=================
// 「🔍 評估」的另一種看法：只列 App 已經有的數字（估值、成長、賺錢能力、現金、籌碼、價格位置），和同族群、和自己的過去比，
// 不判斷可不可以買；公司靠什麼賺錢、為什麼便宜或貴，用「🤖 問 AI」查（q:'co'）。
// 看完可以：加入觀察（不套策略），或建成「不歸類」的規劃（自己填停損和重新評估日；股數照不歸類的每筆風險與個股、族群、壓力虧損上限算，績效不算進策略）。
// 問題的順序和依據（研究證據強弱）寫在 CO_Q；問 AI 的文字由 aaCoText 組成。
// 依賴 check.js（CK、ckM）、prices.js（GRPP、IND、grpLoad）、strategy-engine.js（stBuyQty、stExposure）、eval.js（EV、evRender、evPx）、watch.js（WL_X）
const CO_MIN=5,CO_TOP=6;   // 同族群少於 5 檔有資料就不比；列成交值最大的 6 檔
const coMed=a=>{const L=a.filter(v=>v!=null&&isFinite(v)).sort((x,y)=>x-y),n=L.length;return n>=CO_MIN?{v:n%2?L[(n-1)/2]:(L[n/2-1]+L[n/2])/2,n}:null};
const coAvg=a=>{const L=(a||[]).filter(v=>v!=null);return L.length?L.reduce((x,y)=>x+y,0)/L.length:null},coLast=a=>a&&a.length?a[a.length-1]:null;
// 金融業沒有毛利率，月營收、現金流起伏大，不拿來提醒；ETF 沒有公司財報
const coFin=c=>/金融|保險|證券/.test((typeof IND!='undefined'&&IND[c])||'')||typeof grpPrimOf=='function'&&grpPrimOf(c)=='金融',coEtf=c=>/^00/.test(c);
const coQn=k=>{const[a,b]=String(k).split('-').map(Number);return a*10+b};
const coYi=v=>Math.abs(v)<1e5?`${R(v/10)} 萬元`:`${f1(v/1e5)} 億元`,coLots=v=>`${v>0?'+':''}${R(v)} 張`;
// 同族群：族群分類的主要主題，沒有就用產業別；不含自己
function coPeer(c){c=cU(c);if(!CK||!CK.s)return null;const t=GRPP&&GRPP.prim[c],th=t&&GRPP.th[t]||'',ind=(typeof IND!='undefined'&&IND[c])||'',n=th||ind;if(!n)return null;
 const L=Object.keys(CK.s).filter(x=>x!=c&&/^[1-9]\d{3}$/.test(x)&&(th?GRPP.prim[x]==t:IND[x]==ind)),at=k=>CK.f.indexOf(k),col=(k,f)=>{const i=at(k);return i<0?null:coMed(L.map(x=>{const v=CK.s[x][i];return v==null?null:f?f(v):v}))};
 // 同族群成交值最大的幾檔：給人和 AI 挑同業用，數字直接用 App 的，不用 AI 再查
 const iv=at('av20'),ic=at('c'),g=(x,k)=>CK.s[x][at(k)]??null,top=L.map(x=>({c:x,v:(CK.s[x][iv]||0)*(CK.s[x][ic]||0)})).filter(o=>o.v>0).sort((a,b)=>b.v-a.v).slice(0,CO_TOP).map(o=>({c:o.c,pe:g(o.c,'pe'),pb:g(o.c,'pb'),gm:coLast(g(o.c,'gm')),rev:coAvg((g(o.c,'ry')||[]).slice(-3))}));
 return{n,cnt:L.length,top,pe:col('pe',v=>v>0?v:null),pb:col('pb'),gm:col('gm',coLast),debt:col('debt'),rev:col('ry',v=>coAvg(v.slice(-3)))}}
// 一檔的數字：[{g:'估值',L:[{t:'本益比',v:'20 倍',n:['同族群中位數…']}]}]；沒有資料的寫「沒有資料」，不推算
function coData(c){c=cU(c);const m=typeof ckM=='function'?ckM(c):null,fin=coFin(c);if(!m||coEtf(c))return null;const P=coPeer(c)||{},G=[],W=[],add=(g,L)=>{L=L.filter(Boolean);if(L.length)G.push({g,L})};
 const pn=(x,f)=>x?`同族群中位數 ${f(x.v)}（${x.n} 檔）`:'',row=(t,v,...n)=>({t,v,n:n.filter(Boolean)}),mo=(n,i)=>{const s=ymAdd(CK.rM,-(m.rLag||0)-(n-1-i));return+s.slice(5)+' 月'};
 add('估值',[m.pe!=null?row('本益比',`${f1(m.pe)} 倍`,pn(P.pe,v=>f1(v)+' 倍'),m.peMed5!=null?`自己近 5 年中位數 ${f1(m.peMed5)}${m.peHi5!=null?`、上緣 ${f1(m.peHi5)}（八成的月份比這低）`:''}`:''):row('本益比','沒有資料','近 4 季虧損或還沒有財報時沒有本益比',pn(P.pe,v=>f1(v)+' 倍')),
  m.pb!=null?row('股價淨值比',`${f2(m.pb)} 倍`,pn(P.pb,v=>f2(v)+' 倍'),m.pbPct10!=null?`${m.live?ckMD(CK.d)+' 時':''}${m.pbPct10<=0.005?'近 10 年最低的一帶':`比近 10 年 ${Math.round(m.pbPct10*100)}% 的月份高`}`:''):null,
  m.dps3!=null&&m.c?row('現金股利',`近 3 年平均 ${f2(m.dps3)} 元`,`換算殖利率 ${f1(m.dps3/m.c*100)}%`,m.pay3!=null?`配息率 ${f1(m.pay3)}%`:''):null]);
 {const r=m.ry||[],q=m.epsQ||[],q0=coLast(q),q4=q.length>=5?q[q.length-5]:null,yq=q0!=null&&q4>0?(q0/q4-1)*100:null,ql=m.eqK?ckQL(m.eqK):'最近一季',qx=m.eqK?ckFinExp():null,rl=r.map((v,i)=>v==null?'':`${mo(r.length,i)} ${pc(v)}`).filter(Boolean).slice(-6);
  add('成長',[rl.length?row('月營收年增',rl[rl.length-1],coAvg(r.slice(-3))!=null?`近 3 個月平均 ${pc(coAvg(r.slice(-3)))}`:'',P.rev?`同族群近 3 個月平均的中位數 ${pc(P.rev.v)}（${P.rev.n} 檔）`:'',rl.length>1?`之前：${rl.slice(0,-1).join('、')}`:'',fin?'金融業的月營收起伏大，只能參考':''):row('月營收年增','沒有資料'),
   q0!=null?row('單季 EPS',`${ql} ${f2(q0)} 元`,q4!=null?`去年同季 ${f2(q4)} 元${yq!=null?`（${pc(yq)}）`:''}`:''):null,
   m.eps4!=null||m.epsY?row('近 4 季 EPS',m.eps4!=null?`${f2(m.eps4)} 元`:'沒有資料',m.epsY?`近 3 個年度 ${m.epsY.map(f2).join(' → ')} 元`:''):null]);
  // 財報比應有的季別舊（例如金融業較晚抓到）：寫清楚，也請 AI 去查
  if(qx&&coQn(m.eqK)<coQn(qx))W.push(`EPS 資料停在 ${ckQL(m.eqK)}（應有 ${ckQL(qx)}），最新一季要另外查`);
  if(m.eps4!=null&&m.eps4<0)W.push('近 4 季合計虧損');if(q0!=null&&q4!=null&&q0<q4)W.push(`${ql} EPS 比去年同季少（${f2(q4)} → ${f2(q0)}）`);
  const v=r.filter(x=>x!=null);if(v.length>=4&&!fin){const a=v.slice(-4);if(a[1]<a[0]&&a[2]<a[1]&&a[3]<a[2])W.push(`月營收年增率連 3 個月變小（${a.map(pc).join(' → ')}）`)}}
 if(!fin){const g=m.gm||[];add('賺錢能力',[g.length&&coLast(g)!=null?row('毛利率',`${f1(coLast(g))}%`,pn(P.gm,v=>f1(v)+'%'),ckGmTxt(m,g)):row('毛利率','沒有資料')]);
  const a=g.slice(-3);if(a.length==3&&a.every(x=>x!=null)&&a[1]<a[0]&&a[2]<a[1])W.push(`毛利率連 2 季下降（${a.map(x=>x+'%').join(' → ')}）`)}
 add('現金與負債',[m.fcf!=null&&!fin?row('自由現金流',`近 4 季 ${coYi(m.fcf)}`,'營業現金流加投資現金流'):null,m.debt!=null?row('負債占資產',`${f1(m.debt)}%`,pn(P.debt,v=>f1(v)+'%')):null]);
 {const s=a=>(a||[]).filter(v=>v!=null),fi=s(m.fi),it=s(m.it),b=s(m.bh),k=s(m.mg),sum=a=>a.reduce((x,y)=>x+y,0);
  add('籌碼',[fi.length?row('外資',`近 ${fi.length} 日 ${coLots(sum(fi))}`,m.av20?`20 日均量 ${R(m.av20)} 張`:''):null,it.length?row('投信',`近 ${it.length} 日 ${coLots(sum(it))}`):null,k.length>1&&k[k.length-1]?row('融資餘額',`${R(k[0])} 張`,`比 ${k.length>2?20:10} 日前 ${pc((k[0]/k[k.length-1]-1)*100)}`):null,b.length>1?row('千張大戶',`${f1(coLast(b))}%`,`近 ${b.length} 週 ${b.map(v=>f1(v)+'%').join(' → ')}`):null])}
 const dv=x=>x?pc((m.c/x-1)*100):'—';add('價格位置',[row('離 250 日高點',dv(m.hi250),m.lo250?`離 250 日低點 ${dv(m.lo250)}`:''),m.m60?row('離季線',dv(m.m60),m.m120?`離半年線 ${dv(m.m120)}`:'',m.m20?`離月線 ${dv(m.m20)}`:'',m.rsi!=null?`RSI ${f1(m.rsi)}`:''):null]);
 if(m.pe!=null&&m.peHi5!=null&&m.pe>m.peHi5)W.push(`本益比（用近 4 季獲利算）高於自己近 5 年上緣：${f1(m.pe)}／${f1(m.peHi5)} 倍`);
 // 近 4 季 EPS 應該和「股價 ÷ 本益比」差不多；差很多多半是配股、分割後還沒換算好，或公司有特別的調整
 if(m.pe>0&&m.c>0&&m.eps4!=null){const w=m.c/m.pe,d=Math.abs(m.eps4-w);if(d>0.5&&d>0.25*Math.max(Math.abs(m.eps4),w))W.push(`近 4 季 EPS ${f2(m.eps4)} 元，和用本益比反推的 ${f2(w)} 元對不上（差 25% 以上）：可能是配股、減資還沒換算好，或交易所用的獲利不同；用之前先查財報`)}
 if(m.jp)W.push(`${ckMD(m.jp[0])} 單日漲跌 ${pc(m.jp[1])}：可能是除權、分割或減資，和過去比的價格數字先不要用`);
 if(m.rLag)W.push(`${+CK.rM.slice(5)} 月營收還沒公布`);
 return{m,G,W,fin,peer:P.n||'',cnt:P.cnt||0,top:P.top||[]}}
// 我的部位：只有占比，不放股數、金額
function coMine(c){c=cU(c);const E=stExposure(S);if(!(E.tot>0))return null;const g0=stGrpOf(S,c)[0],g=g0=='未分類'?'':g0,same=[...new Set(holdings(S).filter(h=>h.ac=='a'&&h.q>0&&cU(h.n)!=c&&g&&stGrpOf(S,h.n).includes(g)).map(h=>cU(h.n)))];
 return{own:(E.by[c]||0)/E.tot*100,g,gp:g?(E.grp[g]||0)/E.tot*100:0,gc:g?stCapGroup(S,g):null,cap:stCapStock(S,c),same}}

// 這檔在觀察名單的哪一筆：先找不套策略的（AI 查到的草稿存在那筆）；同一檔可能另外有用策略追蹤的
const coW=c=>wlAll().find(x=>x.c==c&&x.sid==WL_X)||null;

// ---------- 畫面
// 族群分類沒載入過就載入一次（只有這裡要和同族群比時才需要）
let CO_LD=0;
function coLoad(){if(GRPP||CO_LD||typeof grpLoad!='function')return;CO_LD=1;grpLoad().catch(()=>{}).then(()=>{CO_LD=0;const op=$('asOv')&&$('asOv').style.display=='flex';if(op&&GRPP&&EV.mode=='stock'&&EV.view=='co'&&EV.codes.length&&document.querySelector('#asOvB .cobox')&&!($('evIn')||{}).value){const b=$('asOvB'),y=b.scrollTop;evRender();b.scrollTop=y}else if(op&&GRPP&&$('aiAsk')&&AA.q=='co')aaRender()})}
function coCard(c){c=cU(c);const etf=coEtf(c),D=coData(c),px=typeof pxNow=='function'?pxNow(c):null,T0=asThesisOf(S,c),M=coMine(c),w=coW(c),ws=wlAll().filter(x=>x.c==c&&x.sid!=WL_X).map(x=>x.sid),held=holdings(S).some(h=>h.ac=='a'&&h.q>0&&cU(h.n)==c);
 const hd=`<b>${esc(c)} ${esc(nameOf(c))}</b> <button class=lk onclick="grpAsk('${c}')" title="所屬主題：族群上限、主題占比用">🏷 ${esc(stGrpOf(S,c)[0])}</button>${T0?` <span class="thc on">已有 ${esc(T0.id)}（${esc(stSidN(T0))}）</span>`:''}${px?`<div>現價 <b>${f2(px.v)}</b> <span class=h>${px.d?ckMD(px.d)+' ':''}${px.auto?'收盤':'自己填的'}</span></div>`:''}`;
 const btn=`<div class=asbtn>${etf?'':`<button class=pri onclick="coAsk('${c}')">🤖 問 AI：查這家公司</button>`}${w?`<button onclick="wlDel('${c}','${w.sid}')">👀 觀察中（移除）</button>`:`<button onclick="wlAdd('${c}','${WL_X}','self')">👀 加入觀察</button>`}${T0||held||evNS()?'':`<button onclick="coPlan('${c}')">📋 建成規劃（不歸類）</button>`}</div>${ws.length?`<div class=h>也用 ${esc(ws.join('、'))} 觀察中（在觀察名單管理）</div>`:''}`;
 const flag=D&&D.W.length?`<div class=sub>要留意的數字${tipI('只列事實，不是買賣判斷。沒有列出來不代表沒有問題：增資、質押、訴訟、一次性因素 App 都看不到，要問 AI 查。','要留意的數字')}</div>${D.W.map(t=>`<div class=wn>⚠️ ${esc(t)}</div>`).join('')}`:'';
 const body=!D?`<div class=wn>${etf?'這是 ETF，沒有公司財報；先看公司只適用個股。':!CK?'檢核資料還沒讀到（讀取中，或現在離線）；讀到後會自動顯示。':'不在檢核資料裡，App 沒有這檔的數字；可以直接問 AI。'}</div>`:`${D.G.map(g=>`<div class=sub>${esc(g.g)}</div>${g.L.map(r=>`<div class=tmr>${esc(r.t)} <b>${esc(r.v)}</b>${r.n.length?`<div class=h>${r.n.map(esc).join('｜')}</div>`:''}</div>`).join('')}`).join('')}
  ${D.top.length?`<details><summary>同族群成交值最大的 ${D.top.length} 檔</summary><div style="overflow-x:auto"><table><thead><tr><th style="text-align:left">股票</th><th>本益比</th><th>股價淨值比</th>${D.fin?'':'<th>毛利率</th><th>營收年增</th>'}</tr></thead><tbody>${D.top.map(o=>`<tr><td style="text-align:left">${esc(o.c+' '+nameOf(o.c))}</td><td>${f1(o.pe)}</td><td>${f2(o.pb)}</td>${D.fin?'':`<td>${o.gm==null?'—':f1(o.gm)+'%'}</td><td>${o.rev==null?'—':pc(o.rev)}</td>`}</tr>`).join('')}</tbody></table></div><div class=h>營收年增是近 3 個月平均。只照成交值排，生意不一定像，要自己挑。</div></details>`:''}
  <div class=h>${D.peer?`同族群＝「${esc(D.peer)}」${D.cnt} 檔（不含自己）。`:''}指標是 ${esc(asD(CK.d))} 的檢核資料${D.m.live?'，本益比、股價淨值比和價格位置已換成現價':''}。</div>`;
 const mine=M?`<div class=sub>和我手上的重疊</div><div class=tmr>${M.own>0?`這檔占主動 ${M.own.toFixed(1)}%（上限 ${M.cap}%）`:''}${M.own>0&&M.g?'；':''}${M.g?`「${esc(M.g)}」占主動 ${M.gp.toFixed(1)}%（上限 ${M.gc}%）`:M.own>0?'':'這檔還沒有分類，看不出和持股的重疊'}${M.same.length?`<div class=h>同族群持股：${M.same.map(x=>esc(x+' '+nameOf(x))).join('、')}</div>`:''}</div>`:'';
 return`<div class="asth evc cobox">${hd}${flag}${btn}${body}${mine}</div>`}

// ---------- 建成「不歸類」的規劃：自己填停損和重新評估日；股數上限用和策略同一套算法，每筆風險用 ST_U_RISK
const coU=()=>({id:ST_U,name:'不歸類',riskPct:ST_U_RISK});
function coQty(c,stop){const px=typeof evPx=='function'?evPx(c):null;stop=num(stop);if(px==null)return{err:'沒有現價，算不出股數'};if(!(stop>0))return{err:''};if(stop>=px)return{err:`停損要低於現價 ${f2(px)}`};
 const z=stBuyQty(S,c,coU(),px,stop,1);if(!z||z.q==null)return{px,gap:(1-stop/px)*100,err:'主動部位還沒有資料，算不出股數'};
 const E=z.E,add=z.q*px,w=v=>E.tot>0?v/E.tot*100:0,g=z.g;return{px,gap:(1-stop/px)*100,z,q:z.q,w0:w(E.by[c]||0),w1:w((E.by[c]||0)+add),cap:z.cs,g,g0:g?w(E.grp[g]||0):null,g1:g?w((E.grp[g]||0)+add):null,gc:g?stCapGroup(S,g):null}}
function coQtyHtml(c,stop){const o=coQty(c,stop);if(o.err!==undefined)return o.err?`<div class=wn>${esc(o.err)}</div>`:'<div class=h>填停損價後，算最多可以買幾股。</div>';const z=o.z;
 return`<div>停損離現價 −${o.gap.toFixed(1)}%</div>${z.block?`<div class=bad>⛔ ${esc(z.block)}，現在不能買</div>`:`${z.warn?`<div class=wn>⚠️ ${esc(z.warn)}</div>`:''}${z.rwarn?`<div class=wn>⚠️ ${esc(z.rwarn)}</div>`:''}<div>最多 <b>${R(o.q)} 股</b>（約 ${W2(o.q*o.px)} 萬；受限於${esc(z.by)}）</div><div class=h>每筆最多虧主動部位的 ${ST_U_RISK}%。買滿後這檔占主動 ${o.w0.toFixed(1)}% → ${o.w1.toFixed(1)}%（上限 ${o.cap}%）${o.g?`；「${esc(o.g)}」${o.g0.toFixed(1)}% → ${o.g1.toFixed(1)}%（上限 ${o.gc}%）`:''}</div>`}`}
let CO_P=null;
window.coPlan=(c,wsid)=>{c=cU(c);const T0=asThesisOf(S,c);if(T0){toast(`這檔已有 ${T0.id}，同一檔同時間只能有一個論點`,0);return}
 if(holdings(S).some(h=>h.ac=='a'&&h.q>0&&cU(h.n)==c)){toast('這檔已經持有：到個股頁選策略或按「不歸類」',0);return}
 if(wlPlanN()>=WL_PMAX()){toast(`規劃中論點已有 ${wlPlanN()} 個（上限 ${WL_PMAX()}）：先在「🔍 評估 → 規劃中」放棄一個`,0);return}
 // 沒指定哪一筆時先用不套策略的；只有策略那筆時借用它的草稿，但不移除它
 const w=wsid!=null?wlAll().find(x=>x.c==c&&x.sid==wsid):coW(c)||wlAll().find(x=>x.c==c),d=(w&&w.draft)||{};CO_P={c,w,rm:!!w&&(wsid!=null||w.sid==WL_X),stop:'',why:String(d.why||(w&&w.note)||''),wrongIf:String(d.wrongIf||''),rev:ckAddD(TODAY,90)};
 const ta=(k,ph)=>`<textarea rows=2 style="width:100%" placeholder="${ph}" oninput="CO_P.${k}=this.value">${esc(CO_P[k])}</textarea>`;
 asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>📋 ${esc(c)} ${esc(nameOf(c))} 建成規劃（不歸類）</b></div>
  <div class=h>不套策略規則：之後只看你填的停損和重新評估日，績效不算進任何策略。還沒買，只是先寫好計畫。</div>
  <label>停損價(元)<input type=number step=any inputmode=decimal oninput="CO_P.stop=this.value;$('coQ').innerHTML=coQtyHtml('${c}',this.value)"></label><div class=asth id=coQ>${coQtyHtml(c,'')}</div>
  <label>為什麼買${ta('why','例如：新產品明年放量，估值比同業低')}</label><label>什麼情況代表我錯了${ta('wrongIf','寫得出數字和日期，例如：明年 3 月營收年增低於 10%')}</label>
  <label>重新評估日<input type=date value="${CO_P.rev}" oninput="CO_P.rev=this.value"></label>
  ${(d.pillars||[]).length?`<div class=h>會一起帶入：可檢查的理由 ${d.pillars.length} 條${(d.peers||[]).length?'、同業 '+esc(d.peers.join('、')):''}</div>`:''}
  <div class=asbtn><button class=pri onclick="coPlanGo()">建立規劃</button><button onclick="evOpen({codes:['${c}'],view:'co',mode:'stock'})">← 回評估</button></div>`)};
window.coPlanGo=()=>{const p=CO_P;if(!p)return;const px=evPx(p.c),s=num(p.stop);if(!(s>0)){toast('請先填停損價',0);return}if(px!=null&&s>=px){toast(`停損要低於現價 ${f2(px)}`,0);return}if(!p.rev||p.rev<=TODAY){toast('重新評估日要在今天之後',0);return}
 if(asThesisOf(S,p.c)||wlPlanN()>=WL_PMAX())return;const w=p.w,d=(w&&w.draft)||{},T=stNewThesis(S,{code:p.c,sid:ST_U,status:'plan',stop:s,why:p.why.trim(),wrongIf:p.wrongIf.trim()});T.reviewD=p.rev;
 if(d.risk)T.riskNote=String(d.risk);if((d.pillars||[]).length)T.pillars=d.pillars.slice(0,3).map(x=>({t:String(x.t||''),chk:String(x.chk||'')}));if((d.peers||[]).length)T.peers=d.peers.slice(0,5);
 T.src0=w?(w.src=='weekly'?'weekly':w.src=='self'?'stock':w.sid==WL_X?'tool':'watch'):EV.src0||'stock';if(w&&w.wk)T.wk=w.wk;if(w&&w.px0!=null)T.wpx0=w.px0;
 S.theses.push(T);if(typeof tlNewM=='function')tlNewM(T,'評估：不套策略，建成規劃');if(w&&p.rm)S.watch=wlAll().filter(x=>x!==w);CO_P=null;save();stBuild();upd();if(typeof asCalc=='function')asCalc();
 toast(`已建立規劃中論點 ${T.id}（${p.c} ${nameOf(p.c)}，不歸類）`,0);evOpen({codes:[p.c],view:'co',mode:'stock'})};

// ---------- 問 AI（q:'co'）
// 沒指定哪一檔就是選好的一起問（2 檔以上時評估頁最上面的按鈕）；ETF 沒有公司財報，不放進來
const coAskL=()=>EV.codes.filter(c=>!coEtf(c));
window.coAsk=c=>{coLoad();AA_CTX={from:'eval',view:'co',src0:EV.src0||'stock'};asClose();aiOpen({q:'co',codes:c?[cU(c)]:coAskL(),from:'eval'})};
// 換一檔＝清掉原本的重新選；＋再加一檔＝留著原本的（最多 3 檔）
function aaCoPick(){return`<div class=sub>股票</div>${AA.codes.length?`<div>${AA.codes.map(c=>esc(c+' '+nameOf(c))).join('、')}</div>`:'<div class=wn>還沒選股票。</div>'}<div class=asbtn><button onclick="evOpen({codes:[],view:'co',mode:'stock'})">🔍 ${AA.codes.length?'換一檔':'選股票'}</button>${AA.codes.length&&AA.codes.length<3?`<button onclick="evOpen({codes:AA.codes,view:'co',mode:'stock'})">＋再加一檔</button>`:''}</div>`}
function aaCoStock(c){const D=coData(c),px=pxNow(c),M=coMine(c),L=[`■ ${c} ${nameOf(c)}${px?`｜現價 ${f2(px.v)}（${px.d?ckMD(px.d)+' ':''}${px.auto?'收盤':'自己填的'}）`:''}`];
 if(!D)L.push(coEtf(c)?'（這是 ETF，App 沒有公司財報）':!CK?'（App 的資料還沒讀到，請自己查並附來源）':'（App 沒有這檔的數字，請自己查並附來源）');else{for(const g of D.G)L.push(`${g.g}：${g.L.map(r=>`${r.t} ${r.v}${r.n.length?`（${r.n.join('；')}）`:''}`).join('｜')}`);if(D.top.length)L.push(`同族群「${D.peer}」${D.cnt} 檔，成交值最大的：${D.top.map(o=>`${o.c} ${nameOf(o.c)}（${[o.pe==null?'':'本益比 '+f1(o.pe),D.fin?'股價淨值比 '+f2(o.pb):'',o.gm==null||D.fin?'':'毛利率 '+f1(o.gm)+'%',o.rev==null||D.fin?'':'近 3 月營收年增 '+pc(o.rev)].filter(Boolean).join('、')||'沒有資料'}）`).join('；')}`);if(D.W.length)L.push(`App 看到要留意的：${D.W.join('；')}`)}
 const o=(S.outlook||{})[c]||{},ep=(o.eps||[]).filter(e=>e.d&&dDays(e.d,TODAY)<=200).sort((a,b)=>a.d<b.d?1:-1);if(ep.length)L.push('之前記下的法人 EPS 預估：'+ep.map(e=>`${e.y} 年 ${e.v}（${e.src||'未註明'}，${e.d}）`).join('；'));
 const hp=holdings(S).some(h=>h.ac=='p'&&h.q>0&&cU(h.n)==c);if(M)L.push(`我的部位：${M.own>0?`已持有，占主動 ${M.own.toFixed(1)}%`:hp?'被動帳戶已持有，主動帳戶沒有':'還沒持有'}${M.g?`；「${M.g}」占主動 ${M.gp.toFixed(1)}%`:''}${M.same.length?`（${M.same.map(x=>x+' '+nameOf(x)).join('、')}）`:''}`);return L.join('\n')}
// 問題的順序：先排雷，再看生意、成長、獲利品質、估值，最後反方和檢查點。括號是放進來的理由（2026-12-25 查過研究）：
//  1 增資、質押：和之後報酬偏低、崩跌風險有關，證據強　3 月營收和預估修正：市場反應慢，證據中到強　4 現金撐不住的獲利較難持續，證據中
//  5 估值的預測力多半來自同產業比較；和自己過去比沒查到直接支持，所以只當參考　7 要求想相反的一面，比叫人客觀有效
//  2、6、8、9、10 是合理的研究步驟，沒有能預測報酬的證據
const CO_Q=['先排雷：近 1 年有沒有現金增資、可轉債、減資、大股東高比例質押、會計師保留意見、重大訴訟。有就寫日期和規模；查過沒有的寫「沒查到」。',
 '靠什麼賺錢：主要產品或客戶各占營收多少，哪一塊在成長。',
 '成長：營收和市場預期或公司財測比是高還是低；法人對今年、明年 EPS 的預估，近 3 個月上修還是下修（寫機構、日期、前後數字）。',
 '獲利是不是真的：營業現金流跟不跟得上淨利；最近一季有沒有一次性因素（存貨跌價、匯兌、業外、認列時點）。',
 '估值：挑 3 家生意最像的同業（上面有的直接用，國外同業自己查），列一張表：近 4 季本益比、用明年預估 EPS 算的本益比、毛利率（金融業改列股價淨值比）。說明貴或便宜的理由；自己過去 5 年的區間只當參考。',
 '現在的股價大概已經反映什麼；要再往上，哪件事必須比現在的預期更好。',
 '不買的理由：最強的 2 個，各附一個數字或事實。',
 '和我手上的重疊：同一個客戶、題材或風險。',
 '如果之後要買：3 條可以檢查的理由，每條寫「看哪個數字、什麼時候公布、變成多少代表錯了」。',
 '未來 3 個月會改變看法的日期（法說、財報、除息、新產品）。'];
function aaCoText(snap){const C=aaCodes(),ex=(AA.free||'').trim(),t=CK&&CK.mkt&&CK.mkt.taiex,c0=C[0]||'2330',D0='<YYYY-MM-DD>',P=[`【投資帳本｜${AA_Q.co}】${TODAY}｜指標是 ${CK?CK.d:'—'} 的檢核資料｜快照 ${snap}`];
 const w=aaStaleW();if(w)P.push(w);const many=C.length>1;P.push(`我想了解這${many?` ${C.length} `:''}家公司，這次不套任何買賣策略。App 給數字，你查資料和挑毛病，決定由我做。`);
 if(!C.length)P.push('（還沒選股票）');for(const c of C)P.push(aaCoStock(c));
 if(t&&t.c)P.push(`大盤：加權指數 ${f2(t.c)}（${ckMD(CK.d)}），離 250 日高點 ${aaPct((t.c/t.hi250-1)*100)}`);
 P.push(`【請查】${many?'（每一檔都要）':''}\n`+CO_Q.map((q,i)=>`${i+1}. ${q}`).join('\n')+(ex?`\n補充問題：${ex}`:''));
 P.push(`【規則】
- App 的數字直接用，不用重查（寫「停在」「還沒公布」「對不上」的除外）；你查到的差很多再寫出來。
- 你查的每個數字都附來源和日期。查不到就寫「查不到」，不要用記憶裡的數字，也不要推算。
- ${aaSrcRule()}
- 事實和你的推論分開，推論前面寫【推論】。
- 不給目標價，不猜漲跌，不說該不該買。`);
 P.push(`【回答方式】每檔 1,000 字以內（表格不算）
1. 第一行：「代號 名稱：值得繼續研究／有疑慮／資料不足」選一個，加一句理由。
2. 接著照題號 1–10 回答，每題 1 到 3 行；只有第 5 題用表格。
${many?`3. 全部寫完後，加一張對照表：每檔一列，欄位是成長、獲利品質、估值、主要風險，每格一句話加一個數字。只寫差在哪裡，不說該選哪一檔。
4`:'3'}. 最後最多問我 3 題只有我能回答的（例如想放多久、能接受跌多少），每題附你的建議。`);
 const eg={format:'投資帳本 v1',ai:'<你的名稱>',q:'co',snap,watch:[{code:c0,why:'<一句話：為什麼值得追蹤>',wrongIf:'<什麼情況代表錯了>',risk:'<最大的風險>',pillars:[{t:'<可檢查的理由>',chk:'<看哪個數字、何時、變成多少代表錯了>'}],peers:['<同業代號>'],source:'<主要來源>'}],outlook:[{code:c0,eps:[{year:'<年度>',eps:'<數字>',src:'<機構（引用的媒體）>',date:D0}]}],events:[{date:D0,code:c0,type:'<法說／財報／除息／營收>',note:'<一句重點>'}]};
 P.push(`【匯回 App】最後放一個 \`\`\`json 區塊，照這個格式；< > 換成真實內容，數字不加引號，查不到的整個拿掉，不要加別的欄位。值得繼續研究才放 watch${many?'（一檔一筆）':''}；EPS 沒有機構名稱和日期的不要放：\n${JSON.stringify(eg)}`);return P.join('\n\n')}
