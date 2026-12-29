// 台股現金股利發放日（全市場公開資料，不含任何個人持股）→ data/mkt/pay.json
//   ETF：證交所 e添富「收益分配」清單，一頁就有全部 ETF 的除息交易日、收益分配發放日（還沒除息的也有）。
//   個股：證交所、櫃買中心的重大訊息（OpenAPI，一次只有一個發言日），挑公司自己的除息公告，讀「除權(息)交易日」「現金股利發放日期」。
//   公告通常在除息前幾週，所以每天併進舊清單；同一檔、同一個除息日以後面的公告為準（改發放日會再公告一次）。
//   用途：App 自動記配息時帶入發放日（js/div-auto.js）。沒有查到的，App 會先估一個日期並標「待查」。
//   上櫃的 ETF（多半是債券 ETF）不一定在證交所的清單裡，查不到就是沒有。
// 用法：node tools/fetch-pay.mjs（MKT_DEBUG=1 印解析結果）
// 測試：node tools/test/pay-test.mjs（parseEtf、parseExDiv、mergePay）
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rocIso, pick, annDate } from './fetch-conf.mjs';

const ETF_URL = 'https://www.twse.com.tw/zh/ETFortune/dividendList';
const ANN = [['上市', 'https://openapi.twse.com.tw/v1/opendata/t187ap04_L'], ['上櫃', 'https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O']];
const KEEP = 400;      // 除息日幾天以前的不留（App 只往回看撥款日以後、一般不到一年）
const MAX_GAP = 150;   // 除息日到發放日最多差幾天；超過就當解析錯
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const okPay = (ex, pay) => !!ex && !!pay && days(ex, pay) >= 0 && days(ex, pay) <= MAX_GAP;

// 證交所 ETF 收益分配清單（HTML 表格）→ [{c, ex, pay}]。欄位用標題找，順序改了也讀得到；找不到標題回 null（網頁改版要知道）
export function parseEtf(html) {
  const text = s => s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const rows = [...String(html || '').matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m => [...m[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(x => text(x[1])));
  const h = rows.findIndex(r => r.some(x => /除息交易日/.test(x)) && r.some(x => /發放日/.test(x)));
  if (h < 0) return null;
  const ix = re => rows[h].findIndex(x => re.test(x)), ic = ix(/證券代號|^代號/), ie = ix(/除息交易日/), ip = ix(/發放日/);
  if (ic < 0) return null;
  const out = [];
  for (const r of rows.slice(h + 1)) {
    const c = String(r[ic] || '').toUpperCase(), ex = rocIso(r[ie]), pay = rocIso(r[ip]);
    if (/^00\d{2,4}[A-Z]?$/.test(c) && okPay(ex, pay)) out.push({ c, ex, pay }) }
  return out }

// 一則重大訊息 → {c, ex, pay}；不是「公司自己的除息公告」就回 null
//   寧可漏、不要錯：App 會把這裡的日期當成確定的，漏掉的只是標「待查」。
//   更正公告讀不出更正後的發放日：回 pay ''，把之前存的那筆拿掉（那個日期已經不對了）。
const DATE = '(?:民國|中華民國|西元)?\\s*(\\d{2,4}\\s*[\\/\\-.年]\\s*\\d{1,2}\\s*[\\/\\-.月]\\s*\\d{1,2}|\\d{7,8}(?!\\d))';
const EX = '除(?:權|息|[（(][權息][）)]|\\/|、)*\\s*交易日期?', PAYD = '(?:現金股利|現金股息|股息)(?:之)?發放日期?';
const NOT_OWN = /子公司|孫公司|轉投資|代.{0,60}公告/;   // 代別家公司公告的，不是這檔股票的股利
// 除息日、發放日都取第一個不是特別股的：制式欄位在前面，後面的「其他事項」可能提到前一次除息
const first = P => { const L = P.filter(m => !/特別股/.test(m[1])), m = L.find(m => /普通股/.test(m[1])) || L[0]; return m ? rocIso(m[2]) : '' };
const exOf = t => first([...t.matchAll(new RegExp('(.{0,8}?)' + EX + '\\s*[:：]\\s*' + DATE, 'g'))]);
const CHG = '(?:更正為|變更為|修正為|調整為|改為|改於|延至|延後至|提前至)';
function payIn(t) {
  // 「現金股利發放日原訂 A 更正為 B」：用 B
  const g = new RegExp('(?<!特別股)' + PAYD + '(?:(?!特別股|基準日|過戶|交易日)[^。；;]){0,40}?' + CHG + '\\s*[:：]?\\s*' + DATE).exec(t);
  if (g) return rocIso(g[1]);
  const d = first([...t.matchAll(new RegExp('(.{0,8}?)' + PAYD + '\\s*[:：]\\s*' + DATE, 'g'))]);
  if (d) return d;
  // 欄位寫「另行公告」「不適用」，日期寫在其他事項：一定要有「發放」的字樣，基準日、過戶日不算
  const m = new RegExp('(?<!特別股)' + PAYD + '(?:為|訂為|訂於|定於|於|預計為|預計於)\\s*' + DATE).exec(t)
    || new RegExp('(?<!特別股)現金股利(?:(?!基準日|過戶|交易日)[^。；;:：]){0,14}?於\\s*' + DATE + '日?(?:(?!基準日|過戶|交易日)[^。；;:：]){0,10}?(?:發放|匯款|匯撥|撥付|支付|入帳)').exec(t);
  return m ? rocIso(m[1]) : '' }
export function parseExDiv(o) {
  const subj = pick(o, '主旨', 'Subject', /^主旨/), body = pick(o, '說明', 'Description', /說明$/).replace(/\s+/g, ' ');
  const c = pick(o, '公司代號', 'SecuritiesCompanyCode', 'CompanyCode');
  // 主旨只寫特別股：除息日、發放日都是特別股的
  if (!/^\d{4}$/.test(c) || NOT_OWN.test(subj) || (/特別股/.test(subj) && !/普通股/.test(subj))) return null;
  const mk = [...body.matchAll(/(?:更正|變更|修正|調整)後/g)].pop(), m0 = /(?:更正|變更|修正|調整)前/.exec(body);
  if (mk && m0 && m0.index < mk.index) {
    // 更正前、更正後並列：只看最後一個「更正後」之後的；整段重寫的有欄位名稱，只改一個日期的看前面最近的欄位是不是發放日
    const seg = body.slice(mk.index + 3), pre = body.slice(0, mk.index), ex = exOf(seg) || exOf(pre); if (!ex) return null;
    let pay = payIn(seg);
    if (!pay) { const lab = [...pre.matchAll(new RegExp('(特別股)?(?:' + PAYD + '|' + EX + '|基準日|過戶日|停止過戶)', 'g'))].pop(), m = new RegExp('^\\s*(?:為|[:：])?\\s*' + DATE).exec(seg);
      if (lab && m && !lab[1] && new RegExp(PAYD).test(lab[0])) pay = rocIso(m[1]) }
    // 更正的是別的事（配息率、過戶日…）：欄位寫在「更正前」之前的照用；和更正前的日期一樣就是舊的，不用
    if (!pay) { const p0 = payIn(body.slice(0, m0.index)), was = [...body.slice(m0.index, mk.index).matchAll(new RegExp(DATE, 'g'))].map(x => rocIso(x[1])); if (p0 && !was.includes(p0)) pay = p0 }
    return okPay(ex, pay) ? { c, ex, pay } : { c, ex, pay: '' } }
  const ex = exOf(body), pay = payIn(body);
  return okPay(ex, pay) ? { c, ex, pay } : null }

// 併進舊清單：{代號: [[除息日, 發放日], …]}，同一個除息日後面的蓋前面的，只留 from 以後
export function mergePay(old, add, from) {
  const ev = {};
  for (const [c, L] of Object.entries(old || {})) for (const [ex, pay] of L) if (ex >= from) (ev[c] = ev[c] || {})[ex] = pay;
  for (const x of add) if (x.ex >= from) { if (x.pay) (ev[x.c] = ev[x.c] || {})[x.ex] = x.pay; else if (ev[x.c]) delete ev[x.c][x.ex] }
  const out = {}; for (const c of Object.keys(ev).sort()) if (Object.keys(ev[c]).length) out[c] = Object.keys(ev[c]).sort().map(ex => [ex, ev[c][ex]]);
  return out }

const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; Loan-Investment-Calculator data bot; +https://github.com/ryanjj1111/Loan-Investment-Calculator)' };
async function get(u, json) {
  for (let k = 0; k < 3; k++) {
    try { const r = await fetch(u, { headers: json ? { ...UA, Accept: 'application/json' } : UA, signal: AbortSignal.timeout(60000) }); if (r.ok) return json ? await r.json() : await r.text(); console.log(`  HTTP ${r.status} ${u}`) }
    catch (e) { console.log(`  失敗 ${u}：${e.message}`) }
    await new Promise(r => setTimeout(r, 3000 * (k + 1))) }
  return null }

async function main() {
  const OUT = 'data/mkt/pay.json', DEBUG = process.env.MKT_DEBUG;
  // 檔案壞掉就停下來：個股的發放日是一天一天累積的，不能被只有今天的資料蓋掉
  const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
  const now = new Date(Date.now() + 8 * 36e5), today = now.toISOString().slice(0, 10), from = new Date(Date.parse(today) - KEEP * 864e5).toISOString().slice(0, 10);
  const add = []; let bad = 0;
  const html = await get(ETF_URL), E = html == null ? null : parseEtf(html);
  if (!E || !E.length) { bad++; console.log(`::warning::${html == null ? 'ETF 收益分配讀不到' : 'ETF 收益分配讀到網頁但找不到表格，可能改版了'}`) }
  else { add.push(...E); console.log(`ETF 收益分配：${E.length} 筆、${new Set(E.map(x => x.c)).size} 檔`) }
  if (DEBUG && E) { console.log(`  0050：${E.filter(x => x.c === '0050').map(x => x.ex + '→' + x.pay).join('、') || '沒有'}`); console.log(`  最前面 5 筆：${E.slice(0, 5).map(x => `${x.c} ${x.ex}→${x.pay}`).join('、')}`) }
  for (const [mkt, u] of ANN) {
    const j = await get(u, 1); if (!Array.isArray(j)) { bad++; console.log(`::warning::發放日：${mkt}重大訊息讀不到`); continue }
    // 同一檔同一個除息日一天公告兩次（更正）：照發言時間排，後面的為準
    const L = j.slice().sort((a, b) => (annDate(a) + pick(a, '發言時間').padStart(6, '0')).localeCompare(annDate(b) + pick(b, '發言時間').padStart(6, '0'))), got = L.map(parseExDiv).filter(Boolean);
    add.push(...got);
    // 主旨像是自己的除息公告、卻讀不到日期的印出來（格式改了要知道）
    const miss = L.filter(o => { const s = pick(o, '主旨', 'Subject', /^主旨/); return /除(權|息|\(|（)/.test(s) && /基準日|交易日|發放日/.test(s) && !NOT_OWN.test(s) && !/特別股/.test(s) && !(parseExDiv(o) || {}).pay });
    console.log(`${mkt}重大訊息 ${j.length} 則（發言日期 ${[...new Set(j.map(annDate))].sort().join('、') || '—'}），除息公告讀到 ${got.filter(x => x.pay).length} 則${miss.length ? `；${miss.length} 則讀不到發放日` : ''}`);
    if (DEBUG) { got.forEach(x => console.log(`  ${x.c} ${x.ex}→${x.pay || '更正，發放日待查'}`)); miss.slice(0, 6).forEach(o => console.log(`  ？${pick(o, '公司代號', 'SecuritiesCompanyCode')} ${pick(o, '主旨', 'Subject', /^主旨/)}｜${pick(o, '說明', 'Description', /說明$/).replace(/\s+/g, ' ').slice(0, 500)}`)) } }
  const ev = mergePay(old.ev, add, from), n = Object.values(ev).reduce((a, L) => a + L.length, 0);
  if (JSON.stringify(ev) === JSON.stringify(old.ev || {})) console.log(`發放日沒有變（${n} 筆）`);
  else { fs.mkdirSync('data/mkt', { recursive: true });
    fs.writeFileSync(OUT, JSON.stringify({ upd: now.toISOString().slice(0, 16).replace('T', ' '), src: '證交所 ETF 收益分配；證交所、櫃買中心重大訊息（OpenAPI）', note: '公開資料。台股現金股利發放日：ev 是 {代號: [[除息日, 發放日], …]}，只留近 400 天；個股從 2026-12 底開始累積。', ev }).replace('"ev":{', '"ev":{\n').replace(/\]\],"/g, ']],\n"') + '\n');
    console.log(`已寫入 ${OUT}：${n} 筆、${Object.keys(ev).length} 檔`) }
  if (bad === 1 + ANN.length) process.exitCode = 1 }   // 三個來源都讀不到才算失敗

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) await main();
