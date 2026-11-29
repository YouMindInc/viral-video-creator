# Launch Teaser — style breakdown

A **Launch Teaser** is a short, wordless "Introducing X" app trailer. Its arc:
- a single word ("Introducing");
- the app icon;
- the logo;
- three or four features, each shown as a live phone or widget mock-up under a one-line headline;
- "and much more";
- the logo again.

**Look:** pure black. A crimson spotlight shines down from the top and lights a field of drifting pink particles. The device mock-ups are dark glass with soft inner highlights, the numbers count up, and the progress bars fill. Brand moments are crimson with a glow; the headlines are white.

**Type:** one clean grotesque (SF Pro in the source; Inter here). Headlines reveal word by word, grey → white, and the highlighted word flashes pink first.

**Sound:** music only, no voice. The loudest hits land on the scene changes (≈4.8 s, 13.6 s and 18.8 s).

**Pacing:** 1.5 s per brand beat and 2–5 s per feature. Inside a feature, the camera keeps moving: a phone rises, the camera pushes in or pans, and the card grows.

Source: `Video by eptastudios [DQ2cBoEjUjE]` (24.2 s, 720×1280, 30 fps, music only). Its product, "Strivio", is replaced by YouMind with the YouMind mark and app icon.

## Scene by scene (source)

| Time (≈) | Scene | Picture | Motion |
| --- | --- | --- | --- |
| 0.0–1.4 | `kicker` | "Introducing" in grey on black, centred. | Blurs in; a crimson band sweeps left → right through the letters with a matching glow, then fades. |
| 1.4–2.9 | `icon` | The app glyph (a walker) in a dark glass disc, ⌀ ≈ ⅓ of the width. | Scales up out of a blur; a crimson rim light runs round the disc (≈ 240°). |
| 2.9–4.4 | `logo` | Mark + "Strivio" in crimson with a glow. **The spotlight and particles switch on here.** | Blurs in; before the cut the crimson drains to grey and fades. |
| 4.4–6.3 | `island` | "Track your Steps" at ⅓ height; the top of a phone rises from the bottom edge. | Words reveal one by one; the Dynamic Island opens into a live activity (walker icon, tick meter, "1230 Steps" badge), and the meter and number climb. |
| 6.3–8.2 | `island` (then) | The headline swaps to "Precisely". | The camera zooms ≈ 1.8× into the live activity, pinned so the badge sits mid-screen; "5414 → 5863 Steps". |
| 8.2–12.9 | `widgets` | "Your daily movement, gamified." over a close phone home screen: a square streak tile (flame, "192 days / Steps streak") and a wide goal tile ("5863 / 8000", white bar, Mon–Sun check dots). | "gamified." flashes pink. The camera pushes in, then pans right to the wide tile; the number climbs to 6351 and Thursday checks. Then the phone pulls back and shrinks away. |
| 13.4–16.3 | `card` · snapshot | "Performance Snapshots" over a floating square widget: "Walk · 24 days", a striped pink/white split bar, "3255 → 5863 Steps", a sparkline, and a stats strip (10 Km · 297 Min · 1277 KCal). | The card grows out of the shrinking phone, then slowly scales up while the number and bar run. |
| 16.3–18.4 | `card` · progress | "Daily Progress": "STREAK 24 days", a white rule, seven day dots (three green checks), "STEPS 5863 / 8000 · 68%" and a green bar. | Cross-fades from the previous card; the checks pop in and the bar fills; blurs out. |
| 18.4–20.4 | `kicker` | "and much more". | Same sweep as the opening word. |
| 20.4–24.2 | `logo` | Mark + name in crimson; **the spotlight is off**. | Blurs in and holds, dimming at the end. |

## Mapping to this template

| Source moment | Scene / setting |
| --- | --- |
| Single words with the sweep | `kicker` (`text`) |
| Glass disc with the rim light | `icon` (`icon`: `brand` mark, `app` icon, a glyph or an image) |
| Crimson lockup, grey on the way out | `logo` (uses `brand.mark` + `brand.name`; the last scene only dims) |
| Phone + live activity + zoom | `island` (`title`, optional `then` + `thenAt` for the zoom, `value`) |
| Home-screen widgets | `widgets` (`streak`, `progress` with `days` and an optional `dayAt`) |
| Square widget cards | `card` with `kind: snapshot` or `kind: progress` |
| Spotlight on/off | Automatic: on from the first `logo`, off for a closing `logo`; override with `light` |
| Music hits | `sound` per scene (`hit`, `whoosh`, `shimmer`, `none`) over `music.file`, or the built-in pad |

The source's fitness copy (steps, streaks) maps onto any "progress" product: notes, reading, sources, learning streaks. The sample uses placeholder YouMind copy in the same shape.
