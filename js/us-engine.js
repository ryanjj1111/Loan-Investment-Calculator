// 美股：部位快照的計算（純函式；不讀寫畫面，不呼叫也不修改任何信貸、台股的計算）
// 規格：〈美股整合規格_v3_2026-11-14〉第 2 節；快照模式的計算照 v2.0 第 4 節
// 美元金額一律換成「分」的整數再加總；股數最多 6 位小數。讀資料的函式都不會改到 S.us。
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

const US_V=3;
const usNum=v=>(v===''||v==null||isNaN(+v))?null:+v;
const usCode=n=>String(n||'').trim().toUpperCase();
const usC=v=>Math.round((+v||0)*100);                 // 美元 → 分
const usQ=v=>Math.round((+v||0)*1e6)/1e6;             // 股數：6 位小數
const usDays=(a,b)=>{const x=Date.parse(a+'T00:00:00Z'),y=Date.parse(b+'T00:00:00Z');return isNaN(x)||isNaN(y)?null:Math.round((y-x)/864e5)};
function usDef(){return{v:US_V,on:true,accts:[],px:{},pxd:{},pxa:{},attr:{},opt:{div:0,fx:0,tax:0},bench:'VOO',cashLike:[],wht:{def:0.30,by:{}},lot:'fifo',fxMode:'mid',fxManual:null,hist:[],log:[]}}
function usAcctDef(id,name){return{id,name:name||'',mode:'snap',upd:'',cash:null,note:'',items:[],start:null,cash0:0,init:[],trades:[],flows:[]}}
// 有美股資料而且開著
const usOn=S=>!!(S&&S.us&&S.us.on===true&&Array.isArray(S.us.accts));
const usNewId=us=>{let k=1;const has=id=>(us.accts||[]).some(a=>a.id==id);while(has('a'+k))k++;return'a'+k};

// 現價：自動價（auto＝{d, px:{代號:收盤}}，B1 批才有）與手填價取日期較新的；同一天用自動價
function usPx(us,c,auto){c=usCode(c);const m=usNum((us.px||{})[c]),md=(us.pxd||{})[c]||'',a=auto&&auto.px?usNum(auto.px[c]):null,ad=(auto&&auto.d)||'';
 if(m!=null&&m>0&&(!(a>0)||md>ad))return{v:m,d:md,src:'m'};
 if(a>0)return{v:a,d:ad,src:'a'};
 return null}

// 整理一個帳戶的持股：代號大寫、同代號合併、股數 6 位小數、成本到分；股數 ≤ 0 的丟掉
// 成本 0（2026-11-30）＝公司給的股票（RSU 等），算有填成本；空白才是沒填
function usClean(items){const M={},o=[];for(const it of items||[]){const n=usCode(it&&it.n),q=usNum(it&&it.q);if(!n||q==null||q<=0)continue;const c=usNum(it.c0);
  if(!M[n]){M[n]={n,q:0,cC:0,nc:0};o.push(M[n])}M[n].q+=q;if(c!=null&&c>=0)M[n].cC+=usC(c);else M[n].nc++}
 return o.map(x=>({n:x.n,q:usQ(x.q),c0:x.nc?null:x.cC/100}))}

// 一個帳戶（快照模式讀 items、cash）
// 公司給的股票（成本 0）：未實現損益＝市值，算進損益金額（freeC 另外記），但不算進報酬率（報酬率只看自己花錢買的）
// plN＝算得出損益的檔數（成本 0 也算），畫面用它判斷要不要顯示損益
function usAcctCalc(us,A,auto){const rows=[],miss=[];let mvC=0,costC=0,plC=0,plBase=0,noCost=0,freeC=0,plN=0;
 for(const it of usClean(A.items)){const p=usPx(us,it.n,auto),cC=it.c0!=null?usC(it.c0):null,mv=p?Math.round(it.q*p.v*100):null,pl=mv!=null&&cC!=null?mv-cC:null,free=cC===0;
  if(mv==null)miss.push(it.n);else mvC+=mv;if(cC==null)noCost++;else costC+=cC;if(pl!=null){plC+=pl;plN++;if(free)freeC+=pl;else plBase+=cC}
  rows.push({n:it.n,q:it.q,cC,free,px:p?p.v:null,pxd:p?p.d:'',src:p?p.src:'',mvC:mv,plC:pl,plp:pl!=null&&cC>0?pl/cC*100:null})}
 const cash=usNum(A.cash),cashC=cash!=null?usC(cash):0;
 return{id:A.id,name:A.name||'',mode:A.mode||'snap',upd:A.upd||'',note:A.note||'',rows,miss,noCost,mvC,costC,plC,plBase,freeC,plN,plp:plBase>0?(plC-freeC)/plBase*100:null,cashC,cashNull:cash==null,valC:mvC+cashC}}

// 全部帳戶＋跨帳戶合併同一代號
// 同一檔有自己買的、也有公司給的（例如 ESPP＋RSU）：均價、報酬率只算自己買的（freeQ＝公司給的股數）
function usCalc(us,auto){const accts=(us.accts||[]).map(A=>usAcctCalc(us,A,auto)),M={},rows=[];let mvC=0,cashC=0,costC=0,plC=0,plBase=0,noCost=0,freeC=0,plN=0;const miss=new Set();
 for(const a of accts){mvC+=a.mvC;cashC+=a.cashC;costC+=a.costC;plC+=a.plC;plBase+=a.plBase;noCost+=a.noCost;freeC+=a.freeC;plN+=a.plN;a.miss.forEach(n=>miss.add(n));
  for(const r of a.rows){let m=M[r.n];if(!m){m=M[r.n]={n:r.n,q:0,cC:0,cQ:0,freeQ:0,freeC:0,allCost:true,px:r.px,pxd:r.pxd,src:r.src,mvC:r.mvC==null?null:0,plC:null,plBase:0,parts:[]};rows.push(m)}
   m.q=usQ(m.q+r.q);if(r.free)m.freeQ=usQ(m.freeQ+r.q);else if(r.cC!=null){m.cC+=r.cC;m.cQ=usQ(m.cQ+r.q)}if(r.cC==null)m.allCost=false;if(r.mvC!=null)m.mvC+=r.mvC;
   if(r.plC!=null){m.plC=(m.plC||0)+r.plC;if(r.free)m.freeC+=r.plC;else m.plBase+=r.cC}
   m.parts.push({id:a.id,name:a.name,q:r.q,cC:r.cC,free:r.free,mvC:r.mvC,plC:r.plC,plp:r.plp})}}
 for(const m of rows){m.free=m.freeQ>0&&m.cQ==0;m.avg=m.cQ>0?m.cC/100/m.cQ:m.free?0:null;m.plp=m.plBase>0?(m.plC-m.freeC)/m.plBase*100:null;m.w=mvC>0&&m.mvC!=null?m.mvC/mvC*100:null;const t=(us.attr||{})[m.n]||{};m.name=t.name||'';m.tag=t.tag||''}
 return{accts,rows,mvC,cashC,valC:mvC+cashC,costC,plC,plBase,freeC,plN,plp:plBase>0?(plC-freeC)/plBase*100:null,noCost,miss:[...miss]}}

// 配置：最大持股與前三大、各帳戶、主題、持股／美元現金
function usAlloc(T){const R=T.rows.filter(r=>r.mvC>0).sort((a,b)=>b.mvC-a.mvC),top=R.slice(0,3).map(r=>({n:r.n,p:r.w})),G={};
 for(const r of R){const g=r.tag||'未標籤';G[g]=(G[g]||0)+r.mvC}
 return{top,top3:top.reduce((s,x)=>s+x.p,0),byAcct:T.valC>0?T.accts.filter(a=>a.valC>0).map(a=>({name:a.name,p:a.valC/T.valC*100})).sort((a,b)=>b.p-a.p):[],
  byTag:R.some(r=>r.tag)?Object.keys(G).map(g=>({tag:g,p:G[g]/T.mvC*100})).sort((a,b)=>b.p-a.p):[],
  stockP:T.valC>0?T.mvC/T.valC*100:null,cashP:T.valC>0?T.cashC/T.valC*100:null}}

// 匯率：自動（file＝臺銀牌告檔 {d,buy,sell}；alt＝備援 {d,v,src}）與手填 {d,v} 取日期較新的；同一天先用臺銀、再備援、再手填
function usFx(file,alt,manual){const L=[];
 if(file&&file.buy>0&&file.sell>0)L.push({v:Math.round((+file.buy+ +file.sell)/2*1e4)/1e4,d:file.d||'',src:'bot',o:0});
 if(alt&&alt.v>0)L.push({v:+alt.v,d:alt.d||'',src:'alt',o:1,name:alt.src||''});
 if(manual&&manual.v>0)L.push({v:+manual.v,d:manual.d||'',src:'manual',o:2});
 L.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:a.o-b.o);return L[0]||null}

// 提醒（今日那一格只會出現這幾種）：沒有現價／手填價超過 30 天、帳戶 90 天沒核對、匯率
function usAlerts(us,T,fx,today){const A=[],old=[];
 for(const r of T.rows){if(r.src=='m'&&r.pxd&&usDays(r.pxd,today)>30)old.push(r.n)}
 if(T.miss.length)A.push({k:'nopx',codes:T.miss.slice(),t:`${T.miss.length} 檔美股沒有現價：${T.miss.join('、')}`});
 if(old.length)A.push({k:'oldpx',codes:old,t:`${old.length} 檔美股的手填現價超過 30 天沒更新：${old.join('、')}`});
 for(const a of T.accts){const d=a.upd?usDays(a.upd,today):null;if(d!=null&&d>90)A.push({k:'acct',id:a.id,t:`「${a.name||a.id}」已經 ${d} 天沒核對（上次 ${a.upd}），建議對一次券商的庫存`})}
 if(T.accts.length){if(!fx)A.push({k:'fx',t:'沒有匯率：新台幣金額算不出來，請在「總覽」手填匯率'});
  else if(fx.src=='manual'&&usDays(fx.d,today)>30)A.push({k:'fx',t:`匯率是 ${fx.d} 手填的，超過 30 天沒更新`})}
 return A}

// 總覽：tw＝{p,a,cash}（新台幣元；cash 沒填是 null），T＝usCalc 的結果，fx＝usFx 的結果，rem＝信貸剩餘本金（元，可以是 null）
function usAllView(tw,T,fx,rem){const f=fx?fx.v:null,p=Math.max(0,+tw.p||0),a=Math.max(0,+tw.a||0),c=tw.cash!=null?Math.max(0,+tw.cash):0;
 const us=T&&f?Math.round(T.mvC/100*f):0,uc=T&&f?Math.round(T.cashC/100*f):0,twd=p+a+c,usd=us+uc,tot=twd+usd,pc=v=>tot>0?v/tot*100:0;
 return{tot,twd,usd,noFx:!!(T&&T.valC>0&&!f),cashNull:tw.cash==null,
  segs:[{k:'p',l:'台股'+(typeof acL=='function'?acL('p'):'被動'),v:p,go:'tw'},{k:'a',l:'台股'+(typeof acL=='function'?acL('a'):'主動'),v:a,go:'tw'},{k:'c',l:'台股現金',v:c,go:'tw'},{k:'us',l:'美股持股',v:us,go:'us'},{k:'uc',l:'美元現金',v:uc,go:'us'}].map(s=>Object.assign(s,{p:pc(s.v)})),
  ccy:[{k:'TWD',v:twd,p:pc(twd)},{k:'USD',v:usd,p:pc(usd)}],loan:rem!=null&&rem>0&&tot>0?{rem,p:rem/tot*100}:null}}

// 更新部位時自動寫的變動紀錄（只給人回頭看，不參與計算）
function usDiff(b,a){const L=[],B={},Af={};for(const x of usClean(b.items))B[x.n]=x;for(const x of usClean(a.items))Af[x.n]=x;const f=v=>v==null?'沒填':String(v);
 for(const n in Af){const x=Af[n],y=B[n];if(!y)L.push(`${n} 新增 ${x.q} 股`);else{if(x.q!=y.q)L.push(`${n} ${y.q} → ${x.q} 股`);if(f(x.c0)!=f(y.c0))L.push(`${n} 成本 ${f(y.c0)} → ${f(x.c0)}`)}}
 for(const n in B)if(!Af[n])L.push(`${n} 移除（原 ${B[n].q} 股）`);
 const c0=usNum(b.cash),c1=usNum(a.cash);if(f(c0)!=f(c1))L.push(`現金 ${f(c0)} → ${f(c1)}`);
 if((b.name||'')!=(a.name||'')&&b.name)L.push(`改名 ${b.name} → ${a.name}`);return L}

// ---------- 記買進／賣出（快照帳戶）：照一筆交易改股數、成本、現金，並算出已實現損益
// t={k:'s'|'b',n,q,px,fee,cost,cash}；cost＝賣出部分的成本（美元，留空＝照均價扣）；cash＝錢進出這個帳戶的美元現金
// 回傳 {err} 或 {items,cash,rec}；rec 的金額都是「分」：amtC 成交金額、procC 賣出實拿／買進總花費、costC 扣掉（或加上）的成本、pnlC 已實現損益（沒有成本＝null）
// 股利再投入（2026-12-22）：券商把股息自動買成零股，股數會比 App 多一點。賣出或更新部位時股數比 App 多、差額不超過持股的 5%，
// 差額就當成股利再投入：成本加「差額 × 價格」，同一筆金額記成股利（k:'div'、drip:1，不動現金）
const US_DRIP_MAX=0.05;
function usDripQ(it,q){if(!it||!(q>it.q+1e-9))return 0;const x=usQ(q-it.q);return x<=it.q*US_DRIP_MAX+1e-9?x:-x}
function usTxApply(A,t){const k=t&&t.k=='b'?'b':'s',n=usCode(t&&t.n),q=usQ(usNum(t&&t.q)),px=usNum(t&&t.px),fee=usNum(t&&t.fee)||0,items=usClean(A&&A.items),it=items.find(x=>x.n==n),cash0=usNum(A&&A.cash);
 if(!n||!/^[A-Z0-9.\-]{1,10}$/.test(n))return{err:'代號看起來不對'};if(!(q>0))return{err:'股數要大於 0'};if(!(px>0))return{err:'成交價要大於 0'};if(fee<0)return{err:'手續費不能是負的'};
 const amtC=Math.round(q*px*100),feeC=usC(fee);let costC,procC,pnlC=null,cash=cash0,c0C=it&&it.c0!=null?usC(it.c0):null;
 let dq=0,dC=0;
 if(k=='s'){if(!it)return{err:`這個帳戶沒有 ${n}`};if(q>it.q+1e-9){const x=usDripQ(it,q);if(x<0)return{err:`這個帳戶只有 ${usQt0(it.q)} 股 ${n}（多 ${usQt0(-x)} 股，超過 5% 不會自動當成股利再投入；真的比較多就先到「更新部位」改股數）`};dq=x;dC=Math.round(dq*px*100);it.q=usQ(it.q+dq);if(c0C!=null){c0C+=dC;it.c0=c0C/100}}
  const all=Math.abs(q-it.q)<1e-9,cu=usNum(t.cost);if(cu!=null&&cu<0)return{err:'成本不能是負的'};
  costC=cu!=null?usC(cu):c0C==null?null:all?c0C:Math.round(c0C*q/it.q);if(c0C!=null&&costC>c0C)return{err:`賣出部分的成本超過這一檔剩下的成本（${(c0C/100).toFixed(2)}）`};
  procC=amtC-feeC;if(costC!=null)pnlC=procC-costC;
  if(all)items.splice(items.indexOf(it),1);else{it.q=usQ(it.q-q);it.c0=c0C==null?null:(c0C-(costC||0))/100}
  if(t.cash)cash=Math.round((cash0||0)*100+procC)/100}
 else{costC=procC=amtC+feeC;if(t.cash){if(Math.round((cash0||0)*100)<procC)return{err:'這個帳戶的美元現金不夠；錢不是從帳戶現金出的就取消勾選'};cash=Math.round((cash0||0)*100-procC)/100}
  if(it){it.q=usQ(it.q+q);it.c0=c0C==null?null:(c0C+costC)/100}else items.push({n,q,c0:costC/100})}
 return{items,cash,rec:Object.assign({k,n,q,px,fee,amtC,procC,costC,pnlC,cash:t.cash?1:0},t.cash&&cash0==null?{cn:1}:{},dq?{dq,dC}:{})}}
// 刪掉一筆股利再投入並還原：股數、成本扣回去
function usDripUndo(A,r){const items=usClean(A&&A.items),it=items.find(x=>x.n==r.n);if(!it||it.q<r.q-1e-9)return{err:`帳戶裡的 ${r.n} 已經不到 ${usQt0(r.q)} 股，還原不了`};
 if(Math.abs(it.q-r.q)<1e-9)items.splice(items.indexOf(it),1);else{it.q=usQ(it.q-r.q);if(it.c0!=null)it.c0=Math.max(0,usC(it.c0)-r.amtC)/100}return{items,cash:usNum(A&&A.cash)}}
const usQt0=q=>String(usQ(q));
// rec.cn＝記這筆之前帳戶現金是沒填的
// 刪除一筆交易並還原它對股數、成本、現金的影響；之後手動改過部位、還原不了時回傳 err（可以改用「只刪紀錄」）
function usTxUndo(A,r){const items=usClean(A&&A.items),it=items.find(x=>x.n==r.n),cash0=usNum(A&&A.cash);let cash=cash0;const c0C=it&&it.c0!=null?usC(it.c0):null;
 if(r.k=='s'){if(it){it.q=usQ(it.q+r.q);it.c0=c0C==null||r.costC==null?null:(c0C+r.costC)/100}else items.push({n:r.n,q:r.q,c0:r.costC==null?null:r.costC/100});
  if(r.cash){if(Math.round((cash0||0)*100)<r.procC)return{err:'帳戶現金已經比賣得的錢少，還原不了'};cash=Math.round((cash0||0)*100-r.procC)/100}}
 else{if(!it||it.q<r.q-1e-9)return{err:`帳戶裡的 ${r.n} 已經不到 ${usQt0(r.q)} 股，還原不了`};
  if(Math.abs(it.q-r.q)<1e-9)items.splice(items.indexOf(it),1);else{it.q=usQ(it.q-r.q);it.c0=c0C==null?null:Math.max(0,c0C-r.costC)/100}
  if(r.cash)cash=Math.round((cash0||0)*100+r.procC)/100}
 if(r.cn&&cash===0)cash=null;   // 記這筆之前現金沒填 → 還原成沒填
 return{items,cash}}
// ---------- 記現金（轉入／轉出／股利利息）：有日期的現金變動，記了就從那天起一直算在帳戶裡
// t={k:'in'|'out'|'div',amt}；回傳 {err} 或 {cash,rec}；rec.amtC 以「分」計，rec.cn＝記之前現金是沒填的
const US_CK={in:'轉入',out:'轉出',div:'股利／利息'};
function usCashApply(A,t){const k=US_CK[t&&t.k]?t.k:'in',a=usNum(t&&t.amt),c0=usNum(A&&A.cash),c0C=Math.round((c0||0)*100);if(!(a>0))return{err:'金額要大於 0'};const amtC=usC(a);
 if(k=='out'&&amtC>c0C)return{err:`這個帳戶的美元現金只有 ${(c0C/100).toFixed(2)}`};
 return{cash:(c0C+(k=='out'?-amtC:amtC))/100,rec:Object.assign({k,amtC,cash:1},c0==null?{cn:1}:{})}}
function usCashUndo(A,r){const c0C=Math.round((usNum(A&&A.cash)||0)*100),d=r.k=='out'?r.amtC:-r.amtC;if(c0C+d<0)return{err:'帳戶現金已經比這筆少，還原不了'};let cash=(c0C+d)/100;if(r.cn&&cash===0)cash=null;return{cash}}
const usCashD=r=>r.k=='out'?-r.amtC:r.amtC;   // 這筆對現金的影響（分）
// 走勢補記：日期 d 以後（含）的每個點，帳戶總值、現金、這個帳戶都加上 dC 分；回傳新陣列和改了幾個點
function usHistShift(hist,d,dC,acct){let n=0;const r2=v=>Math.round(v*100)/100,L=(hist||[]).map(h=>{if(!h||!h.d||h.d<d)return h;n++;const o=Object.assign({},h);o.usd=r2((+o.usd||0)+dC/100);o.cash=r2((+o.cash||0)+dC/100);if(o.a&&acct in o.a)o.a=Object.assign({},o.a,{[acct]:r2((+o.a[acct]||0)+dC/100)});return o});return{hist:L,n}}
// 今日漲跌：有自動收盤價的持股和前一日收盤（auto.pv）比，用目前股數算；手填價的不算（miss）
// 回傳 {amtC 分, pct, n, miss, top:{n,p}, d} 或 null
function usDayChg(T,auto){if(!auto||!auto.pv)return null;let amt=0,base=0,n=0,miss=0,top=null;
 for(const r of (T&&T.rows)||[]){const pv=usNum(auto.pv[r.n]);if(r.src!='a'||!(pv>0)||r.px==null){if(r.q>0)miss++;continue}amt+=r.q*(r.px-pv)*100;base+=r.q*pv*100;n++;const p=(r.px/pv-1)*100;if(!top||Math.abs(p)>Math.abs(top.p))top={n:r.n,p}}
 return n?{amtC:Math.round(amt),pct:base>0?amt/base*100:null,n,miss,top,d:auto.d||''}:null}
// 走勢上的黃點：買賣、現金照成交日，放在「那天或之前最近的一個點」（週末記的落在週五）；其他部位變動只有台灣的記錄日，放在記錄當時最新的收盤（記錄日之前最近的一個點）
// 回傳 {點的索引: [事件]}；記買賣、記現金自己寫的變動紀錄（有 tx，或舊的照開頭文字認）不重複算
const US_TXRE=/^(賣出|買進|轉入|轉出|股利／利息) /;
function usEvMarks(P,log,tx){const ds=(P||[]).map(h=>h.d),M={},at=(e,lt)=>{let k=-1;for(let i=0;i<ds.length;i++){if(lt?ds[i]<e:ds[i]<=e)k=i;else break}return k},add=(e,x,lt)=>{const i=e?at(e,lt):-1;if(i>=0)(M[i]=M[i]||[]).push(x)};
 for(const x of tx||[])if(x)add(x.d,x);for(const x of log||[])if(x&&!x.tx&&!US_TXRE.test(x.t||''))add(x.dt,x,1);return M}
// 部位變動紀錄（usDiff 寫的字）→ 股數或現金變了多少；看不懂的（改成本、改名、新增帳戶）回傳 null
function usLogDelta(t){t=String(t||'').replace(/^貼上：/,'');let m;const v=s=>s=='沒填'?0:usNum(s);
 if(m=/^現金 (\S+) → (\S+)$/.exec(t)){const a=v(m[1]),b=v(m[2]);return a==null||b==null?null:{cash:b-a}}
 if(m=/^([A-Z0-9.\-]{1,10}) ([\d.]+) → ([\d.]+) 股$/.exec(t))return{n:m[1],dq:usQ(+m[3]-+m[2])};
 if(m=/^([A-Z0-9.\-]{1,10}) 新增 ([\d.]+) 股$/.exec(t))return{n:m[1],dq:+m[2]};
 if(m=/^([A-Z0-9.\-]{1,10}) 移除（原 ([\d.]+) 股）$/.exec(t))return{n:m[1],dq:-m[2]};return null}
// 圖下面那行說明：哪幾筆「更新部位」沒有成交價（usTrend 的 est；最多列 3 筆）
function usEstTxt(L){if(!L||!L.length)return'';const f=x=>`${x.d.slice(5).replace('-','/')} ${x.n} ${x.q>0?'+':'−'}${usQ(Math.abs(x.q))} 股`;return`${L.slice(0,3).map(f).join('、')}${L.length>3?`，等 ${L.length} 筆`:''}：用「更新部位」改的，沒有成交價，用當天收盤估`}
// 每個美股交易日一點的資產趨勢（2026-12-24，和台股 asTrend 同一套算法）：從現在的部位往回推每天的股數與現金，乘上那天的收盤
//  PX＝{日期:{代號:收盤}}（data/us/px）；T＝usCalc 的結果、auto＝自動價格檔（最後一點一律用畫面上的數字）；start＝第一點；bench＝大盤 ETF
//  買賣照成交日與金額（含手續費）；「更新部位」改的股數沒有成交價，用記錄當時的收盤估（est＝[{d,n,q}]，新的在前）；新增帳戶、同一檔換帳戶都不當成買賣（本來就有的部位）
//  同金流大盤：第一天把持股換成同金額的 bench，之後每筆買賣也在同一天、同金額買賣 bench；和持股一樣不含現金股利。twr＝持股的累積淨值（扣掉買賣金額）
//  man＝沒有收盤歷史、用現在的價格代替的代號；bad＝往回推變成負的股數（紀錄不完整）
function usTrend(us,T,PX,auto,start,bench){const A=(us&&us.accts)||[];if(!A.length||!T||!start)return null;const all=Object.keys(PX||{}).sort(),live=auto&&auto.d||'';
 if(live&&live>=start&&!all.includes(live)){all.push(live);all.sort()}const D=all.filter(d=>d>=start&&(!live||d<=live));if(D.length<2)return null;
 const N=D.length,E=D.map(()=>[]),iAt=(d,lt)=>{let k=-1;for(let i=0;i<N;i++){if(lt?D[i]<d:D[i]<=d)k=i;else break}return k},ids=new Set(A.map(a=>a.id)),tx=(us.tx||[]).filter(x=>x&&ids.has(x.acct)),est=[];
 const put=(i,e)=>{if(i>0)E[i].push(e)};
 for(const x of tx){const i=iAt(x.d||'');if(x.k=='b')put(i,{a:x.acct,n:x.n,dq:x.q,fl:x.procC/100,dc:x.cash?-x.procC/100:0});else if(x.k=='s')put(i,{a:x.acct,n:x.n,dq:-x.q,fl:-x.procC/100,dc:x.cash?x.procC/100:0});
  else if(x.k=='div'&&x.drip)put(i,{a:x.acct,n:x.n,dq:x.q,fl:0,dc:0});else if(US_CK[x.k])put(i,{a:x.acct,dc:usCashD(x)/100})}
 const drip=tx.filter(x=>x.k=='div'&&x.drip);
 // 部位變動紀錄：落在同一個交易日、同一檔的先合起來看。改過去又改回來＝沒有變；從一個帳戶移到另一個（含那時新增的帳戶）＝只是換位置，不是買賣
 const G={},lg=(us.log||[]).filter(l=>l&&!l.tx&&ids.has(l.acct)&&!US_TXRE.test(l.t||''));
 for(const l of lg){const o=usLogDelta(l.t);if(!o)continue;const i=iAt(l.dt||'',1);
  if(o.cash!=null){put(i,{a:l.acct,dc:o.cash});continue}if(drip.some(x=>x.acct==l.acct&&x.n==o.n&&(x.at||x.d)==l.dt&&Math.abs(x.q-o.dq)<1e-5))continue;
  const g=G[i+'|'+o.n]||(G[i+'|'+o.n]={i,n:o.n,by:{}});g.by[l.acct]=usQ((g.by[l.acct]||0)+o.dq)}
 // 新增的帳戶沒有記當時有哪幾檔：現在的股數扣掉之後的變動，就是新增當時的股數
 const born=(id,n)=>{let q=(usClean(A.find(a=>a.id==id).items).find(x=>x.n==n)||{}).q||0;for(const x of tx)if(x.acct==id&&x.n==n)q-=x.k=='s'?-x.q:x.k=='b'||x.drip?x.q:0;for(const k in G)if(G[k].n==n)q-=G[k].by[id]||0;return usQ(q)};
 const NA=lg.filter(l=>/^(貼上)?新增帳戶/.test(l.t||'')).map(l=>({a:l.acct,i:iAt(l.dt||'',1)}));
 for(const k in G){const g=G[k];if(!(g.i>0))continue;let net=Object.values(g.by).reduce((t,v)=>usQ(t+v),0);
  for(const x of NA)if(x.i==g.i&&net<-1e-6){const m=Math.min(-net,born(x.a,g.n));if(m>1e-6){put(g.i,{a:x.a,n:g.n,dq:m,fl:0,dc:0});net=usQ(net+m)}}
  for(const id in g.by)if(Math.abs(g.by[id])>1e-6)put(g.i,{a:id,n:g.n,dq:g.by[id],fl:0,dc:0});
  if(Math.abs(net)>1e-6){est.push({d:D[g.i],n:g.n,q:net});put(g.i,{a:Object.keys(g.by)[0],n:g.n,dq:0,net,dc:0})}}
 est.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);
 // 每檔每天的收盤：缺的沿用前一天；整段都沒有就用現在的價格
 const cs=new Set([bench]);for(const a of A)for(const x of usClean(a.items))cs.add(x.n);for(const L of E)for(const e of L)if(e.n)cs.add(e.n);const pr={},man=[];let bOk=false;const now=Object.fromEntries((T.rows||[]).map(r=>[r.n,r.px]));
 for(const n of cs){const k2=n.replace(/-/g,'.'),R=[];let last=null;for(const d of all){const o=PX[d]||{},v=usNum(o[n]??o[k2]??(d==live&&auto.px?auto.px[n]??auto.px[k2]:null));if(v>0)last=v;if(d>=start&&(!live||d<=live))R.push(last)}
  const f=R.find(v=>v!=null);if(n==bench)bOk=f!=null;if(f==null){const c=usNum(now[n]);pr[n]=R.map(()=>c);if(n!=bench)man.push(n)}else pr[n]=R.map(v=>v??f)}
 const st={};for(const a of A)st[a.id]={q:Object.fromEntries(usClean(a.items).map(x=>[x.n,x.q])),c:usNum(a.cash)||0};const pts=Array(N);let bad=0;
 for(let i=N-1;i>=0;i--){let mv=0,cash=0,fl=0;const by={};for(const id in st){let v=0;for(const n in st[id].q){const q=st[id].q[n];if(q<-1e-4)bad=1;if(q>1e-9&&pr[n]&&pr[n][i]!=null)v+=q*pr[n][i]}mv+=v;cash+=st[id].c;by[id]=v+st[id].c}
  for(const e of E[i]){const s=st[e.a];if(e.n){s.q[e.n]=usQ((s.q[e.n]||0)-e.dq);fl+=e.net!=null?e.net*(pr[e.n][i]||0):e.fl}s.c-=e.dc}
  pts[i]={d:D[i],mv,cash,usd:mv+cash,a:by,fl}}
 // 最後一點和畫面上的卡片一致（手填價、還沒進收盤歷史的都算在內）
 if(!live||D[N-1]==live){const p=pts[N-1];p.mv=T.mvC/100;p.cash=T.cashC/100;p.usd=T.valC/100;for(const a of T.accts||[])p.a[a.id]=a.valC/100}
 const B=pr[bench];let u=bOk?pts[0].mv/B[0]:0,idx=1;pts.forEach((p,i)=>{if(i){const a=pts[i-1].mv;if(a>0)idx*=(p.mv-p.fl)/a;if(bOk)u+=p.fl/B[i]}p.twr=idx;p.bm=bOk?u*B[i]:null});
 return{pts,est,man,bad,bench}}
// 已實現損益：某一年（y 留空＝全部）的賣出合計，依代號分組；divC＝同一年記的股利／利息
function usRealized(tx,y){const L=(tx||[]).filter(x=>x&&x.k=='s'&&(!y||String(x.d||'').slice(0,4)==y)),M={};let pnlC=0,noCost=0,procC=0,twd=0,twdN=0;
 for(const x of L){procC+=x.procC||0;if(x.pnlC==null){noCost++;continue}pnlC+=x.pnlC;if(x.fx>0){twd+=x.pnlC/100*x.fx;twdN++}const m=M[x.n]||(M[x.n]={n:x.n,pnlC:0,q:0,cnt:0});m.pnlC+=x.pnlC;m.q=usQ(m.q+x.q);m.cnt++}
 const D=(tx||[]).filter(x=>x&&x.k=='div'&&(!y||String(x.d||'').slice(0,4)==y));
 return{n:L.length,pnlC,procC,noCost,divC:D.reduce((t,x)=>t+(x.amtC||0),0),divN:D.length,twd:twdN&&twdN==L.length-noCost?Math.round(twd):null,by:Object.values(M).sort((a,b)=>Math.abs(b.pnlC)-Math.abs(a.pnlC))}}
// 美東的今天（美股交易日以美東日期為準）
function usNyDay(now){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now||new Date()).map(x=>[x.type,x.value]));return`${p.year}-${p.month}-${p.day}`}

// ---------- B 批：自動現價、要注意的事、跨市場主題、金額走勢、貼上更新
// 自動價格檔 {d, px:{代號:收盤}, pv:{代號:前一日收盤}}；類股代號（BRK.B／BRK-B）兩種寫法都查得到
function usAuto(file){if(!file||!file.px||!file.d)return null;const px={},pv={};for(const k in file.px){px[k]=file.px[k];if(k.includes('.'))px[k.replace(/\./g,'-')]=file.px[k]}
 for(const k in file.pv||{}){pv[k]=file.pv[k];if(k.includes('.'))pv[k.replace(/\./g,'-')]=file.pv[k]}return{d:file.d,px,pv,upd:file.upd||'',src:file.src||''}}
// 美股價格「應該要有」的交易日（美東日期）：正常盤收盤（含提早收盤）3 小時後才算當天，給台灣早上的抓價排程一點延誤空間
// now＝Date，hol＝data/mkt/holidays.json（us：休市日、usEarly：提早收盤）。2026-11-17 起取代「超過 3 個平日」的寬鬆判斷
function usExpDay(now,hol){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now||new Date()).map(o=>[o.type,o.value]));
 const H=hol||{},U=H.us||[],td=s=>{const w=new Date(s+'T00:00:00Z').getUTCDay();return w>0&&w<6&&!U.includes(s)},back=s=>{const t=new Date(s+'T00:00:00Z');do t.setUTCDate(t.getUTCDate()-1);while(!td(t.toISOString().slice(0,10)));return t.toISOString().slice(0,10)};
 const d=`${p.year}-${p.month}-${p.day}`,m=+p.hour*60+ +p.minute,e=(H.usEarly||{})[d],cl=e?+e.slice(0,2)*60+ +e.slice(3,5):960;return td(d)&&m>=cl+180?d:back(d)}
// a 到 b 之間有幾個平日（不含 a、含 b）
function usWeekdays(a,b){const n=usDays(a,b);if(n==null||n<=0)return 0;let c=0;const t=new Date(a+'T00:00:00Z');for(let i=0;i<n;i++){t.setUTCDate(t.getUTCDate()+1);const w=t.getUTCDay();if(w>=1&&w<=5)c++}return c}
const US_MAC={fomc:'聯準會利率決議',cpi:'美國 CPI（通膨）',jobs:'美國就業報告'};
// 總經事件換成台灣日期：聯準會是美東下午 2 點＝台灣隔天凌晨；CPI、就業是美東早上 8:30＝台灣當天晚上
function usMacTw(e){if(e.k!='fomc')return{d:e.d,when:'晚上'};const t=new Date(e.d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+1);return{d:t.toISOString().slice(0,10),when:'凌晨'}}
const usWOpt=us=>{const w=(us&&us.watch)||{},mv=usNum(w.mv),cap=usNum(w.cap);return{mv:mv>0?mv:5,cap:cap>0?cap:30}};
// 要注意的事：持股財報（前後）、總經、單日大漲跌、單一持股占比、價格沒更新。ev＝{earn:{代號:{d,t}}}，mac＝{ev:[{d,k}]}
// exp＝usExpDay() 算的應有交易日（讀不到休市日曆時傳 null，退回「超過 3 個平日」）
function usWatch(us,T,auto,ev,mac,today,exp){const W=[],o=usWOpt(us),E=(ev&&ev.earn)||{};
 if(auto&&auto.d&&T.rows.some(r=>r.src=='a')){if(exp?auto.d<exp:usWeekdays(auto.d,today)>3)W.push({k:'stale',pr:0,t:exp?`美股價格停在 ${auto.d}（應該要有 ${exp}）：市值、損益、單日漲跌和問 AI 的數字都是舊的。通常是資料來源還沒更新，「資料補跑」會再抓；急用可以先手填現價`:`美股價格停在 ${auto.d}，超過 3 個平日沒更新`})}
 for(const r of T.rows){const e=E[r.n]||E[r.n.replace(/-/g,'.')];if(e&&e.d){const n=usDays(today,e.d),tm=e.t=='pre'?'盤前':e.t=='post'?'盤後':'';
   if(n>=0&&n<=14)W.push({k:'earn',pr:n<=1?1:2,n:r.n,d:e.d,days:n,t:`${r.n} 財報 ${e.d}${tm?'（美東'+tm+'）':''}${n==0?'，今天':n==1?'，明天':`，${n} 天後`}`});
   else if(n<0&&n>=-5)W.push({k:'earnDone',pr:1,n:r.n,d:e.d,days:n,t:`${r.n} 財報已在 ${e.d} 公布：做一次「財報後檢查」`})}
  if(auto&&r.src=='a'){const pv=usNum(auto.pv[r.n]);if(pv>0){const c=(r.px-pv)/pv*100;if(Math.abs(c)>=o.mv)W.push({k:'move',pr:1,n:r.n,chg:c,t:`${r.n} 單日 ${c>=0?'+':''}${c.toFixed(1)}%（${auto.d}）`})}}
  if(r.w!=null&&r.w>=o.cap)W.push({k:'cap',pr:2,n:r.n,w:r.w,t:`${r.n} 占美股持股 ${r.w.toFixed(0)}%，超過你設的 ${o.cap}%`})}
 for(const e of (mac&&mac.ev)||[]){if(!US_MAC[e.k])continue;const tw=usMacTw(e),n=usDays(today,tw.d);if(n>=0&&n<=7)W.push({k:'macro',pr:n<=1?1:2,d:tw.d,mk:e.k,days:n,t:`${US_MAC[e.k]}：台灣 ${tw.d} ${tw.when}${n==0?'（今天）':n==1?'（明天）':''}${e.tent?'（暫定）':''}`})}
 return W.sort((a,b)=>a.pr-b.pr||(a.days??0)-(b.days??0))}
const US_NOTAG='美股（未分主題）';
// 跨市場主題集中度：沒填主題的美股合成一格（不提醒）。twGrp＝{主題:新台幣}（台股主動持股，現有函式算的），美股用 attr.tag；分母 tot＝新台幣全資產
function usThemes(twGrp,T,fx,tot){const M={},f=fx?fx.v:null,get=g=>M[g]||(M[g]={g,tw:0,us:0});
 for(const g in twGrp||{})get(g).tw+=+twGrp[g]||0;
 if(f)for(const r of T.rows)if(r.mvC>0)get(r.tag||US_NOTAG).us+=r.mvC/100*f;
 return Object.values(M).map(x=>Object.assign(x,{v:x.tw+x.us,p:tot>0?(x.tw+x.us)/tot*100:0})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v)}
// 主題集中度分台股、美股兩欄（2026-11-30）：各自依金額排序，前 n 個之後合成「其他」；p＝占全資產 %。
// tw＝{主題:新台幣}（台股主動持股，族群取法同 stGrpOf）＋etf＝{ETF 名稱:新台幣}（被動部位，每檔一列）；美股沒填主題的各自一列（代號＋「未分主題」）
function usThemeCols(tw,etf,T,fx,tot,n){n=n||5;const f=fx?fx.v:null,col=M=>{const L=Object.entries(M).map(([g,v])=>({g,v:+v||0})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v),top=L.slice(0,n),rest=L.slice(n);
  if(rest.length)top.push({g:`其他 ${rest.length} 項`,v:rest.reduce((a,x)=>a+x.v,0),other:1});const sum=L.reduce((a,x)=>a+x.v,0);
  return{rows:top.map(x=>Object.assign(x,{p:tot>0?x.v/tot*100:0})),v:sum,p:tot>0?sum/tot*100:0}};
 const A={};for(const g in tw||{})A[g]=(A[g]||0)+(+tw[g]||0);for(const g in etf||{})A[g]=(A[g]||0)+(+etf[g]||0);
 const U={};if(f)for(const r of T.rows)if(r.mvC>0){const g=r.tag||`${r.n}（未分主題）`;U[g]=(U[g]||0)+r.mvC/100*f}
 return{tw:col(A),us:col(U),noFx:!f}}
// 金額走勢：同一天只留一筆；超過一年的每個月只留最後一筆
function usHistAdd(hist,pt,today){const M={};for(const h of hist||[])if(h&&h.d)M[h.d]=h;if(pt&&pt.d)M[pt.d]=pt;let L=Object.values(M).sort((a,b)=>a.d<b.d?-1:1);
 const cut=new Date((today||pt.d)+'T00:00:00Z');cut.setUTCFullYear(cut.getUTCFullYear()-1);const c=cut.toISOString().slice(0,10),last={};
 for(const h of L)if(h.d<c)last[h.d.slice(0,7)]=h.d;return L.filter(h=>h.d>=c||last[h.d.slice(0,7)]==h.d)}
// 貼上更新（投資帳本 v1 的 positions 其中一筆）：整個帳戶覆寫；partial＝只更新出現的代號，其他不動
// 沒帶 cost、avg 的保留原本的成本；回傳更新後的 items、cash、變動清單、要寫入的手填現價
function usPasteApply(A,pos,partial){const old=usClean(A?A.items:[]),O={};for(const x of old)O[x.n]=x;const seen={},items=[],px={},bad=[];
 for(const it of (pos&&pos.items)||[]){const n=usCode(it&&(it.code||it.n)),q=usNum(it&&(it.qty??it.q));if(!n){bad.push('有一筆沒有代號');continue}if(q==null||q<0){bad.push(n+' 沒有股數');continue}
  const cost=usNum(it.cost),avg=usNum(it.avg),p=usNum(it.price);let c0=cost!=null&&cost>=0?cost:avg!=null&&avg>=0?avg*q:(O[n]?O[n].c0:null);
  if(seen[n]){bad.push(n+' 重複出現，已合併');const k=items.find(x=>x.n==n);if(k){k.q+=q;k.c0=k.c0!=null&&c0!=null?k.c0+c0:null}}else if(q>0){seen[n]=1;items.push({n,q,c0})}else seen[n]=1;
  if(p>0)px[n]=p}
 if(partial)for(const x of old)if(!seen[x.n])items.push(x);
 const cash=pos&&usNum(pos.cash)!=null?usNum(pos.cash):(A?usNum(A.cash):null),after={name:A?A.name:(pos&&pos.account)||'',cash,items:usClean(items)};
 return{after,diff:A?usDiff(A,after):after.items.map(x=>`${x.n} 新增 ${x.q} 股`).concat(cash!=null?[`現金 ${cash}`]:[]),px,bad}}

// 貼上截圖時要寫入的手填現價（2026-12-03）：截圖上的現價可能是盤前、盤後或夜間時段（2026-12-06 起）的成交價，不是正常盤收盤價。
// 預設只寫入沒有自動收盤價的代號（auto＝prices.json 的 px）；all＝true 才連有自動價的也用截圖價
function usPastePx(px,auto,all){const o={};for(const n in px||{})if(all||!(auto&&auto[n]!=null))o[n]=px[n];return o}

if(typeof module!='undefined'&&module.exports)module.exports={US_V,usThemeCols,usNum,usCode,usC,usQ,usDays,usDef,usAcctDef,usOn,usNewId,usPx,usClean,usAcctCalc,usCalc,usAlloc,usFx,usAlerts,usAllView,usDiff,usAuto,usExpDay,usWeekdays,US_MAC,usMacTw,usWOpt,usWatch,usThemes,usHistAdd,usTrend,usLogDelta,usPasteApply,usPastePx,US_NOTAG};
