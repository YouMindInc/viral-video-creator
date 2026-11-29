#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { repositoryRoot as repo, alignerTool, alignerEnvironment, alignerModelDirectory,
  executable, resolveWhisperModel } from './runtime-paths.mjs';

const app = path.join(repo, 'templates/editorial-explainer');
const sam2 = path.join(repo, 'tools/sam2');
const python = path.join(sam2, '.venv/bin/python');
const samManifest = JSON.parse(fs.readFileSync(path.join(sam2, 'model-files.sha256.json'), 'utf8'));
const whisper = JSON.parse(fs.readFileSync(new URL('./whisper-model.json', import.meta.url), 'utf8'));
const aligner = JSON.parse(fs.readFileSync(path.join(alignerTool, 'model-files.sha256.json'), 'utf8'));
const help = `Usage: pnpm setup:editorial-explainer [options]

Set up HyperFrames/GSAP, FFmpeg, uv/Python 3.12, the SAM2 environment,
Apple's Core ML SAM2 model, and a Chrome browser for HyperFrames.
Existing working dependencies and verified models are reused.

  --with-whisper  Also install whisper-cli and the multilingual subtitle model (~1.6 GB)
  --skip-models   Install or check tools without downloading or inspecting model weights
  --check         Check installed dependencies and model checksums; make no changes
  --dry-run       Show missing components and the installation plan; make no changes
  --sam2-only     Set up only FFmpeg, uv/Python and SAM2 (pnpm setup:sam2)
  --help          Show this help

Requires Apple Silicon macOS and Node.js 22+. Install Node.js and pnpm first.
Homebrew is needed only when ffmpeg, uv, or whisper-cli is missing.
Downloads retain their cache; rerun this command after a network interruption.
`;

const downloadHelp = [
  'Usage: pnpm download[:sam2|:aligner|:whisper] [options]',
  '',
  'pnpm download fetches the SAM2 and Qwen3 ForcedAligner 8-bit models.',
  'The named commands fetch a single model, including the optional Whisper model.',
  '',
  '  --check    Verify local model files and exit nonzero if any need repair',
  '  --dry-run  List missing or corrupt files',
  '  --from     Import an existing pinned snapshot (download:aligner only)',
  '  --help     Show this help'
].join('\n');

export function checksum(file) {
  const hash = createHash('sha256'), buffer = Buffer.alloc(1024 * 1024), fd = fs.openSync(file, 'r');
  try { let n; while ((n = fs.readSync(fd, buffer)) > 0) hash.update(buffer.subarray(0, n)); }
  finally { fs.closeSync(fd); }
  return hash.digest('hex');
}
export function inspectFiles(directory, files) {
  const missing = [], corrupt = [];
  for (const [relative, expected] of Object.entries(files)) {
    const file = path.resolve(directory, relative);
    if (!file.startsWith(path.resolve(directory) + path.sep)) throw new Error('Invalid model manifest path: ' + relative);
    if (!fs.existsSync(file)) missing.push(relative);
    else if (!fs.statSync(file).isFile() || checksum(file) !== expected) corrupt.push(relative);
  }
  return { ready: !missing.length && !corrupt.length, missing, corrupt };
}
function capture(bin, args, cwd = repo) {
  return spawnSync(bin, args, { cwd, encoding: 'utf8', timeout: 10000, maxBuffer: 1024 * 1024 });
}
function working(name, args) {
  const file = executable(name);
  return file && capture(file, args).status === 0 ? file : null;
}
function nodeDependencies() {
  try {
    const require = createRequire(path.join(app, 'package.json'));
    const dependencies = JSON.parse(fs.readFileSync(path.join(app, 'package.json'), 'utf8')).dependencies;
    for (const [name, version] of Object.entries(dependencies)) {
      if (JSON.parse(fs.readFileSync(require.resolve(name + '/package.json'), 'utf8')).version !== version) return null;
    }
    const hf = path.join(path.dirname(require.resolve('hyperframes/package.json')), 'bin/hyperframes.mjs');
    return capture(process.execPath, [hf, '--version']).status === 0 ? hf : null;
  } catch { return null; }
}
function pythonEnvironment(directory, requirements, requiredModules) {
  const interpreter = path.join(directory, 'bin/python');
  if (!fs.existsSync(interpreter) || fs.lstatSync(directory).isSymbolicLink()) return { environment: false, packages: false };
  // Metadata checks avoid importing Core ML or compiling/loading models during setup.
  const script = `import sys, json, pathlib, importlib.util, importlib.metadata as m
expected = pathlib.Path(sys.argv[1]).resolve()
pins = json.loads(sys.argv[2])
modules = json.loads(sys.argv[3])
ok = sys.version_info[:2] == (3, 12) and pathlib.Path(sys.prefix).resolve() == expected
packages = False
try:
    packages = all(m.version(k) == v for k, v in pins.items()) and all(importlib.util.find_spec(k) for k in modules)
except m.PackageNotFoundError:
    pass
print(json.dumps(dict(environment=ok, packages=bool(packages))))`;
  const pins = Object.fromEntries([...fs.readFileSync(requirements, 'utf8').matchAll(/^([\w-]+)==([^\s]+)$/gm)].map(m => [m[1], m[2]]));
  const result = capture(interpreter, ['-c', script, directory, JSON.stringify(pins), JSON.stringify(requiredModules)]);
  try { if (result.status === 0) return JSON.parse(result.stdout); } catch {}
  return { environment: false, packages: false };
}
function inspectWhisperModel(modelPath) {
  if (!process.env.WHISPER_MODEL) return inspectFiles(path.dirname(modelPath), { [path.basename(modelPath)]: whisper.sha256 });
  // Custom models are user-managed.
  let ready = false;
  if (fs.existsSync(modelPath) && fs.statSync(modelPath).isFile()) {
    const fd = fs.openSync(modelPath, 'r'), header = Buffer.alloc(4);
    try { ready = fs.readSync(fd, header) === 4 && header.toString('hex') === '6c6d6767' && fs.statSync(modelPath).size > 1024; }
    finally { fs.closeSync(fd); }
  }
  return { ready, custom: true, missing: [], corrupt: [] };
}

export function inspectSetup(options = {}) {
  const hf = options.sam2Only ? null : nodeDependencies();
  let chrome = null;
  if (hf) {
    const result = capture(process.execPath, [hf, 'browser', 'path']);
    const file = result.stdout?.trim();
    if (result.status === 0 && file) { try { fs.accessSync(file, fs.constants.X_OK); chrome = file; } catch {} }
  }
  const modelPath = resolveWhisperModel();
  const whisperModel = options.withWhisper && !options.skipModels ? inspectWhisperModel(modelPath) : null;
  return {
    platform: process.platform, arch: process.arch, nodeMajor: Number(process.versions.node.split('.')[0]),
    brew: executable('brew'), ffmpeg: working('ffmpeg', ['-version']), ffprobe: working('ffprobe', ['-version']),
    uv: working('uv', ['--version']), hf, chrome,
    python: pythonEnvironment(path.dirname(path.dirname(python)), path.join(sam2, 'requirements.txt'), ['coremltools', 'cv2', 'numpy', 'PIL']),
    samModel: options.skipModels ? null : inspectFiles(sam2, samManifest.files),
    whisperCli: options.withWhisper ? working('whisper-cli', ['--help']) : null, whisperModel, modelPath
  };
}

export function planSetup(state, options = {}) {
  const steps = [], issues = [], tools = [];
  if (state.platform !== 'darwin' || state.arch !== 'arm64') issues.push('SAM2 requires Apple Silicon macOS.');
  if (state.nodeMajor < 22) issues.push('Node.js 22+ is required.');
  if (!state.ffmpeg || !state.ffprobe) tools.push('ffmpeg');
  if (!state.uv) tools.push('uv');
  if (options.withWhisper && !state.whisperCli) tools.push('whisper.cpp');
  if (tools.length) {
    if (!state.brew) issues.push('Install Homebrew from https://brew.sh, then rerun setup. Missing tools: ' + tools.join(', '));
    steps.push({ id: 'tools', label: 'Install missing system tools: ' + tools.join(', '), formulas: tools });
  }
  if (!options.sam2Only && !state.hf) steps.push({ id: 'node', label: 'Install locked pnpm workspace dependencies (HyperFrames and GSAP)' });
  if (!state.python.environment) steps.push({ id: 'venv', label: 'Create tools/sam2/.venv with Python 3.12' });
  if (!state.python.environment || !state.python.packages) steps.push({ id: 'python', label: 'Install pinned SAM2 Python packages, reusing local wheels when present' });
  if (!options.skipModels && !state.samModel.ready) steps.push({ id: 'sam-model', label: `Download/repair ${state.samModel.missing.length + state.samModel.corrupt.length} SAM2 model file(s)` });
  if (options.withWhisper && !options.skipModels && !state.whisperModel.ready) {
    if (state.whisperModel.custom) issues.push('WHISPER_MODEL must point to an existing GGML Whisper model; setup will not overwrite a custom path.');
    else steps.push({ id: 'whisper-model', label: 'Download/repair the multilingual Whisper model (~1.6 GB)' });
  }
  if (!options.sam2Only && !state.chrome) steps.push({ id: 'chrome', label: 'Find or download Chrome for HyperFrames rendering' });
  return { steps, issues, ready: !steps.length && !issues.length };
}

export function hfDownloadArgs(model, revision, destination, files, force = false) {
  if (!/^[a-f\d]{40}$/i.test(revision) || !files.length || files.some(f => path.isAbsolute(f) || f.split('/').includes('..'))) throw new Error('Invalid model download manifest.');
  // This Hub CLI imports Click directly and uses Typer's pre-vendoring API.
  return ['tool', 'run', '--from', 'huggingface-hub==1.13.0', '--python', '3.12',
    '--with', 'typer==0.25.1', '--with', 'click==8.3.3', 'hf', 'download', model,
    ...files, '--revision', revision, '--local-dir', destination, '--max-workers', '2', ...(force ? ['--force-download'] : [])];
}
function run(bin, args, cwd = repo) {
  console.log('  Running: ' + [bin, ...args].map(s => /\s/.test(s) ? JSON.stringify(s) : s).join(' '));
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd, stdio: 'inherit', env: { ...process.env,
      HF_HUB_DOWNLOAD_TIMEOUT: process.env.HF_HUB_DOWNLOAD_TIMEOUT || '120',
      HF_HUB_ETAG_TIMEOUT: process.env.HF_HUB_ETAG_TIMEOUT || '30' } });
    const heartbeat = setInterval(() => console.log('  Still running; rerun this command to reuse cached downloads.'), 20000);
    const interrupt = () => child.kill('SIGTERM');
    process.once('SIGINT', interrupt); process.once('SIGTERM', interrupt);
    const done = () => { clearInterval(heartbeat); process.removeListener('SIGINT', interrupt); process.removeListener('SIGTERM', interrupt); };
    child.once('error', error => { done(); reject(error); });
    child.once('close', (code, signal) => { done(); code === 0 ? resolve() : reject(new Error(path.basename(bin) + ' failed (' + (signal || code) + '). Rerun this command to continue.')); });
  });
}
export async function replaceEnvironment(directory, create) {
  const backup = directory + '.backup-' + Date.now();
  let existed = false;
  try { fs.lstatSync(directory); existed = true; } catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (existed) { fs.renameSync(directory, backup); console.log('  Previous environment preserved at ' + backup); }
  try { await create(); }
  catch (error) {
    if (existed) {
      if (fs.existsSync(directory)) fs.renameSync(directory, directory + '.failed-' + Date.now());
      fs.renameSync(backup, directory);
    }
    throw error;
  }
}
async function downloadModels(state, model, revision, folder, integrity, prefix = '') {
  const uv = executable('uv');
  if (!uv) throw new Error('Install uv to download models.');
  for (const [files, force] of [[state.missing, false], [state.corrupt, true]]) {
    if (!files.length) continue;
    await run(uv, hfDownloadArgs(model, revision, folder, files.map(file => file.slice(prefix.length)), force));
  }
  const checked = inspectFiles(prefix ? sam2 : folder, integrity);
  if (!checked.ready) throw new Error('Model checksum verification failed: ' + [...checked.missing, ...checked.corrupt].join(', '));
}

function importAlignerModel(directory, files) {
  const verified = inspectFiles(directory, aligner.files);
  if (!verified.ready) throw new Error('Local model checksum verification failed: ' + [...verified.missing, ...verified.corrupt].join(', '));
  fs.mkdirSync(alignerModelDirectory, { recursive: true });
  const staging = fs.mkdtempSync(path.join(alignerModelDirectory, '.import-'));
  try {
    for (const file of files) {
      const temporary = path.join(staging, file);
      fs.copyFileSync(path.join(directory, file), temporary, fs.constants.COPYFILE_FICLONE);
      fs.renameSync(temporary, path.join(alignerModelDirectory, file));
    }
  } finally { fs.rmSync(staging, { recursive: true, force: true }); }
  if (!inspectFiles(alignerModelDirectory, aligner.files).ready) throw new Error('Imported model checksum verification failed.');
}

async function downloadSelected(values) {
  const modelPath = resolveWhisperModel();
  const targets = {
    sam2: { ...samManifest, directory: sam2, folder: path.join(sam2, 'models/coreml-sam2-small'), prefix: 'models/coreml-sam2-small/' },
    aligner: { ...aligner, directory: alignerModelDirectory, folder: alignerModelDirectory },
    whisper: { ...whisper, directory: path.dirname(modelPath), folder: path.dirname(modelPath), files: { [path.basename(modelPath)]: whisper.sha256 } }
  };
  const names = values.download === 'default' ? ['sam2', 'aligner'] : [values.download];
  if (names.some(name => !Object.hasOwn(targets, name))) throw new Error('Unknown model. Choose sam2, aligner, or whisper.');
  if (values.from !== undefined && (values.download !== 'aligner' || !values.from)) {
    throw new Error('Use --from <directory> with pnpm download:aligner.');
  }
  const pending = names.map(name => {
    const target = targets[name];
    const state = name === 'whisper' ? inspectWhisperModel(modelPath) : inspectFiles(target.directory, target.files);
    console.log((state.ready ? 'OK  ' : 'MISSING / NEEDS REPAIR  ') + target.model + ' → ' + target.folder);
    if (state.custom && !state.ready) console.log('  WHISPER_MODEL must point to an existing GGML model.');
    for (const file of state.missing) console.log('  Missing: ' + file);
    for (const file of state.corrupt) console.log('  Corrupt: ' + file);
    return { target, state };
  }).filter(({ state }) => !state.ready);
  if (values.check || values['dry-run']) {
    if (values.check && pending.length) process.exitCode = 1;
    return;
  }
  if (pending.some(({ state }) => state.custom)) throw new Error('WHISPER_MODEL must point to an existing GGML Whisper model.');
  if (!pending.length) return;
  const release = acquireSetupLock();
  try {
    for (const { target, state } of pending) {
      if (values.from) importAlignerModel(path.resolve(values.from), [...state.missing, ...state.corrupt]);
      else await downloadModels(state, target.model, target.revision, target.folder, target.files, target.prefix);
      console.log('Verified ' + target.model);
    }
  } finally { release(); }
}

async function setupAligner(values) {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') throw new Error('The MLX aligner requires Apple Silicon macOS.');
  const requirements = path.join(alignerTool, 'requirements.txt');
  const inspect = () => pythonEnvironment(alignerEnvironment, requirements, ['mlx', 'mlx_audio', 'numpy', 'transformers']);
  const packages = inspect().packages;
  const tools = [!working('ffmpeg', ['-version']) && 'ffmpeg', !working('uv', ['--version']) && 'uv'].filter(Boolean);
  for (const tool of tools) console.log('Missing: ' + tool);
  console.log(packages ? 'OK  MLX Python environment' : 'MLX Python environment needs installation.');
  if (values.check || values['dry-run']) {
    if (values.check && (!packages || tools.length)) process.exitCode = 1;
    return;
  }
  if (packages && !tools.length) return;
  const brew = tools.length ? executable('brew') : null;
  if (tools.length && !brew) throw new Error('Install Homebrew or the missing tools: ' + tools.join(', '));
  const release = acquireSetupLock();
  try {
    if (tools.length) await run(brew, ['install', ...tools]);
    if (!packages) await replaceEnvironment(alignerEnvironment, async () => {
      const uv = executable('uv');
      await run(uv, ['venv', '--python', '3.12', alignerEnvironment]);
      await run(uv, ['pip', 'install', '--python', path.join(alignerEnvironment, 'bin/python'), '-r', requirements]);
      if (!inspect().packages) throw new Error('MLX Python package verification failed.');
    });
  } finally { release(); }
  console.log('MLX aligner environment ready.');
}

export async function installSteps(plan, execute, verify) {
  if (plan.issues.length) throw new Error(plan.issues.join('\n'));
  for (const step of plan.steps) { console.log('\n' + step.label); await execute(step); }
  const remaining = await verify();
  if (!remaining.ready) throw new Error('Setup is incomplete:\n' + [...remaining.issues, ...remaining.steps.map(s => s.label)].join('\n'));
}

export function acquireSetupLock(directory = repo) {
  const lock = path.join(directory, '.cache/setup.lock');
  if (fs.existsSync(lock)) {
    const pid = Number(fs.readFileSync(lock, 'utf8'));
    if (!Number.isInteger(pid) || pid <= 0) throw new Error('Invalid setup lock: ' + lock);
    let alive = true;
    try { process.kill(pid, 0); } catch (error) { if (error.code === 'ESRCH') alive = false; }
    if (alive) throw new Error('Another setup is still running. Wait for it to finish before trying again.');
    fs.unlinkSync(lock);
  }
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
  return () => fs.unlinkSync(lock);
}

export async function main(argv = process.argv.slice(2)) {
  const { values } = parseArgs({ args: argv.filter(a => a !== '--'), options: {
    help: { type: 'boolean' }, check: { type: 'boolean' }, 'dry-run': { type: 'boolean' },
    'with-whisper': { type: 'boolean' }, 'sam2-only': { type: 'boolean' }, 'skip-models': { type: 'boolean' },
    'aligner-only': { type: 'boolean' }, download: { type: 'string' }, from: { type: 'string' }
  } });
  if (values.download !== undefined) {
    if (values.help) { console.log(downloadHelp); return; }
    await downloadSelected(values);
    return;
  }
  if (values.from !== undefined) throw new Error('Use --from with pnpm download:aligner.');
  if (values['aligner-only']) {
    if (values.help) { console.log('Usage: pnpm setup:aligner [--check | --dry-run]\nInstalls the MLX Python environment and required system tools.'); return; }
    await setupAligner(values);
    return;
  }
  if (values.help) { console.log(help); return; }
  const options = { withWhisper: values['with-whisper'], sam2Only: values['sam2-only'], skipModels: values['skip-models'] };
  if (options.sam2Only && options.withWhisper) throw new Error('Use the full setup command with --with-whisper.');
  console.log('Checking installed dependencies and model checksums…');
  const state = inspectSetup(options), plan = planSetup(state, options);
  for (const [label, ready] of [
    ['FFmpeg / FFprobe', state.ffmpeg && state.ffprobe], ['uv', state.uv],
    ['Python 3.12 environment', state.python.environment], ['SAM2 Python packages', state.python.packages],
    ...(!options.skipModels ? [['SAM2 model checksums', state.samModel.ready]] : []),
    ...(!options.sam2Only ? [['HyperFrames / GSAP', state.hf], ['Chrome executable', state.chrome]] : []),
    ...(options.withWhisper ? [['whisper-cli', state.whisperCli]] : []),
    ...(options.withWhisper && !options.skipModels ? [['Whisper model', state.whisperModel.ready]] : [])
  ]) console.log(`  ${ready ? 'OK' : 'MISSING / NEEDS REPAIR'}  ${label}`);
  for (const issue of plan.issues) console.log('  ' + issue);
  if (values.check || values['dry-run']) {
    for (const step of plan.steps) console.log('  Would: ' + step.label);
    console.log(plan.ready ? 'All requested components are installed. No changes made.' : 'No changes made. Run setup without --check/--dry-run to install missing components.');
    if (values.check && !plan.ready) process.exitCode = 1;
    return;
  }
  if (plan.issues.length) throw new Error(plan.issues.join('\n'));
  const release = plan.steps.length ? acquireSetupLock() : () => {};
  try { await installSteps(plan, async step => {
    if (step.id === 'tools') await run(executable('brew'), ['install', ...step.formulas]);
    if (step.id === 'node') {
      const pm = process.env.npm_execpath;
      if (pm && /pnpm/i.test(path.basename(pm))) {
        await run(/\.[cm]?js$/.test(pm) ? process.execPath : pm, [...(/\.[cm]?js$/.test(pm) ? [pm] : []), 'install', '--frozen-lockfile', '--prefer-offline']);
      } else {
        const pnpm = executable('pnpm');
        if (!pnpm) throw new Error('Install pnpm 10.14.0 first, then rerun setup.');
        await run(pnpm, ['install', '--frozen-lockfile', '--prefer-offline']);
      }
    }
    if (step.id === 'venv') await replaceEnvironment(path.dirname(path.dirname(python)), () => run(executable('uv'), ['venv', '--python', '3.12', '.venv'], sam2));
    // wheels/ is a local, gitignored offline cache; uv fails on a missing --find-links directory.
    const wheels = fs.existsSync(path.join(sam2, 'wheels')) ? ['--find-links', 'wheels'] : [];
    if (step.id === 'python') await run(executable('uv'), ['pip', 'install', '--python', python, ...wheels, '-r', 'requirements.txt'], sam2);
    if (step.id === 'sam-model') await downloadModels(state.samModel, samManifest.model, samManifest.revision,
      path.join(sam2, 'models/coreml-sam2-small'), samManifest.files, 'models/coreml-sam2-small/');
    if (step.id === 'whisper-model') await downloadModels(state.whisperModel, whisper.model, whisper.revision,
      path.dirname(state.modelPath), { [whisper.filename]: whisper.sha256 });
    if (step.id === 'chrome') {
      const hf = nodeDependencies();
      if (!hf) throw new Error('HyperFrames dependencies are still missing.');
      await run(process.execPath, [hf, 'browser', 'ensure']);
    }
  }, () => planSetup(inspectSetup(options), options)); }
  finally { release(); }
  console.log('\nSetup complete. Existing working components were reused.');
  if (options.withWhisper && !options.skipModels) console.log('Whisper model: ' + resolveWhisperModel());
  console.log(options.sam2Only ? 'Next: pnpm sam2:test' : 'Next: pnpm generate:editorial-explainer');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error('\n' + error.message); process.exitCode = 1; });
}
