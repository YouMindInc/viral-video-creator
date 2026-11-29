import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { repositoryRoot } from './runtime-paths.mjs';

const help = [
  '使用方式：pnpm preview:all [--no-build] [--no-open] [--stop]',
  '依序建置每個模板，再用各自 package.json 的 port 在背景開啟 HyperFrames Studio。',
  '--no-build 直接用現有的 index.html；--no-open 不開瀏覽器；--stop 關閉全部預覽。'
].join('\n');
const hf = path.join(repositoryRoot, 'node_modules/.bin/hyperframes');

// Every template folder whose preview script names a port, e.g. "node scripts/build.mjs && hyperframes preview . --port 3022".
function templates() {
  const folder = path.join(repositoryRoot, 'templates');
  return fs.readdirSync(folder).sort().flatMap(name => {
    const file = path.join(folder, name, 'package.json');
    if (!fs.existsSync(file)) return [];
    const { scripts = {} } = JSON.parse(fs.readFileSync(file, 'utf8'));
    const port = /--port (\d+)/.exec(scripts.preview || '')?.[1];
    return port ? [{ name, dir: path.dirname(file), port, build: scripts.build }] : [];
  });
}

function main(argv) {
  const { values } = parseArgs({ args: argv.filter(arg => arg !== '--'), options: {
    help: { type: 'boolean' }, 'no-build': { type: 'boolean' }, 'no-open': { type: 'boolean' }, stop: { type: 'boolean' }
  } });
  if (values.help) { console.log(help); return; }
  const list = templates(), results = [];
  for (const t of list) {
    if (values.stop) { spawnSync(hf, ['preview', t.dir, '--stop'], { stdio: 'ignore' }); console.log('Stopped ' + t.name); continue; }
    if (!values['no-build'] && t.build) {
      console.log('\n▶ Building ' + t.name);
      const built = spawnSync(t.build, { cwd: t.dir, shell: true, stdio: 'inherit' });
      if (built.status !== 0) { results.push({ ...t, status: 'build failed' }); continue; }
    }
    const start = port => spawnSync(hf, ['preview', t.dir, ...(port ? ['--port', port] : []), '--background', '--no-open'], { encoding: 'utf8' });
    let preview = start(t.port);
    for (let retry = 0; preview.status !== 0 && retry < 2; retry++) {
      const output = preview.stdout + preview.stderr, running = /Matching server port: (\d+)/.exec(output)?.[1];
      if (running) preview = start(running); // this template already has a server on another port: reuse it
      else if (/already in use/.test(output)) preview = start(); // another checkout holds the port: take the next free one
      else break;
    }
    const url = /Studio\s+(http\S+)/.exec(preview.stdout)?.[1];
    results.push({ ...t, status: preview.status === 0 && url ? 'ok' : 'preview failed', url });
    if (preview.status !== 0) console.error(preview.stderr || preview.stdout);
  }
  if (values.stop) return;
  console.log('\n' + results.map(r => r.name.padEnd(24) + (r.status === 'ok' ? r.url : r.status)).join('\n'));
  if (!values['no-open']) for (const r of results) if (r.status === 'ok') spawnSync('open', [r.url]);
  if (results.some(r => r.status !== 'ok')) process.exitCode = 1;
}

try { main(process.argv.slice(2)); }
catch (error) { console.error(error.message); process.exitCode = 1; }
