# Edit Swarm — reference breakdown

Reference: `2123528652595798344.mp4`, 3.5 s, 480×600 (4:5), 60 fps, no audio. The whole clip is one screen: a fake editing app ("clip studio") with a live program monitor, an inspector, a 9:16 output preview, a sequence timeline and a list of open-source tools. Eight multiplayer-style cursors, each with a name tag, work the controls while the footage cuts underneath. The clip is a fragment: it starts mid title card and ends mid shot.

## Scene by scene

There is no scene change in the layout; the "scenes" are beats inside the program monitor.

| # | Time (s) | Beat | What happens |
| --- | --- | --- | --- |
| 1 | 0.00–0.37 | `title-card` | The monitor shows a black title card: two letter-spaced lines ("… PRESENTS"). The caption box shows the `NEW CAPTION` placeholder in pink. The teal 9:16 crop box sits at X 46.5%. The Select cursor clicks a thumbnail in the media bin and starts dragging it out. |
| 2 | 0.37–1.17 | `type-caption` | Hard cut to clip 2. The dragged thumbnail ghost lands and fades. About 0.08 s after the cut, the caption types itself out letter by letter (~30 characters/s). It types in three places at once: the program caption box, the inspector text field and the phone preview. |
| 3 | 1.17–2.72 | `tweak` | Cut to clip 3. The size slider is dragged from 36 to 43 PX and the program caption grows with it. The crop box pans slowly left (X 46% → 43%) and the readout follows. Easing-curve handles are pulled. Toolkit underlines sweep in. The status strip reads `NEXT CLIP / …`. |
| 4 | 2.72–3.50 | `next-clip` | Cut to clip 4. The crop box moves to X 55.6%. The Select cursor drags the next thumbnail out of the bin. The status strip is back to `DROP / …`. |

Running the whole time:
- the playhead moves in real time across a 30 s ruler;
- the program timecode counts `MM:SS:FF` at 60 fps;
- the output meters bounce;
- the tool underlines light up one at a time in the cursor colours.

## Layout (1080×1350, reference ×2.25)

| Area | Position | Contents |
| --- | --- | --- |
| Header | top 32–175 | Breadcrumb with pink diamond, `EDIT PREVIEW`. Condensed title plus pink tag (`CLIP STUDIO / VI`). Mono subline. Two-line pink slogan on the right. |
| Status strip | 199–237 | Step (`01 / CAPTURE`), status message, sequence clock. |
| Program | left column, 252–872 | Panel title, clip label with teal dot, 16:9 monitor (567×320), 9:16 crop box with tags, caption box with corner handles, credit line, pause/play, timecode, `SOURCE 16:9 REC`. |
| Media bin | right column, 252–389 | Three thumbnails; the active one has a pink border. |
| Inspector | 399–689 | Caption text field, size slider and value, `MOTION CROP` X readout, keyframe button, RMS, a two-curve easing graph with handles. |
| Output preview | 698–872 | Phone frame showing the cropped shot and the caption, `SHORT_01`, format lines, export bar, meters. |
| Sequence | 891–1120 | Ruler 00–30. Video filmstrip with a pink trim selection. Caption blocks. Keyframe line with diamonds. Green audio waveform. White playhead. |
| Toolkit | 1130–1318 | 5×4 numbered list of tools, with coloured underlines. |

## Look

- **Background:** near-black aubergine (`#160A1C`), with a magenta glow in the top-left corner. Panels are `#110C19` with 1 px `#2A2135` borders and 10 px radius.
- **Colours:** pink accent (`#FF4FA0`) for the caption, tag, slogan and selection; teal (`#7FEEEF`) for the crop box; mint (`#8FE3C4`) for the credit, audio and keyframe button.
- **Cursors:** each has its own colour (pink, peach, salmon, lavender, butter, teal, pink, mint). They draw as an arrow, a small name tag and a click ripple.
- **Type:** a heavy condensed sans for the title, caption and slogan (Anton here); small uppercase mono for UI labels (JetBrains Mono); a plain grotesque for panel titles and tool names (Inter).
- **Motion:** everything is UI motion — cursor moves on `power2.inOut`, instant cuts in the monitor, typing by character, counters and slider drags. There are no camera moves and no transitions.

## Template mapping

| Reference | Template |
| --- | --- |
| Title card, footage shots | `clips[]`: `{ type: "card", text, sub }` or `{ media, from }`, each with a `duration`. They play end to end. |
| Caption typing | `clips[].caption`. It carries over to later clips and types out whenever it changes. `caption.speed` sets characters per second, and the typing speeds up if the clip is too short. |
| Motion crop | `clips[].crop`: X centre in %, or `[from, to]` to pan through the clip. The crop box, readout, Reframe cursor and phone preview all follow it. |
| Size slider | `caption.size.from` → `to`. It is dragged once the first caption has typed. |
| Header and labels | `header.*`, `monitor.*`, `sequence.*`, `toolkit.*`, and each clip's `label` and `status`. |
| Eight cursors | The first eight of `cursors` keep these roles: select, type, size, easing, keyframe, reframe, trim, audio. Each has its own label and colour, and `null` hides one. |

## Beyond the reference (energy pass)

The straight copy read as too calm, so the template pushes past the reference:

| Addition | What it does |
| --- | --- |
| Roaming cursors | `cursors` takes 8–24 entries; the sample has 18. Every cursor after the eighth hops between hotspots every 0.3–0.5 s, and each landing triggers that spot: <br>• tool name recolours and underlines <br>• bin thumbnail outlines, sometimes dragged down into the video track with a drop mark <br>• caption block lights up <br>• dashed rubber-band selection on the monitor <br>• keyframe button flashes <br>• export bar fills |
| Faster working cursors | The fixed roles move about twice as often, with overshoot (`back.out`): <br>• bezier handles yanked every 0.62 s <br>• trim every 0.55 s <br>• audio scrubbing every ~0.35 s <br>• the crop hunts ±1.7% every 0.34 s ("auto track") |
| Cut hits | On every cut: <br>• the monitor flashes white with a pink outline <br>• a pink razor mark drops on the video track at the playhead <br>• whoosh and low-hit sounds |
| Camera | Every layer scales about the frame centre. Each cut punches past the next beat's framing (zoom ×1.35 of the target) with a few pixels of shake, then settles. Clips of 1.4 s or more re-frame halfway. Zoom 1.16–1.26, offsets clamped so the desk always fills the frame. Targets come from `clips[].focus` or automatically: the caption while it types, then inspector → timeline → output → monitor → toolkit. `camera: false` turns it off. |
| Caption pop | Each typed letter pops in at ×1.9, white to pink. The caption box border glows pink while typing. |

## Outro (added)

The reference is a fragment with no ending. The template adds a YouMind ending in two parts. First the cursors build one more scene in the editor, a logo scene, so the edit's last frame is the brand card itself. Then the outro dives into the phone and lands on that frame without a cut.

**Logo scene** (as long as its beats need: 1.78 s for "YouMind"):

| Time after last clip (s) | Beat |
| --- | --- |
| −0.40–0.00 | `01 Select` clicks the end of the video track; a pink "YOUMIND · ENDING" block grows from the playhead to the end of the short. |
| 0.00 | Cut to the scene (flash, razor mark, whoosh and hit, camera punch into the monitor). The crop centres and holds still. The program and phone captions clear. |
| 0.00–0.32 | `01 Select` drags the brand mark from the new block onto the monitor; the mark drops in (×1.8 → 1, a small turn). |
| 0.50– | The name types letter by letter (pink pop to white, a tick each) in the scene and in the inspector field, with `02 Type` on the caret. |
| +0.05 after typing | The centre glow comes up (0.55 s). The frame holds 0.7 s, then the outro starts. |

The scene is one 1080×1350 card. The monitor holds a copy scaled into the 9:16 crop, the phone holds a copy at its full width, and the end card is the full-size original. Their tweens target classes, so every copy plays in step.

**Outro** (`outro.duration`, default 4.2 s after the scene):

| Time after scene (s) | Beat |
| --- | --- |
| 0.00–0.45 | Every cursor rushes the EXPORT bar and clicks. The camera swings to the output panel and the bar fills pink. |
| 0.70–1.22 | Dive: every layer scales (power3.inOut) about the phone screen to ×1080/64, where the phone is exactly the frame width and its copy of the logo scene sits at 1:1. The phone bezel fades as the camera passes it. |
| 1.22 | The full-size end card takes over on the identical frame (no flash), a ring marks the music drop. The corner glow and scan lines fade up, then the `MADE WITH` kicker. |
| 1.27–1.96 | The whole cursor crew flies in from off-frame and lands in arcs above and below the logo. |
| 1.96 | Everyone clicks the logo at once: rings, a pink shockwave, the logo punches, low hit. |
| 2.08– | `outro.line` types out with the caption pop and holds to the end (≥ 2 s on screen). |

Sample timings are the measured beats (0.37 / 0.8 / 1.55 / 0.78 s), so the sample lines up with the reference frame for frame.

## What was replaced

- **Footage:**
  - The trailer footage and its title card are not used.
  - The sample shots are the repo's own giant-kitten clip (`templates/prompt-recipe/assets/sample/giant-kitten.mp4`).
  - The gradient shot is a cut from the Prompt Anthem render.
  - The title card reads `YOUMIND / PRESENTS`.
- **Text:**
  - Caption: `THIS KITTEN HITS DIFFERENT`.
  - Header: `CLIP STUDIO / 01`, `YOUMIND × 20 OPEN-SOURCE TOOLS`.
  - The tool list is this repo's toolchain.
- **Fonts:** Anton (SIL OFL), JetBrains Mono and Inter (SIL OFL) stand in for the reference faces.
- **Audio:**
  - The reference is silent.
  - The template adds synthesised keystrokes for the typing, clicks, and a whoosh plus low hit on each cut.
  - Add music with `music.file`.
