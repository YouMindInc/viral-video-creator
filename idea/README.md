# Video ideas

Four English short-video ideas for YouMind. Each one copies a format that performed in our own Instagram / TikTok
research and maps it to YouMind 1.0 features from Linear YOU-41127 (feature inventory, Sprite research, test results).
Every number on screen comes from that research or from YOU-41127; nothing is invented.

| # | Idea | Format it copies (evidence) | Template | Status |
| --- | --- | --- | --- | --- |
| 01 | [Quiz yourself](01-quiz-from-your-board/script.md) | @algomindapp logic puzzle: 6.2 M plays, 82 k saves, 57 k shares | feature-drop | buildable |
| 02 | [Quit these 5 AI habits](02-ai-habits-to-quit/script.md) | save-worthy lists: @uiux.build 30 k saves, @zerotoui "5 habits" 5.5 k saves | swap-list | buildable |
| 03 | [One video → a deck in 3 steps](03-video-to-deck-tutorial/script.md) | 3-step tutorials: @puppetvps 8.8 k saves, @zerotoui 10 k saves | feature-drop | buildable; one claim conditional |
| 04 | [Testing series, part 1](04-testing-series/script.md) | @cadenbooth_ "Testing … part 33": 7.4 M plays, 203 k saves | quickcut-tutorial | script only, needs recordings |

Research data: `intermediate/instagram/` (27 coding-education accounts) and `intermediate/topics/ecommerce/`
(TikTok / Instagram / Threads); both are gitignored.

## Voice: one cloned narrator

Every line uses `voice.engine: "tts"` with `voice.refAudio`, so all lines in all videos share one voice. A
voice-design prompt with a per-line seed would give each line a slightly different speaker; cloning one reference
does not.

- Saved as the reusable role [`roles/en-us-male-narrator`](../roles/README.md); the ideas use the same clip under the
  name `templates/<template>/assets/inputs/voice/narrator-en.wav` (5.8 s), made once with
  `pnpm tts --instruct "A clear, friendly young American male narrator for short educational tech videos. Confident and upbeat, medium-fast pace, natural, not over-hyped." --language english --seed 22`.
  Of three seeds it had the most natural pace (about 207 words/min); Whisper read all three back word for word.
- The build trims silence and loudness-normalizes every line to -16 LUFS, so levels match line to line.

## Music

Provisional picks, chosen from measurements, not by ear. Audition all 31 candidates (music alone and under the
narrator) in `intermediate/music/audition/index.html`; swap by copying another file from
`intermediate/music/audition/cuts/` over the idea's music file and rebuilding (the voice stays cached).

| Idea | Track | Licence | Caption credit |
| --- | --- | --- | --- |
| 01 | Envision — Kevin MacLeod | CC BY 4.0 | "Envision" Kevin MacLeod (incompetech.com) · Licensed under Creative Commons: By Attribution 4.0 · https://creativecommons.org/licenses/by/4.0/ |
| 02 | Loopster — Kevin MacLeod | CC BY 4.0 | "Loopster" Kevin MacLeod (incompetech.com) · Licensed under Creative Commons: By Attribution 4.0 · https://creativecommons.org/licenses/by/4.0/ |
| 03 | New Bass 01 — Mixkit | Mixkit Stock Music Free License | none required |

Cuts are the first 75 s, loudness-normalized to -16 LUFS; `music.volume: 0.2` puts the bed about 14 dB under the voice.

## Build and test (from the repo root, one build at a time)

```sh
export PATH=~/apps/homebrew-main/bin:$PATH
T=feature-drop; C=idea/01-quiz-from-your-board/config.json      # 02 uses T=swap-list
node templates/$T/scripts/build.mjs --config $C                  # generates uncached voice lines, mixes, writes index.html
node idea/tools/check-voice.mjs --template $T --config $C        # Whisper reads every line back; fails on drift, odd pace, length cap
(cd templates/$T && npx hyperframes lint . && npx hyperframes check .)   # layout check on the build above
(cd templates/$T && npx hyperframes render . --output ../../idea/<idea>/renders/<idea>.mp4)
```

Don't use `pnpm check:<template>` or `pnpm render:<template>` here: both rebuild from `template.json` first and
replace the idea's build. Building rewrites the tracked `templates/<T>/index.html`; restore it with
`git checkout -- templates/<T>/index.html` when you are done. Inputs and renders are gitignored.
