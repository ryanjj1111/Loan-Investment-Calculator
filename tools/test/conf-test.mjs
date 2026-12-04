// 法說會行事曆解析測試（tools/fetch-conf.mjs）：用虛構公告確認日期、時間、主辦、更正與取消
// 用法：node tools/test/conf-test.mjs
import { parseConf, mergeConf, rocIso } from '../fetch-conf.mjs';
let n = 0, bad = 0;
const eq = (name, got, want) => { n++; const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) { bad++; console.log(`✗ ${name}\n  得到 ${g}\n  應為 ${w}`) } };
const ann = (c, nm, subj, body, extra = {}) => ({ '出表日期': '1151204', '發言日期': '1151127', '發言時間': '151900', '公司代號': c, '公司名稱': nm, '主旨 ': subj, '符合條款': '第四條第XX款', '事實發生日': '1151203', '說明': body, ...extra });
const BODY = (d, t, where, more = '') => `1.召開法人說明會之日期：${d}\n2.召開法人說明會之時間：${t}\n3.召開法人說明會之地點：${where}\n4.法人說明會擇要訊息：${more}向投資人說明公司營運概況。\n5.其他應敘明事項：無`;

eq('民國日期', rocIso('115/12/03'), '2026-12-03');
eq('七碼民國日期', rocIso('1151203'), '2026-12-03');
eq('西元日期', rocIso('2026-12-03'), '2026-12-03');
eq('不是日期', rocIso('abc'), '');

const a = parseConf(ann('2330', '台積電', '本公司受邀參加元大證券舉辦線上法人說明會', BODY('115/12/03', '14 時 30 分', '線上法人說明會_Webex')), '上市');
eq('受邀參加券商', a && [a.c, a.d, a.t, a.host, a.where, a.ann, a.mkt], ['2330', '2026-12-03', '14:30', '元大證券', '線上法人說明會_Webex', '2026-11-27', '上市']);
const b = parseConf(ann('2454', '聯發科', '本公司將召開法人說明會', BODY('115/12/10', '下午 2 時', '台北國際會議中心')), '上市');
eq('公司自辦、下午時間', b && [b.d, b.t, b.host], ['2026-12-10', '14:00', '公司自辦']);
const c = parseConf(ann('0050', '範例', '受邀參加國泰證券2026第四季產業論壇', BODY('115/12/05', '09 時 30 分', '台北')), '上櫃');
eq('論壇（沒有「舉辦」字樣）', c && [c.d, c.t, c.host], ['2026-12-05', '09:30', '國泰證券']);
const d = parseConf(ann('2330', '台積電', '本公司董事會決議發放股利', '1.董事會決議日期：115/12/03'), '上市');
eq('不是法說', d, null);
const e = parseConf(ann('2330', '台積電', '更正本公司受邀參加元大證券舉辦線上法人說明會之時間', BODY('115/12/03', '15 時 00 分', '線上')), '上市');
eq('更正', e && [e.t, e.fix], ['15:00', 1]);
const f = parseConf(ann('2454', '聯發科', '本公司取消原訂召開之法人說明會', BODY('115/12/10', '14 時', '台北')), '上市');
eq('取消', f && f.cancel, 1);
const g = parseConf(ann('2330', '台積電', '本公司受邀參加法人說明會', '詳見附件', { '事實發生日': '115/12/08' }), '上市');
eq('說明沒有日期，用事實發生日', g && [g.d, g.t], ['2026-12-08', '']);

const h = parseConf(ann('2330', '台積電', '本公司受邀參加法人說明會', BODY('115/12/04', '11 時 00 分', '台北&#12077;W飯店')), '上市');
eq('沒寫主辦、網頁編碼字', h && [h.host, h.where], ['受邀', '台北⼭W飯店']);

// 併進舊清單
const today = '2026-12-01';
let L = mergeConf([], [a, b, c], today);
eq('排序', L.map(x => x.c), ['2330', '0050', '2454']);
L = mergeConf(L, [a], today);
eq('同一場不重複', L.length, 3);
L = mergeConf(L, [e], today);
eq('更正蓋掉同主辦的舊時間', L.filter(x => x.c === '2330').map(x => x.t), ['15:00']);
eq('更正後不留 fix 標記', L.find(x => x.c === '2330').fix, undefined);
L = mergeConf(L, [f], today);
eq('取消的拿掉', L.some(x => x.c === '2454'), false);
const old = [{ c: '2412', n: '舊', d: '2026-11-20', t: '', host: '公司自辦' }, { c: '1101', n: '近', d: '2026-11-25', t: '', host: '公司自辦' }];
eq('只留過去 7 天', mergeConf(old, [], today).map(x => x.c), ['1101']);

console.log(bad ? `法說行事曆測試：${bad}/${n} 項失敗` : `法說行事曆測試：${n} 項全部通過`);
process.exit(bad ? 1 : 0);
