import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const alignerTool = path.join(repositoryRoot, 'tools/forced-aligner');
export const alignerEnvironment = path.join(repositoryRoot, '.cache/aligner-venv');
export const alignerModelDirectory = path.join(repositoryRoot, '.cache/models/qwen3-forced-aligner-8bit');

export function executable(name, env = process.env) {
  const folders = [...(env.PATH || '').split(path.delimiter), path.join(os.homedir(), '.local/bin'),
    '/opt/homebrew/bin', '/usr/local/bin', path.join(os.homedir(), 'apps/homebrew-main/bin')];
  for (const dir of folders.filter(Boolean)) {
    const file = path.join(dir, name);
    try { fs.accessSync(file, fs.constants.X_OK); if (fs.statSync(file).isFile()) return file; } catch {}
  }
  return null;
}

export const whisperFilename = 'ggml-large-v3-turbo.bin';
export function resolveWhisperModel({ repoRoot = repositoryRoot, home = os.homedir(), override = process.env.WHISPER_MODEL } = {}) {
  if (override) return path.resolve(override.startsWith('~/') ? path.join(home, override.slice(2)) : override);
  const local = path.join(repoRoot, '.cache/models/whisper', whisperFilename);
  const existing = path.join(home, '.cache/whisper-cpp-models', whisperFilename);
  return fs.existsSync(local) || !fs.existsSync(existing) ? local : existing;
}
