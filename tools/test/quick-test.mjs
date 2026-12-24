// 打一句話記交易的解析測試（代號用 2330、2454、0050 和虛構的 AAA、BBB；數字都是虛構的）：node tools/test/quick-test.mjs
// 1) 一句話 → 買賣、代號、股數、價格、日期、依據；分不出來要問，不能猜
// 2) 好幾筆、逗號、換行、同一句兩檔
// 3) 券商成交明細的文字：同一行、下一行、值跑到標籤前面、認錯字
// 4) 沒寫日期時帶哪一天（台股開盤前、週末、美東夜間）
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ctx = vm.createContext({ console, Intl, Date, Math, Set, Object, String, Number, JSON }); ctx.window = ctx;
vm.runInContext(rd('data/stocks.js') + '\n;\n' + rd('js/quick.js') + '\n;globalThis.__Q={STK,qtParse,qtDefDay,qtIsUs:o=>qtIsUs(o),qtPair};globalThis.cU=n=>String(n||"").trim().toUpperCase();', ctx);
const Q = ctx.__Q; let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗ ' + m) } else console.log('✓ ' + m) };
const eq = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, m + (x === y ? '' : `：得到 ${x}，預期 ${y}`)) };
const E = o => Object.assign({ stk: Q.STK, names: {}, px: { 2330: 1500, 2454: 1200, '0050': 100, 1504: 60, 1459: 10 }, us: { AAA: 200, BBB: 50, BBX: 50, SY: 30, AAPL: 250, GOOG: 180, GOOGL: 179 }, usNames: {}, held: ['2330', '0050'], heldUs: ['AAA'], today: '2026-11-12', now: new Date('2026-11-12T20:00:00+08:00'), hol: { tw: [], us: [] } }, o || {});
// 測試機器的時區不一定是台灣：開盤前的判斷用裝置時間，這裡固定
const at = h => { const d = new Date('2026-11-12T12:00:00Z'); d.getHours = () => h; return d };
const P = (t, o) => Q.qtParse(t, E(Object.assign({ now: at(20) }, o || {})));
const S = r => r && [r.k, r.c, r.q, r.px, r.dt];
const D = '2026-11-12';

const M0 = t => { const r = P(t)[0]; return [r.c, r.q, r.px] };

// ---- 1) 一句話
for (const [t, w] of [
  ['賣 2330 100股 1500', ['sell', '2330', 100, 1500, D]], ['減碼台積電 1490 100股', ['sell', '2330', 100, 1490, D]], ['台積電 賣 100 1510', ['sell', '2330', 100, 1510, D]],
  ['賣2330 100股1500', ['sell', '2330', 100, 1500, D]], ['加碼 0050 2張 101.5', ['buy', '0050', 2000, 101.5, D]], ['買 0050 1000 98.5', ['buy', '0050', 1000, 98.5, D]],
  ['買兩張0050 99元', ['buy', '0050', 2000, 99, D]], ['台積電停損賣出 50股 @1,480', ['sell', '2330', 50, 1480, D]], ['剛剛用 1505 買了 30 股台積電', ['buy', '2330', 30, 1505, D]],
  ['買 2330 台積電 10股 1504', ['buy', '2330', 10, 1504, D]], ['賣 １００股 ２３３０ ＠１５００', ['sell', '2330', 100, 1500, D]], ['昨天買 2454 20股 1210', ['buy', '2454', 20, 1210, '2026-11-11']],
  ['11/10 賣 2454 20股 1210', ['sell', '2454', 20, 1210, '2026-11-10']], ['2026-11-09 賣 2454 20 股 1210 元', ['sell', '2454', 20, 1210, '2026-11-09']], ['週二買 2330 5股 1500', ['buy', '2330', 5, 1500, '2026-11-10']],
  ['買 AAA 3 199.5', ['buy', 'AAA', 3, 199.5, D]], ['AAA buy 1 201', ['buy', 'AAA', 1, 201, D]], ['sell aaa 2.5 shares at $198', ['sell', 'AAA', 2.5, 198, D]], ['買蘋果 2 股 251', ['buy', 'AAPL', 2, 251, D]],
  ['我把台積電停利賣了 100股，成交價 1520', ['sell', '2330', 100, 1520, D]], ['買 2330 第2批 10股 1500', ['buy', '2330', 10, 1500, D]], ['1. 買 2330 10股 1500', ['buy', '2330', 10, 1500, D]],
]) { const r = P(t); eq([r.length, S(r[0]), r[0].need, r[0].err], [1, w, [], []], t) }
eq(P('減碼台積電 1490 100股')[0].rs, 'adj', '減碼 → 調整部位'); eq(P('停利賣 2330 100股 1500')[0].rs, 'tp', '停利'); eq(P('2330 停損 100股 1500')[0].rs, 'sl', '停損（沒寫賣也知道是賣）'); eq(P('逢低加碼 2330 10股 1500')[0].rs, 'dip', '逢低加碼'); eq(P('加碼 2330 10股 1500')[0].rs, '', '只寫加碼 → 依據留給人選');
eq([P('買 AAA 3 200 手續費 1')[0].fee, P('買 AAA 3 200 手續費 1')[0].q], [1, 3], '手續費不會被當成股數或價格'); eq(P('賣 2330 被動 10股 1500')[0].ac, 'p', '寫了被動');
eq([P('出清台積電 1500')[0].all, P('出清台積電 1500')[0].px, P('出清台積電 1500')[0].need], [1, 1500, []], '出清：股數用持股'); eq([P('賣一半 2330 1500')[0].half, P('賣一半 2330 1500')[0].px], [1, 1500], '賣一半');
eq(M0('買 BBX 3 51'), ['BBX', 3, 51], '代號結尾是 X，不能當成乘號'); eq(M0('買 BBB 3 x 51'), ['BBB', 3, 51], '乘號'); eq(M0('買 BBB x3 @51'), ['BBB', 3, 51], '乘號加股數');
// 分不出來就問
eq([P('2330 100股 1500')[0].k, P('2330 100股 1500')[0].need], [null, ['k']], '沒寫買賣 → 問'); eq([P('買 100股 1500')[0].c, P('買 100股 1500')[0].need], ['', ['c']], '沒寫哪一檔 → 問');
eq([P('賣 2330 100股')[0].need, P('賣 2330 100股')[0].q], [['px'], 100], '沒寫價格 → 表單留空'); eq(P('賣 2330 1500')[0].need, ['q'], '只有一個接近收盤的數字 → 當成價格、問股數');
{ const r = P('買 2454 1100 1300')[0]; eq([r.need, r.alt], [['alt'], [{ q: 1100, px: 1300 }, { q: 1300, px: 1100 }]], '兩個數字都像價格 → 列出兩種給人選') }
{ const r = P('買聯發 10股 1200')[0]; eq([r.need, r.ask], [['c'], ['1459', '2454']], '名稱是一家的全名、價格像另一家 → 問') }
eq(P('買聯發 1000股 10.2')[0].c, '1459', '價格就是那一家 → 不用問'); eq(P('買聯發 10股 10.2', { held: ['2454'] })[0].ask, ['1459', '2454'], '持有的是同名開頭的另一家 → 問');
{ const r = P('買中信 10股 50')[0]; ok(r.need.includes('c') && r.ask.length > 1, '名稱對到好幾檔 → 列出來選') }
eq(P('買 GIS 3 30', { us: { GIS: 31 } })[0].ask, ['6456', 'GIS'], '台股名稱和美股代號一樣 → 問'); eq(P('買 GIS 3 30', { us: { GIS: 31 }, heldUs: ['GIS'] })[0].mk, 'us', '持有美股那一檔 → 用它');
eq(P('賣台積 10股 1500')[0].c, '2330', '名稱沒打完，持股裡剛好一檔 → 用它'); ok(P('賣台積 10股 1500')[0].info.some(s => /對到 2330/.test(s)), '用了會寫出來'); eq(P('買谷歌 1 180')[0].ask, ['GOOG', 'GOOGL'], '谷歌有兩種 → 問'); eq(P('買谷歌 1 180', { heldUs: ['GOOG'] })[0].c, 'GOOG', '持有其中一種 → 用它');
ok(P('賣 2330 100股 1500 30股')[0].err.length == 1, '數字太多 → 不猜'); ok(P('賣 2330 100股 150')[0].warn.some(s => /差很多/.test(s)), '價格差很多 → 提醒'); ok(P('買 0050 1.5股 100')[0].err.length == 1, '台股零點幾股 → 擋下'); ok(P('買 AAA 1張 200')[0].err.length == 1, '美股寫張 → 擋下');
ok(P('要不要賣 2330 100股 1500？')[0].warn.some(s => /問題/.test(s)), '問句 → 提醒不是成交紀錄'); ok(P('微台 買 1口 28000')[0].err.some(s => /期貨/.test(s)), '期貨 → 指到期貨'); eq(P('0050 配息 1.5元')[0].k, 'div', '配息'); eq(P('今天天氣真好').length, 0, '不是交易 → 空的'); eq(P('').length, 0, '空白');
ok(P('買 ZZZZ 3 20')[0].warn.some(s => /不在 App/.test(s)), '名單外的美股代號 → 提醒'); eq(P('12/31 賣 2330 100股 1500')[0].dt, '2025-12-31', '月/日比今天晚 → 去年');

// ---- 2) 好幾筆
const M = (t, o) => P(t, o).map(S);
eq(M('賣 2330 100股 1500\n買 2454 5股 1200'), [['sell', '2330', 100, 1500, D], ['buy', '2454', 5, 1200, D]], '兩行兩筆'); eq(M('買 AAA 3 199.5，BBB 1 51'), [['buy', 'AAA', 3, 199.5, D], ['buy', 'BBB', 1, 51, D]], '逗號：買賣沿用前面的'); eq(M('買 AAA 3 199.5 BBB 1 51'), [['buy', 'AAA', 3, 199.5, D], ['buy', 'BBB', 1, 51, D]], '同一句兩檔');
eq(P('賣 2330 100股 1500\n2454 5股 1200')[1].need, ['k'], '換行不沿用買賣 → 問'); eq(M('減碼台積電，1490，100股'), [['sell', '2330', 100, 1490, D]], '逗號隔開同一筆的欄位'); eq(M('賣出\n台積電\n100股\n1500'), [['sell', '2330', 100, 1500, D]], '一筆拆成好幾行');
eq(M('昨天：\n賣 2330 100股 1500\n買 2454 5股 1200').map(x => x[4]), ['2026-11-11', '2026-11-11'], '第一行只寫日期 → 套用到每一筆'); eq(M('買 2330 1,000股 1,500'), [['buy', '2330', 1000, 1500, D]], '千分位逗號');

// ---- 3) 券商成交明細
const A = ['AAA', 'TESTING COMPANY SY INC', 'Transaction Details'], B = ['BBB', 'OTHER CORP', 'Transaction Details'];
const L1 = A.concat(['Transaction Date 11/10/26', 'Settlement Date 11/12/26', 'Security # 1234567', 'Cusip # 123456789', 'Action/Type Buy', 'Quantity 7', 'Price $199.50', 'Principal -$1396.50', 'Commission $0.00', 'Total -$1396.50']).join('\n');
const L2 = B.concat(['Transaction Date', '11/10/26', 'Settlement Date', '11/12/26', 'Security #', '7654321', 'Cusip #', '98765G104', 'Action/Type', 'Sell', '4.5', 'Quantity', 'Price', '$51.03', '$229.64', 'Principal', 'Commission', '$0.00', 'Industry Fee', '$0.05', 'Total', '$229.59']).join('\n');
const L3 = A.concat(['Transaction Date', 'Settlement Date', 'Security #', 'Cusip #', 'Action/Type', 'Quantity', 'Price', 'Principal', 'Commission', 'Total', '11/10/26', '11/12/26', '1234567', '123456789', 'Buy', '7', '$199.50', '-§1396.50', '$0.00', '-§1396.50']).join('\n');
eq([M(L1), P(L1)[0].need, P(L1)[0].err, P(L1)[0].fee], [[['buy', 'AAA', 7, 199.5, '2026-11-10']], [], [], null], '明細：標籤和值同一行'); ok(P(L1)[0].info.some(s => /對得上/.test(s)), '明細：股數 × 價格和金額核對');
eq([M(L2), P(L2)[0].err, P(L2)[0].fee], [[['sell', 'BBB', 4.5, 51.03, '2026-11-10']], [], 0.05], '明細：值在下一行、有兩個跑到標籤前面、手續費'); eq(M(L3), [['buy', 'AAA', 7, 199.5, '2026-11-10']], '明細：先列完標籤再列值、$ 認成 §');
eq([M(L1.replace(/\n/g, ' ')), M(L3.replace(/\n/g, ' '))], [[['buy', 'AAA', 7, 199.5, '2026-11-10']], [['buy', 'AAA', 7, 199.5, '2026-11-10']]], '明細：整頁變成一行'); eq(M('LTE\nDetails\n' + L1), [['buy', 'AAA', 7, 199.5, '2026-11-10']], '明細：前面多了手機狀態列的字');
eq([M((L1 + '\n' + L2).replace(/\n/g, ' ')).map(x => x[1])], [['AAA', 'BBB']], '明細：兩頁變成一行');
eq(M(L1 + '\n' + L2), [['buy', 'AAA', 7, 199.5, '2026-11-10'], ['sell', 'BBB', 4.5, 51.03, '2026-11-10']], '明細：兩頁一起貼'); ok(P(L1.replace('$199.50', '$189.50'))[0].warn.some(s => /認錯字/.test(s)), '明細：金額對不上 → 提醒'); ok(P(L1.replace('Quantity 7', 'Quantity'))[0].err.length == 1, '明細：少一個值 → 不猜'); ok(P(L1.replace('Buy', 'Reinvest Dividend'))[0].err.some(s => /記現金/.test(s)), '明細：股利 → 指到記現金');

// ---- 4) 沒寫日期
const DD = (mk, today, now) => Q.qtDefDay(E({ today, now }), mk);
eq([DD('tw', D, at(20)).d, DD('tw', D, at(20)).note], [D, ''], '台股：今天'); eq(DD('tw', D, at(7)).d, '2026-11-11', '台股開盤前 → 上一個交易日'); { const d = at(10); eq(DD('tw', '2026-11-15', d).d, '2026-11-13', '台股週日 → 週五'); ok(DD('tw', '2026-11-15', d).note.includes('11/13'), '週末會寫出來') }
eq(Q.qtDefDay(E({ today: '2026-11-13', now: at(20), hol: { tw: ['2026-11-13'], us: [] } }), 'tw').d, '2026-11-12', '台股休市日 → 上一個交易日');
eq(DD('us', '2026-11-12', new Date('2026-11-12T01:30:00Z')).d, '2026-11-11', '美股：台灣早上 → 美東前一天'); eq(DD('us', '2026-11-12', new Date('2026-11-12T15:30:00Z')).d, '2026-11-12', '美股：台灣晚上 → 美東今天');
{ const r = DD('us', '2026-11-12', new Date('2026-11-12T06:00:00Z')); eq(r.d, '2026-11-11', '美股：美東凌晨 → 前一個交易日'); ok(r.note.includes('11/12'), '夜間時段成交的提醒改日期') } eq(DD('us', '2026-11-15', new Date('2026-11-15T02:00:00Z')).d, '2026-11-13', '美股週末 → 週五');

// ---- 5) AI 匯入：美股代號要認得出來，台股代號不能誤判
eq([{ code: 'AAPL' }, { code: 'brk.b' }, { code: '2330' }, { code: '00679B' }, { code: '2330', market: 'US' }, {}].map(o => Q.qtIsUs(o)), [true, true, false, false, true, false], 'AI 匯入：分辨美股和台股代號');
console.log(`\n${n - bad}/${n} 通過`); process.exit(bad ? 1 : 0);
