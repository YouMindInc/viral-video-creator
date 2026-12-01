# 03 · 3-step tutorial — "Turn one video into a 10-slide deck"

Vertical 9:16, about 40 s, English voice-over. Template: `feature-drop`. Config: [config.json](config.json).

## Why this format

"How to do X in N steps" tutorials save well. In our TikTok research the strongest one was @puppetvps's
"3 分鐘教你搭建永久 VPN 節點" (410,064 plays, 8,765 saves), but VPNs are off-topic for YouMind, so the steps here
are YouMind's own collect → understand → create flow from YOU-41127. In the coding-education accounts, tool
tutorials did the same: @zerotoui "How to bulk create Figma carousels?" (183,707 plays, 10,083 saves).

## YouMind features used (YOU-41127)

| Claim in the video | Basis | Status |
| --- | --- | --- |
| Send Sprite a video link; it saves notes to your Board | Sprite video_notes scenario; YOU-41127 selling point 2 | **CONDITIONAL**: YOU-41127 asks for a dry run first (notes may land in Sprite's default save Board) |
| Sprite searches your Boards before it answers | YOU-41127 Sprite script B3 | from code |
| One line → a Task builds the deck → Sprite reports back with slide thumbnails | `delegateTask` + auto report + Slides thumbnails in chat | from code; capture a real run before publishing |
| Download as `.pptx` (also `.md`, `.html`) | Task Outputs | from code |
| Send it from Telegram or Slack; the result comes back there | yougateway IM channels; "IM 來源的委派結果會推回同一個渠道" | from code |

Not claimed: "editable" PowerPoint, how long a deck takes, quizzes or grading.

## Script

| # | Scene | Voice-over | On screen |
| --- | --- | --- | --- |
| 1 | hook | Turn one video into a ten-slide deck. Three steps. | 3-STEP TUTORIAL / One video into a **10-slide deck** / ~~an afternoon of slides~~ |
| 2 | steps | It takes three steps. Send Sprite the video link, ask it anything about the video, then ask for a deck in one line. | Send the link → Ask about it → Ask for a deck; chat lines type out |
| 3 | feature 01 | Sprite saves notes to your Board, and searches your Boards before it answers. | Video link in → notes on your Board → answers from your material |
| 4 | feature 02 | It hands the deck to a Task, and comes back with the slides when it's done. | You → Task → Sprite reports back |
| 5 | feature 03 | Then download it as PowerPoint. | Slides .pptx / Document .md / Webpage .html |
| 6 | teaser | Best part? Send it from Telegram or Slack, and the deck comes back right there. | Send it from **Telegram** · or Slack |
| 7 | cta | Comment DECK and I'll send you all three prompts. And save this for later. | Comment **DECK** |

The three prompts for people who comment (from YOU-41127 R2 and R4, generalised):
1. the video link;
2. "Using the video saved in this Board, explain the main idea in plain English.";
3. "Make a 10-slide deck from the video saved in this Board."

## Before publishing

- Run YOU-41127's R1 dry run and one full R4 run; if either fails, cut the claim, don't keep it.
- The chat lines in the steps scene are the template's abstract terminal, not Sprite's UI. Replacing that scene with
  a real screen recording (`steps.media`) is the better version.
- Music credit goes in the caption (see [../README.md](../README.md)).
