# 美股抓價的判斷邏輯測試（不連網路，用假的資料來源）：python3 tools/test/us-fetch-test.py
# 重點：Yahoo 給舊資料時要重抓、還是舊的就回報 ok=False（流程顯示失敗），不能再「顯示成功、其實是舊價格」
import importlib.util, json, os, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
spec = importlib.util.spec_from_file_location('fus', os.path.join(ROOT, 'tools', 'fetch-us.py'))
M = importlib.util.module_from_spec(spec); spec.loader.exec_module(M)
M.OUT = tempfile.mkdtemp()  # 不碰真的 data/us
fails = 0

def eq(a, b, name):
    global fails
    if a == b:
        print('✓', name)
    else:
        fails += 1; print('✗', name, '\n  得到', a, '\n  應該', b)

SY = [f'S{i}' for i in range(100)]
row = lambda d, c=10.0: (d, c)
def src(rows):  # 回傳固定資料的假來源，並記下被要求抓哪些代號
    calls = []
    def f(symbols, upto):
        calls.append(list(symbols)); return {s: rows[s] for s in symbols if s in rows}
    f.calls = calls
    return f
waits = []
pause = lambda s: waits.append(s)
def reset(old=None):
    p = os.path.join(M.OUT, 'prices.json')
    if os.path.exists(p): os.remove(p)
    if old: M.save('prices.json', old)
    waits.clear()
cur = lambda: M.load('prices.json') or {}

# 1) 一次就抓到最新：不重抓、ok
reset()
st = M.fetch_prices(SY, '2026-11-16', src({s: row('2026-11-16') for s in SY}), src({}), pause)
eq([st['ok'], st['d'], st['tries'], cur().get('d'), cur().get('ok')], [True, '2026-11-16', 0, '2026-11-16', True], '一次就是最新 → 不重抓，寫檔，ok')

# 2) 這次的狀況：Yahoo 全部給前一天 → 馬上重抓一次、等 5 分鐘再抓一次，還是舊的 → ok=False，不覆蓋同一天的舊檔
reset({'d': '2026-11-13', 'px': {s: 10.0 for s in SY}})
r = src({s: row('2026-11-13') for s in SY})
st = M.fetch_prices(SY, '2026-11-16', src({s: row('2026-11-13') for s in SY}), r, pause)
eq([st['ok'], st['d'], st['tries'], waits, len(r.calls)], [False, '2026-11-13', 2, [300], 2], '一直是舊的 → 重抓 2 次（中間等 5 分鐘），回報 ok=False')
eq('2026-11-16' in st['why'] and '2026-11-13' in st['why'], True, '原因寫出應該要有的日期和實際日期')

# 3) 第一次舊、重抓後變新的 → ok，寫入新的日期
reset({'d': '2026-11-13', 'px': {s: 10.0 for s in SY}})
st = M.fetch_prices(SY, '2026-11-16', src({s: row('2026-11-13') for s in SY}), src({s: row('2026-11-16', 11.0) for s in SY}), pause)
eq([st['ok'], st['tries'], waits, cur().get('d'), cur()['px']['S0']], [True, 1, [], '2026-11-16', 11.0], '重抓後變最新 → 不用等，寫入新價格')

# 4) 大部分最新、少數幾檔抓不到（下市、改代號）→ 只快速重抓那幾檔，不等 5 分鐘，ok
reset()
rows = {s: row('2026-11-16') for s in SY[:97]}
r = src({})
st = M.fetch_prices(SY, '2026-11-16', src(rows), r, pause)
eq([st['ok'], st['n'], waits, r.calls], [True, 97, [], [SY[97:]]], '少數幾檔抓不到 → 只重抓那 3 檔一次、不等，ok')

# 5) 比現有檔案新、但還不是預期日期（檔案停在 11/12，抓到 11/13，應該要 11/16）→ 先存 11/13（ok:false），回報失敗
reset({'d': '2026-11-12', 'px': {s: 9.0 for s in SY}})
st = M.fetch_prices(SY, '2026-11-16', src({s: row('2026-11-13') for s in SY}), src({}), pause)
eq([st['ok'], cur().get('d'), cur().get('ok')], [False, '2026-11-13', False], '比現有的新但不是最新 → 先存起來，標 ok:false，回報失敗')

# 6) 涵蓋率不到 90% → 不寫檔、回報失敗
reset({'d': '2026-11-13', 'px': {'S0': 1.0}})
st = M.fetch_prices(SY, '2026-11-16', src({s: row('2026-11-16') for s in SY[:50]}), src({}), pause)
eq([st['ok'], cur().get('d'), '90%' in st['why']], [False, '2026-11-13', True], '只抓到 50% → 不寫檔、回報失敗')

# 7) 來源出錯 → 回報失敗，不會讓整支程式停掉
def boom(symbols, upto): raise RuntimeError('網路斷了')
reset()
st = M.fetch_prices(SY, '2026-11-16', boom, boom, pause)
eq([st['ok'], st['d'], cur()], [False, None, {}], '來源出錯 → 回報失敗、不寫檔')

# 8) 同一天、價格沒變 → ok，不重寫
reset({'d': '2026-11-16', 'px': {s: 10.0 for s in SY}, 'upd': 'x'})
st = M.fetch_prices(SY, '2026-11-16', src({s: row('2026-11-16') for s in SY}), src({}), pause)
eq([st['ok'], cur().get('upd')], [True, 'x'], '已經是最新、價格沒變 → ok，不重寫')

# 9) Summary 與交給下一步的結果
out, summ = tempfile.mktemp(), tempfile.mktemp()
os.environ['GITHUB_OUTPUT'], os.environ['GITHUB_STEP_SUMMARY'] = out, summ
M.report({'ok': False, 'd': '2026-11-13', 'exp': '2026-11-16', 'n': 600, 'total': 600, 'why': '測試'})
eq(open(out).read(), 'px_ok=false\n', '不是最新 → px_ok=false（流程最後一步會顯示失敗）')
eq('停在 2026-11-13，應該要有 2026-11-16' in open(summ).read(), True, 'Summary 頁寫明停在哪天、應該要哪天')

# 10) yf.download 的欄位排法（2026-11-18：只抓一檔時是兩層欄位，舊程式 df['Close'] 出錯，NVDA 盤後價格沒抓到）
try:
    import pandas as pd
except ImportError:
    pd = None
    print('（沒有 pandas，略過欄位排法測試）')
if pd is not None:
    idx = pd.to_datetime(['2026-11-16', '2026-11-17'])
    one = pd.DataFrame([[1.0, 10.0], [2.0, 11.0]], index=idx, columns=pd.MultiIndex.from_tuples([('NVDA', 'Open'), ('NVDA', 'Close')]))
    two = pd.DataFrame([[10.0, 20.0], [11.0, 21.0]], index=idx, columns=pd.MultiIndex.from_tuples([('NVDA', 'Close'), ('AAPL', 'Close')]))
    swap = pd.DataFrame([[10.0, 20.0], [11.0, 21.0]], index=idx, columns=pd.MultiIndex.from_tuples([('Close', 'NVDA'), ('Close', 'AAPL')]))
    flat = pd.DataFrame({'Open': [1.0, 2.0], 'Close': [10.0, 11.0]}, index=idx)
    eq([M._col(one, 'NVDA').iloc[-1], M._col(two, 'AAPL').iloc[-1], M._col(swap, 'AAPL').iloc[-1], M._col(flat, 'NVDA').iloc[-1]],
       [11.0, 21.0, 21.0, 11.0], '只抓一檔（兩層欄位）、多檔、欄位在前、單層欄位都取得到收盤價')
    try:
        M._col(two, 'TSLA'); eq('沒出錯', '出錯', '沒抓到的代號要出錯（交給呼叫端略過）')
    except KeyError:
        eq(True, True, '沒抓到的代號要出錯（交給呼叫端略過）')

# 收盤歷史（2026-11-30）：依月份併檔、同一天以新的為準、不寫還沒收盤的日子、和台股 data/px 同格式
import shutil
pxd = os.path.join(M.OUT, 'px')
if os.path.isdir(pxd): shutil.rmtree(pxd)
n1 = M.save_hist({'AAA': {'2026-10-30': 10.0, '2026-11-02': 11.0}, 'BBB': {'2026-11-02': 20.0}}, '2026-11-02')
n2 = M.save_hist({'AAA': {'2026-11-02': 11.5, '2026-11-03': 12.0}, 'CCC': {'2026-11-03': 30.0, '2026-11-04': 31.0}}, '2026-11-03')
oct_, nov = M.load(os.path.join('px', '2026-10.json')), M.load(os.path.join('px', '2026-11.json'))
eq([n1, n2], [2, 2], '寫入的天數（10/30、11/02；11/02、11/03，11/04 還沒收盤不寫）')
eq(oct_, {'codes': ['AAA'], 'd': {'2026-10-30': [10.0]}}, '10 月一個檔')
eq(nov, {'codes': ['AAA', 'BBB', 'CCC'], 'd': {'2026-11-02': [11.5, 20.0, None], '2026-11-03': [12.0, None, 30.0]}}, '11 月：新的代號加進 codes、同一天以新的為準、缺的是 null')

# 現有的檔案已經是預期日期、這次 Yahoo 給舊的（2026-12-03 台灣 10:00 的狀況）：不覆蓋、不算失敗
reset({'d': '2026-12-02', 'ok': True, 'n': 100, 'px': {s: 12.0 for s in SY}})
st = M.fetch_prices(SY, '2026-12-02', src({s: row('2026-12-01') for s in SY}), src({s: row('2026-12-01') for s in SY}), pause)
eq([st['ok'], st['d'], st['why'], cur().get('d'), cur().get('px', {}).get('S0')], [True, '2026-12-02', '', '2026-12-02', 12.0], '現有的已是預期日期 → 保留、ok')
reset({'d': '2026-12-02', 'ok': False, 'px': {s: 12.0 for s in SY}})
st = M.fetch_prices(SY, '2026-12-03', src({s: row('2026-12-01') for s in SY}), src({s: row('2026-12-01') for s in SY}), pause)
eq(st['ok'], False, '現有的也不是預期日期 → 照樣回報失敗')

# 前一日收盤要是「前一個交易日」的（2026-12-24：Yahoo 整天漏掉前一個交易日，舊程式拿前兩天的當前一日）
C = {'us': ['2026-11-26']}
eq([M.prev_trading('2026-11-10', C), M.prev_trading('2026-11-09', C), M.prev_trading('2026-11-27', C)], ['2026-11-09', '2026-11-06', '2026-11-25'], '前一個交易日：平日、週一、休市日隔天')
if os.path.isdir(pxd): shutil.rmtree(pxd)
M._cal = lambda: C
M.save_hist({'S0': {'2026-11-06': 9.0, '2026-11-09': 20.0, '2026-11-10': 21.0}, 'S1': {'2026-11-09': 30.0, '2026-11-10': 31.0}, 'S2': {'2026-11-06': 40.0, '2026-11-09': 40.0, '2026-11-10': 42.0}, 'S4': {'2026-11-09': 7.0}}, '2026-11-10')
M.HIST.clear(); M.HIST.update({
    'S0': {'2026-11-06': 9.0, '2026-11-09': 20.0, '2026-11-11': 22.0},   # 這次漏了 11/10 → 用存過的 21，不是 11/09 的 20
    'S1': {'2026-11-09': 30.0, '2026-11-10': 31.5, '2026-11-11': 33.0},  # 這次有 11/10 → 用這次的
    'S2': {'2026-11-06': 10.0, '2026-11-09': 10.0, '2026-11-11': 11.0},  # 一股分四股：存過的是分割前的價格，不能比 → 留空
    'S3': {'2026-11-09': 5.0, '2026-11-11': 6.0},                        # 哪裡都沒有 11/10 → 留空
    'S4': {'2026-11-09': 7.0, '2026-11-11': 8.0}})
eq(M.prev_closes('2026-11-11', ['S0', 'S1', 'S2', 'S3', 'S4'], C), ('2026-11-10', {'S0': 21.0, 'S1': 31.5}), '前一日收盤：用對的日期；對不到就留空，不拿別天的')
# 已經存了錯的前一日收盤、收盤價沒變 → 重抓時要改正（舊程式只比收盤價，不會存）
R = {s: row('2026-11-11', 22.0) for s in SY}
reset({'d': '2026-11-11', 'ok': True, 'px': {s: 22.0 for s in SY}, 'pv': {'S0': 20.0}, 'upd': 'x'})
st = M.fetch_prices(SY, '2026-11-11', src(R), src({}), pause)
eq([st['ok'], cur()['pv'], cur().get('pvd'), cur().get('upd') != 'x'], [True, {'S0': 21.0, 'S1': 31.5}, '2026-11-10', True], '收盤價沒變、前一日收盤錯了 → 重抓時改正')
up = cur()['upd']; M.save('prices.json', dict(cur(), upd='y'))
st = M.fetch_prices(SY, '2026-11-11', src(R), src({}), pause)
eq(cur()['upd'], 'y', '兩個都沒變 → 不重寫')
# 早上存的前一日收盤是錯的，之後重抓只拿到一部分（不到 90%）→ 收盤價保留，前一日收盤用這次的歷史改正，不算失敗
M.save_hist({s: {'2026-11-10': 21.0} for s in SY}, '2026-11-10')
reset({'d': '2026-11-11', 'ok': True, 'n': 100, 'px': {s: 22.0 for s in SY}, 'pv': {s: 20.0 for s in SY}})
part = src({s: R[s] for s in SY[:80]})
M.HIST.clear()
st = M.fetch_prices(SY, '2026-11-11', part, src({}), pause)
eq([st['ok'], len(cur()['px']), cur()['px']['S99'], set(cur()['pv'].values()), cur()['pvd']], [True, 100, 22.0, {21.0}, '2026-11-10'], '重抓只拿到 80% → 保留收盤價、改正前一日收盤、不算失敗')
M.HIST.clear()
# 指數同樣要對日期
days = {'2026-11-09': 100.0, '2026-11-11': 110.0}
eq(M.idx_row('X', dict(days, **{'2026-11-10': 105.0}), {}, C)['pct'], 4.76, '指數：這次的日線有前一個交易日')
eq(M.idx_row('X', days, {'idx': {'X': {'tradeDate': '2026-11-10', 'c': 105.0}}}, C), {'tradeDate': '2026-11-11', 'c': 110.0, 'pc': 105.0, 'pcDate': '2026-11-10', 'pct': 4.76}, '指數：漏了一天 → 用上次存的收盤')
eq(M.idx_row('X', days, {'idx': {'X': {'tradeDate': '2026-11-11', 'c': 110.0, 'pc': 105.0, 'pcDate': '2026-11-10'}}}, C)['pc'], 105.0, '指數：同一天再抓一次又漏了 → 保留對的')
eq([M.idx_row('X', days, {'idx': {'X': {'tradeDate': '2026-11-11', 'pc': 100.0, 'pcDate': '2026-11-09'}}}, C), M.idx_row('X', days, {}, C)], [None, None], '指數：存的也是錯的或沒有 → 不寫')

# 財報後盤後價格的時段（2026-12-03）：只取正常盤收盤到美東 20:00；21:00 起是夜間時段，屬於下一個交易日
cal = {'usEarly': {'2026-11-27': '13:00'}}
eq(M.post_window('2026-12-07', cal), (16 * 60, 20 * 60), '一般交易日：16:00～20:00')
eq(M.post_window('2026-11-27', cal), (13 * 60, 20 * 60), '提早收盤日：13:00～20:00')
lo, hi = M.post_window('2026-12-07', cal)
eq([lo <= 19 * 60 + 55 < hi, lo <= 21 * 60 + 5 < hi, lo <= 15 * 60 + 55 < hi], [True, False, False], '19:55 算盤後；21:05（夜間時段）、15:55（正常盤）不算')

print('全部通過' if not fails else f'{fails} 項失敗')
sys.exit(1 if fails else 0)
