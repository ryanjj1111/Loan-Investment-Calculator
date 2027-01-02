// 影子帳本頁的模擬帳戶（js/shadow-view.js）：只顯示私人 repo 算好的結果。數字都是虛構的
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const box = { innerHTML: '' }, LS = {}, ctx = vm.createContext({ console, document: { getElementById: () => box }, TODAY: '2027-02-10', __TIP: 0, addMon: d => d });
vm.runInContext(`window=globalThis;const $=()=>document.getElementById(),esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'),tipI=t=>__TIP?t:'ⓘ',asC=()=>'',asPct=v=>v,ckMD=d=>d.slice(5).replace('-','/');
const ls=(k,v)=>{if(v!==undefined)__LS[k]=v;return __LS[k]||null};`.replace('window=globalThis;', 'globalThis.window=globalThis;'), Object.assign(ctx, { __LS: LS }));
vm.runInContext(rd('js/trend-ui.js') + '\n;\n' + rd('js/shadow-view.js'), ctx);
let bad = 0; const ok = (c, m) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) bad++; }, run = c => vm.runInContext(c, ctx);
const st = id => ({ id, name: '測試' + id, ver: 1, light: '⚪', lightTxt: '', sig: {}, open: {}, live: {}, replay: {}, base: {} });
const a = (o = {}) => Object.assign({ nav: [100, 110, 104], b0: [100, 101, 99], be: [100, 100.5, 99.8], ex: [0, 50, 55], ret: 4, mdd: -5.5, rb0: -1, rbe: -0.2, mb0: -2, mbe: -0.7, exA: 35, n: { sig: 9, buy: 4, part: 1, cash: 5, grp: 0, px: 0 }, hold: [{ id: 'Q1', c: '2330', n: '台積電', d: '2027-01-05', w: 30.1 }], rnd: { n: 200, ret: [-2, 1, 6], mdd: [-8, -5, -3], rank: 70 } }, o), none = { nav: [], b0: [], be: [], ex: [], ret: 0, mdd: 0, rb0: 0, rbe: 0, mb0: 0, exA: 0, n: { sig: 0, buy: 0 }, hold: [] };
const show = (D, k = 'replay', ac = '') => { LS.lcsh = JSON.stringify(D); run(`SH.k='${k}';SH.ac='${ac}';shRender()`); return box.innerHTML; };
const base = { strat: [st('S01'), st('S02')], trades: [], lastD: '2027-01-07', upd: '', live: '2027-01-08' }, acct = { v: 1, days: { live: [], replay: ['2027-01-05', '2027-01-06', '2027-01-07'] }, s: { S01: { w: 3.3, def: 1, live: none, replay: a() }, S02: { w: 5, def: 0, live: none, replay: none } } };
{ const h = show(base); ok(!/模擬帳戶/.test(h) && !/<b>逐筆<\/b>/.test(h) && /測試S01/.test(h), '舊的摘要沒有模擬帳戶：照原本顯示'); }
{ const h = show({ ...base, acct }); ok(/模擬帳戶/.test(h) && /\+4\.0%/.test(h) && /同曝險 0050 -0\.2%・最多跌 -5\.5%/.test(h) && /1 檔、投入 55%/.test(h) && !/<svg/.test(h), '一列：報酬、同曝險、最多跌、持股；沒點開不畫圖');
  ok((h.match(/shSet\('ac'/g) || []).length === 1, '沒有訊號的策略不列'); ok(/<b>逐筆<\/b>/.test(h), '下面的逐筆另外標題'); }
{ const h = show({ ...base, acct }, 'replay', 'S01'); ok(/<svg/.test(h) && (h.match(/<path/g) || []).length === 3 && /錢用完 5/.test(h) && /-2\.0%～\+6\.0%/.test(h) && /2330 台積電 30\.1%/.test(h) && /還是用預設值/.test(h), '點開：三條線、買不到的原因、隨機範圍、持股、上限用預設的提醒');
  run(`shTog('b0')`); ok((box.innerHTML.match(/<path/g) || []).length === 2, '點圖例可以關掉線'); run(`SH.hid=''`); }
// 正式和回放、兩個 0050 的數字都不一樣：不能拿錯
{ const two = { ...acct, no: ['S09'], days: { live: ['2027-01-08', '2027-01-11'], replay: acct.days.replay }, s: { S01: { w: 3.3, def: 0, replay: a(), live: a({ nav: [100, 107], be: [100, 103], b0: [100, 92], ex: [10, 20], ret: 7, mdd: -1.5, rb0: -8, rbe: 3, mb0: -9, exA: 15, n: { sig: 2, buy: 2, part: 0, cash: 0, grp: 0, px: 0 }, rnd: undefined }) } } };
  const h = show({ ...base, acct: two }, 'live', 'S01'), svg = [...h.matchAll(/<path[^>]*>/g)].map(m => m[0]);
  ok(/\+7\.0%/.test(h) && /同曝險 0050 \+3\.0%・最多跌 -1\.5%/.test(h) && /同期間 0050 -8\.0%、最多跌 -9\.0%/.test(h) && /投入 20%/.test(h) && !/\+4\.0%/.test(h), '正式頁只用正式的數字；同曝險 0050 和 0050 沒有放反');
  const endY = c => { const p = svg.find(x => x.includes(c)); return p ? +/ d="[^"]*?([\d.]+)"/.exec(p)[1] : NaN; };
  ok(endY('--c1') < endY('--c3') && endY('--c3') < endY('--c8'), '圖上三條線：帳戶最高、同曝險 0050 中間、0050 最低');
  ok(!/還是用預設值/.test(h), '已經上傳上限：不出現用預設的提醒'); ok(/S09 沒有填「每筆風險」/.test(h), '沒填每筆風險的策略寫出原因'); }
ok(/還沒開始/.test(show({ ...base, acct }, 'live')), '正式期間還沒有交易日：寫還沒開始');
ok(/滿 2 個交易日才畫圖/.test(show({ ...base, acct: { ...acct, days: { ...acct.days, replay: ['2027-01-05'] }, s: { S01: { w: 3, def: 0, live: none, replay: a({ nav: [100], b0: [100], be: [100], ex: [3], rnd: undefined }) } } } }, 'replay', 'S01')) && /先買誰都一樣/.test(box.innerHTML), '只有一天不畫圖；全部買得到時不列隨機');
// 含不含股利看摘要的 div；部位期間有股利才多寫一段
{ const T = [{ id: 'Q1', c: '2330', n: '台積電', sid: 'S01', d: '2027-01-05', px: 100, now: 99, endD: '2027-01-07', ret: 1, exU: 2, dv: 1.5, replay: 1 }, { id: 'Q2', c: '2454', n: '聯發科', sid: 'S01', d: '2027-01-05', px: 100, now: 99, endD: '2027-01-07', ret: -1, exU: 0, sn: 2, replay: 1 }];
  ctx.__TIP = 1; run(`SH.open=new Set(['S01'])`); const h1 = show({ ...base, trades: T, acct, div: 1 }), h0 = show({ ...base, trades: T, acct }); ctx.__TIP = 0; run(`SH.open=new Set()`);
  ok(/含股利（除息日就算/.test(h1) && /都含股利（帳戶除息日進現金/.test(h1) && !/不含股利/.test(h1) && /不含股利/.test(h0) && !/除息日就算/.test(h0), '說明照摘要寫含不含股利'); ok((h1.match(/Q1・股利 \+1\.5%</g) || []).length === 1 && (h1.match(/比名單 /g) || []).length === 2 && /Q2・1 股變 2 股</.test(h1), '有股利的部位才寫股利多少；分割、減資寫一股變幾股'); }
ok(!/<img/.test(show({ ...base, acct: { ...acct, s: { S01: { w: 3, def: 0, live: none, replay: a({ hold: [{ c: '<img src=x>', n: '<img>', w: 1 }] }) } } } }, 'replay', 'S01')), '文字會轉義');
console.log(bad ? `\n${bad} 項失敗` : '\n全部通過'); process.exit(bad ? 1 : 0);
