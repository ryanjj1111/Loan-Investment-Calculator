// 🧪 影子帳本（2026-12-20）：策略頁的分頁，有連私人 repo 才出現（prvOn）。
// 讀私人 repo 的 shadow/data/summary.json：照策略規則「假裝」買賣全名單的結果（不是自己的交易），每個策略的燈號、筆數、報酬，和每一筆的進出場。
// 摘要的格式由私人 repo 的影子帳本程式決定；這裡只顯示，不判斷。存一份在這個瀏覽器（lcsh），沒網路時看上次的。
// 依賴 brief-sync.js（bsCfg、bsGh、unb64、prvOn）、strategy-ui.js（stTab、setStTab）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/
const SH_FILE='shadow/data/summary.json',SH_KEY='lcsh';
let SH={busy:0,err:'',k:'live',open:new Set(),tr:'',ac:'',hid:''};
const shData=()=>{try{return JSON.parse(ls(SH_KEY)||'null')}catch(e){return null}};
const shPct=v=>v==null||!isFinite(v)?'—':`${v>=0?'+':''}${(+v).toFixed(1)}%`;
const shCl=v=>v==null?'':v>0?'up':v<0?'dn':'';
async function shFetch(){const c=bsCfg();if(!c.tok||!c.repo)throw new Error('還沒有連接私人 repo');
 const j=await bsGh(c,SH_FILE);if(!j||!j.content)throw new Error('私人 repo 裡還沒有影子帳本的結果（第一次會在每天晚上的排程跑完後出現）');
 const o=JSON.parse(unb64(j.content));if(!o||!Array.isArray(o.strat))throw new Error('影子帳本摘要的格式不對');
 try{ls(SH_KEY,JSON.stringify(o))}catch(e){}return o}
window.shLoad=async(force)=>{if(SH.busy)return;const D=shData();if(D&&!force){shRender();return}
 SH.busy=1;SH.err='';shRender();try{await shFetch()}catch(e){SH.err=e.message||String(e)}SH.busy=0;shRender()};
window.shSet=(k,v)=>{if(k=='open'){SH.open.has(v)?SH.open.delete(v):SH.open.add(v)}else if(k=='tr'||k=='ac')SH[k]=SH[k]==v?'':v;else SH[k]=v;shRender()};
window.shTog=k=>{SH.hid=trTog(SH.hid,k);shRender()};
// 模擬帳戶（2027-01-01）：錢有限、照著做會怎樣。淨值以 100 起算，本金是虛構的；計算都在私人 repo，這裡只畫
function shAcct(D,k){const A=D.acct;if(!A||!A.s)return'';const L=Object.entries(A.s).filter(([,a])=>a[k]&&a[k].n&&a[k].n.sig),d=(A.days||{})[k]||[],z0=(Object.values(A.s)[0]||{})[k]||{},nm=id=>((D.strat||[]).find(s=>s.id==id)||{}).name||'';
 const tip=tipI('每個策略一個虛構帳戶，本金 100 萬，和你的錢無關。買賣和下面逐筆的一樣，只是錢有限：照 App 建議股數的算法買，同一天訊號太多先買成交金額大的，錢用完就不買；只買第 1 批。\n「同曝險 0050」＝每天投入的比例和帳戶一樣，全部換成 0050 的結果。帳戶常常沒買滿，只和 0050 比會把剛好空手也當成功勞，所以主要看這個。\n「隨機先買誰」＝同一天誰先買改用抽籤，跑 200 次的範圍；正式成績離中間很遠，多半是剛好挑到。\n帳戶已扣手續費、稅、滑價，兩個 0050 沒有扣；'+(D.div?'都含股利（帳戶除息日進現金，0050 當作馬上再投入）。':'都不含股利，0050 除息那天會像下跌，那陣子帳戶會看起來比較好。'),'模擬帳戶');
 const head=`<div style="margin:4px 0"><b>模擬帳戶</b> <span class=h>錢有限、照著做會怎樣</span>${tip}</div>`;
 if(!d.length)return head+'<div class=h>還沒開始：等正式期間第一個交易日收盤。可以先看「回放」。</div>';
 const row=([id,a])=>{const x=a[k],op=SH.ac==id,ex=x.ex&&x.ex.length?x.ex[x.ex.length-1]:0,n=x.n||{},no=[n.cash?`錢用完 ${n.cash}`:'',n.grp?`主題滿 ${n.grp}`:'',n.px?`一股都買不起 ${n.px}`:''].filter(Boolean).join('、');let b='';
  if(op){const P=d.map((t,i)=>({d:t,nav:x.nav[i],be:x.be[i],b0:x.b0[i]})),f=v=>v.toFixed(1);
   b=`<div onclick="event.stopPropagation()" style="margin-top:6px;cursor:default">${P.length>1?trDraw({id:'sh',P,SER:[{k:'nav',n:'帳戶',c:'var(--c1)',w:2.2,g:p=>p.nav},{k:'be',n:'同曝險 0050',c:'var(--c3)',dash:'5 3',g:p=>p.be},{k:'b0',n:'0050',c:'var(--c8)',dash:'2 3',g:p=>p.b0}],hid:trHid(SH.hid),ax:f,at:v=>v.toFixed(0),full:f,unit:'從 100 起算',tog:'shTog',tip:'虛構帳戶每天收盤的淨值，從 100 起算。點圖例可以關掉線。',extra:i=>`投入 ${x.ex[i]}%`}):'<div class=h>滿 2 個交易日才畫圖。</div>'}
    <div class=h>一筆約買淨值的 ${esc(a.w)}%｜平均投入 ${esc(x.exA)}%｜訊號 ${n.sig} 個，買到 ${n.buy} 個${no?`（${no}）`:''}</div>
    <div class=h>${x.rnd?`隨機先買誰（200 次）：報酬 ${shPct(x.rnd.ret[0])}～${shPct(x.rnd.ret[2])}，最多跌 ${shPct(x.rnd.mdd[2])}～${shPct(x.rnd.mdd[0])}`:'訊號全部買得到，先買誰都一樣。'}</div>
    ${a.def?'<div class=h>⚠️ 個股、主題上限還是用預設值：晨報同步上傳一次後就會換成你設的。</div>':''}
    ${(x.hold||[]).length?`<details><summary class=h>持股 ${x.hold.length} 檔</summary><div class=h>${x.hold.map(h=>`${esc(h.c)} ${esc(h.n||'')} ${esc(h.w)}%`).join('、')}</div></details>`:''}</div>`}
  return`<div class=asr onclick="shSet('ac','${esc(id)}')"><div class=a1><span><b>${esc(id)} ${esc(nm(id))}</b></span><span class="${shCl(x.ret)}">${shPct(x.ret)}</span></div><div class=a2><span>同曝險 0050 ${shPct(x.rbe)}・最多跌 ${shPct(x.mdd)}</span><span class=h>${(x.hold||[]).length} 檔、投入 ${ex}%</span></div>${b}</div>`};
 return head+`<div class=h>${esc(ckMD(d[0]))}～${esc(ckMD(d[d.length-1]))}，同期間 0050 ${shPct(z0.rb0)}、最多跌 ${shPct(z0.mb0)}。</div>${L.length?L.map(row).join(''):'<div class=h>還沒有買進。</div>'}${(A.no||[]).length?`<div class=h>${A.no.map(esc).join('、')} 沒有填「每筆風險」，算不出一檔買多少，所以沒有帳戶。在策略庫填了就會有。</div>`:''}`}
function shRender(){const el=$('st_sh');if(!el)return;const D=shData(),k=SH.k;
 const head=`<div class=p><div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap"><b>🧪 影子帳本</b><button onclick="shLoad(1)" ${SH.busy?'disabled':''}>${SH.busy?'讀取中…':'↻ 重新讀取'}</button></div>
  <div class=h>照策略規則<b>假裝</b>買賣全名單，每一筆都記下來，看策略在新的行情裡還有沒有效。不是你的交易。${tipI('每天晚上私人 repo 的排程用 App 同一套判斷程式跑一次：科技類、近 20 日平均成交金額 ≥ 5,000 萬的股票，新符合策略就隔天開盤買，【何時賣】成立就隔天開盤賣（2027-01 以前的版本用隔天收盤）；不限資金，每個訊號都買，和自己的現金無關；法人預估、股票屬性這些前瞻條件當作成立（和回測一樣）。\n「比名單平均」＝同一段期間比名單等權平均多幾 %（回測的比法）。買賣都用開盤價，還沒賣的用最新收盤；'+(D&&D.div?'含股利（除息日就算、當作馬上再投入）':'不含股利')+'，已扣手續費、稅、滑價。\n回放＝用現行策略重跑 11 月起的資料，策略是看過這段才定的，只當參考；正式期間才算數。\n燈號：⚪ 正式平倉不到 30 筆、🟢 正常、🟡 有單筆虧損超過門檻、🔴 比回測差而且不像運氣。要不要改策略照私人 repo 的 shadow/改版流程.md。','影子帳本')}</div>
  ${SH.err?`<div class=wn style="margin-top:6px">${esc(SH.err)}</div>`:''}
  ${D?`<div class=h style="margin-top:4px">最新收盤 ${esc(D.lastD||'—')}｜更新 ${esc(String(D.upd||'').slice(0,16).replace('T',' '))}（UTC）｜正式期間 ${esc(D.live||'')} 起</div>`:''}</div>`;
 if(!D){el.innerHTML=head+(SH.busy||SH.err?'':`<div class=p><div class=h>按「↻ 重新讀取」讀私人 repo 的結果。</div></div>`);return}
 const T=(D.trig||[]).filter(t=>!t.seen);
 const trig=(D.trig||[]).length?`<div class=p><b>檢討條件</b>${T.length?` <span class=wn>${T.length} 項還沒寫檢討案</span>`:''}${(D.trig||[]).map(t=>`<div class="${t.seen?'h':'wn'}" style="margin-top:4px">${t.seen?'':'🆕 '}${esc(t.sid)} ${esc(t.type)}（${esc(t.first)} 起）：${esc(t.txt)}</div>`).join('')}</div>`:'';
 const seg=`<div class="seg sm" style="margin:4px 0 8px"><button class="${k=='live'?'on':''}" onclick="shSet('k','live')">正式</button><button class="${k=='replay'?'on':''}" onclick="shSet('k','replay')">回放（參考）</button></div>`;
 const cards=D.strat.map(s=>{const L=s[k]||{},op=SH.open.has(s.id),TR=(D.trades||[]).filter(x=>x.sid==s.id&&(k=='replay'?x.replay:!x.replay));
  return`<div class=asr onclick="shSet('open','${esc(s.id)}')"><div class=a1><span>${k=='live'?esc(s.light||'⚪'):''} <b>${esc(s.id)} ${esc(s.name)}</b> <small class=h>v${esc(s.ver)}</small></span><span class="${shCl(L.exU)}">${L.n?shPct(L.exU):'—'}</span></div>
   <div class=a2><span>平倉 ${L.n||0}${L.n?`・勝率 ${L.win}%・平均 ${shPct(L.ret)}`:''}・開著 ${(s.open||{})[k]||0}・訊號 ${(s.sig||{})[k]||0}</span><span class=h>比名單平均</span></div>
   ${k=='live'?`<div class=a2><span class=h>${esc(s.lightTxt||'')}｜回測 ${s.base&&s.base.ex!=null?shPct(s.base.ex):'—'}${s.base&&s.base.n?`（${s.base.n} 筆）`:''}${s.thr!=null?`｜單筆大虧門檻 ${shPct(s.thr)}`:''}</span></div>`:''}
   ${op?`<div onclick="event.stopPropagation()" style="margin-top:6px">${L.n?`<div class=h>相對 0050 ${shPct(L.ex)}｜平均持有 ${L.days??'—'} 天｜最差一筆 ${shPct(L.worst)}</div>`:''}
    ${TR.length?TR.slice(0,40).map(x=>{const o=SH.tr==x.id;return`<div style="border-top:1px solid var(--line);padding:6px 0" onclick="shSet('tr','${esc(x.id)}')"><div style="display:flex;justify-content:space-between;gap:6px"><span>${esc(x.c)} ${esc(x.n||'')} <small class=h>${esc(x.id)}${x.dv?`・股利 ${shPct(x.dv)}`:''}${x.sn?`・1 股變 ${esc(x.sn)} 股`:''}</small></span><b class="${shCl(x.ret)}">${shPct(x.ret)}</b></div>
     <div class=h style="display:flex;justify-content:space-between;gap:6px"><span>${esc(x.d)} 買 ${esc(x.px)} → ${x.closed?esc(x.endD)+' 賣完':'現價 '+esc(x.now??'—')}</span><span>比名單 ${shPct(x.exU)}</span></div>
     ${o?`<div class=h style="margin-top:4px">${x.met&&x.met.length?'進場：'+x.met.map(esc).join('；'):''}${x.fw&&x.fw.length?`<br>當作成立：${x.fw.map(esc).join('；')}`:''}${x.rules&&x.rules.length?`<br>出場：${x.rules.map(esc).join('；')}`:''}</div>`:''}</div>`}).join(''):'<div class=h>這一組還沒有紀錄。</div>'}
    ${TR.length>40?`<div class=h>只列最近 40 筆，完整紀錄在私人 repo 的 shadow/儀表板.md。</div>`:''}</div>`:''}</div>`}).join('');
 const gaps=(D.gaps||[]).length?`<div class=wn style="margin-top:6px">沒有當天資料、補不回來的交易日：${D.gaps.map(esc).join('、')}</div>`:'';
 // 收盤確認 vs 盤中到價（影子帳本規則 v5 起才有）
 const Z=(D.cmp||{})[k]||{},zr=Object.entries(Z),cmp=zr.length?`<details style="margin-top:8px"><summary><b>收盤確認 vs 盤中到價</b> <span class=h>${Z.all?`${Z.all.n} 筆`:''}</span></summary><div class=h>同一批部位，只有停損、停利的賣法不同：收盤確認後隔天開盤賣，或盤中碰到就賣。只當參考，要改策略看長期回測。</div>${zr.map(([id,z])=>`<div class=asr style="cursor:default"><div class=a1><span>${id=='all'?'全部':esc(id)} <small class=h>${z.n} 筆</small></span><span>收盤 <b class="${shCl(z.a)}">${shPct(z.a)}</b>｜盤中 <b class="${shCl(z.b)}">${shPct(z.b)}</b></span></div><div class=a2><span class=h>最差 ${shPct(z.worstA)}／${shPct(z.worstB)}</span><span class=h>${z.stops?`盤中停損後收盤又站回 ${z.back}／${z.stops}`:''}</span></div></div>`).join('')}</details>`:'';
 const ac=shAcct(D,k);el.innerHTML=head+trig+`<div class=p>${seg}${ac}${ac?'<div style="margin:12px 0 4px"><b>逐筆</b> <span class=h>不限資金、每個訊號都買，看策略有沒有用</span></div>':''}${cards}${cmp}${gaps}<div class=h style="margin-top:6px">模擬方式、改版流程、每一筆的原始紀錄都在私人 repo 的 shadow/ 資料夾。</div></div>`}
