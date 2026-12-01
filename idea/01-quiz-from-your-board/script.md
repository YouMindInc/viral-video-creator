# 01 · Quiz yourself — "You watched it. But can you explain it?"

Vertical 9:16, about 40 s, English voice-over. Template: `feature-drop`. Config: [config.json](config.json).

## Why this format

The top post by saves and shares in the 27 coding-education Instagram accounts we downloaded (since 2025-06) is a
logic puzzle from @algomindapp: "A king has 1,000 bottles of wine. One is poisoned…" — 6,210,179 plays, 278,899 likes,
82,465 saves, 57,288 shares. Its "100 prisoners, 100 hats" puzzle has 449,210 plays and 6,596 saves. The format: ask
one hard question, give the viewer a moment to think, reveal the answer.

Here the question is one YouMind actually wrote from a saved video, so the twist ("I didn't write it") is the product.

## YouMind features used (YOU-41127)

| Claim in the video | Basis |
| --- | --- |
| YouMind wrote the question from a video saved on a Board | YOU-41127 test, 2026-11-24: a one-off scheduled task on a Board that held Thomas Frank's Feynman Technique video produced: "Imagine a curious kid asks: 'Why does explaining something to someone else help you check whether you really understand it?' How would you answer in your own words?" |
| No answer key | Same test: "題目扣住影片內容，是開放題，也沒有附答案" |
| Scheduled for 21:05, fired at 21:05:00, finished in 9 s, read the video | Same test: "21:05:00 準時觸發，9 秒完成，過程中有讀取影片" |
| Scheduled tasks can repeat daily | youweb `/scheduled`: once / daily / weekly / monthly |
| The answer: explain simply, find where you get stuck, go back | YOU-41127's description of the source video |

Not claimed: grading, tracking mistakes, a dedicated quiz feature, delivery to Telegram (Sprite → Telegram scheduled
delivery is still untested in YOU-41127).

## Script

| # | Scene | Voice-over | On screen |
| --- | --- | --- | --- |
| 1 | hook | You watched the video. But can you explain it? | QUIZ · 3 SECONDS / You watched it. but can you **explain it?** / ~~"Yeah, I get it"~~ |
| 2 | feature 01 | Here's the question. A curious kid asks: why does explaining something to someone else help you check whether you really understand it? | The question card |
| 3 | count | Take three seconds. | THINK · 0 → 3 seconds |
| 4 | feature 02 | If you can't say it simply, you hit a gap. That gap is exactly what to go back and relearn. That's the Feynman Technique. | Explain in plain words → notice where you get stuck → go back |
| 5 | teaser | Here's the twist. I didn't write that question. | I didn't **write it** — YouMind did |
| 6 | feature 03 | YouMind wrote it from a video I saved on my Board. No answer key. You do the thinking. | Saved → Asked → Got |
| 7 | feature 04 | Want one every day? Make it a scheduled task. In our test it fired right on time, and finished in nine seconds. | Test run · Nov 24: 21:05 / 21:05:00 / 9 s / read the video |
| 8 | cta | Comment QUIZ and I'll send you the exact prompt. And save this for later. | Comment **QUIZ** |

The prompt to send people who comment (from YOU-41127, R3): "Ask me one question about the Feynman Technique using
the material in this Board." For the daily version, schedule the same request on the Board.

## Before publishing

- The panels are the template's abstract cards, not YouMind screenshots. Never present them as the real UI; if you
  want real UI, record it (YOU-41127 rule: product UI only from real recordings).
- Music credit goes in the caption (see [../README.md](../README.md)).
