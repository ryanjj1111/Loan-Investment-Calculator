// ⚡ 打一句話記交易（2026-12-24）
// 「賣 2330 100股 1500」「買 AAPL 3 200」→ 自己解析，不用 AI、不用網路。
// 一筆：打開原本的記交易表單並填好；好幾筆：先列預覽，再一次記下。券商 App 的成交明細（從截圖選取文字）也讀得懂。
// 上半部是純解析（不碰畫面、不碰 S，測試 tools/test/quick-test.mjs）；下半部接到台股、美股的表單。
// 原則：分不出來就問，不猜。金額、論點、出場規則、美股現金都走原本的 asTradeDo／usTxDo，這裡不重算。
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

// ---------- 純解析
// env：{stk:{代號:名稱}, names:{自訂名稱}, px:{台股代號:最近收盤}, us:{美股代號:最近收盤}, usNames:{代號:名稱},
//       held:[台股代號], heldUs:[美股代號], today, now:Date, hol:{tw:[],us:[]}}
const QT_ALIAS = { 蘋果: ['AAPL'], 輝達: ['NVDA'], 微軟: ['MSFT'], 特斯拉: ['TSLA'], 谷歌: ['GOOG', 'GOOGL'], GOOGLE: ['GOOG', 'GOOGL'], 亞馬遜: ['AMZN'], 臉書: ['META'], 博通: ['AVGO'], 超微: ['AMD'], 美光: ['MU'], 甲骨文: ['ORCL'], 網飛: ['NFLX'], 英特爾: ['INTC'], 高通: ['QCOM'], 艾司摩爾: ['ASML'], NVIDIA: ['NVDA'], APPLE: ['AAPL'], TESLA: ['TSLA'], MICROSOFT: ['MSFT'], AMAZON: ['AMZN'] };
const QT_STOP = new Set(['BUY', 'SELL', 'SOLD', 'BOUGHT', 'AT', 'USD', 'US', 'TWD', 'NTD', 'NT', 'TW', 'TT', 'SH', 'SHS', 'SHARE', 'SHARES', 'ETF', 'ADR', 'FEE']);
// 小寫時不當成代號的常見英文字（大寫照樣當代號）
const QT_LOW = new Set(['on', 'it', 'all', 'now', 'are', 'so', 'be', 'for', 'key', 'low', 'an', 'and', 'the', 'is', 'to', 'my', 'of', 'in']);
const qtZ = n => String(n).padStart(2, '0');
const qtYmd = (y, m, d) => { const t = new Date(Date.UTC(+y, +m - 1, +d)); return t.getUTCMonth() == +m - 1 && t.getUTCDate() == +d ? `${t.getUTCFullYear()}-${qtZ(+m)}-${qtZ(+d)}` : null };
const qtAdd = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10) };
const qtWd = d => new Date(d + 'T00:00:00Z').getUTCDay();
const qtOff = (env, mk, d) => { const w = qtWd(d); return w == 0 || w == 6 || !!(env.hol && (env.hol[mk] || []).includes(d)) };
const qtBack = (env, mk, d) => { for (let i = 0; i < 15 && qtOff(env, mk, d); i++) d = qtAdd(d, -1); return d };
// 沒寫日期時帶哪一天：台股＝今天（還沒開盤就上一個交易日）；美股＝最近一個已經開始交易的美東日期
function qtDefDay(env, mk) {
  if (mk != 'us') { const pre = env.now.getHours() < 9, d = qtBack(env, 'tw', pre ? qtAdd(env.today, -1) : env.today); return { d, note: d == env.today ? '' : `沒寫日期，先帶 ${qtMD(d)}（${qtOff(env, 'tw', env.today) ? '今天沒有開盤' : '今天還沒開盤'}）` } }
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(env.now).map(x => [x.type, x.value]));
  const ny = `${p.year}-${p.month}-${p.day}`, night = +p.hour % 24 < 4, d = qtBack(env, 'us', night ? qtAdd(ny, -1) : ny);
  return { d, note: night && !qtOff(env, 'us', ny) ? `沒寫日期，先帶美東 ${qtMD(d)}；夜間時段成交的請改 ${qtMD(ny)}` : '' };
}
const qtMD = d => String(d || '').slice(5).replace('-', '/');

// 名稱索引：去掉「*」「-KY」「-DR」也認得；長的先比
function qtIndex(env) {
  if (env._ix) return env._ix;
  const L = [], ex = new Set(Object.values(env.stk)), add = (n, c, mk) => { n = String(n || '').normalize('NFKC').toUpperCase().trim(); if (n.length > 1) L.push([n, c, mk]) };
  for (const c in env.stk) { const n = env.stk[c], b = n.replace(/\*$/, '').replace(/-(KY|DR)$/i, ''); add(n, c, 'tw'); if (b != n && !ex.has(b)) add(b, c, 'tw') }
  for (const c in env.names || {}) add(env.names[c], c, 'tw');
  for (const c in env.usNames || {}) add(env.usNames[c], c, 'us');
  for (const n in QT_ALIAS) { const A = QT_ALIAS[n], h = A.filter(c => (env.heldUs || []).includes(c)); if (!ex.has(n)) add(n, A.length == 1 ? A[0] : h.length == 1 ? h[0] : A.join('/'), 'us') }
  return env._ix = L.sort((a, b) => b[0].length - a[0].length);
}
const QT_WORDS = /要不要|可不可以|理由失效|調整部位|超過期限|照計畫|成交價|手續費|賣一半|賣出|買進|買入|買回|加碼|減碼|減持|建倉|進場|出場|出清|清倉|全部|全賣|停利|停損|逢低|今天|今日|昨天|昨日|昨晚|前天|今早|剛剛|剛才|早上|下午|晚上|盤中|開盤|收盤|成交|單價|均價|市價|價格|股價|價|被動|主動|長期持有|自己選股|零股|美元|美金|台幣|股票|台股|美股|股數|單位|一半|然後|還有|以及|幫我|記錄|紀錄|記下|已經|買|賣|砍|共|在|用|以|了|我|的|和|跟|又|再|各|元|塊|股|張|記/g;
// 找出一段文字裡是哪一檔；回傳 {hits:[{i,mk,c,ask?,part?}], t:把找到的字換成空白}
function qtFind(t, env) {
  const hits = []; let m = t.toUpperCase(); const blank = (i, n) => { m = m.slice(0, i) + ' '.repeat(n) + m.slice(i + n) };
  const isUs = c => env.us[c] != null || (env.heldUs || []).includes(c);
  for (const [n, c, mk] of qtIndex(env)) for (let i; (i = m.indexOf(n)) >= 0;) {
    // 英文名稱要是完整的一個字（避免 M31 對到別的字中間）
    if (/^[A-Z]/.test(n) && /[A-Z0-9]/.test(m[i - 1] || ' ') || /[A-Z]$/.test(n) && /[A-Z0-9]/.test(m[i + n.length] || ' ')) break;
    // 台股名稱剛好也是美股代號：持有哪一個就用哪一個，都沒有就問
    const two = mk == 'tw' && env.us[n] != null && !(env.held || []).includes(c); if (two && (env.heldUs || []).includes(n)) { hits.push({ i, mk: 'us', c: n }); blank(i, n.length); continue }
    if (two) hits.push({ i, mk, c: '', ask: [c, n], part: n }); else if (c.includes('/')) hits.push({ i, mk, c: '', ask: c.split('/') }); else hits.push({ i, mk, c, n }); blank(i, n.length);
  }
  // 美股代號：大寫一定算；小寫要在名單裡、至少兩個字母、不是常見英文字
  const re = /(?<![A-Za-z0-9])([A-Za-z]{1,5}(?:[.\-][A-Za-z])?)(?![A-Za-z0-9])/g; let x; const raw = t; const mk0 = m;
  while ((x = re.exec(raw))) {
    if (mk0.slice(x.index, x.index + x[1].length) != x[1].toUpperCase()) continue;
    const u = x[1].toUpperCase().replace('-', '.'), up = x[1] == x[1].toUpperCase(); if (QT_STOP.has(u)) continue;
    if (isUs(u) && (up || x[1].length > 1 && !QT_LOW.has(x[1])) || up && u.length > 1) { hits.push({ i: x.index, mk: 'us', c: u, unk: !isUs(u) }); blank(x.index, x[1].length) }
  }
  // 台股代號：同一檔已經用名稱找到就只是重複；沒有名稱時才拿第一個像代號的數字（後面的可能是價格）
  const cs = [...m.matchAll(/(?<![\d.,\/@$§\-])(\d{4,6}[A-Z]?)(?![\d.,\/A-Z]|\s*(?:股|張|元|塊))/g)].filter(y => env.stk[y[1]] || env.px[y[1]] != null);
  for (const y of cs) if (hits.some(h => h.c == y[1])) blank(y.index, y[1].length);
  if (!hits.length && cs.length) { const h = cs.find(y => (env.held || []).includes(y[1])) || cs[0]; hits.push({ i: h.index, mk: 'tw', c: h[1] }); blank(h.index, h[1].length) }
  // 只打一部分名稱：持股裡剛好一檔就用它，不然列出來選
  if (!hits.length) for (const w of m.replace(QT_WORDS, s => ' '.repeat(s.length)).matchAll(/[\u4e00-\u9fff]{2,}|[A-Z][A-Z\-]{2,}/g)) {
    const C = [...new Set(qtIndex(env).filter(z => z[0].includes(w[0])).map(z => z[1]))]; if (!C.length) continue;
    const H = C.filter(c => (env.held || []).includes(c) || (env.heldUs || []).includes(c)), P = C.filter(c => String(env.stk[c] || '').startsWith(w[0]) && !/^00/.test(c)), one = H.length == 1 ? H[0] : C.length == 1 ? C[0] : P.length == 1 ? P[0] : '';
    hits.push(one ? { i: w.index, mk: env.stk[one] ? 'tw' : 'us', c: one, part: w[0] } : { i: w.index, mk: 'tw', c: '', ask: (P.length ? P : C).slice(0, 8), part: w[0] }); blank(w.index, w[0].length); break;
  }
  return { hits: hits.sort((a, b) => a.i - b.i), t: m };
}
// 日期：找到就從文字拿掉。回傳 {t, dt, w:寫的字}
function qtDate(t, env) {
  let dt = null, w = ''; const cut = (re, f) => { if (dt) return; const m = re.exec(t); if (!m) return; const d = f(m); if (d) { dt = d; w = m[0].trim(); t = t.slice(0, m.index) + ' '.repeat(m[0].length) + t.slice(m.index + m[0].length) } };
  const yy = (m, d) => { let y = +env.today.slice(0, 4), r = qtYmd(y, m, d); if (r && r > env.today) r = qtYmd(y - 1, m, d); return r };
  cut(/(?<!\d)(\d{4})\s*[-\/.年]\s*(\d{1,2})\s*[-\/.月]\s*(\d{1,2})(?!\d)\s*日?/, m => qtYmd(m[1], m[2], m[3]));
  cut(/(?<![\d\/])(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?![\d\/])/, m => qtYmd(m[3].length == 2 ? '20' + m[3] : m[3], m[1], m[2]));
  cut(/(?<![\d\/])(\d{1,2})\s*(?:\/|月)\s*(\d{1,2})(?![\d\/])\s*日?/, m => yy(m[1], m[2]));
  cut(/昨天|昨日|昨晚/, () => qtAdd(env.today, -1)); cut(/前天/, () => qtAdd(env.today, -2));
  cut(/(上)?(?:週|周|星期|禮拜)([一二三四五六])/, m => { const k = '日一二三四五六'.indexOf(m[2]), n = (qtWd(env.today) - k + 7) % 7; if (!m[1]) return qtAdd(env.today, -n); const mon = qtAdd(env.today, -((qtWd(env.today) + 6) % 7)); return qtAdd(mon, k - 1 - 7) });
  return { t, dt, w };
}
const QT_CN = { 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 半: 0.5 };
function qtSide(t) {
  const b = /買|\b(?:buy|bought)\b/i.test(t), s = /賣|\b(?:sell|sold)\b/i.test(t); if (b != s) return b ? 'buy' : 'sell'; if (b) return null;
  const b2 = /加碼|建倉|進場/.test(t), s2 = /減碼|減持|出清|清倉|出場|停利|停損|砍/.test(t); return b2 != s2 ? (b2 ? 'buy' : 'sell') : null;
}
function qtReason(t, k) {
  if (k == 'sell') return /停利/.test(t) ? 'tp' : /停損|砍/.test(t) ? 'sl' : /理由失效/.test(t) ? 'inv' : /超過期限/.test(t) ? 'to' : /減碼|減持|調整部位/.test(t) ? 'adj' : '';
  return /照計畫/.test(t) ? 'plan' : /逢低/.test(t) ? 'dip' : /建倉/.test(t) ? 'new' : '';
}
// 沒寫單位的兩個數字：哪個是股數、哪個是價格。只有一種說得通才回傳，不然兩種都列出來給人選
function qtPair(a, b, last, mk) {
  const tol = mk == 'us' ? 0.25 : 0.2, int = v => Number.isInteger(v), ok = (q, p) => (mk == 'us' || int(q)) && last > 0 && Math.abs(p / last - 1) <= tol;
  const x = ok(a, b), y = ok(b, a); if (x != y) return x ? { q: a, px: b } : { q: b, px: a };
  if (!x && !(last > 0) && int(a) != int(b)) return int(a) ? { q: a, px: b } : { q: b, px: a };
  const alt = [{ q: a, px: b }, { q: b, px: a }].filter(o => mk == 'us' || int(o.q)); return alt.length == 1 ? alt[0] : { alt };
}
// 一筆的文字 → 一筆交易；inh＝同一句前面寫過的買賣、日期
function qtRow(src, env, inh) {
  const r = { src: src.trim(), mk: 'tw', c: '', k: null, q: null, px: null, dt: '', fee: null, rs: '', ac: '', err: [], warn: [], info: [] };
  const D = qtDate(src, env); let t = D.t;
  const F = qtFind(t, env), h = F.hits[0]; t = F.t;
  if (h) { r.mk = h.mk; r.c = h.c; if (h.ask) r.ask = h.ask; if (h.part && h.c) r.info.push(`「${h.part}」對到 ${h.c} ${env.stk[h.c] || ''}，不對請改代號`); if (h.unk) r.warn.push(`${h.c} 不在 App 的美股清單，確認代號沒打錯`) }
  else if (/美股|美元|美金|USD/i.test(t)) r.mk = 'us';
  if (/配息|股利|除息/.test(t)) { r.k = 'div'; r.warn.push(r.mk == 'us' ? '美股的股利用「💵 記現金」' : '配息要填除息日和發放日，請在表單補上') }
  if (/\d\s*口|期貨|微台|小台|大台/.test(t)) r.err.push('期貨請到「📈 期貨」記');
  if (/要不要|可不可以|該不該|嗎|[?？]|想買|想賣/.test(t)) r.warn.push('這看起來像問題，不是成交紀錄；要討論請用「🤖 AI 討論」');
  if (!r.k) r.k = qtSide(t) || (inh && inh.k) || null; if (r.k == 'buy' || r.k == 'sell') r.rs = qtReason(t, r.k);
  if (/被動|長期持有|存股/.test(t)) r.ac = 'p'; else if (/主動|自己選股/.test(t)) r.ac = 'a';
  // 不是股數也不是價格的數字先拿掉
  t = t.replace(/手續費\s*:?\s*[$§]?\s*(\d+(?:\.\d+)?)\s*(?:元|塊|美元)?/, (m, v) => { r.fee = +v; return ' ' }).replace(/第\s*[\d一二三四五]+\s*批|\d+(?:\.\d+)?\s*%|(?<![A-Z0-9])[ST]\d{2,3}(?!\d)/g, ' ');
  const fr = r.k == 'sell' && (/一半/.test(t) ? '一半' : ''); if (/全部|全賣|出清|清倉/.test(t) && r.k == 'sell') r.all = 1; if (fr) r.half = 1;
  t = t.replace(/([一二兩三四五六七八九十半])\s*張/g, (m, c) => ' ' + QT_CN[c] + '張');
  const Q = [], P = [], B = [];
  for (const m of t.matchAll(/(@|NT\$|US\$|[$§]|成交價|單價|均價|價格|股價|價|USD)?\s*:?\s*(?<![\d.])(\d+(?:\.\d+)?)\s*(股|張|零股|美元|美金|元|塊|USD|SHARES?|SHS?)?/gi)) {
    const v = +m[2], u = (m[3] || '').toUpperCase(); if (!(v > 0)) continue;
    if (u == '張') { if (r.mk == 'us') r.err.push('美股沒有「張」，請寫股數'); Q.push(v * 1000) } else if (/股|^SH/.test(u)) Q.push(v); else if (m[1] || u) P.push(v); else B.push(v);
  }
  const L = r.mk == 'us' ? env.us[r.c] : env.px[r.c];
  if (Q.length > 1 || P.length > 1 || Q.length + P.length + B.length > 2) r.err.push('數字太多，分不出股數和價格；一行寫一筆，例如「賣 2330 100股 1500」');
  else {
    if (Q.length) r.q = Q[0]; if (P.length) r.px = P[0];
    if (B.length == 1) { if (r.q != null) r.px = B[0]; else if (r.px != null) r.q = B[0]; else if ((r.all || r.half) || L > 0 && Math.abs(B[0] / L - 1) <= 0.25) r.px = B[0]; else r.q = B[0] }
    else if (B.length == 2) Object.assign(r, qtPair(B[0], B[1], L, r.mk));
  }
  // 打的名稱剛好是一家公司的全名，但也是別家的開頭（例：聯發／聯發科）：持有的是別檔，或價格明顯是別檔，就問
  if (h && h.c && h.mk == 'tw' && h.n && !(env.held || []).includes(h.c)) {
    const O = Object.keys(env.stk).filter(c => c != h.c && !/^00/.test(c) && env.stk[c].toUpperCase().startsWith(h.n)), far = (c, d) => { const l = env.px[c]; return l > 0 && r.px != null ? Math.abs(r.px / l - 1) > d : null };
    const W = O.filter(c => (env.held || []).includes(c) || far(h.c, 0.2) !== false && far(c, 0.2) === false); if (W.length) { r.c = ''; r.part = h.n; r.ask = [h.c].concat(W).slice(0, 8) }
  }
  if (r.q != null && r.mk == 'tw' && !Number.isInteger(r.q)) { r.err.push('台股股數要是整數'); }
  qtDay(r, env, D.dt || (inh && inh.dt) || null, D.dt ? D.w : ''); return r;
}
// 日期：寫了就用寫的（美股寫「昨天」遇到週末退到上一個交易日），沒寫用預設
function qtDay(r, env, dt, w) {
  if (!dt) { const D = qtDefDay(env, r.mk); r.dt = D.d; if (D.note) r.info.push(D.note); return }
  r.dt = dt; if (/昨|前天/.test(w) && qtOff(env, r.mk, dt)) { r.dt = qtBack(env, r.mk, dt); r.info.push(`${qtMD(dt)} 沒有開盤，先帶 ${qtMD(r.dt)}`) }
  else if (qtOff(env, r.mk, dt)) r.warn.push(`${qtMD(dt)} 沒有開盤，確認日期`);
  if (r.dt > env.today) r.err.push('日期不能是未來');
}
// 券商 App 的成交明細（英文介面，一筆一頁）：標籤和值可能在同一行、下一行，或值跑到標籤前面；照出現順序一一對應，再用「股數 × 價格 ＝ 金額」核對
const QT_LB = [['dt', /^(?:transaction|trade)\s*date/i], ['sd', /^settle(?:ment)?\s*date/i], ['x', /^security\s*#?/i], ['x', /^cusip\s*#?/i], ['k', /^action(?:\s*\/\s*type)?/i], ['q', /^(?:quantity|shares)/i], ['px', /^price/i], ['amt', /^principal/i], ['f', /^commissions?/i], ['f', /^(?:industry\s*)?fees?(?:\s*&\s*comm)?/i], ['tot', /^(?:total|amount)/i]];
const qtIsSlip = t => /quantity|shares/i.test(t) && /price/i.test(t) && /action|transaction\s*date/i.test(t);
const QT_VAL = s => /^[-−–+]?[$§]{0,2}[\d,]+(?:\.\d+)?$/.test(s) || /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s) || /^(?=.*\d)[0-9A-Z]{9}$/.test(s) || /^(?:buy|sell|bought|sold)$/i.test(s);
function qtSlip(txt, env) {
  // 有的手機複製出來是一整行：在每個標籤前面換行；連在一起的值再拆開
  txt = txt.replace(/[ \t]+(?=(?:Transaction (?:Date|Details)|Settlement Date|Security ?#|Cusip ?#|Action\/Type|Quantity|Price|Principal|Commission|Industry Fee|Total)(?![a-z]))/g, '\n').replace(/(\d)[ \t]+(?=[A-Z]{1,5}(?:[.\-][A-Z])? [A-Z]{2})/g, '$1\n');
  const L = txt.split(/\n/).map(s => s.normalize('NFKC').trim()).filter(Boolean), out = []; let cur = null;
  const tick = s => /^[A-Z]{1,5}(?:[.\-][A-Z])?$/.test(s) && !QT_STOP.has(s) ? s.replace('-', '.') : '';
  L.forEach((s0, i) => {
    // 「代號 公司名」在同一行：下一行就是 Transaction Details 才算
    const f = s0.split(' ')[0], s = !tick(s0) && tick(f) && env.us[tick(f)] != null && /^transaction details/i.test(L[i + 1] || '') ? f : s0;
    if (cur && !cur.lb.length && tick(s) && env.us[cur.c] == null && env.us[tick(s)] != null) { cur.c = tick(s); return }   // 前面先讀到別的大寫字
    if (tick(s) && (!cur || cur.lb.length)) { cur = { c: tick(s), lb: [], v: [], src: [] }; out.push(cur) }
    if (!cur) { cur = { c: '', lb: [], v: [], src: [] }; out.push(cur) }
    cur.src.push(s); const h = QT_LB.find(z => z[1].test(s));
    if (h) { cur.lb.push(h[0]); const rest = s.replace(h[1], '').replace(/^[\s:#]+/, ''); if (rest) { const W = rest.split(/\s+/); if (W.length > 1 && W.every(QT_VAL)) cur.v.push(...W); else cur.v.push(rest) } return }
    const W = s.replace(/^([-−–+])\s+/, '$1').split(/\s+/); if (W.every(QT_VAL)) cur.v.push(...W); else if (/^(?:buy|sell)\b/i.test(s) || cur.lb.includes('k') && cur.v.length && /dividend|reinvest|interest|transfer/i.test(s)) cur.v.push(s);
  });
  return out.filter(o => o.lb.length).map(o => {
    const r = { src: o.src.join(' ').slice(0, 80), mk: 'us', c: o.c, k: null, q: null, px: null, dt: '', fee: null, rs: '', ac: '', slip: 1, err: [], warn: [], info: [] }, V = {}, n = s => { const x = +String(s).replace(/[^\d.]/g, ''); return isFinite(x) ? x : null };
    if (o.lb.length != o.v.length) r.err.push('明細不完整，請重新選取整頁文字，或自己補');
    o.lb.forEach((k, i) => { if (o.v[i] == null) return; if (k == 'f') V.f = (V.f || 0) + (n(o.v[i]) || 0); else if (V[k] == null) V[k] = o.v[i] });
    if (o.lb.length == o.v.length) {
      r.k = qtSide(V.k || ''); if (/reinvest|dividend/i.test(V.k || '')) { r.k = null; r.err.push('這是股利，請用「💵 記現金」') }
      r.q = V.q != null ? n(V.q) : null; r.px = V.px != null ? n(V.px) : null; if (V.f > 0) r.fee = Math.round(V.f * 100) / 100;
      const amt = V.amt != null ? n(V.amt) : null; if (amt && r.q && r.px) { if (Math.abs(r.q * r.px - amt) <= Math.max(0.02, r.q * 0.006)) r.info.push(`股數 × 價格和券商的金額 ${amt.toLocaleString('en-US', { minimumFractionDigits: 2 })} 對得上`); else r.warn.push(`股數 × 價格是 ${(r.q * r.px).toFixed(2)}，券商寫 ${amt}：可能認錯字，請核對`) }
    }
    const m = /(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(V.dt || ''); qtDay(r, env, m ? qtYmd(m[3].length == 2 ? '20' + m[3] : m[3], m[1], m[2]) : null, '');
    if (r.c && env.us[r.c] == null && !(env.heldUs || []).includes(r.c)) r.warn.push(`${r.c} 不在 App 的美股清單，確認代號沒認錯`);
    return r;
  });
}
// 整段文字 → [交易]
function qtParse(txt, env) {
  txt = String(txt || ''); if (!txt.trim()) return [];
  if (qtIsSlip(txt)) return qtSlip(txt, env).map(r => qtCheck(r, env));
  // 換行、分號、句號＝新的一段；逗號、頓號＝同一句（買賣、日期沿用前面寫的）；1,360 的逗號不算
  const P = []; for (const ln of txt.split(/[\n；。]|;\s/)) {
    const s = ln.replace(/^\s*(?:[\u2460-\u2473]|\d{1,2}[.)、]\s)\s*/, '').replace(/[，、]/g, '\u0001').normalize('NFKC').replace(/(?<![\d.])(\d{1,3}(?:,\d{3})+)(?![\d])/g, m => m.replace(/,/g, '')).replace(/,/g, '\u0001').replace(/(?<![A-Za-z])[×*xX](?=\s*\d)/g, ' ');
    s.split('\u0001').forEach((t, i) => { if (t.trim()) P.push({ t, soft: i > 0 }) });
  }
  // 同一小段有兩檔（買 AAA 3 200 BBB 1 100）：從每一檔的位置切開
  const Z = []; for (const p of P) { const H = qtFind(qtDate(p.t, env).t, env).hits.filter((h, i, A) => A.findIndex(z => z.c && z.c == h.c) == i || !h.c); if (H.length < 2) { Z.push(Object.assign(p, { id: H.length })); continue } const cut = [0].concat(H.slice(1).map(h => h.i)); cut.forEach((i, j) => Z.push({ t: p.t.slice(i, cut[j + 1]), soft: j > 0 || p.soft, id: 1 })) }
  const G = []; let head = null, pre = '';
  for (const p of Z) {
    const last = G[G.length - 1];
    if (p.id) { G.push({ t: pre + p.t, soft: p.soft }); pre = '' }
    else if (last && (p.soft || /\d|買|賣/.test(p.t))) last.t += ' ' + p.t;
    else if (!last) { const D = qtDate(p.t, env); if (D.dt && !/\d/.test(D.t) && !qtSide(D.t) && !p.soft) head = D.dt; else pre += p.t + ' ' }
  }
  if (!G.length) { if (!pre.trim() || !/\d/.test(pre)) return []; G.push({ t: pre }) }
  const R = []; let inh = null; for (const g of G) { const r = qtRow(g.t, env, g.soft ? inh : { dt: head }); R.push(r); const D = qtDate(g.t, env); inh = { k: r.k, dt: D.dt || (g.soft && inh ? inh.dt : head) } }
  return R.map(r => qtCheck(r, env));
}
// 還缺什麼：k 買賣、c 代號、q 股數、px 價格
function qtCheck(r, env) {
  r.need = []; if (!r.c) r.need.push('c'); if (!r.k) r.need.push('k'); if (r.alt) r.need.push('alt'); else { if (r.q == null && !r.all && !r.half) r.need.push('q'); if (r.px == null) r.need.push('px') }
  const L = r.mk == 'us' ? env.us[r.c] : env.px[r.c]; r.warn = r.warn.filter(w => !/最近收盤/.test(w));
  if (r.px != null && L > 0 && Math.abs(r.px / L - 1) > (r.mk == 'us' ? 0.25 : 0.2)) r.warn.push(`價格 ${r.px} 和最近收盤 ${L} 差很多，確認沒有打錯`);
  return r;
}

// ---------- 接到畫面
let QT = { txt: '', rows: null, msg: '', src: null };
const qtHeld = (mk, c) => mk == 'us' ? (typeof usOn == 'function' && usOn(S) ? (S.us.accts || []).map(a => ({ id: a.id, name: a.name || a.id, q: (usClean(a.items).find(x => x.n == c) || {}).q || 0 })).filter(a => a.q > 0) : []) : holdings(S).filter(h => cU(h.n) == c && h.q > 0).map(h => ({ id: h.ac, q: h.q }));
function qtEnv() {
  const px = {}; if (typeof PXL != 'undefined') for (const c in PXL) if (PXL[c] && PXL[c].v > 0) px[c] = PXL[c].v; for (const c in S.px || {}) if (px[c] == null && num(S.px[c]) > 0) px[c] = num(S.px[c]);
  const u = typeof usOn == 'function' && usOn(S), us = Object.assign({}, typeof USDT != 'undefined' && USDT.px && USDT.px.px || {}), un = {}, hu = u ? [...new Set(S.us.accts.flatMap(a => usClean(a.items).map(x => x.n)))] : [];
  if (u) { for (const n of hu) if (us[n] == null) { const p = usPx(S.us, n, usAu()); us[n] = p ? p.v : null; if (us[n] == null) delete us[n] } for (const n in S.us.attr || {}) if (S.us.attr[n] && S.us.attr[n].name) un[n] = S.us.attr[n].name }
  return { stk: STK, names: S.names || {}, px, us, usNames: un, held: [...new Set(holdings(S).filter(h => h.q > 0).map(h => cU(h.n)))], heldUs: hu, today: TODAY, now: new Date(), hol: typeof HOL != 'undefined' && HOL ? { tw: HOL.tw || [], us: HOL.us || [] } : null };
}
const QT_TIP = '自己看得懂，不用 AI、不用網路。\n・台股、美股都可以：買 0050 1張 100、賣 2330 100股 1500、買 AAPL 3 200。\n・沒寫單位時，用最近收盤價分辨哪個是價格；分不出來會問你。\n・可以加日期（昨天、12/23）、依據（停利、停損、減碼、逢低加碼）、「出清」「賣一半」、手續費 1。\n・好幾筆：一行一筆，會先列出來讓你核對，再一次記下。\n・美股成交明細：在截圖上長按選取文字，整頁複製貼上。';
function qtBox(mk) {
  return `<div class=qt id=qtB><div class=qtr><textarea id=qtT rows=1 placeholder="${mk == 'us' ? '打一句話：買 AAPL 3 200' : '打一句話：賣 2330 100股 1500'}" oninput="qtIn(this)" onkeydown="if(event.key=='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();qtGo()}">${esc(QT.txt)}</textarea><button class=pri onclick="qtGo()">帶入</button></div>
  <div class=h>台股、美股都可以，一行一筆可以一次貼好幾筆 ${tipI(QT_TIP, '打一句話記交易')}</div><div id=qtM>${QT.msg}</div></div>`;
}
window.qtIn = el => { QT.txt = el.value; qtHide(0); el.style.height = 'auto'; el.style.height = Math.min(180, el.scrollHeight + 2) + 'px' };
// 還在問的時候先把下面的表單收起來，免得存到上一次帶入的內容
const qtHide = on => { const e = $('qtB'); if (e) e.classList.toggle('ask', !!on) };
const qtMsg = h => { QT.msg = h; const e = $('qtM'); if (e) e.innerHTML = h };
const qtNotes = r => (r.fail ? [r.fail] : []).concat(r.err).map(s => `<div class=bad>❌ ${esc(s)}</div>`).join('') + r.warn.map(s => `<div class=wn>⚠️ ${esc(s)}</div>`).join('') + r.info.map(s => `<div class=h>ℹ️ ${esc(s)}</div>`).join('');
const qtN = v => (+v).toLocaleString('en-US', { maximumFractionDigits: 6 });
const qtName = r => r.mk == 'us' ? r.c : `${r.c} ${nameOf(r.c)}`;
// 代號定了以後：帶入部位／帳戶、「出清」「賣一半」換成股數、和持股核對、找重複
function qtFit(r) {
  delete r.fail;
  r.warn = r.warn.filter(w => !w.startsWith('App ')); r.dup = 0; if (!r.c) return qtCheck(r, qtEnv()); const H = qtHeld(r.mk, r.c);
  if (r.mk == 'us') {
    const A = typeof usOn == 'function' && usOn(S) ? S.us.accts : []; if (!A.length) { if (!r.err.some(e => /美股帳戶/.test(e))) r.err.push('還沒有美股帳戶，先到「美股」新增'); return qtCheck(r, qtEnv()) }
    if (!A.some(a => a.id == r.acct) || r.k == 'sell' && !H.some(h => h.id == r.acct)) {
      const lg = (S.us.tx || []).filter(x => x.acct && (r.k != 'sell' || H.some(h => h.id == x.acct))), byN = A.filter(a => a.name && r.src.includes(a.name)), L = r.k == 'sell' ? H.map(h => h.id) : A.map(a => a.id);
      r.acct = (byN.find(a => L.includes(a.id)) || {}).id || (H.length == 1 ? H[0].id : (lg.find(x => x.n == r.c) || {}).acct || (H.sort((a, b) => b.q - a.q)[0] || {}).id || (lg[0] || {}).acct || L[0] || ''); r.acAsk = L.length > 1 && !byN.length;
    }
  } else if (!r.ac) { const h = H.find(x => x.id == 'a') || H[0]; r.ac = h ? h.id : /^00/.test(r.c) ? 'p' : 'a' }
  const h = H.find(x => x.id == (r.mk == 'us' ? r.acct : r.ac)), own = h ? h.q : 0;
  if ((r.all || r.half) && r.q == null && own > 0) { r.q = r.all ? own : r.mk == 'us' ? own / 2 : Math.floor(own / 2); r.info.push(`${r.all ? '全部' : '一半'}＝${qtN(r.q)} 股`) }
  if (r.k == 'sell' && r.q > own * (r.mk == 'us' ? 1.05 : 1) + 1e-9) r.warn.push(own ? `App 裡只有 ${qtN(own)} 股` : `App 裡沒有 ${qtName(r)} 的持股`);
  if (r.q && r.px && r.k) r.dup = r.mk == 'us' ? (S.us.tx || []).some(x => x.d == r.dt && x.n == r.c && x.k == r.k[0] && Math.abs(x.q - r.q) < 1e-6 && +x.px == +r.px) : (S.trades || []).some(x => x.dt == r.dt && cU(x.n) == r.c && x.k == r.k && num(x.q) == r.q && num(x.px) == r.px);
  if (r.dup) r.warn.push('App 已經有同一天、同股數、同價格的一筆，可能重複');
  return qtCheck(r, qtEnv());
}
// 還要問的：哪一檔、買還是賣、哪個是價格（i＝第幾筆）
function qtAsk(r, i) {
  const b = (f, v, l) => `<button onclick="qtPick(${i},'${f}','${esc(v)}')">${l}</button>`;
  if (r.need.includes('c')) return r.ask ? `<div class=chips>${r.part || ''}是哪一檔？${r.ask.map(c => b('c', c, esc(c + ' ' + (STK[c] || '')))).join('')}</div>` : '<div class=wn>看不出是哪一檔：寫代號或名稱，例如「賣 2330 100股 1500」。</div>';
  if (r.need.includes('k')) return `<div class=chips>${esc(qtName(r))} 是買還是賣？${b('k', 'buy', '買進')}${b('k', 'sell', '賣出')}</div>`;
  if (r.need.includes('alt')) return `<div class=chips>哪個是股數？${r.alt.map((o, j) => b('alt', j, `${qtN(o.q)} 股 @${qtN(o.px)}`)).join('')}</div>`; return '';
}
window.qtPick = (i, f, v) => {
  const r = QT.rows && QT.rows[i]; if (!r) return; const one = QT.rows.length == 1 && !QT.list;
  if (f == 'c') { r.c = v; r.mk = STK[v] ? 'tw' : 'us'; delete r.ask } if (f == 'k') r.k = v; if (f == 'alt') { Object.assign(r, r.alt[+v]); delete r.alt } if (f == 'fol') r.fol = v; if (f == 'rs') r.rs = r.rs == v ? '' : v; if (f == 'acct') { r.acct = v; r.acAsk = 0; delete r.cash } if (f == 'ac') r.ac = v; if (f == 'cash') r.cash = +v;
  qtFit(r); if (one) qtOne(r); else qtList();
};
window.qtGo = () => {
  const el = $('qtT'); if (el) QT.txt = el.value; const t = QT.txt.trim(); if (!t) { toast('先打一句話，例如：賣 2330 100股 1500', 0); return }
  // AI 的回覆貼錯地方：帶到「貼上回覆」
  if (/^[\s\S]*\{[\s\S]*"(?:trades|positions|theses|format)"/.test(t) && typeof aiOpen == 'function') { AIX = t; QT.txt = ''; QT.msg = ''; aiOpen({ tab: 'paste' }); aiRun(); return }
  const R = qtParse(t, qtEnv()).map(qtFit); QT.rows = R; QT.list = 0; QT.src = null;
  qtHide(0); if (!R.length) { qtMsg('<div class=wn>看不出是哪一筆交易。要有股票、買或賣、股數、價格，例如「賣 2330 100股 1500」。</div>'); return }
  if (R.length > 1) { if (QTB) { QT.rows = QTB.rows.concat(R); QTB = null } qtList(); return } qtOne(R[0]);   // 單獨記的時候又貼好幾筆：接在原本的清單後面
};
// 一筆：還有要問的就先問；都清楚了就打開原本的表單填好
function qtOne(r) {
  const a = r.need.some(n => n == 'c' || n == 'k' || n == 'alt') ? qtAsk(r, 0) : '';
  if (a || r.err.length && !r.c) { qtMsg(qtNotes(r) + a); qtHide(/<button/.test(a)); return }
  if (r.mk == 'us' && !(typeof usOn == 'function' && usOn(S) && S.us.accts.length)) { qtMsg('<div class=wn>還沒有美股帳戶。<button class=lk onclick="usAcct()">＋新增帳戶</button></div>'); return }
  const nd = r.need.map(n => ({ q: '股數', px: '成交價' })[n]).filter(Boolean);
  QT.msg = `<div class=ok>✓ 已帶入，核對後按「${r.mk == 'us' ? '記下' : '儲存'}」${nd.length ? '；<span class=wn>還沒寫' + nd.join('、') + '</span>' : ''}</div>` + qtNotes(r); if (r.mk == 'us') qtToUs(r); else qtToTw(r);
}
function qtToTw(r) {
  const txt = QT.txt, msg = QT.msg, sw = QT.sw, back = QTB; asTradeOpen({ k: r.k, dt: r.dt, c: r.c, ac: r.ac }); QTB = back; Object.assign(AT, { q: r.q != null ? String(r.q) : '', px: r.px != null ? String(r.px) : '', rs: r.rs || '' }); if (r.k == 'div') AT.dps = r.px != null ? String(r.px) : '', AT.q = '', AT.px = '';
  QT.txt = txt; QT.msg = msg; QT.sw = sw; qtForm('tw');
}
function qtToUs(r) {
  const txt = QT.txt, msg = QT.msg, sw = QT.sw; usTx({ k: r.k == 'buy' ? 'b' : 's', n: r.c, acct: r.acct }); Object.assign(USX, { d: r.dt, q: r.q != null ? String(r.q) : '', px: r.px != null ? String(r.px) : '', fee: r.fee != null ? String(r.fee) : '' });
  QT.txt = txt; QT.sw = sw; QT.msg = msg + (r.acAsk ? `<div class=wn>⚠️ 帳戶先選「${esc(usAcN(USX.acct))}」，不對請改</div>` : ''); qtForm('us');
}
const qtSize = () => { const e = $('qtT'); if (e && e.value.includes('\n')) qtIn(e) };
// 從「＋記交易」「記買賣」重新打開時清掉上一次打的字
const qtReset = () => { QTB = null; QT.txt = ''; QT.msg = ''; QT.rows = null; QT.list = 0; QT.sw = 0 };
// 底部「＋記交易」（四頁共用，2026-12-24）：在哪一頁打開就先停在哪個市場，表單上面可以切；一句話不用切，會自己分辨
const qtUsOk = () => typeof usOn == 'function' && usOn(S) && S.us.accts.length > 0;
const qtSw = cur => QT.sw && qtUsOk() ? `<div class="seg sm" style="margin-bottom:6px">${[['tw', '台股'], ['us', '美股']].map(([k, l]) => `<button class="${k == cur ? 'on' : ''}" onclick="${k == cur ? '' : `asMkt('${k}')`}">${l}</button>`).join('')}</div>` : '';
const qtForm = mk => { $('asOvB').innerHTML = mk == 'us' ? usTxHtml() : asTradeHtml(); if (mk == 'us') usTxPv(); else { asTh(); asPrev() } qtSize() };
window.asMkt = mk => { const t = QT.txt; if (mk == 'us') usTx({ k: 'b' }); else asTradeOpen(); QT.txt = t; QT.sw = 1; qtForm(mk) };
window.asNew = () => { QT.txt = ''; asMkt(typeof AV != 'undefined' && AV == 'us' && qtUsOk() ? 'us' : 'tw') };

// 好幾筆：預覽
const qtCash = r => r.cash ?? usTxCash(r.acct, r.k == 'buy' ? 'b' : 's');
const qtFull = r => !r.err.length && !r.need.length;
// 買進還沒有論點的不能在這裡記（要選策略或不歸類）：按「選策略，單獨記」打開表單，記好再回到這份清單
const qtNoTh = r => qtFull(r) && r.mk == 'tw' && !r.done && nbNeed(qtTwA(r));
const qtOk = r => qtFull(r) && !qtNoTh(r);
function qtTwA(r) { return { i: null, k: r.k, dt: r.dt, c: r.c, ac: r.ac, q: String(r.q), px: String(r.px), dps: '', pdt: '', rs: r.rs || '', note: String(r.note || '').trim(), sid: '', why: '', stop: '', fol: r.fol || '1', met: [] } }
function qtList() {
  QT.list = 1; const rows = QT.rows;
  const card = (r, i) => {
    const full = qtFull(r), nt = qtNoTh(r), ok = full && !nt; if (r.on == null) r.on = full && !r.dup ? 1 : 0; let more = '';
    if (full && r.mk == 'tw') {
      const T = r.ac == 'a' ? asThesisOf(S, r.c) : null, m = tradeAmt(S, { k: r.k, ac: r.ac, n: r.c, q: r.q, px: r.px, fee: '', tax: '' }), a = qtTwA(r); let rule = '';
      if (r.k == 'sell' && T) { asRulePick(T, stStrat(S, T.sid), a); const o = a.fol == '1' && a.rule ? asRuleCand(T, stStrat(S, T.sid)).find(z => z.key == a.rule) : null; r.rule = o ? o.key : ''; if (o) rule = `<div class=h>會記成照「${esc(o.lb)}」賣出</div>` }
      more = `<div class=h>手續費 ${R(m.fee)}${r.k == 'sell' ? '｜證交稅 ' + R(m.tax) : ''}｜${r.k == 'buy' ? '付出' : '收到'} ${R(Math.abs(m.cash))} 元｜${r.ac == 'a' ? asAcL('a') : asAcL('p')}${T ? '｜歸入 ' + esc(T.id) : ''}</div>`
        + (r.k == 'buy' && T && typeof dfNoAdd == 'function' && dfNoAdd(T) ? `<div class=bad>⛔ ${esc(dfNoAdd(T))}：照規則不能加碼。已經買了才記，並在下面寫原因。</div>` : '')
        + (nt ? `<div class=wn>這檔還沒有論點，買進要先選策略或「不歸類」。<button class=lk onclick="qtSolo(${i})">選策略，單獨記</button></div>` : r.ac == 'a' && !T && !nbOff() ? `<div class=wn>這檔還沒有論點：會記成「未分類」。</div>` : '')
        + (!nt && nbWhy(a) ? `<div class=wn>⏸ ${esc(nbWhy(a))}。已經買了才記，並在下面寫原因。</div>` : '')
        + (r.k == 'sell' && T ? `<div class=chips>依據：${AS_RS.sell.map(([k, l]) => `<button class="${r.rs == k ? 'on' : ''}" onclick="qtPick(${i},'rs','${k}')">${l}</button>`).join('')}</div><div class=chips>有沒有照規則做：<button class="${(r.fol || '1') == '1' ? 'on' : ''}" onclick="qtPick(${i},'fol','1')">是</button><button class="${r.fol == '0' ? 'on' : ''}" onclick="qtPick(${i},'fol','0')">否</button></div>${rule}` : '');
    }
    if (ok && r.mk == 'us') { const amt = r.q * r.px, f = r.fee || 0; more = `<div class=h>${r.k == 'buy' ? '總花費' : '實拿'} US$${(r.k == 'buy' ? amt + f : amt - f).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${f ? `（手續費 ${f}）` : ''}</div>` + (S.us.accts.length > 1 ? `<div class=chips>帳戶：${(r.k == 'sell' ? qtHeld('us', r.c) : S.us.accts).map(a => `<button class="${a.id == r.acct ? 'on' : ''}" onclick="qtPick(${i},'acct','${esc(a.id)}')">${esc(a.name || a.id)}</button>`).join('')}</div>` : '') + `<label class=ck style="margin:4px 0"><input type=checkbox ${qtCash(r) ? 'checked' : ''} onchange="qtPick(${i},'cash',this.checked?1:0)"> ${r.k == 'buy' ? '錢從這個帳戶的美元現金扣' : '賣得的錢加進這個帳戶的美元現金'}</label>` }
    if (ok && !r.done && r.k != 'div' && (r.mk == 'us' || r.ac == 'a')) more += `<label class=h>為什麼${r.k == 'buy' ? '買' : '賣'}（一句話，選填）<input value="${esc(r.note || '')}" maxlength=200 onchange="QT.rows[${i}].note=this.value"></label>`;
    const f = (k, l, t) => `<label>${l}<input type=${t} ${t == 'number' ? 'step=any inputmode=decimal' : ''} value="${esc(r[k] ?? '')}" onchange="qtSet(${i},'${k}',this.value)"></label>`;
    return `<div class="aii ${r.done ? 'aid' : ok ? '' : 'aie'}" style="cursor:default"><input type=checkbox ${r.on && ok && !r.done ? 'checked' : ''} ${ok && !r.done ? '' : 'disabled'} onchange="QT.rows[${i}].on=this.checked?1:0;qtSum()"><div style="flex:1;min-width:0"><b>${r.done ? '✓ ' : ''}${{ buy: '買進', sell: '賣出', div: '配息' }[r.k] || '？'} ${esc(r.c ? qtName(r) : '？')}</b> ${r.q != null ? qtN(r.q) + ' 股' : ''}${r.px != null ? ' @' + (r.mk == 'us' ? 'US$' : '') + qtN(r.px) : ''} <span class=h>${esc(qtMD(r.dt))}${r.mk == 'us' ? ' 美東' : ''}</span>
      ${r.done ? '' : `${qtAsk(r, i)}${more}${qtNotes(r)}${r.ed || r.need.includes('q') || r.need.includes('px') ? `<div class=qte>${f('q', '股數', 'number')}${f('px', '成交價', 'number')}${f('dt', '日期', 'date')}${r.mk == 'us' ? f('fee', '手續費', 'number') : ''}</div>` : `<button class=lk onclick="QT.rows[${i}].ed=1;qtList()">✎ 改股數、價格、日期</button>`}`}</div></div>`;
  };
  const top = $('asOv').style.display == 'flex' && $('qtL') ? $('asOvB').scrollTop : 0;
  asOvOpen(`<div class=ovh><button onclick="asClose()">✕</button><b>一次記好幾筆</b></div><div id=qtL></div><div class=h>${QT.src || '核對每一筆，勾選的才會記下。'}</div>${rows.map(card).join('')}
   <div class=wn id=qtNt></div><div class=asbtn><button class=pri id=qtSv onclick="qtSave()"></button>${QT.txt ? '<button onclick="qtRetype()">✎ 改文字</button>' : ''}<button onclick="asClose()">取消</button></div><div class=h>記下前會自動存還原點（「🤖 AI 討論 → 📥 貼上回覆 → 還原點」）。</div>`);
  $('asOvB').scrollTop = top; qtSum();
}
// 單獨記其中一筆；QTB 記著原本的清單，記好或取消都回來
let QTB = null;
window.qtSolo = i => { const r = QT.rows[i], keep = { rows: QT.rows, txt: QT.txt, src: QT.src, i }; asTradeOpen({ k: 'buy', dt: r.dt, c: r.c, ac: 'a' }); Object.assign(AT, { q: String(r.q), px: String(r.px), note: String(r.note || '').trim(), from: null }); QTB = keep; qtForm('tw') };
function qtSoloEnd(done, c) { const b = QTB; if (!b) return false; QTB = null; if (done && b.rows[b.i].c == c) { b.rows[b.i].done = 1; b.rows[b.i].on = 0 } AT = null; QT = Object.assign({}, QT, { rows: b.rows, txt: b.txt, src: b.src, list: 1, msg: '' }); b.rows.forEach(r => { if (!r.done) qtFit(r) }); qtList(); return true }
const qtSel = () => (QT.rows || []).filter(r => r.on && qtOk(r) && !r.done);
window.qtSum = () => { const b = $('qtSv'); if (!b) return; const n = qtSel().length; b.innerText = `💾 記下 ${n} 筆`; b.disabled = !n; const e = $('qtNt'), nt = (QT.rows || []).filter(qtNoTh).length; if (e) e.innerText = nt ? `另外 ${nt} 筆還沒有論點，不會一起記下：按「選策略，單獨記」。` : '' };
window.qtSet = (i, k, v) => {
  const r = QT.rows[i]; r.ed = 1; r.on = null; r.err = r.err.filter(e => !/數字太多|整數|明細不完整|日期/.test(e));
  if (k == 'dt') r.dt = v; else r[k] = v === '' ? null : +v; delete r.alt; if (r.mk == 'tw' && r.q != null && !Number.isInteger(r.q)) r.err.push('台股股數要是整數'); if (r.q != null && !(r.q > 0)) r.err.push('股數要大於 0'); if (r.px != null && !(r.px > 0)) r.err.push('成交價要大於 0'); if (!r.dt) r.err.push('日期要填'); if (r.dt > TODAY) r.err.push('日期不能是未來');
  r.info = r.info.filter(s => !/日期|開盤|券商的金額/.test(s)); qtFit(r); qtList();
};
window.qtRetype = () => asMkt(QT.rows.every(r => r.mk == 'us') ? 'us' : 'tw');
window.qtSave = async () => {
  const L = qtSel(); if (!L.length || QT.busy) return; QT.busy = 1; try { if (typeof rpSave == 'function') await rpSave(`一次記 ${L.length} 筆交易前`) } catch (e) { }
  let n = 0, tw = 0, us = 0; for (const r of L) {
    let o; try { if (r.mk == 'us') o = usTxDo({ k: r.k == 'buy' ? 'b' : 's', n: r.c, acct: r.acct, d: r.dt, q: String(r.q), px: String(r.px), fee: r.fee != null ? String(r.fee) : '', cost: '', cash: qtCash(r), why: r.note }); else { const a = qtTwA(r); if (r.rule && a.fol == '1') a.rule = r.rule; if (typeof dfAddQ == 'function' && dfAddQ(a)) { if (!a.note) { r.fail = '停損已經跌破，照規則不能加碼：已經買了的話，在這一筆寫一句原因才能記'; continue } a.note = `規則外加碼：${a.note}` } if (nbAskQ(a)) a.note = nbNote(Object.assign({}, a, { note: '' }), a.note); o = asTradeDo(a) } } catch (e) { o = { err: String(e.message || e) } }
    if (o.err) r.fail = o.err; else { r.done = 1; delete r.fail; n++; if (r.mk == 'us') us++; else tw++ }
  }
  QT.busy = 0; if (us) { usHistSync() } if (tw) asTradeDone(); if (us) save();
  const bad = QT.rows.filter(r => !r.done);
  if (bad.some(r => L.includes(r))) { qtList(); toast(`記下 ${n} 筆，${L.length - n} 筆沒記，看下面的原因`, 0); return }
  // 還有沒有論點的買進：留在清單，不然會以為都記好了
  const nt = bad.filter(qtNoTh).length; if (nt) { qtList(); toast(`記下 ${n} 筆，還有 ${nt} 筆要先選策略，按「選策略，單獨記」`, 0); return }
  if (us && !tw) { AV = 'us'; ls('lcav', 'us') } else if (tw && !us) { AV = 'tw'; ls('lcav', 'tw') } qtReset(); if (typeof avApply == 'function') avApply(); asClose(); toast(`已記下 ${n} 筆${bad.length ? `（${bad.length} 筆沒勾）` : ''}`, 0);
};
// AI 匯入（投資帳本 v1 的 trades）裡的美股：不能記成台股交易，帶到這裡用美股記買賣
const qtIsUs = o => !!o && (/^US/i.test(String(o.market || '')) || /^[A-Z]{1,5}(?:[.\-][A-Z])?$/.test(cU(o.code || '')) && !STK[cU(o.code)]);
window.qtFromAi = L => {
  if (!Array.isArray(L)) L = (typeof AIP != 'undefined' && AIP && AIP.usTr) || []; if (!L.length) return; const env = qtEnv();
  QT = { txt: '', msg: '', list: 1, src: 'AI 回覆裡的美股交易。核對每一筆，勾選的才會記下。', rows: L.map(o => { const k = AI_SIDE[String(o.side || '').trim()], r = { src: String(o.account || o.acct || ''), mk: 'us', c: cU(o.code || '').replace('-', '.'), k: k == 'buy' || k == 'sell' ? k : null, q: aiNum(o.qty), px: aiNum(o.price), fee: aiNum(o.fee), note: String(o.note || '').trim(), rs: '', ac: '', dt: '', err: [], warn: [], info: [] }; qtDay(r, env, aiDate(o.date), ''); if (k == 'div' || k == 'sdiv') r.err.push('股利請用「💵 記現金」'); return qtFit(r) }) };
  qtList();
};
// 整段回覆只有美股交易時，直接帶過來（ai-import.js 的 aiRun 開頭呼叫）
function qtPasteHook(j) {
  if (!j || !Array.isArray(j.trades) || !j.trades.length || !j.trades.every(qtIsUs)) return false; if (['theses', 'updates', 'events', 'outlook', 'themes', 'strategies', 'check', 'manual', 'review', 'watch', 'futures'].some(k => Array.isArray(j[k]) ? j[k].length : j[k])) return false;
  qtFromAi(j.trades); return true;
}
