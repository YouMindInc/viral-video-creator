# YouMind model tools

This is an Agent workflow using tools exposed by YouMind desktop. Calls below are tool names and JSON
arguments, not shell commands or an importable JavaScript SDK. Tool prefixes may vary by host
(for example, `mcp__youmind__media_generate_video`). Read the current tool schema and the applicable
image/video/audio skill before submitting; supported models, parameters and account availability can change.
No separate YouMind API key is required. Jobs use the signed-in account and may consume credits.

## Tool routing

`tools/youmind` documents direct calls to tools supplied by the Agent host. It contains no CLI wrapper,
chat delegation, subprocess launcher or provider SDK. Discover the available tools in the current session
and invoke them with structured arguments:

| Request | Tool |
| --- | --- |
| Image generation, editing and references | `media_generate_image` |
| Seedance video | `media_generate_video` |
| Discover ElevenLabs voices | `audio_list_voices` |
| ElevenLabs narration | `media_generate_audio` with a discovered ElevenLabs voice |
| ElevenLabs sound effects | `audio_generate_sfx` |
| ElevenLabs music | `audio_generate_music` |
| Wait for submitted jobs | `media_wait_jobs` |

The route is `Agent → model tool → returned job → local asset → template build/render`.
These capabilities come from the desktop session, not executable files in this directory.

## Check the client

Use explicit client context to determine whether the user is in YouMind desktop. Do not infer it from
macOS, an SSH connection, installed binaries, or repository paths. If the user is using another client,
say in their language:

> AI 圖片、影片與音訊生成需要 YouMind 桌面端，請到 https://youmind.com/overview 下載並登入後繼續。

For unknown client context, explain the desktop requirement and give that link; confirm the client before
submitting. If desktop is confirmed but a tool is absent, explain which capability is unavailable.
Continue local editing and rendering where possible. Never silently change a requested provider or
fall back to chat delegation. Local Qwen3-TTS remains the default when no cloud provider is requested.

## Image generation and editing

Call `media_generate_image` for template reference images, covers, backgrounds, posters or other
requested raster artwork. Read the current image-generation skill. Keep the prompt in the user's language,
preserve exact requested in-image text, and omit `model` and `quality` unless explicitly requested or a
capability requires a compatible model. Example for a requested 16:9 background:

```json
{
  "title": "產品發佈背景",
  "prompt": "為 AI 產品發佈影片製作背景圖：深藍漸層背景與柔和光點，中央留白方便疊加產品介面，不要文字。",
  "aspectRatio": "16:9"
}
```

For edits or reference-guided generation, pass direct image URLs in `sourceImageUrls` in prompt order.
State each image's role: edit target, product identity, character reference, style or composition.
Editing an earlier result requires that result as the base image, not just its original prompt. Example:

```json
{
  "title": "產品圖背景修改",
  "prompt": "圖片 1 是編輯底圖。保留產品外觀、標誌與位置，只將背景換成深藍漸層，不增加文字。",
  "sourceImageUrls": ["<direct image URL returned by an upload or completed job>"]
}
```

Replace the placeholder with a real accessible image URL; never pass a local path, page URL or File ID.
Resolve YouMind Files with `read_file`, and use the available upload workflow for local references only
when required. Do not send a made-up `mode` or `isRealPerson` parameter to this image tool; the prompt
expresses the edit/reference intent. Check the selected model's reference limits and supported ratios.
If a requested ratio or parameter is unsupported, explain the supported choices and wait for the user's
choice rather than approximating it or submitting a test generation. Do not promise exact pixels,
transparent output or vector output unless supported by the current tool.

Submit once, wait on the returned job ID, then download the returned image to the selected template's
`assets/inputs/`. Keep the actual file format and check that the file is readable. For `prompt-recipe`,
set `reference.media` to the template-relative image path; other templates use their documented image
or media fields. For an image used as a Seedance frame or reference, pass its returned direct URL to
that video tool, using the video tool's own schema. Do not automatically regenerate or iterate after
success. If content review blocks the image, stop and ask the user how to revise it before resubmitting.

## Seedance video

Submit to `media_generate_video` using a model ID supported by the current schema. Example:

```json
{
  "title": "Orange cat outside a convenience store",
  "model": "doubao-seedance-2-0-260128",
  "prompt": "An orange cat sits outside a convenience store after rain. The camera slowly pushes in.",
  "duration": 8,
  "aspectRatio": "9:16"
}
```

Preserve the user's creative direction and requested audio. This example leaves audio at the model
default; use `audioEnabled: false` only for an explicitly requested silent output on a supported model.
For reference media, use accessible direct media URLs and the current schema's reference fields.
Inspect realistic human faces and set `isRealPerson` accurately. Do not mix keyframes with reference
arrays or invent URLs, IDs or unsupported parameter values. Resolve local references through the
available upload workflow only when needed for the requested generation.

## ElevenLabs speech

First discover voices with `audio_list_voices`:

```json
{
  "provider": "elevenlabs",
  "language": "en-US",
  "gender": "male",
  "limit": 10
}
```

Choose a returned voice matching the requested delivery, then call `media_generate_audio`:

```json
{
  "title": "Product end-card narration",
  "prompt": "Stop collecting ideas. Start making something with them.",
  "language": "en-US",
  "voice": "<voice_id returned by audio_list_voices>"
}
```

Replace the placeholder with the actual returned ID. A selected ElevenLabs voice routes speech to
ElevenLabs; do not pass an invented `model: "elevenlabs"`. Preserve the exact spoken words. Reuse the
same voice for related lines. Use expressive tags only when requested and supported by the current tool.

## ElevenLabs sound effects

Call `audio_generate_sfx`:

```json
{
  "title": "Interface startup",
  "model": "eleven_text_to_sound_v3",
  "prompt": "Low electrical hum, then three crisp digital notification tones, ending in a soft energy pulse. No speech or music.",
  "duration_seconds": 5
}
```

## ElevenLabs music

Call `audio_generate_music`:

```json
{
  "title": "Product launch music",
  "prompt": "Minimal electronic instrumental at about 110 BPM, warm synthesizers and clean drums. Simple opening, gradually building layers, and a clear ending.",
  "duration_seconds": 30,
  "instrumental": true
}
```

## Wait, download and connect to a template

1. Submit each intended generation once. Save the returned `job_id`; a submission is not a finished file.
2. Call `media_wait_jobs` with the returned ID (replace the placeholder):

   ```json
   { "jobs": [{ "index": 0, "job_id": "<returned job_id>" }] }
   ```

   Continue waiting on that same job while pending. A wait timeout does not authorize another generation.
   On failure or an unknown outcome, preserve successful outputs and report the issue; do not automatically
   retry or switch providers. Follow the current skill's failure handling.
3. Use only the completed job's returned media URL. Download with the available local file/network tools
   into `templates/<template>/assets/inputs/` using a filename and extension matching the actual media.
   Do not upload the final local deliverable to a Board unless explicitly requested.
4. Verify image file readability, or use FFprobe and inspect video frames or check audio/transcripts as applicable.
   Report only verified properties; do not claim that the input script is a verified transcript.
5. Connect the template-relative path to its config. For `prompt-recipe`, use `result` for generated video
   and `voice.file` for narration. For scene-based templates, use the supported media or per-line `audio`
   fields documented by that template. Background audio uses `music.file` where supported. Supplying
   a per-line recording avoids generating that line again with local TTS; do not use an unsupported
   `voice.engine: "elevenlabs"` setting.
6. Build and inspect the template preview before final rendering. Deliver the finished local path.

Generated inputs, cached voices and renders remain gitignored. Only source, configuration examples and
documentation belong in commits. Never commit credentials, signed download URLs or generated assets.
