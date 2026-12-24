// 期貨（大台、小台、微台）：計算核心（純函式；不讀寫畫面）
// 規格：專案文件〈規劃_微台取代0050〉第五～七節。原則：金額用權益（期貨帳戶裡實際有的錢），風險用曝險（口數 × 價格 × 每點金額）。
// App 只量測、試算、提醒，不設硬上限；沒有期貨資料（S.fut 不存在或 on 不是 true）時，任何數字都和沒有這個檔案時相同。
// 金額單位：元。投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

const FUT_V=1;
const FUT_P={TMF:{n:'微台',m:10},MTX:{n:'小台',m:50},TX:{n:'大台',m:200}};   // 三種都追加權指數、結算價相同，只有每點金額不同
const FUT_TAX=0.00002;                                                       // 期交稅：股價類期貨每邊十萬分之二
const futN=v=>(v===''||v==null||isNaN(+v))?null:+v;
const futMul=p=>(FUT_P[p]||FUT_P.TMF).m;
const futOn=S=>!!(S&&S.fut&&S.fut.on===true&&Array.isArray(S.fut.accts));
function futDef(){return{v:FUT_V,on:true,accts:[],trades:[],flows:[],px:{},resv:{cash:'',codes:[]},
 set:{fee:'',eqOn:1,eqLo:35,eqHi:65,roll:5,main:'fut'},tgt:{},tlog:[]}}
function futAcctDef(id,name){return{id,name:name||'',mode:'ledger',eq:'',eqD:'',pos:[]}}
const futNewId=(L,p)=>{let k=1;while((L||[]).some(o=>o.id==p+k))k++;return p+k};
const FUT_SC={fut:'期貨組合',pas:'被動部位',tw:'台股全部',all:'全帳戶（含信貸）'};
// 月份 YYYYMM → 顯示用
const futYm=ym=>{ym=String(ym||'');return ym.length==6?ym.slice(0,4)+'/'+ym.slice(4):ym};
// 結算日：交割月份第 3 個星期三
function futExp(ym){ym=String(ym||'');const y=+ym.slice(0,4),m=+ym.slice(4,6);if(!y||!m)return'';const d=new Date(Date.UTC(y,m-1,1));const w=d.getUTCDay(),first=1+((3-w+7)%7);
 return y+'-'+String(m).padStart(2,'0')+'-'+String(first+14).padStart(2,'0')}

// 一筆交易的手續費與期交稅（元）。fee／tax 有填就用填的；沒填依設定的每口手續費、期交稅率估算
// 轉倉是兩邊（近月平倉＋遠月開倉）
function futCost(S,x,px1,px2){const q=futN(x.q)||0,m=futMul(x.prod),legs=x.k=='roll'?2:1,fs=futN((S.fut&&S.fut.set||{}).fee)||0;
 const fee=futN(x.fee)??Math.round(fs*q*legs);
 const tax=futN(x.tax)??(Math.round((px1||0)*m*q*FUT_TAX)+(x.k=='roll'?Math.round((px2||0)*m*q*FUT_TAX):0));
 return{fee,tax}}

// 帳本模式：照交易紀錄算到 asOf 的部位、已實現損益、手續費、期交稅
// 轉倉只填價差單成交價（遠月 − 近月）時，近月平倉價用持有均價：總權益只看價差，近月用什麼價格不影響
function futBook(S,acct,asOf){const P={},R={real:0,fee:0,tax:0,adj:0,warn:[]},key=(p,ym,sd)=>p+'|'+ym+'|'+sd;
 const L=(S.fut.trades||[]).map((x,i)=>({x,i})).filter(o=>o.x.dt&&o.x.dt<=asOf&&(o.x.acct||'')==(acct.id||'')).sort((a,b)=>a.x.dt==b.x.dt?a.i-b.i:(a.x.dt>b.x.dt?1:-1));
 const take=(k,q,px,m,sd)=>{const o=P[k];if(!o||o.q<=0){R.warn.push('平倉口數比持有多');return null}const u=Math.min(q,o.q),avg=o.c/o.q;R.real+=(px-avg)*u*m*sd;o.c-=avg*u;o.q-=u;if(u<q)R.warn.push('平倉口數比持有多');return avg};
 for(const{x}of L){if(x.k=='adj'){R.adj+=futN(x.amt)||0;continue}   // 對帳調整（F4）：券商權益和 App 估算的差額（利息、手續費尾數、漏記），直接加減權益
  const q=futN(x.q)||0,m=futMul(x.prod),sd=+x.side==-1?-1:1,p=x.prod||'TMF';if(q<=0)continue;
  if(x.k=='open'){const px=futN(x.px)||0,k=key(p,x.ym,sd),o=P[k]||(P[k]={prod:p,ym:String(x.ym),side:sd,q:0,c:0});o.q+=q;o.c+=px*q;const c=futCost(S,x,px);R.fee+=c.fee;R.tax+=c.tax}
  else if(x.k=='close'){const px=futN(x.px)||0;take(key(p,x.ym,sd),q,px,m,sd);const c=futCost(S,x,px);R.fee+=c.fee;R.tax+=c.tax}
  else if(x.k=='roll'){const k=key(p,x.ym,sd),o=P[k],avg=o&&o.q>0?o.c/o.q:0,p1=futN(x.px)??avg,spr=futN(x.spr),p2=futN(x.px2)??(spr!=null?p1+spr:p1);
   take(k,q,p1,m,sd);const k2=key(p,x.ym2,sd),o2=P[k2]||(P[k2]={prod:p,ym:String(x.ym2),side:sd,q:0,c:0});o2.q+=q;o2.c+=p2*q;const c=futCost(S,x,p1,p2);R.fee+=c.fee;R.tax+=c.tax}}
 R.pos=Object.values(P).filter(o=>o.q>0).map(o=>({prod:o.prod,ym:o.ym,side:o.side,q:o.q,avg:o.c/o.q}));return R}
// 快照模式：部位照券商畫面填
const futSnapPos=a=>(a.pos||[]).map(o=>({prod:o.prod||'TMF',ym:String(o.ym||''),side:+o.side==-1?-1:1,q:futN(o.q)||0,avg:futN(o.avg)})).filter(o=>o.q>0&&o.ym);
// 資金移轉（元，正＝轉進期貨帳戶）
const futFlowSum=(S,acct,from,to)=>(S.fut.flows||[]).filter(f=>(f.acct||'')==(acct.id||'')&&f.dt&&f.dt<=to&&(!from||f.dt>from)).reduce((a,f)=>a+(futN(f.amt)||0),0);

// 價格：M＝市場資料 {hist:{月份:[[日期,結算價]]}（期交所各月份一般交易時段結算價，F2）, tx:{ym,v,d}（台指期近月結算價，夜盤資料附的）, ix:{v,d}（加權指數收盤）, bm:d=>基準 ETF 在 d 的收盤（往前找）}
// 順序：只取 asOf 當天或之前、日期最新的；同一天依手填 → 結算價 → 台指期近月 → 加權指數收盤暫代。都比 asOf 新時（看過去的日子），用基準 ETF 漲跌換算
function futMark(S,ym,asOf,M){ym=String(ym||'');const C=[],mp=(S.fut.px||{})[ym];
 if(mp&&futN(mp.v)>0&&mp.d)C.push({v:+mp.v,d:mp.d,src:'m'});
 if(M&&M.hist&&Array.isArray(M.hist[ym])){let z=null;for(const x of M.hist[ym])if(x[0]<=asOf&&(!z||x[0]>z[0]))z=x;if(z&&+z[1]>0)C.push({v:+z[1],d:z[0],src:'st'});else{const f=M.hist[ym].filter(x=>+x[1]>0).sort((a,b)=>a[0]<b[0]?-1:1)[0];if(f)C.push({v:+f[1],d:f[0],src:'st'})}}
 if(M&&M.tx&&String(M.tx.ym)==ym&&M.tx.v>0&&M.tx.d)C.push({v:M.tx.v,d:M.tx.d,src:'tx'});
 if(M&&M.ix&&M.ix.v>0&&M.ix.d)C.push({v:M.ix.v,d:M.ix.d,src:'ix'});
 if(!C.length)return null;const ok=C.filter(c=>c.d<=asOf).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);
 // 加權指數只是暫代（沒有期現貨價差）：同月份的結算價在 4 天內時用結算價（例如晚上新的結算價還沒抓到、加權指數已經是今天的）
 if(ok.length&&ok[0].src=='ix'){const s=ok.find(c=>c.src=='st'||c.src=='m');if(s&&Date.parse(ok[0].d)-Date.parse(s.d)<=4*864e5)return s}
 if(ok.length)return ok[0];
 const c=C.sort((a,b)=>a.d<b.d?-1:1)[0];if(M&&typeof M.bm=='function'){const b0=M.bm(c.d),b1=M.bm(asOf);if(b0>0&&b1>0)return{v:c.v*b1/b0,d:asOf,src:'est'}}return null}

// 一個帳戶在 asOf 的狀態：部位（含現價與曝險）、權益、已實現、費用
function futAcctAt(S,a,asOf,M){const led=a.mode!='snap',B=led?futBook(S,a,asOf):{pos:futSnapPos(a),real:0,fee:0,tax:0,adj:0,warn:[]};let ex=0,un=0,miss=[],srcs=new Set();
 const pos=B.pos.map(o=>{let mk=futMark(S,o.ym,asOf,M);const m=futMul(o.prod);if(!mk&&o.avg>0){mk={v:o.avg,d:'',src:'avg'};miss.push(o.ym)}const r=Object.assign({},o,{m,mk});if(mk){r.ex=o.side*o.q*m*mk.v;r.un=o.avg!=null?(mk.v-o.avg)*o.side*o.q*m:null;ex+=r.ex;if(r.un!=null)un+=r.un;srcs.add(mk.src)}else miss.push(o.ym);return r});
 // 沒有任何價格時暫用均價算曝險（未實現 0），並列在 miss 提醒
 let eq=null,eqSrc='';
 if(led){eq=futFlowSum(S,a,null,asOf)+B.real-B.fee-B.tax+B.adj+un;eqSrc='book'}
 else{const e=futN(a.eq);if(e!=null&&a.eqD&&a.eqD<=asOf){eq=e+futFlowSum(S,a,a.eqD,asOf);eqSrc='snap';
  // 權益估算（F2）：填權益之後的價格變動 ×（多空 × 口數 × 每點金額）；兩個日期都有價格才算
  if(a.eqD<asOf){let dv=0,n=0;for(const o of pos){if(!o.mk)continue;const m0=futMark(S,o.ym,a.eqD,M);if(!m0||m0.src=='est'&&o.mk.src=='est')continue;dv+=(o.mk.v-m0.v)*o.side*o.q*o.m;n++}if(n){eq+=dv;eqSrc='est'}}}}
 return{id:a.id,name:a.name,mode:led?'ledger':'snap',pos,ex,un,real:B.real,fee:B.fee,tax:B.tax,adj:B.adj,eq,eqSrc,eqD:led?'':a.eqD,miss,src:[...srcs],warn:B.warn}}
// 全部期貨帳戶合計
function futAt(S,asOf,M){if(!futOn(S))return null;const A=(S.fut.accts||[]).map(a=>futAcctAt(S,a,asOf,M));const sum=k=>A.reduce((t,a)=>t+(a[k]||0),0);
 const noEq=A.filter(a=>a.eq==null).map(a=>a.name||a.id);
 return{accts:A,ex:sum('ex'),un:sum('un'),real:sum('real'),fee:sum('fee'),tax:sum('tax'),adj:sum('adj'),eq:A.reduce((t,a)=>t+(a.eq||0),0),noEq,miss:[...new Set(A.flatMap(a=>a.miss))],
  pos:A.flatMap(a=>a.pos),long:A.flatMap(a=>a.pos).filter(o=>o.side>0).reduce((t,o)=>t+o.q,0),short:A.flatMap(a=>a.pos).filter(o=>o.side<0).reduce((t,o)=>t+o.q,0),
  src:[...new Set(A.flatMap(a=>a.src))],warn:[...new Set(A.flatMap(a=>a.warn))]}}

// 準備金（元）：第一層＝標記的被動現金金額（不超過被動現金）；第二層＝標記的代號（例如債券 ETF）的市值
function futResv(S,cashP,mvOf){const r=(S.fut&&S.fut.resv)||{},c1=Math.max(0,Math.min(futN(r.cash)||0,cashP==null?Infinity:Math.max(0,cashP)));
 let c2=0;for(const c of r.codes||[])c2+=Math.max(0,(mvOf&&mvOf(c))||0);return{t1:c1,t2:c2,t:c1+c2}}

// 四種曝險倍數。X＝{pMv 被動持股市值, aMv 主動持股市值, cashP, cashA 交割戶現金, rem 剩餘本金, eq 期貨權益, ex 期貨曝險（多正空負）, resv 準備金}
// 期貨組合＝期貨曝險 ÷（期貨權益＋準備金）；被動＝（被動持股＋期貨曝險）÷（被動持股＋被動現金＋期貨權益）；
// 台股全部＝（持股＋期貨曝險）÷（持股＋現金＋期貨權益）；全帳戶＝（持股＋期貨曝險）÷（持股＋現金＋期貨權益 − 剩餘本金）
function futLevs(X){const d=(a,b)=>b>0?a/b:null,pM=X.pMv||0,aM=X.aMv||0,cP=X.cashP||0,cA=X.cashA||0,eq=X.eq||0,ex=X.ex||0;
 return{fut:d(ex,eq+(X.resv||0)),pas:d(pM+ex,pM+cP+eq),tw:d(pM+aM+ex,pM+aM+cP+cA+eq),all:d(pM+aM+ex,pM+aM+cP+cA+eq-(X.rem||0))}}

// 槓桿試算：目前狀態 X、要算的倍數 sc、目標 L、每口曝險 per（元，正數）、方向 side；回傳附近幾個口數的倍數
// 新增口數的錢從哪來：期貨組合與被動都假設從被動現金轉進期貨帳戶（被動資金不變），所以只有曝險變
// nMin：最多可以減幾口（負數；例如持有 2 口多單就是 -2），口數是相對現在的增減
function futCalcN(X,sc,L,per,side,nMin){const now=futLevs(X)[sc];if(!(per>0))return null;side=side==-1?-1:1;nMin=Math.min(0,Math.round(nMin||0));const base=X.ex||0,rows=[];
 const at=n=>{const Y=Object.assign({},X,{ex:base+side*n*per});return futLevs(Y)[sc]};let best=0,bd=Infinity;
 for(let n=nMin;n<=200;n++){const v=at(n);if(v==null)continue;const g=Math.abs(v-L);if(g<bd){bd=g;best=n}if(v>L&&n>best+1&&n>0)break}
 for(let n=Math.max(nMin,best-1);n<=best+1;n++){const v=at(n);if(v!=null)rows.push({n,v,ex:base+side*n*per})}return{now,best,rows}}
// 建倉試算（2026-12-24）：這些曝險要開 x 倍 → 期貨帳戶要放多少、另外留多少備用
// o＝{ex 曝險（元）, x 倍數, eqT 期貨帳戶放曝險的幾成, im／mm 全部部位的原始／維持保證金（元，沒有資料＝null）, eq 期貨帳戶現在的權益, cash 被動交割戶現金（null＝沒填）, t2 已經標記成備用的代號市值, keep＝1：期貨帳戶的錢先不動（口數不變、比例還在提醒範圍內）}
// need 要準備的錢＝曝險 ÷ 倍數；acct 放期貨帳戶（最多曝險的 eqT）；rest 其餘留在被動現金備用；move 要轉進（負＝可以轉回）；short 還差多少
// call 大盤跌幾成會被追繳；callAll 把備用的錢都補進去可以撐到幾成；low 期貨帳戶的錢低於原始保證金（下不了單）
function futPlan(o){const ex=Math.max(0,o.ex||0),need=o.x>0?ex/o.x:0,eq=o.eq||0,acct=o.keep?eq:Math.min(need,ex*(o.eqT>0?o.eqT:0.5)),spare=Math.max(0,need-acct),t2=Math.min(spare,o.t2||0),rest=spare-t2,move=acct-eq,r=v=>ex>0&&o.mm!=null?(v-o.mm)/ex:null;
 return{ex,need,acct,spare,rest,t2,move,short:o.cash==null?null:Math.max(0,move+rest-o.cash),call:r(acct),callAll:r(Math.max(need,acct)),low:o.im!=null&&ex>0&&acct<o.im}}
// 可以交易的契約月份：最近 3 個月份＋之後 3 個季月；已經過結算日的不列
function futMonths(asOf){const L=[];let ym=String(asOf).slice(0,7).replace('-','');if(futExp(ym)<asOf)ym=futYmAdd(ym,1);for(let i=0;i<3;i++)L.push(futYmAdd(ym,i));for(let y=futYmAdd(ym,3);L.length<6;y=futYmAdd(y,1))if(+y.slice(4)%3==0)L.push(y);return L}
// 結算日前 k 個交易日是哪一天（開始提醒轉倉的日子）
function futBack(exp,k,hol){const t=new Date(exp+'T00:00:00Z');for(let i=0;i<60;i++){const d=t.toISOString().slice(0,10);if(futTd(d,exp,hol)>=k)return d;t.setUTCDate(t.getUTCDate()-1)}return exp}
// 新部位預設的月份：離結算日還超過提醒天數的最近一個月份
function futMonDef(S,asOf,hol){const k=Math.max(1,futN((S.fut&&S.fut.set||{}).roll)??5),L=futMonths(asOf);return L.find(ym=>futTd(asOf,futExp(ym),hol)>k)||L[0]}
// 真的有期貨資料（部位、交易、資金移轉或填過權益）；只是打開試算不算
const futHas=S=>futOn(S)&&(!!(S.fut.trades||[]).length||!!(S.fut.flows||[]).length||S.fut.accts.some(a=>a.mode=='snap'&&((a.pos||[]).length||futN(a.eq)!=null)));
// 期貨帳戶權益占曝險 → 大盤跌多少會被追繳、強制平倉（保證金占曝險：原始 im、維持 mm，強制平倉＝權益低於原始保證金的 25%）
function futCall(eq,ex,im,mm){if(!(ex>0)||eq==null)return null;const call=mm>0?(eq-mm)/ex:null,liq=im>0?(eq-im*0.25)/ex:null;return{r:eq/ex,call,liq}}
// 期貨損益合計（權益 − 淨轉入）
const futPl=(S,F,asOf)=>F?F.eq-(S.fut.accts||[]).reduce((t,a)=>t+(a.mode!='snap'?futFlowSum(S,a,null,asOf):0),0):0;
// 前一個平日（期交所夜盤的 tradeDate 是下一個交易日，它的參考價是前一個一般交易時段的結算價）
function futPrevBD(d){const t=new Date(d+'T00:00:00Z');if(isNaN(t))return d;do{t.setUTCDate(t.getUTCDate()-1)}while(t.getUTCDay()==0||t.getUTCDay()==6);return t.toISOString().slice(0,10)}
// 網頁上有的市場資料 → futMark 用的 M（測試環境沒有這些全域變數時回傳空物件）
function futMk(S){const M={};
 try{const f=typeof FUTMK!='undefined'&&FUTMK&&FUTMK.fut;if(f){if(f.hist)M.hist=f.hist;if(f.margin)M.mg=f.margin}}catch(e){}
 try{const t=typeof FUTMK!='undefined'&&FUTMK&&FUTMK.tx;if(t&&t.contract&&+t.ref>0&&t.tradeDate){const ym=String(t.contract).split(/\s+/)[1]||'';if(/^\d{6}$/.test(ym))M.tx={ym,v:+t.ref,d:futPrevBD(t.tradeDate)}}}catch(e){}
 try{const k=typeof CK!='undefined'&&CK&&CK.mkt;if(k&&k.taiex&&+k.taiex.c>0&&k.d)M.ix={v:+k.taiex.c,d:k.d}}catch(e){}
 try{if(typeof PXH!='undefined'&&S){const bm=cU(S.bm||'0050')||'0050';M.bm=d=>{let bd='';for(const k in PXH)if(k<=d&&k>bd&&PXH[k][bm]!=null)bd=k;return bd?+PXH[bd][bm]:null}}}catch(e){}
 return M}

// 保證金（元）：設定有填（微台每口）就用設定；沒填用期交所公告（M.mg）。回傳 {im, mm, src}
function futMgOf(S,pos,M){const im=futN((S.fut.set||{}).im),mm=futN((S.fut.set||{}).mm);let I=0,Mn=0,src='';
 if(im>0&&mm>0){for(const o of pos){const k=futMul(o.prod)/10;I+=im*k*o.q;Mn+=mm*k*o.q}src='set'}
 else if(M&&M.mg){for(const o of pos){const g=M.mg[o.prod]||(M.mg.TMF?{im:M.mg.TMF.im*futMul(o.prod)/10,mm:M.mg.TMF.mm*futMul(o.prod)/10}:null);if(!g)return null;I+=g.im*o.q;Mn+=g.mm*o.q}src='taifex'}
 else return null;return{im:I,mm:Mn,src}}
// 交易日（週一到週五，扣掉休市日 hol＝['YYYY-MM-DD',…]）：從 a（不含）到 b（含）有幾個
function futTd(a,b,hol){const H=new Set(hol||[]);let n=0;const t=new Date(a+'T00:00:00Z'),e=new Date(b+'T00:00:00Z');if(isNaN(t)||isNaN(e))return null;if(e<=t)return 0;
 while(t<e){t.setUTCDate(t.getUTCDate()+1);const w=t.getUTCDay(),d=t.toISOString().slice(0,10);if(w&&w<6&&!H.has(d))n++}return n}
const futYmAdd=(ym,k)=>{const y=+String(ym).slice(0,4),m=+String(ym).slice(4,6)-1+k;return(y+Math.floor(m/12))+String(((m%12)+12)%12+1).padStart(2,'0')};
// 明天要做的事（F2）：轉倉、到期、權益比例、目標與提醒線、保證金調整、快照權益太舊。只提醒，不擋
// ctx＝{F, L（四種倍數）, hol, seenMg（已看過的保證金公告日期）}
function futTodo(S,ctx,asOf,M){const F=ctx.F,st=S.fut.set||{},cards=[],watch=[];if(!F)return{cards,watch};
 const rd=Math.max(1,futN(st.roll)??5),G={};for(const o of F.pos){const k=o.prod+'|'+o.ym+'|'+o.side;(G[k]||(G[k]={prod:o.prod,ym:o.ym,side:o.side,q:0})).q+=o.q}
 for(const g of Object.values(G)){const exp=futExp(g.ym);if(!exp)continue;
  if(exp<asOf){watch.push({k:'exp',t:`${(FUT_P[g.prod]||{}).n||g.prod} ${futYm(g.ym)} 已在 ${exp} 結算，部位應該已經現金結算：記一筆平倉（結算價）`});continue}
  const td=futTd(asOf,exp,ctx.hol);if(td==null||td>rd)continue;const ym2=futYmAdd(g.ym,1),h=M&&M.hist||{},z=a=>a&&a.length?a[a.length-1]:null,s1=z(h[g.ym]),s2=z(h[ym2]);
  cards.push({prod:g.prod,ym:g.ym,ym2,side:g.side,q:g.q,exp,td,today:exp==asOf,spr:s1&&s2&&s1[0]==s2[0]?Math.round((s2[1]-s1[1])*100)/100:null,sprD:s1&&s2&&s1[0]==s2[0]?s1[0]:''})}
 if(F.ex){const r=F.eq/Math.abs(F.ex),lo=futN(st.eqLo)??35,hi=futN(st.eqHi)??65,mid=(lo+hi)/200;
  if(+st.eqOn!==0&&r*100<lo)watch.push({k:'eq',t:`期貨權益占曝險 ${(r*100).toFixed(0)}%，低於你設的 ${lo}%：補到 ${(mid*100).toFixed(0)}% 約要轉進 ${Math.round((mid*Math.abs(F.ex)-F.eq)/1e3)/10} 萬`});
  else if(+st.eqOn!==0&&r*100>hi)watch.push({k:'eq',t:`期貨權益占曝險 ${(r*100).toFixed(0)}%，高於你設的 ${hi}%：可以移回準備金約 ${Math.round((F.eq-mid*Math.abs(F.ex))/1e3)/10} 萬`})}
 for(const sc in (S.fut.tgt||{})){const tg=S.fut.tgt[sc],v=ctx.L&&ctx.L[sc];if(!tg||v==null)continue;
  if(futN(tg.warn)!=null&&v>=+tg.warn)watch.push({k:'warn',t:`${FUT_SC[sc]} ${v.toFixed(2)} 倍，到了你設的提醒線 ${(+tg.warn).toFixed(2)}`});
  else if(futN(tg.band)!=null&&futN(tg.L)!=null&&Math.abs(v-tg.L)>tg.band)watch.push({k:'band',t:`${FUT_SC[sc]} ${v.toFixed(2)} 倍，超出目標 ${(+tg.L).toFixed(2)} ± ${(+tg.band).toFixed(2)}`})}
 const mg=M&&M.mg;if(mg&&mg.d&&F.pos.length&&mg.d!=ctx.seenMg&&mg.d>=new Date(Date.parse(asOf)-7*864e5).toISOString().slice(0,10)&&mg.TMF)
  watch.push({k:'mg',d:mg.d,t:`期交所公告的保證金（${mg.d}）：微台原始 ${Math.round(mg.TMF.im).toLocaleString()}、維持 ${Math.round(mg.TMF.mm).toLocaleString()} 元${futN(st.im)>0?'；你在設定填的是 '+Math.round(+st.im).toLocaleString()+'，要不要更新':''}`});
 for(const a of F.accts)if(a.mode=='snap'&&a.eqD&&a.pos.length&&futTd(a.eqD,asOf,ctx.hol)>5)watch.push({k:'snap',t:`期貨帳戶「${a.name||a.id}」的權益是 ${a.eqD} 填的，${a.eqSrc=='est'?'現在用價格變動估算':'還沒有價格可以估算'}；有空照券商畫面更新`});
 return{cards,watch}}

// ---------- F3
// 流動性要扣掉的錢（元）：期貨帳戶權益＋準備金（大跌時要拿去補保證金，不能同時拿來付月付金）。設定 resvLiq＝1 時不扣
function futLiqOut(S,F,cashP,mvOf){if(!futOn(S)||+(S.fut.set||{}).resvLiq===1)return{eq:0,t1:0,t2:0,t:0};const R=futResv(S,cashP,mvOf),eq=F?Math.max(0,F.eq||0):0;return{eq,t1:R.t1,t2:R.t2,t:eq+R.t}}
// 大跌時要補多少（元）：跌 d（0.1＝10%）後的權益、維持保證金、要補到維持保證金／補回目標比例 r0 的金額
function futDrop(F,mg,d,r0){if(!F||!(F.ex>0))return null;const ex1=F.ex*(1-d),eq1=F.eq-F.ex*d,mm=mg?mg.mm*(1):null;
 return{d,ex1,eq1,r1:ex1>0?eq1/ex1:null,call:mm!=null&&eq1<mm,toMm:mm!=null?Math.max(0,mm-eq1):null,toR:r0!=null?Math.max(0,ex1*r0-eq1):null}}
// 虧損上限各段的期貨動作（使用者自己選）：''＝不動、noadd 不加口數、half 口數減半、to1 降到期貨組合 1 倍、close 全部平倉
const FUT_TIER={'':'不動',noadd:'不加口數',half:'口數減半',to1:'降到 1 倍',close:'全部平倉'};
const FUT_TIER_DEF={l1:'noadd',l2:'',l3:'',l4:'close'};
const FUT_TIER_TH={l1:50,l2:75,l3:100,l4:150};
function futTierNow(S,used){if(used==null)return null;const T=Object.assign({},FUT_TIER_DEF,(S.fut&&S.fut.tier)||{});let k=null;for(const x of['l1','l2','l3','l4'])if(used>=FUT_TIER_TH[x])k=x;
 if(!k)return null;const acts=['l1','l2','l3','l4'].filter(x=>FUT_TIER_TH[x]<=used&&T[x]).map(x=>T[x]);const rank=['noadd','half','to1','close'],a=acts.sort((p,q)=>rank.indexOf(q)-rank.indexOf(p))[0]||'';return{k,act:a,th:FUT_TIER_TH[k]}}

// ---------- F4：績效、月結對帳
// 對帳（元）：帳本模式比較「券商權益」和 App 在同一天的估算；快照模式只記下券商權益（它本來就是照券商填的）
// 回傳 {est 估算, diff 券商 − 估算, ok 差額在容許範圍（100 元或權益的 0.1%，取大）}
function futRecCmp(S,acctId,dt,eq,M){const a=(S.fut.accts||[]).find(x=>x.id==acctId);if(!a)return null;const z=futAcctAt(S,a,dt,M),e=futN(eq);
 if(a.mode=='snap'||e==null||z.eq==null)return{est:z.eq,diff:null,ok:null,mode:a.mode=='snap'?'snap':'ledger'};const diff=e-z.eq;return{est:z.eq,diff,ok:Math.abs(diff)<=Math.max(100,Math.abs(e)*0.001),mode:'ledger'}}

// 期貨績效：和「同曝險 0050」比（只算帳本模式的帳戶；快照模式沒有交易紀錄）
// 同曝險 0050：每次口數變動（開倉、平倉；轉倉口數不變不調整）的那一天，假設改用現金持有和期貨曝險同金額的基準 ETF，之後股數不動（和期貨一樣跟著指數漲跌）；
// 除息日領現金股利（不再投入、不扣稅，和資產頁「和 0050 比」同一套）。
// 效率差＝期貨損益（權益 − 淨轉入）− 同曝險 0050 損益；也就是「微台組合報酬 − 平均槓桿 × 0050 報酬」換成金額。
// 拆解：手續費與期交稅（已知）、對帳調整（已知）、其他＝價差收斂（逆價差）、0050 內扣與追蹤差異、成分差異。準備金的收益已經在被動部位裡，不重複算。
// bm＝{px:d=>基準 ETF 在 d（含）以前最近的收盤, divs:[{d,dps}]}
function futPerf(S,asOf,M,bm){if(!futOn(S))return null;const A=(S.fut.accts||[]).filter(a=>a.mode!='snap');if(!A.length)return{none:'snap'};
 const tr=(S.fut.trades||[]).filter(x=>x.dt&&x.dt<=asOf&&A.some(a=>(a.id||'')==(x.acct||''))&&(x.k=='open'||x.k=='close'||x.k=='roll'));if(!tr.length)return{none:'empty'};
 const D=[...new Set(tr.filter(x=>x.k!='roll').map(x=>x.dt))].sort(),dv=((bm&&bm.divs)||[]).slice().sort((a,b)=>a.d<b.d?-1:1),px=d=>bm&&typeof bm.px=='function'?bm.px(d):null;
 const exAt=d=>{let X=0;for(const a of A){const z=futAcctAt(S,a,d,M);X+=z.ex||0}return X};
 let u=0,cost=0,div=0,di=0,miss=[],seg=[],last=null;
 for(const d of D){while(di<dv.length&&dv[di].d<=d){div+=u*dv[di].dps;di++}const b=px(d);if(!(b>0)){miss.push(d);continue}
  if(last)seg.push({d0:last.d,d1:d,v:last.v});const U=exAt(d)/b;cost+=(U-u)*b;u=U;last={d,v:u*b}}
 while(di<dv.length&&dv[di].d<=asOf){div+=u*dv[di].dps;di++}
 const bN=px(asOf);if(last)seg.push({d0:last.d,d1:asOf,v:last.v});
 const dd=(a,b)=>Math.max(0,(Date.parse(b)-Date.parse(a))/864e5),days=D.length?dd(D[0],asOf):0;
 const avgEx=days>0?seg.reduce((t,s)=>t+Math.abs(s.v)*dd(s.d0,s.d1),0)/days:(last?Math.abs(last.v):0);
 let plF=0,fee=0,adj=0,F0=null;for(const a of A){const z=futAcctAt(S,a,asOf,M);if(z.eq!=null)plF+=z.eq-futFlowSum(S,a,null,asOf);fee+=z.fee+z.tax;adj+=z.adj||0}
 const plB=bN>0&&!miss.length?u*bN+div-cost:null,diff=plB!=null?plF-plB:null,pct=diff!=null&&avgEx>0?diff/avgEx*100:null;
 const rolls=tr.filter(x=>x.k=='roll');let rc=0;for(const x of rolls){const c=futCost(S,x,futN(x.px)||0,(futN(x.px)||0)+(futN(x.spr)||0));rc+=c.fee+c.tax}
 return{first:D[0]||tr[0].dt,days,avgEx,plF,plB,div,diff,pct,ann:pct!=null&&days>=182.6?pct*365/days:null,fee,adj,other:diff!=null?diff+fee-adj:null,rolls:rolls.length,rollCost:rc,miss,snapN:(S.fut.accts||[]).length-A.length,bmNow:bN}}
