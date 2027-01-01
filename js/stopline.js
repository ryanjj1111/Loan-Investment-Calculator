// 最後防線與期限（2027-01-01）
// 「不照做」不限次數，但每次都要填原因、最後防線價、期限。
// 最後防線就是論點的停損價（T.stop），不另外存一份：提醒、觸發價、壓力虧損、上傳晨報本來就讀它。
// T.df＝{d 決定日, by 期限, keys:[不照做的規則], from 原本跌破的停損（沒有跌破停損價＝null）, n 原因}；規則都不成立後自動結束。
// 往下改的次數看論點修改紀錄（S.thLog 的停損價，往下的）：
//   w:'df0' 第一次不照做設的防線，不算；w:'df1' 往下改；沒有 w 的手動或 AI 改低也算 1 次；w:'ok' 更正當天剛打錯的，不算；App 換算（src:'app'）不算。
const DF_MAX=1,DF_DAYS=60,DF_CAP=120;
const dfD=s=>{try{return new Date(s).toLocaleDateString('sv-SE')}catch(e){return String(s||'').slice(0,10)}};
const dfPx=T=>num((S.px||{})[cU(T.code)]);
const dfQ=T=>{const p=stPerf(S,T);return p&&p.q>0?p.q:0};
const dfLogs=T=>(typeof tlOf=='function'?tlOf(S,T.id):[]).filter(r=>r.f=='stop');
// 往下改過的紀錄（算次數的）：開始持有之後才算，買進當天的調整不算
function dfLow(T){const p=stPerf(S,T),d0=(p&&p.first)||T.created||'';return dfLogs(T).filter(r=>tlLoose(r)&&r.src!='app'&&!r.undo&&r.w!='df0'&&r.w!='ok'&&(!d0||dfD(r.at)>d0))}
// 大盤從一年高點回檔 10% 以上：停損不放寬（和系統性下跌檢查的 ① 同一條線）。沒有資料回傳 null
function dfMkt(){const t=typeof CK!='undefined'&&CK&&CK.mkt&&CK.mkt.taiex;return t&&t.c&&t.hi250?(t.c/t.hi250-1)*100:null}
// 現在能不能把停損往下改。first＝第一次不照做（設最後防線，不算次數）；man＝手動改低，沒有「第一次」
function dfCan(T,man){const L=dfLow(T),had=L.length>0||dfLogs(T).some(r=>r.w=='df0');if(!man&&!had)return{ok:1,first:1,n:0};
 if(L.length>=DF_MAX){const r=L[L.length-1];return{ok:0,n:L.length,why:`停損已經往下改過 ${L.length} 次（${ckMD(dfD(r.at))} ${r.o} → ${r.n}），不能再往下改`}}
 const g=dfMkt();if(g!=null&&g<=EX_SYS.dd)return{ok:0,n:L.length,why:`加權離一年高點 ${g.toFixed(1)}%：回檔 10% 以上的期間，停損不能往下改`};
 return{ok:1,n:L.length}}
// 這條規則現在還成立嗎（不成立就不用設防線，只補原因）
function dfLive(T,key){if(key=='stop'){const s=num(T.stop),p=dfPx(T);return s!=null&&p!=null&&p<=s||!!(T.df&&(T.df.keys||[]).includes('stop'))}
 const x=typeof exEval=='function'?exEval(T).find(z=>z.key==key):null;return!!(x&&x.r&&x.r.v===true)}
// 期限預設：下一次財報（行事曆的財報、法說，或法定公布期限）或 60 天，先到的
function dfBy(T){const cap=ckAddD(TODAY,DF_DAYS);let d=cap,t=`${DF_DAYS} 天`;const y=+TODAY.slice(0,4),c=cU(T.code);
 for(const Y of[y,y+1])for(const md of['03-31','05-15','08-14','11-14']){const x=`${Y}-${md}`;if(x>TODAY&&x<d){d=x;t='財報公布期限'}}
 for(const e of S.events||[])if(!e.done&&e.date&&cU(e.code)==c&&/財報|法說/.test(e.type||'')&&e.date>TODAY&&e.date<d){d=e.date;t=e.type}
 return{d,t}}
// 檢查一次「不照做」填的內容。o＝{n,px,by}；mode：'' 不照做、'ext' 到期延長、'fill' 補以前沒填的
// 回傳 {err} 或 {v,by,low}；low：null 沒有往下改、0 第一次設防線、1 往下改
function dfCheck(T,o,mode){const n=String(o.n||'').trim(),v=num(o.px),px=dfPx(T),cur=num(T.stop),brk=cur!=null&&px!=null&&px<=cur,by=String(o.by||'');
 if(!n)return{err:'請寫原因'};
 if(mode=='ext'){if(!/[0-9０-９]/.test(n))return{err:'延長要寫有數字的新理由（例如月營收、毛利率、EPS），沒有就照規則賣'};if(T.df&&n==String(T.df.n||'').trim())return{err:'和上次的原因一樣：延長要有新的理由，沒有就照規則賣'}}
 if(!(v>0))return{err:'請填最後防線價'};
 if(px!=null&&v>=px)return{err:`最後防線要低於現價 ${f2(px)}`};
 if(mode=='ext'&&cur!=null&&v<cur)return{err:'延長期限時，最後防線不能往下改'};
 if(cur!=null&&!brk&&v<cur)return{err:`還沒跌破現在的停損 ${f2(cur)}，最後防線不能比它低`};
 let low=null;if(cur!=null&&v<cur){const z=dfCan(T);if(!z.ok)return{err:z.why};low=z.first?0:1}
 if(!/^\d{4}-\d{2}-\d{2}$/.test(by)||by<=TODAY)return{err:'期限要在今天之後'};
 const mx=ckAddD(TODAY,DF_CAP),F=T.df;if(by>mx)return{err:`期限最長 ${DF_CAP} 天（${ckMD(mx)}）`};
 if(F&&mode!='ext'&&F.by>TODAY&&by>F.by)return{err:`這檔已經有一個期限 ${ckMD(F.by)}，不能往後延；到期時再決定`};
 return{v,by,low}}
// 停損類的規則：這次一起算「不照做」的（跌破停損價和策略的「跌破均價 −N%」常常同時成立，只記一次決定）
function dfKeys(T,key){const isS=k=>k=='stop'||/停損/.test((((typeof exRules=='function'?exRules(stStrat(S,T.sid)):[])||[]).find(z=>z.key==k)||{}).lb||'');if(!isS(key))return[key];
 const K=[key],s=num(T.stop),p=dfPx(T);if(s!=null&&p!=null&&p<=s&&!K.includes('stop'))K.push('stop');
 for(const x of typeof exEval=='function'?exEval(T):[])if(/停損/.test(x.lb||'')&&x.r&&x.r.v===true&&!K.includes(x.key)&&!(exAckOf(T,x.key)||{}).k)K.push(x.key);return K}
// 寫進資料（不碰畫面）：回傳錯誤文字，成功是空字串
function dfPut(T,key,o,mode){const z=dfCheck(T,o,mode);if(z.err)return z.err;const n=String(o.n).trim(),cur=num(T.stop),px=dfPx(T),brk=cur!=null&&px!=null&&px<=cur,prev=T.df?JSON.parse(JSON.stringify(T.df)):null;
 const keys=mode=='ext'?(prev?prev.keys:[key]):[...new Set((prev?prev.keys:[]).concat(dfKeys(T,key)))],ack0=mode=='ext'&&T.exAck&&T.exAck[key]?JSON.parse(JSON.stringify(T.exAck[key])):null;
 const more=px!=null?Math.round(dfQ(T)*(px-z.v)):null;let L=null,at='';
 if(mode=='fill'){L=(T.exLog||[]).filter(x=>x.key==key&&x.k=='skip').pop()||null}
 else{exMark(T,key,'skip',n);L=T.exLog[T.exLog.length-1];if(mode=='ext')L.ext=1;
  // 同時成立的其他停損規則一起標成不照做（只寫狀態，exLog 只記一筆，不重複算次數）
  const A=T.exAck[key],E=exEval(T);for(const k of keys)if(k!=key&&!(T.exAck[k]&&T.exAck[k].k)){const x=E.find(q=>q.key==k);T.exAck[k]={d:A.d,k:'skip',n,pd:A.pd,...(x&&x.hits&&x.hits.length?{hits:x.hits.map(h=>h.p)}:{})}}}
 if(cur!==z.v){at=new Date().toISOString();const o0=T.stop;T.stop=z.v;if(typeof tlAdd=='function')tlAdd(S,{at,id:T.id,f:'stop',o:o0,n:z.v,src:'m',w:z.low==0?'df0':z.low==1?'df1':'',why:n})}
 T.df={d:mode=='fill'&&L?L.d:TODAY,by:z.by,keys,from:brk?Math.max(cur,prev&&num(prev.from)!=null?num(prev.from):cur):(prev?prev.from??null:null),n};
 if(L)L.df={px:z.v,by:z.by,keys,s0:cur,...(at?{at}:{}),...(z.low!=null?{low:z.low}:{}),...(more!=null?{more}:{}),...(prev?{prev}:{}),...(ack0?{ack0}:{})};
 return''}
// 撤銷一次不照做：停損價、期限、一起標的規則都回到之前（exUndo 呼叫，L＝那一筆 exLog）
function dfUndo(T,L){const D=L&&L.df;if(!D)return;
 if(D.at){const G=S.thLog||[],i=G.findIndex(r=>r.id==T.id&&r.f=='stop'&&r.at==D.at);if(i>=0)G.splice(i,1);T.stop=D.s0??''}
 const P=D.prev||null;for(const k of D.keys||[])if(!(P&&P.keys.includes(k))&&T.exAck)delete T.exAck[k];
 if(L.ext&&D.ack0){T.exAck=T.exAck||{};T.exAck[L.key]=D.ack0}
 if(P)T.df=P;else delete T.df}
// 規則都不成立了就結束（stSync 呼叫，在 exRearm 之後）：停損價留在最後防線，不會自動往下
function dfSync(T){const F=T.df;if(!F)return 0;const px=dfPx(T),K=F.keys||[];
 const live=K.filter(k=>{const a=exAckOf(T,k);if(!a||a.k!='skip')return false;return!(k=='stop'&&num(F.from)!=null&&px!=null&&px>num(F.from))});
 if(live.length==K.length&&K.length)return 0;for(const k of K)if(k=='stop'&&!live.includes(k)&&T.exAck&&(T.exAck.stop||{}).k=='skip')delete T.exAck.stop;
 if(live.length)F.keys=live;else delete T.df;return 1}
// 期限到了、規則還成立：沒有寫新理由就照規則賣
const dfDue=T=>!!(T&&T.status=='hold'&&T.df&&T.df.by<=TODAY&&(T.df.keys||[]).length);
// 改版前的「不照做」：規則還成立，但沒有防線和期限。回傳那條規則，沒有＝null
function dfOld(T){if(!T||T.status!='hold'||T.df||typeof exEval!='function')return null;return exEval(T).find(x=>x.r&&x.r.v===true&&(exAckOf(T,x.key)||{}).k=='skip')||null}

// ---------- 手動改停損價（論點卡、個股頁共用，thlog.js 在離開欄位時呼叫）
// 持有中只能往上；往下改整檔 1 次。回傳 null 不用管、false 不准、{w,why} 准（寫進修改紀錄）
// 基準：今天第一次修改前的值（當天打錯可以改回來）；上一次是 App 依買進價自動調的，可以改回調之前
function dfBase(T,o){let b=num(o);const L=dfLogs(T),d=L.filter(r=>dfD(r.at)==dfD(new Date().toISOString())&&r.w!='df0'&&r.w!='df1'),z=L[L.length-1],C=[];if(d.length)C.push(d[0].o);if(z&&z.src=='app'&&z.tr)C.push(z.o);
 for(const v of C){const x=num(v);if(x==null)return null;if(b!=null)b=Math.min(b,x)}return b}
function dfEdit(T,o,n){if(!T||T.status!='hold')return null;if((stPerf(S,T).first||'')>=TODAY)return null;/* 買進當天還在設定，不算 */const a=num(o),v=num(n),b=dfBase(T,o);if(b==null)return null;if(v!=null&&a!=null&&v>=a)return null;if(v!=null&&v>=b)return{w:'ok'};
 if(v==null){toast('持有中的論點要有停損價',0);return false}
 const z=dfCan(T,1);if(!z.ok){toast(z.why,0);return false}
 const px=dfPx(T),q=dfQ(T),s=prompt(`${T.id} 停損往下改：${f2(a??b)} → ${f2(v)}${q?`，跌到新的停損會多賠約 ${R(Math.round(q*((a??b)-v)))} 元`:''}。\n整檔只能往下改 ${DF_MAX} 次，改了就不能再往下改${px!=null&&v>=px?'（新的停損還是高於現價）':''}。\n寫一句原因（按取消就不改）：`,'');
 if(s==null||!s.trim()){toast('沒有改停損',0);return false}return{w:'df1',why:s.trim()}}

// ---------- 買進之後的停損
// 停損用的均價：加碼把均價拉低時，停損不跟著降（只能往上）；策略寫「依序加碼」的計畫批次例外，照新均價算
const dfSeq=st=>/依序/.test(String(st&&st.entry||''));
function dfAvg(T){const ev=stThesisEvents(S,T).filter(e=>(e.k=='buy'||e.k=='sell'||e.k=='sdiv')&&e.d&&e.d<=TODAY).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0),P=new Set(dfSeq(stStrat(S,T.sid))?(T.plan||[]).filter(r=>r.tid).map(r=>r.tid):[]);let q=0,c=0,f=null;
 for(const e of ev){if(e.k=='buy'){const had=q>1e-4;q+=e.q;c+=e.g+e.fee;if(!(q>0))continue;const a=c/q;f=!had||f==null||P.has(e.id)?a:Math.max(f,a)}
  else if(e.k=='sell'){const u=Math.min(e.q,q);if(u<=0)continue;c-=c/q*u;q-=u;if(q<=1e-4){q=0;c=0;f=null}}
  else if(q>0){const a=c/q;q+=e.q;if(f!=null&&a>0)f*=(c/q)/a}}
 return q>0&&f!=null?f:null}
// 買進寫好之後調整停損價。was：買進前的狀態（'plan' 規劃中的第一次買）。回傳新的停損價，沒有改＝null。不歸類自己填，不動
function dfOnBuy(T,x,was){if(!T||stIsU(T))return null;const st=stStrat(S,T.sid),px=num(x.px);if(!st||!(px>0))return null;const cur=num(T.stop);
 const set=v=>{if(v==null||v===cur)return null;const o=T.stop;T.stop=v;if(typeof tlAdd=='function')tlAdd(S,{id:T.id,f:'stop',o,n:v,src:'app',tr:x.id,...(was=='plan'?{p:1}:{})});return v};
 if(was=='plan'){const z=stStopCalc(st,T.code,px);return z?set(z.v):null}
 const pct=num(st.stopPct),p=stPerf(S,T);if(!pct||!(p.q>0))return null;const v=+(p.cost/p.q*(1-pct/100)).toFixed(2);if(cur==null||v>cur)return set(v);
 return dfSeq(st)&&(T.plan||[]).some(r=>r.tid==x.id)&&!T.df&&!dfLow(T).length&&!dfLogs(T).some(r=>r.w=='df0')?set(v):null}
// 刪除或修改一筆買進：停損是那一筆帶動的，而且之後沒有再改過，就回到之前。回傳當時的情況（'plan'／'hold'），沒有動＝空字串
function dfUnBuy(T,id){if(!T)return'';const L=dfLogs(T),z=L[L.length-1];if(!z||z.src!='app'||z.tr!=id)return'';T.stop=num(z.o)??'';S.thLog.splice(S.thLog.indexOf(z),1);return z.p?'plan':'hold'}
// 已跌破停損不能加碼：回傳原因，可以加碼＝空字串
function dfNoAdd(T){if(!T||T.status!='hold')return'';const px=dfPx(T),s=num(T.stop),F=T.df,SY=typeof exSysStop=='function'?exSysStop(T):null;
 if(SY)return px!=null&&px<=SY.px?`已跌破系統性下跌停損 ${f2(SY.px)}`:'';
 if(s!=null&&px!=null&&px<=s)return`已跌破${F?'最後防線':'停損'} ${f2(s)}`;
 if(F&&(F.keys||[]).includes('stop'))return`不照做中，原本的停損${num(F.from)!=null?' '+f2(num(F.from)):''} 已經跌破`;
 const x=typeof exEval=='function'?exEval(T).find(z=>/停損/.test(z.lb||'')&&z.r&&z.r.v===true&&(exAckOf(T,z.key)||{}).k!='na'):null;return x?`停損條件成立（${x.cond}）`:''}
// 記加碼時：停損已經跌破就問一句。回傳要問的話，不用問＝空字串
function dfAddQ(a){if(a.i!=null||a.ac!='a'||a.k!='buy'||/^規則外加碼/.test(String(a.note||'')))return'';const T=asThesisOf(S,cU(a.c)),w=dfNoAdd(T);return w?`⛔ ${T.id} ${w}：照規則不能加碼。\n還沒下單就按取消。已經買了，寫一句原因才能記：`:''}

// ---------- 畫面：不照做的表單
let DFF=null;
const dfName=(T,key)=>{const x=key=='stop'?EX_STOP:(exRules(stStrat(S,T.sid))||[]).find(z=>z.key==key);return key=='stop'?`跌破${T.df?'最後防線':'停損'} ${T.stop||''}`:x?`${x.lb||'出場條件'}：${x.cond||''}`:'出場條件'};
// 開表單。回傳 true＝已經處理（表單或記違規），false＝規則已經不成立，照舊只問一句原因
function dfOpen(id,key,how,mode){const T=stThesis(S,id);if(!T||T.status!='hold')return false;if(!mode&&dfDue(T)&&T.df.keys.includes(key))mode='ext';if(!mode&&!dfLive(T,key))return false;
 const px=dfPx(T),cur=num(T.stop),brk=cur!=null&&px!=null&&px<=cur,can=brk?dfCan(T):null;
 if(brk&&!can.ok&&mode!='ext'){dfVio(id,key);return true}
 const B=dfBy(T),F=T.df,a=exAckOf(T,key),live=F&&F.by>TODAY,from=typeof asCur!='undefined'&&asCur&&$('asOv')&&$('asOv').style.display=='flex'?{c:asCur.c,ac:asCur.ac}:null;
 DFF={id,key,mode:mode||'',how:how||'',n:mode=='fill'&&a?String(a.n||''):'',px:cur!=null&&!brk?String(cur):'',by:live&&F.by<B.d?F.by:B.d,byT:live&&F.by<B.d?'原本的期限':B.t,brk,can,from};
 asOvOpen(dfFormHtml(T),'df');dfHint();return true}
function dfFormHtml(T){const F=DFF,x=T.df,c=cU(T.code),px=dfPx(T),cur=num(T.stop),ti=F.mode=='ext'?'不照做到期：要不要延長':F.mode=='fill'?'補最後防線和期限':F.how=='keep'?'評估後先續抱':'不照做';
 const back=F.from?`asStock('${c}','${F.from.ac}')`:'asClose()';
 return`<div class=ovh><button onclick="${back}">✕</button><b>${ti}：${esc(c)} ${esc(nameOf(c))}</b></div>
  <div>${esc(T.id)}｜${esc(dfName(T,F.key))}</div><div class=h>現價 ${px!=null?f2(px):'—'}${cur!=null?`｜${x?'最後防線':'停損價'} ${f2(cur)}${F.brk?'（已跌破）':''}`:''}</div>
  ${typeof exSysHtml=='function'?exSysHtml(T,'h'):''}
  ${F.mode=='ext'&&x?`<div class=wn>${ckMD(x.d)} 的原因：${esc(x.n||'（沒寫）')}</div><div class=h>沒有新的、有數字的理由，就照規則賣。延長時最後防線只能往上。</div>`:''}
  <label>${F.mode=='ext'?'新的理由（要有數字）':F.how=='keep'?'為什麼續抱':'為什麼不照做'}<textarea rows=3 style="width:100%" placeholder="寫得出數字最好，例如：11 月營收年增 20%，毛利率沒有下滑" oninput="DFF.n=this.value">${esc(F.n)}</textarea></label>
  <label>最後防線價（收盤跌破就賣）<input type=number step=any inputmode=decimal value="${esc(F.px)}" oninput="DFF.px=this.value;dfHint()"></label><div class=h id=dfH></div>
  <label>期限<input type=date value="${F.by}" min="${ckAddD(TODAY,1)}" max="${ckAddD(TODAY,DF_CAP)}" oninput="DFF.by=this.value"></label><div class=h>預設：${esc(F.byT)}。到期要重新決定，沒有寫新理由就照規則賣。</div>
  <div class=asbtn><button class=pri onclick="dfGo()">儲存</button><button onclick="${back}">取消</button></div>`}
window.dfHint=()=>{const el=$('dfH'),F=DFF;if(!el||!F)return;const T=stThesis(S,F.id),v=num(F.px),px=dfPx(T),cur=num(T.stop),q=dfQ(T),L=[];
 if(v!=null&&px!=null&&v<px&&q)L.push(`跌到 ${f2(v)} 再賣，比現在賣多賠約 <b>${R(Math.round(q*(px-v)))}</b> 元${F.brk&&cur!=null?`；比原本的停損 ${f2(cur)} 多賠約 ${R(Math.round(q*(cur-v)))} 元`:''}。`);
 if(F.brk&&F.can)L.push(F.can.first?'第一次設最後防線。之後整檔只能再往下改 1 次。':'<b class=wn>這是最後一次往下改</b>：改完再跌破就照規則賣。');else if(cur!=null)L.push(`${f2(cur)} 還沒跌破，最後防線不能比它低。`);el.innerHTML=L.join('<br>')};
window.dfGo=()=>{const F=DFF;if(!F)return;const T=stThesis(S,F.id);if(!T)return;const e=dfPut(T,F.key,F,F.mode);if(e){toast(e,0);return}
 DFF=null;save();stBuild();upd();if(F.from)asStock(F.from.c,F.from.ac);else asClose();if(typeof asCalc=='function')asCalc();toast(`已記下：收盤跌破 ${f2(num(T.stop))} 就賣，期限 ${ckMD(T.df.by)}`,0)};
// 防線不能再改、又沒賣：只能記原因（標成沒有照規則），只對這一天有效，明天還沒賣會再提醒
window.dfVio=(id,key)=>{const T=stThesis(S,id);if(!T)return;const w=dfCan(T).why||'停損不能再往下改',n=prompt(`${T.id} ${cU(T.code)} ${nameOf(T.code)}：${w}，照規則要賣。\n還是沒賣的話，寫一句原因（會記成沒有照規則；明天還沒賣會再提醒）：`,'');if(n==null)return;if(!n.trim()){toast('請寫一句原因',0);return}
 exMark(T,key||'stop','skip',n.trim());T.exLog[T.exLog.length-1].vio=T.exAck[key||'stop'].vio=1;save();upd();if(typeof asCalc=='function')asCalc();if(typeof exReStock=='function')exReStock();toast('已記下原因：沒有照規則',0)};
// 個股頁、完整論點：不照做的狀態
function dfHtml(T){if(!T||T.status!='hold')return'';const F=T.df,L=dfLow(T),o=F?null:dfOld(T),due=dfDue(T);
 const low=L.length?`<div class=h>停損往下改過 ${L.length} 次（${L.map(r=>`${ckMD(dfD(r.at))} ${esc(r.o)} → ${esc(r.n)}`).join('、')}），不能再往下改。</div>`:'';
 if(F)return`<div class="asck ckc"><b>⏸ 不照做中</b> <span class=h>${ckMD(F.d)} 起</span><div>收盤跌破 <b>${T.stop!==''&&T.stop!=null?f2(num(T.stop)):'—'}</b> 就賣｜期限 <b class="${due?'bad':''}">${ckMD(F.by)}${due?'（到了）':''}</b></div><div class=h>原因：${esc(F.n||'（沒寫）')}</div>${low}${due?`<div class=asbtn><button class=ckmb onclick="exDecide('${T.id}','${F.keys[0]}','sell')">照規則賣出</button><button class=ckmb onclick="dfOpen('${T.id}','${F.keys[0]}','','ext')">延長…</button></div>`:''}</div>`;
 if(o)return`<div class="asck ckc">⏸ 「${esc(o.lb||'出場條件')}」之前選了不照做，還沒有最後防線和期限 <button class=lk onclick="dfOpen('${T.id}','${o.key}','','fill')">補填</button>${low}</div>`;
 return low}
