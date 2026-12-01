# Voice roles

A role is one narrator you can reuse across videos: the voice-design instruction that created it, and the reference
clip that every line clones. Cloning one clip keeps the same speaker in every line and every video; describing the
voice with `instruct` alone lets it drift from line to line.

| Role | Voice |
| --- | --- |
| [en-us-male-narrator](en-us-male-narrator/role.json) | Clear, friendly young American male; about 207 words/min. Used by `idea/01`–`03`. |

Each role folder holds `role.json` (the instruction, seed, reference transcript, and a ready `voice` block) and
`reference.wav` (the clip to clone).

## Use a role in a template (swap-list, feature-drop, prompt-anthem)

```sh
R=en-us-male-narrator T=feature-drop
mkdir -p templates/$T/assets/inputs/voice
cp roles/$R/reference.wav templates/$T/assets/inputs/voice/$R.wav
```

Then paste the role's `voice` block into the config. `voice.refAudio` must sit inside the template folder, which is
why the clip is copied there (`assets/inputs/` is gitignored).

For a single line (prompt-recipe), clone it directly:

```sh
pnpm tts --text "Your line." --ref-audio roles/$R/reference.wav --ref-text "$(jq -r .reference.text roles/$R/role.json)" \
  --language english --output templates/prompt-recipe/assets/inputs/voice.wav
```

## Make a new role

1. Design a few candidates from one instruction (one model load; job *n* uses seed + *n*):
   ```sh
   pnpm tts --jobs jobs.json --instruct "<one sentence describing the voice>" --language english --seed 21
   ```
   with `jobs.json` holding the same 5–15 s sentence three times, each with its own `output`.
2. Keep the one Whisper reads back word for word and whose pace suits the format
   (`whisper-cli -m ~/.cache/whisper-cpp-models/ggml-large-v3-turbo.bin -l en -f <clip resampled to 16 kHz>`).
3. Save it as `roles/<name>/reference.wav` with a `role.json` like the one above. The seed is recorded so the
   clip can be regenerated, but the saved `.wav` is the source of truth.

After a build, `node idea/tools/check-voice.mjs --template <T> --config <config>` checks every cloned line.
