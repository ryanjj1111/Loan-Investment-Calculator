// 📰 週報候選（2026-12-02）：🔍 評估的第三種開法。讀私人 repo 裡財報情報週報的候選清單，
// 每檔用全部策略跑一遍：符合的標策略；不符合的標「最接近哪個策略、差哪幾項」。一檔都不排除，判斷交給你。
// 候選清單的格式：research/weekly/週報日期-cand.json → { d, all:[{c 代號, n 名稱, th 主題}], pick:[週報挑的代號], why:{代號:一句理由} }
// repo 與金鑰沿用「📡 晨報同步」；清單只有公開市場資料，存一份在這個瀏覽器（lcwk），沒網路時也看得到上次的。
// 依賴 brief-sync.js（bsCfg、bsGh）、eval.js（EV、evOn、evCheck、evRender、evOpen、evNm）、watch.js（wlAdd、wlHas、wlAll）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/
const WK_DIR='research/weekly',WK_RE=/^(\d{4}-\d{2}-\d{2})-cand\.json$/,WK_KEY='lcwk';
let WK={busy:0,err:'',R:null,rk:''};
const wkData=()=>{try{return JSON.parse(ls(WK_KEY)||'null')}catch(e){return null}};
// 從私人 repo 讀最新一份候選清單
async function wkFetch(){const c=bsCfg();if(!c.tok||!c.repo){WK.err='nokey';return null}
 const L=await bsGh(c,WK_DIR);if(!Array.isArray(L))throw new Error('私人 repo 裡還沒有週報候選清單（第一份會在週六週報後出現）');
 const f=L.map(x=>x.name).filter(n=>WK_RE.test(n)).sort().pop();if(!f)throw new Error('私人 repo 裡還沒有週報候選清單（第一份會在週六週報後出現）');
 const j=await bsGh(c,WK_DIR+'/'+f);if(!j||!j.content)throw new Error('讀不到 '+f);
 const o=JSON.parse(unb64(j.content));if(!o||!Array.isArray(o.all))throw new Error(f+' 格式不對');
 o.all=o.all.filter(x=>x&&/^\w{4,6}$/.test(String(x.c||''))).map(x=>({c:cU(x.c),n:String(x.n||''),th:String(x.th||'')}));o.pick=(o.pick||[]).map(cU);o.why=o.why||{};o.at=new Date().toISOString();
 ls(WK_KEY,JSON.stringify(o));return o}
window.wkLoad=async force=>{if(WK.busy)return;const d=wkData();if(d&&!force&&Date.now()-Date.parse(d.at||0)<6*36e5)return;
 WK.busy=1;WK.err='';try{const o=await wkFetch();if(o){WK.R=null;WK.rk=''}}catch(e){WK.err=String(e.message||e)}WK.busy=0;if(EV.mode=='wk')evRender()};
// 一檔 × 全部策略：挑最好的一個。✅ 可以買 → ⏳ 只差資料（差最少的）→ 其他（不符合的項目最少的）
function wkBest(c){let best=null;for(const st of evOn()){let r;try{r=evCheck(c,st)}catch(e){continue}
  const badN=r.bad.reduce((s,b)=>s+b.t.length,0)+r.no.length,n=r.v=='ok'?0:r.v=='wait'?r.lack.length:badN+r.lack.length,o=r.v=='ok'?0:r.v=='wait'?1:2;
  const x={st,r,o,n};if(!best||o<best.o||o==best.o&&n<best.n)best=x}
 return best}
const wkCl=t=>String(t).replace(/〔.〕/g,'');
function wkMiss(r){const A=[];for(const b of r.bad)for(const t of b.t)A.push((/選什麼/.test(b.sec)?'選什麼':/不買/.test(b.sec)?'不買':b.sec.replace(/：.*$/,''))+'：'+wkCl(t));for(const t of r.no)A.push('不買成立：'+wkCl(t));for(const x of r.lack)A.push(wkCl(x.t)+'（'+(x.s==-2?'要自己判斷':'缺資料')+'）');return A}
// 全部候選的判斷（分批算，避免卡住畫面）；檢核資料或清單沒變就沿用
function wkCalc(o){const k=[o.d,o.at,typeof CK!='undefined'&&CK?CK.d:'',evOn().map(s=>s.id+s.ver).join(),(S.theses||[]).length].join('|');if(WK.rk==k&&WK.R)return;
 if(WK.busy==2)return;WK.busy=2;const R={},L=o.all.slice();let i=0;
 const step=()=>{const t0=Date.now();while(i<L.length&&Date.now()-t0<40){const x=L[i++];R[x.c]=wkBest(x.c)}
  if(i<L.length){const e=$('wkProg');if(e)e.textContent=`計算中… ${i}/${L.length}`;setTimeout(step,0)}else{WK.R=R;WK.rk=k;WK.busy=0;if(EV.mode=='wk')evRender()}};setTimeout(step,0)}
// 加入觀察名單：用最接近的策略，週報理由當備註，來源記週報
window.wkWatch=(c,sid)=>{c=cU(c);const o=wkData()||{};wlAdd(c,sid);const w=wlAll().find(x=>x.c==c&&x.sid==sid);if(!w)return;
 w.src='weekly';w.wk=o.d||'';const why=(o.why||{})[c];if(why&&!w.note)w.note=String(why).slice(0,80);w.draft=Object.assign({},w.draft||{},{src:`財報情報週報 ${o.d||''}`,why:why?String(why):((w.draft||{}).why||'')});save();if(EV.mode=='wk')evRender()};
function wkRow(x,o){const b=WK.R&&WK.R[x.c],T=typeof asThesisOf=='function'?asThesisOf(S,x.c):null,why=(o.why||{})[x.c];
 let st='<span class=h>計算中…</span>';
 if(b){const id=esc(b.st.id),nm=esc(evNm(b.st));
  if(b.o==0)st=nbPz(b.st)?`<span class=h>✅ 符合 ${id} ${nm}，⏸ 暫停新買進</span>`:`<span class=ok>✅ 符合 ${id} ${nm}</span>`;
  else{const M=wkMiss(b.r);st=`<span class="${b.o==1?'h':'wn'}">${b.o==1?`⏳ ${id} ${nm} 只差資料`:`最接近 ${id} ${nm}，差 ${b.n} 項`}</span>${M.length?`<div class=h>${esc(M.slice(0,3).join('；'))}${M.length>3?`…等 ${M.length} 項`:''}</div>`:''}`}}
 const sid=b?b.st.id:'',inW=sid&&typeof wlHas=='function'&&wlHas(x.c,sid);
 return`<div class=tmr><b>${esc(x.c)} ${esc(x.n||nameOf(x.c))}</b> <span class=h>${esc(x.th)}</span>${T?` <span class="thc on">已有 ${esc(T.id)}（${esc(T.sid||'')}）</span>`:''}
  ${why?`<div>📰 ${esc(why)}</div>`:''}<div>${st}</div>
  <button onclick="evOpen({codes:['${x.c}'],sid:'${sid}',mode:'stock',src0:'weekly'})">🔍 看條件</button>${sid&&!T?(inW?'<span class=h>👀 觀察中</span>':`<button onclick="wkWatch('${x.c}','${sid}')">👀 加入觀察</button>`):''}</div>`}
const wkOrd=x=>{const b=WK.R&&WK.R[x.c];return b?b.o*1000+b.n:9999};
function wkHtml(){const o=wkData(),c=bsCfg();
 if(!c.tok||!c.repo)return`<div class=h style="margin-top:8px">週報候選存在你的私人 repo。先在頁面最下方「🔗 連接私人 repo」填 repo 和 GitHub 金鑰（不用打開自動上傳）。</div>`;
 if(!o){if(!WK.busy&&!WK.err)setTimeout(()=>wkLoad(1),0);return`<div class=h style="margin-top:8px">${WK.err?`<span class=wn>${esc(WK.err)}</span> <button class=lk onclick="wkLoad(1)">重試</button>`:'讀取週報候選…'}</div>`}
 if(!WK.busy&&Date.now()-Date.parse(o.at||0)>6*36e5)setTimeout(()=>wkLoad(0),0);
 wkCalc(o);const P=o.all.filter(x=>o.pick.includes(x.c)).sort((a,b)=>wkOrd(a)-wkOrd(b)),Q=o.all.filter(x=>!o.pick.includes(x.c)).sort((a,b)=>wkOrd(a)-wkOrd(b));
 const n0=WK.R?o.all.filter(x=>(WK.R[x.c]||{}).o==0).length:0,n1=WK.R?o.all.filter(x=>(WK.R[x.c]||{}).o==1).length:0;
 return`<div class=h style="margin-top:6px">${esc(o.d)} 財報情報週報的候選，共 ${o.all.length} 檔（週報挑了 ${P.length} 檔）。每檔用你全部的策略跑一遍：符合就標策略，不符合就標最接近的策略、差哪幾項。${tipI('策略還在驗證，不符合策略的候選也全部列出來。想追蹤就「👀 加入觀察」（來源記成週報）；之後在觀察名單「📋 轉成規劃中」，App 判斷不是 ✅ 的會標「規則外觀察」，績效另外算，季復盤可以和策略來源的比較。','週報候選')}
  ${WK.err?` <span class=wn>${esc(WK.err)}</span>`:''} <button class=lk onclick="wkLoad(1)">${WK.busy==1?'讀取中…':'重新讀取'}</button></div>
  ${WK.R?`<div class=tmst><span class=ok>✅ 符合策略 ${n0}</span><span>⏳ 只差資料 ${n1}</span><span class=h>其他 ${o.all.length-n0-n1}（標最接近的策略）</span></div>`:`<div class=h id=wkProg>計算中…</div>`}
  <div class=sub>📰 週報挑選（${P.length}）</div>${P.length?P.map(x=>wkRow(x,o)).join(''):'<div class=h>這份清單沒有記下週報挑了哪些。</div>'}
  <details ${EV.wkAll?'open':''} ontoggle="if((this.open?1:0)!=(EV.wkAll||0)){EV.wkAll=this.open?1:0;evRender()}"><summary class=sub>其他候選（${Q.length}）</summary>${EV.wkAll?Q.map(x=>wkRow(x,o)).join(''):''}</details>`}
