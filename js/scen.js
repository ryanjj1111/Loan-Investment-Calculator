// 🧭 族群輪動劇本（2026-12-05）：「📋 問 AI」的評估、買進、月底復盤，每檔多一行劇本提示，讓 AI 回答時一併考慮。不加畫面。
// 劇本檔在使用者的私人 repo（research/scenario.json，由財報週報的排程照規則更新）；repo 與金鑰沿用「📡 晨報同步」。
// 劇本只有公開市場資料與總經判斷（四個象限的機率、27 個主題在各象限的記號 ▲△－▼），不含持股或策略；存一份在這個瀏覽器（lcsc）。
// 一檔屬於哪個主題：data/groups.json 的主要主題（和財報週報同一套 T01–T27）。
// 依賴 brief-sync.js（bsCfg、bsGh）、prices.js（GRPP、pxGet）
const SC_PATH='research/scenario.json',SC_KEY='lcsc',SC_Q=['eval','buy','review'];
let SC=null,SC_ST={busy:0,err:'',t:0};
const scData=()=>{if(SC)return SC;try{SC=JSON.parse(ls(SC_KEY)||'null')}catch(e){SC=null}return SC};
const scNeed=q=>SC_Q.includes(q)&&!SC_ST.busy&&Date.now()-SC_ST.t>6*36e5&&(!scData()||Date.now()-Date.parse(scData().at||0)>6*36e5||!GRPP);
// 讀私人 repo 的劇本檔；族群分類沒載入過就一起載入（只有沒填主題的持股才會自動載入）
async function scLoad(){SC_ST.busy=1;SC_ST.err='';SC_ST.t=Date.now();
 try{if(!GRPP){const g=await pxGet('groups.json');if(g&&g.prim&&g.themes){const th={};for(const k in g.themes)th[k]=g.themes[k].n;GRPP={prim:g.prim,th}}}
  const c=typeof bsCfg=='function'?bsCfg():{};if(!c.tok||!c.repo){SC_ST.err='nokey';return}
  const j=await bsGh(c,SC_PATH);if(!j||!j.content){SC_ST.err='私人 repo 裡還沒有劇本檔';return}
  const o=JSON.parse(unb64(j.content));if(!o||!o.p||!o.p.H1||!o.p.H2||!o.th||!Array.isArray(o.q))throw new Error('劇本檔格式不對');
  o.at=new Date().toISOString();SC=o;ls(SC_KEY,JSON.stringify(o))}
 catch(e){SC_ST.err=String(e.message||e)}finally{SC_ST.busy=0}}
// 一檔的劇本提示（一行）；沒有劇本檔或找不到主題就不寫
function scLine(c){const o=scData();if(!o||!GRPP)return'';const t=GRPP.prim[cU(c)];if(!t||!o.th[t])return'';
 const h=TODAY<'2027-07-01'?'H1':'H2',P=o.p[h],i=P.indexOf(Math.max(...P)),r=[...o.th[t].r],pd=o.wk&&o.wk.d?o.wk.d:o.ver;
 return`族群劇本（${o.ver} 版，機率更新到 ${pd}；▲ 領漲 △ 跟漲 － 中性 ▼ 避開）：${t} ${GRPP.th[t]||''}｜${h=='H1'?'上':'下'}半年最可能 ${o.q[i]} ${P[i]}% → ${r[i]}｜風險格 ${o.q[3]} ${P[3]}% → ${r[3]}｜理由：${o.th[t].w}${o.flag&&o.flag.on?'｜⚠️ 劇本正在改版':''}`}
