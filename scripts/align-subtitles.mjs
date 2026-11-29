import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { alignerEnvironment, alignerModelDirectory, alignerTool, executable } from './runtime-paths.mjs';

const help = [
  '使用方式：pnpm align:subtitles --media <音檔或影片> --transcript <逐字稿.txt> --output <字幕.srt>',
  '加上 --language English 等語言名稱可改變對齊語言，預設為 Chinese。',
  '每一行逐字稿對應一段字幕。輸出 SRT 與同名的 .words.json。',
  '前置指令：pnpm setup:aligner 和 pnpm download:aligner。'
].join('\n');

function main(argv) {
  const { values } = parseArgs({ args: argv.filter(arg => arg !== '--'), options: {
    help: { type: 'boolean' },
    media: { type: 'string' },
    transcript: { type: 'string' },
    output: { type: 'string' },
    language: { type: 'string', default: 'Chinese' }
  } });
  if (values.help) { console.log(help); return; }
  if (!values.media || !values.transcript || !values.output) throw new Error(help);
  if (path.extname(values.output).toLowerCase() !== '.srt') throw new Error('--output 請指定 .srt 路徑。');
  if (process.platform !== 'darwin' || process.arch !== 'arm64') throw new Error('MLX 對齊需要 Apple Silicon macOS。');

  const python = path.join(alignerEnvironment, 'bin/python');
  if (!fs.existsSync(python)) throw new Error('請執行 pnpm setup:aligner 安裝 MLX 環境。');
  const model = JSON.parse(fs.readFileSync(path.join(alignerTool, 'model-files.sha256.json'), 'utf8'));
  const missing = Object.keys(model.files).filter(name => !fs.existsSync(path.join(alignerModelDirectory, name)));
  if (missing.length) throw new Error('找不到對齊模型檔案。請執行 pnpm download:aligner。');
  const ffmpeg = executable('ffmpeg');
  if (!ffmpeg) throw new Error('找不到 FFmpeg。請執行 pnpm setup:aligner。');
  const result = spawnSync(python, [
    path.join(alignerTool, 'align.py'),
    '--ffmpeg', ffmpeg, '--model', alignerModelDirectory, '--language', values.language,
    '--media', path.resolve(values.media), '--transcript', path.resolve(values.transcript),
    '--output', path.resolve(values.output)
  ], { stdio: 'inherit', env: { ...process.env, HF_HUB_OFFLINE: '1', PYTHONDONTWRITEBYTECODE: '1' } });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

try { main(process.argv.slice(2)); }
catch (error) { console.error(error.message); process.exitCode = 1; }
