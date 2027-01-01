// 自動檢核卡：用公開資料（data/chk.json，每個交易日由 GitHub Actions 產生）判斷策略條件是否符合
// 策略條件是文字，這裡把常見的寫法對應到資料（例如「收盤價在季線 ±3% 內」→ 收盤價與 60 日均線）；看不懂的條件維持手動勾選
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

let CK=null,ckBusy=0,ckErr=0;const CKM={};
async function ckLoad(){if(ckBusy||(CK&&Date.now()-CK._t<18e5))return;ckBusy=1;try{const j=await pxGet('chk.json');if(j&&j.s&&j.f){j._t=Date.now();CK=j;ckErr=0;for(const k in CKM)delete CKM[k]}else ckErr=1;ckRefresh()}finally{ckBusy=0}}
// 某檔股票的指標（物件）；沒有資料＝null
function ckM0(c){c=cU(c);if(!CK||!c)return null;if(CKM[c]!==undefined)return CKM[c];const a=CK.s[c];if(!a){CKM[c]=null;return null}const o={};CK.f.forEach((k,i)=>o[k]=a[i]);return CKM[c]=o}
// 檢核資料是前一個交易日收盤；之後有新價格（手填的盤中價，或網頁抓到的當天收盤）時，和價格有關的條件改用新價格試算
// RSI、MACD、均線、法人、融資、營收維持用檢核資料
// 現價：存的價格（持股、論點、手填）和網頁最新抓到的收盤價（PXL），取日期比較新的那個；都沒有時用檢核資料的收盤
// 沒持有、沒論點的股票（例如評估新股票）存的價格不會自動更新，所以一定要經過這裡，不能直接讀 S.px
function pxNow(c){c=cU(c);const v=num((S.px||{})[c]),d=(S.pxd||{})[c]||'',a=(S.pxa||{})[c];let r=v!=null?{v,d,auto:!!a,src:a||''}:null;
 const L=typeof PXL!='undefined'&&PXL?PXL[c]:null;if(L&&L.v>0&&(!r||!r.d||L.d>r.d||(L.d==r.d&&!r.auto)))r={v:L.v,d:L.d,auto:true,src:L.src||1};
 const o=CK&&CK.d?ckM0(c):null;if(o&&o.c!=null&&(!r||(r.auto||!r.d)&&r.d<CK.d))r={v:o.c,d:CK.d,auto:true,src:'檢核資料'};return r}
// 資料「應該要到」的最近交易日（當天 15:00 後才算當天；休市日用 data/mkt/holidays.json）
const twHol=d=>typeof HOL!='undefined'&&HOL&&Array.isArray(HOL.tw)&&HOL.tw.includes(d);
function twTd(d){const w=new Date(d+'T00:00:00Z').getUTCDay();return w>0&&w<6&&!twHol(d)}
function twPrevTd(d){let x=ckAddD(d,-1);for(let k=0;k<30&&!twTd(x);k++)x=ckAddD(x,-1);return x}
function twExpTd(hh=15){const h=typeof AS_HOUR!='undefined'?AS_HOUR:new Date(Date.now()+8*36e5).getUTCHours();return twTd(TODAY)&&h>=hh?TODAY:twPrevTd(TODAY)}
// 資料日期比應該要到的交易日舊：回傳應該要的日期（給「⚠️ 非最新」用），沒有過期回傳空字串
// hh：當天幾點後才要求有當天資料（收盤價 15 點；檢核資料 18 點，三大法人、指標排程比較晚）
const pxStale=(d,hh=15)=>{const e=twExpTd(hh);return d&&d<e?e:''};
function ckM(c){const o=ckM0(c);if(!o)return o;c=cU(c);const P=pxNow(c),px=P?P.v:null,d=P?P.d:'',auto=!!(P&&P.auto);
 if(px==null||px==o.c)return o;if(auto?d>CK.d:d>=CK.d||!d){const r=o.c>0?px/o.c:1;
  // 本益比、股價淨值比是用檢核資料那天的收盤算的；換成新價格時一起等比例換算，不然觸發價和判斷會把兩天的數字混在一起
  return Object.assign({},o,{c:px,live:{px,d,auto,c0:o.c,pe:o.pe,pb:o.pb},pe:o.pe!=null?Math.round(o.pe*r*100)/100:o.pe,pb:o.pb!=null?Math.round(o.pb*r*100)/100:o.pb})}return o}
// 股價淨值比在近 10 年區間的位置：用現價換算時改用門檻比較（pbQ＝下 1/3、上 1/3 的門檻，和 pbPct10 同一個定義）
const ckPbLo=m=>m.live&&m.pbQ&&m.pbQ[0]!=null&&m.pb!=null?m.pb<=m.pbQ[0]:m.pbPct10<=1/3,ckPbHi=m=>m.live&&m.pbQ&&m.pbQ[1]!=null&&m.pb!=null?m.pb>m.pbQ[1]:m.pbPct10>=2/3;
// 「區間的位置」是百分位：高於近 10 年每月樣本的幾成（不是最低到最高之間的線性位置）
const ckPbTx=m=>m.live&&m.pbQ&&m.pb!=null?`股價淨值比 ${f2(m.pb)}（用現價換算；檢核資料那天 ${f2(m.live.pb)}，高於近 10 年 ${Math.round(m.pbPct10*100)}% 的月份）；下 1/3 門檻 ${f2(m.pbQ[0])}、上 1/3 門檻 ${f2(m.pbQ[1])}`:`股價淨值比 ${f2(m.pb)}${m.live?'（用現價換算）':''}，${m.live?`檢核資料那天 ${f2(m.live.pb)} `:''}高於近 10 年 ${Math.round(m.pbPct10*100)}% 的月份（百分位）`;
const ckLive=m=>m&&m.live?(m.live.auto?`價格條件用 ${ckMD(m.live.d)} 收盤 ${f2(m.live.px)} 試算，本益比、股價淨值比照比例換算（檢核資料是 ${ckMD(CK.d)} 收盤 ${f2(m.live.c0)}）`:`價格條件用你填的現價 ${f2(m.live.px)} 試算，本益比、股價淨值比照比例換算（檢核資料是 ${ckMD(CK.d)} 收盤 ${f2(m.live.c0)}）`):'';
const ckMD=d=>d?String(d).slice(5).replace('-','/'):'';
// 資料日期一句話
function ckAsOf(){if(!CK)return'';return`收盤 ${ckMD(CK.d)}${CK.f&&CK.f.includes('adj')?'（價格指標已還原權息）':''}｜法人 ${ckMD(CK.dC)||'—'}｜融資 ${ckMD(CK.dM)||'—'}｜月營收 ${CK.rM||'—'}${CK.bW&&CK.bW.length?'｜大戶 '+ckMD(CK.bW[CK.bW.length-1]):''}`}

// ---------- 條件文字 → 判斷
const CK_MA={'月線':['m20','m20p',20],'季線':['m60','m60p',60],'半年線':['m120','m120p',120]};
const ckN=s=>String(s||'').replace(/〔[^〕]*〕/g,'').replace(/（[^）]*）|\([^)]*\)/g,'').replace(/\s+/g,'').replace(/，/g,',').replace(/：/g,':').replace(/＞/g,'>').replace(/＜/g,'<').replace(/[≧]|>=/g,'≥').replace(/[≦]|<=/g,'≤').replace(/[～〜]/g,'~').replace(/％/g,'%').replace(/；/g,';').replace(/^第\d+批:/,'').replace(/^[-‧•]/,'').replace(/^符合上面條件,且/,'');
const f1=x=>x==null?'—':(Math.round(x*10)/10).toLocaleString(),f2=x=>x==null?'—':(+x).toLocaleString(undefined,{maximumFractionDigits:2}),pc=x=>(x>=0?'+':'')+(Math.round(x*10)/10)+'%';
const ckSum=(a,n)=>a&&a.length>=n&&a.slice(-n).every(x=>x!=null)?a.slice(-n).reduce((s,x)=>s+x,0):null;
const R_=(v,why,miss)=>({v,why:why||'',miss:miss||''});
// fix：資料不足時要補什麼（attr:growth／attr:theme／eps／guide／theme:名稱）；沒有 fix＝要等資料累積
const NA=(miss,fix)=>Object.assign(R_(null,'',miss),fix?{fix:[fix]}:{});
// 每個寫法：[正規表示式, (比對結果)=>(指標 m, 大盤 k)=>結果]
const CK_ATOMS=[
 [/^符合上面條件$/,()=>()=>({skip:1})],
 [/^(?:收盤價?|股價)?(?:站上|站回|在|位於)?(月線|季線|半年線)(?:之上|以上|上方)?$/,x=>m=>{const[k]=CK_MA[x[1]],ma=m[k];if(ma==null)return NA(x[1]+'資料不足');return R_(m.c>ma,`收盤 ${f2(m.c)}，${x[1]} ${f2(ma)}（${pc((m.c/ma-1)*100)}）`)}],
 [/^(?:收盤價?|股價)?(?:在|位於)?(月線|季線|半年線)±(\d+(?:\.\d+)?)%(?:內|以內)?$/,x=>m=>{const[k]=CK_MA[x[1]],ma=m[k];if(ma==null)return NA(x[1]+'資料不足');const d=(m.c/ma-1)*100;return R_(Math.abs(d)<=+x[2],`收盤 ${f2(m.c)}，${x[1]} ${f2(ma)}（${pc(d)}）`)}],
 [/^(?:股價)?距(月線|季線|半年線)乖離(?:>|超過)(\d+(?:\.\d+)?)%$/,x=>m=>{const[k]=CK_MA[x[1]],ma=m[k];if(ma==null)return NA(x[1]+'資料不足');const d=(m.c/ma-1)*100;return R_(d>+x[2],`距${x[1]} ${pc(d)}`)}],
 [/^(月線|季線|半年線)(走平或上彎|上彎|走平)$/,x=>m=>{const[k,kp]=CK_MA[x[1]];if(!kp||m[k]==null||m[kp]==null)return NA(x[1]+'斜率資料不足');const d=(m[k]/m[kp]-1)*100;return R_(x[2]=='上彎'?d>0:x[2]=='走平'?Math.abs(d)<=0.2:d>=-0.2,`${x[1]} 5 日變化 ${pc(d)}`)}],
 [/^股價位於(月線|季線|半年線)與(月線|季線|半年線)之上$/,x=>m=>{const a=m[CK_MA[x[1]][0]],b=m[CK_MA[x[2]][0]];if(a==null||b==null)return NA('均線資料不足');return R_(m.c>a&&m.c>b,`收盤 ${f2(m.c)}，${x[1]} ${f2(a)}，${x[2]} ${f2(b)}`)}],
 [/^RSI跌破(\d+)後回升到(\d+)以上$/,x=>m=>m.rsi==null?NA('RSI 資料不足'):R_(m.rsiLo<+x[1]&&m.rsi>=+x[2],`RSI ${f1(m.rsi)}，近 20 日最低 ${f1(m.rsiLo)}`)],
 [/^RSI(?:<|小於|低於)(\d+)$/,x=>m=>m.rsi==null?NA('RSI 資料不足'):R_(m.rsi<+x[1],`RSI ${f1(m.rsi)}`)],
 [/^RSI(?:>|大於|高於)(\d+)$/,x=>m=>m.rsi==null?NA('RSI 資料不足'):R_(m.rsi>+x[1],`RSI ${f1(m.rsi)}`)],
 [/^RSI介於(\d+)[~-](\d+)$/,x=>m=>m.rsi==null?NA('RSI 資料不足'):R_(m.rsi>=+x[1]&&m.rsi<=+x[2],`RSI ${f1(m.rsi)}`)],
 [/^MACD柱狀體?由負轉正$/,x=>m=>m.mh==null?NA('MACD 資料不足'):R_(m.mh>0&&m.mhLo<0,`柱狀體 ${f2(m.mh)}，前 3 日最低 ${f2(m.mhLo)}`)],
 [/^(投信|外資)(?:或(投信|外資))?近(\d+)日合計買超(?:≥近(\d+)日平均成交量的(\d+(?:\.\d+)?)%)?$/,x=>m=>{const n=+x[3],who=[x[1],x[2]].filter(Boolean),L=who.map(w=>({w,s:ckSum(m[w=='投信'?'it':'fi'],n)}));
  if(n>10)return NA('法人資料只保留近 10 日');if(L.some(o=>o.s==null))return NA('法人資料不足');const th=x[5]?(m.av20||0)*x[5]/100:0;
  return R_(L.some(o=>x[5]?o.s>=th:o.s>0),L.map(o=>`${o.w}近 ${n} 日 ${o.s>0?'+':''}${R(o.s)} 張`).join('，')+(x[5]?`（門檻 ${R(th)} 張＝20 日均量 ${R(m.av20)} × ${x[5]}%）`:''))}],
 [/^(投信|外資)(由賣轉買,?|轉為)?連(?:買|續買超)?(\d+)日(?:買超)?$/,x=>m=>{const a=m[x[1]=='投信'?'it':'fi'],n=+x[3];if(!a||a.length<n+1)return NA('法人資料不足');const L=a.slice(-n),pre=a[a.length-n-1];
  const ok=L.every(v=>v>0)&&(!x[2]||pre<=(x[2].startsWith('由賣')?-1:0));return R_(ok,`${x[1]}近 ${n+1} 日：${a.slice(-n-1).map(v=>(v>0?'+':'')+R(v)).join('、')} 張`)}],
 [/^(投信|外資)連(\d+)日賣超$/,x=>m=>{const a=m[x[1]=='投信'?'it':'fi'],n=+x[2];if(!a||a.length<n)return NA('法人資料不足');return R_(a.slice(-n).every(v=>v<0),`${x[1]}近 ${n} 日：${a.slice(-n).map(v=>(v>0?'+':'')+R(v)).join('、')} 張`)}],
 [/^融資餘額近(10|20)日(增加|減少)(不超過|≤|≥|超過|>)?(\d+(?:\.\d+)?)%$/,x=>m=>{const g=m.mg,b0=g&&g[0],bn=g&&g[x[1]=='10'?1:2];if(b0==null||!bn)return NA('融資資料不足');const d=(b0/bn-1)*100,p=+x[4],op=x[3]||'≥';
  const v=x[2]=='增加'?(op=='不超過'||op=='≤'?d<=p:d>=p):(op=='不超過'||op=='≤'?-d<=p:-d>=p);return R_(v,`融資餘額 ${R(b0)} 張，${x[1]} 日前 ${R(bn)} 張（${pc(d)}）`)}],
 [/^融資餘額近(10|20)日(?:沒有增加|未增加|持平或減少)$/,x=>m=>{const g=m.mg,b0=g&&g[0],bn=g&&g[x[1]=='10'?1:2];if(b0==null||!bn)return NA('融資資料不足');const d=(b0/bn-1)*100;return R_(d<=0,`融資餘額 ${R(b0)} 張，${x[1]} 日前 ${R(bn)} 張（${pc(d)}）`)}],
 [/^(?:月營收)?年增率連(\d+)個月>(-?\d+(?:\.\d+)?)%(且加速)?$/,x=>m=>{const n=+x[1],y=m.ry;if(!y||y.length<n||y.slice(-n).some(v=>v==null))return NA('月營收資料不足');const L=y.slice(-n);
  return R_(L.every(v=>v>+x[2])&&(!x[3]||L.every((v,i)=>!i||v>L[i-1])),`近 ${n} 個月年增率 ${L.map(v=>v+'%').join('、')}${m.rLag?'（最新月份還沒公布）':''}`)}],
 [/^月營收年增率(?:>|大於)(-?\d+(?:\.\d+)?)%?$/,x=>m=>{const y=m.ry,v=y&&y[y.length-1];if(v==null)return NA('月營收資料不足');return R_(v>+x[1],`最新月營收年增率 ${v}%${m.rLag?'（最新月份還沒公布）':''}`)}],
 [/^月營收年增率(?:由負)?轉正$/,x=>m=>{const y=m.ry;if(!y||y.length<2||y.slice(-2).some(v=>v==null))return NA('月營收資料不足');const[a,b]=y.slice(-2);return R_(b>0&&a<=0,`年增率 ${a}% → ${b}%`)}],
 [/^(?:月營收)?(?:年增率)?(?:由負轉正|衰退幅度連(\d+)個月收斂)$/,x=>m=>{const n=+(x[1]||2),y=m.ry;if(!y||y.length<n||y.slice(-n).some(v=>v==null))return NA('月營收資料不足');const L=y.slice(-n);
  return R_(x[1]?L.every((v,i)=>v<0&&(!i||v>L[i-1])):(L[1]>0&&L[0]<=0),`近 ${n} 個月年增率 ${L.map(v=>v+'%').join('、')}`)}],
 [/^月營收創(?:歷史)?新高$/,x=>m=>m.rHi==null?NA('月營收資料不足'):R_(!!m.rHi&&!m.rLag,`和 ${CK.rFrom} 以來每個月比較${m.rLag?'（最新月份還沒公布）':''}`)],
 [/^突破前波高點(?:或整理區)?$/,x=>m=>m.hi60==null?NA('資料不足'):R_(m.c>m.hi60,`收盤 ${f2(m.c)}，前 60 日最高收盤 ${f2(m.hi60)}`)],
 [/^(?:當天)?成交量>(20)日均量([\d.]+)倍$/,x=>m=>m.v==null||!m.av20?NA('成交量資料不足'):R_(m.v>m.av20*x[2],`成交量 ${R(m.v)} 張，20 日均量 ${R(m.av20)} 張（${(m.v/m.av20).toFixed(1)} 倍）`)],
 [/^近(20)日平均成交量≥([\d,]+)張$/,x=>m=>m.av20==null?NA('成交量資料不足'):R_(m.av20>=+x[2].replace(/,/g,''),`20 日均量 ${R(m.av20)} 張`)],
 [/^大盤從(?:52週)?高點回檔≥(\d+)%$/,x=>(m,k)=>{const t=k&&k.taiex;if(!t||!t.c)return NA('加權指數資料不足');const d=(t.c/t.hi250-1)*100;return R_(d<=-x[1],`加權指數 ${f2(t.c)}，近一年最高 ${f2(t.hi250)}（${pc(d)}）`)}],
 [/^外資單日賣超達(?:年度|近一年)前(\d+)大$/,x=>(m,k)=>{const f=k&&k.fx;if(!f)return NA('外資金額資料不足');return R_(f.v<0&&f.rank<=+x[1],`外資 ${ckMD(f.d)} ${f.v>0?'買超':'賣超'} ${f2(Math.abs(f.v))} 億${f.v<0?`，近 ${f.n} 個交易日第 ${f.rank} 大`:''}`,f.n<200?`（目前只有 ${f.n} 個交易日的資料）`:'')}],
 [/^(?:個股)?從52週高點回落≥(\d+)%$/,x=>m=>{if(m.hi250==null)return NA('資料不足');const d=(m.c/m.hi250-1)*100;return R_(d<=-x[1],`收盤 ${f2(m.c)}，近一年最高收盤 ${f2(m.hi250)}（${pc(d)}）`,m.n<240?`（只有 ${m.n} 個交易日的資料）`:'')}],
 [/^加權指數站(?:回|上)月線$/,x=>(m,k)=>{const t=k&&k.taiex;if(!t||t.m20==null)return NA('加權指數資料不足');return R_(t.c>t.m20,`加權指數 ${f2(t.c)}，月線 ${f2(t.m20)}`)}],
 [/^千張大戶持股比例?連(\d+)週上升$/,x=>m=>{const n=+x[1],b=(m.bh||[]).filter(v=>v!=null);if(b.length<n+1)return NA(`股權分散表每週累積，需要 ${n+1} 週（目前 ${b.length} 週）`);const L=b.slice(-n-1);return R_(L.every((v,i)=>!i||v>L[i-1]),`千張大戶 ${L.map(v=>v+'%').join(' → ')}`)}],
 // ---------- 技術（新增）
 [/^收盤價?(?:≤|低於)(月線|季線|半年線)(?:\+(\d+(?:\.\d+)?)%)?$/,x=>m=>{const[k]=CK_MA[x[1]],ma=m[k];if(ma==null)return NA(x[1]+'資料不足');const p=+(x[2]||0);return R_(m.c<=ma*(1+p/100),`收盤 ${f2(m.c)}，${x[1]} ${f2(ma)}（${pc((m.c/ma-1)*100)}）`)}],
 [/^收盤價?低於(月線|季線|半年線)(\d+(?:\.\d+)?)%以上$|^(月線|季線|半年線)負乖離≥?(\d+(?:\.\d+)?)%$/,x=>m=>{const w=x[1]||x[3],p=+(x[2]||x[4]),[k]=CK_MA[w],ma=m[k];if(ma==null)return NA(w+'資料不足');const d=(m.c/ma-1)*100;return R_(d<=-p,`收盤 ${f2(m.c)}，${w} ${f2(ma)}（${pc(d)}）`)}],
 [/^連(\d+)日不創20日新低$/,x=>m=>m.dNL==null?NA('資料不足'):R_(m.dNL>=+x[1],`已連 ${m.dNL} 日沒有創 20 日新低`)],
 [/^突破前20日高點$/,x=>m=>m.hi20==null?NA('資料不足'):R_(m.c>m.hi20,`收盤 ${f2(m.c)}，前 20 日最高收盤 ${f2(m.hi20)}`)],
 [/^賺賠比<(\d+(?:\.\d+)?)$/,x=>m=>{const st=CKX.st;if(!st)return NA('要搭配策略計算');const s=stStopCalc(st,CKX.c,m.c),r=s?stRR(CKX.c,m.c,s.v):null;if(!r)return NA('算不出賺賠比');
  return R_(r.rr<+x[1],`以收盤 ${f2(m.c)} 計：目標 ${f2(r.tgt)}（近一年最高收盤）、停損 ${f2(s.v)}（${s.t}），賺賠比 ${r.rr.toFixed(1)}`)}],
 [/^除息前(\d+)個交易日$/,x=>m=>{const n=+x[1],e=(S.events||[]).filter(e=>!e.done&&cU(e.code)==CKX.c&&/除息|除權/.test(e.type||'')&&e.date>=TODAY&&dDays(TODAY,e.date)<=n*1.45).sort((a,b)=>a.date<b.date?-1:1)[0];return R_(!!e,e?`${ckMD(e.date)} ${e.type}`:'事件裡沒有近期的除息日')}],
 [/^加權指數站(?:回|上)季線$/,x=>(m,k)=>{const t=k&&k.taiex;if(!t||t.m60==null)return NA('加權指數資料不足');return R_(t.c>t.m60,`加權指數 ${f2(t.c)}，季線 ${f2(t.m60)}`)}],
 [/^千張大戶持股比例?近1週沒有下降$/,x=>m=>{const b=(m.bh||[]).filter(v=>v!=null);if(b.length<2)return NA(`股權分散表每週累積，需要 2 週（目前 ${b.length} 週）`);const[a,c]=b.slice(-2);return R_(c>=a,`千張大戶 ${a}% → ${c}%`)}],
 // ---------- 財報、估值、股利（證交所、櫃買中心、公開資訊觀測站）
 [/^毛利率沒有連(\d+)季下滑$/,x=>m=>{const n=+x[1],g=(m.gm||[]).filter(v=>v!=null);if(g.length<n+1)return NA('季報資料不足');const L=g.slice(-n-1),down=L.every((v,i)=>!i||v<L[i-1]);return R_(!down,`近 ${n+1} 季毛利率 ${ckGmTxt(m,L)}`)}],
 [/^毛利率持平或上升$/,x=>m=>{const g=(m.gm||[]).filter(v=>v!=null);if(g.length<2)return NA('季報資料不足');const[a,b]=g.slice(-2);return R_(b>=a-0.5,`毛利率 ${ckGmTxt(m,[a,b])}`)}],
 [/^近4季EPS合計>0$/,x=>m=>m.eps4==null?NA('財報資料不足'):R_(m.eps4>0,`近 4 季 EPS ${f2(m.eps4)} 元`)],
 [/^近3年EPS穩定$/,x=>m=>{const y=m.epsY;if(!y||y.length<3||y.some(v=>v==null))return NA('年度 EPS 資料不足');const ok=y.every((v,i)=>v>0&&(!i||v>=y[i-1]*0.7));return R_(ok,`近 3 年 EPS ${y.map(f2).join('、')} 元（每年都賺錢，且沒有一年比前一年少 3 成以上）`)}],
 [/^近3年平均配息率>(\d+)%$/,x=>m=>m.pay3==null?NA('股利資料不足'):R_(m.pay3>+x[1],`近 3 年平均配息率 ${f1(m.pay3)}%`)],
 [/^殖利率≥(\d+(?:\.\d+)?)%$/,x=>m=>{if(m.dps3==null)return NA('股利資料不足');const y=m.dps3/m.c*100;return R_(y>=+x[1],`近 3 年平均現金股利 ${f2(m.dps3)} 元 ÷ 收盤 ${f2(m.c)}＝${f1(y)}%`)}],
 [/^殖利率(?:降到|<)(\d+(?:\.\d+)?)%以下?$/,x=>m=>{if(m.dps3==null)return NA('股利資料不足');const y=m.dps3/m.c*100;return R_(y<+x[1],`殖利率 ${f1(y)}%`)}],
 [/^負債比<(\d+)%$/,x=>m=>m.debt==null?NA('財報資料不足'):R_(m.debt<+x[1],`負債比 ${f1(m.debt)}%（最新一季）`)],
 [/^自由現金流為正$/,x=>m=>m.fcf==null?NA('現金流量資料不足'):R_(m.fcf>0,`近 4 季營業＋投資現金流 ${f1(m.fcf/1e5)} 億元`)],
 [/^本益比≤近5年本益比中位數$/,x=>m=>m.pe==null||m.peMed5==null?NA(m.pe==null?'本益比資料不足（可能虧損）':'本益比歷史資料不足'):R_(m.pe<=m.peMed5,`本益比 ${f1(m.pe)} 倍，近 5 年中位數 ${f1(m.peMed5)} 倍（近四季實際 EPS）`)],
 [/^股價淨值比落在近10年區間的下1\/3$/,x=>m=>m.pbPct10==null?NA('股價淨值比歷史資料不足'):R_(ckPbLo(m),ckPbTx(m))],
 [/^同產業月營收年增率中位數連(\d+)個月改善$/,x=>m=>{const g=typeof indOf=='function'?indOf(CKX.c):'',a=g&&CK.ind?CK.ind[g]:null,n=+x[1];if(!a||a.length<n+1)return NA('產業資料不足');const L=a.slice(-n-1);return R_(L.every((v,i)=>!i||v>L[i-1]),`${g}營收年增率中位數 ${L.map(v=>v+'%').join(' → ')}`)}],
 [/^(?:最新)?月營收年增率連(\d+)個月放緩$/,x=>m=>{const n=+x[1],y=m.ry;if(!y||y.length<n+1)return NA('月營收資料不足');const L=y.slice(-n-1);return R_(L.every((v,i)=>!i||v<L[i-1]),`年增率 ${L.map(v=>v+'%').join(' → ')}`)}],
 // ---------- 股票屬性（每檔確認一次）
 [/^產業有2年以上結構性成長$/,x=>m=>ckAttr('growth',1,'結構性成長')],
 [/^不是景氣循環股$/,x=>m=>ckAttr('cyc',0,'景氣循環股')],
 [/^景氣循環產業$/,x=>m=>ckAttr('cyc',1,'景氣循環股')],
 [/^產業龍頭或寡占$/,x=>m=>ckAttr('lead',1,'產業龍頭')],
 // ---------- 前瞻資料（法人預估、法說指引、主題指標；資料超過 120 天顯示 ❔）
 [/^法人預估明年EPS年增≥(\d+)%$/,x=>m=>{const o=ckOut(CKX.c),y0=+TODAY.slice(0,4),a=o.lat(y0),b=o.lat(y0+1);if(a==null||b==null)return NA(o.old(y0)||o.old(y0+1)?`EPS 預估超過 4 個月，請更新（${y0}、${y0+1} 年）`:`前瞻資料沒有 ${y0}、${y0+1} 年的 EPS 預估，不算過關（查過沒有法人在追的也一樣：改看累計 EPS、營收的做法還沒有驗證）`,'eps');if(a<=0)return NA(`${y0} 年 EPS 預估 ≤ 0`);
  const g=(b/a-1)*100;return R_(g>=+x[1],`${y0+1} 年 EPS 預估 ${f2(b)} ÷ ${y0} 年 ${f2(a)}，年增 ${f1(g)}%（${o.srcL(y0+1)}）`)}],
 // 2026-11-23：只拿同一來源的前後兩筆比（有 FactSet 就以 FactSet 為準，沒有才看各家券商，任何一家下修超過 2% 就不算持平）
 // 沒有可以比較的預估 → ⏳（不再用月營收代替判斷；月營收只寫在說明裡當參考）
 [/^近3個月法人EPS預估(持平或上修|沒有下修)$/,x=>m=>{const y=+TODAY.slice(0,4)+1,P=epsPairs(CKX.c,y,45),r=m.ry;
  const ref=r&&r.length>=6&&r.every(v=>v!=null)?`參考（不當判斷）：近 3 個月營收年增率平均 ${f1((r[3]+r[4]+r[5])/3)}%，前 3 個月 ${f1((r[0]+r[1]+r[2])/3)}%`:'';
  if(P.V.length){const bad=P.V.filter(o=>o.d<-2);return R_(!bad.length,`${y} 年（3 個月前＝${ckMD(epsB3())} 以前最近一筆）：`+P.V.map(o=>o.t).join('；'))}
  const anyNow=P.G.some(g=>g.now&&dDays(g.now.d,TODAY)<=45),why=anyNow?`${y} 年只有最近的預估（${P.G.filter(g=>g.now).map(g=>`${g.lb} ${f2(g.now.v)}，${ckMD(g.now.d)}`).join('；')}），同一來源還沒有 3 個月前的預估可以比較`:P.G.length?`${y} 年沒有 45 天內的新預估（最新：${P.G.filter(g=>g.L.length).map(g=>`${g.lb} ${ckMD(g.L[g.L.length-1].d)}`).join('、')}）`:`查不到 ${y} 年的法人 EPS 預估`;
  const dN=P.G.map(g=>g.now&&dDays(g.now.d,TODAY)<=45?g.now.d:'').filter(Boolean).sort().pop()||'';
  return Object.assign(NA(why+(ref?'｜'+ref:''),anyNow?'':'eps'),{hint:anyNow?'wait':P.G.length?'new':'none',hd:dN})}],
 // 出場：法人 EPS 預估下修 > N%（2026-11-11，基準 C：比 3 個月前、也比論點起算時，任何一個超過門檻就成立）
 [/^法人(?:明年)?EPS預估(?:下修|下調)>(\d+(?:\.\d+)?)%$/,x=>m=>exEpsRev(CKX.c,+x[1],CKX.start||'')],
 [/^最近一次法說(?:的)?營收與毛利率展望不低於持平$/,x=>m=>{const g=ckOut(CKX.c).guide;if(!g||!g.d)return NA('前瞻資料沒有法說指引','guide');if(!g.rev||!g.gm)return NA('法說指引缺營收或毛利率的方向','guide');if(dDays(g.d,TODAY)>120)return NA(`法說指引是 ${g.d} 的，超過 4 個月，請更新`,'guide');
  return R_(g.rev!='down'&&g.gm!='down',`${g.d} 法說：營收${CK_DIR[g.rev]||'—'}、毛利率${CK_DIR[g.gm]||'—'}${g.src?'（'+g.src+'）':''}`)}],
 [/^(?:產業報價止跌|所屬主題需求展望不是向下)$/,x=>m=>{const a=(S.attr||{})[CKX.c]||{},th=a.theme&&(S.themes||{})[a.theme];if(!a.theme)return NA('股票屬性還沒有填主題','attr:theme');if(!th||!th.d||!th.st)return NA(`主題「${a.theme}」還沒有狀態`,'theme:'+a.theme);if(dDays(th.d,TODAY)>120)return NA(`主題「${a.theme}」的指標是 ${th.d} 的，請更新`,'theme:'+a.theme);
  return R_(th.st!='down',`主題「${a.theme}」${CK_DIR[th.st]||'—'}（${th.d}${th.note?'：'+th.note:''}）`)}]
];
const CK_DIR={up:'向上',flat:'持平',down:'向下'};
let CKX={c:'',st:null};
// 起算前已知（2026-11-11）：理由失效用的落後指標（毛利率連 N 季下滑、月營收年增率轉負連 N 個月、EPS 連 N 季年減），
// 如果論點起算時資料就已經是這樣（T.kn 記下當時的資料），不算成立，等下一期新資料公布才判斷；
// 撥款前持股事後歸入策略時，才不會因為建倉前就公布的舊資料立刻亮紅字。照策略進場的部位本來就會被【選什麼】擋掉，不受影響。
let EXPRE=false;
const ymAdd=(ym,k)=>{if(!ym)return'';let[y,m]=ym.split('-').map(Number);m+=k;while(m<1){m+=12;y--}while(m>12){m-=12;y++}return y+'-'+String(m).padStart(2,'0')};
function exSig(m){return m?{gm:(m.gm||[]).join(','),ry:m.ry?ymAdd(CK.rM,-(m.rLag||0)):'',eq:(m.epsQ||[]).join(',')}:null}
function exSnap(T){if(T.kn||!CK||T.status!='hold')return 0;const m=ckM(cU(T.code));if(!m)return 0;T.kn=Object.assign({d:TODAY},exSig(m));return 1}
function exPre(r,k,m){const kn=CKX&&CKX.T&&CKX.T.kn;if(!r||r.v!==true||!kn||kn[k]==null)return r;const now=exSig(m)[k];if(now!==kn[k])return r;EXPRE=true;
 return Object.assign({},r,{v:false,pre:1,why:`${r.why}｜⏸ 論點起算前就已公布的資料（${ckMD(kn.d)} 記下，${k=='ry'?'最新月份 '+now:'之後還沒有新一季'}），不算成立；下一期新資料公布後再判斷`})}
// 股票屬性：1＝是、0＝否、沒填＝待確認
function ckAttr(k,want,lb){const a=(S.attr||{})[CKX.c]||{};if(a[k]==null||a[k]==='')return NA(`股票屬性「${lb}」還沒確認`,'attr:'+k);return R_(+a[k]===want,`股票屬性：${+a[k]?'是':'不是'}${lb}${a.d?'（'+a.d+' 確認）':''}`)}
// 前瞻資料：某年度 EPS 預估的中位數（只取 a～b 天前記錄的，預設 120 天內）
// 還原（2026-11-11）：檢核資料的 adj＝近一年的事件［日期, f, fs］；ckAdjF＝d 之後股數變動的累積倍數（配股、減資、分割；現金股利不算）
function ckAdjF(c,d,k){const m=CK?ckM(cU(c)):null;if(!m||!m.adj||!d)return 1;let r=1;for(const e of m.adj)if(e[0]>d&&e[0]<=TODAY)r*=e[k==='f'?1:2];return r}
const ckAdjEv=c=>{const m=CK?ckM(cU(c)):null;return m&&m.adj?m.adj.filter(e=>Math.abs(e[2]-1)>0.02):[]};
// 法人 EPS 預估：事件日之前的預估換算成最新的股數單位（不改存的資料）
const ckEpsAdj=(c,E)=>E.map(e=>{const k=e&&e.d?ckAdjF(c,e.d):1;return k==1?e:Object.assign({},e,{v:+(+e.v*k).toFixed(2),v0:e.v,adjK:k})});
function ckOut(c){const o=(S.outlook||{})[cU(c)]||{},E=ckEpsAdj(c,o.eps||[]);const pick=(y,a=0,b=120)=>E.filter(e=>+e.y==y&&e.d&&dDays(e.d,TODAY)>=a&&dDays(e.d,TODAY)<=b).map(e=>+e.v).filter(isFinite);
 const med=(y,a,b)=>{const L=pick(y,a,b).sort((p,q)=>p-q);if(!L.length)return null;const k=L.length>>1;return L.length%2?L[k]:(L[k-1]+L[k])/2};
 const src=y=>{const L=E.filter(e=>+e.y==y&&e.d&&dDays(e.d,TODAY)<=120);return L.length?L.map(e=>e.src||'未註明').slice(0,3).join('、')+(L.length>3?' 等 '+L.length+' 家':'')+'，'+L.map(e=>e.d).sort().pop():''};
 // 最近一批：120 天內最新的日期往前 45 天內的紀錄（避免新舊預估混在一起算中位數）
 // 2026-11-23：有 FactSet 就只用 FactSet 最新一筆（不和單一券商混在一起取中位數）
 const latL=y=>{let L=E.filter(e=>+e.y==y&&e.d&&dDays(e.d,TODAY)<=120);if(!L.length)return[];const F=L.filter(e=>epsSrcK(e.src)=='factset');if(F.length){const d=F.map(e=>e.d).sort().pop();return F.filter(e=>e.d==d)}const dm=L.map(e=>e.d).sort().pop();return L.filter(e=>dDays(e.d,dm)<=45)};
 const lat=y=>{const L=latL(y).map(e=>+e.v).filter(isFinite).sort((p,q)=>p-q);if(!L.length)return null;const k=L.length>>1;return L.length%2?L[k]:(L[k-1]+L[k])/2};
 const srcL=y=>{const L=latL(y);return L.length?[...new Set(L.map(e=>epsSrcL(e.src)))].join('、')+'，'+L.map(e=>e.d).sort().pop():''};
 const old=y=>E.some(e=>+e.y==y&&e.d&&dDays(e.d,TODAY)>120);
 const dIn=(y,a,b)=>E.filter(e=>+e.y==y&&e.d&&dDays(e.d,TODAY)>=a&&dDays(e.d,TODAY)<=b).map(e=>e.d).sort().pop()||'';
 return{med,src,lat,srcL,old,dIn,guide:o.guide||null}}
// 法人 EPS 預估下修：只比同一個年度（明年）；每一批＝最新日期往前 45 天內的紀錄，取中位數
//   基準 1：3 個月前＝今天往前 3 個月那天（含）以前最近的一筆，最多 150 天前（2026-12-09 起；以前用 60～150 天前最新的一筆，
//          新紀錄一滿 60 天基準就跳過去，同一天前後看會不一樣）；基準 2：論點起算時（起算日以前最新的一批；起算前沒有就用起算後第一批）
//   新舊兩批各只有一個來源、而且不是同一家 → 那一組不比（❔）；最新一批在起算日以前 → 起算前就已知（⏸）
// 來源分組（2026-12-09）：寫到 FactSet 的（不管在括號裡外，例如「中位數（FactSet）」）都算同一個來源；其他用括號前的文字
const epsSrcK=s=>{const t=String(s||'未註明');return /factset/i.test(t)?'factset':t.split(/[（(]/)[0].replace(/\s+/g,'').toLowerCase()};
const epsSrcL=s=>{const t=String(s||'未註明');return /factset/i.test(t)?'FactSet':(t.split(/[（(]/)[0].trim()||t)};
// 「3 個月前」的基準日：今天往前 3 個月（月底對齊，例如 5/31 → 2/28）
const ckAddM=(d,n)=>{const[y,m,dd]=d.split('-').map(Number),t=new Date(Date.UTC(y,m-1+n,1)),last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();t.setUTCDate(Math.min(dd,last));return t.toISOString().slice(0,10)};
const EPS_OLD_MAX=150,epsB3=()=>ckAddM(TODAY,-3),epsOld=(L,n)=>{const b=epsB3();return L.filter(e=>e.d<=b&&e.d<n.d&&dDays(e.d,TODAY)<=EPS_OLD_MAX).pop()||null};
// 2026-11-23：同一來源分組。有 FactSet（而且有最近的預估）就只用 FactSet；沒有才用各家券商
function epsSrcG(c,y){const E=ckEpsAdj(c,(((S.outlook||{})[cU(c)]||{}).eps||[]).filter(e=>e&&e.d&&isFinite(+e.v)&&+e.y==y)),G={};
 for(const e of E){const k=epsSrcK(e.src);(G[k]=G[k]||{k,lb:epsSrcL(e.src),L:[]}).L.push(Object.assign({},e,{v:+e.v}))}
 const all=Object.values(G);for(const g of all)g.L.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);return all}
// 每個來源：最新一筆（nowMax 天內）和舊的一筆（age[0]～age[1] 天前）；只用 FactSet 或只用券商
function epsPairs(c,y,nowMax){const all=epsSrcG(c,y),pick=g=>g.L.filter(e=>dDays(e.d,TODAY)<=(nowMax||120)).pop()||null;
 for(const g of all){g.now=pick(g);g.old=g.now?epsOld(g.L,g.now):null}
 const fs=all.filter(g=>g.k=='factset'&&g.now),G=fs.length?fs:all.filter(g=>g.now),V=[];
 for(const g of G)if(g.now&&g.old){const d=(g.now.v/g.old.v-1)*100;V.push({g,d,t:`${g.lb} ${f2(g.old.v)}（${ckMD(g.old.d)}）→ ${f2(g.now.v)}（${ckMD(g.now.d)}）${pc(d)}`})}
 return{G:G.length?G:all,V,fs:!!fs.length}}
function epsBatch(L){if(!L.length)return null;const dm=L.map(e=>e.d).sort().pop(),B=L.filter(e=>dDays(e.d,dm)<=45),v=B.map(e=>+e.v).filter(isFinite).sort((p,q)=>p-q);if(!v.length)return null;const k=v.length>>1;
 return{v:v.length%2?v[k]:(v[k-1]+v[k])/2,d:dm,src:[...new Set(B.map(e=>epsSrcK(e.src)))],lb:[...new Set(B.map(e=>epsSrcL(e.src)))].slice(0,2).join('、')}}
// 2026-11-23：只比同一來源的前後兩筆（有 FactSet 就以 FactSet 為準；沒有才看各家券商，任何一家下修超過門檻就成立），並寫出來源
function exEpsRev(c,th,start){const y=+TODAY.slice(0,4)+1,all=epsSrcG(c,y);if(!all.length)return NA(`前瞻資料沒有 ${y} 年的 EPS 預估`,'eps');
 for(const g of all){g.now=g.L.filter(e=>dDays(e.d,TODAY)<=120).pop()||null}
 const fs=all.filter(g=>g.k=='factset'&&g.now),G=fs.length?fs:all.filter(g=>g.now);if(!G.length)return NA(`${y} 年 EPS 預估超過 4 個月，請更新`,'eps');
 const C=[],V=[];
 for(const g of G){const n=g.now,old=epsOld(g.L,n);
  let st=null,af=0;if(start){st=g.L.filter(e=>e.d<=start).pop()||null;if(!st){st=g.L.find(e=>e.d>start)||null;af=1}}
  const P=[];const one=(b,lb)=>{if(!b)return;if(b.d===n.d){P.push(`${lb} ${f2(b.v)}（${ckMD(b.d)}，就是最新一筆）`);return}const d=(n.v/b.v-1)*100;V.push({g,d,n});P.push(`${lb} ${f2(b.v)}（${ckMD(b.d)}${af&&lb=='起算時'?'，起算後第一筆':''}）→ 最新 ${f2(n.v)}（${ckMD(n.d)}）${pc(d)}`)};
  one(old,'3 個月前');one(st,'起算時');C.push(`${g.lb}：${P.length?P.join('；'):`只有 ${ckMD(n.d)} 一筆 ${f2(n.v)}`}`)}
 const why=`${y} 年（同一來源前後比；3 個月前＝${ckMD(epsB3())} 以前最近一筆）：${C.join('｜')}；門檻下修 ${th}%`;
 if(!V.length){const nd=G.map(g=>g.now.d).sort().pop(),age=dDays(nd,TODAY);return Object.assign(NA(`${y} 年同一來源還沒有可以比較的舊預估，${age>=60?`已經 ${age} 天沒有新預估，請補`:'等之後有新預估再比較'}`,age>=60?'eps':null),{why})}
 const H=V.filter(o=>o.d<-th),r=R_(H.length>0,why);
 if(H.length&&start&&H.every(o=>o.n.d<=start)){EXPRE=true;return Object.assign({},r,{v:false,pre:1,why:`${why}｜⏸ 最新的預估在論點起算（${ckMD(start)}）以前就有了，不算成立；之後有新預估再判斷`})}
 return r}
const ckAddD=(d,n)=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
const CKC={};
// 一個片段 → 判斷函式（看不懂＝null）
function ckAtom(s){for(const[re,mk]of CK_ATOMS){const x=s.match(re);if(x)return mk(x)}return null}
// 整句：先整句比對；再依「，或」拆成「或」，每段再依「，且／，／、／且」拆成「且」（拆開後看不懂的片段會試著和下一段合併）
function ckParse(t){const s=ckN(t);if(CKC[s]!==undefined)return CKC[s];let r=ckAtom(s);
 const ko=!r&&s.match(/^(?:(?:下面)?\d+項中)?至少(\d+)項:(.+)$/);if(ko){const parts=ko[2].split(';').filter(Boolean);return CKC[s]={kof:+ko[1],parts:parts.map(p=>({t:p,P:ckParse(p)}))}}
 if(!r){const ors=s.split(/,或者?/).map(p=>{const parts=p.split(/,且|,|、/).filter(Boolean),fs=[];for(let i=0;i<parts.length;i++){let f=ckAtom(parts[i]),j=i;while(!f&&j+1<parts.length){j++;f=ckAtom(parts.slice(i,j+1).join(','))}if(!f)return null;fs.push(f);i=j}return fs});
  if(ors.every(a=>a===null))r=null;else r={or:ors,ot:s.split(/,或者?/)}}
 return CKC[s]=r}
// 判斷一個條件：{v:true／false／null, why, miss, auto}；null＝不是自動條件（要自己勾）
const ckAuto=t=>!/（手動）|\(手動\)/.test(t)&&!!ckParse(t);
// 跳動保險（2026-11-11）：近一年有單日漲跌超過 10.5%、還沒還原的股票，和價格有關的條件不判斷（❔）
const CK_PXRE=/線|RSI|MACD|週|高點|低點|最高|最低|新高|新低|突破|乖離|賺賠比|前高|整理區|收盤|均價|回落|回到/;
const ckJump=(m,t)=>m&&m.jp&&CK_PXRE.test(t)&&!(/〔盤〕|大盤|加權指數/.test(t)&&!/〔技〕/.test(t))&&!/^〔基〕/.test(t)?{v:null,why:'',miss:`${ckMD(m.jp[0])} 單日漲跌 ${m.jp[1]>0?'+':''}${m.jp[1]}%（可能是除權、分割或減資，股價還沒還原），和價格有關的條件先不判斷`,auto:1,jump:1}:null;
function ckEval(c,t,st){if(!CK||!ckAuto(t))return null;CKX={c:cU(c),st:st||null};const P=ckParse(t),m=ckM(c),k=CK.mkt;if(!m)return{v:null,why:'',miss:'沒有這檔的資料',auto:1};{const J=ckJump(m,t);if(J)return J}
 const o=ckRun(P,m,k);return o?Object.assign(o,{auto:1}):null}
function ckRun(P,m,k){if(!P)return null;if(typeof P=='function'){const o=P(m,k);return o.skip?null:o}
 const fx=new Set(),add=o=>{if(o&&o.v==null&&o.fix)o.fix.forEach(f=>fx.add(f))};
 // 至少 N 項：每項分開判斷
 if(P.kof){let ok=0,u=0;const W=[];for(const p of P.parts){const o=ckRun(p.P,m,k);if(!o){u++;continue}if(o.v===true)ok++;else if(o.v==null){u++;add(o)}W.push((o.v===true?'✓':o.v===false?'✗':'?')+' '+(o.why||o.miss||''))}
  const v=ok>=P.kof?true:ok+u>=P.kof?null:false;return Object.assign({v,why:`${P.parts.length} 項中符合 ${ok} 項（需要 ${P.kof} 項）：${W.join('；')}`,miss:u&&v==null?`${u} 項判斷不了`:''},v==null&&fx.size?{fix:[...fx]}:{})}
 // 或：有一段成立就成立；且：有一段不成立就不成立
 let any=false,unk=false,whys=[],miss=[],man=false;
 const mt=[];for(const[oi,fs]of P.or.entries()){if(!fs){man=true;if(P.ot&&P.ot[oi])mt.push(P.ot[oi]);continue}let ok=true,u=false;for(const f of fs){const o=ckRun(f,m,k);if(!o)continue;if(o.why)whys.push(o.why);if(o.miss)miss.push(o.miss);if(o.v===false)ok=false;else if(o.v==null){u=true;add(o)}}
  if(ok&&!u){any=true}else if(ok&&u)unk=true}
 const v=any?true:(unk||man)?null:false;return Object.assign({v,why:whys.join('；'),miss:miss.join('；')+(man&&!any?(mt.length?`${miss.length?'；':''}要自己判斷：${mt.join('、')}`:'（有一部分要自己判斷）'):'')},v==null&&fx.size?{fix:[...fx]}:{})}
// 策略的每一組條件，加上自動判斷結果
// T：這檔持有中的論點（沒給就自己找同策略的）；有「暫停加碼」時加進【不買】當一條自動判斷（2026-11-23）
function ckGroups(st,c,T){const G=stConds(st).map(g=>({sec:g.sec,need:g.need,rule:g.rule,items:g.items.map(t=>({t,r:ckEval(c,t,st)}))}));
 try{if(T===undefined&&typeof S!='undefined'&&st)T=(S.theses||[]).find(x=>x.status=='hold'&&x.sid==st.id&&cU(x.code)==cU(c))||null;
  const h=T&&typeof stHaltChk=='function'?stHaltChk(S,T,st):null;
  if(h){let g=G.find(x=>x.need=='none');if(!g){g={sec:'不買',need:'none',rule:'',items:[]};G.push(g)}g.items.push({t:h.t,r:{v:h.v,why:h.why},halt:1})}}catch(e){}
 return G}
// 條件文字：〔基〕〔技〕〔籌〕〔盤〕顯示成小標籤
const CK_TG={'基':'b','技':'t','籌':'c','盤':'m'};
const ckT=t=>esc(t).replace(/〔(基|技|籌|盤)〕/g,(_,k)=>`<span class="ctg ctg${CK_TG[k]}">${k}</span>`);
// 小標籤
function ckBadge(r,long){if(!r)return'';const ic=r.v===true?'✅':r.v===false?'❌':'❔',cl=r.v===true?'ok':r.v===false?'wn':'h';
 return` <span class="ckb ${cl}">${ic} 自動</span>${long&&(r.why||r.miss)?`<span class="ckw h">${esc(r.why)}${r.miss?' <i>'+esc(r.miss)+'</i>':''}</span>`:''}`}
// 論點摘要用：自動 ✅3 ❌2
function ckCount(T){const st=stStrat(S,T.sid);if(!st||!CK)return null;let ok=0,no=0;for(const g of ckGroups(st,T.code).filter(g=>g.need!='none'))for(const it of g.items)if(it.r){if(it.r.v===true)ok++;else if(it.r.v===false)no++}return ok+no?{ok,no}:null}
// 已經買了幾批（分批計畫有對應交易的）與日期
function ckDone(T){const R=(T.plan||[]).filter(r=>r.tid),D=R.map(r=>{const x=(S.trades||[]).find(z=>z.id==r.tid);return x?x.dt:''});return{n:R.length,d:D}}
// 個股頁、完整論點：今天的條件檢核（自動判斷的顯示結果；要自己判斷的可以按「確認符合」）
function ckCardHtml(T,st){if(!st)return'';const c=cU(T.code),C=stConds(st);if(!C.length)return'';
 if(!CK)return`<div class="asck ckc"><b>📋 今日條件檢核</b><div class=h>${ckErr?'讀不到自動檢核資料（離線，或網站還沒有資料）。':'資料讀取中…'}</div></div>`;
 const M=new Set(T.met||[]),D=ckDone(T),G=ckGroups(st,c),m=ckM(c),lv=ckLive(m);
 const why=r=>`<div class=h>${esc(r.why)}${r.miss?' <i>'+esc(r.miss)+'</i>':''}</div>`;
 const row=(i,gi,ii,pre)=>i.r?`<div class=ckl>${i.r.v===true?'✅':i.r.v===false?'❌':ckFixable(i.r)?'✏️':'⏳'} ${pre||''}${ckT(i.t)}${why(i.r)}${i.r.v==null&&ckFixable(i.r)?ckFixHtml(c,i.r.fix):''}</div>`
  :`<div class=ckl>${M.has(i.t)?'☑️':'❔'} ${pre||''}${ckT(i.t)} <button class=ckmb onclick="ckMetTog('${T.id}',${gi},${ii})">${M.has(i.t)?'取消確認':'確認符合'}</button><div class=h>${M.has(i.t)?'你確認過符合':'要自己判斷，符合就按「確認符合」'}</div></div>`;
 return`<div class="asck ckc"><b>📋 今日條件檢核</b> <span class=h>${esc(ckAsOf())}</span>${tipI('✅ 符合\n❌ 不符合\n✏️ 要補資料（在下面直接填）\n⏳ 等資料累積（不用做事）\n❔ 要自己判斷','圖示')}${lv?`<div class=wn style="font-size:12.5px">${esc(lv)}</div>`:''}${G.map((g,gi)=>{
  if(g.need=='none')return`<div style="margin-top:4px"><b>⛔ ${esc(g.sec)}</b> <span class=h>任何一項成立就不買</span>${g.items.map(i=>i.r?`<div class=ckl>${i.r.v===true?'⛔ 成立':i.r.v===false?'✓ 沒有':ckFixable(i.r)?'✏️':'⏳'} ${ckT(i.t)}${why(i.r)}${i.r.v==null&&ckFixable(i.r)?ckFixHtml(c,i.r.fix):''}</div>`:`<div class=ckl>❔ ${ckT(i.t)}<div class=h>要自己判斷</div></div>`).join('')}</div>`;
  if(/依序/.test(g.rule||''))return`<div style="margin-top:4px"><b>${esc(g.sec)}</b> <span class=h>依序加碼，已買 ${Math.min(D.n,g.items.length)}／${g.items.length} 批</span>${g.items.map((i,ii)=>ii<D.n?`<div class="ckl h">🟢 已買${D.d[ii]?' '+ckMD(D.d[ii]):''}　${ckT(i.t)}</div>`:row(i,gi,ii,ii==D.n?'👉 ':'')).join('')}</div>`;
  const A=g.items.filter(i=>i.r),ok=A.filter(i=>i.r.v===true).length,mn=g.items.filter(i=>!i.r),mk=mn.filter(i=>M.has(i.t)).length;
  return`<div style="margin-top:4px"><b>${esc(g.sec)}</b> <span class=h>${A.length?`自動符合 ${ok}／${A.length} 項`:''}${mn.length?`${A.length?'，':''}自己確認 ${mk}／${mn.length} 項`:''}${g.need?'（需要 '+(g.need=='all'||g.need>=g.items.length?'全部':g.need+' 項')+'）':''}</span>${g.items.map((i,ii)=>row(i,gi,ii)).join('')}</div>`}).join('')}
  <div class=h style="margin-top:4px">自動檢核只看公開資料，僅供參考，不是投資建議。</div></div>`}
// 買進時記下的條件（收起來，點開才看）
function ckMetRec(T,st){const L=T.met||[];if(!L.length)return'';const cur=new Set(st?stConds(st).flatMap(g=>g.items):[]),old=L.filter(t=>!cur.has(t));
 return`<details class=ckrec><summary class=h>買進時（${esc(T.metAt||T.created||'')}）記錄符合 ${L.length} 項${old.length?`，其中 ${old.length} 項是舊版本的條件`:''}${T.metLate?` <span class=wn>📝 ${esc(T.metLate)}</span>`:''}</summary>${L.map(t=>`<div class=h>✓ ${ckT(t)}${(T.metNote||{})[t]?' <i>（'+esc(T.metNote[t])+'）</i>':''}</div>`).join('')}</details>`}
// ---------- 要補資料：在條件下面直接填
const ckFixable=r=>!!(r&&r.v==null&&r.fix&&r.fix.length);
const CK_ATTR={growth:'產業有 2 年以上結構性成長',cyc:'景氣循環股',lead:'產業龍頭或寡占'};
function ckFixHtml(c,F){c=cU(c);const y=+TODAY.slice(0,4),dir=(f,on)=>(typeof OL_DIR!='undefined'?OL_DIR:[['up','向上'],['flat','持平'],['down','向下']]).map(([v,l])=>`<button onclick="${on.replace('$V',v)}">${l}</button>`).join('');
 return[...new Set(F)].map(f=>{
  if(f.startsWith('attr:')&&f!='attr:theme'){const k=f.slice(5);return`<div class=ckfx data-k="${f}">✏️ ${CK_ATTR[k]||k}？<button onclick="ckFix.attr('${c}','${k}',1)">是</button><button onclick="ckFix.attr('${c}','${k}',0)">否</button></div>`}
  if(f=='attr:theme')return`<div class=ckfx data-k="attr:theme">✏️ 所屬主題 <input list=ckThL placeholder="例如 半導體" style="width:140px"><datalist id=ckThL>${Object.keys(S.themes||{}).map(n=>`<option value="${esc(n)}">`).join('')}</datalist><button onclick="ckFix.theme(this,'${c}')">儲存</button></div>`;
  if(f.startsWith('theme:')){const n=f.slice(6);return`<div class=ckfx data-k="theme" data-n="${esc(n)}">✏️ 主題「${esc(n)}」現在 ${dir('',`ckFix.th(this,'$V')`)}<div class=h>日期記今天；來源和重點可以到「🧭 策略 → 📚 策略庫 → 🧭 主題指標」補</div></div>`}
  if(f=='eps')return`<div class=ckfx data-k="eps">✏️ 法人 EPS 預估：${y} 年 <input type=number step=any class=e1 style="width:72px"> ${y+1} 年 <input type=number step=any class=e2 style="width:72px"><br><input class=es placeholder="來源，例如 FactSet 中位數、元大投顧" style="width:190px"> <input type=date class=ed value="${TODAY}" style="width:135px"> <button onclick="ckFix.eps(this,'${c}')">新增</button><div class=h>今年和明年都要填；不知道去哪找，可以按資產頁「✏️ 待補資料」裡的「🤖 請 AI 幫我找」</div></div>`;
  if(f=='guide')return`<div class=ckfx data-k="guide">✏️ 最近一次法說：下一季營收 ${dir('',`ckFix.guide(this,'${c}','rev','$V')`)}　毛利率 ${dir('',`ckFix.guide(this,'${c}','gm','$V')`)}<br>法說日期 <input type=date class=gd value="${TODAY}" style="width:135px"> <input class=gs placeholder="來源" style="width:110px"></div>`;
  return''}).join('')}
const ckFixRe=()=>{if(typeof olRe=='function')olRe();else{save();ckRefresh()}};
window.ckFix={
 attr:(c,k,v)=>{S.attr=S.attr||{};const a=S.attr[c]=S.attr[c]||{};a[k]=+v;a.d=TODAY;ckFixRe()},
 theme:(el,c)=>{const v=el.parentNode.querySelector('input').value.trim();if(!v){toast('請填主題名稱',0);return}S.attr=S.attr||{};const a=S.attr[c]=S.attr[c]||{};a.theme=v;a.d=TODAY;S.themes=S.themes||{};if(!S.themes[v])S.themes[v]={st:'',d:'',src:'',note:''};ckFixRe()},
 th:(el,v)=>{const n=el.closest('[data-n]').dataset.n;S.themes=S.themes||{};const t=S.themes[n]=S.themes[n]||{};t.st=v;t.d=TODAY;if(!t.src)t.src='自己判斷';ckFixRe()},
 eps:(el,c)=>{const w=el.closest('.ckfx'),q=s=>w.querySelector(s).value,a=num(q('.e1')),b=num(q('.e2')),src=q('.es').trim(),d=q('.ed')||TODAY,y=+TODAY.slice(0,4);if(a==null&&b==null){toast('請至少填一個年度的 EPS',0);return}
  S.outlook=S.outlook||{};const o=S.outlook[c]=S.outlook[c]||{};o.eps=o.eps||[];if(a!=null)o.eps.push({y,v:a,src,d});if(b!=null)o.eps.push({y:y+1,v:b,src,d});if(!src)toast('已新增；記得補上來源，之後才知道數字從哪裡來',0);ckFixRe()},
 guide:(el,c,f,v)=>{const w=el.closest('.ckfx'),d=w.querySelector('.gd').value||TODAY,src=w.querySelector('.gs').value.trim();S.outlook=S.outlook||{};const o=S.outlook[c]=S.outlook[c]||{},g=o.guide=o.guide||{};if(g.d!=d){g.rev=g.rev&&g.d==d?g.rev:'';g.gm=g.gm&&g.d==d?g.gm:''}g[f]=v;g.d=d;if(src)g.src=src;ckFixRe()}};

// ---------- 待補資料清單（資產頁）：✏️ 要補資料＋🔄 要更新；只列策略用得到的
// 季別（2026-11-23）：檢核資料的 gmQ＝毛利率最新一季（民國年-季，例如 115-3），顯示成 26Q3
// 財報期限（3/31 年報、5/15 Q1、8/14 Q2、11/14 Q3）過後還不是那一季＝新一季資料未取得
const ckQL=k=>{if(!k)return'';const[a,b]=String(k).split('-');return String((+a+1911)%100).padStart(2,'0')+'Q'+b};
function ckFinExp(){const y=+TODAY.slice(0,4),L=[];for(const yy of[y-1,y])L.push([yy+'-03-31',(yy-1)+'-4'],[yy+'-05-15',yy+'-1'],[yy+'-08-14',yy+'-2'],[yy+'-11-14',yy+'-3']);const s=L.filter(([d])=>d<=TODAY).pop();if(!s)return null;const[a,b]=s[1].split('-');return(+a-1911)+'-'+b}
function ckQBack(k,n){let[a,b]=String(k).split('-').map(Number);const L=[];for(let i=0;i<n;i++){L.unshift(ckQL(a+'-'+b));b--;if(!b){b=4;a--}}return L}
const ckGmStale=m=>{if(!m||!m.gmQ)return'';const e=ckFinExp();if(!e)return'';const q=x=>{const[a,b]=String(x).split('-').map(Number);return a*10+b};return q(m.gmQ)<q(e)?`新一季資料未取得（應有 ${ckQL(e)}，最新是 ${ckQL(m.gmQ)}）`:''};
const ckGmTxt=(m,L)=>{const lb=m&&m.gmQ?ckQBack(m.gmQ,L.length):null,st=ckGmStale(m);return L.map((v,i)=>(lb?lb[i]+' ':'')+v+'%').join(' → ')+(st?`｜⚠️ ${st}`:'')};
// 財報季：每季財報期限前約一個月開始公布；資料日期早於這一季開始、而期限已過＝要更新
function ckSeason(d){const y=+TODAY.slice(0,4),L=[];for(const yy of[y-1,y])L.push([yy+'-01-15',yy+'-03-31'],[yy+'-04-15',yy+'-05-15'],[yy+'-07-15',yy+'-08-14'],[yy+'-10-15',yy+'-11-14']);const s=L.filter(([a,b])=>d<a&&b<=TODAY).pop();return s?s[1]:''}
function ckStaleWhy(c,d){if(!d)return'';if(dDays(d,TODAY)>120)return`是 ${ckMD(d)} 的，超過 4 個月`;const s=ckSeason(d);if(s)return`是 ${ckMD(d)} 的，${ckMD(s)} 財報期限過後還沒更新`;
 const ev=(S.events||[]).filter(e=>e.code==c&&/法說/.test(e.type||'')&&e.date>d&&e.date<=TODAY).sort((a,b)=>a.date<b.date?1:-1)[0];return ev?`是 ${ckMD(d)} 的，${ckMD(ev.date)} 法說會後還沒更新`:''}
function ckTodo(){if(!CK)return[];const L=[],key=new Set(),push=o=>{const k=o.k+'|'+(o.n||o.c);if(key.has(k)){const x=L.find(z=>z.k+'|'+(z.n||z.c)==k);if(x&&o.c&&!x.cs.includes(o.c))x.cs.push(o.c);return}key.add(k);o.cs=o.c?[o.c]:[];L.push(o)};
 for(const T of S.theses||[]){if(T.status=='exit')continue;const st=stStrat(S,T.sid);if(!st)continue;const c=cU(T.code),done=ckDone(T).n,use={eps:0,guide:0,theme:0};
  for(const g of ckGroups(st,c)){const items=/依序/.test(g.rule||'')?g.items.slice(done,done+1):g.items;
   for(const i of items){const t=ckN(i.t);if(/EPS預估/.test(t))use.eps=1;if(/法說/.test(t))use.guide=1;if(/主題|產業報價/.test(t))use.theme=1;
    if(!i.r)continue;if(ckFixable(i.r))for(const f of i.r.fix){if(f.startsWith('theme:'))push({k:'fix',f:'theme',n:f.slice(6),c});
     else if(f=='eps'&&(((S.outlook||{})[c]||{}).eps||[]).length&&!(S.outlook[c].eps).some(e=>e.d&&dDays(e.d,TODAY)<=120)){const d=((S.outlook||{})[c].eps).map(e=>e.d).filter(Boolean).sort().pop();push({k:'old',f:'eps',c,n:c+'oldeps',w:ckStaleWhy(c,d)||`是 ${ckMD(d)} 的，請更新`})}
     else push({k:'fix',f,c:c,n:c+f})}
    else if(i.r.hint=='new')push({k:'soft',f:'eps',c,n:c+'soft',w:`有 ${ckMD(i.r.hd)} 的預估；要一筆 ${ckMD(ckAddD(TODAY,-45))} 之後的新預估，才能比較有沒有下修`});
    else if(i.r.hint=='none')push({k:'soft',f:'eps',c,n:c+'soft',w:'補上法人 EPS 預估，判斷才會有結果'})}}
  {const st2=ckGmStale(ckM0(c));if(st2&&/毛利率/.test(JSON.stringify(stConds(st))))push({k:'old',f:'fin',c,n:c+'fin',w:st2+'；資料排程會自動補抓'})}
  const o=(S.outlook||{})[c]||{};
  if(use.eps&&(o.eps||[]).length){const d=o.eps.map(e=>e.d).filter(Boolean).sort().pop(),w=ckStaleWhy(c,d);if(w&&!key.has('fix|'+c+'eps')&&!key.has('old|'+c+'oldeps'))push({k:'old',f:'eps',c,n:c+'oldeps',w})}
  if(use.guide&&o.guide&&o.guide.d){const w=ckStaleWhy(c,o.guide.d);if(w&&!key.has('fix|'+c+'guide'))push({k:'old',f:'guide',c,n:c+'oldguide',w})}
  if(use.theme){const n=((S.attr||{})[c]||{}).theme,t=n&&(S.themes||{})[n];if(t&&t.d&&t.st&&dDays(t.d,TODAY)>120)push({k:'old',f:'theme',n,c,w:`是 ${ckMD(t.d)} 的，超過 4 個月`})}}
 L.forEach(o=>{if(o.k=='soft'&&(key.has('fix|'+o.c+'eps')||key.has('old|'+o.c+'oldeps')))o.skip=1});return L.filter(o=>!o.skip).sort((a,b)=>({fix:0,old:1,soft:2})[a.k]-({fix:0,old:1,soft:2})[b.k])}
function ckTodoHtml(){const L=ckTodo();if(!L.length)return'';const nm=c=>esc(c+' '+nameOf(c)),dir=n=>(typeof OL_DIR!='undefined'?OL_DIR:[]).map(([v,l])=>`<button data-n="${esc(n)}" onclick="ckFix.th(this,'${v}')">${l}</button>`).join('');
 const row=o=>{if(o.f=='theme')return`<div class=ckto data-n="${esc(o.n)}">${o.k=='old'?'🔄':'✏️'} 主題「${esc(o.n)}」${o.k=='old'?o.w:'還沒有狀態'}（${o.cs.map(nm).join('、')}）：${dir(o.n)}</div>`;
  if(o.f.startsWith('attr:')&&o.f!='attr:theme'){const k=o.f.slice(5);return`<div class=ckto>✏️ ${nm(o.c)}：${CK_ATTR[k]}？<button onclick="ckFix.attr('${o.c}','${k}',1)">是</button><button onclick="ckFix.attr('${o.c}','${k}',0)">否</button></div>`}
  const lb={'attr:theme':'所屬主題',eps:'法人 EPS 預估（'+TODAY.slice(0,4)+'、'+(+TODAY.slice(0,4)+1)+'）',guide:'最近一次法說指引'}[o.f]||o.f;
  if(o.k=='soft')return`<div class=ckto>💡 ${nm(o.c)}：${esc(o.w)} <button onclick="ckGo('${o.c}','eps',1)">填寫</button></div>`;
  if(o.f=='fin')return`<div class=ckto>⏳ ${nm(o.c)}：季報 ${esc(o.w)}</div>`;
  return`<div class=ckto>${o.k=='old'?'🔄':'✏️'} ${nm(o.c)}：${lb}${o.k=='old'?' '+esc(o.w):''} <button onclick="ckGo('${o.c}','${o.f}',${o.k=='old'?1:0})">${o.k=='old'?'更新':'填寫'}</button></div>`};
 const n=L.filter(o=>o.k!='soft').length;
 return`<details class="stal asfx" ${ls('lcfx')=='0'?'':'open'} ontoggle="ls('lcfx',this.open?'1':'0')"><summary><b>✏️ 待補資料（${n}）</b></summary>${L.map(row).join('')}
  <div class=asbtn><button onclick="ckAiAsk()">🤖 請 AI 幫我找</button>${tipI('✏️ 缺的資料\n🔄 舊了要更新（超過 4 個月、財報期限或法說會之後）\n💡 補了判斷更準\n\n補了之後，條件會自動重新判斷。按「請 AI 幫我找」會複製一段請求，貼給 AI。','待補資料')}</div></details>`}
// 跳到個股頁的填寫位置
window.ckGo=(c,f,old)=>{asStock(c,'a');setTimeout(()=>{const b=$('asOvB');if(!b)return;let el=!old&&b.querySelector(`.ckfx[data-k="${f}"]`);
 if(!el){const d=b.querySelector('details.olc');if(d){d.open=true;el=f=='eps'?b.querySelector('#olV'):f=='guide'?d.querySelector('.olf input[type=date]'):d}}
 if(el){let p=el.parentNode;while(p&&p!==b){if(p.tagName=='DETAILS')p.open=true;p=p.parentNode}el.scrollIntoView({block:'center'});const i=el.matches&&el.matches('input')?el:el.querySelector&&el.querySelector('input');if(i)i.focus();(el.closest('.ckfx')||el).classList.add('ckhi')}},60)};
// 複製一段請求給 AI：列出缺的與要更新的資料，要求附來源、用投資帳本 v1 輸出
function ckAiText(){const L=ckTodo(),y=+TODAY.slice(0,4),nm=c=>c+' '+nameOf(c),by=f=>L.filter(o=>o.f==f),uniq=a=>[...new Set(a)];
 const eps=uniq(by('eps').map(o=>nm(o.c))),gd=uniq(by('guide').map(o=>nm(o.c))),th=by('theme').map(o=>`${o.n}（${o.cs.map(nm).join('、')}）`),at=L.filter(o=>o.f.startsWith('attr:')).map(o=>nm(o.c)+'：'+(o.f=='attr:theme'?'所屬主題':CK_ATTR[o.f.slice(5)]));
 const t=`請幫我收集以下台股資料（今天是 ${TODAY}）。只用公開網頁上寫明「哪家機構、哪一天、多少」的數字，每筆附來源與日期；找不到就說找不到，不要推算或自己湊數字。
${eps.length?`
1. 法人 EPS 預估（${y} 年、${y+1} 年）：${eps.join('、')}
   可以的話用同一個來源（例如 FactSet 分析師中位數）的最新一次，和「今天往前 3 個月那天以前」最近的一次，兩筆都列；每一筆的 src 寫法要一樣，date 寫報告或新聞的日期（YYYY-MM-DD）。
`:''}${gd.length?`
2. 最近一次法說會對下一季營收、毛利率的展望（向上／持平／向下）與法說日期：${gd.join('、')}
`:''}${th.length?`
3. 主題（產業）現在的狀態（向上／持平／向下＋一句重點）：${th.join('；')}
`:''}${at.length?`
4. 股票屬性：${at.join('；')}
`:''}
最後請用「投資帳本 v1」格式輸出一個 json（只放有找到的），例如：
{"format":"投資帳本 v1","outlook":[{"code":"2330","eps":[{"year":${y},"eps":52.3,"src":"FactSet 中位數（鉅亨網）","date":"${TODAY}"}],"guide":{"rev":"up","gm":"flat","date":"${TODAY}","src":"法說會","note":"一句重點"},"attr":{"growth":true,"cyc":false,"lead":true,"theme":"半導體"}}],"themes":[{"name":"手機","status":"down","date":"${TODAY}","src":"IDC","note":"一句重點"}]}`;
 return t}
// 「🤖 請 AI 幫我找」改成打開 🤖 AI 討論的「補資料」
window.ckAiAsk=()=>aiOpen({q:'fill'});
window.ckAiCopy=()=>{const e=$('ckAiT');e.select();const ok=()=>toast('已複製，貼到 AI 對話就可以',0);if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(e.value).then(ok,()=>{document.execCommand('copy');ok()});else{document.execCommand('copy');ok()}};
window.ckMetTog=(id,gi,ii)=>{const T=stThesis(S,id),st=T&&stStrat(S,T.sid),g=st&&stConds(st)[gi],t=g&&g.items[ii];if(!t)return;const on=!(T.met||[]).includes(t);stMetT(id,t,on);ckRefresh()};
// 檢核資料讀到後，重畫用得到的地方
function ckRefresh(){try{if(typeof stCalc=='function')stCalc();if(typeof asCalc=='function')asCalc();if(typeof AT!='undefined'&&AT&&typeof asTh=='function'){const b=$('asOvB'),h=b?b.scrollTop:0;asTh();if(b)b.scrollTop=h}else if(typeof asCur!='undefined'&&asCur&&typeof asStock=='function'){const b=$('asOvB'),h=b?b.scrollTop:0;asStock(asCur.c,asCur.ac);if(b)b.scrollTop=h}else if($('asOv')&&$('asOv').style.display=='flex'&&document.querySelector('#asOvB .evc')&&!($('evIn')||{}).value&&typeof evRender=='function'){const b=$('asOvB'),h=b.scrollTop;evRender();b.scrollTop=h}}catch(e){}}
// 依策略的結論：可以買或加碼／還差幾項／不買條件成立／已達上限
// 自動判斷的看 ✅❌❔；要自己判斷的看論點有沒有勾；「依序加碼」看下一批的條件
// 依策略的結論：可以買或加碼／還差幾項／不買條件成立／已達上限／加碼間隔還沒到
// 自動判斷的看 ✅❌❔；要自己判斷的看有沒有按「確認符合」；「依序加碼」看下一批的條件
function ckVerdict(T){const st=stStrat(S,T.sid);if(!st||!CK||T.status=='exit')return null;const c=cU(T.code),M=new Set(T.met||[]),done=ckDone(T).n;
 const RG=typeof stRiskGate=='function'?stRiskGate(S,st.id):{};
 let need=0,unk=0,man=0,bl='',fin=0;const nb=[];
 let wt=0;const one=i=>i.r?(i.r.v===true?1:i.r.v===false?0:ckFixable(i.r)?-1:-3):(M.has(i.t)?1:-2);
 for(const g of ckGroups(st,c,T)){
  if(g.need=='none'){for(const i of g.items)if(i.r&&i.r.v===true)nb.push(i.halt?'暫停加碼：'+i.r.why:i.t.replace(/〔.〕/g,''));continue}
  if(/依序/.test(g.rule||'')){if(done>=g.items.length){fin=g.items.length;continue}bl=`第 ${done+1} 批`;const s=one(g.items[done]);if(s==0)need++;else if(s==-1)unk++;else if(s==-2)man++;else if(s==-3)wt++;continue}
  const n=g.need=='all'?g.items.length:(+g.need||0);if(!n)continue;const L=g.items.map(one),ok=L.filter(x=>x==1).length;if(ok>=n)continue;
  let lack=n-ok;const u=L.filter(x=>x==-1).length,m=L.filter(x=>x==-2).length,w=L.filter(x=>x==-3).length;const a=Math.min(lack,m);man+=a;lack-=a;const b=Math.min(lack,u);unk+=b;lack-=b;const ww=Math.min(lack,w);wt+=ww;lack-=ww;need+=lack}
 const verb=T.status=='plan'?'買':'加碼',E=stExposure(S),p=E.tot>0?(E.by[c]||0)/E.tot*100:0,cap=stCapStock(S,c);
 if(nb.length)return{t:'⛔ 不買：'+nb[0],cls:'bad'};
 if(fin&&!bl)return{t:`${fin} 批都買完了，不再加碼`,cls:'h'};
 if(RG.block)return{t:'⛔ '+RG.block,cls:'bad'};
 const pre=bl?bl+'：':'',G=typeof stAddGate=='function'?stAddGate(S,T,st):null,hl='';
 const parts=[need?`還差 ${need} 項`:'',unk?`${unk} 項要補資料 ✏️`:'',man?`${man} 項要自己確認`:'',wt?`${wt} 項等資料累積`:''].filter(Boolean);
 if(parts.length)return{t:(hl?hl+'；':'')+pre+parts.join('、'),cls:hl?'wn':need?'h':'wn'};
 if(G&&G.wait)return{t:`${pre}條件符合，但${G.wait}`,cls:'wn'};
 if(p>=cap)return{t:`${pre}條件符合，但已達個股上限 ${cap}%`,cls:'wn'};
 return{t:`✅ ${pre}條件符合，可以${verb}${RG.warn?'（'+RG.warn+'）':''}`,cls:'ok'}}

// ---------- 出場條件：策略「何時賣」逐條自動判斷
// 規則一行一條「1. 標籤：條件，動作」或「1. 條件：動作」，可以用「；」分成好幾段；條件用和買進相同的判斷
// 價格類（跌破均價、從最高點回落）用策略均價、持有期間最高收盤；進場時的 52 週高點、融資餘額在第一次持有時記下
CK_ATOMS.push(
 [/^(?:收盤價?|股價)?跌破(月線|季線|半年線)(?:[−-](\d+(?:\.\d+)?)%)?$/,x=>m=>{const[k]=CK_MA[x[1]],ma=m[k];if(ma==null)return NA(x[1]+'資料不足');const p=+(x[2]||0),th=ma*(1-p/100);return R_(m.c<th,`收盤 ${f2(m.c)}，${x[1]}${p?' −'+p+'%':''} ${f2(th)}`)}],
 [/^(?:現價|收盤價?|股價)?跌破(?:策略)?均價[−-](\d+(?:\.\d+)?)%$/,x=>m=>{const a=CKX.avgS??CKX.avg;if(a==null)return NA('要在論點裡判斷（需要策略均價）');const th=a*(1-x[1]/100);return R_(m.c<th,`收盤 ${f2(m.c)}，${CKX.avgS!=null&&CKX.avg!=null&&CKX.avgS>CKX.avg?'加碼前的':''}策略均價 ${f2(a)} −${x[1]}% ＝ ${f2(th)}`)}],
 [/^(?:從)?(?:持有期間)?(?:的)?最高(?:點|收盤)?回落(\d+(?:\.\d+)?)%(?:時)?$/,x=>m=>{const p=CKX.peak;if(p==null)return NA('要在論點裡判斷（需要持有期間的收盤價）');const th=p*(1-x[1]/100);return R_(m.c<=th,`持有期間最高收盤 ${f2(p)}，回落 ${x[1]}% ＝ ${f2(th)}，收盤 ${f2(m.c)}（${pc((m.c/p-1)*100)}）`)}],
 [/^本益比(?:回)?到(?:近)?5年(?:本益比)?區間(?:的)?上緣$/,x=>m=>m.pe==null?NA('本益比資料不足（可能虧損）'):m.peHi5==null?NA('本益比區間上緣的資料下次更新檢核資料後才有'):R_(m.pe>=m.peHi5,`本益比 ${f1(m.pe)} 倍，近 5 年上緣（第 80 百分位）${f1(m.peHi5)} 倍`)],
 [/^本益比(?:降到|<)(\d+(?:\.\d+)?)倍?以下?$/,x=>m=>m.pe==null?NA('本益比資料不足（可能虧損）'):R_(m.pe>0&&m.pe<+x[1],`本益比 ${f1(m.pe)} 倍`)],
 [/^毛利率連(\d+)季下滑$/,x=>m=>{const n=+x[1],g=(m.gm||[]).filter(v=>v!=null);if(g.length<n+1)return NA('季報資料不足');const L=g.slice(-n-1);return exPre(R_(L.every((v,i)=>!i||v<L[i-1]),`近 ${n+1} 季毛利率 ${ckGmTxt(m,L)}`),'gm',m)}],
 [/^月營收年增率?轉負連(\d+)個月$|^(?:月營收)?年增率連(\d+)個月(?:<0%?|為負|轉負)$/,x=>m=>{const n=+(x[1]||x[2]),y=(m.ry||[]).filter(v=>v!=null);if(y.length<n)return NA('月營收資料不足');const L=y.slice(-n);return exPre(R_(L.every(v=>v<0),`年增率 ${L.map(v=>v+'%').join(' → ')}`),'ry',m)}],
 [/^月營收年增率(?:轉負|<0%?)$/,x=>m=>{const y=(m.ry||[]).filter(v=>v!=null);if(!y.length)return NA('月營收資料不足');const v=y[y.length-1];return R_(v<0,`最新年增率 ${v}%`)}],
 [/^回到前高$/,x=>m=>{const h=CKX.hi0??m.hi250;if(h==null)return NA('資料不足');return R_(m.c>=h,`收盤 ${f2(m.c)}，${CKX.hi0!=null?'進場前 52 週最高':'近一年最高'}收盤 ${f2(h)}`)}],
 [/^股價淨值比到(?:近)?10年區間(?:的)?上1\/3$/,x=>m=>m.pbPct10==null?NA('股價淨值比歷史資料不足'):R_(ckPbHi(m),ckPbTx(m))],
 [/^持有(?:超過|滿)(\d+)個月.*$/,x=>m=>{const f=CKX.first;if(!f)return NA('要在論點裡判斷（需要第一次買進日）');const mo=dDays(f,TODAY)/30.44;return R_(mo>=+x[1],`${ckMD(f)} 起持有 ${f1(mo)} 個月`)}],
 [/^EPS連(\d+)季年減$/,x=>m=>{const q=m.epsQ,n=+x[1];if(!q||q.length<n+4||q.slice(-n-4).some(v=>v==null))return NA('季 EPS 資料下次更新檢核資料後才有');const L=q.slice(-n).map((v,i)=>[v,q[q.length-n-4+i]]);return exPre(R_(L.every(([a,b])=>a<b),`近 ${n} 季 EPS ${L.map(([a,b])=>f2(a)+'（去年同季 '+f2(b)+'）').join('、')}`),'eq',m)}],
 [/^(?:近3年平均)?配息率(?:降到|<)(\d+)%以下?$/,x=>m=>m.pay3==null?NA('股利資料不足'):R_(m.pay3<+x[1],`近 3 年平均配息率 ${f1(m.pay3)}%`)],
 [/^占主動部位>(\d+)%$/,x=>m=>{const E=stExposure(S),p=E.tot>0?(E.by[CKX.c]||0)/E.tot*100:null;return p==null?NA('沒有主動部位'):R_(p>+x[1],`占主動部位 ${f1(p)}%`)}],
 [/^同產業月營收年增率中位數連(\d+)個月轉弱$/,x=>m=>{const g=typeof indOf=='function'?indOf(CKX.c):'',a=g&&CK.ind?CK.ind[g]:null,n=+x[1];if(!a||a.length<n+1)return NA('產業資料不足');const L=a.slice(-n-1);return R_(L.every((v,i)=>!i||v<L[i-1]),`${g}營收年增率中位數 ${L.map(v=>v+'%').join(' → ')}`)}],
 [/^融資餘額(?:比進場時多|回升|增加)$/,x=>m=>{const a=m.mg&&m.mg[0],b=CKX.mg0;if(a==null)return NA('融資資料不足');if(b==null)return NA('要在論點裡判斷（需要進場時的融資餘額）');return R_(a>b,`融資餘額 ${R(a)} 張，進場時 ${R(b)} 張`)}]
);
const EX_LB=/停利|停損|失效|減碼|出場|結束|期限|轉弱|反轉|均線|移動|檢查/,EX_ACT=/(賣|減碼|出場|重新評估|轉到|檢討)/;
function exFrac(a){a=String(a||'');if(/1\/3|三分之一/.test(a))return 1/3;if(/一半|1\/2|二分之一|分批/.test(a))return .5;if(/全部|出場/.test(a))return 1;if(/重新評估|檢討|轉到/.test(a))return 0;return null}
// 條件和動作：第一個含「賣、減碼、出場…」的逗號段落起算是動作；沒有逗號時，看動作是不是直接接在條件後面（「收盤跌破季線賣一半」）
function exSplit(s){const P=s.split(/[，,]/).map(x=>x.trim()).filter(Boolean);const i=P.findIndex((p,k)=>k>0&&EX_ACT.test(p));if(i>0)return[P.slice(0,i).join('，'),P.slice(i).join('，')];
 const L=P.length?P[P.length-1]:'',g=L.match(/^(.+?)((?:先|再)?(?:賣|減碼|全部賣出|出場).*)$/);if(g&&!/時$/.test(g[1]))return[P.slice(0,-1).concat([g[1]]).join('，'),g[2]];return[P.join('，'),'']}
// 策略的出場規則 → [{key, lb 標籤, cond 條件, act 動作, frac 賣出比例（1 全部、0.5 一半、0 重新評估、null 不明）}]
function exRules(st){const out=[];if(!st)return out;String(st.exit||'').split(/\n/).forEach(ln=>{const mm=ln.trim().match(/^(\d+)[.、．)]\s*(.+)$/);if(!mm)return;
 let lb0='';mm[2].split(/[；;]/).forEach((seg,si)=>{seg=seg.trim();if(!seg)return;const k=seg.search(/[：:]/);let lb='',cond='',act='';
  if(k>0){const L=seg.slice(0,k).trim(),Rr=seg.slice(k+1).trim();if(EX_LB.test(L)){lb=L.replace(/（[^）]*）/g,'');[cond,act]=exSplit(Rr)}else{cond=L;act=Rr}}else[cond,act]=exSplit(seg);
  if(!cond)return;if(!lb&&si)lb=lb0;else lb0=lb;if(!act&&/停損|理由失效/.test(lb))act='全部賣出';out.push({key:mm[1]+(si?'.'+(si+1):''),lb,cond,act,frac:exFrac(act)})})});return out}
// 出場條件的寫法 → 判斷用：「A、B、或 C」都算「或」；「A 且 B」拆成「且」
const exNorm=c=>{c=String(c).replace(/、\s*或/g,'，或');if(/或/.test(c.replace(/走平或上彎|或整理區|或者/g,'')))c=c.replace(/、/g,'，或');return c.replace(/([^，,\s])\s*且\s*(?!加速)/g,'$1，且').replace(/\s*時\s*$/,'')};
// 論點的判斷背景：策略均價、第一次買進日、持有期間最高收盤、進場時記下的 52 週高點與融資餘額
function exCtx(T){const p=stPerf(S,T),c=cU(T.code),avg=p.q>0?p.cost/p.q:null;let peak=null;
 if(p.first&&typeof PXH!='undefined')for(const d in PXH){if(d>=p.first&&num(PXH[d][c])!=null)peak=Math.max(peak??-Infinity,num(PXH[d][c])*ckAdjF(c,d))}
 const px=num((S.px||{})[c]);if(px!=null&&p.first)peak=Math.max(peak??-Infinity,px);
 // 停損用的均價（2027-01-01）：加碼把均價拉低時停損不跟著降（stopline.js 的 dfAvg）；沒有加碼過就和均價一樣
 const f0=typeof dfAvg=='function'&&avg!=null?dfAvg(T):null,avgS=f0!=null&&f0>avg+1e-6?f0:avg;return{c,st:stStrat(S,T.sid),T,avg,avgS,first:p.first,start:T.baseD||p.first||T.created||'',peak,hi0:num(T.hi0),mg0:num(T.mg0)}}
function exEval(T){const st=stStrat(S,T.sid);if(!st||!CK)return[];const L=exRules(st);if(!L.length)return[];const c=cU(T.code),m=ckM(c),k=CK.mkt,X=exCtx(T);
 return L.map(x=>{const t=exNorm(x.cond);let r=null,hit='';const hits=[];if(ckAuto(t)){if(!m)r={v:null,why:'',miss:'沒有這檔的資料'};else if(ckJump(m,t))r=ckJump(m,t);else{CKX=X;EXPRE=false;r=ckRun(ckParse(t),m,k);if(r&&r.v!==true&&EXPRE)r=Object.assign({},r,{pre:1});
  // 「或」的條件：找出是哪幾段成立，提醒只寫成立的（hit＝第一段的數字；hits＝全部成立的段落，不照做之後多一段就重新提醒）
  if(r&&r.v===true){for(const p of ckN(t).split(/,或者?/)){const P=ckParse(p);if(!P)continue;CKX=X;const o=ckRun(P,m,k);if(o&&o.v===true){if(!hit)hit=o.why;hits.push({p:p.trim(),why:o.why||''})}}}}}
  return Object.assign({},x,{r,hit,hits})})}
// 系統性下跌的三項客觀檢查（2026-11-24）：停損、出場條件觸發時顯示。
// 策略版本有填「系統性下跌停損」（sysStop，2026-12-07）的論點，三項都成立時停損改用均價 −N%（exSysStop）；其他論點只是資訊。
// ① 加權離 250 日高點 ≤ −10%
// ② 起算後個股落後基準不超過「基準跌幅的一半」，最少容許 5 個百分點（基準 −12% → 個股 ≥ −18%，即 1.5 倍；基準 +3% → 個股 ≥ −2%）
//    基準＝同族群（族群分類的主要主題，沒有就用產業別）其他股票同期間報酬的中位數，至少 5 檔有價格；不到 5 檔用基準 ETF（2026-12-07）
// ③ 理由失效沒有成立
const EX_SYS={dd:-10,k:0.5,min:5};
function exSys(T){if(!T)return null;const c=cU(T.code),bm=bmC(S),pxm=S.px||{},pc=v=>(v>=0?'+':'−')+Math.abs(v).toFixed(1)+'%',ic=v=>v===true?'✓':v===false?'✗':'—';
 const t=typeof CK!='undefined'&&CK&&CK.mkt&&CK.mkt.taiex,g=t&&t.c&&t.hi250?(t.c/t.hi250-1)*100:null;
 // 起算：補記的論點用起算價；其他用第一批買進（沒有就用建立日）那天的收盤，和基準 ETF 同一天比
 const at=(cc,dd)=>{if(typeof PXH=='undefined'||!dd)return null;let v=null,bd='';for(const k in PXH)if(k<=dd&&k>bd&&num(PXH[k][cc])!=null){bd=k;v=num(PXH[k][cc])}return v==null?null:v*(typeof ckAdjF=='function'?ckAdjF(cc,bd):1)};
 const B=typeof stBase=='function'?stBase(S,T):null,p=typeof stPerf=='function'?stPerf(S,T):{},d=B&&B.d||T.baseD||p.first||T.created||'',p0=B&&num(B.px)!=null?num(B.px):at(c,d),px=num(pxm[c]);
 const r=p0&&px!=null?(px/p0-1)*100:null,PB=exPeerRet(c,d);let rb=PB?PB.v:null,bl=PB?PB.lb:bm;
 if(rb==null){const b0=at(bm,d),b1=num(pxm[bm]);rb=b0&&b1!=null?(b1/b0-1)*100:null;bl=bm}
 // 理由失效：自動判斷的有一條成立＝成立；全部自動判斷而且都沒成立（含起算前已知）＝沒成立；有要自己判斷的＝無法確認
 const st=stStrat(S,T.sid),IL=st&&typeof CK!='undefined'&&CK?exEval(T).filter(x=>/理由失效/.test(x.lb||'')):[];
 const inv=!IL.length?null:IL.some(x=>x.r&&x.r.v===true)?true:IL.every(x=>x.r&&(x.r.v===false||x.r.pre))?false:null,nd=IL.filter(x=>x.r&&x.r.v==null&&!x.r.pre).length,mn=IL.filter(x=>!x.r).length;
 const o1=g==null?null:g<=EX_SYS.dd,o2=r==null||rb==null?null:r>=rb-Math.max(EX_SYS.min,rb<0?-rb*EX_SYS.k:0),o3=inv==null?null:!inv,O=[o1,o2,o3];
 const sys=O.includes(false)?false:O.includes(null)?null:true;
 const p1=g==null?'大盤：資料不足':`加權離一年高點 ${pc(g)} ${ic(o1)}`,p2=o2==null?`相對 ${bl}：資料不足`:`起算後 個股 ${pc(r)}、${bl} ${pc(rb)} ${ic(o2)}`;
 const p3=!st?'理由失效：不歸類，看論點寫的錯了的條件 —':inv===true?'理由失效成立 ✗':inv===false?'理由失效沒有成立 ✓':`理由失效：${[nd?'資料不足':'',mn?'要自己判斷':''].filter(Boolean).join('、')||'無法判斷'} —`;
 return{g,r,rb,bl,inv,o:O,sys,d,txt:`${p1}｜${p2}｜${p3}`,res:sys===true?'符合系統性下跌':sys===false?'不符合系統性下跌':'無法完整判斷'}}
const EX_SYS_TIP='停損或出場條件觸發時的三項客觀檢查：\n① 加權離 250 日高點 ≤ −10%\n② 論點起算後，個股落後同族群中位數不超過它跌幅的一半，最少容許 5 個百分點（沒有比同族群跌得多太多；同族群 −12% 時個股要 ≥ −18%）。同族群＝族群分類的主要主題，沒有就用產業別；有價格的不到 5 檔時改比基準 ETF\n③ 理由失效沒有成立\n三項都 ✓ 才算「系統性下跌」。論點跟隨的策略版本有填「系統性下跌停損」時，停損改用均價 −N%，跌破停損價、跌破均線、從高點回落的出場先暫停；其他論點只是資訊。按「不照做」時會一起記下，年底用不照做對照表檢討。';
// ② 的基準：同族群其他股票從起算日（取那天或之前最近一個有基準 ETF 價格的交易日）到現在的報酬中位數；至少 5 檔才用
const EX_PEER_MIN=5;
function exPeerRet(c,d){if(!d||typeof PXH=='undefined'||typeof grpPeers!='function'||typeof PXL=='undefined')return null;const P=grpPeers(c);if(!P||!P.L.length)return null;
 const bm=bmC(S);let bd='';for(const k in PXH)if(k<=d&&k>bd&&PXH[k][bm]!=null)bd=k;if(!bd)return null;const R=[];
 for(const x of P.L){const v0=num(PXH[bd][x]),o=PXL[x],v1=o?num(o.v):null;if(!v0||v1==null)continue;R.push((v1/(v0*(typeof ckAdjF=='function'?ckAdjF(x,bd):1))-1)*100)}
 if(R.length<EX_PEER_MIN)return null;R.sort((a,b)=>a-b);const n=R.length,v=n%2?R[(n-1)/2]:(R[n/2-1]+R[n/2])/2;return{v,n,lb:`同族群「${P.n}」中位數（${n} 檔）`}}
// 系統性下跌停損（2026-12-07）：論點跟隨的策略版本有填 sysStop、三項客觀檢查都 ✓ 時，停損改用均價 −N%；
// 停損類的出場和技術出場（跌破月線／季線／半年線、從高點回落）先暫停。只看論點跟隨的版本，所以舊論點維持原本的停損
const EX_SUSP=x=>!/理由失效|停損/.test(x.lb||'')&&/跌破(?:月線|季線|半年線)|回落/.test(x.cond||'');
const exSysOff=(x,SY)=>!!SY&&(/停損/.test(x.lb||'')||EX_SUSP(x));
function exSysStop(T){if(!T||T.status!='hold'||typeof stVerSnap!='function')return null;const V=stVerSnap(S,T),pct=V?num(V.sysStop):null;if(!pct||pct<=0)return null;
 const X=exCtx(T);if(X.avg==null)return null;const Y=exSys(T);if(!Y||Y.sys!==true)return null;const d=T.df&&num(T.stop)!=null?num(T.stop):null;   // 不照做期間看最後防線（2027-01-01），其他出場一樣先暫停
 return{pct,avg:X.avgS,px:d??+(X.avgS*(1-pct/100)).toFixed(2),Y,...(d!=null?{df:1}:{})}}
const exSysTxt=SY=>SY.df?`系統性下跌：不照做中，看最後防線 ${f2(SY.px)}；跌破均線、從高點回落的出場先暫停`:`系統性下跌：停損改用 −${SY.pct}%（均價 ${f2(SY.avg)} 元 → ${f2(SY.px)} 元）；跌破停損價、跌破均線、從高點回落的出場先暫停`;
function exSysHtml(T,cls){const X=exSys(T);if(!X)return'';return`<div class=${cls||'r3'}>🧭 客觀檢查：${esc(X.txt)} → <b>${esc(X.res)}</b>${typeof tipI=='function'?tipI(EX_SYS_TIP,'客觀檢查'):''}</div>`}
// 出場訊號的決定（2026-11-10 起三選一）：exAck[key]＝{d,k,n}
//   sell＝照規則賣出（記賣出時自動寫入）；na＝這條不適用（一直有效，不算進照規則比例）；skip＝不照做＋原因
//   舊版的「✓ 已處理」是日期字串，當成 ack。sell、skip、ack 在條件不成立後自動解除；每次決定另外記在 exLog
const exAckOf=(T,key)=>{const v=(T.exAck||{})[key];return v==null?null:typeof v=='string'?{d:v,k:'ack',n:''}:v};
// pd＝做決定時「明天要做的事」用的資料日（計畫日）；跌破停損的不照做只對這個計畫日有效（每天都要重新確認）
function exMark(T,key,k,n,d,pd){if(!T)return;T.exAck=T.exAck||{};const x=key=='stop'?EX_STOP:(exRules(stStrat(S,T.sid))||[]).find(z=>z.key==key);if(pd==null&&typeof asDataStat=='function')try{pd=asDataStat().d||''}catch(e){pd=''}
 T.exAck[key]={d:d||TODAY,k,n:n||'',pd:pd||''};T.exLog=T.exLog||[];const L={d:d||TODAY,key,lb:x?x.lb:'',k,n:n||'',pd:pd||''};
 // 不照做時記下當時成立的是哪幾段（2026-12-14）：之後多成立一段就重新提醒（exRearm）
 if(k=='skip'&&key!='stop'&&typeof CK!='undefined'&&CK){try{const E=exEval(T).find(z=>z.key==key);if(E&&E.hits&&E.hits.length)L.hits=T.exAck[key].hits=E.hits.map(h=>h.p)}catch(e){}}
 if(T.exNew&&T.exNew[key]){delete T.exNew[key];if(!Object.keys(T.exNew).length)delete T.exNew}
 // 不照做、續抱時把當天的客觀檢查一起記下（2026-11-24）
 if(k=='skip'){try{const X=exSys(T);if(X){L.sys=X.sys===true?1:X.sys===false?0:null;L.sysT=X.txt}}catch(e){}}
 // 從「問 AI」接著做的決定：把 AI 當時的看法一起記下（之後檢討「照 AI／不照 AI」的結果）
 if(typeof AA_CTX!='undefined'&&AA_CTX&&AA_CTX.from=='exit'&&AA_CTX.th==T.id&&AA_CTX.rule==key){if(AA_CTX.view)L.aiV=T.exAck[key].aiV=AA_CTX.view;if(AA_CTX.ai)L.aiN=AA_CTX.ai;AA_CTX=null}
 T.exLog.push(L)}
const EX_RS=lb=>/停損/.test(lb)?'sl':/理由失效/.test(lb)?'inv':/期限|事件/.test(lb)?'to':/停利|減碼|高峰|籌碼|趨勢|跌破|移動/.test(lb)?'tp':'adj';
// 跌破論點停損價：沒有策略規則可查，用這個當規則（key＝'stop'）
const EX_STOP={key:'stop',lb:'跌破停損',act:'全部賣出',frac:1};
// k：sell 照規則賣出（打開賣出表單）／na 這條不適用／skip 不照做（寫原因）；how='keep' 是「要自己判斷」的續抱
window.exDecide=(id,key,k,how)=>{const T=stThesis(S,id);if(!T)return;
 // 不照做、續抱（2027-01-01）：規則還成立時要填原因、最後防線價、期限（stopline.js）；已經不成立的只問原因
 if(k=='skip'&&typeof dfOpen=='function'&&dfOpen(id,key,how))return;
 if(k=='na'&&T.df&&T.df.keys.includes(key)){toast('不照做中的規則不能改成不適用：到期後延長（要有新理由）或照規則賣',0);return}
 const x=key=='stop'?EX_STOP:(exRules(stStrat(S,T.sid))||[]).find(z=>z.key==key)||{lb:'',act:'',frac:1};
 if(k=='sell'){const c=cU(T.code),h=holdings(S).filter(o=>o.ac=='a'&&cU(o.n)==c).reduce((a,o)=>a+(+o.q||0),0),fr=x.frac;
  if(typeof asTradeOpen!='function')return;asTradeOpen({k:'sell',c,ac:'a'});Object.assign(AT,{q:h&&fr!==0?String(fr==null||fr>=1?h:Math.round(h*fr)):'',rs:EX_RS(x.lb),note:`照規則：${x.lb||'出場條件'}${x.act?' → '+x.act:''}`,sig:id+'|'+key});if(typeof asTh=='function'){asOvOpen(asTradeHtml());asTh();asPrev()}return}
 let n='';if(k=='skip'){const SX=(()=>{try{const X=exSys(T);return X?`客觀檢查：${X.txt.replace(/｜/g,'\n')}\n→ ${X.res}\n\n`:''}catch(e){return''}})();n=prompt(SX+(how=='keep'?'評估後先續抱的原因（一句話，之後檢討用）：':key=='stop'?'不照做的原因（一句話，之後檢討用）。停損每天都要重新確認：明天收盤還在停損價下面，會再問一次。':'不照做的原因（一句話，之後檢討用）：'),'');if(n==null)return;n=n.trim();if(!n){alert('請寫一句原因');return}}
 else if(k=='na'){n=prompt('為什麼這條不適用？（例如「股價在上升段，這條是谷底建倉才用的停損」）','');if(n==null)return;n=n.trim()}
 exMark(T,key,k,n);save();upd();if(typeof asCalc=='function')asCalc();exReStock()};
const exReStock=()=>{try{if(typeof asCur!='undefined'&&asCur&&!AT&&$('asOv')&&$('asOv').style.display=='flex'){const b=$('asOvB'),h=b.scrollTop;asStock(asCur.c,asCur.ac);$('asOvB').scrollTop=h}}catch(e){}};
window.exUndo=(id,key)=>{const T=stThesis(S,id);if(!T||!T.exAck)return;const du=typeof dfUndo=='function'?dfUndo(T,key):null;if(du){toast(du,0);return}
 if(du===null){delete T.exAck[key];T.exLog=(T.exLog||[]);for(let i=T.exLog.length-1;i>=0;i--)if(T.exLog[i].key==key){T.exLog.splice(i,1);break}}save();upd();if(typeof asCalc=='function')asCalc();exReStock()};
window.exAck=(id,key)=>exDecide(id,key,'skip');
// 照規則賣出（sell）之後：剩下的部位只看其他出場條件，這條不再提醒（2026-12-10 使用者決定）；
// 不會因為收盤條件不成立就解除（盤中先賣、收盤還沒到觸發價也算數），之後這個論點又買進（部位重建）才重新判斷
const exRebuy=(T,d)=>(S.trades||[]).some(t=>t.thesisId==T.id&&t.k=='buy'&&(t.dt||'')>d);
// 連到的那筆賣出已經刪掉了，就不算照規則賣過（2026-12-10：刪掉重記之後規則被藏起來、新的那筆連不上）
const exTrOk=a=>!a.tr||(S.trades||[]).some(t=>t.id==a.tr);
const exSold=(T,key)=>{const a=exAckOf(T,key);return!!(a&&a.k=='sell'&&exTrOk(a)&&!exRebuy(T,a.d))};
// 不照做之後多成立一段（2026-12-14）：「A、B 或 C」的規則（例如理由失效）不照做時記下當時成立的段落（exAck.hits）；
//   之後多一段成立就解除不照做、重新提醒，T.exNew[key] 寫出新成立的段落和上次的決定（理由留在 exLog）。
//   舊的不照做沒有記段落：現在成立 2 段以上就重新提醒一次（不知道當時是哪一段）；只有 1 段就當成那一段
function exRearm(T){if(!T.exAck||!CK)return 0;let ch=0;for(const x of exEval(T)){const a=exAckOf(T,x.key);if(!a||a.k=='na')continue;if(T.df&&T.df.keys.includes(x.key)&&typeof dfAuto=='function'&&!dfAuto(T))continue;   // 不照做中的，只用收盤價判斷結束（自己填的盤中價不算）
 if(a.k=='sell'?(exRebuy(T,a.d)||!exTrOk(a)):x.r&&x.r.v===false){delete T.exAck[x.key];if(T.exNew)delete T.exNew[x.key];ch++;continue}
 if(a.k=='sell'||!(x.r&&x.r.v===true)||!x.hits||!x.hits.length||x.key=='stop')continue;
 const cur=x.hits.map(h=>h.p),old=Array.isArray(a.hits)?a.hits:null;
 if(!old&&cur.length<2){if(T.exAck[x.key]&&typeof T.exAck[x.key]=='object'){T.exAck[x.key].hits=cur;ch++}continue}
 const nw=old?x.hits.filter(h=>!old.includes(h.p)):x.hits;if(!nw.length)continue;
 T.exNew=T.exNew||{};T.exNew[x.key]={d:TODAY,nw:nw.map(h=>h.p),old:old||[],od:a.d,k:a.k,n:a.n||''};delete T.exAck[x.key];ch++}return ch}
// 「新成立」那一行：個股頁出場條件卡、提醒列共用
const exNewTxt=(T,key)=>{const z=T&&T.exNew&&T.exNew[key];if(!z)return'';return`新成立：${z.nw.join('、')}（${ckMD(z.od)} ${EX_KN[z.k]||'不照做'}時${z.old.length?'只有：'+z.old.join('、'):'沒有記下成立哪幾項'}${z.n?'；當時原因：'+z.n:''}）`};
const EX_KN={sell:'照規則賣出',na:'這條不適用',skip:'不照做',ack:'已處理'};
const exBtns=(id,key)=>`<button class=ckmb onclick="exDecide('${id}','${key}','sell')">照規則賣出</button><button class=ckmb onclick="exDecide('${id}','${key}','na')">這條不適用</button><button class=ckmb onclick="exDecide('${id}','${key}','skip')">不照做</button><button class=ckmb onclick="aiOpen({q:'exit',th:'${id}',rule:'${key}'})">🤖 問 AI</button>`;
// 個股頁、完整論點：出場條件卡
function ckExitHtml(T,st){if(!st||T.status!='hold')return'';const L=exRules(st);if(!L.length)return'';
 if(!CK)return`<div class="asck ckc"><b>🚪 出場條件</b><div class=h>${ckErr?'讀不到自動檢核資料。':'資料讀取中…'}</div></div>`;
 const E=exEval(T),X=exCtx(T),SY=exSysStop(T);
 const p=stPerf(S,T),rm=typeof stRmul=='function'?stRmul(T,p.ret):null;
 return`<div class="asck ckc"><b>🚪 出場條件</b> <span class=h>策略均價 ${X.avg!=null?f2(X.avg):'—'}${X.avg!=null&&X.avgS>X.avg?`（停損用加碼前的 ${f2(X.avgS)}）`:''}${X.peak!=null?`｜持有期間最高 ${f2(X.peak)}`:''}${num(T.risk0)?`｜進場停損 ${f2(num(T.stop0))}（每股風險 ${f1(num(T.risk0))}%${T.rec0=='補記'?'，補記':''}）${rm!=null?`，目前 ${rm>=0?'+':''}${rm.toFixed(2)}R`:''}`:''}</span>${tipI('🔴 成立（照規則處理）\n✓ 沒有成立\n⏸ 起算前就已知、等新資料；或系統性下跌期間暫停\n⏳ 資料不足\n❔ 要自己判斷','圖示')}${SY||E.some(x=>x.r&&x.r.v===true)||(typeof stStopBroken=='function'&&stStopBroken(num(T.stop),num((S.px||{})[cU(T.code)])))?exSysHtml(T,'h'):''}${SY?`<div class=wn>🧭 ${esc(exSysTxt(SY))}</div>`:''}${E.map(x=>{const r=x.r,off=exSysOff(x,SY),ic=(exAckOf(T,x.key)||{}).k=='na'?'🚫':exSold(T,x.key)?'✓':off?'⏸':!r?'❔':r.v===true?'🔴':r.pre?'⏸':r.v===false?'✓':'⏳';
  return`<div class=ckl>${ic} ${x.lb?`<b>${esc(x.lb)}</b>：`:''}${ckT(x.cond)}${x.act?` → <b>${esc(x.act)}</b>`:''}${r?`<div class=h>${esc(r.why)}${r.miss?' <i>'+esc(r.miss)+'</i>':''}</div>`:'<div class=h>要自己判斷</div>'}${(()=>{const a=exAckOf(T,x.key);if(a&&a.k=='na')return`<div class=h>🚫 ${ckMD(a.d)} 標為不適用${a.n?'：'+esc(a.n):''}${a.aiV?'｜當時 AI：'+esc(a.aiV):''} <button class=lk onclick="exUndo('${T.id}','${x.key}')">改</button></div>`;if(a&&exSold(T,x.key))return`<div class=h>✓ ${ckMD(a.d)} 已照規則賣出${a.q?` ${Number(a.q).toLocaleString()} 股`:''}${a.px?` @${a.px}`:''}：剩下的部位看其他出場條件，之後加碼才重新判斷 <button class=lk onclick="exUndo('${T.id}','${x.key}')">改</button></div>`;if(off)return`<div class=h>⏸ 系統性下跌期間暫停${r&&r.v===true?'（條件已成立）':''}</div>`;if(r&&r.v===true&&!a&&exNewTxt(T,x.key))return`<div class=bad>🆕 ${esc(exNewTxt(T,x.key))}</div>${exBtns(T.id,x.key)}`;if(!(r&&r.v===true))return'';return a?`<div class=h>${ckMD(a.d)} ${EX_KN[a.k]||'已處理'}${a.n?'：'+esc(a.n):''}${a.aiV?'｜當時 AI：'+esc(a.aiV):''}${a.k=='skip'&&T.df&&T.df.keys.includes(x.key)?`｜收盤跌破 ${f2(num(T.stop))} 就賣，期限 ${ckMD(T.df.by)}`:''}（條件不成立後自動解除）${T.df&&T.df.keys.includes(x.key)&&T.df.d!=TODAY?'':` <button class=lk onclick="exUndo('${T.id}','${x.key}')">改</button>`}</div>`:`<div>${exBtns(T.id,x.key)}</div>`})()}</div>`}).join('')}
  ${exTrigHtml(T)}<div class=h style="margin-top:4px">自動判斷只看公開資料與你記的交易，僅供參考，不是投資建議。</div></div>`}

// ---------- 今天的觸發價：和價格有關的出場規則，今天收盤到哪個價位就成立
// 均線用最近一次檢核資料的均線估（今天的收盤會讓均線移動一點，所以標「約」）；均價、最高點、停損價、本益比上緣是精確的
function exTrig(T){const st=stStrat(S,T.sid),c=cU(T.code),m0=CK?ckM(c):null,m=m0&&m0.jp?null:m0,X=exCtx(T),out=[],SY=exSysStop(T);
 let K='';const add=(px,dir,what,act,ap)=>{if(px!=null&&isFinite(px)&&px>0)out.push({px:+px.toFixed(2),dir,what,act,ap:!!ap,key:K})};
 K='stop';if(SY&&!SY.df)add(SY.px,'≤',`系統性下跌停損（均價 −${SY.pct}%）`,'全部賣出');else if(num(T.stop)!=null)add(num(T.stop),'≤','論點停損價','全部賣出');
 for(const x of exRules(st)){if((exAckOf(T,x.key)||{}).k=='na'||exSold(T,x.key)||exSysOff(x,SY))continue;K=x.key;for(const p of ckN(exNorm(x.cond)).split(/,或者?/)){if(/,且/.test(p))continue;let g;
  if((g=p.match(/^(?:收盤價?|股價)?跌破(月線|季線|半年線)(?:[−-](\d+(?:\.\d+)?)%)?$/))&&m){const ma=m[CK_MA[g[1]][0]];if(ma!=null)add(ma*(1-(+(g[2]||0))/100),'<',`跌破${g[1]}${g[2]?' −'+g[2]+'%':''}`,x.act,1)}
  else if((g=p.match(/^(?:現價|收盤價?|股價)?跌破(?:策略)?均價[−-](\d+(?:\.\d+)?)%$/))&&X.avg!=null)add(X.avgS*(1-g[1]/100),'<',`跌破均價 −${g[1]}%`,x.act)
  else if((g=p.match(/^(?:從)?(?:持有期間)?(?:的)?最高(?:點|收盤)?回落(\d+(?:\.\d+)?)%(?:時)?$/))&&X.peak!=null)add(X.peak*(1-g[1]/100),'≤',`從最高點回落 ${g[1]}%`,x.act)
  else if(/^回到前高$/.test(p)&&(X.hi0??(m&&m.hi250))!=null)add(X.hi0??m.hi250,'≥','回到前高',x.act)
  else if(/^本益比(?:回)?到(?:近)?5年(?:本益比)?區間(?:的)?上緣$/.test(p)&&m&&m.pe>0&&m.peHi5)add(m.c*m.peHi5/m.pe,'≥','本益比到 5 年上緣',x.act)
  else if(/^股價淨值比到(?:近)?10年區間(?:的)?上1\/3$/.test(p)&&m&&m.pb>0&&m.pbQ&&m.pbQ[1]>0)add(m.c*m.pbQ[1]/m.pb,'≥','股價淨值比到近 10 年區間上 1/3',x.act)}}
 const px=(pxNow(c)||{}).v??(m&&m.c),U=[];for(const o of out){if(px!=null&&(o.dir=='≥'?px>=o.px:px<=o.px)&&o.what!='論點停損價'&&!/^系統性下跌停損/.test(o.what))continue;// 已經過了的觸發價不列（那條規則已經成立）
 const d=U.find(u=>(u.dir=='≥')==(o.dir=='≥')&&Math.abs(u.px/o.px-1)<0.003);if(d){if(d.what=='論點停損價'){d.what=o.what+'（＝論點停損價）';d.act=o.act;d.ap=o.ap;d.key=o.key}else if(o.what=='論點停損價')d.what+='（＝論點停損價）';else d.what+='、'+o.what;continue}U.push(o)}
 U.forEach(o=>{o.gap=px?(o.px/px-1)*100:null;o.hit=o.gap!=null&&(o.dir=='≥'?o.gap<=0:o.gap>=0)});return U.sort((a,b)=>(b.hit-a.hit)||Math.abs(a.gap??99)-Math.abs(b.gap??99))}
function exTrigHtml(T,n){const L=exTrig(T).slice(0,n||9);if(!L.length)return'';
 return`<div class=h style="margin-top:4px"><b>今天收盤的觸發價</b>（收盤判斷，回測也是隔天開盤成交）</div>${L.map(o=>`<div class=ckl style="font-size:12.5px">${o.hit?'🔴 ':''}收盤 ${o.dir} <b>${o.ap?'約 ':''}${f2(o.px)}</b>${o.gap!=null?` <span class=h>（${o.hit?'現價已經到了':'距現價 '+(o.gap>=0?'+':'')+o.gap.toFixed(1)+'%'}）</span>`:''}：${esc(T.df?o.what.replace('論點停損價','最後防線'):o.what)}${o.act?' → '+esc(o.act):''}</div>`).join('')}`}
