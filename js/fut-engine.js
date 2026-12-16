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
function futBook(S,acct,asOf){const P={},R={real:0,fee:0,tax:0,warn:[]},key=(p,ym,sd)=>p+'|'+ym+'|'+sd;
 const L=(S.fut.trades||[]).map((x,i)=>({x,i})).filter(o=>o.x.dt&&o.x.dt<=asOf&&(o.x.acct||'')==(acct.id||'')).sort((a,b)=>a.x.dt==b.x.dt?a.i-b.i:(a.x.dt>b.x.dt?1:-1));
 const take=(k,q,px,m,sd)=>{const o=P[k];if(!o||o.q<=0){R.warn.push('平倉口數比持有多');return null}const u=Math.min(q,o.q),avg=o.c/o.q;R.real+=(px-avg)*u*m*sd;o.c-=avg*u;o.q-=u;if(u<q)R.warn.push('平倉口數比持有多');return avg};
 for(const{x}of L){const q=futN(x.q)||0,m=futMul(x.prod),sd=+x.side==-1?-1:1,p=x.prod||'TMF';if(q<=0)continue;
  if(x.k=='open'){const px=futN(x.px)||0,k=key(p,x.ym,sd),o=P[k]||(P[k]={prod:p,ym:String(x.ym),side:sd,q:0,c:0});o.q+=q;o.c+=px*q;const c=futCost(S,x,px);R.fee+=c.fee;R.tax+=c.tax}
  else if(x.k=='close'){const px=futN(x.px)||0;take(key(p,x.ym,sd),q,px,m,sd);const c=futCost(S,x,px);R.fee+=c.fee;R.tax+=c.tax}
  else if(x.k=='roll'){const k=key(p,x.ym,sd),o=P[k],avg=o&&o.q>0?o.c/o.q:0,p1=futN(x.px)??avg,spr=futN(x.spr),p2=futN(x.px2)??(spr!=null?p1+spr:p1);
   take(k,q,p1,m,sd);const k2=key(p,x.ym2,sd),o2=P[k2]||(P[k2]={prod:p,ym:String(x.ym2),side:sd,q:0,c:0});o2.q+=q;o2.c+=p2*q;const c=futCost(S,x,p1,p2);R.fee+=c.fee;R.tax+=c.tax}}
 R.pos=Object.values(P).filter(o=>o.q>0).map(o=>({prod:o.prod,ym:o.ym,side:o.side,q:o.q,avg:o.c/o.q}));return R}
// 快照模式：部位照券商畫面填
const futSnapPos=a=>(a.pos||[]).map(o=>({prod:o.prod||'TMF',ym:String(o.ym||''),side:+o.side==-1?-1:1,q:futN(o.q)||0,avg:futN(o.avg)})).filter(o=>o.q>0&&o.ym);
// 資金移轉（元，正＝轉進期貨帳戶）
const futFlowSum=(S,acct,from,to)=>(S.fut.flows||[]).filter(f=>(f.acct||'')==(acct.id||'')&&f.dt&&f.dt<=to&&(!from||f.dt>from)).reduce((a,f)=>a+(futN(f.amt)||0),0);

// 價格：M＝市場資料 {tx:{ym,v,d}（台指期近月一般交易時段結算價）, ix:{v,d}（加權指數收盤）, bm:d=>基準 ETF 在 d 的收盤（往前找）}
// 順序：手填（該月份）→ 台指期結算價（同月份）→ 加權指數收盤暫代。只取 asOf 當天或之前的；都比 asOf 新時（看過去的日子），用基準 ETF 漲跌換算
function futMark(S,ym,asOf,M){ym=String(ym||'');const C=[],mp=(S.fut.px||{})[ym];
 if(mp&&futN(mp.v)>0&&mp.d)C.push({v:+mp.v,d:mp.d,src:'m'});
 if(M&&M.tx&&String(M.tx.ym)==ym&&M.tx.v>0&&M.tx.d)C.push({v:M.tx.v,d:M.tx.d,src:'tx'});
 if(M&&M.ix&&M.ix.v>0&&M.ix.d)C.push({v:M.ix.v,d:M.ix.d,src:'ix'});
 if(!C.length)return null;const ok=C.filter(c=>c.d<=asOf).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);if(ok.length)return ok[0];
 const c=C.sort((a,b)=>a.d<b.d?-1:1)[0];if(M&&typeof M.bm=='function'){const b0=M.bm(c.d),b1=M.bm(asOf);if(b0>0&&b1>0)return{v:c.v*b1/b0,d:asOf,src:'est'}}return null}

// 一個帳戶在 asOf 的狀態：部位（含現價與曝險）、權益、已實現、費用
function futAcctAt(S,a,asOf,M){const led=a.mode!='snap',B=led?futBook(S,a,asOf):{pos:futSnapPos(a),real:0,fee:0,tax:0,warn:[]};let ex=0,un=0,miss=[],srcs=new Set();
 const pos=B.pos.map(o=>{const mk=futMark(S,o.ym,asOf,M),m=futMul(o.prod),r=Object.assign({},o,{m,mk});if(mk){r.ex=o.side*o.q*m*mk.v;r.un=o.avg!=null?(mk.v-o.avg)*o.side*o.q*m:null;ex+=r.ex;if(r.un!=null)un+=r.un;srcs.add(mk.src)}else miss.push(o.ym);return r});
 let eq=null,eqSrc='';
 if(led){eq=futFlowSum(S,a,null,asOf)+B.real-B.fee-B.tax+un;eqSrc='book'}
 else{const e=futN(a.eq);if(e!=null&&a.eqD&&a.eqD<=asOf){eq=e+futFlowSum(S,a,a.eqD,asOf);eqSrc='snap'}}
 return{id:a.id,name:a.name,mode:led?'ledger':'snap',pos,ex,un,real:B.real,fee:B.fee,tax:B.tax,eq,eqSrc,eqD:led?'':a.eqD,miss,src:[...srcs],warn:B.warn}}
// 全部期貨帳戶合計
function futAt(S,asOf,M){if(!futOn(S))return null;const A=(S.fut.accts||[]).map(a=>futAcctAt(S,a,asOf,M));const sum=k=>A.reduce((t,a)=>t+(a[k]||0),0);
 const noEq=A.filter(a=>a.eq==null).map(a=>a.name||a.id);
 return{accts:A,ex:sum('ex'),un:sum('un'),real:sum('real'),fee:sum('fee'),tax:sum('tax'),eq:A.reduce((t,a)=>t+(a.eq||0),0),noEq,miss:[...new Set(A.flatMap(a=>a.miss))],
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
// 期貨帳戶權益占曝險 → 大盤跌多少會被追繳、強制平倉（保證金占曝險：原始 im、維持 mm，強制平倉＝權益低於原始保證金的 25%）
function futCall(eq,ex,im,mm){if(!(ex>0)||eq==null)return null;const call=mm>0?(eq-mm)/ex:null,liq=im>0?(eq-im*0.25)/ex:null;return{r:eq/ex,call,liq}}
// 期貨損益合計（權益 − 淨轉入）
const futPl=(S,F,asOf)=>F?F.eq-(S.fut.accts||[]).reduce((t,a)=>t+(a.mode!='snap'?futFlowSum(S,a,null,asOf):0),0):0;
// 前一個平日（期交所夜盤的 tradeDate 是下一個交易日，它的參考價是前一個一般交易時段的結算價）
function futPrevBD(d){const t=new Date(d+'T00:00:00Z');if(isNaN(t))return d;do{t.setUTCDate(t.getUTCDate()-1)}while(t.getUTCDay()==0||t.getUTCDay()==6);return t.toISOString().slice(0,10)}
// 網頁上有的市場資料 → futMark 用的 M（測試環境沒有這些全域變數時回傳空物件）
function futMk(S){const M={};
 try{const t=typeof FUTMK!='undefined'&&FUTMK&&FUTMK.tx;if(t&&t.contract&&+t.ref>0&&t.tradeDate){const ym=String(t.contract).split(/\s+/)[1]||'';if(/^\d{6}$/.test(ym))M.tx={ym,v:+t.ref,d:futPrevBD(t.tradeDate)}}}catch(e){}
 try{const k=typeof CK!='undefined'&&CK&&CK.mkt;if(k&&k.taiex&&+k.taiex.c>0&&k.d)M.ix={v:+k.taiex.c,d:k.d}}catch(e){}
 try{if(typeof PXH!='undefined'&&S){const bm=cU(S.bm||'0050')||'0050';M.bm=d=>{let bd='';for(const k in PXH)if(k<=d&&k>bd&&PXH[k][bm]!=null)bd=k;return bd?+PXH[bd][bm]:null}}}catch(e){}
 return M}
