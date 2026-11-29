import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { alignerEnvironment, repositoryRoot } from './runtime-paths.mjs';

const help = [
  '使用方式：pnpm tts --text <文字> --output <輸出.wav> (--ref-audio <參考音檔> | --instruct <聲音描述>)',
  '　　　　　pnpm tts --jobs <旁白.json>',
  '--ref-audio 用 Base 模型複製聲音，逐字稿放 --ref-text 或同名 .txt；--instruct 用 VoiceDesign 模型以文字描述聲音。',
  '--language chinese / english / japanese 等，預設 auto。--seed 固定結果，--max-seconds 預設 30。',
  '--jobs 是 [{ "text", "output", "ref_audio", "ref_text", "instruct", "language" }]，路徑相對於 JSON 檔；模型只載入一次。',
  '前置指令：pnpm setup:aligner（共用 MLX 環境）。模型第一次使用時自動下載，已在 Hugging Face 快取裡就直接用。'
].join('\n');

function main(argv) {
  const { values } = parseArgs({ args: argv.filter(arg => arg !== '--'), options: {
    help: { type: 'boolean' },
    text: { type: 'string' },
    output: { type: 'string' },
    jobs: { type: 'string' },
    'ref-audio': { type: 'string' },
    'ref-text': { type: 'string' },
    instruct: { type: 'string' },
    language: { type: 'string' },
    seed: { type: 'string' },
    'max-seconds': { type: 'string' },
    tries: { type: 'string' }
  } });
  if (values.help) { console.log(help); return; }
  if (!values.jobs && !(values.text && values.output)) throw new Error(help);
  if (process.platform !== 'darwin' || process.arch !== 'arm64') throw new Error('Qwen3-TTS（MLX）需要 Apple Silicon macOS。');

  const python = path.join(alignerEnvironment, 'bin/python');
  if (!fs.existsSync(python)) throw new Error('請執行 pnpm setup:aligner 安裝 MLX 環境。');
  const args = [path.join(repositoryRoot, 'tools/tts/speak.py')];
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined || name === 'help') continue;
    args.push('--' + name, ['output', 'jobs', 'ref-audio'].includes(name) ? path.resolve(value) : value);
  }
  const result = spawnSync(python, args, { stdio: 'inherit', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

try { main(process.argv.slice(2)); }
catch (error) { console.error(error.message); process.exitCode = 1; }
