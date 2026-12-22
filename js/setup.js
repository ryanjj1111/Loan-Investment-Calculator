// 🧭 第一次設定精靈（2026-12-21）：全新手機第一次打開時，一步一步問「想用來做什麼、有沒有信貸、現在有哪些持股」，
// 填好就能用，不用先讀使用說明。也用來調整「顯示哪些功能」（底下「⚙️ 功能設定」）。
// - S.use = { loan: 0/1, strat: 0/1 }：沒有這個欄位（舊的設定檔）＝全部功能都顯示，畫面和以前一樣。
// - 不改任何計算：信貸條件、撥款前持股照原本的欄位存（L、Y、rates、dd、fee、Wp、Wa、init、initMode）。
// - 持股可以用券商截圖請 AI 整理（第 2 批，2026-12-21）：App 產生提示詞 → 使用者連同截圖貼給自己的 AI → 回覆貼回來，
//   填進下面的持股列，並和截圖上的市值、合計對照；看起來讀錯的那一列標 ⚠️，使用者自己改。AI 只讀截圖，App 不上傳任何東西。
// - 第 3 批（2026-12-21）：今日頁的新手清單（suObHtml）、示範帳本（suDemo，數字都是虛構的）、
//   沒有信貸時「被動／主動」改叫「長期持有／自己選股」（acL），和信貸、策略有關的區塊由各頁看 suNL()／suNS() 決定要不要畫。
// 依賴 ui.js（S、save、build、tab、defTab、pickUi、imp、esc、nameOf、toast）、engine.js（norm、cU）、check.js（CK、ckLoad、ckM0，選用）、ai-import.js（aiExtract，選用）
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/

let SU = null;
const suUse = () => S && S.use && typeof S.use == 'object' ? S.use : null;
// 依用途隱藏用不到的功能：沒有 S.use 的舊設定檔不動
function suApply() {
  const u = suUse(), b = document.body; if (!b) return;
  b.classList.toggle('u-noloan', !!u && !u.loan);
  b.classList.toggle('u-nostrat', !!u && !u.strat);
  suDemoBar();
  if (!u || typeof isS == 'function' && isS()) return;
  const w = typeof stWs == 'function' ? stWs() : '';
  if ((w == 'loan' && !u.loan) || (w == 'st' && !u.strat)) { try { setWs('as') } catch (e) {} }
}
// 沒有信貸（suNL）、沒有策略（suNS）：只有走過精靈、勾掉的人才是 true；舊設定檔都是 false
function suNL() { const u = suUse(); return !!u && !u.loan }
function suNS() { const u = suUse(); return !!u && !u.strat }
function acL(ac) { return ac == 'p' ? (suNL() ? '長期持有' : '被動') : (suNL() ? '自己選股' : '主動') }
// 範例策略（新設定檔自動放的 3 個）沒有動過
const suSeedOnly = () => (S.strategies || []).every(s => /^範例：/.test(s.name || '')) && !(S.theses || []).length;
const suIsNew = () => !(S.trades || []).length && !(S.snaps || []).length && !(S.theses || []).length;
const suEtf = c => /^00\d{2,4}[A-Z]?$/.test(cU(c));
const suNum = v => { const x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : null };
// 最近收盤（檢核資料；還沒讀到時回 null）
function suPx(c) { try { const m = typeof ckM0 == 'function' ? ckM0(c) : null; return m && +m.c > 0 ? +m.c : null } catch (e) { return null } }
const suCkD = () => typeof CK != 'undefined' && CK && CK.d ? CK.d : '';

// mode：'first'（第一次）或 'use'（只改顯示哪些功能）
window.suOpen = (mode) => {
  const u = suUse();
  SU = { mode: mode || 'first', use: { loan: u ? +!!u.loan : 0, strat: u ? +!!u.strat : 0 },
    loan: { L: '', Y: 7, r: '', dd: TODAY, fee: '', Wp: '', Wa: '' }, rows: [{ n: '', q: '', avg: '', ac: '' }], ai: { open: 0, txt: '', chk: null } };
  if (SU.mode == 'use' && !u) SU.use = { loan: 1, strat: 1 };
  if (typeof ckLoad == 'function') ckLoad().then(() => { if (SU && SU.cur == 'hold') suRender() }).catch(() => {});
  $('su').style.display = 'flex'; suRender();
};
window.suClose = () => { $('su').style.display = 'none'; SU = null };
const suSteps = () => ['use', ...(SU.use.loan ? ['loan'] : []), 'hold', 'done'];
window.suGo = d => { const L = suSteps(); const i = L.indexOf(SU.cur) + d; if (d > 0 && !suCheck()) return; if (i < 0) return; SU.cur = L[Math.min(i, L.length - 1)]; suRender(); const b = $('suBody'); if (b) b.scrollTop = 0 };
window.suSet = (k, v) => { const p = k.split('.'); let o = SU; while (p.length > 1) o = o[p.shift()]; o[p[0]] = v;
  { const m = /^rows\.(\d+)\.(n|q|avg)$/.exec(k); if (m && SU.rows[+m[1]] && SU.rows[+m[1]].w) { delete SU.rows[+m[1]].w; const e = $('suN' + m[1]); if (e) e.textContent = suRowInfo(SU.rows[+m[1]]) } } if (/^rows\.\d+\.n$/.test(k)) { const i = +k.split('.')[1], e = $('suN' + i); if (e) e.textContent = suRowInfo(SU.rows[i]) } if (/^use\./.test(k)) suRender() };
window.suAdd = () => { SU.rows.push({ n: '', q: '', avg: '', ac: '' }); suRender() };
window.suDel = i => { SU.rows.splice(i, 1); if (!SU.rows.length) SU.rows.push({ n: '', q: '', avg: '', ac: '' }); suRender() };
window.suSimple = () => { suClose(); pickUi('simple') };

// ---- 新手清單（今日頁最上面；做完或按 ✕ 就不再出現）
const suStand = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true } catch (e) { return false } };
function suObItems() {
  const u = suUse() || {}, ob = u.ob || {}, us = S.us && (S.us.accts || []).length;
  const hold = (S.init || []).length || (S.trades || []).some(x => x.k == 'buy') || us;
  const bk = !!ls('lcx') || (typeof cbOn == 'function' && cbOn());
  return [
    { k: 'hold', t: '記下現在的持股', ok: !!hold, act: hold ? '' : `<button class=lk onclick="asTradeOpen()">＋記交易</button>` },
    { k: 'bk', t: '匯出一次備份（資料只存在這個瀏覽器）', ok: bk, act: bk ? '' : `<button class=lk onclick="exp()">⬇️ 匯出設定檔</button>` },
    { k: 'home', t: '加入主畫面', ok: suStand() || !!ob.home, act: `<span class=h>iPhone：Safari「分享 → 加入主畫面」；Android：Chrome「⋮ → 加入主畫面」</span> <button class=lk onclick="suObTick('home')">我加好了</button>` },
    { k: 'tr', t: '之後有買賣，用「＋記交易」記一筆', ok: (S.trades || []).length > 0, act: '' },
  ];
}
window.suObTick = k => { S.use = S.use || {}; S.use.ob = S.use.ob || {}; S.use.ob[k] = 1; save(); if (typeof asCalc == 'function') asCalc() };
window.suObOff = () => { S.use = S.use || {}; S.use.obOff = 1; save(); if (typeof asCalc == 'function') asCalc() };
function suObHtml() {
  const u = suUse(); if (!u || u.obOff || S.demo) return '';
  const L = suObItems(), n = L.filter(x => x.ok).length; if (n == L.length) return '';
  return `<div class="p suob"><div class=suobh><b>🚀 新手清單 ${n}／${L.length}</b><button class=lk onclick="suObOff()" aria-label="不再顯示">✕ 不再顯示</button></div>
${L.map(x => `<div class="suobr${x.ok ? ' done' : ''}"><span>${x.ok ? '✅' : '⬜'}</span><div>${esc(x.t)}${!x.ok && x.act ? `<div>${x.act}</div>` : ''}</div></div>`).join('')}
<div class=h>每月 11 日（營收公布後）做一次「🗓️ 月結」：對帳、配息、備份。看不懂的地方按 ⓘ。</div></div>`;
}

// ---- 示範帳本：數字都是虛構的（代號用通用標的），看完一鍵清除、重新設定
async function suPxFile(ym) { try { const r = await fetch(`data/px/${ym}.json`, { cache: 'no-cache' }); return r.ok ? await r.json() : null } catch (e) { return null } }
window.suDemo = async () => {
  if (!suIsNew() && !confirm('示範帳本會取代這支手機上目前的資料，確定？')) return;
  toast('載入示範帳本…');
  const ym = d => d.slice(0, 7), back = n => { const d = new Date(TODAY); d.setMonth(d.getMonth() - n); return d.toLocaleDateString('sv-SE') };
  const F0 = await suPxFile(ym(back(1))), F1 = await suPxFile(ym(TODAY));
  const at = (F, i) => { if (!F || !F.d) return null; const ds = Object.keys(F.d).sort(); const d = ds[i < 0 ? ds.length + i : Math.min(i, ds.length - 1)]; return d ? { d, px: c => { const k = F.codes.indexOf(c), v = k >= 0 ? +F.d[d][k] : 0; return v > 0 ? v : null } } : null };
  const A = at(F0, 0), B = at(F0, -3) || at(F1, 0);
  ls('lc3', null); load();
  const dd = A ? A.d : (suCkD() || TODAY), px = c => (A && A.px(c)) || suPx(c) || '';
  Object.assign(S, { ui: 'pro', demo: 1, use: { loan: 1, strat: 1, obOff: 1 }, L: 100, Y: 7, rates: [{ k: 1, r: 2.9 }], dd, fee: 6000, Wp: 50, Wa: 49.4, initMode: 'detail',
    init: [{ ac: 'p', n: '0050', q: 3000, px: px('0050'), c0: px('0050') ? Math.round(px('0050') * 3000 * 0.92) : '' },
      { ac: 'a', n: '2330', q: 200, px: px('2330'), c0: px('2330') ? Math.round(px('2330') * 200 * 0.85) : '' }] });
  if (B && B.px('2454') && typeof NEW == 'object' && NEW.trades) { const x = NEW.trades(); Object.assign(x, { dt: B.d, ac: 'a', k: 'buy', n: '2454', q: 100, px: B.px('2454'), note: '示範：虛構的一筆買進', rs: '' }); S.trades = [x] }
  try { norm(S) } catch (e) {}
  ls('lcg', '1'); ls('lcw', 'as'); save(); suClose(); build(); suApply(); try { tab(defTab()); setWs('as') } catch (e) {}
  if (typeof pxLoad == 'function') setTimeout(() => pxLoad(0), 300);
  toast('這是示範帳本（虛構數字），看完按最上面的「清除示範」');
};
window.suDemoEnd = () => { if (!confirm('清除示範帳本，開始設定你自己的？')) return; ls('lc3', null); load(); build(); suApply(); suOpen('first') };
function suDemoBar() { const e = $('suDemo'); if (!e) return; e.innerHTML = S && S.demo ? `<div class=sudemo><span>🧪 這是<b>示範帳本</b>，數字都是虛構的。</span><button class=pri onclick="suDemoEnd()">清除示範，設定我的</button></div>` : '' }
function suRowInfo(r) { const c = cU(r.n); if (!c) return ''; const nm = typeof nameOf == 'function' ? nameOf(c) : ''; const px = suPx(c); return `${r.w ? '⚠️ ' + r.w + '｜' : ''}${nm || '（找不到名稱，確認代號）'}${px ? `｜最近收盤 ${px}` : ''}` }
function suRows() { return SU.rows.filter(r => cU(r.n) && (suNum(r.q) || 0) > 0) }
// 每一步按「下一步」前檢查
function suCheck() {
  const e = [];
  if (SU.cur == 'loan') { const l = SU.loan; if (!(suNum(l.L) > 0)) e.push('借款金額'); if (!(suNum(l.Y) > 0)) e.push('年期'); if (!(suNum(l.r) >= 0) || l.r === '') e.push('年利率'); if (!l.dd) e.push('撥款日'); if (l.Wp === '' || l.Wa === '') e.push('被動、主動各投入多少（沒有就填 0）');
    if (!e.length && (suNum(l.Wp) || 0) + (suNum(l.Wa) || 0) > suNum(l.L) + 1e-9) { toast('被動＋主動投入超過借款金額'); return false } }
  if (SU.cur == 'hold') { const bad = SU.rows.filter(r => cU(r.n) && !((suNum(r.q) || 0) > 0)); if (bad.length) e.push(`${bad.map(r => cU(r.n)).join('、')} 的股數`) }
  if (e.length) { toast('請填：' + e.join('、')); return false }
  return true;
}
const suOpt = (k, on, t, d, dis) => `<label class="suo${on ? ' on' : ''}${dis ? ' dis' : ''}"><input type=checkbox ${on ? 'checked' : ''} ${dis ? 'disabled' : `onchange="suSet('${k}',this.checked?1:0)"`}><span><b>${t}</b><small>${d}</small></span></label>`;
const suIn = (k, v, ph, t = 'text', x = '') => `<input type=${t} value="${esc(String(v == null ? '' : v))}" placeholder="${esc(ph)}" oninput="suSet('${k}',this.value)" ${t == 'text' ? '' : 'inputmode=decimal'} ${x}>`;

// ---- 截圖給 AI 整理持股（第 2 批）
const SU_AI = `請讀我附上的券商「庫存」截圖（台股），整理成下面的 JSON。只回 JSON，放在 \`\`\`json 區塊裡，前後不要加說明。

規則：
- 每一檔一筆：
  - code：股票代號（例如 2330、0050、00878）
  - name：名稱
  - shares：股數（1 張＝1000 股；零股照實際股數）
  - avg：成本均價，每股、含手續費（截圖可能叫「均價」「成本均價」「持有均價」）
  - cost：總成本（截圖可能叫「成本」「付出成本」「持有成本」）
  - mv：市值（截圖可能叫「市值」「參考市值」）
- 截圖上沒有的欄位填 null，不要自己算、不要猜。看不清楚的數字也填 null，在 note 寫是哪一檔。
- 同一檔在不同截圖或不同列（例如現股、零股分開）就各列一筆，不用合併。
- 截圖上如果有合計，填進 total：cost＝總成本合計、mv＝總市值合計；沒有就填 null。
- 不是台股的（美股、基金、債券）不要放進 rows，代號或名稱列在 skipped。
- 不要寫帳號、姓名或任何個人資料。

格式：
{"kind":"tw-holdings","v":1,"rows":[{"code":"2330","name":"台積電","shares":1000,"avg":580.5,"cost":580500,"mv":1050000}],"total":{"cost":null,"mv":null},"skipped":[],"note":""}`;
window.suAiToggle = () => { SU.ai.open = !SU.ai.open; suRender() };
window.suAiCopy = () => {
  const ok = () => toast('已複製提示詞：貼到 AI 對話，再附上庫存截圖'), fb = () => { const e = document.createElement('textarea'); e.value = SU_AI; document.body.appendChild(e); e.select(); try { document.execCommand('copy'); ok() } catch (x) { toast('複製失敗，請長按下面的提示詞全選複製') } e.remove() };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(SU_AI).then(ok, fb); else fb();
};
const suTw = c => /^\d{4,6}[A-Z]?$/.test(c);
const suPct = (a, b) => b ? Math.abs(a - b) / Math.abs(b) : 0;
const suFmt = v => v == null ? '—' : Math.round(v).toLocaleString('zh-TW');
// 讀 AI 的回覆：合併同代號、算均價、和截圖的市值與合計對照（純函式，測試會直接呼叫）
function suAiParse(txt, pxOf) {
  const arr = (() => { const t = String(txt || ''), a = t.indexOf('['), o = t.indexOf('{'), b = t.lastIndexOf(']'); if (a < 0 || (o >= 0 && o < a) || b < a) return null; try { const v = JSON.parse(t.slice(a, b + 1)); return Array.isArray(v) ? { j: v } : null } catch (e) { return null } })();
  const ex = arr || (typeof aiExtract == 'function' ? aiExtract(txt) : (() => { try { const a = txt.indexOf('{'), b = txt.lastIndexOf('}'); return { j: JSON.parse(txt.slice(a, b + 1)) } } catch (e) { return { err: '找不到 JSON' } } })());
  if (!ex.j) return { err: ex.err || ('讀不懂回覆：' + (ex.e && ex.e.message || '')) };
  const j = ex.j, raw = Array.isArray(j) ? j : Array.isArray(j.rows) ? j.rows : Array.isArray(j.holdings) ? j.holdings : null;
  if (!raw) return { err: '回覆裡沒有 rows（持股清單）' };
  const g = k => (o => { for (const x of k) if (o[x] != null && o[x] !== '') return o[x]; return null });
  const gc = g(['code', '代號', 'n', 'symbol']), gq = g(['shares', '股數', 'q', 'qty']), ga = g(['avg', '均價', '成本均價']), gt = g(['cost', '總成本', '成本']), gm = g(['mv', '市值']);
  const by = new Map(), skip = (Array.isArray(j.skipped) ? j.skipped : []).map(String), warn = [];
  for (const o of raw) {
    const c = cU(String(gc(o) || '').replace(/\.TW[O]?$/i, '')), q = suNum(gq(o));
    if (!c) continue;
    if (!suTw(c)) { skip.push(c); continue }
    if (!(q > 0)) { warn.push(`${c}：沒有讀到股數，沒有放進來`); continue }
    const a = suNum(ga(o)), t = suNum(gt(o)), m = suNum(gm(o)), x = by.get(c) || { n: c, q: 0, cost: 0, costOk: 1, mv: 0, mvOk: 1, w: [] }; by.set(c, x);
    let cost = t != null && t > 0 ? t : a != null && a > 0 ? a * q : null;
    if (t > 0 && a > 0 && suPct(a * q, t) > 0.02) x.w.push(`均價 × 股數（${suFmt(a * q)}）和總成本（${suFmt(t)}）對不上，用總成本算`);
    x.q += q; if (cost == null) x.costOk = 0; else x.cost += cost; if (m == null) x.mvOk = 0; else x.mv += m;
  }
  const rows = [...by.values()].map(x => {
    const px = pxOf(x.n), w = x.w.slice();
    if (!x.costOk) w.push('沒有讀到成本，請自己填均價');
    if (x.mvOk && x.mv > 0 && px && suPct(x.q * px, x.mv) > 0.08) w.push(`股數可能讀錯：截圖市值 ${suFmt(x.mv)}，股數 × 最近收盤 ${suFmt(x.q * px)}`);
    if (typeof nameOf == 'function' && !nameOf(x.n)) w.push('找不到這個代號');
    return { n: x.n, q: x.q, avg: x.costOk && x.cost > 0 ? Math.round(x.cost / x.q * 100) / 100 : '', ac: '', w: w.join('；') || undefined, _c: x.costOk ? x.cost : null, _m: x.mvOk ? x.mv : null };
  });
  const T = j.total || {}, tc = suNum(T.cost), tm = suNum(T.mv);
  const cs = rows.every(r => r._c != null) ? rows.reduce((s, r) => s + r._c, 0) : null;
  const ms = rows.every(r => pxOf(r.n)) ? rows.reduce((s, r) => s + r.q * pxOf(r.n), 0) : null;
  const chk = { n: rows.length, skip: [...new Set(skip)], warn, note: j.note ? String(j.note).slice(0, 200) : '', rowWarn: rows.filter(r => r.w).length,
    cost: tc != null && cs != null ? { tot: tc, sum: cs, ok: suPct(cs, tc) <= 0.01 } : null,
    mv: tm != null && ms != null ? { tot: tm, sum: ms, ok: suPct(ms, tm) <= 0.05 } : null };
  rows.forEach(r => { delete r._c; delete r._m });
  return { rows, chk };
}
window.suAiRead = () => {
  const t = SU.ai.txt.trim(); if (!t) { toast('先把 AI 的回覆貼進來'); return }
  const r = suAiParse(t, suPx);
  if (r.err) { SU.ai.chk = { err: r.err }; suRender(); return }
  if (!r.rows.length) { SU.ai.chk = { err: '回覆裡沒有台股持股' + (r.chk.skip.length ? `（略過：${r.chk.skip.join('、')}）` : '') }; suRender(); return }
  SU.rows = r.rows; SU.ai.chk = r.chk; SU.ai.open = 0; suRender();
  toast(`已填進 ${r.rows.length} 檔${r.chk.rowWarn ? `，${r.chk.rowWarn} 檔要確認` : ''}`);
};
function suAiBox() {
  const c = SU.ai.chk;
  const res = !c ? '' : c.err ? `<div class="suk suk-w">⚠️ ${esc(c.err)}</div>` : `<div class="suk${c.rowWarn || (c.cost && !c.cost.ok) || (c.mv && !c.mv.ok) || c.warn.length ? ' suk-w' : ' suk-o'}">
<b>AI 讀到 ${c.n} 檔</b>，已填進下面。<b>請對照券商 App 再看一次</b>，AI 可能看錯數字。
${c.cost ? `<div>總成本：讀到的合計 ${suFmt(c.cost.sum)}，截圖上 ${suFmt(c.cost.tot)} ${c.cost.ok ? '✓' : '⚠️ 對不上，可能漏了或讀錯一檔'}</div>` : ''}
${c.mv ? `<div>總市值：股數 × 最近收盤 ${suFmt(c.mv.sum)}，截圖上 ${suFmt(c.mv.tot)} ${c.mv.ok ? '✓' : '⚠️ 差超過 5%（截圖如果是盤中或比較早的價格，會有差）'}</div>` : ''}
${c.rowWarn ? `<div>有 ⚠️ 的 ${c.rowWarn} 檔請確認股數、均價。</div>` : ''}
${c.warn.map(x => `<div>⚠️ ${esc(x)}</div>`).join('')}
${c.skip.length ? `<div>略過（不是台股）：${esc(c.skip.join('、'))}；美股在最後一步新增。</div>` : ''}
${c.note ? `<div>AI 備註：${esc(c.note)}</div>` : ''}</div>`;
  if (!SU.ai.open) return `<button class=suai onclick="suAiToggle()">📷 用券商截圖請 AI 幫你填（比較快）</button>${res}`;
  return `<div class=sub2><div class=suq style="margin-top:0">📷 用截圖請 AI 填</div>
<ol class=sul><li>打開券商 App 的「庫存」截圖（可以好幾張）。<b>先裁掉或遮住帳號、姓名。</b></li>
<li>按「複製提示詞」，貼到你用的 AI（ChatGPT、Gemini、Claude 都可以），附上截圖送出。</li>
<li>把 AI 的回覆整段貼到下面，按「讀取」。</li></ol>
<button onclick="suAiCopy()">📋 複製提示詞</button>
<details><summary class=h>看提示詞內容</summary><pre class=supre>${esc(SU_AI)}</pre></details>
<textarea rows=5 placeholder="把 AI 的回覆貼在這裡" oninput="suSet('ai.txt',this.value)">${esc(SU.ai.txt)}</textarea>
<div class=sux><button onclick="suAiToggle()">收起來</button><button class=pri onclick="suAiRead()">讀取</button></div>
<div class=h>讀取後會取代下面已經填的持股。App 不會上傳截圖或回覆，只把讀到的數字填進下面。</div></div>${res}`;
}

function suRender() {
  if (!SU) return; const L = suSteps(); if (!SU.cur || !L.includes(SU.cur)) SU.cur = L[0];
  const i = L.indexOf(SU.cur), first = SU.mode == 'first', loanW = SU.use.loan;
  const dots = first ? `<div class=sud>${L.map((s, k) => `<i class="${k < i ? 'ok' : k == i ? 'on' : ''}"></i>`).join('')}</div>` : '';
  let h = '';
  if (SU.cur == 'use') {
    h = `<h2>${first ? '歡迎使用投資帳本' : '⚙️ 功能設定'}</h2>
<div class=h>${first ? '先回答幾題，只留下你用得到的功能，約 3 分鐘。<b>資料只存在這支手機的瀏覽器</b>，不會上傳。' : '沒勾的功能會隱藏，資料不會刪掉，之後勾回來就會出現。'}</div>
<div class=suq>你想用來做什麼？</div>
${suOpt('', 1, '📊 記錄持股、看損益', '台股、美股的持股、損益、配息，每天自動更新收盤價', 1)}
${suOpt('use.loan', SU.use.loan, '💰 我有借錢投資（信貸）', '看借錢有沒有比「不借、每月定期定額」好，設定最多能虧多少')}
${suOpt('use.strat', SU.use.strat, '🧭 用策略管理買賣', '每檔寫下買進理由和停損，App 每天幫你檢查條件、提醒該做的事')}
${first ? `<div class=sua><button class=lnk onclick="suSimple()">只想試算「借錢投資划算嗎」？→ 簡易版</button>
<button class=lnk onclick="suDemo()">先看範例（虛構的示範帳本）</button>
<label class=lnk>已經有設定檔？匯入 JSON<input type=file accept=".json,application/json" onchange="suClose();imp(this)" style="display:none"></label></div>` : ''}`;
  } else if (SU.cur == 'loan') {
    const l = SU.loan;
    h = `<h2>💰 信貸條件</h2><div class=h>照貸款合約填。其他細節（每月收入支出、虧損上限、ETF 比例）之後在「💰 信貸」頁調整。</div>
<div class=sug><label>借款金額（萬）${suIn('loan.L', l.L, '例如 100', 'number')}</label><label>年期（年）${suIn('loan.Y', l.Y, '7', 'number')}</label>
<label>年利率（%）${suIn('loan.r', l.r, '例如 2.9', 'number', 'step=any')}</label><label>撥款日${suIn('loan.dd', l.dd, '', 'date')}</label>
<label>開辦費（元）${suIn('loan.fee', l.fee, '沒有填 0', 'number')}</label></div>
<div class=suq>借到的錢怎麼投入？</div>
<div class=sug><label>被動：長期持有 ETF（萬）${suIn('loan.Wp', l.Wp, '例如 50', 'number', 'step=any')}</label><label>主動：自己選股（萬）${suIn('loan.Wa', l.Wa, '例如 40', 'number', 'step=any')}</label></div>
<div class=h>剩下的當保留現金（付利息、跌時加碼）。</div>`;
  } else if (SU.cur == 'hold') {
    const ckd = suCkD();
    h = `<h2>📋 ${loanW ? '借錢之前就有的台股' : '現在的台股持股'}</h2>
<div class=h>打開券商 App 的「庫存」照著填。<b>成本均價</b>是券商顯示的每股均價（含手續費），損益才會和券商一樣。${loanW ? '借錢之後才買的，之後用「＋記交易」記。' : '之後的買賣用「＋記交易」記。'}</div>
${suAiBox()}
<div class=sur>${SU.rows.map((r, k) => `<div class=suw><div class=sux>${suIn(`rows.${k}.n`, r.n, '代號，例如 0050', 'text', 'autocomplete=off autocapitalize=characters')}<button class=sdel onclick="suDel(${k})" aria-label="刪除">✕</button></div>
<div class=h id=suN${k}>${esc(suRowInfo(r))}</div>
<div class=sux>${suIn(`rows.${k}.q`, r.q, '股數（1 張＝1000）', 'number')}${suIn(`rows.${k}.avg`, r.avg, '成本均價（元／股）', 'number', 'step=any')}</div>
<div class=sux><select onchange="suSet('rows.${k}.ac',this.value)"><option value="" ${!r.ac ? 'selected' : ''}>自動（ETF＝${loanW ? '被動' : '長期持有'}，個股＝${loanW ? '主動' : '自己選股'}）</option><option value=p ${r.ac == 'p' ? 'selected' : ''}>${loanW ? '被動部位' : '長期持有'}</option><option value=a ${r.ac == 'a' ? 'selected' : ''}>${loanW ? '主動部位' : '自己選股'}</option></select></div></div>`).join('')}</div>
<button onclick="suAdd()">＋再加一檔</button>
<div class=h style="margin-top:8px">起算價用${loanW ? '撥款日' : '最近一個交易日'}的收盤價${ckd ? `（目前資料到 ${ckd.slice(5).replace('-', '/')}）` : ''}${loanW ? '；撥款日比較早的話，之後到「💰 信貸 → 撥款前狀態」把收盤價改成撥款日那天' : ''}。沒有持股或想之後再填，直接按「下一步」。美股在最後一步新增。</div>`;
  } else {
    const n = suRows().length;
    h = `<h2>✅ 差不多了</h2>
<div class=h>${n ? `會記下 ${n} 檔台股持股。` : '還沒有台股持股，之後用「＋記交易」記。'}${SU.use.loan ? '信貸條件會存進「💰 信貸」。' : ''}</div>
<div class=suq>三件事讓你用得更順</div>
<ol class=sul><li><b>備份</b>：資料只存在這個瀏覽器，換手機或清除瀏覽資料就會不見。按「開始使用」後到最下面「⬇️ 匯出設定檔」存一份到雲端硬碟，之後每月存一次。</li>
<li><b>加入主畫面</b>：iPhone 用 Safari 按「分享 → 加入主畫面」；Android 用 Chrome 按右上「⋮ → 加入主畫面」。之後從圖示打開就像 App。</li>
<li><b>有美股</b>：到「📊 資產 → 美股」按「＋新增美股帳戶」，照券商填持股。</li></ol>
<div class=h>之後想改顯示哪些功能，按最下面的「⚙️ 功能設定」。看不懂的地方按 ⓘ 或「📖 使用說明」。</div>`;
  }
  const last = SU.cur == 'done', nav = SU.mode == 'use'
    ? `<button onclick="suClose()">取消</button><button class=pri onclick="suSaveUse()">儲存</button>`
    : `${i ? `<button onclick="suGo(-1)">上一步</button>` : `<span></span>`}<button class=pri onclick="${last ? 'suFinish()' : 'suGo(1)'}">${last ? '開始使用' : '下一步'}</button>`;
  $('suBody').innerHTML = dots + h + `<div class=sun>${nav}</div>`;
}

// 只改顯示哪些功能
window.suSaveUse = () => {
  const was = suUse(); S.use = { loan: SU.use.loan, strat: SU.use.strat };
  if (S.use.strat && was && !was.strat && !(S.strategies || []).length && typeof stSeed == 'function') stSeed(S);
  save(); suClose(); build(); suApply();
  toast(S.use.loan && !(+S.L > 0) ? '已顯示「💰 信貸」：到信貸頁填信貸條件' : '已更新顯示的功能');
};

// 完成：寫進設定（只用原本的欄位）
window.suFinish = () => {
  const u = SU.use, l = SU.loan, ckd = suCkD();
  S.ui = 'pro'; S.use = { loan: u.loan, strat: u.strat };
  if (u.loan) {
    S.L = suNum(l.L); S.Y = suNum(l.Y); S.rates = [{ k: 1, r: suNum(l.r) }]; S.dd = l.dd; S.fee = suNum(l.fee) || 0;
    S.Wp = suNum(l.Wp) || 0; S.Wa = suNum(l.Wa) || 0;
  } else { S.L = 0; S.Wp = 0; S.Wa = 0; S.fee = 0; S.dd = ckd && ckd <= TODAY ? ckd : TODAY }
  const rows = suRows().map(r => { const c = cU(r.n), q = suNum(r.q), avg = suNum(r.avg), px = suPx(c) || avg || '';
    return { ac: r.ac || (suEtf(c) ? 'p' : 'a'), n: c, q, px, c0: avg ? Math.round(avg * q) : '' } });
  if (rows.length) { S.init = rows; S.initMode = 'detail' } else { S.init = []; S.initMode = 'none' }
  if (!u.strat && suSeedOnly()) S.strategies = [];
  try { norm(S) } catch (e) {}
  ls('lcg', '1'); ls('lcw', 'as');
  save(); suClose(); build(); suApply(); try { tab(defTab()); setWs('as') } catch (e) {}
  if (typeof pxLoad == 'function') setTimeout(() => pxLoad(0), 300);
  toast(rows.length ? `已記下 ${rows.length} 檔持股` : '設定好了，用「＋記交易」記第一筆');
};
