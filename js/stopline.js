// 最後防線與期限（2027-01-01）
// 「不照做」不限次數，但每次都要填原因、最後防線價、期限。
// 最後防線就是論點的停損價（T.stop），不另外存一份：提醒、觸發價、壓力虧損、上傳晨報本來就讀它。
// T.df＝{d 決定日, by 期限, keys:[不照做的規則], from 原本跌破的停損（沒有跌破停損價＝null）, n 原因}；規則都不成立後自動結束。
// 往下改的次數看論點修改紀錄（S.thLog 的停損價，往下的）：
//   w:'df0' 第一次不照做設的防線，不算；w:'df1' 往下改；沒有 w 的手動或 AI 改低也算 1 次；w:'ok' 更正當天剛打錯的，不算；App 換算（src:'app'）不算。
//   換策略、合併來的論點，連同原本論點的紀錄一起看（convFrom、mgFrom），不會重新起算。
// DF_FROM：加碼後停損只能往上，只管這天以後的買進；更早的照舊用實際均價。
const DF_MAX=1,DF_DAYS=60,DF_CAP=120,DF_FROM='2027-01-01';
const dfD=s=>{try{return new Date(s).toLocaleDateString('sv-SE')}catch(e){return String(s||'').slice(0,10)}};
const dfPx=T=>num((S.px||{})[cU(T.code)]);
const dfQ=T=>{const p=stPerf(S,T);return p&&p.q>0?p.q:0};
const dfLogs=T=>(typeof tlOf=='function'?tlOf(S,T.id):[]).filter(r=>r.f=='stop');
// 這個論點之前的論點：換策略的來源、合併進來的
const dfPrev=T=>[T.convFrom&&T.convFrom.id].concat(T.mgFrom||[]).filter(Boolean);
const dfBad=r=>r.w=='df1'||tlLoose(r)&&r.src!='app'&&!r.undo&&r.w!='df0'&&r.w!='ok';
// 現在看的是哪一條：不照做期間看最後防線；系統性下跌停損生效時看均價 −N%；其他看論點停損價
const dfSY=T=>typeof exSysStop=='function'?exSysStop(T):null;
const dfEff=T=>{const SY=T.df?null:dfSY(T);return SY?SY.px:num(T.stop)};
const dfBrk=T=>{const s=dfEff(T),p=dfPx(T);return s!=null&&p!=null&&p<=s};
// 往下改過的紀錄（算次數的）：開始持有之後才算，買進當天的調整不算
function dfLow(T,lv){const p=stPerf(S,T),d0=T.convFrom?'':(p&&p.first)||T.created||'',L=dfLogs(T).filter(r=>dfBad(r)&&(r.w=='df1'||!d0||dfD(r.at)>d0));if((lv||0)<5)for(const id of dfPrev(T)){const O=stThesis(S,id);L.unshift(...(O?dfLow(O,(lv||0)+1):dfLogs({id}).filter(dfBad)))}return L}
const dfHad=(T,lv)=>dfLogs(T).some(r=>r.w=='df0')||(T.exLog||[]).some(x=>x.df&&x.df.low!=null)||(lv||0)<5&&dfPrev(T).some(id=>dfHad(stThesis(S,id)||{id},(lv||0)+1));
// 大盤從一年高點回檔 10% 以上：停損不放寬（和系統性下跌檢查的 ① 同一條線）。沒有資料回傳 null
function dfMkt(){const t=typeof CK!='undefined'&&CK&&CK.mkt&&CK.mkt.taiex;return t&&t.c&&t.hi250?(t.c/t.hi250-1)*100:null}
// 現在能不能把停損往下改。first＝第一次不照做（設最後防線，不算次數）；man＝手動改低，沒有「第一次」
function dfCan(T,man){const L=dfLow(T),had=L.length>0||dfHad(T);if(!man&&!had)return{ok:1,first:1,n:0};
 if(L.length>=DF_MAX){const r=L[L.length-1];return{ok:0,n:L.length,why:`停損已經往下改過 ${L.length} 次（${ckMD(dfD(r.at))} ${r.o} → ${r.n}），不能再往下改`}}
 const g=dfMkt();if(g!=null&&g<=EX_SYS.dd)return{ok:0,n:L.length,why:`加權離一年高點 ${g.toFixed(1)}%：回檔 10% 以上的期間，停損不能往下改`};
 return{ok:1,n:L.length}}
// 已經跌破、而且不能再往下改（或期限也到了）：只能賣，或寫原因記成沒有照規則。回傳原因，不是這種情況＝空字串
function dfLock(T){if(!dfBrk(T))return'';const z=dfCan(T);return!z.ok?z.why:dfDue(T)?`期限 ${ckMD(T.df.by)} 到了，又跌破最後防線 ${f2(num(T.stop))}`:''}
// 這條規則現在還成立嗎（不成立就不用設防線，只補原因）
function dfLive(T,key){if(T.df&&(T.df.keys||[]).includes(key))return true;if(key=='stop')return dfBrk(T);
 const x=typeof exEval=='function'?exEval(T).find(z=>z.key==key):null;return!!(x&&x.r&&x.r.v===true)}
// 期限預設：下一次財報（行事曆的財報、法說，或法定公布期限）或 60 天，先到的
function dfBy(T){const cap=ckAddD(TODAY,DF_DAYS);let d=cap,t=`${DF_DAYS} 天`;const y=+TODAY.slice(0,4),c=cU(T.code);
 for(const Y of[y,y+1])for(const md of['03-31','05-15','08-14','11-14']){const x=`${Y}-${md}`;if(x>TODAY&&x<d){d=x;t='財報公布期限'}}
 for(const e of S.events||[])if(!e.done&&e.date&&cU(e.code)==c&&/財報|法說/.test(e.type||'')&&e.date>TODAY&&e.date<d){d=e.date;t=e.type}
 return{d,t}}
// 檢查一次「不照做」填的內容。o＝{n,px,by}；mode：'' 不照做、'ext' 到期延長、'fill' 補以前沒填的
// 回傳 {err} 或 {v,by,low}；low：null 沒有往下改、0 第一次設防線、1 往下改
function dfCheck(T,o,mode){const n=String(o.n||'').trim(),v=num(o.px),px=dfPx(T),cur=dfEff(T),brk=dfBrk(T),by=String(o.by||'');
 if(dfDue(T)&&mode!='fill')mode='ext';   // 期限到了，不管從哪一條規則進來都照延長的規定
 if(!n)return{err:'請寫原因'};
 if(mode=='ext'){if(!/[0-9０-９]/.test(n))return{err:'延長要寫有數字的新理由（例如月營收、毛利率、EPS），沒有就照規則賣'};if(T.df&&n==String(T.df.n||'').trim())return{err:'和上次的原因一樣：延長要有新的理由，沒有就照規則賣'}}
 if(!(v>0))return{err:'請填最後防線價'};
 if(px!=null&&v>=px)return{err:`最後防線要低於現價 ${f2(px)}`};
 if(mode=='ext'&&cur!=null&&v<cur)return{err:'延長期限時，最後防線不能往下改'};
 if(cur!=null&&!brk&&v<cur)return{err:`還沒跌破現在的停損 ${f2(cur)}，最後防線不能比它低`};
 let low=null;if(cur!=null&&v<cur){const z=dfCan(T);if(!z.ok)return{err:z.why};low=z.first?0:1}
 if(!/^\d{4}-\d{2}-\d{2}$/.test(by)||by<=TODAY)return{err:'期限要在今天之後'};
 if(mode=='ext'&&brk)return{err:dfLock(T)||'已經跌破最後防線，照規則要賣'};
 const mx=ckAddD(TODAY,DF_CAP),F=T.df;if(by>mx)return{err:`期限最長 ${DF_CAP} 天（${ckMD(mx)}）`};
 if(F&&mode!='ext'&&F.by>TODAY&&by>F.by)return{err:`這檔已經有一個期限 ${ckMD(F.by)}，不能往後延；到期時再決定`};
 return{v,by,low}}
// 停損類的規則：這次一起算「不照做」的（跌破停損價和策略的「跌破均價 −N%」常常同時成立，只記一次決定）
const dfRule=(T,k)=>(((typeof exRules=='function'?exRules(stStrat(S,T.sid)):[])||[]).find(z=>z.key==k))||null;
function dfKeys(T,key){const isS=k=>k=='stop'||/停損/.test((dfRule(T,k)||{}).lb||'');if(!isS(key))return[key];
 const K=[key];if(dfBrk(T)&&!K.includes('stop'))K.push('stop');
 for(const x of typeof exEval=='function'?exEval(T):[])if(/停損/.test(x.lb||'')&&x.r&&x.r.v===true&&!K.includes(x.key)&&!(exAckOf(T,x.key)||{}).k)K.push(x.key);return K}
// 寫進資料（不碰畫面）：回傳錯誤文字，成功是空字串
function dfPut(T,key,o,mode){if(dfDue(T)&&mode!='fill')mode='ext';const z=dfCheck(T,o,mode);if(z.err)return z.err;const n=String(o.n).trim(),cur=num(T.stop),px=dfPx(T),eff=dfEff(T),brk=dfBrk(T),prev=T.df?JSON.parse(JSON.stringify(T.df)):null;
 const keys=[...new Set((prev?prev.keys:[]).concat(dfKeys(T,key)))];
 const more=px!=null?Math.round(dfQ(T)*(px-z.v)):null;let L=null,at='';
 if(mode=='fill'){L=(T.exLog||[]).filter(x=>x.key==key&&x.k=='skip').pop()||null}
 else{exMark(T,key,'skip',n);L=T.exLog[T.exLog.length-1];if(mode=='ext')L.ext=1;
  // 同時成立的其他停損規則一起標成不照做（只寫狀態，exLog 只記一筆，不重複算次數）
  const A=T.exAck[key],E=exEval(T);for(const k of keys)if(k!=key&&!(T.exAck[k]&&T.exAck[k].k)){const x=E.find(q=>q.key==k);T.exAck[k]={d:A.d,k:'skip',n,pd:A.pd,...(x&&x.hits&&x.hits.length?{hits:x.hits.map(h=>h.p)}:{})}}}
 if(cur!==z.v||z.low!=null){at=new Date().toISOString();const o0=T.stop;T.stop=z.v;if(typeof tlAdd=='function')tlAdd(S,{at,id:T.id,f:'stop',o:o0,n:z.v,src:'m',w:z.low==0?'df0':z.low==1?'df1':'',why:n})}
 T.df={d:mode=='fill'&&L?L.d:TODAY,by:z.by,keys,from:brk?Math.max(eff,prev&&num(prev.from)!=null?num(prev.from):eff):(prev?prev.from??null:null),n};
 if(L)L.df={px:z.v,by:z.by,keys,s0:cur,...(at?{at}:{}),...(z.low!=null?{low:z.low}:{}),...(more!=null?{more}:{}),...(prev?{prev}:{})};
 return''}
// 撤銷最近一次不照做：只准當天（不然撤銷再重填，等於可以一直往下改、一直延期）。停損價、期限、一起標的規則都回到之前
// 回傳錯誤文字，成功是空字串，null＝這條規則不是不照做中的（照舊的方式撤銷）
function dfUndo(T,key){const F=T&&T.df;if(!F||!(F.keys||[]).includes(key))return null;const X=T.exLog||[];let i=X.length-1;while(i>=0&&!X[i].df&&!X[i].vio)i--;const L=X[i];if(!L)return null;
 if(L.d!==TODAY)return'只能在當天撤銷：之後要改，等期限到了或跌破最後防線再決定';X.splice(i,1);const back=P=>{T.exAck=T.exAck||{};for(const k of P.keys)T.exAck[k]={d:P.d,k:'skip',n:P.n}};
 if(L.vio){back(F);return''}const D=L.df,P=D.prev||null;
 if(D.at){const G=S.thLog||[],j=G.findIndex(r=>r.id==T.id&&r.f=='stop'&&r.at==D.at);if(j>=0)G.splice(j,1);T.stop=D.s0??''}
 for(const k of D.keys||[])if(!(P&&P.keys.includes(k))&&T.exAck)delete T.exAck[k];
 if(P){T.df=P;back(P)}else delete T.df;return''}
// 規則都不成立了就結束（stSync 呼叫，在 exRearm 之後）：停損價留在最後防線，不會自動往下
//   只用收盤價判斷：自己填的盤中價漲過原本的停損，不算結束。照「全部賣出」的規則只賣一部分，剩下的還在，期限照算
const dfAuto=T=>!!(S.pxa||{})[cU(T.code)];
function dfSync(T){const F=T.df;if(!F)return 0;const px=dfPx(T),K=F.keys||[],st=stStrat(S,T.sid);
 const live=K.filter(k=>{const a=exAckOf(T,k),r=k=='stop'?{frac:1}:dfRule(T,k);if(!r&&st)return false;if(!a||!(a.k=='skip'||a.k=='sell'&&(!r||r.frac===1)))return false;return!(k=='stop'&&num(F.from)!=null&&px!=null&&dfAuto(T)&&px>num(F.from))});
 if(live.length==K.length&&K.length)return 0;for(const k of K)if(k=='stop'&&!live.includes(k)&&T.exAck&&(T.exAck.stop||{}).k=='skip')delete T.exAck.stop;
 if(live.length)F.keys=live;else delete T.df;return 1}
// 期限到了、規則還成立：沒有寫新理由就照規則賣
const dfDue=T=>!!(T&&T.status=='hold'&&T.df&&T.df.by<=TODAY&&(T.df.keys||[]).length);
// 改版前的「不照做」：規則還成立，但沒有防線和期限。回傳那條規則，沒有＝null
function dfOld(T){if(!T||T.status!='hold'||T.df||dfBrk(T)||typeof exEval!='function')return null;return exEval(T).find(x=>x.r&&x.r.v===true&&(exAckOf(T,x.key)||{}).k=='skip')||null}

// ---------- 手動改停損價（論點卡、個股頁共用，thlog.js 在離開欄位時呼叫）
// 持有中只能往上；往下改整檔 1 次。回傳 null 不用管、false 不准、{w,why} 准（寫進修改紀錄）
// 基準：今天第一次手動改之前的值（當天打錯可以改回來，不算）
function dfBase(T,o){const b=num(o),t=dfD(new Date().toISOString()),d=dfLogs(T).find(r=>dfD(r.at)==t&&r.src=='m'&&r.w!='df0'&&r.w!='df1');if(!d)return b;const x=num(d.o);return x==null?null:b==null?x:Math.min(b,x)}
function dfEdit(T,o,n){if(!T||T.status!='hold')return null;const a=num(o),v=num(n);if(v==null){if(a==null)return null;toast('持有中的論點要有停損價',0);return false}
 if((stPerf(S,T).first||'')>=TODAY&&!stHasStop(stStrat(S,T.sid)))return null;   // 不歸類、沒有預設停損的：買進當天還在設定
 const b=dfBase(T,o);if(b==null||a!=null&&v>=a)return null;if(v>=b)return{w:'ok'};
 const z=dfCan(T,1);if(!z.ok){toast(z.why,0);return false}
 const px=dfPx(T),q=dfQ(T),s=prompt(`${T.id} 停損往下改：${f2(a??b)} → ${f2(v)}${q?`，跌到新的停損會多賠約 ${R(Math.round(q*((a??b)-v)))} 元`:''}。\n整檔只能往下改 ${DF_MAX} 次，改了就不能再往下改${px!=null&&v>=px?'（新的停損還是高於現價）':''}。\n寫一句原因（按取消就不改）：`,'');
 if(s==null||!s.trim()){toast('沒有改停損',0);return false}return{w:'df1',why:s.trim()}}

// ---------- 買進之後的停損
// 停損用的均價：加碼把均價拉低時，停損不跟著降（只能往上）。例外：策略寫「依序加碼」、依據選「照計畫加碼」的計畫批次，照新均價算
const dfSeq=st=>/依序/.test(String(st&&st.entry||''));
const dfPlanBuy=(T,x)=>!!x&&dfSeq(stStrat(S,T.sid))&&x.rs=='plan'&&!/^規則外加碼/.test(String(x.note||''))&&(T.plan||[]).some(r=>r.tid==x.id);
function dfAvg(T){const ev=stThesisEvents(S,T).filter(e=>(e.k=='buy'||e.k=='sell'||e.k=='sdiv')&&e.d&&e.d<=TODAY).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0),P=new Set((S.trades||[]).filter(x=>x.thesisId==T.id&&x.k=='buy'&&dfPlanBuy(T,x)).map(x=>x.id));let q=0,c=0,f=null;
 for(const e of ev){if(e.k=='buy'){const had=q>1e-4;q+=e.q;c+=e.g+e.fee;if(!(q>0))continue;const a=c/q;f=!had||f==null||e.d<DF_FROM||P.has(e.id)?a:Math.max(f,a)}
  else if(e.k=='sell'){const u=Math.min(e.q,q);if(u<=0)continue;c-=c/q*u;q-=u;if(q<=1e-4){q=0;c=0;f=null}}
  else if(q>0){const a=c/q;q+=e.q;if(f!=null&&a>0)f*=(c/q)/a}}
 return q>0&&f!=null?f:null}
// 買進寫好之後調整停損價。was：'plan' 第一次買（規劃中的、或剛用策略新建的）。回傳新的停損價，沒有改＝null。不歸類自己填，不動
// 記進修改紀錄（src:'app'、tr 哪一筆買進、sg 那一筆的內容）：之後那一筆改了或刪了，dfReBuy 會退回再重算
const dfSg=x=>[x.dt,num(x.q),num(x.px)].join('|');
function dfOnBuy(T,x,was){if(!T||stIsU(T))return null;const st=stStrat(S,T.sid),px=num(x.px);if(!st||!(px>0))return null;const cur=num(T.stop);
 const set=v=>{if(v==null||v===cur)return null;const o=T.stop;T.stop=v;if(typeof tlAdd=='function')tlAdd(S,{id:T.id,f:'stop',o,n:v,src:'app',tr:x.id,sg:dfSg(x),...(was=='plan'?{p:1}:{})});return v};
 if(was=='plan'){const z=stHasStop(st)?stStopCalc(st,T.code,px):null;return z?set(z.v):null}
 const pct=num(st.stopPct),p=stPerf(S,T),now=dfPx(T);if(!pct||!(p.q>0))return null;const v=+(p.cost/p.q*(1-pct/100)).toFixed(2);
 if(now!=null&&v>=now)return null;   // 算出來已經在現價之上：不動，照原本的停損看
 if(cur==null||v>cur)return set(v);return dfPlanBuy(T,x)&&!T.df&&!dfBrk(T)&&!dfLow(T).length&&!dfHad(T)?set(v):null}
// 停損是最近一筆買進帶動的，那一筆後來改了價格、股數、日期，或刪掉了：退回買進前的停損，再照新的算（stSync 呼叫，所有改交易的入口都管得到）
function dfReBuy(T){const L=dfLogs(T),z=L[L.length-1];if(!z||z.src!='app'||!z.tr||!z.sg)return 0;const x=(S.trades||[]).find(t=>t.id==z.tr);if(x&&dfSg(x)==z.sg)return 0;
 if(!x){if(num(z.o)==null)return 0;S.thLog.splice(S.thLog.indexOf(z),1);T.stop=num(z.o);return 1}
 if(!(num(x.px)>0)||!(num(x.q)>0))return 0;S.thLog.splice(S.thLog.indexOf(z),1);T.stop=num(z.o)??'';dfOnBuy(T,x,z.p?'plan':'hold');return 1}
// 已跌破停損不能加碼：回傳原因，可以加碼＝空字串
function dfNoAdd(T){if(!T||T.status!='hold')return'';const px=dfPx(T),s=num(T.stop),F=T.df,SY=F?null:dfSY(T);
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
function dfOpen(id,key,how,mode){const T=stThesis(S,id);if(!T||T.status!='hold')return false;if(!mode&&!dfLive(T,key))return false;if(dfDue(T)&&mode!='fill')mode='ext';
 const cur=dfEff(T),brk=dfBrk(T),can=brk?dfCan(T):null;if(dfLock(T)){dfVio(id,'stop');return true}
 const B=dfBy(T),F=T.df,a=exAckOf(T,key),live=F&&F.by>TODAY,from=typeof asCur!='undefined'&&asCur&&$('asOv')&&$('asOv').style.display=='flex'?{c:asCur.c,ac:asCur.ac}:null;
 DFF={id,key,mode:mode||'',how:how||'',n:mode=='fill'&&a?String(a.n||''):'',px:cur!=null&&!brk?String(cur):'',by:live&&F.by<B.d?F.by:B.d,byT:live&&F.by<B.d?'原本的期限':B.t,brk,can,from};
 asOvOpen(dfFormHtml(T),'df');dfHint();return true}
function dfFormHtml(T){const F=DFF,x=T.df,c=cU(T.code),px=dfPx(T),cur=dfEff(T),ti=F.mode=='ext'?'不照做到期：要不要延長':F.mode=='fill'?'補最後防線和期限':F.how=='keep'?'評估後先續抱':'不照做';
 const back=F.from?`asStock('${c}','${F.from.ac}')`:'asClose()';
 return`<div class=ovh><button onclick="${back}">✕</button><b>${ti}：${esc(c)} ${esc(nameOf(c))}</b></div>
  <div>${esc(T.id)}｜${esc(dfName(T,F.key))}</div><div class=h>現價 ${px!=null?f2(px):'—'}${cur!=null?`｜${x?'最後防線':'停損價'} ${f2(cur)}${F.brk?'（已跌破）':''}`:''}</div>
  ${typeof exSysHtml=='function'?exSysHtml(T,'h'):''}
  ${F.mode=='ext'&&x?`<div class=wn>${ckMD(x.d)} 的原因：${esc(x.n||'（沒寫）')}</div><div class=h>沒有新的、有數字的理由，就照規則賣。延長時最後防線只能往上。</div>`:''}
  <label>${F.mode=='ext'?'新的理由（要有數字）':F.how=='keep'?'為什麼續抱':'為什麼不照做'}<textarea rows=3 style="width:100%" placeholder="寫得出數字最好，例如：11 月營收年增 20%，毛利率沒有下滑" oninput="DFF.n=this.value">${esc(F.n)}</textarea></label>
  <label>最後防線價（收盤跌破就賣）<input type=number step=any inputmode=decimal value="${esc(F.px)}" oninput="DFF.px=this.value;dfHint()"></label><div class=h id=dfH></div>
  <label>期限<input type=date value="${F.by}" min="${ckAddD(TODAY,1)}" max="${ckAddD(TODAY,DF_CAP)}" oninput="DFF.by=this.value"></label><div class=h>預設：${esc(F.byT)}。到期要重新決定，沒有寫新理由就照規則賣。</div>
  <div class=asbtn><button class=pri onclick="dfGo()">儲存</button><button onclick="${back}">取消</button></div>`}
window.dfHint=()=>{const el=$('dfH'),F=DFF;if(!el||!F)return;const T=stThesis(S,F.id),v=num(F.px),px=dfPx(T),cur=dfEff(T),q=dfQ(T),L=[];
 if(v!=null&&px!=null&&v<px&&q)L.push(`跌到 ${f2(v)} 再賣，比現在賣多賠約 <b>${R(Math.round(q*(px-v)))}</b> 元${F.brk&&cur!=null?`；比原本的停損 ${f2(cur)} 多賠約 ${R(Math.round(q*(cur-v)))} 元`:''}。`);
 if(F.brk&&F.can)L.push(F.can.first?'第一次設最後防線。之後整檔只能再往下改 1 次。':'<b class=wn>這是最後一次往下改</b>：改完再跌破就照規則賣。');else if(cur!=null)L.push(`${f2(cur)} 還沒跌破，最後防線不能比它低。`);el.innerHTML=L.join('<br>')};
window.dfGo=()=>{const F=DFF;if(!F)return;const T=stThesis(S,F.id);if(!T)return;const e=dfPut(T,F.key,F,F.mode);if(e){toast(e,0);return}
 DFF=null;save();stBuild();upd();if(F.from)asStock(F.from.c,F.from.ac);else asClose();if(typeof asCalc=='function')asCalc();toast(`已記下：收盤跌破 ${f2(num(T.stop))} 就賣，期限 ${ckMD(T.df.by)}`,0)};
// 防線不能再改、又沒賣：只能記原因（標成沒有照規則），只對這一天有效，明天還沒賣會再提醒
window.dfVio=(id,key)=>{const T=stThesis(S,id);if(!T)return;const w=dfLock(T)||'停損不能再往下改',n=prompt(`${T.id} ${cU(T.code)} ${nameOf(T.code)}：${w}。照規則要賣。\n還是沒賣的話，寫一句原因（會記成沒有照規則；明天還沒賣會再提醒）：`,'');if(n==null)return;if(!n.trim()){toast('請寫一句原因',0);return}
 exMark(T,key||'stop','skip',n.trim());T.exLog[T.exLog.length-1].vio=T.exAck[key||'stop'].vio=1;save();upd();if(typeof asCalc=='function')asCalc();if(typeof exReStock=='function')exReStock();toast('已記下原因：沒有照規則',0)};
// 個股頁、完整論點：不照做的狀態
function dfHtml(T){if(!T||T.status!='hold')return'';const F=T.df,L=dfLow(T),o=F?null:dfOld(T),due=dfDue(T);
 const low=L.length?`<div class=h>停損往下改過 ${L.length} 次（${L.map(r=>`${ckMD(dfD(r.at))} ${esc(r.o)} → ${esc(r.n)}`).join('、')}），不能再往下改。</div>`:'';
 if(F)return`<div class="asck ckc"><b>⏸ 不照做中</b> <span class=h>${ckMD(F.d)} 起</span><div>收盤跌破 <b>${T.stop!==''&&T.stop!=null?f2(num(T.stop)):'—'}</b> 就賣｜期限 <b class="${due?'bad':''}">${ckMD(F.by)}${due?'（到了）':''}</b></div><div class=h>原因：${esc(F.n||'（沒寫）')}${F.d==TODAY?` <button class=lk onclick="exUndo('${T.id}','${F.keys[0]}')">撤銷（只限今天）</button>`:''}</div>${low}${due?`<div class=asbtn><button class=ckmb onclick="exDecide('${T.id}','${F.keys[0]}','sell')">照規則賣出</button><button class=ckmb onclick="dfOpen('${T.id}','${F.keys[0]}','','ext')">${dfLock(T)?'還是沒賣…':'延長…'}</button></div>`:''}</div>`;
 if(o)return`<div class="asck ckc">⏸ 「${esc(o.lb||'出場條件')}」之前選了不照做，還沒有最後防線和期限 <button class=lk onclick="dfOpen('${T.id}','${o.key}','','fill')">補填</button>${low}</div>`;
 return low}
