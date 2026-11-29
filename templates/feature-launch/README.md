此套件屬於 `viral-video-creator` monorepo。

# Feature Launch · HyperFrames

橫式（1920×1080）的功能發佈片，沒有旁白，只有音樂和產品畫面：
- 「答案都散在各個平台裡」開場，下面一排真實封面；
- 黑底大標題：功能名稱和支援的平台；
- 產品首頁：點 + → 添加連接器 → 打開開關；
- 五段示範：每段打一句問題，問題飛到頂端變成膠囊，agent 步驟逐一完成，再出現該平台專屬的結果頁；
- 九宮格：更多一句話問題；
- 結尾：功能名稱＋開關被游標打開、平台圖示、文案與網址。

風格與逐場景拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 功能名稱、標籤、文案（必備） | `brand.tag`、`title`、`end` 的文字。 |
| 五個示範問題與結果（必備） | 每段的 `query`、`steps`、`elapsed` 和 `result` 內容（評論、抱怨、正反評價、廣告、筆記）。 |
| 封面、縮圖、手機畫面（建議） | 圖片；廣告手機也可以放影片。沒有就用 `assets/sample/` 的漸層佔位圖。 |
| 音樂（建議） | `music.file`；沒有就自動合成背景音樂。 |

把自己的檔案放進 `assets/inputs/`（不納入 Git），再修改 `template.json`。

## 指令（在 monorepo 根目錄執行）

```sh
pnpm build:feature-launch      # 輸出 index.html
pnpm preview:feature-launch    # 建置並開啟 http://localhost:3026
pnpm render:feature-launch     # 輸出 templates/feature-launch/renders/feature-launch.mp4
pnpm check:feature-launch      # lint + 瀏覽器版面檢查
```

用另一份設定建置：`node templates/feature-launch/scripts/build.mjs --config <檔案.json>`。

## 場景類型（`scenes[].type`）

每個場景都可以加 `duration`（秒）。省略就用參考片的長度，改長或改短時動畫節奏會等比例伸縮。

| 類型 | 畫面 | 欄位 |
| --- | --- | --- |
| `hook` | 灰色問句、超大標題、一排 1–7 張封面（左下角平台徽章） | `question`、`title`、`cards`（`media`、`platform`） |
| `title` | 黑底、「● 標籤」膠囊、白色大標題、平台圖示 | `title`、`platforms` |
| `demo` | 首頁打字 → 問題飛到頂端 → 步驟 → 結果頁；第一段加 `menu` 會先開 + 選單、打開連接器 | `query`、`platform`、`steps`（1–3）、`elapsed`、`tint`（兩色）、`menu`、`result` |
| `grid` | 標題＋最多 9 張問題卡（每張 1–2 個平台） | `title`、`cards`（`platforms`、`text`，`\n` 換行） |
| `end` | 標籤、圖示字＋功能名＋開關（游標打開）、平台圖示、文案、網址；加 `logo` 會在最後收成品牌 Logo | `icon`、`title`、`platforms`、`caption`、`cta`、`logo`（`mark` 透明 PNG、`name` 可省略、`at` 第幾秒開始，預設 6.85） |

## 結果頁（`result.kind`）

| 種類 | 內容 | 欄位 |
| --- | --- | --- |
| `comments` | 影片卡（播放數跳動）→ 兩則高讚評論（`{}` 內黃色標記）→ 註記 → 紫色結論膠囊 → 選題卡（標題逐字出現、三個鏡頭） | `video`、`label`、`comments`、`note`、`pick`、`brief` |
| `complaints` | 三支傾斜手機、四個引言泡泡（`tag` 紅／`tone: "dark"` 黑）、分類面板（長條＋「至少 N 條」）、黑色結論列（`{}` 內黃字） | `phones`、`bubbles`、`title`、`meta`、`rows`、`conclusion` |
| `compare` | 兩張影片卡（播放數跳動）、左綠「夸的」右紅「吐槽的」各 4 條、註腳 | `videos`、`pros`、`cons`、`footnote` |
| `ads` | 三支播放中的廣告手機 → 游標選中一支放大＋黃色印章 → 「為什麼」、兩張重點卡、說明、來源 | `ads`（`media` 可為影片）、`pick`、`badge`、`why`、`points`、`explanation`、`source` |
| `notes` | 六則筆記滑入 → 勾選 → 展開成四張選題卡（「今天就能拍」徽章） | `label`、`notes`、`topics`（`note` 指向第幾則）、`source` |

平台代號：`youtube`、`tiktok`、`instagram`、`x`、`threads`、`reddit`、`linkedin`、`xiaohongshu`、`douyin`、`bilibili`。

中文字型使用 macOS 內建的蘋方（PingFang SC），拉丁字用隨附的 Inter；在沒有蘋方的系統上會退回預設黑體。

範例 `template.json` 用的是參考片的文案與漸層佔位圖，結尾收在 YouMind Logo（`assets/brand/youmind-mark.png`）。`assets/inputs/replica/replica.json` 是從參考片截取素材、逐幀對齊的完整復刻（素材不納入 Git）。
