// ================= 配置圓餅圖（2026-12-14）=================
// 台股、美股的「🧩 配置」和總覽的「🌐 全資產」共用。
// - 分頁：台股 個股｜族群｜部位｜策略；美股 個股｜主題｜帳戶；總覽 市場｜個股｜主題。上次停在哪個分頁記在這台裝置。
// - 有顏色的最多 6 項，其餘合成「其他 N 項」（灰）；現金固定灰。點「其他」兩次展開全部。
// - 顏色：6 個類別色（已驗色盲可分辨，亮色、暗色各一組，見 index.html --pc1～--pc6），不用紅綠（App 裡紅綠是漲跌）。
//   同一個項目記住用過的顏色，排名變動不換色（每個分頁各記一份）。
// - 點扇形或名稱：圓心顯示名稱與占比；再點一次做那一項的動作（個股頁、跳到持股清單那一組、帳戶、切換分頁）。
// - 金額預設隱藏，按「顯示金額」才看得到；三頁同步，只在這次開著時有效（不記住）。
// 資料：items＝[{k 穩定鍵, l 名稱, v 金額, gray 灰色(1 深、2 淺), go 再點一次要做的事}]
let PIE_AMT=false;const PIE_D={},PIE_SEL={},PIE_EXP={};
const PIE_MAX=6;
const pieArc=(a0,a1,r0,r1)=>{const P=(a,r)=>[(70+r*Math.sin(a)).toFixed(2),(70-r*Math.cos(a)).toFixed(2)],L=a1-a0>Math.PI?1:0,[x0,y0]=P(a0,r1),[x1,y1]=P(a1,r1),[x2,y2]=P(a1,r0),[x3,y3]=P(a0,r0);
 return`M${x0} ${y0}A${r1} ${r1} 0 ${L} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${L} 0 ${x3} ${y3}Z`};
const pieMoney=(v,u)=>u=='usd'?'US$ '+Math.round(v).toLocaleString():`${W2(v)} 萬`;
// 顏色：記住每個項目用過的色號；這次畫面上要用的色號不重複
function pieColors(id,tab,keys){let M={};try{M=JSON.parse(ls('lcpc_'+id+'_'+tab)||'{}')||{}}catch(e){}const used=new Set(),out={};
 for(const k of keys)if(M[k]!=null&&!used.has(M[k])){out[k]=M[k];used.add(M[k])}
 for(const k of keys)if(out[k]==null){let s=0;while(used.has(s))s++;out[k]=s;used.add(s);M[k]=s}
 try{ls('lcpc_'+id+'_'+tab,JSON.stringify(M))}catch(e){}return out}
// 整理成要畫的清單：有顏色的前 6 名＋其他＋灰色項（現金）
function piePrep(id,tab,items){const L=items.filter(x=>x.v>0),G=L.filter(x=>x.gray).sort((a,b)=>b.v-a.v),C=L.filter(x=>!x.gray).sort((a,b)=>b.v-a.v),top=C.slice(0,PIE_MAX),rest=C.slice(PIE_MAX);
 const col=pieColors(id,tab,top.map(x=>x.k)),tot=L.reduce((a,x)=>a+x.v,0);
 const out=top.map(x=>Object.assign({},x,{c:`var(--pc${col[x.k]+1})`}));
 if(rest.length)out.push({k:'~other',l:`其他 ${rest.length} 項`,v:rest.reduce((a,x)=>a+x.v,0),c:'var(--pcg)',other:1,rest});
 for(const x of G)out.push(Object.assign({},x,{c:x.gray==2?'var(--pcg2)':'var(--pcg)'}));
 return{L:out,tot}}
function pieBody(id){const D=PIE_D[id];if(!D)return'';const tabs=D.tabs.filter(t=>t.items.some(x=>x.v>0));if(!tabs.length)return'';
 let tk=ls('lcpie_'+id);if(!tabs.some(t=>t.t==tk))tk=tabs[0].t;const T=tabs.find(t=>t.t==tk),P=piePrep(id,tk,T.items),sel=PIE_SEL[id]??-1,s=P.L[sel],u=D.unit;
 const pc=x=>P.tot>0?x.v/P.tot*100:0,pf=p=>p.toFixed(1)+'%';
 let a=0,svg='';const n=P.L.length,gap=n>1?0.02:0;
 for(let i=0;i<n;i++){const x=P.L[i],a1=a+pc(x)/100*2*Math.PI,on=sel==i,r0=on?36:40,r1=on?68:64,dim=sel>=0&&!on?' style="opacity:.35"':'';
  const d=n==1?pieArc(0,Math.PI,r0,r1)+pieArc(Math.PI,2*Math.PI-1e-4,r0,r1):pieArc(a+gap/2,Math.max(a+gap/2+0.001,a1-gap/2),r0,r1);
  svg+=`<path d="${d}" fill="${x.c}"${dim} onclick="pieTap('${id}',${i})"><title>${esc(x.l)} ${pf(pc(x))}</title></path>`;a=a1}
 const c1=s?esc(s.l.length>9?s.l.slice(0,8)+'…':s.l):esc(T.base),c2=s?pf(pc(s)):PIE_AMT?pieMoney(P.tot,u):'••••',c3=s&&PIE_AMT?pieMoney(s.v,u):'';
 svg+=`<text x="70" y="${c3?60:64}" text-anchor="middle" class="pc1">${c1}</text><text x="70" y="${c3?78:84}" text-anchor="middle" class="pc2">${c2}</text>${c3?`<text x="70" y="94" text-anchor="middle" class="pc1">${c3}</text>`:''}`;
 const row=(x,i)=>`<div class="pl${sel==i?' on':''}" onclick="pieTap('${id}',${i})"><span class=sw style="background:${x.c}"></span><span class=pn>${esc(x.l)}</span><b>${pf(pc(x))}</b>${PIE_AMT?`<span class=pm>${pieMoney(x.v,u)}</span>`:''}</div>`
  +(x.other&&PIE_EXP[id]?x.rest.map(y=>`<div class="pl px"${y.go?` onclick="pieGo('${id}','${esc(y.k)}')"`:''}><span class=pn>${esc(y.l)}</span><b>${pf(pc(y))}</b>${PIE_AMT?`<span class=pm>${pieMoney(y.v,u)}</span>`:''}</div>`).join(''):'');
 const hint=s?(s.other?(PIE_EXP[id]?'再點一次收合「其他」':'再點一次展開「其他」'):s.go?`再點一次：${s.goT||'看詳細'}`:''):'點扇形或名稱看占比';
 return`<div class=pt>${tabs.map(t=>`<button class="${t.t==tk?'on':''}" onclick="pieSetTab('${id}','${t.t}')">${t.t}</button>`).join('')}</div>
 <div class=pw><svg viewBox="0 0 140 140" role="img" aria-label="${esc(tk)}配置">${svg}</svg><div class=plg>${P.L.map(row).join('')}</div></div>
 <div class=pf><span class=h>${esc(hint)}${T.note?'｜'+esc(T.note):''}</span><button class=lk onclick="pieAmt()">${PIE_AMT?'隱藏金額':'顯示金額'}</button></div>`}
// 畫一個圓餅圖：tabs＝[{t 分頁名, base 圓心寫的分母, items, note}]；unit 'twd'（元）或 'usd'（美元）
function pieHtml(id,tabs,unit){PIE_D[id]={tabs,unit:unit||'twd'};const b=pieBody(id);return b?`<div class=pie id="pie_${id}">${b}</div>`:''}
function pieRedraw(id){const e=$('pie_'+id);if(e)e.innerHTML=pieBody(id)}
window.pieSetTab=(id,t)=>{ls('lcpie_'+id,t);PIE_SEL[id]=-1;PIE_EXP[id]=0;pieRedraw(id)};
window.pieAmt=()=>{PIE_AMT=!PIE_AMT;for(const id in PIE_D)pieRedraw(id)};
window.pieTap=(id,i)=>{const D=PIE_D[id];if(!D)return;const e=$('pie_'+id);const tk=e&&e.querySelector('.pt .on')?e.querySelector('.pt .on').textContent:'';const T=D.tabs.find(t=>t.t==tk)||D.tabs[0],x=piePrep(id,T.t,T.items).L[i];if(!x)return;
 if(PIE_SEL[id]==i){if(x.other){PIE_EXP[id]=!PIE_EXP[id];pieRedraw(id);return}if(x.go){x.go();return}}
 PIE_SEL[id]=i;pieRedraw(id)};
window.pieGo=(id,k)=>{const D=PIE_D[id];if(!D)return;for(const T of D.tabs)for(const x of T.items)if(x.k==k&&x.go){x.go();return}};

// ---------- 台股（🧩 配置）：持股市值；部位加現金
function pieTwTabs(){if(typeof asRows!='function')return[];const R=asRows(S).filter(r=>r.open&&r.mv>0),CS=asCash(),cash=CS.v!=null?Math.max(0,CS.v*1e4):0;
 const by=f=>{const M={};for(const r of R){const o=f(r);if(!o)continue;const m=M[o.k]||(M[o.k]=Object.assign({v:0},o));m.v+=r.mv}return Object.values(M)};
 const L_=ac=>typeof acL=='function'?acL(ac):ac=='p'?'被動':'主動',ns=typeof suNS=='function'&&suNS();
 const stock=by(r=>({k:r.c,l:`${r.c} ${nameOf(r.c)}`,goT:'打開個股頁',go:()=>asStock(r.c,r.ac)}));
 const grp=by(r=>{if(r.ac=='p')return{k:'~p',l:L_('p')+' ETF'};const t=stGrpOf(S,r.c)[0];return t=='未分類'?{k:'~u',l:L_('a')+'・未分類'}:{k:'t'+t,l:t}}).map(o=>Object.assign(o,{goT:'看持股清單的這一組',go:()=>pieList('tag',o.k)}));
 const st=by(r=>{if(r.ac=='p')return{k:'~p',l:L_('p')};const T=asThesisOf(S,r.c),s=T&&stStrat(S,T.sid);return s?{k:s.id,l:`${s.id} ${s.name}`}:{k:'~u',l:T&&T.sid=='U'?'不歸類・未分類':'主動・未分類'}}).map(o=>Object.assign(o,{goT:'看持股清單的這一組',go:()=>pieList('st',o.k)}));
 const sum=ac=>R.filter(r=>r.ac==ac).reduce((a,r)=>a+r.mv,0);
 const acc=[{k:'p',l:L_('p'),v:sum('p'),goT:'看持股清單的這一組',go:()=>pieList('ac','1')},{k:'a',l:L_('a'),v:sum('a'),goT:'看持股清單的這一組',go:()=>pieList('ac','2')},{k:'cash',l:'現金',v:cash,gray:1}];
 return[{t:'個股',base:'持股市值',items:stock},{t:'族群',base:'持股市值',items:grp},{t:typeof suNL=='function'&&suNL()?'類型':'部位',base:'帳戶總值',items:acc,note:CS.v==null?'現金還沒填':''},...(ns?[]:[{t:'策略',base:'持股市值',items:st}])]}
// 跳到台股持股清單的某一組（分組方式一起切換）
function pieList(mode,gk){if(asG!=mode)asSetG(mode);if(asFolded('inv'))foldT('inv');setTimeout(()=>{const h=document.querySelector(`#asList .asgh[data-gk="${CSS.escape(gk)}"]`)||$('asInv');if(h)h.scrollIntoView({behavior:'smooth',block:'start'})},50)}

// ---------- 美股（🧩 配置）：美元；帳戶分頁含美元現金
function pieUsTabs(T){const R=T.rows.filter(r=>r.mvC>0);
 const stock=R.map(r=>({k:r.n,l:r.n+(r.name?' '+r.name:''),v:r.mvC/100,goT:'打開這一檔',go:()=>usStock(r.n)}));
 const M={};for(const r of R){const k=r.tag||'~';const m=M[k]||(M[k]={k,l:r.tag||'未分主題',v:0,gray:r.tag?0:1});m.v+=r.mvC/100}
 const acc=T.accts.filter(a=>a.mvC>0).map(a=>({k:a.id,l:a.name||a.id,v:a.mvC/100,goT:'打開帳戶',go:()=>usAcct(a.id)}));if(T.cashC>0)acc.push({k:'cash',l:'美元現金',v:T.cashC/100,gray:1});
 return[{t:'個股',base:'持股市值',items:stock},{t:'主題',base:'持股市值',items:Object.values(M),note:R.some(r=>!r.tag)?'主題在持股清單點那一檔填':''},{t:'帳戶',base:'帳戶總值',items:acc}]}

// ---------- 總覽（🌐 全資產）：新台幣；市場分頁含現金，個股、主題只算持股
function pieAllTabs(V,T,fx){const f=fx?fx.v:null,R=typeof asRows=='function'?asRows(S).filter(r=>r.open&&r.mv>0):[];
 const mk=V.segs.map(s=>({k:s.k,l:s.l,v:s.v,gray:s.k=='c'?1:s.k=='uc'?2:0,goT:s.go=='tw'?'看台股':'看美股',go:()=>avSet(s.go)}));
 const stock={};for(const r of R){const k='tw:'+r.c,m=stock[k]||(stock[k]={k,l:`${r.c} ${nameOf(r.c)}`,v:0,goT:'打開個股頁',go:()=>{avSet('tw');asStock(r.c,r.ac)}});m.v+=r.mv}
 const th={},add=(g,v)=>{const m=th[g]||(th[g]={k:g,l:g,v:0});m.v+=v};
 for(const r of R){if(r.ac=='p')add((typeof nameOf=='function'&&nameOf(r.c))||r.c,r.mv);else{const t=stGrpOf(S,r.c)[0];add(t=='未分類'?'台股・未分類':t,r.mv)}}
 if(f&&T)for(const r of T.rows)if(r.mvC>0){const v=r.mvC/100*f,k='us:'+r.n;stock[k]={k,l:r.n+(r.name?' '+r.name:''),v,goT:'打開這一檔',go:()=>{avSet('us');usStock(r.n)}};add(r.tag||`${r.n}（未分主題）`,v)}
 const nf=!f&&T&&T.valC>0?'沒有匯率，美股還沒算進來':'';
 return[{t:'市場',base:'全資產',items:mk,note:nf},{t:'個股',base:'持股市值',items:Object.values(stock),note:nf},{t:'主題',base:'持股市值',items:Object.values(th),note:nf||'台股主動用族群，被動 ETF 每檔一項，美股用填的主題'}]}
