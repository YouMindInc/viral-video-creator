import argparse
import json
from pathlib import Path
import sys
import time


TOKENS_PER_SECOND = 12.5
MODELS = json.loads(Path(__file__).with_name("models.json").read_text(encoding="utf-8"))


def read_jobs(args):
    defaults = {"language": args.language, "ref_audio": args.ref_audio, "ref_text": args.ref_text,
                "instruct": args.instruct}
    if args.jobs:
        items, base = json.loads(args.jobs.read_text(encoding="utf-8")), args.jobs.parent
    else:
        items, base = [{"text": args.text, "output": args.output}], Path.cwd()
    if not isinstance(items, list) or not items:
        raise ValueError("--jobs 請提供非空的 JSON 陣列。")
    jobs = []
    for index, item in enumerate(items, start=1):
        job = {**defaults, **{key: value for key, value in item.items() if value is not None}}
        if not str(job.get("text") or "").strip() or not job.get("output"):
            raise ValueError(f"第 {index} 句缺少 text 或 output。")
        if job.get("ref_audio") and job.get("instruct"):
            raise ValueError(f"第 {index} 句同時有 ref_audio 和 instruct，請擇一。")
        if not job.get("ref_audio") and not job.get("instruct"):
            raise ValueError(f"第 {index} 句需要 ref_audio（複製聲音）或 instruct（描述聲音）。")
        job["output"] = (base / job["output"]).resolve()
        if job.get("ref_audio"):
            job["ref_audio"] = (base / job["ref_audio"]).resolve()
            if not job["ref_audio"].is_file():
                raise ValueError(f"找不到參考音檔。{job['ref_audio']}")
            if not job.get("ref_text"):
                transcript = job["ref_audio"].with_suffix(".txt")
                if not transcript.is_file():
                    raise ValueError(f"請提供 ref_text，或在 {transcript} 放參考音檔的逐字稿。")
                job["ref_text"] = transcript.read_text(encoding="utf-8").strip()
        jobs.append(job)
    kinds = {"design" if job.get("instruct") else "clone" for job in jobs}
    if len(kinds) > 1:
        raise ValueError("同一批請全部用 ref_audio 或全部用 instruct；兩種聲音要分兩次執行。")
    return kinds.pop(), jobs


def resolve_model(kind):
    from huggingface_hub import snapshot_download
    from huggingface_hub.errors import LocalEntryNotFoundError

    spec = MODELS[kind]
    try:
        return Path(snapshot_download(spec["model"], revision=spec["revision"], local_files_only=True))
    except LocalEntryNotFoundError:
        print(f"下載 {spec['model']}（約 3.8 GB，只需一次）…", file=sys.stderr, flush=True)
        return Path(snapshot_download(spec["model"], revision=spec["revision"]))


def synthesize(model, kind, job, max_seconds, tries):
    import numpy as np

    max_tokens = int(max_seconds * TOKENS_PER_SECOND)
    for _ in range(tries):  # running into max_tokens means the model rambled; sample again
        if kind == "design":
            results = model.generate_voice_design(text=job["text"], instruct=job["instruct"],
                                                  language=job["language"], max_tokens=max_tokens)
        else:
            results = model.generate(text=job["text"], ref_audio=str(job["ref_audio"]), ref_text=job["ref_text"],
                                     lang_code=job["language"], max_tokens=max_tokens)
        audio = np.concatenate([np.array(result.audio) for result in results])
        if len(audio) / model.sample_rate < max_seconds - 0.5:
            return audio, True
    return audio, False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--text")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--jobs", type=Path)
    parser.add_argument("--ref-audio", type=Path)
    parser.add_argument("--ref-text")
    parser.add_argument("--instruct")
    parser.add_argument("--language", default="auto")
    parser.add_argument("--seed", type=int)
    parser.add_argument("--max-seconds", type=float, default=30)
    parser.add_argument("--tries", type=int, default=3)
    args = parser.parse_args()
    if bool(args.jobs) == bool(args.text or args.output):
        raise ValueError("請提供 --text 加 --output，或只提供 --jobs。")

    kind, jobs = read_jobs(args)
    model_dir = resolve_model(kind)
    config = json.loads((model_dir / "config.json").read_text(encoding="utf-8"))
    languages = ["auto", *config["talker_config"]["codec_language_id"]]
    for job in jobs:
        job["language"] = job["language"].lower()
        if job["language"] not in languages:
            raise ValueError("請選擇語言 " + ", ".join(languages))

    import mlx.core as mx
    from mlx_audio.audio_io import write
    from mlx_audio.tts.utils import load_model

    model = load_model(model_dir)
    for index, job in enumerate(jobs, start=1):
        if args.seed is not None:
            mx.random.seed(args.seed + index)
        started = time.time()
        audio, complete = synthesize(model, kind, job, args.max_seconds, args.tries)
        job["output"].parent.mkdir(parents=True, exist_ok=True)
        write(job["output"], audio, model.sample_rate)
        seconds = len(audio) / model.sample_rate
        print(f"[{index}/{len(jobs)}] {job['output']} {seconds:.1f}s（{time.time() - started:.0f}s）{job['text']}",
              flush=True)
        if not complete:
            print(f"  長度達到 --max-seconds {args.max_seconds:g}，模型可能在亂念；請聽一下或換 --seed 重跑。",
                  file=sys.stderr)


if __name__ == "__main__":
    try:
        main()
    except (ImportError, OSError, RuntimeError, ValueError) as error:
        print(error, file=sys.stderr)
        sys.exit(1)
