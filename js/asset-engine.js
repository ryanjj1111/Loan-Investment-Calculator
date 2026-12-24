// 資產總覽的計算（只讀資料，不改任何信貸計算）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

// 交易依據（點選）
const AS_RS={buy:[['new','新建倉'],['plan','照計畫加碼'],['dip','逢低加碼'],['oth','其他']],sell:[['tp','停利'],['sl','停損'],['inv','理由失效'],['adj','調整部位'],['to','超過期限'],['oth','其他']]};
const AS_RS2EXIT={tp:'target',sl:'stop',inv:'invalid',to:'timeout',adj:'other',oth:'other'};
const asRsN=k=>{if(!k)return'';for(const t in AS_RS){const f=AS_RS[t].find(x=>x[0]==k);if(f)return f[1]}return''};
// 這檔股票目前進行中的論點（沒有就 null）
// 2026-11-12：同一檔同時間只屬於一個論點。萬一有兩個（舊資料或匯入），先取持有中、再取規劃中；同狀態取最早建立的
// （之前取「最新建立」，規劃中的新論點會把持有中的蓋掉）
const AS_THO={hold:0,plan:1};
const asThesisOf=(S,c)=>(S.theses||[]).filter(T=>T.status!='exit'&&cU(T.code)==cU(c)).sort((a,b)=>((AS_THO[a.status]??1)-(AS_THO[b.status]??1))||((a.created||'')<(b.created||'')?-1:(a.created||'')>(b.created||'')?1:String(a.id)<String(b.id)?-1:1))[0]||null;

// 券商成本（跟券商 App 一樣）：撥款前持股用「原始成本」，手續費「每月退回」時用交易當下收的全額手續費
function asHoldB(S){const H={},k=(ac,c)=>(ac=='a'?'a':'p')+'|'+c;
 if(hasInit(S))for(const r of S.init){const q=+r.q||0,c=cU(r.n);if(!q||!c)continue;const o=H[k(r.ac,c)]||(H[k(r.ac,c)]={q:0,cost:0,real:0,noC0:0});o.q+=q;if(num(r.c0)!=null)o.cost+=num(r.c0);else{o.cost+=q*(+r.px||0);o.noC0=1}}
 const L=(S.trades||[]).map((x,i)=>({x,i})).filter(o=>o.x.dt&&cU(o.x.n)).sort((a,b)=>a.x.dt==b.x.dt?a.i-b.i:(a.x.dt>b.x.dt?1:-1));
 for(const{x}of L){const o=H[k(x.ac,cU(x.n))]||(H[k(x.ac,cU(x.n))]={q:0,cost:0,real:0,noC0:0}),m=tradeAmt(S,x),f=S.feeMode=='month'&&num(x.fee)==null?Math.max(m.fee,fullFee(x)):m.fee,sh=num(x.q)||0;
  if(x.k=='buy'){o.q+=sh;o.cost+=m.g+f}else if(x.k=='sell'){const avg=o.q>0?o.cost/o.q:0,u=Math.min(sh,o.q);o.cost-=avg*u;o.real+=m.g-f-m.tax-avg*u;o.q-=u}else if(x.k=='sdiv')o.q+=sh}
 return H}
// 預估賣出費用（券商 App 的「預估損益」會先扣）：手續費 0.1425% 不打折＋證交稅
const asEstSell=(S,c,mv)=>mv>0?Math.floor(mv*0.001425)+Math.floor(mv*(/^00/.test(c)?S.stE:S.stS)/100):0;
// 每檔持股（部位＋代號）：股數、均價、成本、現價、市值、未實現、已實現、股利、手續費與稅
// cost／un＝撥款後（撥款前持股用撥款日收盤價，和信貸頁一致）；cb／ub＝券商成本（跟 App 一樣）
function asRows(S){const HB=asHoldB(S);const pxm=S.px||{},fee={};
 for(const x of S.trades||[]){if(!x.dt||!cU(x.n)||(x.k!='buy'&&x.k!='sell'))continue;const m=tradeAmt(S,x),k=(x.ac=='a'?'a':'p')+'|'+cU(x.n);fee[k]=(fee[k]||0)+m.fee+m.tax}
 return holdings(S).map(o=>{const c=cU(o.n),px=num(pxm[c]),open=o.q>0,mv=open&&px!=null?o.q*px:null,un=mv!=null?mv-o.cost:null,f=fee[o.ac+'|'+c]||0;
  const b=HB[o.ac+'|'+c]||{q:o.q,cost:o.cost,real:o.real,noC0:1},est=mv!=null?asEstSell(S,c,mv):0,ub=mv!=null?mv-b.cost-est:null;
  return{cb:b.cost,avgB:open&&b.q>0?b.cost/b.q:null,ub,ubp:ub!=null&&b.cost>0?ub/b.cost*100:null,realB:b.real,est,noC0:!!b.noC0&&(o.iq||0)>0,ac:o.ac,c,q:o.q,iq:o.iq||0,cost:o.cost,avg:open?o.cost/o.q:null,px,pxd:(S.pxd||{})[c]||'',auto:!!(S.pxa||{})[c],mv,un,unp:un!=null&&o.cost>0?un/o.cost*100:null,real:o.real,div:o.div,fee:f,open,last:o.last,divs:o.divs||[]}})}

// 撥款後損益拆成：撥款前持股（從撥款日收盤起算）、撥款後買進（從成交價起算）。
// 賣出、配股、配息依當時兩部分的股數比例分攤（和整檔的移動平均成本一致，所以兩部分加總＝整檔）
function asPostSplit2(S,c,ac){c=cU(c);ac=ac=='a'?'a':'p';const I={q:0,c:0,r:0,d:0},P={q:0,c:0,r:0,d:0};
 if(hasInit(S))for(const z of S.init){if((z.ac=='a'?'a':'p')!=ac||cU(z.n)!=c)continue;const q=+z.q||0;I.q+=q;I.c+=q*(+z.px||0)}
 // 配息（2026-12-11）：公開資料涵蓋期間改用除權息資料、除息日入帳（排在同一天的買賣前面＝除息日前一天的股數），不用配息紀錄
 const L=(S.trades||[]).map((x,i)=>({x,i})).filter(o=>o.x.dt&&cU(o.x.n)==c&&(o.x.ac=='a'?'a':'p')==ac&&!(o.x.k=='div'&&adjOn(o.x.dt)))
  .concat(adjDivs(c).filter(e=>!S.dd||e.d>S.dd).map(e=>({x:{k:'divP',dt:e.d,dps:e.dps},i:-1}))).sort((a,b)=>a.x.dt==b.x.dt?a.i-b.i:(a.x.dt>b.x.dt?1:-1));
 for(const{x}of L){const tot=I.q+P.q;if(x.k=='divP'){if(tot>0){const a=I.q/tot,v=tot*x.dps;I.d+=v*a;P.d+=v*(1-a)}continue}
  const m=tradeAmt(S,x),sh=num(x.q)||0;
  if(x.k=='buy'){P.q+=sh;P.c+=m.g+m.fee}
  else if(x.k=='sell'&&tot>0){const u=Math.min(sh,tot),f=u/tot;for(const B of[I,P]){const w=B.q/tot;B.r+=m.cash*w-f*B.c;B.c-=f*B.c;B.q-=f*B.q}}
  else if(x.k=='sdiv'&&tot>0){const a=I.q/tot;I.q+=sh*a;P.q+=sh*(1-a)}
  else if(x.k=='div'&&tot>0){const a=I.q/tot;I.d+=m.cash*a;P.d+=m.cash*(1-a)}}
 const px=num((S.px||{})[c]),pl=B=>px==null?null:B.q*px-B.c+B.r+B.d,iq=I.q,ipx=hasInit(S)?(()=>{let q=0,v=0;for(const z of S.init)if((z.ac=='a'?'a':'p')==ac&&cU(z.n)==c){q+=+z.q||0;v+=(+z.q||0)*(+z.px||0)}return q>0?v/q:null})():null;
 return{i:{q:iq,pl:pl(I),px:ipx},p:{q:P.q,pl:pl(P)},tot:pl(I)!=null&&pl(P)!=null?pl(I)+pl(P):null}}

// 合計（ac 不填＝全部）
function asSum(S,ac){const z={mv:0,cost:0,un:0,real:0,div:0,fee:0,n:0,miss:[],cb:0,ub:0,realB:0,noC0:0,p:{mv:0,cost:0},a:{mv:0,cost:0}};
 for(const r of asRows(S)){if(ac&&r.ac!=ac)continue;z.real+=r.real;z.realB+=r.realB;z.div+=r.div;z.fee+=r.fee;if(!r.open)continue;z.n++;z.cost+=r.cost;z.cb+=r.cb;if(r.noC0)z.noC0++;z[r.ac].cost+=r.cost;if(r.mv==null){z.miss.push(r.c);continue}z.mv+=r.mv;z.un+=r.un;z.ub+=r.ub;z[r.ac].mv+=r.mv}
 z.tot=z.un+z.real+z.div;z.totB=z.ub+z.realB+z.div;return z}

// 現金流（撥款日的期初持股、每筆買賣、配息）與「同樣的錢、同樣的時間點買基準 ETF」比較
// 回傳：inv 累計買進金額、avg 平均投入、tot 總損益、ret 期間報酬、xr 年化（XIRR）、bmDiff 比基準多賺的錢（null＝缺基準價格）、bmTot 改買基準 ETF 的總損益、bmRet 它的期間報酬
// 期間報酬＝損益 ÷ 平均投入（每筆錢照放了幾天加權，賣出的錢從那天起不算；2026-12-24 起。之前除以累計買進金額，賣掉再買的錢會重複算，數字偏小）
// 平均投入不到最高投入的一半時，報酬率會被放大，不算（ret＝null）：few＝1 大部分的錢最近才投入、few＝2 大部分已經賣出
// 2026-12-11：配息改用公開除權息資料、除息日入帳（asDivPub）；tot＝撥款後未實現＋已實現＋配息（這裡的配息）
// bmVal＝0050 市值＋0050 配息；bmDiff＝（持股市值＋自己的配息）− bmVal
function asVsBm(S,ac){const ev=[],bmc=bmC(S),pxm=S.px||{};
 if(hasInit(S))for(const r of S.init){if(ac&&(r.ac=='a'?'a':'p')!=ac)continue;const v=(+r.q||0)*(+r.px||0);if(v>0)ev.push({d:S.dd,v:-v,bm:stBmPx(S,S.dd,null)})}
 for(const x of S.trades||[]){if(!x.dt||!cU(x.n)||(ac&&(x.ac=='a'?'a':'p')!=ac))continue;const m=tradeAmt(S,x);
  if(x.k=='buy'||x.k=='sell'){if(m.cash)ev.push({d:x.dt,v:m.cash,bm:stBmPx(S,x.dt,x.bmPx)})}}
 const DV=asDivPub(S,ac),div=DV.reduce((a,e)=>a+e.v,0);for(const e of DV)ev.push({d:e.d,v:e.v,div:1});
 ev.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
 const s=asSum(S,ac),tot=s.un+s.real+div,z={inv:0,tot,div,divN:DV.length,divRec:DV.filter(e=>e.rec).length,mv:s.mv,miss:s.miss,avg:0,ret:null,few:0,xr:null,days:0,bmDiff:null,bmTot:null,bmRet:null,bmMiss:0,bmVal:null,bmDiv:0};if(!ev.length)return z;
 z.inv=ev.filter(e=>e.v<0).reduce((a,e)=>a-e.v,0);z.days=dDays(ev[0].d,TODAY);
 {const N=z.days+1;let on=0,pk=0;for(const e of ev){if(e.div)continue;z.avg-=e.v*(dDays(e.d,TODAY)+1)/N;on-=e.v;pk=Math.max(pk,on)}z.few=z.avg>0&&z.avg>=pk*0.5?0:on<pk*0.5?2:1;if(!z.few)z.ret=tot/z.avg*100}
 if(!s.miss.length){const fl=ev.map(e=>({d:e.d,v:e.v}));fl.push({d:TODAY,v:s.mv});z.xr=xirrD(fl)}
 // 基準：投入時買進同金額的基準 ETF、賣出時賣出同金額；配息依當時持有的基準單位數
 const bd=stBmDivs(S),bmNow=num(pxm[bmc]);let u=0,cash=0,bi=0;
 // 同一天：0050 先除息（除息日當天的買賣不領這次配息），再處理自己的配息與買賣
 for(const e of ev){while(bi<bd.length&&bd[bi].d<=e.d){cash+=u*bd[bi].dps;bi++}if(e.div)continue;if(e.bm==null){z.bmMiss++;continue}u+=-e.v/e.bm}
 while(bi<bd.length&&bd[bi].d<=TODAY){cash+=u*bd[bi].dps;bi++}
 z.bmDiv=cash;if(!z.bmMiss&&bmNow!=null&&!s.miss.length){z.bmVal=u*bmNow+cash;z.bmDiff=s.mv+div-z.bmVal;z.bmTot=tot-z.bmDiff;if(!z.few)z.bmRet=z.bmTot/z.avg*100}
 return z}

// 族群占主動部位
function asGroups(S){const E=stExposure(S),L=[];for(const g in E.grp)L.push({g,v:E.grp[g],p:E.tot>0?E.grp[g]/E.tot*100:0,cap:stCapGroup(S,g)});return L.sort((a,b)=>b.v-a.v)}

// 依停損距離算建議股數：每筆最多虧主動部位 × 風險 %
function asSizeHint(S,px,stopPct,riskPct){px=num(px);stopPct=num(stopPct);riskPct=num(riskPct);if(!px||!stopPct||!riskPct)return null;
 const base=stExposure(S).tot;if(!base)return null;const loss=base*riskPct/100,q=Math.floor(loss/(px*stopPct/100));return{base,loss,q}}

// ================= 風險：未平倉風險、曝險倍數、離虧損上限 =================
// 沒設停損、或已經跌破停損還沒賣的部位，用回測 v4 各策略「持有期間最大跌幅」最差 10% 估
// 2026-11-10 審查 v6：已跌破停損不再算 0；離停損再近也至少算 3%（跳空）
// 壓力跌幅：策略庫每個策略自己填（stressP），沒填用 20%
const AS_STRESS_DEF=20,AS_MIN_GAP=3,asStressP=(S,sid)=>{const s=(S.strategies||[]).find(x=>x.id==sid),v=s?num(s.stressP):null;return v!=null&&v>0?v:AS_STRESS_DEF};
function asOpenRisk(S){const E=stExposure(S),L=[];let tot=0,noStop=0,broken=0;
 for(const r of asRows(S)){if(r.ac!='a'||!r.open||r.px==null)continue;const T=asThesisOf(S,r.c),st=T?num(T.stop):null,sp=T?asStressP(S,T.sid):AS_STRESS_DEF;let v,how;
  if(st!=null&&st<r.px){const g=Math.max(r.px-st,r.px*AS_MIN_GAP/100);v=r.q*g;how=`停損 ${st}（−${((1-st/r.px)*100).toFixed(1)}%）`+(g>r.px-st?`，太近用 −${AS_MIN_GAP}% 算`:'')}
  else if(st!=null){v=r.q*r.px*sp/100;how=`已跌破停損 ${st} 還沒賣：用 −${sp}% 估`;broken++}
  else{v=r.q*r.px*sp/100;how=`沒設停損，用 −${sp}% 估${T?'（'+T.sid+' 的壓力跌幅）':''}`;noStop++}
  tot+=v;L.push({c:r.c,v,how,th:T?T.id:''})}
 return{tot,pct:E.tot>0?tot/E.tot*100:null,base:E.tot,baseSrc:E.baseSrc,L:L.sort((a,b)=>b.v-a.v),noStop,broken}}

// ================= 資產趨勢：每天收盤的持股市值、現金、真實淨資產、同金流 0050 =================
// 收盤價來自網站的每月收盤價檔（撥款日起）；現金用最近一次填的現金依交易推算；真實淨資產用和結算相同的公式
// 今日漲跌：每檔現價和前一個交易日收盤比（PXH），用目前股數算；除息日用平盤價（前一日收盤 − 現金股利），和券商 App 一樣
// 回傳 {amt 元, pct, n 檔, miss 檔, top:{c,p} 漲跌最大的一檔, d 現價日期} 或 null
function asDayChg(S){if(typeof PXH=='undefined')return null;const D=Object.keys(PXH).sort();let amt=0,base=0,n=0,miss=0,top=null,d='';let R=asRows(S).filter(r=>r.open&&r.px!=null&&r.pxd);const late=[];
 // 只算收盤價已經是最新一天的；還沒更新的（例如上櫃比上市晚）列在 late，不然會把它前一天的漲跌算成今天的
 // 有自動收盤價時，手填的不算（日期是填的那天，和收盤價混在一起會變成不同天相加），檔數記在 man；全部手填時照舊用手填的算
 const nA=R.filter(r=>r.auto).length,man=nA?R.length-nA:0;if(nA)R=R.filter(r=>r.auto);
 for(const r of R)if(r.pxd>d)d=r.pxd;
 for(const r of R){if(r.pxd<d){late.push(r.c);continue}let pv=null;for(let i=D.length-1;i>=0;i--){const o=PXH[D[i]];if(D[i]<r.pxd&&o&&o[r.c]!=null){pv=+o[r.c];break}}
  if(!(pv>0)){miss++;continue}const dv=typeof adjDivs=='function'?(adjDivs(r.c).find(x=>x.d==r.pxd)||{}).dps||0:0,ref=pv-dv;if(!(ref>0)){miss++;continue}
  amt+=r.q*(r.px-ref);base+=r.q*ref;n++;const p=(r.px/ref-1)*100;if(!top||Math.abs(p)>Math.abs(top.p))top={c:r.c,p}}
 return n?{amt,pct:base>0?amt/base*100:null,n,miss,late,man,top,d}:null}
function asTrend(S){if(!S.dd||typeof PXH=='undefined')return null;const FK=typeof futOn=='function'&&futOn(S)?futMk(S):null;const D=Object.keys(PXH).filter(d=>d>=S.dd&&d<=TODAY).sort();if(D.length<2)return null;
 const bm=bmC(S),last={},out=[],hasCash=!!cashLast(S),bd=stBmDivs(S);
 // 同金流 0050（2026-11-30 改成和總覽「改買 0050 會是 Y 萬」完全相同的算法，asVsBm）：
 // 期初持股與每筆買進＝同一天買同金額的 0050；每筆賣出＝賣同金額的 0050，賣得的錢離開這條線（和持股市值一樣，賣出的錢進現金、不算在線上）；
 // 0050 的配息加進來、自己持股領到的配息扣掉（持股市值也不含配息）；買賣用的 0050 價格和總覽一樣取交易日價格（stBmPx），取不到才用當天收盤
 // 之前賣出的錢留在線上、配息只加不扣，賣出一次線就多出那筆金額
 const ev=[];if(hasInit(S))for(const r of S.init){const v=(+r.q||0)*(+r.px||0);if(v>0)ev.push({d:S.dd,v:-v,bm:stBmPx(S,S.dd,null)})}
 for(const x of S.trades||[]){if(!x.dt||!cU(x.n))continue;const m=tradeAmt(S,x);
  if(x.k=='buy'||x.k=='sell'){if(m.cash)ev.push({d:x.dt,v:m.cash,bm:stBmPx(S,x.dt,x.bmPx)})}
  }
 for(const e of asDivPub(S))ev.push({d:e.d,v:e.v,div:1}); // 2026-12-11：配息用公開資料、除息日入帳（和總覽同一套）
 ev.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);let u=0,bc=0,ei=0,bi=0,miss=0,bmOk=true;
 const tr=new Set((S.trades||[]).filter(x=>x.dt&&(x.k=='buy'||x.k=='sell')).map(x=>x.dt));
 for(const d of D){const P=PXH[d];for(const c in P)if(num(P[c])!=null)last[c]=num(P[c]);
  while(ei<ev.length&&ev[ei].d<=d){const e=ev[ei++];while(bi<bd.length&&bd[bi].d<=e.d){bc+=u*bd[bi].dps;bi++}
   if(e.div){bc-=e.v;continue}const b=e.bm!=null?e.bm:last[bm];if(!b){bmOk=false;continue}u+=-e.v/b}
  while(bi<bd.length&&bd[bi].d<=d){bc+=u*bd[bi].dps;bi++}
  const mv=marketVals(S,last,d);if(mv.miss.length){miss++;continue}
  const C=hasCash?cashAt(S,d):null,cash=C?C.t:null;let real=null,nw0=null;
  // 期貨帳戶權益（2026-12-16）：算進總資產與真實淨資產；過去的日子用基準 ETF 漲跌換算期貨價格
  const FQ=FK?futAt(S,d,FK):null,fe=FQ?FQ.eq:0;
  if(C&&typeof settle=='function'){try{const pa=pendAt(S,d),nl=nleAt(S,last,d),r=settle(S,Object.assign({dt:d,p:mv.p/1e4,a:mv.a/1e4,c:(cash-pa.adj)/1e4,nleS:nl.miss.length?'':nl.v/1e4},FQ?{f:fe/1e4}:{}));if(r)real=r.real}catch(e){}}
  out.push({d,p:mv.p,a:mv.a,mv:mv.p+mv.a,cash,tot:mv.p+mv.a+(cash??0)+fe,real,...(FQ?{fe}:{}),...(C?{cp:C.p,ca:C.a}:{}),bm:bmOk&&last[bm]?u*last[bm]+bc:null,tr:tr.has(d)})}
 if(out.length<2)return null;
 // 每日回撤（持股，時間加權：扣掉當天買賣的金額）
 let idx=1,pk=1,mdd=0,cur=0;const nb={};for(const x of S.trades||[]){if(!x.dt||(x.k!='buy'&&x.k!='sell')||!cU(x.n))continue;nb[x.dt]=(nb[x.dt]||0)-tradeAmt(S,x).cash}
 for(let i=1;i<out.length;i++){const a=out[i-1].mv,b=out[i].mv-(nb[out[i].d]||0);if(a>0){idx*=b/a;pk=Math.max(pk,idx);cur=idx/pk-1;mdd=Math.min(mdd,cur)}out[i].twr=idx}
 out[0].twr=1;return{pts:out,mdd,cur,twr:idx-1,base0:(S.sv0+S.sc0)*1e4,hasCash,miss}}
