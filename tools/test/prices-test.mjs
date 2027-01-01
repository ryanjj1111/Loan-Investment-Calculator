// 收盤價與開高低收（tools/fetch-prices.mjs）：用假的回應實跑，不連網路。數字都是虛構的
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const TOOL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fetch-prices.mjs');
let bad = 0; const ok = (n, v) => { console.log(`${v ? '✓' : '✗'} ${n}`); if (!v) bad++; };
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'px-')), rj = f => JSON.parse(fs.readFileSync(path.join(T, f), 'utf8')), has = f => fs.existsSync(path.join(T, f));
// 假的來源：今天固定是 2026-12-31；RENAME＝來源把開盤欄位改名；每天的價格用日期算出來，看得出是哪一天
fs.writeFileSync(path.join(T, 'mock.mjs'), `
const now=Date.parse('2026-12-31T10:00:00Z');Date.now=()=>now;const st=globalThis.setTimeout;globalThis.setTimeout=(f,ms,...a)=>st(f,Math.min(ms,1),...a);
const RN=!!process.env.RENAME,O=RN?'開始價':'開盤價',R=b=>({ok:true,status:200,text:async()=>typeof b=='string'?b:JSON.stringify(b)});
const row=(d,c,b)=>{const k=+d.slice(-2);return [c,'x','1','1',String(b+k),String(b+k+5),String(b+k-5),String(b+k+1)]};
const F=['證券代號','證券名稱','成交股數','成交金額',O,'最高價','最低價','收盤價'];
globalThis.fetch=async u=>{u=String(u);
 if(u.includes('STOCK_DAY_ALL'))return R({date:'20261231',fields:F,data:[row('20261231','2330',1000),row('20261231','0050',50)]});
 if(u.includes('MI_INDEX')){const d=/date=(\\d+)/.exec(u)[1];return R({stat:'OK',date:d,tables:[{fields:F,data:[row(d,'2330',1000),row(d,'0050',50)]}]})}
 if(u.includes('tpex_mainboard_daily_close_quotes')){const x=row('20261231','8888',300);return R([{Date:'1151231',SecuritiesCompanyCode:'8888',[RN?'Opn':'Open']:x[4],High:x[5],Low:x[6],Close:x[7]}])}
 if(u.includes('afterTrading/otc?')){const d=/date=([\\d/]+)/.exec(u)[1].replace(/\\//g,''),x=row(d,'8888',300);return R({date:d,tables:[{fields:['代號','名稱','收盤',RN?'開':'開盤','最高','最低'],data:[['8888','x',x[7],x[4],x[5],x[6]]]}]})}
 return {ok:false,status:500,text:async()=>''}};`);
const run = (env = {}) => execFileSync('node', ['--import', path.join(T, 'mock.mjs'), TOOL], { cwd: T, encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '', ...env } });
// 之前的程式已經存了 12/29、12/30 的收盤價，沒有開高低收；12/10 太舊不補
fs.mkdirSync(path.join(T, 'data/px'), { recursive: true });
fs.writeFileSync(path.join(T, 'data/px/2026-12.json'), JSON.stringify({ codes: ['2330', '0050', '8888'], d: { '2026-12-10': [1, 1, 1], '2026-12-29': [1030, 80, 330], '2026-12-30': [1031, 81, 331] } }));
fs.writeFileSync(path.join(T, 'data/prices.json'), JSON.stringify({ tse: { date: '2026-12-30', n: 2, px: {} }, otc: { date: '2026-12-30', n: 1, px: {} } }));
const px0 = rj('data/px/2026-12.json'), A = run();
ok('當天：收盤價和開高低收都存', rj('data/prices.json').tse.date === '2026-12-31' && JSON.stringify(rj('data/ohl/2026-12-31.json').s) === JSON.stringify({ '0050': [81, 86, 76, 82], 2330: [1031, 1036, 1026, 1032], 8888: [331, 336, 326, 332] }));
ok('最近 14 天有收盤價、沒有開高低收的日子自動補', JSON.stringify(rj('data/ohl/2026-12-29.json').s['2330']) === '[1029,1034,1024,1030]' && Object.keys(rj('data/ohl/2026-12-30.json').s).length === 3);
ok('更早的不補', !has('data/ohl/2026-12-10.json'));
ok('補開高低收不會動以前的收盤價', ['2026-12-10', '2026-12-29', '2026-12-30'].every(d => JSON.stringify(rj('data/px/2026-12.json').d[d]) === JSON.stringify(px0.d[d])) && !/警告|warning/.test(A));
const f31 = fs.readFileSync(path.join(T, 'data/ohl/2026-12-31.json'), 'utf8'), B = run();
ok('再跑一次：不重寫、不重抓', !/補抓|寫入 data\/ohl/.test(B) && fs.readFileSync(path.join(T, 'data/ohl/2026-12-31.json'), 'utf8') === f31);
// 來源改了欄位名稱：收盤價照存，開高低收缺的那天有警告，已經存好的不被蓋掉
fs.rmSync(path.join(T, 'data/ohl/2026-12-31.json')); const C = run({ RENAME: '1' });
ok('來源改欄位名：收盤價照存、印出警告、舊資料還在', /::warning::2026-12-31 缺 3 檔開高低收/.test(C) && rj('data/prices.json').tse.px['2330'] === 1032 && Object.keys(rj('data/ohl/2026-12-30.json').s).length === 3);
// 只到一邊：缺的那一邊下次自動補
fs.writeFileSync(path.join(T, 'data/ohl/2026-12-31.json'), JSON.stringify({ d: '2026-12-31', s: { 8888: [331, 336, 326, 332] } })); run();
ok('只有上櫃的那天，上市會補上', Object.keys(rj('data/ohl/2026-12-31.json').s).length === 3);
fs.rmSync(T, { recursive: true });
console.log(bad ? `\n${bad} 項沒過` : '\n全部通過'); process.exit(bad ? 1 : 0);
