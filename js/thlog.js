// 論點修改紀錄（2026-12-17）
// S.thLog：論點重要欄位的每一次修改，永久保留（不隨匯入紀錄刪除）。
//   {at:ISO 時間, id:論點編號, f:欄位, o:舊值, n:新值, src:'m' 手動｜'ai' AI 匯入, b:匯入批次, ai:AI 名稱, undo:1 整批復原}
// S.impLog：每次 AI 匯入的摘要，永久保留；整批復原需要的完整資料仍在 S.imports（只留最近 20 批）。
//   {id, at, ai, q, sum, undone, ch:[{id,f,o,n}]（只有舊批次搬過來時才有，新批次的修改在 thLog）, th:[新論點], tr:[交易摘要]}
const TL_F={sid:'所屬策略',stop:'停損價',tgtPx:'目標價',why:'為什麼買',wrongIf:'什麼情況代表我錯了',target:'目標估值或出場條件',expectM:'預計幾個月',pillars:'支柱',_new:'建立論點'};
const TL_MAX=300;
function tlVal(v){if(v==null)return'';if(Array.isArray(v))return v.map(p=>p&&typeof p=='object'?[p.t,p.chk].filter(x=>x!=null&&x!=='').join('｜'):String(p)).filter(Boolean).join('；');if(typeof v=='object')return JSON.stringify(v);return String(v)}
function tlClip(s){s=String(s??'');return s.length>TL_MAX?s.slice(0,TL_MAX)+'…':s}
// 記一筆；值沒有變就不記。回傳記下的那筆（或 null）
function tlAdd(S,e){if(!e||!e.id||!TL_F[e.f])return null;const o=tlVal(e.o),n=tlVal(e.n);if(e.f!='_new'&&o===n)return null;
 const r={at:e.at||new Date().toISOString(),id:e.id,f:e.f,o:tlClip(o),n:tlClip(n),src:e.src=='ai'?'ai':'m'};if(e.b)r.b=e.b;if(e.ai)r.ai=String(e.ai);if(e.undo)r.undo=1;
 S.thLog=Array.isArray(S.thLog)?S.thLog:[];S.thLog.push(r);return r}
// 停損往下調（放寬）：只看停損價，兩邊都是數字、新的比舊的低
function tlLoose(r){if(!r||r.f!='stop')return false;const o=parseFloat(r.o),n=parseFloat(r.n);return isFinite(o)&&isFinite(n)&&n<o}
function tlOf(S,id){return(S.thLog||[]).filter(r=>r.id==id)}
// 匯入批次編號是 'b' + 毫秒（36 進位），換回時間；不是這個格式就回傳空字串
function tlBatchAt(b){const m=/^b([0-9a-z]+)$/.exec(String(b||''));if(!m)return'';const ms=parseInt(m[1],36);if(!isFinite(ms)||ms<1.6e12||ms>4e12)return'';try{return new Date(ms).toISOString()}catch(e){return''}}
// 交易摘要（匯入紀錄用）：日期、代號、買賣、股數、價格
function tlTrBrief(x){if(!x)return'';const k={buy:'買',sell:'賣',div:'配息',stk:'配股'}[x.k]||x.k||'';return[x.dt,x.n,k,x.q!=null&&x.q!==''?x.q+' 股':'',x.px!=null&&x.px!==''?'@'+x.px:''].filter(Boolean).join(' ')}
// 舊資料搬家：S.imports 裡的批次（最多 20 批）補進 S.impLog，連同每個欄位的舊值，之後不會因為超過 20 批而消失
function tlMigrate(S){S.impLog=Array.isArray(S.impLog)?S.impLog:[];S.thLog=Array.isArray(S.thLog)?S.thLog:[];const have=new Set(S.impLog.map(x=>x.id));let add=0;
 for(const B of(S.imports||[]).slice().reverse()){if(!B||!B.id||have.has(B.id))continue;S.impLog.push(tlImpSum(S,B,1));have.add(B.id);add++}
 if(add)S.impLog.sort((a,b)=>String(b.at).localeCompare(String(a.at)));return add}
// 一批匯入的永久摘要；old=1 表示是改版前的批次，欄位修改只有舊值，存進 ch
function tlImpSum(S,B,old){const o={id:B.id,at:B.at||'',ai:B.ai||'',q:B.q||'',sum:B.sum||'',th:(B.th||[]).slice(),tr:(B.tr||[]).map(id=>tlTrBrief((S.trades||[]).find(x=>x.id==id))).filter(Boolean)};if(B.undone)o.undone=B.undone;
 if(old){const ch=[];for(const u of B.upd||[]){if(!TL_F[u.f])continue;ch.push({id:u.id,f:u.f,o:tlClip(tlVal(u.old)),...(u.nw!==undefined?{n:tlClip(tlVal(u.nw))}:{})})}if(ch.length)o.ch=ch}
 return o}
