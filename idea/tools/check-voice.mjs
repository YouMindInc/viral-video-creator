// Checks every voice line of a built idea: Whisper reads each cached clip back, and the line fails when the text
// drifts from the script, the pace is far from the video's median, or the clip ran into the TTS length cap.
// Text is compared letter by letter with spaces removed, so "web pages" / "webpages" is not a miss. Pace is
// syllables per second of speech, pauses left out (commas in a list are not a slow read); a broken TTS line is
// usually off by 2x, so the band is wide enough for deliberate slow or quick reads.
//
// usage: node idea/tools/check-voice.mjs --template feature-drop --config idea/01-quiz-from-your-board/config.json
// Build first (node templates/<template>/scripts/build.mjs --config <config>) so every line is cached.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { executable, repositoryRoot, resolveWhisperModel } from '../../scripts/runtime-paths.mjs';

const MAX_CER = 0.1, PACE = [0.6, 1.5], TTS_CAP = 30, PAUSE = { db: -35, seconds: 0.15 };
const numbers = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

function words(text) {
  return text.replace(/[’‘]/g, "'").replace(/[{}"“”.,!?:;…—–()]/g, ' ').replace(/-/g, ' ')
    .split(/\s+/).filter(Boolean).map(w => numbers.includes(w.toLowerCase()) ? String(numbers.indexOf(w.toLowerCase())) : w);
}
// Rough English syllable count: vowel groups, minus a silent final e; "PDFs" is spoken as three letters.
const digits = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const syllables = text => words(text).reduce((n, w) => {
  if (/^[A-Z]{2,}s?$/.test(w)) return n + w.replace(/s$/, '').length;
  const word = [...w.toLowerCase()].map(ch => /\d/.test(ch) ? digits[ch] : ch).join('');
  const groups = (word.replace(/(?<!l)es?$/, '').match(/[aeiouy]+/g) || []).length;
  return n + Math.max(1, groups);
}, 0);
function cer(reference, heard) {
  const a = [...words(reference).join('').toLowerCase()], b = [...words(heard).join('').toLowerCase()];
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return a.length ? row[b.length] / a.length : 0;
}
function pauses(file) {
  const log = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', `silencedetect=n=${PAUSE.db}dB:d=${PAUSE.seconds}`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  return [...log.matchAll(/silence_duration: ([\d.]+)/g)].reduce((s, m) => s + Number(m[1]), 0);
}

// Every spoken line of a feature-drop / prompt-anthem config (scenes[].say) or a swap-list config.
function voiceLines(c) {
  if (c.scenes) return c.scenes.flatMap((s, i) => s.say.map(line => ({ where: 's' + i + ' ' + s.type, line })));
  return [
    ...c.hook.say.map(line => ({ where: 'hook', line })),
    ...c.grid.say.map(line => ({ where: 'grid', line })),
    ...c.chapters.flatMap((ch, i) => [
      ...ch.say.map(line => ({ where: 'chapter ' + (i + 1), line })),
      ...ch.apps.flatMap((app, k) => app.say.map(line => ({ where: 'item ' + (i + 1) + '.' + (k + 1), line })))
    ]),
    ...c.outro.say.map(line => ({ where: 'outro', line }))
  ];
}

const { values } = parseArgs({ options: { template: { type: 'string' }, config: { type: 'string' }, language: { type: 'string', default: 'en' } } });
if (!values.template || !values.config) throw new Error('usage: node idea/tools/check-voice.mjs --template <name> --config <config.json>');
const root = path.join(repositoryRoot, 'templates', values.template);
const { normalizeConfig } = await import(pathToFileURL(path.join(root, 'scripts/build.mjs')));
const { speech, spoken } = await import(pathToFileURL(path.join(root, 'scripts/voiceover.mjs')));
const config = normalizeConfig(JSON.parse(fs.readFileSync(values.config, 'utf8')));
const whisper = executable('whisper-cli'), model = resolveWhisperModel();
if (!whisper || !fs.existsSync(model)) throw new Error('whisper-cli and its model are needed (pnpm download:whisper).');

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'check-voice-'));
const rows = [];
try {
  for (const { where, line } of voiceLines(config)) {
    const text = spoken(line), clip = speech(root, line, config.voice);
    if (clip.pending) throw new Error('Not built yet (no cached clip for "' + text + '"). Run the build first.');
    const wav = path.join(work, rows.length + '.wav'), file = path.join(root, clip.file);
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-ar', '16000', '-ac', '1', wav]);
    const heard = spawnSync(whisper, ['-m', model, '-l', values.language, '-nt', '-np', '-f', wav], { encoding: 'utf8' }).stdout.trim();
    const talking = Math.max(0.3, clip.seconds - pauses(file));
    rows.push({ where, text, heard, seconds: clip.seconds, sps: syllables(text) / talking, cer: cer(text, heard) });
  }
} finally { fs.rmSync(work, { recursive: true, force: true }); }

const paces = rows.map(r => r.sps).sort((a, b) => a - b), median = paces[Math.floor(paces.length / 2)];
let failed = 0;
for (const r of rows) {
  const issues = [];
  if (r.cer > MAX_CER) issues.push('text differs (CER ' + r.cer.toFixed(2) + ')');
  if (r.sps < median * PACE[0] || r.sps > median * PACE[1]) issues.push('pace ' + r.sps.toFixed(1) + ' syl/s vs median ' + median.toFixed(1));
  if (r.seconds >= TTS_CAP - 1) issues.push('hit the TTS length cap');
  if (issues.length) failed++;
  console.log((issues.length ? 'FAIL ' : 'ok   ') + r.where.padEnd(12) + r.seconds.toFixed(2).padStart(6) + 's ' + r.sps.toFixed(1).padStart(4) + ' syl/s  CER '
    + r.cer.toFixed(2) + '  ' + r.text + (issues.length ? '\n       heard: ' + r.heard + '\n       ' + issues.join('; ') : ''));
}
console.log('\n' + rows.length + ' lines, ' + failed + ' failed; median pace ' + median.toFixed(2) + ' syllables/s, total speech '
  + rows.reduce((s, r) => s + r.seconds, 0).toFixed(1) + ' s.');
process.exitCode = failed ? 1 : 0;
