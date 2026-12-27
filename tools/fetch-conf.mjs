// 台股法說會行事曆（全市場公開資料，不含任何個人持股）→ data/mkt/tw-conf.json
//   來源：證交所、櫃買中心的重大訊息（OpenAPI，一次只有一個發言日的公告），挑出召開／受邀參加法人說明會的公告，
//   解析日期、時間、主辦、地點，併進舊清單（排程漏跑一天也不會丟掉之前的），只留「還沒開的」和「過去 10 天」。
//   用途：晨報、App 提醒法說日期。為什麼要另存：重大訊息只在公告隔天看得到一次，法說通常是一週後才開。
// 2026-12-27 起同一次抓到的公告也存一份 → data/mkt/ann.json（全市場，只留代號、名稱、日期、時間、主旨；上市、上櫃各留最新的發言日）
//   用途：讀公告的工具自己連不上櫃買中心時的備援。說明全文不存。
// 用法：node tools/fetch-conf.mjs（MKT_DEBUG=1 印欄位與解析結果）
// 測試：node tools/test/conf-test.mjs（parseConf、mergeConf、annRow、mergeAnn）
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const URLS = [['上市', 'https://openapi.twse.com.tw/v1/opendata/t187ap04_L'], ['上櫃', 'https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O']];
const KEEP_PAST = 10;   // 開完之後再留幾天（法說的報導常晚幾天才有，留久一點方便回頭查；2026-12-22 由 7 天改）

// 欄位名稱兩家不一定一樣、還可能有空白（證交所「主旨 」），用多個名稱找
const ent = t => t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
const pick = (o, ...names) => { for (const [k, v] of Object.entries(o)) { const kk = k.replace(/\s/g, ''); if (names.some(n => kk === n || (n instanceof RegExp && n.test(kk)))) return ent(String(v ?? '')).trim() } return '' };
// 民國或西元日期 → YYYY-MM-DD（115/12/03、1151203、2026-12-03、20261203）
export function rocIso(v) {
  const s = String(v || '').trim(); let m = /(\d{2,4})\s*[\/\-.年]\s*(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})/.exec(s);
  if (!m) { const t = s.replace(/\D/g, ''); if (t.length === 7) m = [0, t.slice(0, 3), t.slice(3, 5), t.slice(5)]; else if (t.length === 8) m = [0, t.slice(0, 4), t.slice(4, 6), t.slice(6)]; else return '' }
  let y = +m[1]; if (y < 1911) y += 1911;
  const mm = +m[2], dd = +m[3]; if (!(mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31)) return '';
  return `${y}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}` }

// 發言日：櫃買的「Date」是出表日，排在「發言日期」前面，要先找中文欄名
const annDate = o => rocIso(pick(o, '發言日期') || pick(o, 'Date', 'AnnouncementDate')) || '';

const IS_CONF = /法人說明會|法說會|業績發表會|投資人說明會/;
const NOT_CONF = /股東會|股東常會|公開說明書|董事會/;   // 「法人說明會」以外常一起出現的字，只出現這些的不算
const NOT_ANN = /澄清|報導|媒體|新聞/;   // 澄清報導、回應新聞的公告不是法說
// 一則重大訊息 → 法說資料；不是法說就回 null
export function parseConf(o, mkt = '') {
  const subj = pick(o, '主旨', 'Subject', /^主旨/), body = pick(o, '說明', 'Description', /說明$/);
  const text = (subj + ' ' + body).replace(/\s+/g, ' ');
  if (!IS_CONF.test(text) || (NOT_CONF.test(subj) && !IS_CONF.test(subj))) return null;
  // 澄清媒體報導的公告：說明常引用「法說會」內容，不是開法說（12/9 一則澄清報導被當成當天的法說）
  if (NOT_ANN.test(subj)) return null;
  const c = pick(o, '公司代號', 'SecuritiesCompanyCode', 'CompanyCode'), n = pick(o, '公司名稱', 'CompanyName', '公司簡稱');
  if (!/^\d{4,6}[A-Z]?$/.test(c)) return null;
  const B = body.replace(/\s+/g, ' ');
  // 日期：說明裡「召開法人說明會之日期：115/12/03」最準；沒有就用事實發生日
  let d = '', m = /說明會之?日期\s*[:：]\s*([\d\/\-.年月日\s]{6,14})/.exec(B);
  if (m) d = rocIso(m[1]);
  // 主旨沒有法說字樣、說明裡也沒有寫法說日期的，只是順帶提到法說，不算
  if (!d && !IS_CONF.test(subj)) return null;
  if (!d) d = rocIso(pick(o, '事實發生日', 'FactDate', 'DateOfOccurrence'));
  if (!d) return null;
  let t = ''; m = /說明會之?時間\s*[:：]\s*(?:(上午|下午)\s*)?(\d{1,2})\s*(?:時(?:\s*(\d{1,2})\s*分)?|[:：]\s*(\d{2}))/.exec(B);
  if (m) { let h = +m[2]; if (m[1] === '下午' && h < 12) h += 12; if (h <= 23) t = `${String(h).padStart(2, '0')}:${String(+(m[3] || m[4] || 0)).padStart(2, '0')}` }
  m = /說明會之?地點\s*[:：]\s*(.+?)\s*(?:\d\s*[.、]|$)/.exec(B);
  const where = m ? m[1].replace(/[。，,]$/, '').slice(0, 40) : '';
  // 主辦：主旨「受邀參加元大證券舉辦…」；沒有「受邀」就是公司自己辦
  m = /受邀(?:參加|出席)?\s*(.+?)(?:所?舉辦|主辦|之|舉行|的|於)/.exec(subj) || /受邀(?:參加|出席)?\s*(.+?(?:證券|投顧|投信|金控|銀行|集團|Securities|Capital))/.exec(subj) || /受邀(?:參加|出席)?\s*(.+?)(?:所?舉辦|主辦|之|舉行)/.exec(B);
  let host = m ? m[1].replace(/^由/, '').trim().slice(0, 30) : /受邀/.test(text) ? '受邀' : '公司自辦';
  if (/說明會|法說|^本公司|^公司$/.test(host)) host = '受邀';   // 「受邀參加法人說明會」沒寫主辦
  const ann = annDate(o);
  const cancel = /取消|延期|暫停/.test(subj) && !/取消.*限制/.test(subj);
  const fix = /更正|補充|修正/.test(subj);
  return { c, n, mkt, d, t, host, where, ann, ...(cancel ? { cancel: 1 } : {}), ...(fix ? { fix: 1 } : {}) } }

// 併進舊清單：同公司同日期同時間視為同一場（新的蓋舊的）；更正公告蓋掉同公司同主辦或同日期的舊資料；取消的拿掉
export function mergeConf(old, add, today) {
  const L = (old || []).slice(), key = x => `${x.c}|${x.d}|${x.t}`;
  for (const x of add) {
    if (x.fix || x.cancel) for (let i = L.length - 1; i >= 0; i--) { const y = L[i]; if (y.c === x.c && y.d >= today && (y.d === x.d || (x.host && y.host === x.host))) L.splice(i, 1) }
    if (x.cancel) continue;
    const i = L.findIndex(y => key(y) === key(x)); const z = { ...x }; delete z.fix;
    if (i >= 0) L[i] = z; else L.push(z) }
  const from = new Date(Date.parse(today) - KEEP_PAST * 864e5).toISOString().slice(0, 10);
  return L.filter(x => x.d >= from).sort((a, b) => (a.d + a.t + a.c).localeCompare(b.d + b.t + b.c)) }

// 一則重大訊息 → [代號, 名稱, 發言日, 時間 HH:MM, 主旨]；代號或日期讀不到就回 null
export function annRow(o) {
  const c = pick(o, '公司代號', 'SecuritiesCompanyCode', 'CompanyCode'), d = annDate(o);
  if (!/^\d{4,6}[A-Z]?$/.test(c) || !d) return null;
  const t = pick(o, '發言時間').replace(/\D/g, ''), hm = t ? t.padStart(6, '0').slice(0, 4) : '';
  return [c, pick(o, '公司名稱', 'CompanyName', '公司簡稱'), d, hm ? `${hm.slice(0, 2)}:${hm.slice(2)}` : '', pick(o, '主旨', 'Subject', /^主旨/).replace(/\s+/g, ' ').slice(0, 160)] }
// 這次抓到的蓋掉那個市場的舊資料；沒抓到、一則都解析不到、或抓到的發言日比現有的舊，就留舊的
export function mergeAnn(old, mkt, rows) {
  const k = mkt === '上市' ? 'tse' : 'otc', L = rows.filter(Boolean).sort((a, b) => (a[2] + a[3] + a[0]).localeCompare(b[2] + b[3] + b[0]));
  if (!L.length) return old; const d = L[L.length - 1][2], o = old[k]; if (o && o.d > d) return old;
  return { ...old, [k]: { d, list: L } } }

async function main() {
  const OUT = 'data/mkt/tw-conf.json', DEBUG = process.env.MKT_DEBUG;
  const old = (() => { try { return JSON.parse(fs.readFileSync(OUT, 'utf8')) } catch (e) { return {} } })();
  const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10), add = [], bad = [];
  const ANN = 'data/mkt/ann.json', annOld = (() => { try { return JSON.parse(fs.readFileSync(ANN, 'utf8')) } catch (e) { return {} } })();
  let ann = { tse: annOld.tse, otc: annOld.otc };
  for (const [mkt, u] of URLS) {
    let j = null;
    for (let k = 0; k < 3 && !j; k++) {
      try { const r = await fetch(u, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (compatible; Loan-Investment-Calculator data bot)' }, signal: AbortSignal.timeout(60000) }); if (r.ok) j = await r.json(); else console.log(`  HTTP ${r.status} ${u}`) }
      catch (e) { console.log(`  失敗 ${u}：${e.message}`) }
      if (!j) await new Promise(r => setTimeout(r, 3000 * (k + 1))) }
    if (!Array.isArray(j)) { bad.push(mkt); console.log(`${mkt}重大訊息讀不到`); continue }
    if (DEBUG && j[0]) console.log(`${mkt}欄位：${Object.keys(j[0]).join('、')}`);
    const got = j.map(o => parseConf(o, mkt)).filter(Boolean);
    const days = [...new Set(j.map(annDate))].sort();
    console.log(`${mkt}重大訊息 ${j.length} 則（發言日期 ${days.join('、') || '—'}），法說 ${got.length} 則`);
    if (DEBUG) got.forEach(x => console.log(`  ${x.c} ${x.n} ${x.d} ${x.t} ${x.host}｜${x.where}${x.cancel ? '｜取消' : ''}${x.fix ? '｜更正' : ''}`));
    // 主旨有法說字樣、卻解析不出日期的印出來（格式改了要知道）
    const miss = j.filter(o => IS_CONF.test(pick(o, '主旨', 'Subject', /^主旨/)) && !parseConf(o, mkt));
    if (miss.length) console.log(`  ⚠️ ${miss.length} 則主旨有法說但解析不到日期：${miss.slice(0, 3).map(o => pick(o, '公司代號', 'SecuritiesCompanyCode')).join('、')}`);
    add.push(...got); ann = mergeAnn(ann, mkt, j.map(annRow)) }
  if (JSON.stringify(ann) !== JSON.stringify({ tse: annOld.tse, otc: annOld.otc })) {
    fs.mkdirSync('data/mkt', { recursive: true });
    fs.writeFileSync(ANN, JSON.stringify({ upd: new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 16).replace('T', ' '),
      note: '公開資料。重大訊息（證交所、櫃買中心 OpenAPI），上市 tse、上櫃 otc 各留最新的發言日 d；list 每則是［代號, 名稱, 發言日, 時間, 主旨］。', ...ann }) + '\n');
    console.log(`已寫入 ${ANN}：上市 ${ann.tse ? `${ann.tse.d} ${ann.tse.list.length} 則` : '—'}、上櫃 ${ann.otc ? `${ann.otc.d} ${ann.otc.list.length} 則` : '—'}`) }
  else console.log('重大訊息存檔沒有變');
  const list = mergeConf(old.list, add, today);
  const out = { upd: new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 16).replace('T', ' '), src: '證交所、櫃買中心重大訊息（OpenAPI）',
    note: '公開資料。台股法說會：c 代號、n 名稱、mkt 上市／上櫃、d 日期、t 時間、host 主辦（受邀參加的券商，或公司自辦）、where 地點、ann 公告日。只留還沒開的和過去 10 天；取消的會拿掉。', list };
  if (JSON.stringify(old.list || []) === JSON.stringify(list)) { console.log(`法說行事曆沒有變（${list.length} 場）`); return }
  fs.mkdirSync('data/mkt', { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out) + '\n');
  console.log(`已寫入 ${OUT}：${list.length} 場（今天以後 ${list.filter(x => x.d >= today).length} 場）${bad.length ? `；${bad.join('、')}讀不到，保留舊的` : ''}`) }

// 試抓（暫時）
async function probe() {
  const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; Loan-Investment-Calculator data bot)' };
  for (const [y, m, d] of [['115', '12', '24'], ['115', '12', '26'], ['115', '12', '25']]) for (const ty of ['all', 'otc']) {
    try { const r = await fetch('https://mopsov.twse.com.tw/mops/web/ajax_t05st02', { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: `encodeURIComponent=1&step=1&step00=0&firstin=1&off=1&TYPEK=${ty}&year=${y}&month=${m}&day=${d}`, signal: AbortSignal.timeout(60000) });
      const t = await r.text(); const tr = (t.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || []); console.log(`t05st02 ${y}/${m}/${d} ${ty}：HTTP ${r.status}，${t.length} 字，${tr.length} 列`); console.log('  ' + tr.slice(0, 4).map(x => x.replace(/<[^>]+>/g, '|').replace(/\s+/g, ' ').replace(/(\| ?)+/g, '|').slice(0, 260)).join('\n  ')); if (tr.length < 3) console.log('  ' + t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 400)) }
    catch (e) { console.log(`t05st02 失敗：${e.message}`) }
    await new Promise(r => setTimeout(r, 4000)) }
  try { const r = await fetch('https://mops.twse.com.tw/mops/api/t05st02', { method: 'POST', headers: { ...UA, 'Content-Type': 'application/json' }, body: JSON.stringify({ year: '115', month: '12', day: '24' }), signal: AbortSignal.timeout(60000) }); const t = await r.text(); console.log(`新站 t05st02：HTTP ${r.status}，${t.length} 字 ${t.slice(0, 700)}`) } catch (e) { console.log(`新站失敗：${e.message}`) }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) { await main(); if (process.env.MKT_DEBUG) await probe() }
