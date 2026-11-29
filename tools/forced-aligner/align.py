import argparse
from dataclasses import dataclass
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory


SAMPLE_RATE = 16000
MAX_SECONDS = 300


@dataclass(frozen=True)
class Word:
    text: str
    start_ms: int
    end_ms: int


def decode_audio(ffmpeg, media):
    result = subprocess.run(
        [
            ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error",
            "-protocol_whitelist", "file,pipe", "-i", str(media),
            "-map", "0:a:0", "-vn", "-ac", "1",
            "-af", f"aresample={SAMPLE_RATE}:async=1:first_pts=0",
            "-t", str(MAX_SECONDS + 1), "-f", "s16le", "pipe:1",
        ],
        capture_output=True,
    )
    if result.returncode or not result.stdout:
        details = result.stderr.decode("utf-8", errors="replace").strip()
        raise ValueError(f"無法讀取音軌。{details}")
    sample_count = len(result.stdout) // 2
    if sample_count > SAMPLE_RATE * MAX_SECONDS:
        raise ValueError("每段音訊最長 5 分鐘。請將影片與對應逐字稿分段。")
    return result.stdout, sample_count * 1000 // SAMPLE_RATE


def normalize_words(items, duration_ms):
    words = []
    adjusted = 0
    previous_end = 0
    for item in items:
        start = round(item.start_time * 1000)
        end = round(item.end_time * 1000)
        bounded_start = min(max(previous_end, start), duration_ms)
        bounded_end = min(max(bounded_start, end), duration_ms)
        adjusted += (start, end) != (bounded_start, bounded_end)
        words.append(Word(item.text, bounded_start, bounded_end))
        previous_end = bounded_end
    return words, adjusted


def srt_time(milliseconds):
    seconds, ms = divmod(milliseconds, 1000)
    minutes, sec = divmod(seconds, 60)
    hours, minute = divmod(minutes, 60)
    return f"{hours:02}:{minute:02}:{sec:02},{ms:03}"


def subtitles(lines, counts, words):
    cues = []
    pending = []
    cursor = 0
    for line, count in zip(lines, counts, strict=True):
        pending.append(line)
        if count:
            start = words[cursor].start_ms
            cursor += count
            end = words[cursor - 1].end_ms
            if end > start:
                cues.append((start, end, pending))
                pending = []
    if not cues:
        raise ValueError("模型未回傳可用的字幕區間。請確認逐字稿與音軌相符。")
    cues[-1][2].extend(pending)
    return "\n".join(
        f"{index}\n{srt_time(start)} --> {srt_time(end)}\n" + "\n".join(text) + "\n"
        for index, (start, end, text) in enumerate(cues, start=1)
    )


def write_outputs(output, srt, words):
    words_path = output.with_suffix(".words.json")
    records = [
        {"text": word.text, "start": word.start_ms / 1000, "end": word.end_ms / 1000}
        for word in words
    ]
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".align-", dir=output.parent) as temporary:
        staged = Path(temporary)
        for path, contents in (
            (output, srt),
            (words_path, json.dumps(records, ensure_ascii=False, indent=2) + "\n"),
        ):
            if path.exists() and not path.is_file():
                raise ValueError(f"請指定輸出檔案路徑。{path}")
            (staged / path.name).write_text(contents, encoding="utf-8")
        (staged / words_path.name).replace(words_path)
        (staged / output.name).replace(output)
    print(f"SRT {output}")
    print(f"逐字 JSON {words_path}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ffmpeg", required=True)
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument("--media", type=Path, required=True)
    parser.add_argument("--transcript", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--language", default="Chinese")
    args = parser.parse_args()

    inputs = {args.media.resolve(), args.transcript.resolve()}
    if args.output.resolve() in inputs or args.output.with_suffix(".words.json").resolve() in inputs:
        raise ValueError("輸出路徑請與音檔、影片和逐字稿分開。")
    lines = [line.strip() for line in args.transcript.read_text(encoding="utf-8-sig").splitlines() if line.strip()]
    if not lines:
        raise ValueError("逐字稿是空的。")
    config = json.loads((args.model / "config.json").read_text(encoding="utf-8"))
    supported = config["support_languages"]
    language = next((name for name in supported if name.lower() == args.language.lower()), None)
    if language is None:
        raise ValueError("請選擇語言 " + ", ".join(supported))
    pcm, duration_ms = decode_audio(args.ffmpeg, args.media)

    import numpy as np
    from mlx_audio.stt.utils import load_model

    audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
    model = load_model(args.model, strict=True, model_type="qwen3_forced_aligner")
    groups = [model.aligner_processor.encode_timestamp(line, language)[0] for line in lines]
    expected = [word for group in groups for word in group]
    if not expected:
        raise ValueError("逐字稿缺少可對齊的字詞。")
    result = model.generate(audio=audio, text="\n".join(lines), language=language)
    if [item.text for item in result.items] != expected:
        raise ValueError("逐字稿分行後的字詞與模型輸出不一致。請調整分行。")
    words, adjusted = normalize_words(result.items, duration_ms)
    zero_length = sum(word.start_ms == word.end_ms for word in words)
    if adjusted or zero_length:
        print(f"已修正 {adjusted} 個越界或重疊區間。逐字 JSON 有 {zero_length} 個零長度區間，請核對。", file=sys.stderr)
    write_outputs(args.output, subtitles(lines, [len(group) for group in groups], words), words)


if __name__ == "__main__":
    try:
        main()
    except (ImportError, OSError, RuntimeError, ValueError) as error:
        print(error, file=sys.stderr)
        sys.exit(1)
