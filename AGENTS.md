# AGENTS.md

> 給所有 AI 開發工具（Claude Code、Codex、OpenCode…）的規則，只有這一份。`CLAUDE.md` 只是引用這份，不要在那裡加內容。

投資帳本：純前端網頁 App（GitHub Pages），記帳、策略檢核、信貸試算。使用者的資料只存在自己的瀏覽器；`data/` 是 GitHub Actions 抓的公開市場資料。回覆與 PR 說明用繁體中文。

## 鐵則：這是公開 repo
- 程式、註解、測試、資料、commit 訊息、PR 說明都不能出現任何人的個人資料或個人策略：持股代號清單、股數、金額、成本、貸款條件、帳戶名稱、個人策略的參數與說明。
- 範例一律用通用標的（2330、2454、0050）；測試設定檔用虛構數字；註解不寫是哪一檔股票發生的問題。
- 抓資料的流程不讀任何使用者輸入；範圍只以整個市場、指數或類別增減。

## 工作方式
- 使用者說「開始」之前，只討論、釐清、提方案，不改程式、不推分支。
- 大改分批，每批一個能獨立合併的 PR，避免做到一半。
- 改了 `js/`，就把 `index.html` 裡所有 `?v=` 改成新版本號（`YYYYMMDD` 加字母，例如 `20261127a`）。
- 碰到計算或存檔格式的 PR，開之前先做獨立審查：由沒看過開發過程的人或代理，照使用者的原話、這份規則和差異檢查。只改文字的小改不用。
- 不手改排程產生的 `data/` 檔案；改抓取程式時在分支上實跑驗證。

## 不能改壞的
- 信貸計算：改動前後，信貸卡片、結算、還款數字要和 main 完全相同。
- `tools/test/expected/` 只有在刻意改計算規則、確認新數字正確時，才用 `--update` 重新產生。

## 測試（改 `js/` 或 `tools/` 後全跑）
```
node tools/test/all.mjs
```
- 需要 Node 20 以上和 Python 3，不用安裝套件、不連網路。GitHub 的自動檢查（`test.yml`）跑同一個指令。
- 會自動找 `tools/test/` 裡所有 `*-test.mjs`、`*-test.py`；新測試照這個命名放進去就會跑，不用改清單。
- 只跑幾個：`node tools/test/all.mjs cash fut`（檔名包含這些字的）。

## 結構
- `index.html`：畫面、樣式、使用說明；`js/`：`engine.js`（信貸計算核心；帳戶現金也在這裡：主動、被動各記自己的填寫日期 `S.cashDa`／`S.cashDp`，`cashFill` 填餘額、`cashAt` 從各自的日期推算、`pendList` 還沒入帳的錢、`S.xfer` 帳戶間轉帳；交割日 `addBD` 照 `data/mkt/holidays.json`，每年更新時 `tw` 和 `twSettle` 都要補）、`asset-*`、`trend-ui.js`（資產趨勢圖：台股、美股共用的畫法，兩邊只準備資料；美股每天的部位由 `us-engine.js` 的 `usTrend` 從紀錄往回推）、`strategy-*`、`div-auto.js`（配息自動記帳：除息日與每股看 `data/ck/adj.json`、發放日看 `data/mkt/pay.json`；寫進 `S.trades` 並標 `x.au`，不算「有修改」，手動的優先，刪掉的記在 `S.divNo`）、`check.js`（條件判斷）、`eval.js`、`us-*`、`ai-ask.js`／`ai-import.js`（AI 討論與匯入）、`brief-sync.js`（上傳晨報用資料）、`cloud.js`（加密雲端備份，存到使用者自己的私人 repo）、`wk-cand.js`（評估頁的週報候選，讀使用者私人 repo 的候選清單）、`company.js`（評估頁「先看公司」：不套策略的數字與同族群比較、`q:'co'` 的問 AI 文字、不歸類的規劃；族群分類用 `prices.js` 的 `grpLoad` 載入）、`pie.js`（配置圓餅圖：台股、美股「🧩 配置」與總覽「🌐 全資產」共用）、`setup.js`（第一次設定精靈與「⚙️ 功能設定」：`S.use` 決定隱藏信貸、策略頁；沒有 `S.use` 的舊設定檔全部顯示；持股可以用券商截圖請 AI 整理，`suAiParse` 讀回覆並和截圖對照）、`quick.js`（底部「＋記交易」四頁共用；打一句話記交易：台股、美股共用的解析與多筆預覽，寫入走 `asTradeDo`／`usTxDo`；AI 匯入裡的美股交易也轉到這裡）、`watch.js`（觀察名單；「🎯 觀察買價」存在每一檔的 `bp`／`bpD`／`wt`：拉回到、站上、站上均線、在等什麼事，今日頁提醒到了沒；`bpT`／`bpN` 是設定日和那時已有的買進筆數，之後有新的買進就收起來、滿 30 天問一次）、`strategy-edit.js`（策略編輯器：只改策略的文字，沒動到的行不變；`SE_CAT`／`SE_EXIT` 是可以選的條件，`check.js` 加新的判斷寫法時這裡也要加；檔數的判斷要和 `eval.js` 的 `evCheck` 一樣；不顯示報酬）、`shadow-view.js`（策略頁「🧪 影子帳本」：讀使用者私人 repo 的影子帳本摘要，有連私人 repo 才出現）、`scen.js`（族群輪動劇本：「📋 問 AI」的評估、買進、復盤每檔多一行劇本提示，讀使用者私人 repo 的劇本檔）、`thlog.js`（論點修改紀錄 `S.thLog` 與永久匯入紀錄 `S.impLog`；AI 匯入、手動改論點都記）、`stopline.js`（不照做的最後防線與期限 `T.df`；防線就是論點的停損價，往下改的次數看 `S.thLog`；加碼後停損只能往上、跌破停損不能加碼）、`newbuy.js`（新資金規則：買進要有論點 `nbNeed`／`nbErr`、策略「暫停新買進」`strategies[].pz`、不歸類成績 `nbScore`、目標價照策略規則算 `nbTg`（手填的 `T.tgtPx` 只有不歸類用）、和現有持股的相關 `nbCor`）、`fut-*`（期貨：權益算進被動與信貸帳戶總值，曝險另外算；沒有 `S.fut` 或 `fut.on` 不是 true 時，所有數字和沒有期貨時相同）。
- `data/sources.json`：消息來源分級（官方、新聞媒體、只當線索、不用）和可以限定搜尋的網域。手動維護，不是排程抓的；問 AI 的文字（`ai-ask.js` 的 `aaSrcRule`）和其他讀公開資料的工具共用，要改只改這一份。
- `tools/fetch-*`：抓資料；`.github/workflows/`：排程；`catchup.yml` 補跑過期資料。

## 畫面慣例
- 顏色：漲紅 `.up`、跌綠 `.dn`、通過 `.ok`、警告 `.bad`、提醒 `.wn`。
- emoji 在顯示時由 `js/icons.js` 換成線條圖示，程式字串不用改。
- 說明文字收進 ⓘ（`tipI()`）；數字、警告、隱私提醒留在畫面上。
