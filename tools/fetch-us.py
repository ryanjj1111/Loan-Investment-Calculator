# 美股收盤價與財報日（公開資料；不讀任何使用者資料，範圍只以「整個指數或整個類別」為單位）
#   python tools/fetch-us.py
# 輸出 data/us/universe.json（範圍）、data/us/prices.json（只存最新一天）、data/us/events.json（範圍內的財報日）、
#      data/us/px/YYYY-MM.json（每天收盤歷史，2026-11-30；格式和台股 data/px 相同：{codes, d: {日期: [收盤，和 codes 同順序]}}）
# 任何一步失敗都保留上一次的檔案，不會寫半套。價格來源寫成轉接層（SOURCES），要換來源只改這一處。
import io, json, os, sys, time, datetime as dt
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'us')
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9'}

# 固定的 ETF 類別清單（整個類別一起增減，不為個別使用者加代號）
ETFS = {
    '大盤': ['SPY', 'VOO', 'IVV', 'VTI', 'QQQ', 'QQQM', 'DIA', 'IWM', 'VT', 'VXUS', 'VEA', 'VWO', 'RSP', 'SPYM', 'SCHB', 'ITOT'],  # SPYM＝原 SPLG（2025-10-31 改代號）
    '產業': ['XLK', 'XLF', 'XLE', 'XLV', 'XLY', 'XLP', 'XLI', 'XLU', 'XLB', 'XLRE', 'XLC', 'SMH', 'SOXX', 'VGT', 'IGV', 'XBI', 'IBB', 'KRE', 'ARKK'],
    '風格與股利': ['VUG', 'VTV', 'IWF', 'IWD', 'SCHD', 'VYM', 'VIG', 'DGRO', 'JEPI', 'JEPQ', 'MTUM', 'QUAL', 'USMV'],
    '債券與短期公債': ['SGOV', 'BIL', 'SHV', 'SHY', 'IEI', 'IEF', 'TLT', 'TLH', 'BND', 'AGG', 'LQD', 'HYG', 'TIP', 'VGSH', 'VGIT', 'VGLT', 'BSV', 'MUB', 'USFR', 'TFLO'],
    '商品與其他': ['GLD', 'IAU', 'SLV', 'USO', 'VNQ', 'IBIT', 'FBTC', 'EFA', 'EEM', 'INDA', 'EWT', 'EWJ', 'FXI', 'KWEB'],
}

def now_tw():
    return (dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=8)).strftime('%Y-%m-%d %H:%M')

def load(name):
    try:
        with open(os.path.join(OUT, name), encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return None

def save(name, obj):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')

# ---------- 範圍：S&P 500＋Nasdaq-100（維基百科的成分股表）＋ETF 清單
def wiki_symbols(url, lo, hi):
    import requests, pandas as pd
    html = requests.get(url, headers=UA, timeout=30).text
    tables = pd.read_html(io.StringIO(html))
    for t in tables:
        cols = [' '.join(map(str, c)) if isinstance(c, tuple) else str(c) for c in t.columns]
        for i, c in enumerate(cols):
            if ('symbol' in c.lower() or 'ticker' in c.lower()) and lo <= len(t) <= hi:
                syms = [str(x).strip().upper() for x in t.iloc[:, i].tolist()]
                syms = [x for x in syms if x and x != 'NAN' and len(x) <= 6 and x.replace('.', '').isalnum()]
                if len(syms) >= lo:
                    return syms
    print('表格：', [(len(t), [str(c)[:20] for c in t.columns][:6]) for t in tables if len(t) > 50])
    raise RuntimeError('找不到成分股表：' + url)

def nasdaq100():
    import requests
    h = dict(UA, Accept='application/json, text/plain, */*', Origin='https://www.nasdaq.com', Referer='https://www.nasdaq.com/')
    j = requests.get('https://api.nasdaq.com/api/quote/list-type/nasdaq100', headers=h, timeout=30).json()
    rows = (((j.get('data') or {}).get('data') or {}).get('rows')) or []
    syms = [str(r.get('symbol') or '').strip().upper() for r in rows]
    syms = [x for x in syms if x and len(x) <= 6]
    if not 95 <= len(syms) <= 110:
        raise RuntimeError(f'Nasdaq-100 回傳 {len(syms)} 檔')
    return syms

def build_universe():
    old = load('universe.json') or {}
    idx = {}
    for key, url, lo, hi in (('sp500', 'https://en.wikipedia.org/wiki/List_of_S%26P_500_companies', 480, 520), ('ndx', 'https://en.wikipedia.org/wiki/Nasdaq-100', 95, 110)):
        try:
            try:
                idx[key] = sorted(set(nasdaq100())) if key == 'ndx' else sorted(set(wiki_symbols(url, lo, hi)))
            except Exception as e1:
                if key != 'ndx':
                    raise
                print('Nasdaq 網站的成分股抓不到，改用維基百科：', e1)
                idx[key] = sorted(set(wiki_symbols(url, lo, hi)))
            print(f'{key}: {len(idx[key])} 檔')
        except Exception as e:
            idx[key] = old.get(key) or []
            print(f'{key}: 抓不到（{e}），沿用上一次的 {len(idx[key])} 檔')
    etf = sorted({s for L in ETFS.values() for s in L})
    allsym = sorted(set(idx['sp500']) | set(idx['ndx']) | set(etf))
    if len(idx['sp500']) < 400:
        print('S&P 500 成分股不足，這次不更新範圍')
        return old.get('all') or allsym, old
    u = {'upd': now_tw(), 'src': 'S&P 500（Wikipedia）、Nasdaq-100（Nasdaq 網站）成分股＋固定 ETF 類別清單', 'sp500': idx['sp500'], 'ndx': idx['ndx'], 'etf': ETFS, 'all': allsym}
    if {k: old.get(k) for k in ('sp500', 'ndx', 'etf')} != {k: u[k] for k in ('sp500', 'ndx', 'etf')}:
        save('universe.json', u)
        print(f'範圍已更新：{len(allsym)} 檔')
    return allsym, u

# ---------- 交易日曆（data/mkt/holidays.json）：正常盤官方收盤才算數
# 美股 23/5（2026-12-06 起）：資料來源可能出現「下一個交易日、還沒收盤」的日線，只接受已經收盤的正常盤
def _et_now():
    from zoneinfo import ZoneInfo
    return dt.datetime.now(ZoneInfo('America/New_York'))

def _cal():
    try:
        with open(os.path.join(ROOT, 'data', 'mkt', 'holidays.json'), encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return {}

def us_trading(day, cal):
    return day.weekday() < 5 and day.isoformat() not in set(cal.get('us') or [])

def last_closed_us(now=None, cal=None):
    # 最近一個「已經收盤」的正常盤交易日（美東日期）；收盤後 15 分鐘才算，避開還在整理的收盤資料
    cal = cal if cal is not None else _cal(); now = now or _et_now(); day = now.date()
    for _ in range(15):
        if us_trading(day, cal):
            if day < now.date():
                return day.isoformat()
            hh, mm = map(int, ((cal.get('usEarly') or {}).get(day.isoformat()) or '16:00').split(':'))
            if now.hour * 60 + now.minute >= hh * 60 + mm + 15:
                return day.isoformat()
        day -= dt.timedelta(days=1)
    return None

def post_window(day, cal=None):
    # 某個正常盤交易日（美東日期字串）的盤後時段，用「美東當天第幾分鐘」表示：[正常盤收盤, 20:00)
    cal = cal if cal is not None else _cal()
    hh, mm = map(int, ((cal.get('usEarly') or {}).get(day) or '16:00').split(':'))
    return hh * 60 + mm, 20 * 60

# ---------- 價格來源轉接層：每個來源回傳 {代號: (日期, 收盤)}；前一日收盤另外用 prev_closes 對日期
def _col(df, y, field='Close'):
    # 從 yf.download 的結果取一檔的欄位。新版 yfinance 用 group_by='ticker' 時，只抓一檔也會是兩層欄位（代號, 欄位），
    # 舊程式只抓一檔時直接 df['Close'] 會出錯（2026-11-18 NVDA 盤後價格、單檔重抓都因此失敗）
    cols = df.columns
    if getattr(cols, 'nlevels', 1) > 1:
        if y in cols.get_level_values(0):
            return df[y][field]
        if field in cols.get_level_values(0):  # 另一種排法：（欄位, 代號）
            return df[field][y]
        raise KeyError(y)
    return df[field]

# 收盤歷史（2026-11-30）：src_yahoo 本來就下載近 10 天的日線，順便記下每一天（只留已收盤的正常盤），抓完後併進 data/us/px/。
# 每次都重寫這 10 天，中間漏跑的日子會自己補上。Yahoo 的 Close 已經調整過分割、沒有調整股利。
HIST = {}

def src_yahoo(symbols, upto=None, batch=150, threads=True, period='10d'):
    import yfinance as yf
    out = {}
    ymap = {s.replace('.', '-'): s for s in symbols}
    ys = list(ymap)
    for i in range(0, len(ys), batch):
        part = ys[i:i + batch]
        for attempt in range(2):
            try:
                df = yf.download(part, period=period, interval='1d', auto_adjust=False, group_by='ticker', threads=threads, progress=False)
                break
            except Exception as e:
                print('yfinance 失敗：', e); df = None; time.sleep(5)
        if df is None or df.empty:
            continue
        for y in part:
            try:
                c = _col(df, y).dropna()
                if hasattr(c, 'columns'):
                    c = c.iloc[:, 0]
                if upto:  # 丟掉還沒收盤的日線（交易日晚於最近一個已收盤的正常盤）
                    c = c[[i.strftime('%Y-%m-%d') <= upto for i in c.index]]
                if len(c) == 0:
                    continue
                d = c.index[-1].strftime('%Y-%m-%d')
                out[ymap[y]] = (d, float(c.iloc[-1]))
                H = HIST.setdefault(ymap[y], {})
                for i, v in zip(c.index, c.values):
                    if v == v and float(v) > 0:  # 跳過 NaN
                        H[i.strftime('%Y-%m-%d')] = round(float(v), 4)
            except Exception:
                pass
        time.sleep(1)
    return out

SRC_NAME = 'Yahoo Finance（yfinance）'

def _yahoo_slow(symbols, upto=None):
    # 重抓用：一次 50 檔、不多線同時抓（多線同時抓會出現 database is locked，2026-11-17）
    return src_yahoo(symbols, upto, batch=50, threads=False)

def _merge(got, new):
    # 同一檔留日期比較新的
    for s, v in (new or {}).items():
        if s not in got or v[0] > got[s][0]:
            got[s] = v
    return got

# 前一日收盤（2026-12-24）：Yahoo 的日線偶爾整天漏掉前一個交易日，拿「倒數第二筆」會變成前兩天，漲跌就算成兩天的合計。
# 現在先用休市日曆算出前一個交易日是哪一天，再找那一天的收盤：這次下載的日線 → 我們自己存的歷史（data/us/px/）；都沒有就留空，不拿別天的頂替。
def prev_trading(d, cal=None):
    cal = cal if cal is not None else _cal(); day = dt.date.fromisoformat(d) - dt.timedelta(days=1)
    for _ in range(15):
        if us_trading(day, cal):
            return day.isoformat()
        day -= dt.timedelta(days=1)
    return None

def _saved(months):
    # 存過的歷史：{日期: {代號: 收盤}}
    out = {}
    for m in sorted(set(months)):
        f = load(os.path.join('px', m + '.json')) or {}
        for d, a in (f.get('d') or {}).items():
            out[d] = {c: a[i] for i, c in enumerate(f.get('codes') or []) if i < len(a) and a[i]}
    return out

def prev_closes(d, symbols, cal=None):
    # 回傳 (前一個交易日, {代號: 那天收盤})
    p = prev_trading(d, cal)
    if not p:
        return None, {}
    old = _saved([p[:7], (dt.date.fromisoformat(p) - dt.timedelta(days=20)).isoformat()[:7]]); out = {}
    for s in symbols:
        H = HIST.get(s) or {}; v = H.get(p)
        if not v:
            v = (old.get(p) or {}).get(s)
            # 用存過的收盤時，先看別的共同日期和這次下載的一不一樣：不一樣代表中間有分割，舊價格不能比
            same = [k for k in H if k < p and (old.get(k) or {}).get(s)]
            if v and same and abs(H[max(same)] / old[max(same)][s] - 1) > 0.005:
                v = None
        if v and v > 0:
            out[s] = round(float(v), 4)
    return p, out

def _judge(got, symbols):
    if not got:
        return None, {}, 0.0
    d = Counter(v[0] for v in got.values()).most_common(1)[0][0]
    px = {s: round(v[1], 4) for s, v in got.items() if v[0] == d and v[1] > 0}
    return d, px, len(px) / max(1, len(symbols))

def fetch_prices(symbols, exp='auto', first=None, retry=None, pause=None, wait=300):
    # 回傳狀態 {ok, d, exp, n, why}；ok＝價格檔是預期交易日、涵蓋率 ≥ 90%
    # 2026-11-17：Yahoo 收盤 5 小時後還給前一天的日線（指數卻是最新的），舊程式照樣寫檔、流程顯示成功。
    # 現在：日期比預期舊就重抓（先馬上換方式重抓落後的代號，還是舊的就等 wait 秒再抓一次），最後還是舊的就回報 ok=False，讓流程顯示失敗
    exp = last_closed_us() if exp == 'auto' else exp
    first = first or src_yahoo
    retry = retry or _yahoo_slow
    pause = pause or time.sleep
    print(f'預期的交易日（最近一個已收盤的正常盤）：{exp}')
    try:
        got = first(symbols, exp) or {}
    except Exception as e:
        print(f'{SRC_NAME} 失敗：{e}'); got = {}
    d, px, cov = _judge(got, symbols)
    print(f'{SRC_NAME}：{d or "—"} 收盤，{len(px)}／{len(symbols)} 檔（{cov:.1%}）')
    tries = 0
    for w in (0, wait):
        if not exp:
            break
        lag = [s for s in symbols if s not in got or got[s][0] < exp]
        if not lag or (w and d == exp and cov >= 0.9):
            break  # 都是最新；或是只剩少數幾檔抓不到（例如下市、改代號），不值得再等
        if w:
            print(f'還有 {len(lag)} 檔不是 {exp}，等 {w // 60} 分鐘再抓一次')
            pause(w)
        tries += 1
        try:
            new = retry(lag, exp) or {}
        except Exception as e:
            print(f'重抓失敗：{e}'); new = {}
        up = sum(1 for s, v in new.items() if s not in got or v[0] > got[s][0])
        _merge(got, new)
        d, px, cov = _judge(got, symbols)
        print(f'第 {tries} 次重抓 {len(lag)} 檔（一次 50 檔、不多線）：更新 {up} 檔 → {d or "—"} 收盤，{len(px)}／{len(symbols)} 檔（{cov:.1%}）')
    st = {'ok': False, 'd': d, 'exp': exp, 'n': len(px), 'total': len(symbols), 'tries': tries, 'why': ''}
    if not got:
        st['why'] = f'{SRC_NAME} 沒有回傳資料'; return st
    old = load('prices.json')
    if old and exp and old.get('d') == exp and old.get('ok') and (d < exp or cov < 0.9):
        # 現有的檔案已經是預期交易日的收盤（之前的排程抓到了），這次 Yahoo 給舊的或只給一部分是暫時現象：不覆蓋、不算失敗（2026-12-03、12-24）。
        # 例：台灣 10:00 左右（美東 21:00）Yahoo 的個股日線一度只到前一天，指數卻正常。前一日收盤如果當時對錯日期，用這次的歷史改正
        print(f'這次抓到 {d}（{cov:.0%}），但現有的價格檔已經是 {exp} 的收盤，保留現有的')
        pvd, pv = prev_closes(exp, old.get('px') or {})
        if len(pv) >= 0.9 * len(old.get('px') or {}) and pv != (old.get('pv') or {}):
            save('prices.json', dict(old, upd=now_tw(), pvd=pvd, pv=pv)); print(f'前一日收盤改正成 {pvd} 的')
        st.update(ok=True, d=exp, n=old.get('n', len(old.get('px') or {})), why='')
        return st
    if cov < 0.9:
        st['why'] = f'只抓到 {cov:.0%}（不到 90%），這次不採用'; return st
    fresh = not exp or d == exp
    pvd, pv = prev_closes(d, px)
    if len(pv) < len(px):
        print(f'前一個交易日 {pvd}：{len(px) - len(pv)} 檔沒有收盤價，漲跌留空')
    if old and old.get('d', '') > d:
        st['why'] = f'抓到的日期 {d} 比現有的 {old.get("d")} 舊，不覆蓋'
    elif old and old.get('d') == d and old.get('px') == px and (old.get('pv') or {}) == pv:
        print('價格沒有變動')
    else:
        # 比現有的新就先存（就算還不是預期日期，也比更舊的好），檔案裡 ok 標示是不是最新
        save('prices.json', {'d': d, 'tradeDate': d, 'session': 'regular', 'exp': exp, 'ok': fresh, 'upd': now_tw(), 'src': SRC_NAME, 'n': len(px), 'px': px, 'pvd': pvd, 'pv': pv})
        print('已寫入 prices.json')
    if not fresh and not st['why']:
        st['why'] = f'{SRC_NAME} 還沒給 {exp} 的收盤（重抓 {tries} 次後還是 {d}）'
    st['ok'] = fresh and not st['why']
    if not st['ok']:
        print('⚠️ ' + st['why'])
    return st

def save_hist(series, upto=None):
    # series：{代號: {日期: 收盤}}。依月份併進 data/us/px/YYYY-MM.json；同一天同一檔以這次為準；不寫晚於 upto 的日子（還沒收盤）
    by = {}
    for s, H in (series or {}).items():
        for d, v in H.items():
            if upto and d > upto:
                continue
            by.setdefault(d[:7], {}).setdefault(d, {})[s] = v
    n = 0
    for m, days in sorted(by.items()):
        name = os.path.join('px', m + '.json')
        old = load(name) or {'codes': [], 'd': {}}
        cur = {d: {c: a[i] for i, c in enumerate(old['codes']) if i < len(a) and a[i] is not None} for d, a in old.get('d', {}).items()}
        for d, row in days.items():
            cur.setdefault(d, {}).update(row)
        codes = sorted({c for row in cur.values() for c in row})
        idx = {c: i for i, c in enumerate(codes)}
        out = {}
        for d in sorted(cur):
            a = [None] * len(codes)
            for c, v in cur[d].items():
                a[idx[c]] = v
            out[d] = a
        os.makedirs(os.path.join(OUT, 'px'), exist_ok=True)
        save(name, {'codes': codes, 'd': out})
        n += len(days)
    return n

def backfill_hist(symbols, upto, months=3):
    # 第一次（data/us/px 還沒有檔案）多抓近 3 個月，之後每天只靠 src_yahoo 的 10 天
    d = os.path.join(OUT, 'px')
    if os.path.isdir(d) and any(f.endswith('.json') for f in os.listdir(d)):
        return 0
    before = dict(HIST); HIST.clear()
    try:
        src_yahoo(symbols, upto, batch=100, threads=True, period=f'{months}mo')
        n = save_hist(HIST, upto)
        print(f'收盤歷史：第一次補抓近 {months} 個月，{n} 天、{len(HIST)} 檔')
    finally:
        HIST.clear(); HIST.update(before)
    return n

def report(st):
    # 寫進 Actions 的 Summary 頁，並把結果交給下一步（價格不是最新 → 流程顯示失敗，GitHub 會寄信）
    if st['ok']:
        line = f"✓ 美股收盤價：{st['d']}（{st['n']}／{st['total']} 檔）"
    else:
        line = (f"⚠️ 美股收盤價停在 {st.get('d') or '—'}，應該要有 {st.get('exp') or '—'}：{st['why']}。"
                '網頁會顯示過期警示；「資料補跑」之後會再觸發，也可以晚一點手動 Run workflow')
    print(line)
    for k, v in (('GITHUB_STEP_SUMMARY', line + '\n'), ('GITHUB_OUTPUT', f"px_ok={'true' if st['ok'] else 'false'}\n")):
        p = os.environ.get(k)
        if p:
            with open(p, 'a', encoding='utf-8') as f:
                f.write(v)

# ---------- 財報日：Nasdaq 網站的公開財報行事曆（一天一次請求，回傳當天所有公司），只留範圍內的代號
def fetch_events(symbols):
    import requests
    S = set(symbols); today = dt.datetime.now(dt.timezone.utc).date(); earn = {}; okdays = 0
    h = dict(UA, Accept='application/json, text/plain, */*', Origin='https://www.nasdaq.com', Referer='https://www.nasdaq.com/')
    for off in range(-7, 29):
        day = today + dt.timedelta(days=off)
        if day.weekday() > 4:
            continue
        try:
            r = requests.get('https://api.nasdaq.com/api/calendar/earnings', params={'date': day.isoformat()}, headers=h, timeout=20)
            rows = ((r.json().get('data') or {}).get('rows')) or []
            okdays += 1
        except Exception as e:
            print(f'財報行事曆 {day} 抓不到：{e}'); continue
        for row in rows:
            s = str(row.get('symbol') or '').strip().upper()
            if s not in S:
                continue
            t = str(row.get('time') or '')
            e = {'d': day.isoformat(), 't': 'pre' if 'pre' in t else 'post' if 'after' in t else ''}
            cur = earn.get(s)
            # 有還沒到的就留最近的一個；否則留最近公布的那一個
            if not cur or (cur['d'] < today.isoformat() and e['d'] > cur['d']) or (cur['d'] >= today.isoformat() and today.isoformat() <= e['d'] < cur['d']):
                earn[s] = e
        time.sleep(0.4)
    print(f'財報行事曆：{okdays} 天有回應，範圍內 {len(earn)} 檔')
    if okdays < 10:
        print('回應的天數太少，這次不更新財報日'); return False
    old = load('events.json')
    if old and old.get('earn') == earn:
        print('財報日沒有變動'); return True
    save('events.json', {'upd': now_tw(), 'src': 'Nasdaq 財報行事曆', 'earn': dict(sorted(earn.items()))})
    print('已寫入 events.json')
    return True

# ---------- 美股指數（S&P 500、那斯達克、費半、VIX）與財報後的盤後價格 → data/mkt/us.json
IDX = {'SPX': '^GSPC', 'IXIC': '^IXIC', 'SOX': '^SOX', 'VIX': '^VIX'}

def _load_mkt():
    try:
        with open(os.path.join(ROOT, 'data', 'mkt', 'us.json'), encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return {}

def idx_row(k, days, old, cal=None):
    # 一個指數的一列；前一日收盤要是前一個交易日的：這次的日線 → 上次存的檔案（當時的收盤，或同一天已經算好的）→ 沒有就回傳 None
    d = max(days); p = prev_trading(d, cal); c = days[d]; pc = days.get(p); o = ((old or {}).get('idx') or {}).get(k) or {}
    if not pc and o.get('tradeDate') == p:
        pc = o.get('c')
    if not pc and o.get('tradeDate') == d and o.get('pcDate') == p:
        pc = o.get('pc')
    if not pc:
        return None
    return {'tradeDate': d, 'c': round(c, 2), 'pc': round(float(pc), 2), 'pcDate': p, 'pct': round((c / float(pc) - 1) * 100, 2)}

def fetch_mkt_us():
    import yfinance as yf
    exp = last_closed_us(); cal = _cal()
    out = {'upd': now_tw(), 'exp': exp, 'session': 'regular', 'src': 'Yahoo Finance（yfinance）日線', 'idx': {}}
    df = yf.download(list(IDX.values()), period='15d', interval='1d', auto_adjust=False, group_by='ticker', progress=False)
    days = set(); old = _load_mkt()
    for k, y in IDX.items():
        try:
            c = _col(df, y).dropna()
            c = c[[i.strftime('%Y-%m-%d') <= (exp or '9999') for i in c.index]]
            if len(c) < 1:
                continue
            d = c.index[-1].strftime('%Y-%m-%d'); days.add(d)
            r = idx_row(k, {i.strftime('%Y-%m-%d'): float(v) for i, v in zip(c.index, c.values)}, old, cal)
            if r:
                out['idx'][k] = r
            else:
                print(f'{k}：找不到 {prev_trading(d, cal)} 的收盤，這次不寫（不拿別天的頂替）')
        except Exception as e:
            print(f'{k} 失敗：{e}')
    out['tradeDate'] = max(days) if days else None
    out['ok'] = bool(exp) and out['tradeDate'] == exp and len(out['idx']) == len(IDX)
    print(f"指數：{ {k: v['tradeDate'] for k, v in out['idx'].items()} }，預期 {exp}，{'正常' if out['ok'] else '⚠️ 資料未更新'}")
    # 財報剛公布（前一個交易日盤後）：整個範圍裡有公布的都抓盤後時段最後價格，寫清楚基準（正常盤收盤）與美東時間
    # 只取盤後時段：正常盤收盤（提早收盤日依 holidays.json 的 usEarly）到美東 20:00。
    # 2026-12-06 起美東 21:00～24:00 是夜間時段，屬於下一個交易日，不能算進這一天的盤後。
    ev = (load('events.json') or {}).get('earn') or {}
    post = [s for s, e in ev.items() if e.get('d') == exp and e.get('t') == 'post']
    out['post'] = {}
    if post and exp:
        try:
            ym = {s.replace('.', '-'): s for s in post}
            h = yf.download(list(ym), period='5d', interval='5m', prepost=True, auto_adjust=False, group_by='ticker', progress=False)
            from zoneinfo import ZoneInfo
            aft_rng = post_window(exp, cal)
            for y, s in ym.items():
                try:
                    c = _col(h, y).dropna()
                    c.index = c.index.tz_convert(ZoneInfo('America/New_York'))
                    reg = c[[i.strftime('%Y-%m-%d') == exp and i.hour * 60 + i.minute < aft_rng[0] for i in c.index]]
                    aft = c[[i.strftime('%Y-%m-%d') == exp and aft_rng[0] <= i.hour * 60 + i.minute < aft_rng[1] for i in c.index]]
                    base = (load('prices.json') or {}).get('px', {}).get(s) if (load('prices.json') or {}).get('d') == exp else None
                    base = base or (float(reg.iloc[-1]) if len(reg) else None)
                    if base and len(aft):
                        t = aft.index[-1]
                        out['post'][s] = {'tradeDate': exp, 'ref': round(base, 4), 'px': round(float(aft.iloc[-1]), 4), 'pct': round((float(aft.iloc[-1]) / base - 1) * 100, 2), 'et': t.strftime('%H:%M'), 'session': 'post'}
                except Exception as e:
                    print(f'{s} 盤後價格失敗：{e}')
        except Exception as e:
            print('盤後價格整段失敗：', e)
    print(f'財報剛公布：{len(post)} 檔，抓到盤後價格 {len(out["post"])} 檔')
    if not out['idx']:
        print('指數都抓不到，不寫檔'); return False
    os.makedirs(os.path.join(ROOT, 'data', 'mkt'), exist_ok=True)
    with open(os.path.join(ROOT, 'data', 'mkt', 'us.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':')); f.write('\n')
    return True

if __name__ == '__main__':
    syms, _ = build_universe()
    if not syms:
        print('沒有範圍清單，結束'); sys.exit(0)
    try:
        st = fetch_prices(syms)
    except Exception as e:  # 價格這段出錯也要繼續抓財報日、指數
        st = {'ok': False, 'd': None, 'exp': None, 'n': 0, 'total': len(syms), 'why': f'程式錯誤：{e}'}
    try:  # 收盤歷史：失敗不影響其他資料
        exp_d = st.get('exp') or st.get('d')
        if exp_d:
            backfill_hist(syms, exp_d)
            print(f'收盤歷史：寫入 {save_hist(HIST, exp_d)} 天（{len(HIST)} 檔）')
    except Exception as e:
        print('收盤歷史失敗：', e)
    try:
        fetch_events(syms)
    except Exception as e:
        print('財報日整段失敗：', e)
    try:
        fetch_mkt_us()
    except Exception as e:
        print('美股指數整段失敗：', e)
    report(st)
