此套件屬於 `viral-video-creator` monorepo。

# Launch Teaser · HyperFrames

「產品發表預告」：無旁白的 App 預告短片，結構如下：
- 「Introducing」；
- App 圖示；
- 品牌 Logo；
- 三到四個功能，每個功能是一句標題加上動態的手機或小工具畫面；
- 「and much more」；
- Logo 收尾。

整體是純黑畫面，頂部有一道紅色聚光，光裡飄著粒子；數字會跳動，進度條會填滿。只需要文字，不需要任何影片素材。音樂和音效由程式合成，也可以換成自己的配樂。風格拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

範例品牌是 YouMind（標誌與 App 圖示放在 `assets/brand/`），功能文字只是示意，請換成實際內容。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 品牌（必備） | `brand.name`、`brand.mark`（透明背景的標誌，會依主色上色）、`brand.icon`（App 圖示，可選）。 |
| 功能文字（必備） | 每個功能一句標題，加上小工具裡要顯示的數字與標籤。 |
| 配樂（可選） | `music.file`；沒有的話使用內建的氛圍音。`sfx: false` 關掉轉場音效。 |
| 主色（可選） | `colors.accent`、`accentLight`、`glow`（聚光顏色）、`green`（進度卡）。 |

把自己的檔案放進 `assets/inputs/`（不納入 Git），再修改 `template.json`。

## 指令（在 monorepo 根目錄執行）

```sh
pnpm build:launch-teaser      # 合成音軌並輸出 index.html
pnpm preview:launch-teaser    # 建置並開啟 http://localhost:3025
pnpm render:launch-teaser     # 輸出 templates/launch-teaser/renders/launch-teaser.mp4
pnpm check:launch-teaser      # lint + 瀏覽器版面檢查
```

## 場景類型（`scenes[].type`）

場景依序首尾相接，`duration` 是秒數（未填用參考影片的長度）。

| 類型 | 畫面 | 欄位 |
| --- | --- | --- |
| `kicker` | 一行字，紅色光帶由左掃到右 | `text` |
| `icon` | 玻璃圓盤裡的圖示，外圈有一道紅光繞行 | `icon` |
| `logo` | 標誌＋品牌名，紅色發光；中途的 Logo 離場前轉灰，最後一個 Logo 慢慢變暗 | `name`（預設 `brand.name`） |
| `island` | 標題＋從下方升起的手機，動態島展開成即時活動（圖示、刻度條、數字標籤） | `title`、`then`、`thenAt`（換標題並放大鏡頭）、`icon`、`value`（`from`、`to`、`unit`）、`bars` |
| `widgets` | 標題＋手機桌面小工具：連續天數方塊＋目標進度（數字、進度條、一週打勾） | `title`、`streak`（`icon`、`value`、`label`）、`progress`（`from`、`to`、`goal`、`days`、`dayAt`） |
| `card` | 標題＋浮起的方形小工具 | `title`、`kind`，其餘見下表 |

| `card.kind` | 內容 | 欄位 |
| --- | --- | --- |
| `snapshot` | 圖示＋名稱、紅白比例條、跳動數字、走勢線、最多 3 格統計 | `icon`、`name`、`sub`、`from`、`to`、`unit`、`split`（0–1）、`stats`（`icon`、`value`、`label`） |
| `progress` | 連續天數、一週七個圓點（綠色勾）、目標數字與百分比、綠色進度條 | `icon`、`label`、`sub`、`days`、`metric`、`value`、`goal` |

標題裡用 `{大括號}` 包住的字會先閃主色再轉白。

所有場景都可以加：
- `sound`：`hit`、`whoosh`、`shimmer` 或 `none`；
- `light`：`true` 或 `false`，強制打開或關閉聚光。

聚光預設從第一個 `logo` 開始亮，最後一個 `logo` 熄滅。

## 圖示

`icon` 欄位可以是：
- `brand`：品牌標誌；
- `app`：App 圖示；
- 內建圖示：`walk`、`flame`、`spark`、`book`、`note`、`clock`、`bolt`、`heart`、`chart`、`flag`、`check`；
- 圖片路徑：`assets/inputs/…`。

## 音訊

`music.file` 留空時，會合成一段 A 小調氛圍音。轉場音效同樣由程式合成，不需授權：
- `hit`：低頻撞擊；
- `whoosh`：風聲；
- `shimmer`：高頻閃光。

音軌與音效快取在 `assets/audio/`（不納入 Git），內容改變才會重新產生。自己的配樂會循環到片長，並在結尾淡出。
