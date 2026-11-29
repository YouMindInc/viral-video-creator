# Prompt Anthem — style breakdown

A **Prompt Anthem** is a calm, landscape brand film for an AI tool. A soft female voice speaks one short line at a time while the screen shows the act of making: prompt boxes that type themselves, a cursor that clicks send, and results that bloom out of a dot field. It follows this arc:
- "You. Just you." — the product is about the person, not the tool;
- making something in one prompt, then the logo;
- describe → it's real; one idea leads to the next; layer by layer;
- bring your tools in; make it smarter; give it your style;
- the idea at 2 a.m.; keep building;
- "I made this?"; logo; tagline.

**Look:** warm paper white (`#F6F4EF`) and near-black (`#100F0E`) take turns. The colour comes from one orange–peach–lilac gradient that appears as an orb, a moving fluid background and a glow at the bottom of the logo cards. Type is a neutral grotesk at regular weight; nothing is bold. UI pieces are real-looking: white rounded prompt cards with a soft shadow and a black square send button, an arrow cursor, chips with app icons.

**Pacing:** a new image roughly every 2–4 seconds, with 0.3–0.5 s flash cuts in the montages. Each voice line has its own visual beat. There are no subtitles.

Source: `Video by anna_kolysheva [DTGAdD3jC4P].mp4` (Base44 brand ad, 56.5 s, 1276×720, 25 fps, English voice-over and music).

## Scene by scene (source)

| Time (≈) | Beat | Layout | Voice-over |
| --- | --- | --- | --- |
| 0.0–0.9 | Word | "You" in a large grotesk on paper white. The "o" is the gradient orb. | You, |
| 0.9–1.6 | Fluid | The orb zooms until its gradient fills the frame; the colour keeps flowing. "Just You" sits small in the middle. | just you, |
| 1.6–3.1 | Inline prompt | "Building ▢ Your App": a white prompt card opens between the two words and types a long prompt; the card grows with each wrapped line. | building your app |
| 3.1–4.8 | Montage | Four app screens, about 0.4 s each, each floating over a themed photo (desert solar panel, cat, planets, 3D shapes). | — |
| 4.8–6.0 | Logo | Mark and name on paper white with a gradient glow rising from the bottom. | on Base 44. |
| 6.0–9.4 | Prompt → dots | A prompt card on a pale field of circles. The cursor clicks send; orange and pink dots ripple out from the button, turn green, and the result (a trip-planner app) resolves out of the dot mosaic. | Describe it, and it's real. |
| 9.4–12.5 | Suggestions | The app shrinks next to its chat; a "Suggestions" row (three two-line items with dividers) above a "So, what's next?" field. The cursor picks the middle one, which turns lilac. | One thought leads to more thoughts. |
| 12.5–14.2 | Detail | A widget (an altitude chart) floats over a full-bleed photo with a slow push-in. | Layer by layer, |
| 14.2–16.8 | Canvas | Widgets drift on a warm paper canvas; a centred prompt pill types "Add a weather forecast", "AI Trip Generator", "Create a road tracker", and a new widget appears after each send. | taking shape. |
| 16.8–17.6 | Reveal | The finished app in a dark frame. | — |
| 17.6–20.0 | Dashboard | A finance dashboard; a prompt pops up over it ("Please con…"). | When you need your tools, |
| 20.0–22.4 | Connect | "Please connect to [Slack]" — the tool name is erased and retyped as "[Drive]", then sent. | bring them in. |
| 22.4–23.6 | Linked | The background turns black; two chips, the app and the tool, joined by a link icon, the tool chip glowing. | They just click. |
| 23.6–30.6 | Smarter | A spreadsheet beside the dashboard; a prompt "Add an AI Assistant that provides me with insights" is sent; a lilac assistant panel appears with quick-suggestion pills; a cash-flow view follows. | Okay, kick it up a notch. Create something smarter, something powerful. |
| 30.6–36.9 | Restyle | A learning app with a big serif "Learn.". "Change the design to a warmer and more human aesthetic" → the whole UI flips to an electric-blue pixel style, then a bright green one. | Style counts, so give it your touch. |
| 36.9–39.4 | Hue | Push in on "arn."; a rainbow slider appears and the cursor drags it; the word's colour follows. | Big or small. |
| 39.4–42.6 | 2 a.m. | Black screen. A small prompt bar types "Make" with autocomplete and floating key caps, then the camera goes huge on "a mindfulness app" with an orange caret. | Next idea hits at 2 a.m.? |
| 42.6–44.8 | Phone | The prompt lands in a phone chat; the plan types out. | Of course it does. Keep building. |
| 44.8–50.7 | Gallery | Finished apps cut on the beat: meditation, nutrition, weather, music, each over a matching backdrop. | Ask yourself, wait, I built this? Damn right. |
| 50.7–52.8 | Logo | The orb alone with the glow, then the logo. | Base 44, |
| 52.8–56.5 | Tagline | "Build it your way." fades in word by word from lilac to ink. | build it your way. |

**Constant across scenes:** the same white prompt component (card for long prompts, pill for short ones), one cursor, the gradient used as the only accent, and soft UI sounds on typing and clicks.

## How the template reproduces it

| Source beat | Template |
| --- | --- |
| "You" + orb + fluid + inline prompt | `intro` (`word` marks the orb letter with braces: `"Y{o}u"`; `whisper`; `left` / `prompt` / `right`) |
| App-screen flashes, gallery | `montage`: each item floats in a window that keeps its shape, over a blurred copy of itself |
| Logo on paper with glow | `logo` |
| Prompt → dot ripple → result | `prompt`: the result is revealed through a growing dot mask, then settles into a window |
| Suggestions row + "So, what's next?" | `suggest`, with an optional full-bleed `media` after the pick |
| Widget canvas with a prompt pill | `canvas`: 2–6 drifting tiles, 1–3 prompts; each send brings in the next tile |
| "Please connect to …" → linked chips | `connect`: `tools` are typed and swapped, the last one is linked to `app` |
| Dashboard + popup prompt + new panel | `screen`: `media` in a window, a typed `prompt`, then `after`, with an optional `zoom` |
| Restyle + hue slider | `restyle`: two looks (pixel blue, fresh green) and the slider push-in |
| 2 a.m. typing + phone | `type`: small bar with autocomplete and key caps, the huge typed line, then a phone or window |
| Orb → logo → tagline | `outro` |
| Voice-over, music, UI sounds | macOS TTS per line (or your recordings), a synthesised ambient bed (or `music.file`) and synthesised clicks and typing |

**Differences from the source:**
- The montage backdrops are blurred copies of the clip, not separate themed photos.
- The restyle looks are fixed presets; the hue drag ends on deep green.
- The source's "smarter" sequence (spreadsheet, assistant panel) is a `screen` scene with `after` media rather than a built-in mock-up.
- The source logo mark is not used; the default mark is a gradient orb, or `brand.mark` for your own image.
