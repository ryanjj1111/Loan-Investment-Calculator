// 財報彙總表的小工具（fetch-checks.mjs 用；測試 tools/test/fin-lib-test.mjs）
//   為什麼要補抓：財報抓取在公布期限後幾天就標「抓完」，但金控的季報期限比較晚（第一季 5/30、第二季 8/31、第三季 11/29），
//   會永遠停在上一季（2026-12-25 發現 12 檔金控停在第二季）。改成抓完後檢查「去年同季有、今年這季沒有」的公司，還有缺就隔幾天再抓。

// 表頭對欄位：先找完全相同的，找不到再用規則找（保險業的表頭 2026 年起換過名稱）
export function colIx(th, alts) {
  for (const a of alts) { const i = typeof a === 'string' ? th.indexOf(a) : th.findIndex(h => a.test(h)); if (i >= 0) return i }
  return -1 }

// 這一季還缺哪些公司：去年同季綜合損益表有 EPS、現在還在交易，但這季這張表沒有資料的
//   用「去年同季」比：興櫃公司第一、三季本來就不用公布，不會被當成漏抓
const MAIN = { sb04: 2, sb05: 0, sb20: 0 };   // 每張表看哪一欄有沒有數字
export function finGap(FIN, kind, y, s, live) {
  const prev = FIN[(y - 1) + '-' + s], cur = (FIN[y + '-' + s] || {})[kind] || {}; if (!prev || !prev.sb04) return [];
  return Object.keys(prev.sb04).filter(c => live.has(c) && prev.sb04[c] && prev.sb04[c][2] != null && !(cur[c] && cur[c][MAIN[kind]] != null)).sort() }

// 要不要再抓：每 5 天一次，最多 6 次（蓋得到最晚的期限，也不會為了真的不再公布的公司一直抓）
const STEP = 5, MAX = 6;
export function gapDue(rec, today) {
  if (!rec) return true; if (rec.n >= MAX) return false;
  return (Date.parse(today) - Date.parse(rec.at)) / 864e5 >= STEP }

// 新抓到的併進舊的：新的一整列都是空的，不蓋掉原本有數字的
export function mergeFin(old, add) {
  const o = { ...old }; for (const c in add) if (!(o[c] && add[c].every(v => v == null))) o[c] = add[c]; return o }

// ---------- 配股、分割、減資後的每股數字（2026-12-29）
//   財報的 EPS 是「累計」數，單季要用相減的。公司配股後，之後公布的累計數用新股數算，之前公布的還是舊股數；
//   不先換成同一個股數就相減，單季 EPS 會變成很大的負數。以前是相減完才換算，順序反了。

// 各季財報的公布期限（金融保險業較晚）
export function finDue(y, s, fin) { y = +y + 1911; s = +s;
  return s === 1 ? `${y}-${fin ? '05-30' : '05-15'}` : s === 2 ? `${y}-${fin ? '08-31' : '08-14'}` : s === 3 ? `${y}-${fin ? '11-29' : '11-14'}` : `${y + 1}-03-31` }

// 每一季公布的數字，要乘多少才是最新的股數
//   reps：[{y, s, due 公布期限, cum 累計 EPS}] 由舊到新；evs：[[日期, 股數倍數 fs, 種類]]（fs＝舊股數 ÷ 新股數；種類 0 配股、變更面額，1 退還股款的減資，2 彌補虧損的減資）
//   K：配股、分割、彌補虧損的減資——公司會把以前的 EPS 一起改算，相減前就要換；C：退還股款的減資——不會改算，相減後再換
//   哪一季開始是新股數：公布期限在除權日之後超過 10 天的，算已經改（財報多半在期限前一週內公布，那時除權日還沒到的不會改）；
//   彌補虧損的減資，日期是恢復買賣那天，股數早一、兩週就換了，所以不用留 10 天。
//   不看營收成長去猜有沒有改：2025 年第二季很多公司有匯損，猜的多半是錯的（用證交所本益比反推核對過）
const DAY = 864e5, dd = (a, b) => (Date.parse(a) - Date.parse(b)) / DAY;
const firstNew = (reps, ok) => { const r = reps.findIndex(ok); return r < 0 ? reps.length : r };
export function epsBasis(reps, evs) { const K = reps.map(() => 1), C = reps.map(() => 1);
  for (const [d, fs, kind] of evs || []) { if (!(fs > 0) || Math.abs(fs - 1) < 1e-6) continue; const T = kind === 1 ? C : K, r = firstNew(reps, x => kind ? x.due >= d : dd(x.due, d) > 10); for (let i = 0; i < r; i++) T[i] *= fs }
  return { K, C } }

// 單季 EPS、近 4 季 EPS（都換成最新股數，沒有四捨五入）
export function quarterEps(reps, evs) { const { K, C } = epsBasis(reps, evs), at = (y, s) => reps.findIndex(x => x.y === y && x.s === s && x.cum != null);
  const q = reps.map((x, i) => { if (x.cum == null) return null; if (x.s === 1) return x.cum * K[i] * C[i]; const p = at(x.y, x.s - 1); return p < 0 ? null : (x.cum * K[i] - reps[p].cum * K[p]) * C[i] });
  let e4 = null; const l = reps.reduce((m, x, i) => x.cum != null ? i : m, -1);
  if (l >= 0) { const L = reps[l]; if (L.s === 4) e4 = L.cum * K[l] * C[l]; else {
    const last4 = q.slice(l - 3, l + 1), a = at(L.y - 1, 4), b = at(L.y - 1, L.s);
    if ((evs || []).length && l >= 3 && reps[l - 3].y === L.y - 1 && reps[l - 3].s === L.s + 1 && last4.every(v => v != null)) e4 = last4.reduce((x, y) => x + y, 0);
    else if (a >= 0 && b >= 0) e4 = (L.cum * K[l] + reps[a].cum * K[a] - reps[b].cum * K[b]) * C[l] } }
  return { q, e4, K, C } }

// ---------- 除權息、減資、變更面額的一列 → {f 價格係數, fs 股數倍數, cash 每股現金股利, need 要不要查明細}
//   證交所「減除股利參考價」是扣掉現金和股票股利、還沒扣現金增資的價格：只除權的可以直接算配股倍數；權息都有的要查明細才分得開
export function twseEx({ pr, rf, kd, xd, vv }) { const q = /權/.test(kd), x = /息/.test(kd);
  if (!q) return { f: rf / pr, fs: 1, cash: x ? vv : 0 };
  if (!x) return { f: rf / pr, fs: xd > 0 && xd < pr ? xd / pr : 1, cash: 0 };
  return { f: rf / pr, fs: null, cash: null, need: 1 } }
const numIn = s => { const m = String(s ?? '').replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null };
// 明細頁：每股現金股利、每千股無償配股
export function twseExDetail(j) { const F = (j && j.fields || []).map(String), a = j && Array.isArray(j.data) && j.data[0]; if (!a) return null;
  const at = re => { const i = F.findIndex(f => re.test(f)); return i < 0 ? null : numIn(a[i]) }, cash = at(/現金股利/), sh = at(/無償配股/); return cash == null || sh == null ? null : { cash, sh } }
// 減資：櫃買的明細有「每壹仟股換發新股票」「每股退還股款」；證交所的月表只有原因和參考價。
//   退還股款照面額 10 元退：參考價 ＝（收盤 − 10×減資比例）÷（1 − 減資比例），倒推出比例。面額不是 10 元（名稱有 *）或算不合理的，用價格係數代替
export function tpexCut(html) { const t = String(html ?? '').replace(/<[^>]+>|&nbsp;?/g, ' '), g = re => { const m = t.match(re); return m ? numIn(m[1]) : null }, n = g(/每壹仟股換發新股票[^\d]*([\d.,]+)/), c = g(/每股退還股款[^\d]*([\d.,]+)/);
  return n > 0 ? { fs: 1000 / n, ret: c > 0 } : null }
export function cashCutFs(pr, rf, name) { const r = (rf - pr) / (rf - 10); return !/\*/.test(name || '') && rf > 10 && pr > 10 && r > 0.005 && r < 0.9 ? 1 / (1 - r) : rf / pr }
export const shToFs = sh => 1 / (1 + (sh || 0) / 1000);
// 事件的第 5 欄：每股現金股利；權息都有但明細還沒查到的寫 '?'（網頁才不會當成沒有配息）；減資寫 'c'＝退還股款；沒有的不寫
export const evTail = o => o.kd === 'r' ? (o.ret ? 'c' : null) : o.cash > 0 ? +o.cash.toFixed(4) : o.need && o.cash == null ? '?' : null;
