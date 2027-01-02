// ✏️ 策略編輯器（2027-01-02）：條件用選的、填數字，邊改邊看今天全市場幾檔符合、差一項的有誰
// 改的是策略的文字（選什麼、何時買、不買、買多少、何時賣），存下來和自己打字的一樣（寫法在 check.js 的 CK_ATOMS），舊策略不用改；沒動到的行一個字都不改。
// 草稿放在 SE，按存檔才寫進策略（新版本要寫原因）。只顯示檔數，不顯示報酬，免得挑到剛好適合過去的數字。
// 投資帳本｜資產・策略・信貸｜https://ryanjj1111.github.io/Loan-Investment-Calculator/
// 依賴 strategy-engine.js（stConds、stNewStrategy、stSnapOf）、check.js（ckParse、ckEval、exRules）、strategy-ui.js（stBuild）、watch.js（wlAdd）

// ---------- 可以選的條件 [小標籤, 寫法, 1＝要先補資料]；數字之後都能改。加新的判斷寫法時，這裡也要加
const SE_CAT = [
  ['基本面', [['基', '月營收年增率連 3 個月 > 20%'], ['基', '月營收年增率 > 20%'], ['基', '月營收創新高'], ['基', '月營收年增率由負轉正'], ['基', '月營收衰退幅度連 3 個月收斂'], ['基', '月營收年增率連 3 個月放緩'], ['基', '同產業月營收年增率中位數連 2 個月改善'],
    ['基', '毛利率沒有連 2 季下滑'], ['基', '毛利率持平或上升'], ['基', '近 4 季 EPS 合計 > 0'], ['基', '近 3 年 EPS 穩定'], ['基', '負債比 < 50%'], ['基', '自由現金流為正'],
    ['基', '法人預估明年 EPS 年增 ≥ 15%（前瞻資料）', 1], ['基', '近 3 個月法人 EPS 預估沒有下修（前瞻資料）', 1], ['基', '最近一次法說營收與毛利率展望不低於持平（前瞻資料）', 1], ['基', '所屬主題需求展望不是向下（主題指標）', 1],
    ['基', '產業有 2 年以上結構性成長（股票屬性）', 1], ['基', '不是景氣循環股（股票屬性）', 1], ['基', '景氣循環產業（股票屬性）', 1], ['基', '產業龍頭或寡占（股票屬性）', 1], ['基', '除息前 5 個交易日']]],
  ['估值', [['基', '本益比 ≤ 近 5 年本益比中位數'], ['基', '本益比降到 15 倍以下'], ['基', '股價淨值比落在近 10 年區間的下 1/3'], ['基', '殖利率 ≥ 4%'], ['基', '近 3 年平均配息率 > 50%'], ['技', '賺賠比 < 1.5']]],
  ['籌碼', [['籌', '投信近 10 日合計買超'], ['籌', '投信近 10 日合計買超 ≥ 近 20 日平均成交量的 5%'], ['籌', '投信連 3 日買超'], ['籌', '投信由賣轉買，連買 2 日'], ['籌', '投信連 3 日賣超'],
    ['籌', '融資餘額近 20 日沒有增加'], ['籌', '融資餘額近 10 日減少 ≥ 5%'], ['籌', '融資餘額近 10 日增加超過 20%'], ['籌', '千張大戶持股比例連 2 週上升'], ['籌', '千張大戶持股比例近 1 週沒有下降'], ['籌', '近 20 日平均成交量 ≥ 1,000 張'], ['技', '成交量 > 20 日均量 2 倍']]],
  ['技術', [['技', '收盤站上月線'], ['技', '股價位於季線與半年線之上'], ['技', '收盤在季線 ±3% 內'], ['技', '收盤 ≤ 月線 +5%'], ['技', '收盤低於季線 10% 以上'], ['技', '距季線乖離 > 15%'], ['技', '季線走平或上彎'], ['技', '突破前 20 日高點'], ['技', '突破前波高點'],
    ['技', '從 52 週高點回落 ≥ 20%'], ['技', '連 3 日不創 20 日新低'], ['技', 'RSI < 30'], ['技', 'RSI > 70'], ['技', 'RSI 介於 50～70'], ['技', 'RSI 跌破 30 後回升到 40 以上'], ['技', 'MACD 柱狀體由負轉正']]],
  ['大盤', [['盤', '加權指數站上季線'], ['盤', '大盤從高點回檔 ≥ 10%'], ['盤', '外資單日賣超達年度前 10 大']]]];
// 何時賣 [標題, 條件, 預設動作]
const SE_ACT = ['全部賣出', '賣出一半', '重新評估'];
const SE_EXIT = [['停損', '跌破均價 −15%', 0], ['跌破均線', '收盤跌破季線', 0], ['跌破均線', '收盤跌破季線 −5%', 0], ['移動停利', '從最高收盤回落 15%', 0], ['停利', '回到前高', 1], ['停利', '本益比到近 5 年區間上緣', 1], ['停利', '股價淨值比到近 10 年區間上 1/3', 1], ['停利', '殖利率降到 3% 以下', 1],
  ['理由失效', '月營收年增率轉負連 2 個月', 0], ['理由失效', '月營收年增率連 3 個月放緩', 1], ['理由失效', '毛利率連 2 季下滑', 0], ['理由失效', 'EPS 連 2 季年減', 0], ['理由失效', '法人 EPS 預估下修 > 10%', 0], ['理由失效', '近 3 年平均配息率降到 40% 以下', 0], ['理由失效', '同產業月營收年增率中位數連 2 個月轉弱', 1],
  ['籌碼反轉', '投信連 3 日賣超', 1], ['籌碼反轉', '融資餘額比進場時多', 1], ['減碼', '占主動部位 > 25%', 1], ['期限', '持有超過 12 個月', 2]];

// ---------- 文字 ↔ 一行一行。k：h 標題、i 條件、x 其他（說明文字，照原樣留著）
let SE = null, SED = {}, SEV = new Map(), SEVK = '', SEQ = 0, SEDT = 0;
const seHead = s => { const h = s.match(/^【([^】：:]+)[：:]?([^】]*)】(.*)$/); if (!h) return null; const r = h[2].trim(), sec = h[1].trim(), n = r.match(/至少\s*(\d+)/); return { sec, rule: r, tail: h[3], need: /不買|不進場/.test(sec) ? 'none' : /全部/.test(r) ? 'all' : n ? +n[1] : 0 }; };
function seParse(txt, f) {
  return String(txt || '').split('\n').map(raw => { const s = raw.trim(), h = seHead(s), id = f[0] + (SE ? SE.n++ : 0);
    if (h) return { id, k: 'h', f, raw, raw0: raw, ...h, need0: h.need };
    const m = raw.match(/^(\s*)(\d+)([.、．)]\s*)(.+?)(\s*)$/); if (m) return { id, k: 'i', f, pre: m[1], no: m[2], sep: m[3], t: m[4], t0: m[4], end: m[5] };
    return { id, k: 'x', f, raw } }) }
// 分組：每個標題和它下面的條件（沒有標題就直接寫條件的，算一組沒有名字的）
function seGroups(L) { const G = []; let g = null; for (const l of L) { if (l.k == 'h') { g = { h: l, items: [] }; G.push(g) } else if (l.k == 'i') { if (!g) { g = { h: null, items: [], f: l.f }; G.push(g) } g.items.push(l) } } return G }
const seOn = g => g.items.filter(x => !x.off);
// 存回文字：關掉的條件拿掉；有加或有拿掉才重編號（「何時賣」不重編：論點的「不照做」「不適用」是記規則的編號，編號變了會跑到別條）；整組條件都拿掉就連標題一起拿掉；「至少 N 項」不超過剩下的項數
function seOut(L) { const drop = new Set(), no = new Map(), hd = new Map();
  for (const g of seGroups(L)) { const on = seOn(g); if (g.h && g.items.length && !on.length) drop.add(g.h);
    if (L[0].f != 'exit' && (on.length != g.items.length || g.items.some(x => x.t0 == null))) on.forEach((x, i) => no.set(x, String(i + 1)));
    if (g.h && typeof g.h.need == 'number' && g.h.need > on.length && on.length) hd.set(g.h, g.h.raw.replace(/至少\s*\d+/, `至少 ${on.length}`)) }
  return L.filter(l => !drop.has(l) && !(l.k == 'i' && l.off)).map(l => l.k == 'i' ? l.pre + (no.get(l) || l.no) + l.sep + l.t + l.end : hd.get(l) || l.raw).join('\n') }
const seTxt = () => ({ screen: seOut(SE.L.screen), entry: seOut(SE.L.entry), exit: seOut(SE.L.exit) });
const seFind = id => { for (const f of ['screen', 'entry', 'exit']) { const l = SE.L[f].find(x => x.id == id); if (l) return l } return null };
// 草稿變成策略物件（判斷、算檔數用）
const seSt = o => Object.assign({}, SE.st, { stopPct: seStop() }, o || seTxt());

// ---------- 句子裡可以改的數字、可以換的詞。改了之後 App 還要看得懂（看得懂的段數不能變）才算可以改
function seSig(P) { if (!P) return '0/1'; if (typeof P == 'function') return '1/0'; let a = 0, b = 0; const add = s => { const [x, y] = s.split('/'); a += +x; b += +y };
  if (P.kof) P.parts.forEach(p => add(seSig(p.P))); else P.or.forEach(f => f ? a += f.length : b++); return a + '/' + b }
const seSigT = (t, ex) => ex ? exRules({ exit: '1. ' + t }).map(x => seSig(ckAuto(exNorm(x.cond)) ? ckParse(exNorm(x.cond)) : null)).join('|') : ckAuto(t) ? seSig(ckParse(t)) : '0/1';
const seAuto = (t, ex) => /[1-9]\d*\/\d/.test(seSigT(t, ex));
const seFmt = v => { const x = +(+v).toFixed(2); return x >= 1000 ? x.toLocaleString('en-US') : String(x) };
function seNums(t, ex) { const out = [], mask = t.replace(/〔[^〕]*〕|（[^）]*）|\([^)]*\)/g, m => '＿'.repeat(m.length)), sg = seSigT(t, ex); if (!seAuto(t, ex)) return out;
  for (const m of mask.matchAll(/\d[\d,]*(?:\.\d+)?/g)) { const i = m.index, s = m[0].replace(/,+$/, ''), rest = mask.slice(i + s.length), v = +s.replace(/,/g, '');
    // 改了也沒有作用的數字：3 項中、第 1 批、均量固定 20 日
    if (/^\s*(項中|日平均成交量的|日均量|\/)/.test(rest) || /[第\/]\s*$|[>＞<＜≥≤]\s*[−-]\s*$/.test(mask.slice(0, i))) continue;
    const put = x => t.slice(0, i) + seFmt(x) + t.slice(i + s.length), fine = x => seSigT(put(x), ex) == sg && ckN(put(x)) != ckN(t), u = (rest.match(/^\s*(%|張|倍|大)/) || [])[1] || '';
    if (fine(v + 1) && fine(v + 2)) out.push({ i, s, v, u, put, fine });
    else { const op = [10, 20].filter(x => x == v || fine(x)); if (op.length > 1) out.push({ i, s, v, u, put, fine, op }) } }
  return out }
// − ＋ 的下一個數字：照常用的刻度走，不在刻度上的跳到最近的一格
const SE_LAD = { '%': [0, 1, 2, 3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 50, 60, 70, 80, 90, 100], '張': [100, 200, 300, 500, 1000, 2000, 3000, 5000, 10000], '倍': [6, 8, 10, 12, 15, 18, 20, 25, 30, 40, 50], '大': [3, 5, 10, 20, 30] }, SE_LADG = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 100];
function seNext(n, t, d) { const by = s => { const x = +(n.v + d * s).toFixed(2); return x >= s ? x : null }; if (n.op) { const j = n.op.indexOf(n.v) + d; return n.op[j] ?? null }
  if (/殖利率|賺賠比/.test(t) || n.u == '倍' && n.v < 6) return by(.5); if (/RSI/.test(t)) return by(5); const L = n.u == '%' && /年增|配息率|負債比/.test(t) ? SE_LADG : SE_LAD[n.u]; if (!L) return by(1); return d > 0 ? L.find(x => x > n.v) ?? null : [...L].reverse().find(x => x < n.v) ?? null }
const SE_SWAP = [['月線', '季線', '半年線'], ['投信或外資', '投信', '外資']];
function seSwaps(t, ex) { const sg = seSigT(t, ex), out = []; if (!seAuto(t, ex)) return out;
  for (const W of SE_SWAP) { let r = t; const hit = W.slice().sort((a, b) => b.length - a.length).filter(w => { const h = r.includes(w); r = r.split(w).join('＿'); return h }); if (hit.length != 1) continue;
    const op = W.filter(w => w == hit[0] || (x => seSigT(x, ex) == sg && seAuto(x, ex))(t.split(hit[0]).join(w))); if (op.length > 1) out.push({ cur: hit[0], op }) }
  return out }
const SE_ACC = /(連\s*\d+\s*個月\s*[>＞]\s*-?\d+(?:\.\d+)?\s*[%％])(\s*且加速)?(?=$|[，,、；;（(])/;

// ---------- 全市場的判斷：每個條件一排結果（1 符合、0 不符合、-1 缺資料或要自己判斷），算過的留著
let SEU = { k: '', L: [] };
function seUni() { if (typeof CK == 'undefined' || !CK || !CK.s) return []; const k = (CK._t || '') + CK.d; if (SEU.k != k) { const j = CK.f.indexOf('jp'); SEU = { k, L: Object.keys(CK.s).filter(c => /^\d{4}$/.test(c) && !(j >= 0 && CK.s[c][j])) } } return SEU.L }
const seKey = (t, st) => ckN(t) + (/賺賠比/.test(t) ? `|${st.stopPct}|${st.stopTech || ''}` : '') + (ckAuto(t) ? '' : '|手動');
function seVec(t, st) { const k = seKey(t, st); let v = SEV.get(k); if (v) return v; const U = seUni(); v = { a: new Int8Array(U.length).fill(-1), y: 0, n: 0, u: 0, man: !ckAuto(t), miss: '' };
  if (v.man) v.u = U.length; else U.forEach((c, i) => { const r = ckEval(c, t, st), x = r ? r.v === true ? 1 : r.v === false ? 0 : -1 : -1; v.a[i] = x; x > 0 ? v.y++ : x == 0 ? v.n++ : (v.u++, v.miss = v.miss || (r && r.miss) || '') }); SEV.set(k, v); return v }
const seMkt = t => /大盤|加權指數|外資單日賣超/.test(t) && !/〔(技|籌|基)〕/.test(t.replace(/^〔.〕/, ''));
// 一條條件右邊的字
function seCnt(v, t) { if (!v) return '…'; if (v.man) return '自己判斷'; const N = v.y + v.n + v.u; if (!N) return '—'; if (!v.y && !v.n) return '要先補資料'; if (seMkt(t) && (v.y + v.u == N || v.n + v.u == N)) return v.y ? '今天成立' : '今天沒成立'; return v.y.toLocaleString('en-US') + ' 檔' }
// 整個策略：ok 條件都符合、wait 只差資料或要自己判斷、near 剛好差一項（by 照差哪一項分）。規則和 eval.js 的 evCheck 一樣（不含個人的上限檢查；依序加碼只看第 1 批，還沒到就算不符合）
function seTotal(st) { const U = seUni(), R = { N: U.length, ok: [], wait: [], near: 0, by: new Map(), mk: '', n: 0 }, G = [];
  for (const g of stConds(st)) { const its = g.need != 'none' && /依序/.test(g.rule || '') ? g.items.slice(0, 1) : g.items, ord = its !== g.items, n = g.need == 'none' ? 0 : ord ? 1 : g.need == 'all' ? its.length : Math.min(+g.need || 0, its.length); if (g.need != 'none' && !n) continue;
    G.push({ none: g.need == 'none', n, sec: g.sec, its, K: its.map(t => its.find(x => ckN(x) == ckN(t))), V: its.map(t => seVec(t, st).a) }); R.n += its.length;
    if (g.need != 'none' && n == its.length) for (const t of its) { const v = seVec(t, st); if (seMkt(t) && !v.y && v.n) R.mk = t } }
  U.forEach((c, i) => { const F = new Set(); let p = 0, m = 0;   // m：「至少幾項」那組差的項數，差 2 項以上就不算差一項
    for (const g of G) { if (g.none) { g.V.forEach((a, j) => { if (a[i] == 1) F.add('不買：' + g.its[j]) }); continue }
      let ok = 0, bad = 0; for (const a of g.V) a[i] == 1 ? ok++ : a[i] == 0 ? bad++ : 0; if (ok >= g.n) continue;
      if (g.its.length - bad < g.n) { if (g.n == g.its.length) g.V.forEach((a, j) => { if (a[i] == 0) F.add(g.K[j]) }); else { F.add(`${g.sec}：還沒到 ${g.n} 項`); m += g.n - (g.its.length - bad) - 1 } } else p += g.n - ok }
    if (!F.size) (p ? R.wait : R.ok).push(c); else if (F.size + m == 1) { const [k] = F; R.near++; if (!R.by.has(k)) R.by.set(k, []); R.by.get(k).push(c) } });
  return R }

// ---------- 草稿
const seStNew = () => stNewStrategy(S, { name: '', term: '中', logic: '', screen: '【選什麼：全部符合】\n1. 近 20 日平均成交量 ≥ 1,000 張', entry: '【何時買：至少 1 項】\n1. 收盤站上月線\n【買多少】分 2 批、每批 1/2', exit: '1. 停損：跌破均價 −15%，全部賣出', holdMin: 3, holdMax: 12, capStock: ST_CAP.stock, capGroup: ST_CAP.group, stopPct: 15, riskPct: 1 });
window.seOpen = id => { const st = id ? stStrat(S, id) : seStNew(); if (!st) return;
  // 上次還沒存的草稿（每個策略各留一份，重新整理才會清掉）接著改；App 裡的文字已經在別的地方改過就不接
  const o = SED[id || '']; SEV = new Map(); if (o) { SE = o; if (seDirty() && (!id || o.live == seLive(st))) { SE.view = 'main'; SE.tx = ''; seDraw(1); toast('接著上次還沒存檔的修改', 0); return } if (seDirty()) toast('這個策略在別的地方改過，上次沒存檔的修改不接了', 1) }
  const h = (st.hist || []).slice(-1)[0], snap = id && h && h.snap ? h.snap : st;
  SE = { id: id || '', st: Object.assign({}, st), n: 1, live: seLive(st), snap: { screen: snap.screen || '', entry: snap.entry || '', exit: snap.exit || '', stopPct: snap.stopPct }, old: id && typeof stDirty == 'function' && stDirty(st) ? 1 : 0, view: 'main', ex: '', foc: {}, name: '', term: '中', logic: '', why: '', add: null };
  SE.L = { screen: seParse(st.screen, 'screen'), entry: seParse(st.entry, 'entry'), exit: seParse(st.exit, 'exit') }; if (!id) { const a = SE.L.screen.find(x => x.k == 'i'); SE.ex = a ? a.id : '' } SED[id || ''] = SE; seDraw(1) };
// 放棄這次的修改，回到存檔的樣子
window.seReset = () => { if (!confirm(SE.id ? '放棄這次的修改，回到存檔的樣子？' : '清空，重新開始？')) return; const id = SE.id; delete SED[id]; SE = null; seOpen(id) };
const seLive = st => [st.screen, st.entry, st.exit, st.stopPct].join('\u0001');
// 停損 %：「何時賣」的停損數字改了，預設停損原本和它一樣的話一起改（不然買進時算的停損會和規則不同）
const seStopN = t => { const m = String(t || '').match(/停損[^\n]*?跌破(?:策略)?均價\s*[−-]\s*(\d+(?:\.\d+)?)\s*%/); return m ? +m[1] : null };
function seStop() { const a = seStopN(SE.L.exit.map(l => l.raw0 || (l.t0 != null ? l.pre + l.no + l.sep + l.t0 : '')).join('\n')), b = seStopN(seOut(SE.L.exit)), p = num(SE.st.stopPct); return !SE.id ? b ?? p : b != null && a != null && p === a ? b : SE.st.stopPct }
// 改了什麼：[種類, 舊, 新]
function seChg() { const out = [], nm = g => g.h ? g.h.sec : '條件';
  for (const f of ['screen', 'entry', 'exit']) { const G = seGroups(SE.L[f]);
    for (const g of G) { const w = f == 'exit' ? '何時賣' : nm(g), on = seOn(g).length; if (g.h && g.h.raw0 != null && on) { const n = typeof g.h.need == 'number' && g.h.need ? Math.min(g.h.need, on) : g.h.need; if (n !== g.h.need0) out.push([w, seNeedN(g.h.need0), seNeedN(n)]) }
      for (const x of g.items) { if (x.t0 == null) { if (!x.off) out.push([w, '', x.t]) } else if (x.off) out.push([w, x.t0, '']); else if (x.t != x.t0) out.push([w, x.t0, x.t]) } } }
  if (SE.buy0 != null && SE.buy0 !== seBuyT()) out.push(['買多少', SE.buy0, seBuyT()]);
  const p = seStop(); if (SE.id && String(p ?? '') != String(SE.st.stopPct ?? '')) out.push(['預設停損', SE.st.stopPct + '%', p + '%']);
  return out }
const seNeedN = n => n == 'all' ? '全部符合' : typeof n == 'number' && n ? `至少 ${n} 項` : '沒有門檻';
const seDirty = () => !!SE && (seChg().length > 0 || !SE.id && !!(SE.name || SE.logic));
// 兩段文字只有中間不同：拆成 [前, 舊, 新, 後]，數字整個算
function seDiff(a, b) { const D = /[\d.,]/; let i = 0; while (i < a.length && i < b.length && a[i] == b[i]) i++; while (i && D.test(a[i - 1]) && (D.test(a[i] || '') || D.test(b[i] || ''))) i--;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] == b[b.length - 1 - j]) j++; while (j && D.test(a[a.length - j]) && (D.test(a[a.length - j - 1] || '') || D.test(b[b.length - j - 1] || ''))) j--; return [a.slice(0, i), a.slice(i, a.length - j), b.slice(i, b.length - j), a.slice(a.length - j)] }

// ---------- 畫面
const seTagOf = t => (t.match(/〔(基|技|籌|盤)〕/) || [])[1] || (/大盤|加權指數|外資單日/.test(t) ? '盤' : /投信|外資|融資|大戶|平均成交量/.test(t) ? '籌' : /線|RSI|MACD|高點|低點|新低|突破|乖離|成交量|賺賠比/.test(t) ? '技' : '基');
const seT = t => /〔(基|技|籌|盤)〕/.test(t) ? ckT(t) : ckT(`〔${seTagOf(t)}〕${t}`), sePl = t => String(t).replace(/〔.〕/g, '');
const seOk = on => `<svg width=14 height=14 viewBox="0 0 14 14" fill=none stroke=currentColor stroke-width=2 stroke-linecap=round stroke-linejoin=round aria-hidden=true>${on ? '<path d="M3 7.5l2.8 2.8L11 4.5"/>' : ''}</svg>`;
const seSv = (t, tag) => `<span class=sen data-sv="${esc(t)}">${seCnt(SEV.get(seKey(t, seSt())), t)}</span>`;
function seHd(t, back, rt) { return `<div class="ovh seh">${back ? `<button class=lk onclick="seGo('main')"><span data-e="✕">返回</span></button>` : '<button onclick="seClose()">✕</button>'}<b>${t}</b><span class=ser>${rt || ''}</span></div>` }
// 改數字、換詞：id 是條件的編號，或 'new'（加條件畫面上正在填的那一條）
const seNo = x => x === SE.add ? /不買|不進場/.test(SE.add.sec) : seGroups(SE.L[x.f]).some(g => g.h && g.h.need == 'none' && g.items.includes(x));
const seGet = id => id == 'new' ? SE.add : seFind(id), seEx = x => x === SE.add ? SE.add.to == 'exit' : x.f == 'exit';
function seEdit(x, id) { const ex = seEx(x), N = seNums(x.t, ex); let at = 0, h = ''; const mask = x.t;
  N.forEach((n, k) => { h += esc(mask.slice(at, n.i)).replace(/〔.〕/g, '') + `<span class=sed><button aria-label="調低" onclick="seStep('${id}',${k},-1)">−</button><input type=text inputmode=decimal aria-label="數字" value="${esc(n.s)}" onchange="sePut('${id}',${k},this.value,1)"><button aria-label="調高" onclick="seStep('${id}',${k},1)">＋</button></span>`; at = n.i + n.s.length });
  h = `<div class=ses>${N.length ? h + esc(mask.slice(at)) : esc(sePl(x.t))}</div>`;
  for (const w of seSwaps(x.t, ex)) h += `<div class=chips>${w.op.map(o => `<button class="${o == w.cur ? 'pri' : ''}" onclick="seSwap('${id}','${w.cur}','${o}')">${o}</button>`).join('')}</div>`;
  const ac = x.t.match(SE_ACC); if (ac && !ex) h += `<label class=ck><input type=checkbox ${ac[2] ? 'checked' : ''} onchange="seAcc('${id}',this.checked)">而且要一個月比一個月高</label>`;
  if (!ex && N.length && !seMkt(x.t)) { const k = Math.min(SE.foc[id] ?? N.length - 1, N.length - 1), n = N[k], V = [n.v]; let v = n; for (let i = 0; i < 2; i++) { const d = seNext(Object.assign({}, n, { v: V[0] }), x.t, -1); if (d == null || !n.fine(d)) break; V.unshift(d) } for (let i = 0; i < 3; i++) { const d = seNext(Object.assign({}, n, { v: V[V.length - 1] }), x.t, 1); if (d == null || !n.fine(d)) break; V.push(d) }
    if (V.length > 1) h += `<div class=h>換個數字，只看這一條，今天${seNo(x) ? '會擋掉' : '會剩'}幾檔</div><div class=seb>${V.map(d => `<button class="${d == n.v ? 'on' : ''}" onclick="sePut('${id}',${k},'${d}')"><span>${seFmt(d)}${esc(n.u == '%' ? '%' : '')}</span><i data-sb="${esc(n.put(d))}"></i><em data-sv="${esc(n.put(d))}" data-n=1>…</em></button>`).join('')}</div>` }
  const v = ex ? null : SEV.get(seKey(x.t, seSt())); if (v && !v.man && v.u && v.u > (v.y + v.n + v.u) * .3) h += `<div class=wn>${v.u.toLocaleString('en-US')} 檔缺資料，不能判斷${v.miss ? `（例如：${esc(v.miss.slice(0, 40))}）` : ''}</div>`;
  if (!seAuto(x.t, ex)) h += `<div class=wn>App 看不懂這一條，要自己判斷，不會算進檔數。</div>`;
  return h }
function seRow(x) { const open = SE.ex == x.id, ex = x.f == 'exit', t = ex ? esc(x.t) : seT(x.t);
  return `<div class="sei ${x.off ? 'off' : ''}"><div class=sel><button class="sek ${x.off ? '' : 'on'}" aria-pressed=${x.off ? 'false' : 'true'} aria-label="${x.off ? '打開' : '先關掉'}：${esc(sePl(x.t))}" onclick="seTog('${x.id}')">${seOk(!x.off)}</button><div class=set role=button tabindex=0 onclick="seOpenIt('${x.id}')">${t}</div>${ex ? `<span class=sen>${seAuto(x.t, 1) ? '' : '自己判斷'}</span>` : seSv(x.t)}</div>
  ${open && !x.off ? `<div class=sex>${SE.tx == x.id ? `<textarea rows=3 id=seTx>${esc(x.t)}</textarea><div class=asbtn><button class=pri onclick="seTxOk('${x.id}')">改好了</button><button onclick="seTxt1('')">取消</button></div>` : seEdit(x, x.id) + `<div class=asbtn><button onclick="seTxt1('${x.id}')">改文字</button><button onclick="seDel('${x.id}')">拿掉這一條</button></div>`}</div>` : ''}</div>` }
function seMain() { const st = SE.st, h = [], miss = [], L = SE.L;
  h.push(seHd(SE.id ? '編輯策略' : '新策略', 0, SE.id ? '<button class=lk onclick="seText()">改用文字</button>' : ''));
  if (SE.id) h.push(`<div class=sename><b>${esc(st.id)} ${esc(st.name)}</b><span class=h>${st.term ? esc(st.term) + '期・' : ''}v${st.ver}${seDirty() ? '，修改中 <button class=lk onclick="seReset()">放棄修改</button>' : ''}</span></div>`);
  else h.push(`<div class=sec><label>策略名稱<input value="${esc(SE.name)}" oninput="SE.name=this.value" placeholder="例如：營收成長"></label><label>期別<select onchange="SE.term=this.value">${ST_TERM.map(([k, l]) => `<option value="${k}" ${SE.term == k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>為什麼這樣會賺錢（一兩句）<textarea rows=2 oninput="SE.logic=this.value" placeholder="這個策略賺的是什麼錢？">${esc(SE.logic)}</textarea></label></div>`);
  for (const f of ['screen', 'entry']) for (const g of seGroups(L[f])) { const nb = g.h && g.h.need == 'none', sec = g.h ? g.h.sec : f == 'screen' ? '選什麼' : '何時買'; if (g.h && !g.items.length && !/選什麼|何時買|不買/.test(sec)) continue;
    const at = g.h && typeof g.h.need == 'number' && g.h.need > 0, n = seOn(g).length, need = at ? Math.min(g.h.need, Math.max(1, n)) : 0, ord = g.h && /依序/.test(g.h.rule);
    h.push(`<div class=sec><div class=sehd><b>${esc(sec)}</b><span class=h>${nb ? '有一項成立就不買' : ord ? '依序加碼，檔數只看第 1 批' : at ? `${n} 項裡至少 <button aria-label="少一項" onclick="seNeed('${g.h.id}',-1)">−</button> <b class=ok>${need}</b> <button aria-label="多一項" onclick="seNeed('${g.h.id}',1)">＋</button> 項` : g.h && g.h.need == 'all' ? `全部都要符合${f == 'entry' && g.items.length > 1 ? ` <button class=lk onclick="seNeed('${g.h.id}',0)">改成至少幾項</button>` : ''}` : '沒有寫門檻，不列入判斷'}</span></div>${g.items.map(seRow).join('')}<button class=sea onclick="seAdd('${g.h ? g.h.id : f}')">＋ 加條件</button></div>`) }
  const has = r => [...L.screen, ...L.entry].some(l => l.k == 'h' && r.test(l.sec)); if (!has(/選什麼/)) miss.push(['選什麼', '選什麼']); if (!has(/何時買|進場|加碼/)) miss.push(['何時買', '何時買']); if (!has(/不買|不進場/)) miss.push(['不買', '不買的條件']);
  if (miss.length) h.push(`<div class=asbtn>${miss.map(([k, l]) => `<button onclick="seAdd('+${k}')">＋ ${l}</button>`).join('')}</div>`);
  const B = seBuyT();
  h.push(`<div class=sec><div class=sehd><b>買多少</b></div>${SE.tx == 'buy' ? `<textarea rows=3 id=seTx>${esc(B || '分 2 批、每批 1/2')}</textarea><div class=h>寫「分 N 批」會自動建立分批計畫。</div><div class=asbtn><button class=pri onclick="seBuyOk()">改好了</button><button onclick="seTxt1('')">取消</button></div>` : `<div class=sebuy role=button tabindex=0 onclick="seTxt1('buy')">${B ? esc(B) : '還沒寫'} <span class=h>改 ›</span></div>`}</div>`);
  h.push(`<div class=sec><div class=sehd><b>何時賣</b><span class=h>先到的先做</span></div>${L.exit.filter(l => l.k == 'i').map(seRow).join('')}<button class=sea onclick="seAdd('exit')">＋ 加賣出條件</button></div>`);
  const x = ['screen', 'entry', 'exit'].flatMap(f => L[f]).filter(l => l.k == 'x' && l.raw.trim()).length; if (x) h.push(`<div class=h>另外有 ${x} 行說明文字，會照原樣留著（按「改用文字」可以看）。</div>`);
  h.push('<div class=sef id=seFt></div>'); return h.join('') }
// 最下面的總檔數
function seFoot() { const st = seSt(), U = seUni(), T = stConds(st).flatMap(g => g.items);
  const bt = `<div class=asbtn><button onclick="seGo('list')">看名單</button><button class=pri onclick="seGo('save')">存檔</button></div>`;
  if (!U.length) return `<div class=h>還沒讀到檢核資料，先不算檔數；照樣可以改和存檔。</div>${bt}`;
  if (T.some(t => !SEV.has(seKey(t, st)))) return `<div class=sefn><b>…</b><span class=h>計算中</span></div>${bt}`;
  const r = seTotal(st), ok = r.ok.length, f = x => x.toLocaleString('en-US');
  const tip = !r.n ? '還沒有條件。' : r.mk && !ok && !r.wait.length ? `大盤條件今天沒成立（${esc(sePl(r.mk))}），所以是 0 檔。` : ok > 100 ? '超過 100 檔：太寬，挑不出來，可以再加條件。' : ok + r.wait.length < 10 ? '不到 10 檔：可能太嚴，之後很難累積到能下結論的筆數。' : '', hint = tip + (r.wait.length ? `另外 ${f(r.wait.length)} 檔只差要補資料或自己判斷的項目。` : tip ? '' : '左邊的勾可以先關掉，看少了那一條差多少。');
  return `<div class=sefn><span><b>${f(ok)}</b> 檔全部符合</span><span><strong>${f(r.near)}</strong> 檔差一項</span></div><div class="h${tip && r.n ? ' wn' : ''}">${hint} ${ckMD(CK.d)} 收盤，全市場 ${f(r.N)} 檔。</div>${bt}` }
// 加條件
function seAddV() { const A = SE.add, ex = A.to == 'exit', sec = ex ? '何時賣' : A.sec;
  return seHd(`加到「${esc(sec)}」`, 1) + `<label>找條件<input id=seQ value="${esc(A.q)}" oninput="SE.add.q=this.value;seList()" placeholder="${ex ? '例如：停損、本益比、營收' : '例如：營收、投信、均線'}"></label>${ex ? '' : `<div class="chips sect">${SE_CAT.map(([n], i) => `<button class="${A.cat == i ? 'pri' : ''}" onclick="SE.add.cat=${i};SE.add.q='';SE.add.pick='';seDraw()">${n}</button>`).join('')}</div>`}<div id=seAl>${seListH()}</div>` }
// 找條件：本來的寫法、換成別的均線或法人之後的寫法、俗稱，有一個對得上就列（回傳要列的寫法）
function seHit(t, q, ex) { if (!q) return t; const Q = ckN(q).toUpperCase(), has = x => ckN(x).toUpperCase().includes(Q); if (has(t)) return t; for (const w of seSwaps(t, ex)) for (const o of w.op) { const v = t.split(w.cur).join(o); if (has(v)) return v }
  return has((/月線|季線|半年線/.test(t) ? '均線 MA ' : '') + (/投信|外資/.test(t) ? '法人 ' : '') + (/本益比/.test(t) ? 'PE ' : '') + (/股價淨值比/.test(t) ? 'PB ' : '') + (/殖利率|配息/.test(t) ? '股利 股息 ' : '') + (/跌破均價/.test(t) ? '停損 ' : '')) ? t : '' }
function seListH() { const A = SE.add, ex = A.to == 'exit', q = A.q.trim(), m = t => seHit(t, q, ex), R = [];
  const box = k => `<div class=sex>${seEdit(A, 'new')}${ex ? `<div class=h>到了要做什麼</div><div class=chips>${SE_ACT.map((a, i) => `<button class="${A.act == i ? 'pri' : ''}" onclick="SE.add.act=${i};seDraw()">${a}</button>`).join('')}</div>` : ''}<div class=asbtn><button class=pri onclick="seAddOk()">加進策略</button></div></div>`;
  if (ex) SE_EXIT.forEach(([lb, c0, a], i) => { const c = q && ckN(lb).includes(ckN(q)) ? c0 : m(c0); if (c) R.push(`<div class="sei ${A.pick == 'e' + i ? 'pk' : ''}"><div class=sel><div class=set role=button tabindex=0 onclick="sePick('e${i}')"><span class=h>${lb}</span> ${esc(c)}</div></div>${A.pick == 'e' + i ? box() : ''}</div>`) });
  else SE_CAT.forEach(([n, L], i) => { if (!q && i != A.cat) return; L.forEach(([g, t0], j) => { const id = i + '.' + j, t = m(t0); if (!t) return; R.push(`<div class="sei ${A.pick == id ? 'pk' : ''}"><div class=sel><div class=set role=button tabindex=0 onclick="sePick('${id}')">${ckT(`〔${g}〕${t}`)}</div>${A.pick == id ? '' : seSv(t)}</div>${A.pick == id ? box() : ''}</div>`) }) });
  return (R.join('') || '<div class=h>沒有符合的寫法，可以自己寫一條。</div>') + `<div class="sei ${A.pick == 'own' ? 'pk' : ''}"><div class=sel><div class=set role=button tabindex=0 onclick="sePick('own')">自己寫一條</div><span class=sen>${ex ? '' : 'App 看不懂的要自己判斷'}</span></div>${A.pick == 'own' ? `<div class=sex><textarea rows=2 id=seOwn placeholder="${ex ? '例如：理由失效：大客戶轉單，全部賣出' : '例如：新產品已經開始出貨'}" oninput="seOwnHint(this.value)"></textarea><div class=h id=seOwnH></div><div class=asbtn><button class=pri onclick="seAddOk()">加進策略</button></div></div>` : ''}</div>` }
// 名單
function seListV() { if (!seUni().length) return seHd('今天的名單', 1) + '<div class=sec>還沒讀到檢核資料，等一下再看。</div>'; const r = seTotal(seSt()), nm = c => esc(c + ' ' + (nameOf(c) || '')), st = seSt(), av = c => (ckM(c) || {}).av20 || 0, its = stConds(st).filter(g => g.need != 'none').flatMap(g => g.items), f1t = its.find(t => { const v = SEV.get(seKey(t, st)); return v && v.y && !seMkt(t) }), U = seUni(), can = SE.id && !seDirty(), W = SE.more ? 999 : 20;
  const row = (c, lack) => { const i = lack ? U.indexOf(c) : -1, w = lack ? '還要看：' + its.filter(t => (SEV.get(seKey(t, st)) || { a: [] }).a[i] < 0).map(t => sePl(t).replace(/（[^）]*）/g, '')).join('、') : f1t ? (ckEval(c, f1t, st) || {}).why : ''; return `<div class=sei><div class=sel><div class=set><b>${nm(c)}</b>${w ? `<div class=h>${esc(w.slice(0, 60))}</div>` : ''}</div>${can ? wlHas(c, SE.id) ? '<span class=sen>觀察中</span>' : `<button onclick="wlAdd('${c}','${SE.id}');seDraw()">加入觀察</button>` : ''}</div></div>` }, sb = L => L.slice().sort((a, b) => av(b) - av(a));
  const by = [...r.by].sort((a, b) => b[1].length - a[1].length), mx = by.length ? by[0][1].length : 1, sec = (t, n, L, lack) => L.length ? `<div class=sec><div class=sehd><b>${t}</b><span class=h>${n}</span></div>${sb(L).slice(0, W).map(c => row(c, lack)).join('')}${L.length > W ? `<button class=sea onclick="SE.more=1;seDraw()">看其他 ${L.length - W} 檔</button>` : ''}</div>` : '';
  return seHd('今天的名單', 1, CK ? `<span class=h>${ckMD(CK.d)}</span>` : '') + `${!can ? `<div class=h>${SE.id ? '還沒存檔：' : ''}存檔後才能從這裡加入觀察名單。</div>` : ''}${r.ok.length ? sec('全部符合', `${r.ok.length} 檔，成交量大的在前`, r.ok) : '<div class=sec><div class=sehd><b>全部符合</b><span class=h>0 檔</span></div></div>'}${sec('只差資料或自己判斷', `${r.wait.length} 檔`, r.wait, 1)}
  <div class=sec><div class=sehd><b>差一項</b><span class=h>${r.near} 檔，照差哪一項分</span></div><div class=h>哪一條擋掉最多，就是哪一條最影響這個策略。</div>${by.map(([t, L]) => `<details class=sei><summary><div class=sehd><span>${esc(sePl(t))}</span><b>${L.length}</b></div><div class=sebar style="width:${Math.max(2, L.length / mx * 100)}%"></div><div class=h>${sb(L).slice(0, 5).map(c => esc(nameOf(c) || c)).join('、')}${L.length > 5 ? '…' : ''}</div></summary><div class=h>${sb(L).slice(0, 60).map(nm).join('、')}${L.length > 60 ? `…共 ${L.length} 檔` : ''}</div></details>`).join('')}</div>` }
const seCntAll = s => !seUni().length ? '—' : stConds(s).every(g => g.items.every(t => SEV.has(seKey(t, s)))) ? seTotal(s).ok.length + ' 檔' : '計算中';
// 存檔前確認
function seSaveV() { const C = seChg(), t = seTxt(), st = SE.st, n = (st.hist || []).slice(1).filter(h => h.date && dDays(h.date, TODAY) <= 30).length + 1, hold = (S.theses || []).filter(T => T.sid == SE.id && T.status == 'hold').length, ex = C.some(c => c[0] == '何時賣');
  const ln = ([w, a, b]) => { if (!a || !b) return `<div class=sec1><span class=h>${esc(w)}</span> ${a ? `拿掉 <s>${esc(sePl(a))}</s>` : `加上 <b>${esc(sePl(b))}</b>`}</div>`; const [p, x, y, z] = seDiff(sePl(a), sePl(b)); return `<div class=sec1><span class=h>${esc(w)}</span> ${esc(p)}${x ? `<s>${esc(x)}</s>` : ''}${x && y ? ' → ' : ''}${y ? `<b>${esc(y)}</b>` : ''}${esc(z)}</div>` };
  return seHd('存檔前確認', 1) + `${SE.id ? `<div class=sec><div class=sehd><b>這次改了什麼</b></div>${C.map(ln).join('')}${SE.old ? '<div class=h>文字欄位裡還有沒存成版本的修改，會一起存進這一版。</div>' : ''}<div class=sec1><span class=h>今天全部符合</span> <s id=seC0>…</s> → <b id=seC1>…</b></div><label>為什麼改（必填）<textarea rows=2 oninput="SE.why=this.value" placeholder="例如：15% 太寬，挑到很多低基期的公司">${esc(SE.why)}</textarea></label></div>` : ''}
  ${SE.id && n >= 3 ? `<div class="stal wn"><b>這個策略 30 天內改第 ${n} 次了</b><div>改越多次，越可能只是剛好適合最近的行情。</div></div>` : ''}${ex && hold ? `<div class="stal wn">「何時賣」改了，這個策略現在持有的 ${hold} 檔也會馬上照新的規則提醒。</div>` : ''}
  <div class=sec><div class=sehd><b>存成的文字</b><span class=h>和自己打字的同一種寫法</span></div><pre class=sepre>${esc([t.screen, t.entry, '【何時賣】', t.exit].filter(x => x.trim()).join('\n'))}</pre></div>
  <div class=sef><div class=asbtn>${SE.id ? `<button onclick="seSave(1)">只是改錯字</button><button class=pri onclick="seSave()">存成新版本 v${st.ver + 1}</button>` : '<button class=pri onclick="seSave()">建立策略</button>'}</div></div>` }

function seDraw(top) { if (!SE) return; clearTimeout(SEDT); const b = $('asOvB'), y = b ? b.scrollTop : 0, e0 = SE.tx && SE.tx == SE.txD && $('seTx'), v0 = e0 ? e0.value : null; asOvOpen(`<div class=se>${{ main: seMain, add: seAddV, list: seListV, save: seSaveV }[SE.view]()}</div>`, 'se'); if (!top) b.scrollTop = y; if (v0 != null && $('seTx')) $('seTx').value = v0; SE.txD = SE.tx; seTick() }
function seList() { const e = $('seAl'); if (e) { e.innerHTML = seListH(); seTick() } }
// 慢慢算：一次算一條，算完就填上去，畫面不會卡住
function seTodo() { const st = seSt(), T = []; document.querySelectorAll('#asOvB [data-sv]').forEach(e => T.push([e.dataset.sv, st])); stConds(st).forEach(g => g.items.forEach(t => T.unshift([t, st]))); if (SE.view == 'save' && SE.id) { const A = Object.assign({}, SE.st, SE.snap); stConds(A).forEach(g => g.items.forEach(t => T.push([t, A]))) } return T.filter(([t, s]) => !SEV.has(seKey(t, s))) }
function sePaint() { const st = seSt(), B = [...document.querySelectorAll('#asOvB [data-sv]')]; for (const e of B) { const t = e.dataset.sv, v = SEV.get(seKey(t, st)); e.textContent = e.dataset.n ? v ? v.y || v.n ? v.y.toLocaleString('en-US') : '—' : '…' : seCnt(v, t) }
  document.querySelectorAll('#asOvB .seb').forEach(b => { const I = [...b.querySelectorAll('[data-sb]')], V = I.map(e => SEV.get(seKey(e.dataset.sb, st))), mx = Math.max(1, ...V.map(v => v ? v.y : 0)); I.forEach((e, i) => { e.style.width = (V[i] ? Math.max(1, V[i].y / mx * 100) : 0) * .6 + '%' }) });
  const f = $('seFt'); if (f) f.innerHTML = seFoot(); if ($('seC1')) { $('seC0').textContent = seCntAll(Object.assign({}, SE.st, SE.snap)); $('seC1').textContent = seCntAll(st) } }
function seTick() { const q = ++SEQ, k = (typeof CK != 'undefined' && CK && CK._t || '') + '|' + seUni().length; if (k != SEVK) { SEV = new Map(); SEVK = k } const go = () => { if (q != SEQ || !SE || $('asOv').style.display != 'flex') return; if (!seUni().length) { setTimeout(() => { if (q == SEQ) seTick() }, 1500); return } const L = seTodo(), t0 = Date.now(); if (!L.length) return; for (const [t, s] of L) { seVec(t, s); if (Date.now() - t0 > 30) break } sePaint(); setTimeout(go, 0) }; sePaint(); setTimeout(go, 0) }

// ---------- 動作
// 「改文字」「買多少」打到一半就按別的地方：有改過就先套用，不會不見
function seFlush() { const e = $('seTx'), id = SE && SE.tx; if (!id || !e) return; const v = e.value; SE.tx = ''; if (v === SE.tx0) return; if (id == 'buy') seBuySet(v); else { const x = seFind(id), t = seLine(v); if (x && t) x.t = t } }
window.seGo = v => { seFlush(); if (v == 'save' && SE.id && !seDirty() && !SE.old) { toast('還沒有改東西', 0); seDraw(); return } SE.view = v; SE.tx = ''; SE.more = 0; if (v == 'main') SE.add = null; seDraw(1) };
window.seClose = () => { seFlush(); if (seDirty() && !confirm('還沒存檔，要先離開嗎？修改會留著，重新整理網頁之前再打開還在。')) return; if (!seDirty()) { delete SED[SE.id]; SE = null } asClose() };
window.seText = () => { const id = SE.id; if (seDirty() && !confirm('用選的改的內容還沒存檔，改用文字會放掉這些修改，要繼續嗎？')) return; delete SED[id]; SE = null; asClose(); stTab = 'lib'; ls('lcst', 'lib'); stLibOpen.add(id); setWs('st'); setTimeout(() => { const e = document.querySelector(`details[data-sl="${id}"]`); if (e) e.scrollIntoView({ block: 'start' }) }, 50) };
window.seTog = id => { seFlush(); const x = seFind(id); if (!x) return; x.off = x.off ? 0 : 1; if (x.off && SE.ex == id) SE.ex = ''; seDraw() };
window.seOpenIt = id => { seFlush(); const x = seFind(id); if (!x || x.off) return; SE.ex = SE.ex == id ? '' : id; SE.tx = ''; seDraw() };
window.seDel = id => { const x = seFind(id); if (!x) return; if (x.t0 == null) SE.L[x.f] = SE.L[x.f].filter(l => l !== x); else x.off = 1; SE.ex = ''; seDraw() };
const seSetT = (x, t, late) => { x.t = t; clearTimeout(SEDT); if (late) SEDT = setTimeout(seDraw, 250); else seDraw() };
window.seStep = (id, k, d) => { const x = seGet(id), n = x && seNums(x.t, seEx(x))[k]; if (!n) return; SE.foc[id] = k; const v = seNext(n, x.t, d); if (v == null || !n.fine(v)) { toast('不能再調了', 0); return } seSetT(x, n.put(v)) };
window.sePut = (id, k, s, late) => { const x = seGet(id), n = x && seNums(x.t, seEx(x))[k]; if (!n) return; SE.foc[id] = k; const v = num(String(s).replace(/[,，\s%％]/g, '')); if (v === n.v) return; if (v == null || v < 0 || n.op && !n.op.includes(v) || !n.fine(v)) { toast(n.op ? `這個數字只能用 ${n.op.join('、')}` : '這個數字 App 看不懂，沒有改', 0); seDraw(); return } seSetT(x, n.put(v), late) };
window.seSwap = (id, a, b) => { const x = seGet(id); if (x) seSetT(x, x.t.split(a).join(b)) };
window.seAcc = (id, on) => { const x = seGet(id); if (x) seSetT(x, x.t.replace(SE_ACC, (_, a) => a + (on ? ' 且加速' : ''))) };
window.seTxt1 = id => { if (id) seFlush(); SE.tx = id; seDraw(); const e = $('seTx'); if (e) { SE.tx0 = e.value; e.focus() } };
const seLine = v => String(v || '').replace(/\s*\n+\s*/g, ' ').trim().replace(/^\d+[.、．)]\s*(?!\d)/, '').replace(/^【/, '');
window.seTxOk = id => { const x = seFind(id), v = seLine($('seTx').value); if (!x) return; if (!v) { toast('要寫內容；不要這一條請按「拿掉」', 0); return } SE.tx = ''; seSetT(x, v) };
// 買多少：標題後面的字，加上下面幾行說明（有人寫在下一行）
function seBuyL() { const L = SE.L.entry, b = L.findIndex(l => l.k == 'h' && /買多少/.test(l.sec)); if (b < 0) return null; let n = b + 1; while (n < L.length && L[n].k == 'x') n++; return { L, b, h: L[b], x: L.slice(b + 1, n) } }
const seBuyT = () => { const B = seBuyL(); return B ? [B.h.tail, ...B.x.map(l => l.raw)].map(t => t.trim()).filter(Boolean).join('\n') : '' };
function seBuySet(v) { const T = String(v).split('\n').map(t => t.trim()).filter(Boolean).map(t => t.replace(/^【/, '')), B = seBuyL(), L = SE.L.entry, mk = raw => ({ id: 'e' + SE.n++, k: 'x', f: 'entry', raw }); if (T.join('\n') === seBuyT()) return;
  const h = B ? B.h : { id: 'e' + SE.n++, k: 'h', f: 'entry', raw: '【買多少】', raw0: null, sec: '買多少', rule: '', tail: '', need: 0, need0: 0 }, own = B && !B.h.tail.trim() && B.x.some(l => l.raw.trim()), t = own ? '' : T.shift() || '';
  if (SE.buy0 == null) SE.buy0 = seBuyT(); h.raw = h.raw.replace(/】[\s\S]*$/, '】' + t); h.tail = t; if (B) L.splice(B.b + 1, B.x.length, ...T.map(mk)); else { if (L.length == 1 && L[0].k == 'x' && !L[0].raw.trim()) L.pop(); L.push(h, ...T.map(mk)) } }
window.seBuyOk = () => { seBuySet($('seTx').value); SE.tx = ''; seDraw() };
window.seNeed = (id, d) => { const h = seFind(id), g = h && seGroups(SE.L[h.f]).find(g => g.h === h); if (!g) return; const n = Math.max(1, seOn(g).length); if (!d) { h.need = Math.max(1, n - 1); h.raw = h.raw.replace(/全部[^】]*/, `至少 ${h.need} 項`); h.rule = `至少 ${h.need} 項` } else { const v = Math.min(n, h.need) + d; if (v < 1 || v > n) return; h.need = v; h.raw = h.raw.replace(/至少\s*\d+/, `至少 ${v}`) } seDraw() };
// to：要加到哪個標題（編號）、'exit'、'screen'／'entry'（沒有標題的）、'+不買'（先加標題）
window.seAdd = to => { seFlush(); const h = /^\+/.test(to) || ['exit', 'screen', 'entry'].includes(to) ? null : seFind(to); SE.add = { to, sec: h ? h.sec : to.replace(/^\+/, '').replace('screen', '選什麼').replace('entry', '何時買'), cat: h && /不買/.test(h.sec) || to == '+不買' || h && h.f == 'entry' ? 3 : 0, q: '', pick: '', t: '', act: 0 }; SE.view = 'add'; seDraw(1) };
window.sePick = id => { const A = SE.add; if (A.pick == id) { A.pick = ''; seDraw(); return } A.pick = id; delete SE.foc.new; if (id == 'own') A.t = ''; else if (id[0] == 'e') { const x = SE_EXIT[+id.slice(1)]; A.t = seHit(x[1], A.q.trim(), 1) || x[1]; A.lb = x[0]; A.act = x[2] } else { const [i, j] = id.split('.'), x = SE_CAT[i][1][j]; A.t = seHit(x[1], A.q.trim()) || x[1]; A.tg = x[0] } seDraw() };
window.seOwnHint = v => { const e = $('seOwnH'), t = seLine(v), ex = SE.add.to == 'exit'; if (e) e.textContent = !t ? '' : seAuto(t, ex) ? 'App 看得懂，會自動判斷。' : 'App 看不懂，會標成要自己判斷，不算進檔數。' };
// 這個策略「何時賣」用過的最大編號（含舊版本、這次拿掉的）：新的往後編，才不會接到舊編號留下的「不適用」
const seNoMax = () => Math.max(0, ...[SE.st.exit, ...(SE.st.hist || []).map(h => (h.snap || {}).exit)].flatMap(t => String(t || '').split('\n').map(l => +(l.trim().match(/^(\d+)[.、．)]/) || [])[1] || 0)), ...SE.L.exit.map(l => +l.no || 0));
window.seAddOk = () => { const A = SE.add, ex = A.to == 'exit'; let t = A.t; if (A.pick == 'own') { t = seLine($('seOwn').value); if (!t) { toast('先寫一句條件', 0); return } } else if (ex) t = `${A.lb}：${A.t}，${SE_ACT[A.act]}`;
  // 策略原本有用〔基〕這種小標籤的，新的也加上
  else if (/〔(基|技|籌|盤)〕/.test(SE.L.screen.concat(SE.L.entry).map(l => l.t || '').join(''))) t = `〔${A.tg}〕${t}`;
  const f = ex ? 'exit' : A.to[0] == '+' ? A.sec == '選什麼' ? 'screen' : 'entry' : SE.L[A.to] ? A.to : seFind(A.to).f, L = SE.L[f]; let h = null;
  if (A.to[0] == '+') { const raw = A.sec == '不買' ? '【不買】' : A.sec == '選什麼' ? '【選什麼：全部符合】' : '【何時買：至少 1 項】', H = seHead(raw); h = { id: f[0] + SE.n++, k: 'h', f, raw, raw0: null, ...H, need0: H.need }; const j = A.sec == '不買' ? L.findIndex(l => l.k == 'h' && /買多少/.test(l.sec)) : 0; if (L.length == 1 && L[0].k == 'x' && !L[0].raw.trim()) L.pop(); L.splice(j < 0 ? L.length : j, 0, h) } else if (!SE.L[A.to] && !ex) h = seFind(A.to);
  const G = seGroups(L), g = h ? G.find(z => z.h === h) : G[0], last = g && g.items.length ? g.items[g.items.length - 1] : h, like = L.find(l => l.k == 'i'), same = (g ? g.items : []).some(z => !z.off && ckN(z.t) == ckN(t)); if (same) { toast('這一條已經有了', 0); return }
  const x = { id: f[0] + SE.n++, k: 'i', f, pre: like ? like.pre : '', no: String(ex ? seNoMax() + 1 : (g ? g.items.length : 0) + 1), sep: like ? like.sep : '. ', t, t0: null, end: '' }; if (!last && L.length == 1 && L[0].k == 'x' && !L[0].raw.trim()) L.pop(); L.splice(last ? L.indexOf(last) + 1 : L.length, 0, x);
  SE.view = 'main'; SE.add = null; SE.ex = x.id; seDraw(); const e = document.querySelector(`#asOvB [onclick="seTog('${x.id}')"]`); if (e) e.scrollIntoView({ block: 'center' }) };
window.seSave = minor => { const t = seTxt(), C = seChg(); let st;
  if (!SE.id) { if (!SE.name.trim()) { toast('先回上一頁填策略名稱', 0); return } if (!stConds(t).some(g => g.need != 'none')) { toast('至少要有一條「選什麼」或「何時買」', 0); return } st = stNewStrategy(S, Object.assign(stSnapOf(SE.st), t, { name: SE.name.trim(), term: SE.term, logic: SE.logic.trim(), stopPct: seStop() })); S.strategies = S.strategies || []; S.strategies.push(st) }
  else { st = stStrat(S, SE.id); if (!st) return; if (seLive(st) != SE.live) { toast('這個策略剛在別的地方改過，請關掉重開再改', 1); return } const why = SE.why.trim(); if (!minor && !why) { toast('請先寫為什麼改', 0); return }
    if (minor && C.length && !confirm('條件有變。存成小修正不會留下改版原因，之後看不出哪一天改過規則。確定只是改錯字？')) return;
    Object.assign(st, t); if (String(seStop() ?? '') != String(st.stopPct ?? '')) st.stopPct = seStop(); st.hist = st.hist || [];
    if (minor && st.hist.length) { const h = st.hist[st.hist.length - 1]; h.snap = stSnapOf(st); h.minor = (h.minor || 0) + 1; h.mdate = TODAY } else { st.ver = (+st.ver || 1) + 1; st.hist.push({ ver: st.ver, date: TODAY, reason: why || '改錯字', snap: stSnapOf(st) }) } }
  const nw = !SE.id; delete SED[SE.id]; SE = null; stLibOpen.add(st.id); stTab = 'lib'; ls('lcst', 'lib'); stBuild(); upd(); asClose(); if (typeof evRender == 'function') EV.scan = null; toast(nw ? `已建立 ${st.id}。上限、每筆風險先用預設值，可以在策略庫改` : minor ? `已存為 v${st.ver} 的小修正` : `已建立 ${st.id} v${st.ver}`, 0) };
