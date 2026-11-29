#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { imageTypes, audioTypes, videoTypes, esc, fixed, asset as resolve, probe, normalizeVoice, lines, Narration, synthesize, mixdown, caption } from './voiceover.mjs';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
const asset = relative => resolve(root, relative);
export const sceneTypes = ['intro', 'montage', 'logo', 'prompt', 'suggest', 'canvas', 'connect', 'screen', 'restyle', 'type', 'outro'];
const W = 1920, H = 1080;

const defaults = {
  brand: { name: 'Your Brand', mark: '' },
  voice: { speaker: 'Samantha', rate: 165, gap: 0.28, volume: 1 },
  music: { file: '', volume: 0.14, bed: true },
  sfx: true,
  captions: false,
  scenes: [],
  colors: { paper: '#F6F4EF', ink: '#1C1B19', accent: '#F26B3A', accent2: '#F9B08F', lilac: '#C7B9F2', mint: '#3E9F86', night: '#100F0E' }
};

function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(label + ' must be text up to ' + max + ' characters.');
  return value;
}
function list(value, min, max, label) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(label + ' must list ' + min + '–' + max + ' items.');
  return value;
}
// A media field is "file" or { src, start, fit }: start trims a video (seconds into the file), fit is cover or contain.
function media(value, label, optional = false) {
  if (optional && (value === undefined || value === '')) return null;
  const m = typeof value === 'string' ? { src: value } : { ...value };
  if (typeof m.src !== 'string' || ![...imageTypes, ...videoTypes].includes(path.extname(m.src).toLowerCase())) throw new Error(label + ' must be an image or a video.');
  if (m.start !== undefined && (!Number.isFinite(m.start) || m.start < 0)) throw new Error(label + '.start must be seconds into the video.');
  m.fit = m.fit || 'cover';
  if (!['cover', 'contain'].includes(m.fit)) throw new Error(label + '.fit must be cover or contain.');
  return m;
}
function icon(value, label) {
  const v = typeof value === 'string' ? { name: value } : { ...value };
  text(v.name, 24, label + '.name');
  if (v.icon && !imageTypes.includes(path.extname(v.icon).toLowerCase())) throw new Error(label + '.icon must be an image.');
  if (v.color && !/^#[0-9a-f]{6}$/i.test(v.color)) throw new Error(label + '.color must be #RRGGBB.');
  return v;
}

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const c = { ...defaults, ...input, brand: { ...defaults.brand, ...input.brand }, voice: { ...defaults.voice, ...input.voice }, music: { ...defaults.music, ...input.music }, colors: { ...defaults.colors, ...input.colors } };
  text(c.brand.name, 30, 'brand.name');
  if (c.brand.mark && !imageTypes.includes(path.extname(c.brand.mark).toLowerCase())) throw new Error('brand.mark must be an image.');
  normalizeVoice(c.voice);
  if (c.music.file && !audioTypes.concat(videoTypes).includes(path.extname(c.music.file).toLowerCase())) throw new Error('music.file must be an audio file.');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 1) throw new Error('music.volume must be 0–1.');
  for (const key of ['sfx', 'captions']) if (typeof c[key] !== 'boolean') throw new Error(key + ' must be true or false.');
  if (typeof c.music.bed !== 'boolean') throw new Error('music.bed must be true or false.');
  for (const color of Object.values(c.colors)) if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error('Colours must be #RRGGBB: ' + color);
  list(c.scenes, 2, 30, 'scenes');
  c.scenes = c.scenes.map((s, i) => {
    const where = 'scenes[' + i + '] (' + s?.type + ')';
    if (!s || !sceneTypes.includes(s.type)) throw new Error('scenes[' + i + '].type must be one of ' + sceneTypes.join(', ') + '.');
    const q = { ...s, say: lines(s.say, where + '.say') };
    if (s.type === 'intro') {
      text(s.word, 12, where + '.word');
      if ((s.word.match(/\{[^{}]\}/g) || []).length > 1) throw new Error(where + '.word marks at most one {letter} for the orb.');
      text(s.whisper, 30, where + '.whisper', true); text(s.left, 20, where + '.left', true); text(s.right, 20, where + '.right', true); text(s.prompt, 320, where + '.prompt', true);
    }
    if (s.type === 'montage') {
      q.items = list(s.items, 1, 8, where + '.items').map((m, k) => media(m, where + '.items[' + k + ']'));
      if (s.each !== undefined && (!Number.isFinite(s.each) || s.each < 0.25 || s.each > 4)) throw new Error(where + '.each must be 0.25–4 seconds.');
    }
    if (s.type === 'prompt') { text(s.prompt, 240, where + '.prompt'); q.media = media(s.media, where + '.media'); }
    if (s.type === 'suggest') {
      list(s.items, 2, 4, where + '.items').forEach((v, k) => { text(v.title, 26, where + '.items[' + k + '].title'); text(v.sub, 26, where + '.items[' + k + '].sub', true); });
      q.pick = s.pick ?? 1;
      if (!Number.isInteger(q.pick) || q.pick < 0 || q.pick >= s.items.length) throw new Error(where + '.pick must be an item index.');
      text(s.label, 24, where + '.label', true); text(s.placeholder, 40, where + '.placeholder', true); text(s.time, 12, where + '.time', true);
      q.media = media(s.media, where + '.media', true);
    }
    if (s.type === 'canvas') {
      q.tiles = list(s.tiles, 2, 6, where + '.tiles').map((m, k) => media(m, where + '.tiles[' + k + ']'));
      list(s.prompts, 1, 3, where + '.prompts').forEach((v, k) => text(v, 40, where + '.prompts[' + k + ']'));
    }
    if (s.type === 'connect') {
      text(s.lead, 30, where + '.lead');
      q.tools = list(s.tools, 1, 3, where + '.tools').map((v, k) => icon(v, where + '.tools[' + k + ']'));
      q.app = icon(s.app || c.brand.name, where + '.app');
    }
    if (s.type === 'screen') {
      q.media = media(s.media, where + '.media'); q.after = media(s.after, where + '.after', true);
      text(s.prompt, 120, where + '.prompt', true);
      if (s.zoom && (![s.zoom.x, s.zoom.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1) || !Number.isFinite(s.zoom.scale) || s.zoom.scale < 1 || s.zoom.scale > 3)) throw new Error(where + '.zoom needs x and y (0–1) and scale (1–3).');
    }
    if (s.type === 'restyle') {
      text(s.word, 14, where + '.word');
      list(s.prompts, 1, 2, where + '.prompts').forEach((v, k) => text(v, 60, where + '.prompts[' + k + ']'));
      list(s.chips || [], 0, 5, where + '.chips').forEach((v, k) => text(v, 24, where + '.chips[' + k + ']'));
      q.media = media(s.media, where + '.media', true);
    }
    if (s.type === 'type') {
      text(s.text, 40, where + '.text');
      list(s.autocomplete || [], 0, 3, where + '.autocomplete').forEach((v, k) => text(v, 20, where + '.autocomplete[' + k + ']'));
      q.media = media(s.media, where + '.media', true);
      q.device = s.device || 'phone';
      if (!['phone', 'window'].includes(q.device)) throw new Error(where + '.device must be phone or window.');
    }
    if (s.type === 'outro') text(s.tagline, 40, where + '.tagline');
    return q;
  });
  return c;
}

// A soft ambient bed: four swelling seventh chords, looped, cached by length.
function musicBed(duration) {
  const bar = 3.6, chords = [[174.61, 220, 261.63, 329.63], [220, 261.63, 329.63, 392], [146.83, 174.61, 220, 261.63], [130.81, 164.81, 196, 246.94]];
  const voice = f => `sin(2*PI*${f}*t)+sin(2*PI*${(f * 1.003).toFixed(3)}*t)`;
  const expr = chords.map((ch, k) => `eq(floor(mod(t\\,${4 * bar})/${bar})\\,${k})*(${ch.map(voice).join('+')}+1.6*sin(2*PI*${(ch[0] / 2).toFixed(2)}*t))`).join('+');
  const full = `0.045*pow(sin(PI*mod(t\\,${bar})/${bar})\\,0.6)*(${expr})`;
  const relative = 'assets/voice/bed-' + createHash('sha1').update(full + duration.toFixed(2)).digest('hex').slice(0, 12) + '.m4a', target = path.join(root, relative);
  if (fs.existsSync(target)) return relative;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const result = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc=${full}|${full}:s=48000:d=${(duration + 0.5).toFixed(2)}`,
    '-af', 'lowpass=f=2600,aecho=0.8:0.55:190|380:0.22|0.12,afade=t=in:d=1.2', '-c:a', 'aac', '-b:a', '160k', target + '.tmp.m4a'], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error('ffmpeg could not generate the music bed. ' + (result.stderr || ''));
  fs.renameSync(target + '.tmp.m4a', target);
  return relative;
}

// Soft shapes (orb, glows, blobs) are written once as SVG images and blurred backdrops as small JPEGs:
// HyperFrames captures drop layers when a page carries dozens of CSS radial gradients or blur filters.
function still(name, ext, make) {
  const key = createHash('sha1').update(make.key).digest('hex').slice(0, 12), relative = 'assets/stills/' + name + '-' + key + '.' + ext, target = path.join(root, relative);
  if (!fs.existsSync(target)) { fs.mkdirSync(path.dirname(target), { recursive: true }); make.write(target + '.tmp.' + ext); fs.renameSync(target + '.tmp.' + ext, target); }
  return relative;
}
function svg(name, body, w = 100, h = 100) {
  const text = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' + body + '</svg>';
  return still(name, 'svg', { key: text, write: file => fs.writeFileSync(file, text) });
}
const radial = (id, stops, attrs = 'cx="50%" cy="50%" r="50%"') => '<defs><radialGradient id="' + id + '" ' + attrs + '>'
  + stops.map(([at, color, alpha = 1]) => '<stop offset="' + at + '" stop-color="' + color + '" stop-opacity="' + alpha + '"/>').join('') + '</radialGradient></defs>';
function paints(c) {
  const blob = (name, color) => svg('blob-' + name, radial('g', [[0, color], [0.55, color, 0.45], [1, color, 0]]) + '<rect width="100" height="100" fill="url(#g)"/>');
  return {
    ORB: svg('orb', radial('g', [[0, '#FFEBDD'], [0.26, c.accent2], [0.52, c.accent], [0.78, '#F2A0B6'], [1, c.lilac]], 'cx="30%" cy="18%" r="105%"') + '<circle cx="50" cy="50" r="50" fill="url(#g)"/>'),
    BLOB_A: blob('accent', c.accent), BLOB_L: blob('lilac', c.lilac), BLOB_C: blob('cream', '#FFF6EE'),
    GLOW: svg('glow', radial('g', [[0, c.accent2, 0.95], [0.4, '#F6C3CF', 0.7], [0.75, '#F6C3CF', 0.18], [1, '#F6C3CF', 0]]) + '<rect width="100" height="100" fill="url(#g)"/>'),
    NIGHT_BG: svg('night', '<rect width="100" height="100" fill="' + c.night + '"/>' + radial('g', [[0, '#262A1D'], [0.6, '#262A1D', 0.35], [1, '#262A1D', 0]], 'cx="78%" cy="70%" r="62%"') + '<rect width="100" height="100" fill="url(#g)"/>'),
    VIGNETTE: svg('vignette', '<rect width="100" height="100" fill="' + c.night + '"/>' + radial('g', [[0, '#2B2623'], [0.6, '#2B2623', 0.35], [1, '#2B2623', 0]], 'cx="50%" cy="42%" r="60%"') + '<rect width="100" height="100" fill="url(#g)"/>'),
    SGLOW_DARK: svg('screen-glow-dark', radial('g', [[0, c.accent, 0.32], [1, c.accent, 0]]) + '<rect width="100" height="100" fill="url(#g)"/>'),
    SGLOW_LIGHT: svg('screen-glow-light', radial('g', [[0, c.lilac, 0.5], [1, c.lilac, 0]]) + '<rect width="100" height="100" fill="url(#g)"/>'),
    GRAIN: svg('canvas-dots', '<circle cx="13" cy="13" r="1.5" fill="#3C2814" fill-opacity=".08"/>', 26, 26)
  };
}
// A blurred backdrop for a media clip: one frame, shrunk and blurred; CSS scales it back up.
function backdrop(m) {
  const source = asset(m.src);
  return still('back', 'jpg', { key: [m.src, fs.statSync(source).mtimeMs, m.start || 0].join('|'), write: file => {
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...(videoTypes.includes(path.extname(m.src).toLowerCase()) ? ['-ss', String(m.start || 0)] : []), '-i', source, '-frames:v', '1',
      '-vf', 'scale=384:216:force_original_aspect_ratio=increase,crop=384:216,boxblur=14:3,eq=saturation=1.2:brightness=-0.03', '-q:v', '4', '-f', 'image2', file]);
    if (r.error || r.status !== 0) throw new Error('ffmpeg could not make a backdrop for ' + m.src + '.');
  } });
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input);
  const narration = new Narration(root, config.voice);
  const scenes = [], steps = [], clips = [];
  // Timeline steps the runtime turns into GSAP calls: fromTo, to, set, typed text and dot waves.
  const r3 = t => Number(t.toFixed(3));
  const ft = (t, s, from, to, d = 0.4, e) => steps.push({ k: 'ft', t: r3(t), s, f: from, v: to, d, e });
  const to = (t, s, v, d = 0.4, e) => steps.push({ k: 'to', t: r3(t), s, v, d, e });
  const set = (t, s, v) => steps.push({ k: 'set', t: r3(t), s, v });
  const typed = (t, s, txt, d, extra = {}) => steps.push({ k: 'text', t: r3(t), s, txt, d: r3(Math.max(0.05, d)), a: 0, b: [...txt].length, ...extra });
  const fade = (t, s, d = 0.35) => ft(t, s, { opacity: 0 }, { opacity: 1 }, d);
  const rise = (t, s, y = 30) => ft(t, s, { opacity: 0, y }, { opacity: 1, y: 0 }, 0.5, 'power3.out');
  const pop = (t, s) => ft(t, s, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }, 0.45, 'back.out(1.8)');
  const out = (t, s, d = 0.3) => to(t, s, { opacity: 0 }, d, 'power1.out');
  // Typing speed: about 14 characters a second for short lines, faster for long prompts.
  const typeTime = (txt, max = 2.6) => Math.min(max, Math.max(0.35, [...txt].length / ([...txt].length > 60 ? 70 : 14)));
  const sound = (name, t, v) => narration.sound(name, t, v);
  const typing = (t, d) => { for (let x = 0; x < d - 0.1; x += 0.45) sound('type', t + x, 0.5); };
  const c = config.colors, brand = config.brand;

  // Media becomes its own top-level clip (images as spans, videos as <video>) so scenes keep plain spans only.
  function place(m, id, style, start, dur, cls = 'media') {
    asset(m.src);
    const timing = ' data-start="' + fixed(start) + '" data-duration="' + fixed(dur) + '"';
    if (imageTypes.includes(path.extname(m.src).toLowerCase())) {
      clips.push('<span id="' + id + '" class="clip ' + cls + '" style="' + style + ';background-image:url(\'' + esc(m.src) + '\');background-size:' + m.fit + '"' + timing + ' data-track-index="2"></span>');
    } else {
      const length = probe(asset(m.src)).seconds - (m.start || 0);
      if (length <= 0) throw new Error(m.src + ' is shorter than its start time.');
      clips.push('<video id="' + id + '" class="clip ' + cls + '" src="' + esc(m.src) + '" style="' + style + ';object-fit:' + m.fit + '" data-start="' + fixed(start) + '" data-duration="' + fixed(Math.min(dur, length))
        + '"' + (m.start ? ' data-media-start="' + fixed(m.start) + '"' : '') + ' data-track-index="2" muted playsinline preload="auto"></video>');
    }
    return '#' + id;
  }
  const box = (x, y, w, h) => 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px';
  const orb = (id, size, cls = '') => '<span id="' + id + '" class="orb ' + cls + '"' + (size ? ' style="width:' + size + 'px;height:' + size + 'px"' : '') + '></span>';
  const mark = (id, size) => brand.mark ? (asset(brand.mark), '<span id="' + id + '" class="orb mark" style="width:' + size + 'px;height:' + size + 'px;background-image:url(\'' + esc(brand.mark) + '\')"></span>') : orb(id, size);
  const cursor = id => '<span id="' + id + '" class="cursor"></span>';
  // Where the send button sits: cards keep a 46 px button 22 px from the corner, pills an 56 px one 14 px from the right edge.
  const cardSend = (x, y, w, h) => [x + w - 45, y + h - 45], pillSend = (x, y, w) => [x + w - 42, y + 42];
  const card = (id, x, y, w, h, txt) => '<span id="' + id + '-card" class="box pcard fixed" style="' + box(x, y, w, h) + (txt.length > 200 ? ';font-size:22px' : '') + '"><span class="pc-body"><span id="' + id + '-pt" class="pc-text"></span><span class="caret"></span></span>'
    + '<span class="pc-foot"><i class="pc-ico"></i><i class="pc-plus">+</i>' + send(id + '-send') + '</span></span>';
  const send = (id, cls = '') => '<span id="' + id + '" class="send ' + cls + '"></span>';
  // The cursor glides in from off-frame to (x, y), then clicks.
  function click(id, from, [x, y], arrive, press = arrive + 0.25) {
    ft(arrive - 0.7, '#' + id, { opacity: 1, x: from[0], y: from[1] }, { x, y }, 0.7, 'power3.inOut');
    to(press, '#' + id, { scale: 0.82 }, 0.08, 'power2.out'); to(press + 0.08, '#' + id, { scale: 1 }, 0.12, 'power2.out');
    sound('tick', press, 1.2);
  }
  const chip = (v, id, cls) => '<span id="' + id + '" class="tool ' + cls + '"><span class="ico" style="' + (v.icon ? (asset(v.icon), 'background-image:url(\'' + esc(v.icon) + '\')') : 'background-color:' + (v.color || c.accent)) + '">'
    + (v.icon ? '' : esc([...v.name][0].toUpperCase())) + '</span><span class="nm">' + esc(v.name) + '</span></span>';

  config.scenes.forEach((s, index) => {
    const id = 's' + index, start = narration.t;
    narration.wait(index === 0 ? 0.25 : 0.2);
    // The intro holds each beat long enough to read: the word, the whisper, then the prompt row.
    const pace = s.type === 'intro' ? [0.3, 1.9, 3.4] : [];
    const spoken = s.say.map((line, k) => { if (pace[k]) narration.t = Math.max(narration.t, start + pace[k]); return narration.say(line, { scene: index }); });
    const talkEnd = spoken.length ? spoken.at(-1).end : start + 1.2;
    const a = spoken.length ? spoken[0].start : start + 0.3, b = Math.max(a + 0.8, talkEnd);
    // Beat k of n: the start of line k when there are enough lines, otherwise evenly through the spoken time.
    const beat = (k, n) => spoken.length >= n ? spoken[k].start : a + (b - a) * k / n;
    let base = '', over = '', end = talkEnd + 0.5, cls = s.type;

    if (s.type === 'intro') {
      const [before, letter, after] = /^(.*?)\{(.)\}(.*)$/.exec(s.word)?.slice(1) || [s.word, '', ''];
      const fluid = [0, 1, 2, 3, 4].map(k => '<span id="' + id + '-b' + k + '" class="blob blob' + k + '"></span>').join('');
      base += '<span id="' + id + '-fluid" class="fluid">' + fluid + '</span>'
        + '<span id="' + id + '-word" class="box i-word"><span id="' + id + '-w0">' + esc(before) + '</span>' + (letter ? orb(id + '-orb', 0, 'i-orb') : '') + '<span id="' + id + '-w1">' + esc(after) + '</span></span>';
      if (s.whisper) base += '<span id="' + id + '-whisper" class="box i-whisper">' + esc(s.whisper) + '</span>';
      const hasRow = s.left || s.right || s.prompt;
      if (hasRow) base += '<span id="' + id + '-row" class="box i-row">' + (s.left ? '<span id="' + id + '-l" class="i-side">' + esc(s.left) + '</span>' : '')
        + (s.prompt ? '<span id="' + id + '-card" class="pcard i-card"><span class="pc-body"><span id="' + id + '-pt" class="pc-text"></span><span class="caret"></span></span><span class="pc-foot"><i class="pc-ico"></i><i class="pc-plus">+</i>' + send(id + '-send') + '</span></span>' : '')
        + (s.right ? '<span id="' + id + '-r" class="i-side">' + esc(s.right) + '</span>' : '') + '</span>';
      const n = 1 + (s.whisper ? 1 : 0) + (hasRow ? 1 : 0), t1 = s.whisper ? beat(1, n) : null, t2 = hasRow ? beat(n - 1, n) : null;
      rise(start + 0.05, '#' + id + '-w0, #' + id + '-w1', 24);
      if (letter) ft(start + 0.2, '#' + id + '-orb', { scale: 0 }, { scale: 1 }, 0.6, 'back.out(1.7)');
      const zoomAt = (t1 ?? t2 ?? b) - 0.45;
      if (letter) { to(zoomAt, '#' + id + '-orb', { scale: 42 }, 0.75, 'power3.in'); sound('whoosh', zoomAt + 0.3, 0.8); }
      out(zoomAt + 0.1, '#' + id + '-w0, #' + id + '-w1', 0.25);
      fade(zoomAt + 0.4, '#' + id + '-fluid', 0.5); if (letter) out(zoomAt + 0.75, '#' + id + '-orb', 0.2);
      [0, 1, 2, 3, 4].forEach(k => ft(zoomAt, '#' + id + '-b' + k, { x: 0, y: 0, scale: 1 }, { x: [180, -220, 140, -160, 90][k], y: [-90, 120, 160, -140, 60][k], scale: [1.25, 0.85, 1.15, 1.3, 0.9][k] }, Math.max(1, b + 1 - zoomAt), 'sine.inOut'));
      if (t1) { rise(t1, '#' + id + '-whisper', 16); if (t2) out(t2 - 0.25, '#' + id + '-whisper', 0.25); }
      if (t2) {
        if (s.left) rise(t2, '#' + id + '-l', 16);
        if (s.right) rise(t2 + 0.08, '#' + id + '-r', 16);
        if (s.prompt) {
          ft(t2 + 0.1, '#' + id + '-card', { opacity: 0, width: 80 }, { opacity: 1, width: 640 }, 0.55, 'power3.out');
          const d = typeTime(s.prompt, 2.8);
          typed(t2 + 0.55, '#' + id + '-pt', s.prompt, d); typing(t2 + 0.55, d);
          to(t2 + 0.65 + d, '#' + id + '-send', { scale: 0.85 }, 0.1); to(t2 + 0.75 + d, '#' + id + '-send', { scale: 1 }, 0.15); sound('tick', t2 + 0.7 + d);
          end = Math.max(end, t2 + 1.2 + d);
        }
      }
    }

    if (s.type === 'montage') {
      const n = s.items.length, total = Math.max(n * (s.each || 0.6), spoken.length ? b - start : 0), each = total / n;
      s.items.forEach((m, k) => {
        const t = start + k * each, d = k === n - 1 ? total - k * each + 0.25 : each;
        place({ src: backdrop(m), fit: 'cover' }, id + '-bg' + k, 'z-index:2;' + box(-60, -40, W + 120, H + 80), t, d, 'media back');
        // The front window keeps the media's own shape inside 1320×800, so portrait clips aren't cropped.
        const { width, height } = probe(asset(m.src)), fit = Math.min(1320 / width, 800 / height), w = Math.round(width * fit), h = Math.round(height * fit);
        const front = place(m, id + '-m' + k, 'z-index:2;' + box(Math.round((W - w) / 2), Math.round((H - h) / 2), w, h), t, d, 'media win');
        ft(t, front, { scale: 0.93 }, { scale: 1 }, d, 'power2.out'); ft(t, '#' + id + '-bg' + k, { scale: 1.08 }, { scale: 1.16 }, d, 'none');
        if (k) sound('tick', t, 0.6);
      });
      end = start + total + 0.25;
    }

    if (s.type === 'logo') {
      base += '<span id="' + id + '-glow" class="glow"></span><span class="box lockup"><span id="' + id + '-mk" class="lk-mark">' + mark(id + '-orb', 96) + '</span><span id="' + id + '-name" class="lk-name">' + esc(brand.name) + '</span></span>';
      ft(start, '#' + id + '-glow', { opacity: 0, y: 160 }, { opacity: 1, y: 0 }, 1, 'power2.out');
      pop(start + 0.1, '#' + id + '-mk'); ft(start + 0.35, '#' + id + '-name', { opacity: 0, x: -30 }, { opacity: 1, x: 0 }, 0.5, 'power3.out');
      sound('pop', start + 0.15, 0.7);
      end = Math.max(end, start + 1.8);
    }

    if (s.type === 'prompt') {
      const cols = 48, rows = 27, pitch = 40;
      let seed = 7 + index; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const tones = ['#F4F3F6', '#E2E0E6', '#FFFFFF', '#D9D7DE', '#ECEAEF'];
      base += '<span id="' + id + '-dots" class="dots">' + Array.from({ length: cols * rows }, (_, k) => '<i class="dot" style="left:' + ((k % cols) * pitch + 8) + 'px;top:' + (Math.floor(k / cols) * pitch + 8) + 'px;background:' + tones[Math.floor(rand() * tones.length)] + '"></i>').join('') + '</span>';
      const sendAt = cardSend(560, 380, 800, 250);
      over += card(id, 560, 380, 800, 250, s.prompt) + cursor(id + '-cur');
      fade(start, '#' + id + '-dots', 0.4); rise(start + 0.1, '#' + id + '-card', 20);
      const d = typeTime(s.prompt, 2.4), t = Math.max(start + 0.5, a);
      typed(t, '#' + id + '-pt', s.prompt, d); typing(t, d);
      const press = Math.max(t + d + 0.35, b - 0.9);
      click(id + '-cur', [W + 40, H - 80], sendAt, press - 0.25, press);
      to(press, '#' + id + '-send', { backgroundColor: c.accent }, 0.15);
      const origin = Math.floor((sendAt[1] - 8) / pitch) * cols + Math.floor((sendAt[0] - 8) / pitch);
      steps.push({ k: 'dots', t: r3(press + 0.05), s: '#' + id + '-dots .dot', grid: [rows, cols], from: origin, colors: [c.accent, c.accent2, '#F4C6D4', c.accent, '#FFFFFF'], amount: 0.9 });
      steps.push({ k: 'dots', t: r3(press + 0.45), s: '#' + id + '-dots .dot', grid: [rows, cols], from: origin, colors: [c.mint, '#9FD9C4', c.accent2, '#F4C6D4', c.mint], amount: 0.9 });
      sound('whoosh', press + 0.1);
      out(press + 0.5, '#' + id + '-card', 0.3); out(press + 0.4, '#' + id + '-cur', 0.2);
      const reveal = press + 0.75, hold = Math.max(2.2, b + 0.6 - reveal);
      const m = place(s.media, id + '-m', 'z-index:2;' + box(0, 0, W, H) + ';--r:0px;--R:0px;--bx:' + sendAt[0] + 'px;--by:' + sendAt[1] + 'px', reveal, hold + 0.1, 'media dotmask');
      ft(reveal, m, { '--R': '0px', '--r': '4px' }, { '--R': '2600px', '--r': '30px' }, 1.1, 'power2.in');
      set(reveal + 1.15, m, { webkitMaskImage: 'none', maskImage: 'none' });
      ft(reveal + 1.2, m, { scale: 1, borderRadius: 0 }, { scale: 0.8, borderRadius: 26 }, 0.8, 'power3.inOut');
      end = reveal + hold;
    }

    if (s.type === 'suggest') {
      const n = s.items.length;
      if (s.time) base += '<span class="box sg-time">' + esc(s.time) + '</span>';
      base += '<span id="' + id + '-label" class="box sg-label"><i class="bulb"></i>' + esc(s.label || 'Suggestions') + '</span><span class="box sg-row">'
        + s.items.map((v, k) => (k ? '<i class="sg-div"></i>' : '') + '<span id="' + id + '-i' + k + '" class="sg-item"><span class="sg-t">' + esc(v.title) + '</span>' + (v.sub ? '<span class="sg-s">' + esc(v.sub) + '</span>' : '')
          + (k === s.pick ? '<span id="' + id + '-glow" class="sg-hl"><span class="sg-t">' + esc(v.title) + '</span>' + (v.sub ? '<span class="sg-s">' + esc(v.sub) + '</span>' : '') + '</span>' : '') + '</span>').join('') + '</span>'
        + '<span id="' + id + '-input" class="box sg-input">' + esc(s.placeholder || 'So, what’s next?') + '</span>';
      over += cursor(id + '-cur');
      rise(start + 0.05, '#' + id + '-label', 20);
      s.items.forEach((_, k) => rise(start + 0.15 + k * 0.1, '#' + id + '-i' + k, 26));
      rise(start + 0.3, '#' + id + '-input', 60);
      // Item centres for the cursor: items share the row width, starting at x 140.
      const itemW = (W - 280) / n, target = [140 + itemW * (s.pick + 0.5), 470];
      const arrive = Math.max(start + 1.1, a + (b - a) * 0.45), press = arrive + 0.45;
      click(id + '-cur', [W * 0.55, H + 60], target, arrive, press);
      to(arrive - 0.05, '#' + id + '-i' + s.pick, { backgroundColor: 'rgba(28, 27, 25, .07)' }, 0.25);
      fade(arrive + 0.05, '#' + id + '-glow', 0.4);
      end = Math.max(end, press + 0.9);
      if (s.media) {
        const at = press + 0.35, hold = Math.max(1.8, b + 0.5 - at);
        const m = place(s.media, id + '-m', 'z-index:2;' + box(0, 0, W, H), at, hold, 'media');
        ft(at, m, { opacity: 0, scale: 0.86, borderRadius: 40 }, { opacity: 1, scale: 1, borderRadius: 0 }, 0.6, 'power3.out');
        to(at + 0.6, m, { scale: 1.06 }, hold - 0.6, 'none');
        sound('whoosh', at, 0.6);
        end = at + hold;
      }
    }

    if (s.type === 'canvas') {
      const slots = [[110, 90, 440, 290], [1370, 80, 440, 300], [90, 620, 380, 360], [1420, 610, 420, 320], [640, 40, 400, 240], [980, 800, 420, 250]];
      const np = s.prompts.length, initial = Math.max(1, s.tiles.length - np);
      over += '<span id="' + id + '-pill" class="box pill" style="' + box(610, 498, 700, 84) + '"><span class="pill-text">' + s.prompts.map((_, k) => '<span id="' + id + '-pt' + k + '" class="pt"></span>').join('') + '<span class="caret"></span></span>' + send(id + '-send', 'warm') + '</span>';
      rise(start + 0.1, '#' + id + '-pill', 24);
      const slot = (b + 0.4 - (start + 0.6)) / np;
      const shows = [];
      s.prompts.forEach((p, k) => {
        const t = start + 0.6 + k * slot, d = typeTime(p, Math.min(1.6, slot * 0.5));
        if (k) set(t - 0.01, '#' + id + '-pt' + (k - 1), { display: 'none' });
        typed(t, '#' + id + '-pt' + k, p, d); typing(t, d);
        const press = t + d + 0.2;
        to(press, '#' + id + '-send', { scale: 0.85 }, 0.08); to(press + 0.08, '#' + id + '-send', { scale: 1 }, 0.12); sound('tick', press);
        shows.push(press + 0.15);
      });
      const total = Math.max(b + 0.6, shows.at(-1) + 1.2) - start;
      s.tiles.forEach((m, k) => {
        const [x, y, w, h] = slots[k], appear = k < initial ? start + 0.05 + k * 0.08 : shows[k - initial];
        const el = place(m, id + '-t' + k, 'z-index:2;' + box(x, y, w, h), start, total, 'media tile');
        pop(appear, el); if (k >= initial) sound('pop', appear, 0.7);
        ft(start, el, { x: 0, y: 0 }, { x: (k % 2 ? -1 : 1) * (30 + k * 6), y: (k % 3 - 1) * 26 }, total, 'sine.inOut');
      });
      end = start + total;
    }

    if (s.type === 'connect') {
      const last = s.tools.length - 1;
      base += '<span id="' + id + '-night" class="night"></span>';
      over += '<span id="' + id + '-pill" class="box pill c-pill" style="' + box(530, 498, 860, 84) + '"><span class="pill-text">' + esc(s.lead) + ' <span id="' + id + '-tool" class="c-tool">'
        + s.tools.map((v, k) => '<span id="' + id + '-ic' + k + '" class="ico c-ic" style="' + (v.icon ? (asset(v.icon), 'background-image:url(\'' + esc(v.icon) + '\')') : 'background-color:' + (v.color || c.accent)) + '">' + (v.icon ? '' : esc([...v.name][0].toUpperCase())) + '</span>').join('')
        + s.tools.map((_, k) => '<span id="' + id + '-tn' + k + '" class="pt"></span>').join('') + '</span><span class="caret"></span></span>' + send(id + '-send') + '</span>'
        + '<span id="' + id + '-pair" class="box c-pair">' + chip(s.app, id + '-app', 'dark') + '<span id="' + id + '-link" class="c-link"></span>' + chip(s.tools[last], id + '-to', 'light') + '</span>' + cursor(id + '-cur');
      rise(start + 0.05, '#' + id + '-pill', 20);
      const slot = (Math.max(b - 0.6, start + 1.4 * s.tools.length) - (start + 0.35)) / s.tools.length;
      s.tools.forEach((v, k) => {
        const t = start + 0.35 + k * slot, d = typeTime(v.name, 0.6);
        if (k) { set(t, '#' + id + '-ic' + (k - 1) + ', #' + id + '-tn' + (k - 1), { display: 'none' }); }
        set(t - 0.01, '#' + id + '-ic' + k, { display: 'inline-flex' }); pop(t, '#' + id + '-ic' + k); typed(t + 0.1, '#' + id + '-tn' + k, v.name, d); typing(t + 0.1, d);
      });
      const press = start + 0.35 + s.tools.length * slot + 0.1;
      click(id + '-cur', [W * 0.7, H + 60], pillSend(530, 498, 860), press - 0.2, press);
      fade(press + 0.1, '#' + id + '-night', 0.45); out(press + 0.05, '#' + id + '-pill, #' + id + '-cur', 0.25);
      pop(press + 0.3, '#' + id + '-app'); fade(press + 0.45, '#' + id + '-link', 0.3); pop(press + 0.55, '#' + id + '-to');
      ft(press + 0.55, '#' + id + '-to', { boxShadow: '0 0 0px rgba(255,255,255,0)' }, { boxShadow: '0 0 60px rgba(255,255,255,.45)' }, 0.6);
      sound('ding', press + 0.55, 0.8);
      end = Math.max(end, press + 1.9);
    }

    if (s.type === 'screen') {
      const dark = s.dark !== false, frame = [240, 125, 1440, 830];
      cls += dark ? ' dark' : '';
      base += '<span class="glow screen-glow"></span>';
      const hold = Math.max(3, b + 0.6 - start);
      const m = place(s.media, id + '-m', 'z-index:2;' + box(...frame), start, hold, 'media win');
      ft(start, m, { opacity: 0, y: 40, scale: 0.97 }, { opacity: 1, y: 0, scale: 1 }, 0.6, 'power3.out');
      let switchAt = a + (b - a) * 0.5;
      if (s.prompt) {
        const sendAt = cardSend(620, 390, 680, 200);
        over += card(id, 620, 390, 680, 200, s.prompt) + cursor(id + '-cur');
        const t = Math.max(start + 0.6, a + 0.1), d = typeTime(s.prompt, 1.8);
        pop(t - 0.3, '#' + id + '-card'); typed(t, '#' + id + '-pt', s.prompt, d); typing(t, d);
        const press = Math.max(t + d + 0.35, a + (b - a) * 0.55);
        click(id + '-cur', [W - 200, H + 60], sendAt, press - 0.25, press);
        to(press, '#' + id + '-send', { backgroundColor: c.accent }, 0.12);
        to(press + 0.25, '#' + id + '-card', { opacity: 0, scale: 0.92, y: 20 }, 0.3, 'power2.in'); out(press + 0.25, '#' + id + '-cur', 0.2);
        switchAt = press + 0.4;
      }
      if (s.after) {
        const m2 = place(s.after, id + '-m2', 'z-index:2;' + box(...frame), switchAt, start + hold - switchAt, 'media win');
        ft(switchAt, m2, { opacity: 0, scale: 1.03 }, { opacity: 1, scale: 1 }, 0.5, 'power2.out'); sound('whoosh', switchAt, 0.6);
      }
      if (s.zoom) {
        const z = s.zoom, at = Math.max(switchAt + 0.7, start + hold - 1.8), targets = m + (s.after ? ', #' + id + '-m2' : '');
        set(at - 0.01, targets, { transformOrigin: (z.x * 100).toFixed(1) + '% ' + (z.y * 100).toFixed(1) + '%' });
        to(at, targets, { scale: z.scale }, Math.min(1.4, start + hold - at), 'power2.inOut');
      }
      end = start + hold;
    }

    if (s.type === 'restyle') {
      const np = s.prompts.length;
      base += '<span id="' + id + '-word" class="box r-word">' + esc(s.word) + '</span>' + ((s.chips || []).length ? '<span id="' + id + '-chips" class="box r-chips">' + s.chips.map(v => '<b>' + esc(v) + '</b>').join('') + '</span>' : '');
      over += '<span id="' + id + '-wipe" class="wipe"></span><span id="' + id + '-pill" class="box pill" style="' + box(150, 700, 860, 84) + '"><span class="pill-text">' + s.prompts.map((_, k) => '<span id="' + id + '-pt' + k + '" class="pt"></span>').join('') + '<span class="caret"></span></span>' + send(id + '-send') + '</span>'
        + '<span id="' + id + '-slider" class="box r-slider"><i id="' + id + '-knob"></i></span>' + cursor(id + '-cur');
      const m = s.media ? place(s.media, id + '-m', 'z-index:2;' + box(1130, 200, 640, 480), start, 60, 'media win r-media') : null;
      const chips = (s.chips || []).length ? ', #' + id + '-chips' : '';
      rise(start + 0.05, '#' + id + '-word', 30); if (chips) fade(start + 0.2, chips.slice(2)); if (m) rise(start + 0.15, m, 30); rise(start + 0.25, '#' + id + '-pill', 20);
      const zoomAt = a + (b - a) * 0.66, slot = (zoomAt - 0.3 - (start + 0.5)) / np, sendXY = pillSend(150, 700, 860);
      s.prompts.forEach((p, k) => {
        const t = start + 0.5 + k * slot, d = typeTime(p, Math.min(1.6, slot * 0.45));
        if (k) set(t - 0.01, '#' + id + '-pt' + (k - 1), { display: 'none' });
        typed(t, '#' + id + '-pt' + k, p, d); typing(t, d);
        const press = t + d + 0.3;
        if (k === 0) click(id + '-cur', [W * 0.6, H + 60], sendXY, press - 0.15, press);
        else { to(press - 0.02, '#' + id + '-cur', { scale: 0.82 }, 0.08); to(press + 0.06, '#' + id + '-cur', { scale: 1 }, 0.12); sound('tick', press, 1.2); }
        ft(press + 0.05, '#' + id + '-wipe', { x: -W * 1.1 }, { x: W * 1.1 }, 0.7, 'power2.inOut'); sound('whoosh', press + 0.1, 0.7);
        set(press + 0.4, '#' + id + ', #' + id + '-over', { attr: { 'data-look': String(k + 1) } });
        if (m) set(press + 0.4, m, { filter: ['grayscale(1) contrast(1.5) brightness(1.15)', 'saturate(1.35) hue-rotate(-12deg)'][k] });
      });
      // Zoom on the word, then drag the hue slider: the word's colour follows the knob.
      out(zoomAt - 0.1, '#' + id + '-pill' + chips, 0.25); if (m) out(zoomAt - 0.1, m, 0.25);
      ft(zoomAt, '#' + id + '-word', { scale: 1, x: 0 }, { scale: 2.1, x: -260 }, 0.8, 'power3.inOut');
      fade(zoomAt + 0.5, '#' + id + '-slider', 0.3);
      const drag = zoomAt + 0.9;
      to(drag - 0.5, '#' + id + '-cur', { x: 1340, y: 548 }, 0.45, 'power2.inOut');
      to(drag, '#' + id + '-cur', { x: 1560 }, 1.1, 'power1.inOut'); to(drag, '#' + id + '-knob', { x: 220 }, 1.1, 'power1.inOut');
      ft(drag, '#' + id + '-word', { color: '#E9FFB0' }, { color: '#1F6B35' }, 1.1, 'power1.inOut'); sound('tick', drag, 0.8);
      end = Math.max(end, drag + 1.5);
      if (m) clips[clips.length - 1] = clips.at(-1).replace(/data-duration="[^"]+"/, 'data-duration="' + fixed(end - start) + '"');
    }

    if (s.type === 'type') {
      const words = s.text.split(' '), first = words[0], rest = s.text;
      base += '<span class="vignette"></span><span id="' + id + '-bar" class="box t-bar"><span class="pill-text"><span id="' + id + '-small" class="pt"></span><span class="caret"></span></span>' + send(id + '-send', 'warm') + '</span>'
        + '<span id="' + id + '-auto" class="box t-auto">' + (s.autocomplete || [first, first + ' a', first + ' it']).map(v => '<i>' + esc(v) + '</i>').join('') + '</span>'
        + [...first.toLowerCase()].slice(-2).map((ch, k) => '<span id="' + id + '-key' + k + '" class="box t-key" style="left:' + (900 + k * 90) + 'px;top:' + (650 + k * 40) + 'px">' + esc(ch) + '</span>').join('')
        + '<span id="' + id + '-big" class="box t-big"><span class="t-line"></span><span class="t-clip"><span class="t-run"><span id="' + id + '-bt" class="t-text"></span><span class="caret"></span></span></span><span class="t-line"></span></span>';
      fade(start + 0.05, '#' + id + '-bar', 0.4);
      const d0 = typeTime(first, 0.6);
      typed(start + 0.3, '#' + id + '-small', first, d0); typing(start + 0.3, d0); fade(start + 0.45, '#' + id + '-auto', 0.3);
      [...first].slice(-2).forEach((_, k) => ft(start + 0.35 + k * 0.18, '#' + id + '-key' + k, { opacity: 0, y: 20 }, { opacity: 1, y: 0 }, 0.25, 'back.out(2)'));
      const bigAt = Math.max(start + 1.2, beat(1, 3)), d1 = Math.min(2, [...rest].length / 13);
      out(bigAt - 0.2, '#' + id + '-bar, #' + id + '-auto, #' + id + ' .t-key', 0.2);
      ft(bigAt, '#' + id + '-big', { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }, 0.5, 'power3.out');
      typed(bigAt, '#' + id + '-bt', rest, d1, { a: [...first].length, scroll: true }); typing(bigAt, d1);
      let tail = bigAt + d1 + 0.6;
      if (s.media) {
        const devAt = Math.max(tail, beat(2, 3)), phone = s.device === 'phone', frame = phone ? [770, 90, 380, 820] : [320, 150, 1280, 720];
        const hold = Math.max(2.2, b + 0.6 - devAt);
        base += '<span id="' + id + '-dev" class="box device ' + s.device + '" style="' + box(frame[0] - 14, frame[1] - 14, frame[2] + 28, frame[3] + 28) + '"></span>';
        out(devAt - 0.2, '#' + id + '-big', 0.25);
        const m = place(s.media, id + '-m', 'z-index:2;' + box(...frame) + ';border-radius:' + (phone ? 44 : 14) + 'px', devAt, hold, 'media');
        ft(devAt, '#' + id + '-dev, ' + m, { opacity: 0, y: 160 }, { opacity: 1, y: 0 }, 0.7, 'power3.out'); sound('whoosh', devAt, 0.6);
        tail = devAt + hold;
      }
      end = Math.max(end, tail);
    }

    if (s.type === 'outro') {
      base += '<span id="' + id + '-glow" class="glow"></span><span id="' + id + '-solo" class="box o-solo">' + mark(id + '-orb', 120) + '</span>'
        + '<span id="' + id + '-lock" class="box lockup"><span class="lk-mark">' + mark(id + '-orb2', 96) + '</span><span class="lk-name">' + esc(brand.name) + '</span></span>'
        + '<span id="' + id + '-tag" class="box o-tag">' + s.tagline.split(' ').map((w, k) => '<span id="' + id + '-tw' + k + '" class="tw">' + esc(w) + '</span>').join(' ') + '</span>';
      ft(start, '#' + id + '-glow', { opacity: 0, y: 160 }, { opacity: 1, y: 0 }, 1, 'power2.out');
      pop(start + 0.1, '#' + id + '-solo'); sound('pop', start + 0.15, 0.7);
      const lockAt = Math.max(start + 1, a), tagAt = Math.max(lockAt + 1.4, beat(1, 2));
      out(lockAt - 0.05, '#' + id + '-solo', 0.2); fade(lockAt, '#' + id + '-lock', 0.4);
      out(tagAt - 0.2, '#' + id + '-lock', 0.25); out(tagAt - 0.2, '#' + id + '-glow', 0.6);
      s.tagline.split(' ').forEach((_, k) => ft(tagAt + k * 0.14, '#' + id + '-tw' + k, { opacity: 0, color: c.lilac }, { opacity: 1, color: c.ink }, 0.6, 'power1.out'));
      end = Math.max(end, tagAt + 0.14 * s.tagline.split(' ').length + 2);
    }

    narration.t = Math.max(end, narration.t);
    scenes.push({ id, type: s.type, cls, start, end: narration.t, base, over });
  });

  const duration = scenes.at(-1).end, spoken = narration.spoken, reveals = [];
  const captions = config.captions ? spoken.map((entry, i) => {
    const cap = caption('cap' + i, entry);
    reveals.push(...cap.reveals);
    return '<div id="cap' + i + '" class="cap clip" data-start="' + fixed(entry.start) + '" data-duration="' + fixed(entry.seconds + 0.3) + '" data-track-index="4">' + cap.html + '</div>';
  }) : [];
  const music = config.music.file ? config.music : config.music.bed ? { file: musicBed(duration), volume: config.music.volume } : {};
  if (narration.pending.length) { synthesize(root, config.voice, narration.pending); return build(input, { write }); }
  const mix = mixdown(narration, duration, { sfx: config.sfx, music });
  const plan = { duration, steps, reveals };
  const timing = s => ' data-start="' + fixed(s.start) + '" data-duration="' + fixed(s.end - s.start) + '"';
  const tokens = {
    ...paints(c), DURATION: fixed(duration), PLAN: JSON.stringify(plan), PAPER: c.paper, INK: c.ink, ACCENT: c.accent, ACCENT2: c.accent2, LILAC: c.lilac, MINT: c.mint, NIGHT: c.night,
    SCENES: scenes.map(s => '    <div id="' + s.id + '" class="scene ' + s.cls + ' clip"' + timing(s) + ' data-track-index="1" data-look="0">' + s.base + '</div>').join('\n'),
    MEDIA: clips.map(x => '    ' + x).join('\n'),
    OVERLAYS: scenes.filter(s => s.over).map(s => '    <div id="' + s.id + '-over" class="over ' + s.cls + ' clip"' + timing(s) + ' data-track-index="3" data-look="0">' + s.over + '</div>').join('\n'),
    CAPTIONS: captions.join('\n'),
    AUDIO: mix ? '<audio id="soundtrack" class="clip" src="' + esc(mix) + '" data-start="0" data-duration="' + fixed(duration) + '" data-track-index="5" data-volume="1" preload="auto"></audio>' : ''
  };
  const html = fs.readFileSync(path.join(root, 'scripts/prompt-anthem.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: W, height: H, scenes: scenes.map(s => ({ type: s.type, start: s.start, end: s.end })), lines: spoken.length, media: clips.length, soundtrack: mix };
  if (!write) return { config, metadata, html };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), html);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built prompt-anthem: ' + duration.toFixed(2) + 's, ' + scenes.length + ' scenes (' + scenes.map(s => s.type).join(' → ') + '), ' + spoken.length + ' voice lines, ' + clips.length + ' media clips.');
  return { config, metadata, html };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    if ((positionals[0] || 'build') !== 'build') throw new Error('Usage: node scripts/build.mjs [build] [--config file.json]');
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
