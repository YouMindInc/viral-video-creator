# Viral video creator

影片製作 monorepo。`editorial-explainer` 是第一個可重複使用的 HyperFrames 模板，搭配 Apple Core ML SAM2 人物去背工具。

## 模板一覽

<img width="1000" alt="模板預覽" src="docs/templates-preview.gif" />

| 模板 | 內容 |
| --- | --- |
| [editorial-explainer](templates/editorial-explainer/README.md) | 上方產品影片、中間標題與字幕、下方 SAM2 去背人物凸出圓角框 |
| [prompt-recipe](templates/prompt-recipe/README.md) | Prompt 卡片＋參考圖→模型名稱→AI 生成影片排成配方海報，播完接 YouMind 結尾卡與留言引導旁白 |
| [quickcut-tutorial](templates/quickcut-tutorial/README.md) | 自拍講解為主軸，每 1.5–4 秒切到螢幕錄影、AI 成果或大字標題 |
| [swap-list](templates/swap-list/README.md) | 無人臉倒數：付費 App 逐一換成 GitHub 免費版，只要文字，旁白自動產生 |
| [feature-drop](templates/feature-drop/README.md) | 無人臉功能爆料：BREAKING 開場、編號功能面板、三步設定、留言關鍵字 |
| [launch-teaser](templates/launch-teaser/README.md) | 無聲 App 預告片：Introducing 開場、深紅聚光燈、手機動態島與小工具動畫，只要文字 |
| [prompt-anthem](templates/prompt-anthem/README.md) | 橫式品牌形象片：「You. Just you.」、自動打字的 prompt、點陣中長出成果、螢幕錄影浮動視窗 |
| [feature-launch](templates/feature-launch/README.md) | 橫式功能發佈片：散落各平台的問題 → 開啟連接器 → 五段「一句話提問 → 結果頁」示範 → 九宮格 → 開關結尾，只有音樂 |
| [edit-swarm](templates/edit-swarm/README.md) | 4:5 剪輯工作台：十八個游標同時拖素材、打字幕、抓 9:16 裁切框、點遍整個介面，片段硬切加鏡頭推拉，最後衝進輸出畫面轉到 YouMind 結尾卡 |

```text
viral-video-creator/
├── templates/editorial-explainer/       HyperFrames composition、素材設定頁、範例影片
├── tools/sam2/                SAM2 程式、固定依賴、模型說明與本機環境
├── scripts/verify-monorepo.mjs
├── package.json              pnpm workspace 與統一指令
├── pnpm-lock.yaml
└── pnpm-workspace.yaml
```

## editorial-explainer preview

<img width="1582" height="1035" alt="editorial-explainer-preview" src="https://github.com/user-attachments/assets/6abc23fc-b8cf-4fe1-8ebe-439a83881c6c" />


## 一個指令產生影片

```sh
cd ~/code/viral-video-creator
pnpm generate:editorial-explainer
```

依提示提供下半部人物錄影、上半部產品／分享內容動畫、品牌、兩行標題、內容標籤與字幕。可以將 Finder 裡的檔案直接拖進 Terminal；按 Enter 沿用畫面上的預設值，文字欄輸入 `-` 清空。最後選 `sam2`（人物輪廓加圓角場景）或 `original`（原片裁切）。位置與配色沿用目前模板，可先在素材設定頁調整。

字幕可提供 `.srt`，輸入 `auto` 用本機 Whisper 辨識，或輸入 `none` 不顯示字幕。同一支人物影片可用 `keep` 沿用字幕；換人物後不會帶入上一支影片的字幕。自動辨識可先用 `pnpm setup:editorial-explainer --with-whisper` 安裝。產生器會使用 repo 的 `.cache/models/whisper/ggml-large-v3-turbo.bin`，或重用既有的 `~/.cache/whisper-cpp-models/ggml-large-v3-turbo.bin`；`WHISPER_MODEL` 可指定其他既有的多語言模型。

新人物先產生五張 SAM2 抽樣圖，請查看人物輪廓與背景框，在 Terminal 輸入 `yes` 後就會接著完整去背、檢查版面、輸出 MP4。相同人物與背景框設定直接重用已完成的去背。片長跟隨人物錄影，聲音只取人物原片；上方影片較短時停在最後一幀，較長時截至人物片長。

每次的輸出都保存在 `renders/editorial-explainer/<時間>/`：

- `video.mp4`：驗證尺寸、長度與音軌後的成片（1080×1920、30 fps），完成後自動開啟。
- `project/`：本次 HyperFrames composition 與所需素材的獨立副本。
- `template.json`、`previous-template.json`：本次設定與原設定備份。
- `render.log`、`job.json`：處理紀錄與成功／失敗狀態。

素材來源保留原檔，新素材匯入模板的 `assets/inputs/`。目前模板會更新成最新設定，之後可直接用 `pnpm preview:editorial-explainer` 預覽。停止或失敗時會保留設定與紀錄，不會把未完成的檔案命名為 `video.mp4`。

```sh
# 使用目前設定與已處理人物，直接輸出
pnpm generate:editorial-explainer --current

# 只詢問、匯入與建置，先不執行去背或渲染
pnpm generate:editorial-explainer --prepare-only

# 快速試片，不自動開啟輸出
pnpm generate:editorial-explainer --current --quality draft --no-open
```

`--current` 如遇到尚未去背的新人物，會提示改用互動模式查看抽樣圖。Ctrl+C 可停止處理。產生影片時請等這次作業完成再從素材設定頁更換素材。

## 清理暫存與已處理內容

```sh
# 先列出清理範圍與大小，不刪除檔案
pnpm clean:editorial-explainer --dry-run

# 清除 SAM2 中間檔、影片預覽快取、檢查截圖與未完成的暫存檔
pnpm clean:editorial-explainer

# 另外清除已處理的人物圖層、抽樣圖、產生的海報與 composition
pnpm clean:editorial-explainer --prepared

# 另外清除這個模板的輸出紀錄、MP4、composition 副本與設定備份
pnpm clean:editorial-explainer --renders
```

預設保留原始／匯入素材、字幕、`template.json`、已完成的去背與輸出影片。所有選項都保留模型、Python／Node 環境、HyperFrames 編輯狀態及其他模板；`template.json` 直接引用的素材也會保留，即使放在暫存或輸出目錄裡。清理只限這個 repo，不會清除電腦上的共用快取。

可以合併選項，例如 `pnpm clean:editorial-explainer --prepared --renders --dry-run`。清理前先停止預覽、渲染及獨立 SAM2 指令；產生器執行中會阻止清理。

使用 `--prepared` 後執行 `pnpm preview:editorial-explainer`，就會重新建置 composition。此時人物先顯示原片裁切；要恢復輪廓效果，重新執行 `pnpm generate:editorial-explainer` 並完成 SAM2 去背。

## 直接開啟 HyperFrames

```sh
cd ~/code/viral-video-creator
pnpm preview:editorial-explainer
```

這會建置模板、執行 lint，然後開啟 http://localhost:3017/#project/editorial-explainer。此指令不會執行 SAM2 去背。

## 在這台 Mac 開啟素材設定

在根目錄執行（第一次先跑 `pnpm install`）：

```sh
cd ~/code/viral-video-creator
pnpm dev:editorial-explainer
```

- 素材與位置設定：http://localhost:3018
- HyperFrames 播放與時間軸：http://localhost:3017/#project/editorial-explainer

保留啟動設定頁的 Terminal。選取上下兩支影片，填入標題與 SRT 字幕，調整各元素 X/Y、寬高及字級，然後儲存套用。預設人物區為底部三分之一，頭部凸出圓角原場景。

本機打包版本已攜帶現有 `node_modules`、SAM2 `.venv` 與三個 Core ML 模型，可直接重用，不必再下載。SAM2 來自同一個 repo 的 `tools/sam2`，不依賴原本 `~/code/sam2` 的程式或模型路徑。複製的 Python 環境仍使用這台 Mac 既有的 uv Python 3.12 直譯器；換電腦請依下節重新建立。

## 從 Git clone 後設定

支援 Apple Silicon macOS。先安裝 Node.js 22+ 與 pnpm 10.14+；缺少系統工具時需要 [Homebrew](https://brew.sh)。

```sh
pnpm setup:editorial-explainer

# 一起安裝自動字幕工具與多語言模型（約 1.6GB）
pnpm setup:editorial-explainer --with-whisper

# 只檢查，不安裝或下載；缺少必要元件時回傳非零狀態
pnpm setup:editorial-explainer --check --with-whisper

# 先列出缺少的項目和安裝步驟
pnpm setup:editorial-explainer --dry-run --with-whisper
```

完整設定會依序補齊：

- HyperFrames、GSAP 與 pnpm 鎖定的 Node 依賴。
- FFmpeg／FFprobe 和 uv；缺少時透過 Homebrew 安裝。
- `tools/sam2/.venv` 的 Python 3.12 與固定版本 Python 依賴；若本機 `tools/sam2/wheels/` 有 coremltools wheel 會優先使用（不納入 Git）。
- [Apple Core ML SAM2-small](https://huggingface.co/apple/coreml-sam2-small/tree/0d45c89f32fc32f786c540299bd0d8ff9d8c5d55) 三個模型套件，固定 revision 並檢查每個檔案的 SHA-256。
- HyperFrames 所需的 Chrome；重用既有瀏覽器，缺少時才下載。

`--with-whisper` 另外安裝 [whisper.cpp](https://formulae.brew.sh/formula/whisper.cpp) 的 `whisper-cli` 與 [多語言 large-v3-turbo 模型](https://huggingface.co/ggerganov/whisper.cpp)。下載的新字幕模型放在 repo 的 `.cache/models/whisper/`；已存在的共用模型會重用。若設定 `WHISPER_MODEL`，該自訂模型必須已存在，安裝程式不會覆寫它。

重複執行會跳過已安裝且版本相符的元件；模型會驗證內容，而非只看檔名。網路中斷後重跑相同指令會重用下載快取。模型缺少時只補缺少的檔案，損壞時只重新下載損壞的檔案。安裝失敗會停止並顯示原因，同時執行第二個安裝程序會被阻止。Python 環境需要重建時會先保留備份，建立失敗會還原。

只需要 SAM2 時可用 `pnpm setup:sam2` 或 `tools/sam2/Setup.command`，同樣支援 `--check`／`--dry-run`。通用別名是 `pnpm run setup`（注意 `pnpm setup` 本身是 pnpm 的內建指令）。元件檢查不會執行 Core ML 推論或完整影片渲染。

SAM2 模型內容雜湊列於 `tools/sam2/model-files.sha256.json`，字幕模型資訊列於 `scripts/whisper-model.json`。虛擬環境、模型權重、Node 依賴及大型中間輸出被 Git 忽略；程式、說明、鎖定檔、模型來源／雜湊及範例素材則納入版本控制。`clean:editorial-explainer` 會保留這些安裝項目。

## 用逐字稿產生字幕

Qwen3 ForcedAligner 在 Apple Silicon 上用 MLX 對齊音檔或影片與 UTF-8 逐字稿。逐字稿每一行對應一段字幕。支援中英混合語音，單次可對齊最多 5 分鐘。

| 指令 | 用途 |
| --- | --- |
| `pnpm setup:aligner` | 安裝對齊用的 Python 環境、uv 與 FFmpeg |
| `pnpm download` | 下載並驗證 SAM2 和 Qwen3 8-bit 對齊模型 |
| `pnpm download:aligner` | 只下載 Qwen3 8-bit 對齊模型，約 1.28 GB |
| `pnpm download:sam2` | 只下載 SAM2 Core ML 模型 |
| `pnpm download:whisper` | 只下載 Whisper 語音辨識模型 |

下載指令可加 `--dry-run` 列出待下載或修復的檔案，或加 `--check` 驗證本機權重。要分階段設定 editorial-explainer，可先執行 `pnpm setup:editorial-explainer --skip-models`，再選擇下載需要的模型。已有相同 revision 的模型資料夾時，可用 `pnpm download:aligner --from /絕對路徑/模型資料夾` 匯入並驗證。對齊權重放在 `.cache/models/qwen3-forced-aligner-8bit/`。

```sh
pnpm align:subtitles \
  --media "/絕對路徑/旁白.mp4" \
  --transcript "/絕對路徑/逐字稿.txt" \
  --language Chinese \
  --output renders/captions.srt
```

指令會輸出 `captions.srt` 和同名的 `captions.words.json`。JSON 採 HyperFrames 的 `text`、`start`、`end` 格式，時間單位是秒。逐字 JSON 裡的零長度區間會在終端機提示，方便核對。

也可以在 `pnpm generate:editorial-explainer` 的字幕欄直接提供 `.txt`。產生器會使用轉出的 SRT，並把 SRT 和逐字 JSON 保存到本次輸出資料夾。預設語言是 `Chinese`，可加 `--align-language English` 等語言名稱。

## 用 TTS 產生旁白

`tools/tts` 在 Apple Silicon 上用 MLX 跑 Qwen3-TTS 1.7B，有兩種聲音來源：

- **複製聲音（`--ref-audio`）：** 用 Base 模型。給一段 5–15 秒的參考錄音和它的逐字稿：逐字稿可用 `--ref-text` 傳入，或放在同名 `.txt`。
- **描述聲音（`--instruct`）：** 用 VoiceDesign 模型，用一句話描述想要的聲音。

工具和對齊工具共用同一個 MLX 環境，先執行 `pnpm setup:aligner`。模型固定 revision，已在 Hugging Face 快取（`~/.cache/huggingface`）裡就直接用；沒有的話，第一次使用時下載，每個約 3.8 GB。

```sh
# 描述聲音
pnpm tts --instruct "年輕女性，語速偏快，充滿活力的短影音旁白" --language chinese \
  --text "別再為這六個 App 付錢了。" --output renders/line.wav

# 複製聲音，一次產生多句（模型只載入一次）
pnpm tts --jobs /絕對路徑/旁白.json --ref-audio /絕對路徑/我的聲音.wav --language chinese --seed 1
```

`--jobs` 是 `[{ "text": "…", "output": "01.wav" }, …]`。每句也可以各自帶 `ref_audio`、`ref_text`、`instruct`、`language`，路徑相對於 JSON 檔。同一批只能全部複製聲音，或全部用文字描述聲音。

- **語言：** `auto`、`chinese`、`english`、`japanese`、`korean`、`german`、`french`、`russian`、`portuguese`、`spanish`、`italian`。模型沒有台灣口音的語言選項；要台灣腔，用台灣口音的參考錄音複製。
- **輸出：** 24 kHz 單聲道，副檔名決定格式（`.wav`、`.mp3`、`.flac`）。
- **重跑：** 一句念到 `--max-seconds`（預設 30 秒）通常代表模型在亂念，會自動重抽最多 `--tries` 次（預設 3）。`--seed` 讓結果可重現。

## 直接呼叫 AI 模型產生圖片、影片與音訊

在 **YouMind 桌面端**使用 Agent 直接呼叫圖片生成、Seedance、ElevenLabs 等模型工具，生成素材後下載到
`templates/<模板>/assets/inputs/`，再交給現有模板建置與渲染。這些工具使用登入帳號的權限與額度，
可能消耗點數；不需要安裝 CLI 或設定 `YOUMIND_API_KEY`。這是 Agent 工具呼叫，不是可在 Node.js
內直接 import 的模型 SDK，也不是供應商的獨立 API 整合。

**若你使用的不是 YouMind 桌面端，請先到 [官網下載](https://youmind.com/overview)，安裝並登入後繼續。**
本機模板編輯與渲染仍可獨立使用；雲端生成需要當前桌面端提供相應工具。

例如，直接告訴 Agent：

> 用 Seedance 生成 8 秒、9:16 的影片：橘貓坐在雨後的便利商店門口，鏡頭慢慢推近。
> 下載到 prompt-recipe 的 assets/inputs/，作為 result 素材。

> 用 ElevenLabs 將「Stop collecting ideas. Start making something with them.」生成英文男聲配音。
> 使用可用的現成聲線，下載到 prompt-recipe 的 assets/inputs/，設定為 voice.file。

圖片也可直接要求 Agent：

> 生成一張 16:9 的產品發佈背景：深藍漸層與柔和光點，中央留白，不要文字。
> 下載到選定模板的 assets/inputs/，依模板的圖片欄位接入。

具體圖片生成／編輯參數、聲線選擇、任務等待與素材接入方式，見 [模型呼叫指南](tools/youmind/README.md)。

## 常用指令

| 指令 | 用途 |
| --- | --- |
| `pnpm setup:editorial-explainer` | 安裝依賴、SAM2 模型與 Chrome；可加 `--with-whisper` |
| `pnpm setup:editorial-explainer --check` | 只檢查安裝項目與模型內容 |
| `pnpm generate:editorial-explainer` | 詢問素材、自動處理與輸出 MP4 |
| `pnpm clean:editorial-explainer` | 清除暫存；可加 `--prepared`、`--renders` 或 `--dry-run` |
| `pnpm dev:editorial-explainer` | 開啟素材設定頁與 HyperFrames |
| `pnpm preview:editorial-explainer` | 只開啟 HyperFrames 預覽 |
| `pnpm preview:all` | 建置全部模板，並在背景一次開啟所有預覽；可加 `--no-build`、`--no-open`，`--stop` 全部關閉 |
| `pnpm build:editorial-explainer` | 依設定重新產生 composition |
| `pnpm sam2:test` | 先產生五張人物去背抽樣圖 |
| `pnpm sam2:prepare` | 看過抽樣後產生完整透明人物圖層 |
| `pnpm render:editorial-explainer` | 輸出 MP4 到 app 的 renders 目錄 |
| `pnpm verify` | 檢查 workspace、模板、模型與 Python 環境 |
| `pnpm check:editorial-explainer` | 執行 HyperFrames 瀏覽器／版面檢查 |

素材設定在 `templates/editorial-explainer/template.json`；長期版型修改在 `templates/editorial-explainer/scripts/news-channel.html`。新匯入的素材位於 app 的 `assets/inputs/`，不會自動納入 Git。需要版本控制該素材時，可明確調整忽略規則。

## SAM2 流程

先按「預覽 SAM2 去背」檢查五張抽樣，再產生完整人物圖層。輸出由 ProRes 4444 轉為帶 alpha 的 WebM，包含人物及圓角背景卡片，HyperFrames 只疊一次；聲音取自原始人物錄影並播放一次。

範例目前有已驗證的 SAM2 圖層：1080×1920、20.36 秒、509 幀。更換人物或調整背景框時，舊圖層會自動失效；開啟預覽時可先使用原始錄影，無需等待模型處理。

此 Core ML 匯出逐幀分割，適合單人、固定鏡頭、人物留在原位的影片。完整操作見 [SAM2 README](tools/sam2/README.md) 與 [操作指南](tools/sam2/AGENT.md)。可用 `SAM2_DIR` 明確指定另一個相容工具目錄。

## 檢查與交付狀態

模板已通過靜態／功能檢查，SAM2 透明度、幀數、片長及抽樣輪廓已驗證。產生器的九項自動測試、八步互動輸入與範例建置已通過，HyperFrames lint 為零錯誤、零警告。實際試片在 HyperFrames 瀏覽器檢查時遇到 Chrome `SIGABRT`，此代理環境也無法寫入 HyperFrames 的全域 history 快取；這次沒有產生 MP4，也尚未完成設定頁的瀏覽器操作驗證。請在自己的 Terminal 執行上述產生指令，紀錄保存在各次輸出資料夾的 `render.log`。

目前專案位於 `~/code/viral-video-creator`。
