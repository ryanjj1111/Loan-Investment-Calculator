// 📈 資產趨勢圖（台股、美股共用的畫法，2026-12-24）
// 兩邊原本各畫各的，分頁、線、圖下面的字都不一樣；現在只有這一份，兩邊只負責準備資料。
// 資產：總資產、持股市值、同金流大盤、現金（預設關）｜帳戶：台股分被動、主動，美股分各券商帳戶｜淨資產：只有台股、有信貸時
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

const TRX={};
const TR_R=[['1m','1 個月'],['3m','3 個月'],['ytd','今年'],['all','全部']];
const trFrom=r=>({'1m':addMon(TODAY,-1),'3m':addMon(TODAY,-3),'ytd':TODAY.slice(0,4)+'-01-01'}[r]||'');
// 關掉的線：用逗號存；現金預設關（和總資產、持股差太多，會把其他線壓扁），打開時記成 !cash
function trHid(str){const h=new Set(String(str||'').split(',').filter(Boolean));if(!h.has('!cash'))h.add('cash');return h}
function trTog(str,k){const h=new Set(String(str||'').split(',').filter(Boolean));if(k=='cash'){h.delete('cash');h.has('!cash')?h.delete('!cash'):h.add('!cash')}else h.has(k)?h.delete(k):h.add(k);return[...h].join(',')}
// 這段期間的報酬（時間加權）、最大回撤、目前離高點；P[i].twr＝累積淨值
function trStat(P){if(!P||P.length<2||P.some(p=>p.twr==null))return null;let pk=0,mdd=0;for(const p of P){pk=Math.max(pk,p.twr);mdd=Math.min(mdd,p.twr/pk-1)}const b=P[P.length-1].twr;return{ret:(b/P[0].twr-1)*100,mdd:mdd*100,cur:(b/pk-1)*100}}
const trStatHtml=(s,tip)=>s?`<div class=asl>這段期間（持股、時間加權，扣掉買賣金額）：報酬 <b class="${asC(s.ret)}">${asPct(s.ret)}</b>｜最大回撤 <b>${s.mdd.toFixed(1)}%</b>｜目前離高點 <b>${s.cur.toFixed(1)}%</b>${tip||''}</div>`:'';
const trStatSum=s=>s?`${asPct(s.ret)}｜回撤 ${s.mdd.toFixed(1)}%｜`:'';
// 上面的分頁和期間；set＝函式名稱（參數 'v'|'r', 值）
const trHead=(V,v,r,set)=>`<div class="chips trch">${V.map(([k,l])=>`<button class="${v==k?'on':''}" onclick="${set}('v','${k}')">${l}</button>`).join('')}<span></span>${TR_R.map(([k,l])=>`<button class="${r==k?'on':''}" onclick="${set}('r','${k}')">${l}</button>`).join('')}</div>`;
// o：id、P（每天一點，有 d）、SER（{k,n,c,dash,w,g(p)→數字或 null}）、hid（Set）、mk（{索引:1} 有買賣的點，沒有就不畫）、
//    ax(v) 線尾、at(v) 刻度、full(v) 拖動時、unit、tip、tog（開關線的函式名稱）、opt（圖例後面多的控制項）、extra(i) 拖動時第二行、none 沒有線時的字
function trDraw(o){const{P}=o,SER=o.SER.filter(s=>!o.hid.has(s.k));
 const lg=`<div class=trlg>${o.SER.map(x=>`<span onclick="${o.tog}('${esc(x.k)}')" style="cursor:pointer;${o.hid.has(x.k)?'opacity:.35;text-decoration:line-through':''}"><i style="border-color:${x.c}${x.dash?';border-top-style:dashed':''}"></i>${esc(x.n)}</span>`).join('')}${o.mk?'<span><b style="color:var(--c3)">●</b> 有買賣</span>':''}<span class=h>單位：${o.unit} ${tipI(o.tip,'資產趨勢')}</span>${o.opt||''}</div>`;
 let lo=Infinity,hi=-Infinity;for(const s of SER)for(const p of P){const v=s.g(p);if(v!=null){lo=Math.min(lo,v);hi=Math.max(hi,v)}}
 if(!isFinite(lo)){delete TRX[o.id];return`<div class=h>${SER.length?o.none||'還沒有資料。':'線條都關掉了，點下面的圖例打開。'}</div>`+lg}
 const pad=(hi-lo)*0.08||Math.abs(hi)*0.02||1;lo-=pad;hi+=pad;const W=340,H=180,L=34,Rr=40,Tp=8,B=18,x=i=>L+(W-L-Rr)*i/(P.length-1),y=v=>Tp+(H-Tp-B)*(1-(v-lo)/(hi-lo));
 const path=s=>{let d='',on=0;P.forEach((p,i)=>{const v=s.g(p);if(v==null){on=0;return}d+=(on?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1);on=1});return d};
 const yt=[0,0.5,1].map(f=>lo+(hi-lo)*f),xt=[0,Math.floor((P.length-1)/2),P.length-1].filter((v,i,a)=>a.indexOf(v)==i);
 // 黃點畫在持股市值線上；那條線關掉時畫在總資產線上
 const ms=o.mk?SER.find(s=>s.k=='mv')||SER.find(s=>s.k=='tot'):null,mk=ms?P.map((p,i)=>o.mk[i]&&ms.g(p)!=null?`<circle cx="${x(i).toFixed(1)}" cy="${y(ms.g(p)).toFixed(1)}" r="2.6" fill="var(--c3)"/>`:'').join(''):'';
 // 線尾數值：照高低排，太近的往下推開
 const b0=P[P.length-1],ends=SER.map(s=>{const v=s.g(b0);return v==null?null:{s,v,yy:y(v)}}).filter(Boolean).sort((p,q)=>p.yy-q.yy);for(let i=1;i<ends.length;i++)if(ends[i].yy-ends[i-1].yy<10)ends[i].yy=ends[i-1].yy+10;
 TRX[o.id]={P,SER,x,W,L,Rr,full:o.full,extra:o.extra};
 return`<svg class=trc viewBox="0 0 ${W} ${H}" onpointermove="trHov(evt,'${o.id}')" onpointerdown="trHov(evt,'${o.id}')">
   ${yt.map(v=>`<line x1="${L}" x2="${W-Rr}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)" stroke-width=".6"/><text x="${L-3}" y="${(y(v)+3).toFixed(1)}" text-anchor=end>${o.at(v)}</text>`).join('')}
   ${xt.map(i=>`<text x="${x(i).toFixed(1)}" y="${H-5}" text-anchor="${i==0?'start':i==P.length-1?'end':'middle'}">${P[i].d.slice(5).replace('-','/')}</text>`).join('')}
   ${SER.map(s=>`<path d="${path(s)}" fill=none stroke="${s.c}" stroke-width="${s.w||1.8}"${s.dash?` stroke-dasharray="${s.dash}"`:''}/>`).join('')}${mk}
   ${ends.map(e=>`<text x="${W-Rr+3}" y="${(e.yy+3).toFixed(1)}" style="fill:${e.s.c};font-weight:600">${o.ax(e.v)}</text>`).join('')}
   <line id="trCur_${o.id}" x1=0 x2=0 y1="${Tp}" y2="${H-B}" stroke="var(--mut)" stroke-width=".7" visibility=hidden />
  </svg>${lg}<div class=trrd id="trRd_${o.id}"><span class=h>手指在圖上拖動，看每天的數字與交易</span></div>`}
window.trHov=(e,id)=>{const o=TRX[id];if(!o)return;const sv=e.currentTarget,r=sv.getBoundingClientRect(),X=(e.clientX-r.left)/r.width*o.W,{P,L,Rr,W}=o;let i=Math.round((X-L)/(W-L-Rr)*(P.length-1));i=Math.max(0,Math.min(P.length-1,i));const p=P[i];
 const ln=sv.querySelector('#trCur_'+id);if(ln){ln.setAttribute('x1',o.x(i));ln.setAttribute('x2',o.x(i));ln.setAttribute('visibility','visible')}
 const ex=o.extra?o.extra(i):'';$('trRd_'+id).innerHTML=`<b>${esc(p.d.slice(5).replace('-','/'))}</b>　${o.SER.map(s=>{const v=s.g(p);return v==null?'':`${esc(s.n.replace(/（.*）/,''))} ${o.full(v)}`}).filter(Boolean).join('｜')}${ex?`<div class=h>${ex}</div>`:''}`};
