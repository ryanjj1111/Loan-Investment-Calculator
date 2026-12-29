// 財報補抓的判斷、配股後的每股數字（tools/fin-lib.mjs）：數字都是虛構的
//   node tools/test/fin-lib-test.mjs
import { colIx, finGap, gapDue, mergeFin, finDue, epsBasis, quarterEps, twseEx, twseExDetail, tpexCut, cashCutFs, shToFs, evTail } from '../fin-lib.mjs';
let bad = 0; const T = (c, m) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) bad++ };
T(colIx(['公司代號', '基本每股盈餘（元）'], ['基本每股盈餘（元）', /^基本每股/]) === 1 && colIx(['公司代號', '淨利', '基本每股盈餘'], ['基本每股盈餘（元）', /^基本每股/]) === 2 && colIx(['公司代號'], ['基本每股盈餘（元）', /^基本每股/]) === -1, '欄位：先找一樣的，再用規則找，找不到回 −1');
const live = new Set(['2330', '2454', '9001', '9002', '9004']);
const F = { '114-3': { sb04: { '2330': [100, 50, 1], '9001': [null, null, 2], '9002': [50, null, 3], '9003': [1, 1, 1], '9004': [1, 1, null] } },
  '115-3': { sb04: { '2330': [120, 60, 2], '9002': [null, null, null], '2454': [1, 1, 1] }, sb05: { '2330': [9, 5] }, sb20: { '2330': [1, -1], '9001': [3, -2], '9002': [5, 1] } } };
T(finGap(F, 'sb04', 115, 3, live).join() === '9001,9002', '缺的公司：沒有那一列、整列空的都算；已下市、去年同季也沒有的不算');
T(finGap(F, 'sb05', 115, 3, live).join() === '9001,9002' && finGap(F, 'sb20', 115, 3, live).length === 0, '資產負債表、現金流量表用同一份應有名單');
T(finGap(F, 'sb04', 114, 3, live).length === 0, '沒有去年同季可以比，就不補抓');
T(gapDue(null, '2026-12-27') && !gapDue({ n: 1, at: '2026-12-24' }, '2026-12-27') && gapDue({ n: 1, at: '2026-12-22' }, '2026-12-27') && !gapDue({ n: 6, at: '2026-01-01' }, '2026-12-27'), '每 5 天一次、最多 6 次');
const m = mergeFin({ '9001': [1, 2, 3], '9002': [null, null, null] }, { '9001': [null, null, null], '9002': [4, null, 5], '9005': [null, null, null] });
T(m['9001'][2] === 3 && m['9002'][2] === 5 && '9005' in m, '新的整列是空的，不蓋掉舊數字');

// ---------- 配股、分割、減資後的單季與近 4 季 EPS
const near = (a, b, e = 0.006) => a != null && Math.abs(a - b) < e;
// 每季賺 6、7、8、9 元，隔年 9、9、10 元。share：從哪一季開始公布的累計數改用新股數，fs 倍數
const mk = (share = 99, fs = 1) => { const V = [[114, 1, 6], [114, 2, 7], [114, 3, 8], [114, 4, 9], [115, 1, 9], [115, 2, 9], [115, 3, 10]]; let c = 0;
  return V.map(([y, s, v], i) => { c = s === 1 ? v : c + v; return { y, s, due: finDue(y, s), cum: c * (i >= share ? fs : 1) } }) };
const same = (R, W, m) => T(R.q.every((v, i) => near(v, W[i])), m + '：' + R.q.map(v => v == null ? '—' : v.toFixed(2)).join('、'));
const base = quarterEps(mk(), []); same(base, [6, 7, 8, 9, 9, 9, 10], '沒有事件：累計數相減'); T(near(base.e4, 37), '沒有事件：近 4 季＝最新累計＋去年年報－去年同季');
const third = 1 / 3, n3 = [6, 7, 8, 9, 9, 9, 10].map(v => v * third);
{ const R = quarterEps(mk(6, third), [['2026-09-02', third, 0]]); same(R, n3, '第二季公布後 1 股變 3 股：每一季都換成新股數，不會變負數'); T(near(R.e4, 37 * third), '近 4 季也是新股數'); }
{ const R = quarterEps(mk(5, third), [['2026-07-10', third, 0]]); same(R, n3, '第二季公布前配股：第二季的累計數已經是新股數'); }
{ const R = quarterEps(mk(), [['2026-12-01', third, 0]]); same(R, n3, '最新一季公布後才配股：全部換'); T(near(R.e4, 37 * third), '近 4 季全部換'); }
{ const R = quarterEps(mk(6, third), [['2026-08-14', third, 0]]); same(R, n3, '公布期限當天除權：那一季的財報早就公布了，還是舊股數'); }
{ const R = quarterEps(mk(3, 2), [['2025-12-20', 2, 0]]); same(R, [6, 7, 8, 9, 9, 9, 10].map((v, i) => v * 2 * (i > 3 ? .5 : 1)).map((v, i) => i > 3 ? [9, 9, 10][i - 4] * 2 : v), '年報前彌補虧損減資 2 股換 1 股'); }
{ const R = mk(), E = quarterEps(R, [['2026-09-02', 1.25, 1]]); T(near(E.q[5], 9 * 1.25) && near(E.q[6], 10) && near(E.K[5], 1) && near(E.C[5], 1.25), '退還股款的減資：公司不改算以前的數字，相減後再換'); }
{ const R = mk(5, 2).map(x => ({ ...x, cum: -x.cum })), E = quarterEps(R, [['2026-08-10', 2, 2]]); T(near(E.q[5], -18) && near(E.q[6], -20) && near(E.q[4], -18), '虧損公司減資彌補虧損、期限前幾天恢復買賣：那一季已經用新股數'); }
{ const a = mk().filter(x => !(x.y === 115 && x.s === 1)), E = quarterEps(a, [['2026-09-02', .5, 0]]); T(E.q.at(-2) === null && near(E.e4, (28 + 30 * .5 - 21 * .5)), '缺一季：那一季不算單季，近 4 季改用累計數的算法'); }
{ const a = mk(); a[6].cum = null; const E = quarterEps(a, []); T(E.q[6] === null && near(E.e4, 35), '最新一季還沒公布：近 4 季用前一季'); }
{ const R = quarterEps(mk(6, .92), [['2026-08-10', .92, 0]]); T(near(R.q[5], 9 * .92) && near(R.q[6], 9.2), '期限前 4 天除權：當成還沒改算'); }
{ const R = quarterEps(mk(5, third), [['2026-08-01', third, 0]]); same(R, n3, '期限前 13 天除權：那一季已經用新股數'); }
{ const V = mk(); V[1].cum = 8; V[2].cum = 21; V[3].cum = 30; const R = quarterEps(V, [['2025-08-20', .9, 0]]); T(near(R.q[1], 2 * .9) && near(R.q[2], 21 - 8 * .9), '某一季獲利特別低（例如匯損），不會被誤認成已經改用新股數'); }
T(finDue(115, 2) === '2026-08-14' && finDue(115, 2, true) === '2026-08-31' && finDue(115, 4) === '2027-03-31', '公布期限，金融業較晚');
T(epsBasis(mk(), [['2026-09-02', 1, 0]]).K.every(k => k === 1), '倍數是 1 的事件不影響');

// ---------- 證交所除權息
{ const x = twseEx({ pr: 100, rf: 95, kd: '息', xd: 95, vv: 5 }); T(x.fs === 1 && x.cash === 5 && near(x.f, .95) && !x.need, '只除息'); }
{ const x = twseEx({ pr: 300, rf: 100, kd: '權', xd: 100, vv: 200 }); T(near(x.fs, third, 1e-6) && x.cash === 0 && !x.need, '只配股：1 股變 3 股'); }
{ const x = twseEx({ pr: 100, rf: 97, kd: '權', xd: 100, vv: 3 }); T(x.fs === 1 && near(x.f, .97), '只有現金增資：沒認購的人股數不變'); }
{ const x = twseEx({ pr: 100, rf: 88, kd: '權息', xd: 88, vv: 12 }); T(x.need && x.fs === null && x.cash === null, '權息都有：要查明細'); }
const D = twseExDetail({ stat: 'ok', fields: ['股票代號', '股票名稱', '(每股配發現金股利)除息', '(增資配股) 除權', 'A. 按普通股股東持股比例每千股無償配股', '每股認購金額'], data: [['9001 ', '虛構 ', '3.5 元／股', '', '1,050.25 股', '0 元']] });
T(D && D.cash === 3.5 && D.sh === 1050.25 && near(shToFs(D.sh), 1 / 2.05025, 1e-9) && shToFs(0) === 1, '明細頁：每股現金股利、每千股配股');
T(twseExDetail({ stat: 'ok', fields: [], data: [] }) === null && twseExDetail(null) === null, '明細頁沒有資料：回空的，下次再查');
// ---------- 減資
const H = (n, c) => `<table><tr><th>每壹仟股換發新股票:</th><td>${n}&nbsp股</td></tr><tr><th>每股退還股款:</th><td>${c}&nbsp元/股</td></tr></table>`;
{ const a = tpexCut(H('750.00000000', '2.50000000')), b = tpexCut(H('500.00000000', '0.00000000')); T(near(a.fs, 4 / 3, 1e-9) && a.ret && b.fs === 2 && !b.ret && tpexCut('') === null, '櫃買減資明細：換股比例、有沒有退錢'); }
T(near(cashCutFs(50, (50 - 2.5) / .75, '虛構'), 4 / 3, 1e-9) && near(cashCutFs(50, 60, '虛構*'), 1.2, 1e-9) && near(cashCutFs(11, 10.9, '虛構'), 10.9 / 11, 1e-9), '證交所退還股款的減資：從參考價倒推比例；面額不是 10 元、算不合理的用價格係數');
T(evTail({ kd: 'x', cash: 1.23456 }) === 1.2346 && evTail({ kd: 'x', cash: 0 }) === null && evTail({ kd: 'x', need: 1, cash: null }) === '?' && evTail({ kd: 'x', need: 1, cash: 2 }) === 2 && evTail({ kd: 'r', ret: true }) === 'c' && evTail({ kd: 'r', ret: false }) === null && evTail({ kd: 'p' }) === null, '事件第 5 欄：現金股利、還沒查到、退還股款、沒有');
console.log(bad ? `${bad} 項沒過` : '全部通過'); process.exit(bad ? 1 : 0);
