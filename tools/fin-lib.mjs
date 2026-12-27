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
