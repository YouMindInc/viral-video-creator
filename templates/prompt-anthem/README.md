此套件屬於 `viral-video-creator` monorepo。

# Prompt Anthem · HyperFrames

橫式（1920×1080）的品牌形象片，節奏冷靜，步驟如下：
- 「You. Just you.」開場：品牌圓球變成流動漸層，句子中間打開一個 prompt 卡片；
- 快閃成果、品牌 logo；
- 點陣波紋中長出成果、建議清單、浮動小工具畫布、「Please connect to …」串接工具；
- 一句話改版面、凌晨兩點的點子打字到手機；
- 成果回顧、logo、標語逐字浮現。

只需要文字和截圖／錄影：旁白自動產生，打字、游標點擊、轉場和音效都跟著旁白對時，背景配樂也會自動合成。風格拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 腳本（必備） | 依序列出場景，每個場景一到三句旁白（英文最自然；中文可把 `voice.speaker` 設為 `Meijia`）。 |
| 截圖或螢幕錄影（建議） | 成果畫面、操作錄影。直式、橫式都可以；影片可用 `start` 指定從第幾秒開始。 |
| 品牌名稱（必備） | `brand.name`；`brand.mark` 可放自己的 logo 圖（預設是漸層圓球）。 |
| 標語（必備） | 結尾的一句話，例如「Make it your way.」 |
| 錄音／配樂（可選） | 每句旁白可指定 `audio`；`music.file` 放背景音樂，沒有就用合成的環境音（`music.bed`）。 |

把自己的檔案放進 `assets/inputs/`（不納入 Git），再修改 `template.json` 的 `scenes`。

## 指令（在 monorepo 根目錄執行）

```sh
pnpm build:prompt-anthem      # 產生旁白、配樂、混音並輸出 index.html
pnpm preview:prompt-anthem    # 建置並開啟 http://localhost:3024
pnpm render:prompt-anthem     # 輸出 templates/prompt-anthem/renders/prompt-anthem.mp4
pnpm check:prompt-anthem      # lint + 瀏覽器版面檢查
```

用另一份設定建置：`node templates/prompt-anthem/scripts/build.mjs --config <檔案.json>`。

## 場景類型（`scenes[].type`）

| 類型 | 畫面 | 欄位 |
| --- | --- | --- |
| `intro` | 大字（`{o}` 那個字母變成漸層圓球）→ 圓球放大成流動漸層＋小字 → 「左字 ▢ 右字」中間的 prompt 卡片打字 | `word`、`whisper`、`left`、`prompt`、`right` |
| `montage` | 快閃：每個素材保持原比例浮在自己的模糊背景上 | `items`（1–8）、`each`（每張秒數，預設 0.6） |
| `logo` | 米白底、底部漸層光、圓球＋品牌名 | — |
| `prompt` | 點陣背景上的 prompt 卡片打字、游標按送出、彩色點波紋擴散、成果從點陣中長出並縮成視窗 | `prompt`、`media` |
| `suggest` | 「Suggestions」三欄建議＋「So, what's next?」輸入框，游標選中一欄變紫，接著全版 `media` | `items`（`title`、`sub`）、`pick`、`label`、`placeholder`、`time`、`media` |
| `canvas` | 米色畫布上漂浮的小視窗，中間 prompt 輸入框依序打出指令，每次送出多一個視窗 | `tiles`（2–6）、`prompts`（1–3） |
| `connect` | 「Please connect to [圖示 名稱]」逐一打字換工具，送出後轉黑底，App 與工具兩個膠囊連起來 | `lead`、`tools`（`name`、`icon` 或 `color`）、`app` |
| `screen` | 視窗中的畫面＋彈出 prompt 卡片，送出後換成 `after`，可再放大某個區域 | `media`、`prompt`、`after`、`zoom`（`x`、`y` 0–1，`scale` 1–3）、`dark` |
| `restyle` | 大字（襯線）＋輸入框，每句指令切換一種風格（電光藍像素、清新綠），最後放大文字、拖動色相滑桿 | `word`、`prompts`（1–2）、`chips`、`media` |
| `type` | 深夜黑底：小輸入框＋自動完成＋鍵帽，接著超大字打出整句，再升起手機或視窗 | `text`、`autocomplete`、`media`、`device`（`phone`／`window`） |
| `outro` | 圓球＋光暈 → 品牌組合 → 標語逐字由紫轉黑 | `tagline` |

媒體欄位可以是路徑字串，或 `{ "src", "start", "fit" }`：`start` 是影片從第幾秒開始，`fit` 是 `cover`（預設）或 `contain`。

旁白格式、語音與快取規則和 Swap List 相同：每句可以是字串，或 `{ "text", "speak", "audio" }`；快取在 `assets/voice/`。顏色在 `colors`（`paper`、`ink`、`accent`、`accent2`、`lilac`、`mint`、`night`）。

範例腳本介紹的是這個 repo 本身，截圖取自其他模板的實際畫面。
