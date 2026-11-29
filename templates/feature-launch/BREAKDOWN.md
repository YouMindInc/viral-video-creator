# Feature Launch — style breakdown

A **Feature Launch** is a landscape (1920×1080) product launch film for one new feature. It has no voice-over. Music carries it, and the product UI tells the story: one plain question, typed into the product, answered by a result page, five times over. It follows this arc:
- the problem ("the answers are scattered across platforms") over a row of real covers;
- a black title card with the feature name and the platforms it covers;
- the product home screen: open the + menu, add the connector, turn it on;
- five demos, one platform each. Each types one question, lifts it to the top, shows the agent's steps, then a result built for that question;
- a grid of nine more questions;
- the end card: the feature with a toggle that the cursor switches on, the platform row, one line of copy and the URL.

**Look:**
- **Palette:** warm off-white (`#F6F5F4`); the demos use white UI over a soft two-colour tint (pink with peach, mint or light blue). Black (`#0D0D0D`) appears only on the title card.
- **Type:** headings are heavy PingFang SC (Semibold thickened by a 2.5 % stroke), with Inter for Latin.
- **Accents:** a violet cursor (`#7A5DFC`). Each result uses its own platform colour: YouTube red, TikTok pink, B 站 green and red, the 小红书 violet check.
- **Cards:** white, rounded 20–28 px, with soft shadows.

**Pacing:**
- **Cuts:** the scene changes every 1–5 seconds.
- **Within a scene:** something new arrives every 0.15–0.4 s (cards in sequence, counters ticking, bars filling).
- **Transitions:** the demos have no cut between home and result. The typed question lifts out of the input and becomes the pill at the top.

Source: `社媒调研-发布片-v9-MG.mp4` (YouMind 社交媒体连接器 launch, 52.5 s, 1920×1080, 30 fps, music only).

## Scene by scene (source)

| Time | Scene | What happens |
| --- | --- | --- |
| 0.00–3.30 | Hook | The grey question line "观众想看什么？买家在抱怨什么？同行在投什么广告？" rises at 0.2 s, then the heavy title "答案都散在各个平台里" (124 px) at 0.5 s. From 1.15 s, seven 235×313 covers rise one after another (0.14 s apart), each with a platform badge in its lower-left corner. |
| 3.30–4.40 | Title | Black. The "● YouMind 新功能" outline pill appears, "社交媒体连接器" (165 px, white) slides up from 30 % opacity, and ten platform icons pop in left to right. |
| 4.40–15.30 | Demo 1 · YouTube | **Menu:** home screen ("有什么我可以帮你的？", 灵感/首页 tabs, the input card). The camera pushes in on the input. The cursor clicks +; the menu opens (从文件添加 / 从 YouMind 添加 / 使用浏览器 / 添加连接器); its submenu lists connectors, and the cursor turns on 社交媒体. **Query:** the camera pulls back. "看看 YouTube 评论区：观众还想看什么？" is typed, sent, and lifts to the top as a grey pill. **Run:** steps run one by one (spinner → green check): 查找高播放旅行打包视频 › 读取热门评论 › 核对续集需求. **Result:** a video card pops in and counts its views. It slides off to the left as two comment cards arrive, their likes ticking and highlights painted yellow. A dashed note follows, then the violet pill "观众点名想看：女性版". Everything folds into the "续集选题" brief: the title types out, then the summary and three shot cards. |
| 15.30–20.73 | Demo 2 · TikTok | The query is typed on the home screen; then steps. Three tilted TikTok phones rise from the bottom, and four quote bubbles with red/black tags pop in. The camera pulls back as the "抱怨分类" panel slides in: five rows, each with a bar and a "至少 N 条" counter, the top row highlighted. The camera then pushes left and in, and a black conclusion bar lands with the key phrase in yellow. |
| 20.73–26.20 | Demo 3 · B 站 | The query, then two video cards counting their plays. The page slides up. "大家夸的" (green) and "大家吐槽的" (red) columns fill with four cards each, alternating sides, and a grey footnote follows. |
| 26.20–31.67 | Demo 4 · TikTok ads | The query, then three phones playing ads rise and settle into a row with labels (素材 A/B/C, regions, length). The cursor clicks A: B and C fade out, A grows on the left, and a yellow "最值得参考" stamp lands. On the right: "为什么是素材 A?", then "Pack More → 多装" and "Pay Less → 少花钱" cards. An explanation types out and a source line follows. |
| 31.67–37.10 | Demo 5 · 小红书 | The query, then six notes slide in from the right (小红书推荐流). Four get violet checks and the rest dim. The picks expand into four topic cards: image, title, "今天怎么拍" and the source line, with "今天就能拍" badges. |
| 37.10–42.60 | Grid | "一句话，直接查各个平台" (84 px), then nine question cards (3×3, 548×198) rise in reading order, 0.14 s apart, each tagged with its platforms. |
| 42.60–52.50 | End | The "● YouMind 新功能" pill; "社 社交媒体" with a grey toggle. At 44.6 s the cursor clicks the toggle and it turns black; ten platform icons pop in. "在 YouMind 里，直接查 … 10 个平台" and "现已上线 · youmind.com" rise. The last ~5 s hold. |

**Constant across the demos:**
- the same home screen and query pill;
- "运行完成 Ns ›" after the steps;
- a two-colour background tint;
- one violet cursor.

## How the template reproduces it

| Source element | Template |
| --- | --- |
| Problem + cover row | `hook` (`question`, `title`, 1–7 `cards` with `platform` badges) |
| Black feature title | `title` (`title`, `platforms`) |
| Home screen → + menu → connector toggle | the first `demo` with `menu` (the camera path is fixed; the items and connectors are yours) |
| Typed query → lifted pill → steps → run time | every `demo` (`query`, `platform`, `steps`, `elapsed`, `tint`) |
| Video + comments → brief | `result.kind: "comments"` |
| Phones + quotes → tally panel + conclusion | `result.kind: "complaints"` |
| Two videos → pros / cons | `result.kind: "compare"` |
| Ad phones → pick → why | `result.kind: "ads"` (videos play inside the phones) |
| Notes feed → picks → topic cards | `result.kind: "notes"` |
| Question grid | `grid` (1–9 cards, 1–2 platforms each) |
| Toggle end card | `end` (optional `logo` for a closing brand lockup) |
| Music | `music.file`, or a synthesised bed when none is given |

Every scene keeps the reference timing when its `duration` matches the source, and stretches its beats evenly when it doesn't.

**Differences from the source:**
- Platform icons are drawn by the template (simple circular marks), not the official logos.
- `end.logo` adds a closing brand beat the source doesn't have: from 6.85 s into the end card (49.45 s), the card clears and the mark + name settle in the centre. The sample and the replica use the YouMind mark.
- The music bed is synthesised unless you supply `music.file`. The replica (below) uses the reference's own track.

## Frame-matched replica

`assets/inputs/replica/replica.json` rebuilds the source exactly:
- its stills and ad clips are cut from the reference (the folder is git-ignored);
- every scene has the source duration, so the total is 52.50 s.

The scene times above were checked against the build, side by side at 50+ timestamps.

To rebuild it, run `node templates/feature-launch/scripts/build.mjs --config assets/inputs/replica/replica.json` from the repo root, then render.
