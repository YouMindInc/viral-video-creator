#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
export const sceneTypes = ['hook', 'title', 'demo', 'grid', 'end'];
export const resultKinds = ['comments', 'complaints', 'compare', 'ads', 'notes'];
const imageTypes = ['.jpg', '.jpeg', '.png', '.webp'], videoTypes = ['.mp4', '.mov', '.m4v', '.webm'], audioTypes = ['.mp3', '.m4a', '.wav', '.aac'];
const W = 1920, H = 1080;

// Platform marks are drawn here (simple circular badges), so the template ships no third-party logo files.
export const platforms = {
  youtube: { name: 'YouTube', color: '#E62117' }, tiktok: { name: 'TikTok', color: '#111111' }, instagram: { name: 'Instagram', color: '#D6307A' },
  x: { name: 'X', color: '#111111' }, threads: { name: 'Threads', color: '#161616' }, reddit: { name: 'Reddit', color: '#FF4500' },
  linkedin: { name: 'LinkedIn', color: '#0A66C2' }, xiaohongshu: { name: '小红书', color: '#FF2442' }, douyin: { name: '抖音', color: '#161823' },
  bilibili: { name: 'B 站', color: '#00A1D6' }
};
// Menu icons for well-known connectors (glyph, colour); anything else shows its first letter.
const connectorMarks = { flomo: ['ƒ', '#30CF79'], readwise: ['<b style="font-family:Georgia,serif">R</b>', '#111111'], gmail: ['<b>M</b>', '#EA4335'], youtube: ['▶', '#FF0000'],
  x: ['𝕏', '#111111'], feishu: ['<b>⟡</b>', '#3370FF'], '金融数据': ['▤', '#555555'] };
// Reference timing (seconds) of each scene type; a scene with another duration stretches its beats to fit.
const refDuration = { hook: 3.3, title: 1.1, grid: 5.5, end: 9.9 };
// Demo beats: typing starts, send is clicked, the query lifts off; the result page runs from `result`.
// The first demo opens the + menu and turns the connector on, so it is twice as long.
const demoBeats = menu => {
  const b = menu ? { length: 10.9, type: 3.3, send: 5.55, fly: 6.02 } : { length: 5.45, type: 0.02, send: 1.42, fly: 1.66 };
  return { ...b, result: b.fly + 0.2 };
};

const defaults = {
  brand: { tag: 'YouMind 新功能' },
  music: { file: '', volume: 1, bed: true },
  home: { greeting: '有什么我可以帮你的？', tabs: ['灵感', '首页'], placeholder: '描述任务或问任何问题', mode: '自动' },
  scenes: []
};

export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
const lines = value => esc(value).replaceAll('\n', '<br>');
// "text with {highlight}" → highlighted span.
const marked = (value, cls) => lines(value).replace(/\{([^{}]+)\}/g, '<span class="' + cls + '">$1</span>');

function text(value, max, label, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(label + ' must be text up to ' + max + ' characters.');
  return value;
}
function list(value, min, max, label) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(label + ' must list ' + min + '–' + max + ' items.');
  return value;
}
function platform(value, label) {
  if (!(value in platforms)) throw new Error(label + ' must be one of ' + Object.keys(platforms).join(', ') + '.');
  return value;
}
// Media: "file" or { src, start }. Videos are allowed only where noted; everything else is a still.
function media(value, label, { video = false } = {}) {
  const m = typeof value === 'string' ? { src: value } : { ...value };
  const ext = path.extname(String(m.src || '')).toLowerCase();
  if (!imageTypes.includes(ext) && !(video && videoTypes.includes(ext))) throw new Error(label + ' must be an image' + (video ? ' or a video' : '') + '.');
  if (m.start !== undefined && (!Number.isFinite(m.start) || m.start < 0)) throw new Error(label + '.start must be seconds into the video.');
  m.video = videoTypes.includes(ext);
  return m;
}
function asset(relative) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative)) throw new Error('Media paths must be relative to templates/feature-launch: ' + relative);
  const resolved = fs.realpathSync(path.resolve(root, relative));
  if (!resolved.startsWith(root + path.sep)) throw new Error('Media path leaves the template folder: ' + relative);
  return resolved;
}
function probeSize(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  const [width, height] = r.stdout.trim().split(',').map(Number);
  if (r.status !== 0 || !width || !height) throw new Error('ffprobe could not read ' + path.basename(file) + '.');
  return { width, height };
}
function probeSeconds(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('ffprobe could not read ' + path.basename(file) + '.');
  return Number(r.stdout.trim());
}

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const c = { ...defaults, ...input, brand: { ...defaults.brand, ...input.brand }, music: { ...defaults.music, ...input.music }, home: { ...defaults.home, ...input.home } };
  text(c.brand.tag, 30, 'brand.tag');
  if (c.music.file && !audioTypes.concat(videoTypes).includes(path.extname(c.music.file).toLowerCase())) throw new Error('music.file must be an audio file.');
  if (!Number.isFinite(c.music.volume) || c.music.volume < 0 || c.music.volume > 2) throw new Error('music.volume must be 0–2.');
  text(c.home.greeting, 30, 'home.greeting'); text(c.home.placeholder, 30, 'home.placeholder'); text(c.home.mode, 8, 'home.mode');
  list(c.home.tabs, 2, 2, 'home.tabs').forEach((v, k) => text(v, 6, 'home.tabs[' + k + ']'));
  list(c.scenes, 1, 20, 'scenes');
  c.scenes = c.scenes.map((s, i) => {
    const where = 'scenes[' + i + '] (' + s?.type + ')';
    if (!s || !sceneTypes.includes(s.type)) throw new Error('scenes[' + i + '].type must be one of ' + sceneTypes.join(', ') + '.');
    const q = { ...s };
    if (s.duration !== undefined && (!Number.isFinite(s.duration) || s.duration < 0.6 || s.duration > 30)) throw new Error(where + '.duration must be 0.6–30 seconds.');
    if (s.type === 'hook') {
      text(s.question, 40, where + '.question'); text(s.title, 16, where + '.title');
      q.cards = list(s.cards, 1, 7, where + '.cards').map((v, k) => ({ media: media(v.media, where + '.cards[' + k + '].media'), platform: platform(v.platform, where + '.cards[' + k + '].platform') }));
    }
    if (s.type === 'title') { text(s.title, 12, where + '.title'); list(s.platforms, 1, 12, where + '.platforms').forEach((v, k) => platform(v, where + '.platforms[' + k + ']')); }
    if (s.type === 'demo') q.demo = normalizeDemo(s, where);
    if (s.type === 'grid') {
      text(s.title, 16, where + '.title');
      list(s.cards, 1, 9, where + '.cards').forEach((v, k) => { list(v.platforms, 1, 2, where + '.cards[' + k + '].platforms').forEach(p => platform(p, where + '.cards[' + k + '].platforms')); text(v.text, 40, where + '.cards[' + k + '].text'); });
    }
    if (s.type === 'end') {
      text(s.icon, 2, where + '.icon'); text(s.title, 8, where + '.title'); text(s.caption, 60, where + '.caption'); text(s.cta, 40, where + '.cta');
      if (s.logo !== undefined) {
        q.logo = { at: 6.85, ...s.logo, mark: media(s.logo?.mark, where + '.logo.mark') };
        text(q.logo.name, 20, where + '.logo.name', true);
        if (!Number.isFinite(q.logo.at) || q.logo.at < 4.2 || q.logo.at > 9.3) throw new Error(where + '.logo.at must be 4.2–9.3 s into the end card (reference timing).');
      }
      list(s.platforms, 1, 12, where + '.platforms').forEach((v, k) => platform(v, where + '.platforms[' + k + ']'));
    }
    return q;
  });
  return c;
}

function normalizeDemo(s, where) {
  text(s.query, 40, where + '.query'); platform(s.platform, where + '.platform');
  const tint = s.tint || ['#F5C4CA', '#F5E2D2'];
  if (!Array.isArray(tint) || tint.length !== 2 || !tint.every(v => /^#[0-9a-f]{6}$/i.test(v))) throw new Error(where + '.tint must be two #RRGGBB colours.');
  list(s.steps, 1, 3, where + '.steps').forEach((v, k) => text(v, 16, where + '.steps[' + k + ']'));
  text(s.elapsed, 10, where + '.elapsed');
  if (s.menu) {
    list(s.menu.items, 4, 4, where + '.menu.items').forEach((v, k) => text(v, 12, where + '.menu.items[' + k + ']'));
    text(s.menu.connector, 8, where + '.menu.connector');
    list(s.menu.connectors, 1, 8, where + '.menu.connectors').forEach((v, k) => text(v, 12, where + '.menu.connectors[' + k + ']'));
    text(s.menu.manage, 10, where + '.menu.manage', true);
  }
  const r = s.result || {};
  if (!resultKinds.includes(r.kind)) throw new Error(where + '.result.kind must be one of ' + resultKinds.join(', ') + '.');
  const at = where + '.result';
  const video = (v, k) => { text(v.title, 60, k + '.title'); text(v.channel, 30, k + '.channel'); if (!Number.isFinite(v.views)) throw new Error(k + '.views must be a number (万次播放).'); return { ...v, media: media(v.media, k + '.media') }; };
  const q = { ...r };
  if (r.kind === 'comments') {
    q.video = video(r.video || {}, at + '.video'); text(r.label, 10, at + '.label');
    q.comments = list(r.comments, 1, 2, at + '.comments').map((c, k) => { const w = at + '.comments[' + k + ']'; text(c.handle, 24, w + '.handle'); text(c.quote, 120, w + '.quote'); text(c.translation, 50, w + '.translation'); if (!Number.isInteger(c.likes)) throw new Error(w + '.likes must be a whole number.'); return c; });
    text(r.note, 40, at + '.note'); text(r.pick, 20, at + '.pick');
    const b = r.brief || {}; text(b.label, 8, at + '.brief.label'); text(b.meta, 16, at + '.brief.meta'); text(b.title, 56, at + '.brief.title'); text(b.summary, 60, at + '.brief.summary');
    list(b.shots, 1, 3, at + '.brief.shots').forEach((v, k) => { text(v.label, 8, at + '.brief.shots[' + k + '].label'); text(v.title, 8, at + '.brief.shots[' + k + '].title'); text(v.text, 34, at + '.brief.shots[' + k + '].text'); });
  }
  if (r.kind === 'complaints') {
    list(r.bubbles, 1, 4, at + '.bubbles').forEach((v, k) => { text(v.quote, 50, at + '.bubbles[' + k + '].quote'); text(v.translation, 20, at + '.bubbles[' + k + '].translation'); text(v.tag, 4, at + '.bubbles[' + k + '].tag'); });
    q.phones = list(r.phones, 1, 3, at + '.phones').map((v, k) => media(v, at + '.phones[' + k + ']'));
    text(r.title, 8, at + '.title'); text(r.meta, 20, at + '.meta');
    list(r.rows, 1, 5, at + '.rows').forEach((v, k) => { text(v.label, 12, at + '.rows[' + k + '].label'); text(v.sub, 10, at + '.rows[' + k + '].sub'); if (!Number.isInteger(v.value) || v.value < 0) throw new Error(at + '.rows[' + k + '].value must be a whole number.'); });
    text(r.conclusion, 40, at + '.conclusion'); text(r.conclusionLabel, 4, at + '.conclusionLabel', true);
  }
  if (r.kind === 'compare') {
    q.videos = list(r.videos, 2, 2, at + '.videos').map((v, k) => video(v, at + '.videos[' + k + ']'));
    for (const side of ['pros', 'cons']) { text(r[side]?.title, 8, at + '.' + side + '.title'); list(r[side]?.items, 1, 4, at + '.' + side + '.items').forEach((v, k) => text(v, 22, at + '.' + side + '.items[' + k + ']')); }
    text(r.footnote, 40, at + '.footnote', true);
  }
  if (r.kind === 'ads') {
    q.ads = list(r.ads, 1, 3, at + '.ads').map((v, k) => { const w = at + '.ads[' + k + ']'; text(v.label, 8, w + '.label'); list(v.regions || [], 0, 2, w + '.regions').forEach(x => text(x, 6, w + '.regions')); text(v.length, 10, w + '.length', true); return { ...v, media: media(v.media, w + '.media', { video: true }) }; });
    q.pick = r.pick ?? 0;
    if (!Number.isInteger(q.pick) || q.pick < 0 || q.pick >= r.ads.length) throw new Error(at + '.pick must be an ad index.');
    text(r.badge, 8, at + '.badge'); text(r.why, 16, at + '.why'); text(r.explanation, 40, at + '.explanation'); text(r.source, 40, at + '.source');
    list(r.points, 1, 2, at + '.points').forEach((v, k) => { text(v.text, 12, at + '.points[' + k + '].text'); text(v.tag, 6, at + '.points[' + k + '].tag'); });
  }
  if (r.kind === 'notes') {
    text(r.label, 10, at + '.label');
    q.notes = list(r.notes, 2, 6, at + '.notes').map((v, k) => { text(v.title, 26, at + '.notes[' + k + '].title'); if (!Number.isInteger(v.likes)) throw new Error(at + '.notes[' + k + '].likes must be a whole number.'); return { ...v, media: media(v.media, at + '.notes[' + k + '].media') }; });
    q.topics = list(r.topics, 1, 4, at + '.topics').map((v, k) => {
      const w = at + '.topics[' + k + ']';
      if (!Number.isInteger(v.note) || v.note < 0 || v.note >= r.notes.length) throw new Error(w + '.note must be a note index.');
      text(v.title, 26, w + '.title'); text(v.text, 44, w + '.text'); text(v.badge, 8, w + '.badge', true);
      return { ...v, media: v.media ? media(v.media, w + '.media') : null };
    });
    text(r.source, 10, at + '.source');
  }
  return { query: s.query, platform: s.platform, tint, steps: s.steps, elapsed: s.elapsed, menu: s.menu || null, result: q };
}

// ---- generated images: platform marks, result-page tints, music bed -------------------------------------------
function still(name, ext, key, write) {
  const relative = 'assets/stills/' + name + '-' + createHash('sha1').update(key).digest('hex').slice(0, 12) + '.' + ext, target = path.join(root, relative);
  if (!fs.existsSync(target)) { fs.mkdirSync(path.dirname(target), { recursive: true }); write(target + '.tmp'); fs.renameSync(target + '.tmp', target); }
  return relative;
}
const svg = (name, body, w = 100, h = 100) => {
  const content = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' + body + '</svg>';
  return still(name, 'svg', content, file => fs.writeFileSync(file, content));
};
const note = (fill = '#fff') => '<path d="M54 25v31a11 11 0 1 1-9-10.8" stroke="' + fill + '" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M54 25c1.5 8 7 13 15 13" stroke="' + fill + '" stroke-width="8" fill="none" stroke-linecap="round"/>';
const marks = {
  youtube: '<rect x="27" y="33" width="46" height="34" rx="10" fill="#fff"/><path d="M45 42v16l13-8z" fill="#E62117"/>',
  tiktok: '<g transform="translate(-2.5 -2)">' + note('#25F4EE') + '</g><g transform="translate(2.5 2)">' + note('#FE2C55') + '</g>' + note(),
  instagram: '<rect x="30" y="30" width="40" height="40" rx="12" stroke="#fff" stroke-width="6" fill="none"/><circle cx="50" cy="50" r="9.5" stroke="#fff" stroke-width="6" fill="none"/><circle cx="62" cy="38" r="3.5" fill="#fff"/>',
  x: '<path d="M33 31h10l24 38H57z" fill="#fff"/><path d="M64 31 37 69" stroke="#fff" stroke-width="4.5"/>',
  threads: '<path d="M61 47c-1-8-6-12-13-12-8 0-13 6-13 15s5 15 14 15c8 0 13-5 13-11 0-5-4-8-10-8-5 0-8 3-8 6s3 5 6 5c6 0 9-5 8-12" stroke="#fff" stroke-width="5.5" fill="none" stroke-linecap="round"/>',
  reddit: '<ellipse cx="50" cy="56" rx="22" ry="15" fill="#fff"/><circle cx="42" cy="54" r="3.6" fill="#FF4500"/><circle cx="58" cy="54" r="3.6" fill="#FF4500"/><path d="M43 62c4 3 10 3 14 0" stroke="#FF4500" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M50 41l3-12 9 2" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="64" cy="31" r="4.5" fill="#fff"/><circle cx="30" cy="48" r="5" fill="#fff"/><circle cx="70" cy="48" r="5" fill="#fff"/>',
  linkedin: '<rect x="31" y="43" width="8" height="25" fill="#fff"/><circle cx="35" cy="34" r="5" fill="#fff"/><path d="M46 68V43h7.5v4c2-3 5-4.5 9-4.5 6 0 8.5 4 8.5 10.5V68h-8V55c0-3.5-1-5.5-4-5.5s-5 2.5-5 6V68z" fill="#fff"/>',
  xiaohongshu: '<text x="50" y="58" text-anchor="middle" font-family="PingFang SC, sans-serif" font-weight="700" font-size="21" fill="#fff">小红书</text>',
  douyin: '<g transform="translate(-2.5 -2)">' + note('#25F4EE') + '</g><g transform="translate(2.5 2)">' + note('#FE2C55') + '</g>' + note(),
  bilibili: '<rect x="28" y="36" width="44" height="33" rx="8" stroke="#fff" stroke-width="6" fill="none"/><path d="M40 30l5 6M60 30l-5 6" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M41 49v5M59 49v5" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'
};
function platformCss() {
  return Object.entries(platforms).map(([id, p]) => '.pf-' + id + "{background-image:url('" + svg('pf-' + id, '<circle cx="50" cy="50" r="50" fill="' + p.color + '"/>' + marks[id]) + "')}").join('\n    ');
}
const blob = (color, cx, cy) => svg('tint', '<defs><radialGradient id="g" cx="' + cx + '" cy="' + cy + '" r="0.55"><stop offset="0" stop-color="' + color + '"/><stop offset="0.5" stop-color="' + color + '" stop-opacity=".55"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" fill="url(#g)"/>');

function musicBed(duration) {
  const bar = 2.73, chords = [[261.63, 329.63, 392, 493.88], [220, 261.63, 329.63, 392], [174.61, 220, 261.63, 329.63], [196, 246.94, 293.66, 392]];
  const voice = f => `sin(2*PI*${f}*t)+0.5*sin(2*PI*${(f * 2.003).toFixed(3)}*t)`;
  const expr = chords.map((ch, k) => `eq(floor(mod(t\\,${4 * bar})/${bar})\\,${k})*(${ch.map(voice).join('+')})`).join('+');
  const pulse = `(0.55+0.45*pow(sin(PI*mod(t\\,${bar / 8})/${bar / 8})\\,2))`;
  const full = `0.035*${pulse}*pow(sin(PI*mod(t\\,${bar})/${bar})\\,0.4)*(${expr})`;
  return still('bed', 'm4a', full + duration.toFixed(2), file => {
    const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc=${full}|${full}:s=48000:d=${(duration + 0.3).toFixed(2)}`, '-t', duration.toFixed(3),
      '-af', 'lowpass=f=3200,aecho=0.8:0.5:120|240:0.2|0.12,afade=t=in:d=0.6,afade=t=out:st=' + Math.max(0, duration - 1.5).toFixed(2) + ':d=1.5', '-c:a', 'aac', '-b:a', '160k', '-f', 'mp4', file], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error('ffmpeg could not generate the music bed. ' + r.stderr);
  });
}

// Rough text width (em) for one line: CJK and full-width marks are 1em, Latin about half.
const emWidth = value => [...value].reduce((sum, ch) => sum + (/[⺀-鿿＀-￯　-〿]/.test(ch) ? 1 : /\s/.test(ch) ? 0.28 : /[A-Z0-9]/.test(ch) ? 0.64 : 0.54), 0);
const sineInOut = p => -(Math.cos(Math.PI * p) - 1) / 2;

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input);
  const steps = [], clips = [], scenes = [];
  const r3 = t => Number(t.toFixed(3));
  const ft = (t, s, from, to, d = 0.4, e) => steps.push({ k: 'ft', t: r3(t), s, f: from, v: to, d, e });
  const to = (t, s, v, d = 0.4, e) => steps.push({ k: 'to', t: r3(t), s, v, d, e });
  const set = (t, s, v) => steps.push({ k: 'set', t: r3(t), s, v });
  const typed = (t, s, txt, d) => steps.push({ k: 'text', t: r3(t), s, txt, d: r3(Math.max(0.05, d)) });
  const count = (t, s, from, value, d, dec = 0, suffix = '') => steps.push({ k: 'count', t: r3(t), s, a: from, b: value, d, dec, suffix });
  const fade = (t, s, d = 0.3) => ft(t, s, { opacity: 0 }, { opacity: 1 }, d, 'power1.out');
  const rise = (t, s, y = 24, d = 0.45) => ft(t, s, { opacity: 0, y }, { opacity: 1, y: 0 }, d, 'power3.out');
  const pop = (t, s, from = 0.6, d = 0.4) => ft(t, s, { opacity: 0, scale: from }, { opacity: 1, scale: 1 }, d, 'back.out(1.7)');
  const out = (t, s, d = 0.25) => to(t, s, { opacity: 0 }, d, 'power1.in');
  const box = (x, y, w, h) => 'left:' + fixed(x) + 'px;top:' + fixed(y) + 'px;width:' + fixed(w) + 'px;height:' + fixed(h) + 'px';
  const pf = (id, size, extra = '') => '<span class="pf pf-' + id + '" style="width:' + size + 'px;height:' + size + 'px;' + extra + '"></span>';
  const img = (m, cls, style) => { asset(m.src); return '<span class="' + cls + '" style="' + style + ";background-image:url('" + esc(m.src) + "')\"></span>"; };
  const cursor = id => '<span id="' + id + '" class="cursor"></span>';
  // The cursor glides to a screen point and clicks.
  function click(id, from, [x, y], arrive, press = arrive + 0.1, travel = 0.5) {
    ft(arrive - travel, '#' + id, { opacity: 1, x: from[0], y: from[1] }, { x, y }, travel, 'power2.inOut');
    if (press !== null) { to(press, '#' + id, { scale: 0.85 }, 0.07, 'power2.out'); to(press + 0.07, '#' + id, { scale: 1 }, 0.12, 'power2.out'); }
  }
  // Videos sit on top of their scene as their own clip; "units" carry them along by sharing every transform.
  function video(m, id, frame, origin, start, dur) {
    const length = probeSeconds(asset(m.src)) - (m.start || 0);
    clips.push('<video id="' + id + '" class="clip vid" src="' + esc(m.src) + '" style="' + box(...frame) + ';transform-origin:' + fixed(origin[0] - frame[0]) + 'px ' + fixed(origin[1] - frame[1]) + 'px" data-start="' + fixed(start)
      + '" data-duration="' + fixed(Math.min(dur, length)) + '"' + (m.start ? ' data-media-start="' + fixed(m.start) + '"' : '') + ' data-track-index="2" muted playsinline preload="auto"></video>');
    return '#' + id;
  }

  let t0 = 0;
  config.scenes.forEach((s, index) => {
    const id = 's' + index, start = t0;
    const ref = s.type === 'demo' ? demoBeats(s.demo.menu).length : refDuration[s.type];
    const dur = s.duration ?? ref, k = dur / ref, at = off => start + off * k;
    let base = '', over = '', cls = s.type, style = '';

    if (s.type === 'hook') {
      const n = s.cards.length, cw = 235, gap = 22.5, left = (W - (n * cw + (n - 1) * gap)) / 2;
      base += '<span id="' + id + '-q" class="box hk-q">' + esc(s.question) + '</span><span id="' + id + '-t" class="box hk-t hv">' + esc(s.title) + '</span>';
      s.cards.forEach((c, j) => {
        base += '<span id="' + id + '-c' + j + '" class="box hk-card" style="' + box(left + j * (cw + gap), 548, cw, 313) + '">' + img(c.media, 'fill', '') + pf(c.platform, 50, 'position:absolute;left:12px;bottom:11px;box-shadow:0 0 0 3px #fff') + '</span>';
        ft(at(1.15 + j * 0.14), '#' + id + '-c' + j, { opacity: 0, y: 26, scale: 0.96 }, { opacity: 1, y: 0, scale: 1 }, 0.42, 'power3.out');
      });
      rise(at(0.22), '#' + id + '-q', 10, 0.35); rise(at(0.48), '#' + id + '-t', 22, 0.4);
    }

    if (s.type === 'title') {
      base += pill(id, config.brand.tag, true, 310) + '<span id="' + id + '-t" class="box tt-t hv">' + esc(s.title) + '</span><span class="box icons" style="top:712px;height:60px;gap:20px">'
        + s.platforms.map((p, j) => pf(p, 60, '').replace('class="pf', 'id="' + id + '-i' + j + '" class="pf')).join('') + '</span>';
      fade(at(0), '#' + id + '-pill', 0.15);
      ft(at(0.1), '#' + id + '-t', { opacity: 0.35, y: 30 }, { opacity: 1, y: 0 }, 0.35, 'power3.out');
      s.platforms.forEach((_, j) => pop(at(0.28 + j * 0.05), '#' + id + '-i' + j, 0, 0.3));
    }

    if (s.type === 'demo') {
      const d = s.demo, menu = d.menu, h = config.home;
      // Home screen in its own coordinates (scale 1 = the first frame of the reference); the camera moves it.
      const cam = menu
        ? [[0, 246, 420, 1428], [0.3, 236, 415, 1448], [0.8, 225, 405, 1470], [1.0, 300, 255, 1365], [1.2, 375, 75, 1245], [1.5, 384, 75, 1236], [1.8, 120, 15, 1470], [2.4, 105, 15, 1478], [2.7, 150, 315, 1560], [3.0, 165, 390, 1575], [3.6, 150, 395, 1595], [4.2, 141, 390, 1602], [5.0, 90, 384, 1644], [5.8, 84, 381, 1650], [6.2, 60, 372, 1680]]
        : [[0, 150, 399, 1575], [0.85, 84, 384, 1632], [1.55, 45, 384, 1659], [1.95, 20, 375, 1690]];
      const state = ([, x, y, w]) => { const sc = w / 1448; return { scale: sc, x: x - 236 * sc, y: y - 415 * sc }; };
      const camAt = off => {
        const j = cam.findIndex(c => c[0] >= off);
        if (j <= 0) return state(cam[j === 0 ? 0 : cam.length - 1]);
        const a = state(cam[j - 1]), b = state(cam[j]), p = sineInOut((off - cam[j - 1][0]) / (cam[j][0] - cam[j - 1][0]));
        return { scale: a.scale + (b.scale - a.scale) * p, x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p };
      };
      const screen = (off, [bx, by]) => { const c = camAt(off); return [bx * c.scale + c.x, by * c.scale + c.y]; };
      set(at(0), '#' + id + '-stage', state(cam[0]));
      cam.slice(1).forEach((c, j) => to(at(cam[j][0]), '#' + id + '-stage', state(c), (c[0] - cam[j][0]) * k, 'sine.inOut'));

      base += '<span id="' + id + '-home" class="box home"><span id="' + id + '-stage" class="stage">'
        + '<span class="box h-greet">' + esc(h.greeting) + '</span>'
        + '<span class="box h-tabs"><span class="h-tab"><i class="ic ic-spark"></i>' + esc(h.tabs[0]) + '</span><span class="h-tab on"><i class="ic ic-home"></i>' + esc(h.tabs[1]) + '</span></span>'
        + '<span class="box h-input"><span id="' + id + '-ph" class="h-ph">' + esc(h.placeholder) + '</span><span class="h-typed"><span id="' + id + '-typed"></span><i id="' + id + '-caret" class="caret"></i></span>'
        + '<i class="h-btn ic-plus" style="left:32px"></i><i class="h-btn ic-cube" style="left:113px"></i><span class="h-mode">' + esc(h.mode) + '<i class="ic ic-down"></i></span><i class="h-mic"></i>'
        + '<span id="' + id + '-send" class="h-send"><i id="' + id + '-send-on" class="h-send-on"></i></span></span>';
      if (menu) {
        base += '<span id="' + id + '-menu" class="box mn" style="' + box(270, 646, 449, 319) + '">'
          + ['ic-clip', 'ic-box', 'ic-globe', 'ic-plug'].map((icon, j) => '<span class="mn-row' + (j === 3 ? ' hot' : '') + '" style="top:' + [17, 81, 168, 255][j] + 'px"><i class="ic ' + icon + '"></i>' + esc(menu.items[j])
            + (j === 2 ? '<i class="tg" style="right:24px"><i class="tg-on" style="opacity:1"></i><i class="tg-k" style="left:28px"></i></i>' : j === 0 ? '' : '<i class="ic ic-right"></i>') + '</span>').join('')
          + '<i class="mn-div" style="top:146px"></i><i class="mn-div" style="top:233px"></i></span>'
          + '<span id="' + id + '-sub" class="box mn sub" style="' + box(727, 891, 562, 160 + menu.connectors.length * 72.6 + (menu.manage ? 90 : 0)) + '">'
          + '<span class="mn-row head" style="top:14px"><i class="sq">' + esc([...menu.connector][0]) + '</i>' + esc(menu.connector) + '<i class="ic ic-help"></i><i class="tg" style="right:25px"><i id="' + id + '-tg-on" class="tg-on"></i><i id="' + id + '-tgk" class="tg-k"></i></i></span><i class="mn-div" style="top:94px"></i>'
          + menu.connectors.map((v, j) => { const [glyph, color] = connectorMarks[v.toLowerCase()] || [esc([...v][0]), '#6A6A6A'];
            return '<span class="mn-row item" style="top:' + fixed(106 + j * 72.6) + 'px"><i class="sq lt" style="color:' + color + '">' + glyph + '</i>' + esc(v) + '</span>'; }).join('')
          + (menu.manage ? '<i class="mn-div" style="top:' + fixed(118 + menu.connectors.length * 72.6) + 'px"></i><span class="mn-row item" style="top:' + fixed(130 + menu.connectors.length * 72.6) + 'px"><i class="ic ic-gear"></i>' + esc(menu.manage) + '</span>' : '')
          + '</span>';
      }
      base += '</span></span>';
      over += cursor(id + '-cur');

      // Beats (seconds from the scene start, reference timing).
      const b = demoBeats(menu);
      const typeEnd = b.type + (menu ? Math.min(1.8, [...d.query].length * 0.088) : Math.min(0.78, [...d.query].length * 0.032));
      if (menu) {
        const plus = screen(0.65, [300, 605]);
        click(id + '-cur', [1575, 965], plus, at(0.65), at(0.72), 0.5 * k);
        ft(at(0.74), '#' + id + '-menu', { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }, 0.16, 'power2.out');
        click(id + '-cur', plus, screen(1.4, [655, 925]), at(1.4), null, 0.45 * k);
        ft(at(1.45), '#' + id + '-sub', { opacity: 0, x: -14 }, { opacity: 1, x: 0 }, 0.2, 'power2.out');
        click(id + '-cur', screen(1.4, [655, 925]), screen(1.9, [1235, 945]), at(1.9), at(1.95), 0.45 * k);
        to(at(1.97), '#' + id + '-tg-on', { opacity: 1 }, 0.18); to(at(1.97), '#' + id + '-tgk', { x: 25 }, 0.22, 'power2.out');
        out(at(2.9), '#' + id + '-menu, #' + id + '-sub', 0.2);
        click(id + '-cur', screen(1.9, [1235, 945]), screen(3.1, [760, 470]), at(3.1), null, 0.5 * k);
        to(at(3.25), '#' + id + '-cur', { x: 1730, y: 860 }, 0.45 * k, 'power2.inOut');
      } else {
        set(at(0), '#' + id + '-cur', { opacity: 1, x: 1760, y: 850 });
      }
      set(at(0), '#' + id + '-caret', { opacity: 0 }); set(at(b.type - (menu ? 0.05 : 0)), '#' + id + '-caret', { opacity: 1 });
      set(at(b.type), '#' + id + '-ph', { opacity: 0 });
      typed(at(b.type), '#' + id + '-typed', d.query, (typeEnd - b.type) * k);
      set(at(b.type + 0.05), '#' + id + '-send-on', { opacity: 1 });
      click(id + '-cur', [1730, 860], screen(b.send, [1619, 605]), at(b.send), at(b.send + 0.05), 0.35 * k);

      // The query lifts out of the input into the pill at the top; the home screen gives way to the result page.
      const R = b.result;
      const c = camAt(b.fly), qw = emWidth(d.query) * 32;
      const tints = '<span class="tint" style="background-image:url(\'' + blob(d.tint[0], '0.9', '0.12') + '\')"></span><span class="tint" style="background-image:url(\'' + blob(d.tint[1], '0.05', '0.95') + '\')"></span>';
      const flyFrom = { x: 268 * c.scale + c.x - (960 - qw / 2), y: 467 * c.scale + c.y - 84, scale: 31 * c.scale / 32 };
      set(at(b.fly), '#' + id + '-typed, #' + id + '-caret', { opacity: 0 }); set(at(b.fly), '#' + id + '-ph', { opacity: 1 }); set(at(b.fly), '#' + id + '-send-on', { opacity: 0 });
      out(at(b.fly + 0.05), '#' + id + '-cur', 0.15);
      set(at(b.fly), '#' + id + '-res', { opacity: 1 });
      to(at(b.fly + 0.26), '#' + id + '-home', { opacity: 0 }, 0.16, 'power1.in');
      fade(at(b.fly + 0.24), '#' + id + '-rbg', 0.2);

      let res = '<span class="box qrow"><span id="' + id + '-qp" class="qpill"><span id="' + id + '-qt" class="qtext">' + esc(d.query) + '</span></span></span>';
      ft(at(b.fly), '#' + id + '-qt', { ...flyFrom, transformOrigin: '0% 50%' }, { x: 0, y: 0, scale: 1 }, 0.34, 'power3.inOut');
      ft(at(b.fly + 0.3), '#' + id + '-qp', { backgroundColor: 'rgba(236,235,232,0)' }, { backgroundColor: 'rgba(236,235,232,1)' }, 0.25);

      // Steps run one by one, each with a spinner that turns into a check; then the run summary replaces them.
      res += '<span id="' + id + '-steps" class="box steps">' + pf(d.platform, 46, '') + d.steps.map((v, j) => (j ? '<i class="sep"></i>' : '')
        + '<span id="' + id + '-st' + j + '" class="step"><i class="spin" id="' + id + '-sp' + j + '"></i><i class="ok" id="' + id + '-ok' + j + '"></i>' + esc(v) + '</span>').join('') + '</span>'
        + '<span id="' + id + '-done" class="box done"><i class="ic ic-checked"></i>运行完成 ' + esc(d.elapsed) + ' ›</span>';
      const stepGap = 0.27;
      fade(at(R), '#' + id + '-steps', 0.15);
      d.steps.forEach((_, j) => {
        const st = R + 0.08 + j * stepGap;
        ft(at(st), '#' + id + '-st' + j, { opacity: 0, x: -10 }, { opacity: 1, x: 0 }, 0.2, 'power2.out');
        to(at(st), '#' + id + '-sp' + j, { rotation: 540 }, 0.3 * k, 'none');
        set(at(st + 0.22), '#' + id + '-sp' + j, { opacity: 0 }); pop(at(st + 0.22), '#' + id + '-ok' + j, 0.4, 0.2);
      });
      const resultAt = R + 0.08 + d.steps.length * stepGap;
      out(at(resultAt + 0.25), '#' + id + '-steps', 0.2); fade(at(resultAt + 0.3), '#' + id + '-done', 0.25);

      res += result(d.result, id, off => at(R + off), k);
      // The result page sits above the home screen and stays hidden until the query lifts off.
      base += '<span id="' + id + '-res" class="box res" style="opacity:0"><span id="' + id + '-rbg" class="rbg">' + tints + '</span>' + res + '</span>';
      over += overlayFor(d.result, id);
    }

    if (s.type === 'grid') {
      base += '<span id="' + id + '-t" class="box gd-t hv">' + esc(s.title) + '</span>';
      s.cards.forEach((c, j) => {
        const x = [107, 680, 1253][j % 3], y = [266, 492, 717][Math.floor(j / 3)];
        base += '<span id="' + id + '-c' + j + '" class="box gd-card" style="' + box(x, y, 548, 198) + '"><span class="gd-tags">'
          + c.platforms.map(p => '<span class="gd-tag">' + pf(p, 34, '') + esc(platforms[p].name) + '</span>').join('') + '</span><span class="gd-text hv">' + lines(c.text) + '</span></span>';
        ft(at(0.42 + j * 0.142), '#' + id + '-c' + j, { opacity: 0, y: 20, scale: 0.97 }, { opacity: 1, y: 0, scale: 1 }, 0.4, 'power3.out');
      });
      rise(at(0.18), '#' + id + '-t', 18, 0.35);
    }

    if (s.type === 'end') {
      base += pill(id, config.brand.tag, false, 212)
        + '<span id="' + id + '-row" class="box en-row"><span class="en-icon hv">' + esc(s.icon) + '</span><span class="en-title hv">' + esc(s.title) + '</span>'
        + '<span id="' + id + '-tg" class="en-tg"><i id="' + id + '-tg-on" class="en-tg-on"></i><i id="' + id + '-knob" class="en-knob"></i></span></span>'
        + '<span id="' + id + '-icons" class="box icons" style="top:640px;height:84px;gap:26px">' + s.platforms.map((p, j) => pf(p, 84, '').replace('class="pf', 'id="' + id + '-i' + j + '" class="pf')).join('') + '</span>'
        + '<span id="' + id + '-cap" class="box en-cap">' + esc(s.caption) + '</span><span id="' + id + '-cta" class="box en-cta hv">' + esc(s.cta) + '</span>';
      if (s.logo) {
        // Closing logo: the card clears and the brand mark (plus optional name) settles in the centre.
        const { width, height } = probeSize(asset(s.logo.mark.src)), L = s.logo.at;
        base += '<span class="box en-logo">' + img(s.logo.mark, 'en-mark', 'width:' + Math.round(120 * width / height) + 'px').replace('class="en-mark"', 'id="' + id + '-mark" class="en-mark"')
          + (s.logo.name ? '<span id="' + id + '-name" class="en-name">' + esc(s.logo.name) + '</span>' : '') + '</span>';
        out(at(L - 0.15), '#' + id + '-cur', 0.2);
        to(at(L), '#' + id + '-pill, #' + id + '-row, #' + id + '-icons, #' + id + '-cap, #' + id + '-cta', { opacity: 0, scale: 0.96 }, 0.35, 'power2.in');
        pop(at(L + 0.3), '#' + id + '-mark', 0.6, 0.5);
        if (s.logo.name) ft(at(L + 0.45), '#' + id + '-name', { opacity: 0, x: -24 }, { opacity: 1, x: 0 }, 0.45, 'power3.out');
      }
      over += cursor(id + '-cur');
      fade(at(0.12), '#' + id + '-pill', 0.25); ft(at(0.15), '#' + id + '-row', { opacity: 0.25, y: 18 }, { opacity: 1, y: 0 }, 0.35, 'power3.out');
      click(id + '-cur', [1640, 1000], [1300, 505], at(1.95), at(2.0), 0.6 * k);
      to(at(2.02), '#' + id + '-tg-on', { opacity: 1 }, 0.35, 'power1.inOut'); to(at(2.02), '#' + id + '-knob', { x: 96 }, 0.38, 'power2.inOut');
      to(at(2.4), '#' + id + '-cur', { x: 1580, y: 580 }, 0.7 * k, 'power2.inOut');
      s.platforms.forEach((_, j) => pop(at(2.5 + j * 0.068), '#' + id + '-i' + j, 0, 0.32));
      rise(at(3.3), '#' + id + '-cap', 12, 0.4); rise(at(3.75), '#' + id + '-cta', 12, 0.4);
    }

    scenes.push({ id, cls, start, end: start + dur, base, over, style });
    t0 = start + dur;
  });

  function pill(id, label, dark, top) {
    return '<span class="box row-c" style="top:' + top + 'px"><span id="' + id + '-pill" class="tagpill' + (dark ? ' dark' : '') + '"><i></i>' + esc(label) + '</span></span>';
  }

  // ---- result layouts ---------------------------------------------------------------------------------------
  function result(r, id, T, k) {
    let html = '';
    if (r.kind === 'comments') {
      const v = r.video;
      // Video card: pops in the middle, counts its views, then slides off to the left as the comments come in.
      html += '<span id="' + id + '-vc" class="box card vcard" style="' + box(466, 225, 839, 675) + '">' + img(v.media, 'vthumb', 'height:473px') + '<i class="yt-play"></i>'
        + '<span class="vtitle">' + esc(v.title) + '</span><span class="vmeta">' + pf('youtube', 36, '') + '<span class="ch">' + esc(v.channel) + '</span><b>·</b><span id="' + id + '-views" class="views">0.0</span> 万次播放</span></span>';
      pop(T(0.55), '#' + id + '-vc', 0.92, 0.4);
      count(T(0.5), '#' + id + '-views', 0, v.views, 0.8, 1);
      to(T(1.0), '#' + id + '-vc', { x: -712, y: -1, scale: 0.91 }, 0.8 * k, 'power3.inOut');
      set(T(0), '#' + id + '-vc', { transformOrigin: '0% 0%' });
      html += '<span id="' + id + '-ch" class="box c-head"><i class="ic ic-chat"></i>' + esc(r.label) + '</span>';
      fade(T(1.15), '#' + id + '-ch', 0.25);
      r.comments.forEach((c, j) => {
        const y = [257, 537][j];
        html += '<span id="' + id + '-cm' + j + '" class="box card cm" style="' + box(598, y, 1017, 251) + '"><i class="av" style="background:' + (c.color || ['#F57C1F', '#2E8CEE'][j]) + '">' + esc((c.avatar || c.handle.replace('@', '')[0]).toUpperCase()) + '</i>'
          + '<span class="handle">' + esc(c.handle) + '</span><span class="likes"><i class="ic ic-heart"></i><span id="' + id + '-lk' + j + '">0</span> 赞</span>'
          + '<span class="quote">' + marked(c.quote, 'hl') + '</span><span class="trans">' + esc(c.translation) + '</span></span>';
        ft(T(1.2 + j * 0.3), '#' + id + '-cm' + j, { opacity: 0, x: 70 }, { opacity: 1, x: 0 }, 0.4, 'power3.out');
        count(T(1.25 + j * 0.3), '#' + id + '-lk' + j, Math.round(c.likes * 0.5), c.likes, 0.5);
        ft(T(1.8 + j * 0.3), '#' + id + '-cm' + j + ' .hl', { backgroundColor: 'rgba(255,228,92,0)' }, { backgroundColor: 'rgba(255,228,92,1)' }, 0.25);
      });
      html += '<span id="' + id + '-note" class="box cm-note">' + esc(r.note) + '</span>';
      rise(T(1.65), '#' + id + '-note', 14, 0.35);
      html += '<span class="box row-c" style="top:955px;justify-content:flex-start;padding-left:594px"><span id="' + id + '-pick" class="pick"><i class="ic ic-spark-w"></i>' + esc(r.pick) + '</span></span>';
      pop(T(2.1), '#' + id + '-pick', 0.5, 0.35); to(T(2.4), '#' + id + '-pick', { scale: 1.22 }, 0.25, 'power2.out');
      // Everything folds into the brief card, which then types its title and lays out the shots.
      const b = r.brief, m = T(2.6);
      out(m, '#' + id + '-vc, #' + id + '-ch, #' + id + '-cm0, #' + id + '-cm1, #' + id + '-note', 0.2); out(m + 0.05, '#' + id + '-pick', 0.15);
      html += '<span id="' + id + '-bf" class="box card brief" style="' + box(153, 220, 1613, 604) + '"><span id="' + id + '-bl" class="bf-head"><span class="bf-chip"><i class="ic ic-spark-p"></i>' + esc(b.label) + '</span>' + esc(b.meta) + '</span>'
        + '<span id="' + id + '-bt" class="bf-title hv">' + [...b.title].map(ch => '<span class="ch">' + esc(ch) + '</span>').join('') + '</span><span id="' + id + '-bs" class="bf-sum">' + esc(b.summary) + '</span>'
        + '<span class="bf-shots">' + b.shots.map((sh, j) => '<span id="' + id + '-sh' + j + '" class="bf-shot"><b>' + esc(sh.label) + '</b><span class="hv">' + esc(sh.title) + '</span><i>' + esc(sh.text) + '</i></span>').join('') + '</span></span>';
      ft(m, '#' + id + '-bf', { opacity: 0, scale: 0.5, y: 140 }, { opacity: 1, scale: 1, y: 0 }, 0.35, 'power3.out');
      fade(m + 0.25, '#' + id + '-bl', 0.25);
      ft(m + 0.3, '#' + id + ' .bf-title .ch', { opacity: 0 }, { opacity: 1, stagger: 0.014 }, 0.1, 'none');
      rise(m + 0.3 + 0.014 * [...b.title].length, '#' + id + '-bs', 8, 0.3);
      b.shots.forEach((_, j) => ft(m + 0.9 + j * 0.2, '#' + id + '-sh' + j, { opacity: 0, x: 30 }, { opacity: 1, x: 0 }, 0.35, 'power3.out'));
    }

    if (r.kind === 'complaints') {
      // Content drifts left and closes in (a slow camera), while the header stays put.
      html += '<span id="' + id + '-cc" class="box cc">';
      const bub = [[92, 228, 405], [527, 259, 405], [104, 404, 419], [543, 452, 405]];
      r.bubbles.forEach((v, j) => {
        const [x, y, w] = bub[j];
        html += '<span id="' + id + '-bb' + j + '" class="box card bub" style="left:' + x + 'px;top:' + y + 'px;width:' + w + 'px"><span class="bq hv">“' + esc(v.quote) + '”</span><span class="bt">' + esc(v.translation) + '</span><i class="btag' + (v.tone === 'dark' ? ' dark' : '') + '">' + esc(v.tag) + '</i></span>';
        pop(T(0.6 + j * 0.17), '#' + id + '-bb' + j, 0.88, 0.35);
      });
      const ph = [[97, 603, 236, 382, -4.3], [348, 607, 208, 371, 0], [572, 603, 234, 382, 4.2]];
      r.phones.forEach((m, j) => {
        const [x, y, w, hh, rot] = ph[j];
        html += '<span id="' + id + '-ph' + j + '" class="box phone sm" style="' + box(x, y, w, hh) + ';transform:rotate(' + rot + 'deg)">' + img(m, 'screen', '') + '</span>';
        ft(T(0.05 + j * 0.15), '#' + id + '-ph' + j, { y: 520, rotation: rot * 3 }, { y: 0, rotation: rot }, 0.7, 'power3.out');
      });
      html += '<span id="' + id + '-pn" class="box card panel" style="' + box(987, 226, 846, 610) + '"><span class="pn-head">' + pf('tiktok', 40, '') + '<b class="hv">' + esc(r.title) + '</b><i>' + esc(r.meta) + '</i></span>';
      const max = Math.max(...r.rows.map(v => v.value), 1);
      r.rows.forEach((v, j) => {
        html += '<span id="' + id + '-rw' + j + '" class="pn-row' + (j ? '' : ' hot') + '" style="top:' + (98 + j * 77) + 'px"><span class="pl hv">' + esc(v.label) + '</span><span class="ps">' + esc(v.sub) + '</span>'
          + '<span class="track"><i id="' + id + '-bar' + j + '" style="width:' + (100 * v.value / max).toFixed(1) + '%"></i></span><span class="pc">至少 <span id="' + id + '-pv' + j + '">0</span> 条</span></span>';
        fade(T(1.38 + j * 0.13), '#' + id + '-rw' + j, 0.25);
        ft(T(1.45 + j * 0.13), '#' + id + '-bar' + j, { scaleX: 0 }, { scaleX: 1 }, 0.5, 'power2.out');
        count(T(1.45 + j * 0.13), '#' + id + '-pv' + j, 0, v.value, 0.5);
      });
      html += '<span id="' + id + '-cl" class="pn-end"><b>' + esc(r.conclusionLabel || '结论') + '</b><span>' + marked(r.conclusion, 'yl') + '</span></span></span></span>';
      ft(T(1.0), '#' + id + '-pn', { opacity: 0, x: 120 }, { opacity: 1, x: 0 }, 0.45, 'power3.out');
      pop(T(2.35), '#' + id + '-cl', 0.9, 0.35);
      set(T(0), '#' + id + '-cc', { x: 360, y: -20, scale: 1.1, transformOrigin: '0% 0%' });
      to(T(0.9), '#' + id + '-cc', { x: 0, y: 0, scale: 1 }, 0.5 * k, 'power2.inOut');
      to(T(1.45), '#' + id + '-cc', { x: -422, y: -30, scale: 1.1 }, 1.25 * k, 'power2.inOut');
      to(T(2.7), '#' + id + '-cc', { x: -520, y: -36, scale: 1.12 }, 0.85 * k, 'none');
    }

    if (r.kind === 'compare') {
      html += '<span id="' + id + '-cg" class="box cc">';
      set(T(0), '#' + id + '-cg', { y: 180 }); to(T(0.75), '#' + id + '-cg', { y: 0 }, 0.4, 'power3.inOut');
      r.videos.forEach((v, j) => {
        const x = [97, 1003][j];
        html += '<span id="' + id + '-bv' + j + '" class="box card bvid" style="' + box(x, 214, 822, 163) + '">' + img(v.media, 'bthumb', '') + '<span class="bvt hv">' + esc(v.title) + '</span><span class="bvm">' + pf('bilibili', 28, '') + '<span>' + esc(v.channel)
          + '</span><b>·</b><span class="hv">约 <span id="' + id + '-bvv' + j + '">0.0</span> 万播放</span></span></span>';
        pop(T(0.05 + j * 0.4), '#' + id + '-bv' + j, 0.92, 0.35); count(T(0.05 + j * 0.4), '#' + id + '-bvv' + j, 0, v.views, 0.6, 1);
      });
      html += '<i id="' + id + '-dv" class="box divider"></i>';
      fade(T(0.6), '#' + id + '-dv', 0.4);
      ['pros', 'cons'].forEach((side, j) => {
        const x = [97, 1003][j];
        html += '<span id="' + id + '-' + side + '" class="box col-h ' + side + '" style="left:' + x + 'px"><i class="ic"></i><span class="hv">' + esc(r[side].title) + '</span></span>';
        fade(T(0.55 + j * 0.15), '#' + id + '-' + side, 0.3);
        r[side].items.forEach((v, i) => {
          html += '<span id="' + id + '-' + side + i + '" class="box card cmp-item ' + side + '" style="' + box(x, 497 + i * 115, 822, 95) + '"><span class="hv">' + esc(v) + '</span></span>';
          ft(T(0.85 + i * 0.4 + j * 0.15), '#' + id + '-' + side + i, { opacity: 0, x: -24 }, { opacity: 1, x: 0 }, 0.35, 'power3.out');
        });
      });
      if (r.footnote) { html += '<span id="' + id + '-fn" class="box foot">' + esc(r.footnote) + '</span>'; fade(T(2.75), '#' + id + '-fn', 0.3); }
      html += '</span>';
    }

    if (r.kind === 'ads') {
      const px = [418, 820, 1222], pick = r.pick;
      r.ads.forEach((a, j) => {
        const frame = [px[j], 247, 280, 561], screenBox = [px[j] + 9, 256, 262, 543], origin = [px[j] + 140, 527.5];
        html += '<span id="' + id + '-ad' + j + '" class="box phone lg" style="' + box(...frame) + '">' + (a.media.video ? '' : img(a.media, 'screen', '')) + '</span>'
          + '<span id="' + id + '-al' + j + '" class="box ad-lab" style="left:' + px[j] + 'px"><b class="hv">' + esc(a.label) + '</b>' + (a.regions || []).map(x => '<i class="hv">' + esc(x) + '</i>').join('')
          + (a.length ? '<em>' + esc(a.length) + '</em>' : '') + '</span>';
        const units = ['#' + id + '-ad' + j];
        if (a.media.video) units.push(video(a.media, id + '-adv' + j, screenBox, origin, T(0), 3.4 * k + 0.3));
        const u = units.join(', '), rot = [-5, 3, 6][j];
        ft(T(0.05 + j * 0.2), u, { y: 560, rotation: rot * 2.5 }, { y: [-14, -28, 30][j], rotation: rot }, 0.55, 'power3.out');
        to(T(0.85), u, { y: 0, rotation: 0 }, 0.35, 'power2.inOut');
        fade(T(0.85 + j * 0.05), '#' + id + '-al' + j, 0.25);
        if (j === pick) {
          to(T(1.8), u, { x: 95 - px[j] + 162.5 - 140, y: 225 - 247 + 326.5 - 280.5, scale: 1.16 }, 0.4, 'power3.inOut');
          to(T(1.8), '#' + id + '-al' + j, { x: 95 - px[j], y: 921 - 846, scale: 1.0 }, 0.4, 'power3.inOut');
        } else to(T(1.75), u + ', #' + id + '-al' + j, { opacity: 0.45 }, 0.25), out(T(2.02), u + ', #' + id + '-al' + j, 0.2);
      });
      html += '<span id="' + id + '-why" class="box why hv">' + esc(r.why) + '</span>';
      ft(T(2.2), '#' + id + '-why', { opacity: 0, color: '#B9B6B2' }, { opacity: 1, color: '#151515' }, 0.4);
      r.points.forEach((v, j) => {
        html += '<span id="' + id + '-pt' + j + '" class="box card point" style="top:' + (357 + j * 162) + 'px"><b>' + esc(v.text) + '</b><i class="arrow">→</i><span class="ptag ' + (j ? 'g' : 'p') + ' hv">' + esc(v.tag) + '</span></span>';
        ft(T(2.35 + j * 0.3), '#' + id + '-pt' + j, { opacity: 0, x: 40 }, { opacity: 1, x: 0 }, 0.35, 'power3.out');
      });
      html += '<span id="' + id + '-ex" class="box explain hv">' + [...r.explanation].map(ch => '<span class="ch">' + esc(ch) + '</span>').join('') + '</span><span id="' + id + '-src" class="box source">' + pf('tiktok', 30, '') + esc(r.source) + '</span>';
      ft(T(2.85), '#' + id + ' .explain .ch', { opacity: 0 }, { opacity: 1, stagger: 0.45 / [...r.explanation].length }, 0.1, 'none');
      fade(T(3.25), '#' + id + '-src', 0.3);
    }

    if (r.kind === 'notes') {
      html += '<span id="' + id + '-nl" class="box n-lab">' + pf('xiaohongshu', 36, '') + '<b class="hv">' + esc(r.label) + '</b></span>';
      fade(T(0.1), '#' + id + '-nl', 0.25);
      const nx = [67, 370, 671, 972, 1273, 1576], tx = [68, 519, 971, 1422];
      const picked = r.topics.map(v => v.note);
      r.notes.forEach((v, j) => {
        html += '<span id="' + id + '-nt' + j + '" class="box card nt" style="' + box(nx[j], 285, 277, 465) + '">' + img(v.media, 'nimg', '') + '<span class="ntt hv">' + esc(v.title) + '</span><span class="nlk"><i class="ic ic-heart-o"></i>' + v.likes + '</span>'
          + (picked.includes(j) ? '<i id="' + id + '-ck' + j + '" class="nck"></i>' : '') + '</span>';
        ft(T(0.15 + j * 0.11), '#' + id + '-nt' + j, { opacity: 0, x: 260 }, { opacity: 1, x: 0 }, 0.5, 'power3.out');
        if (picked.includes(j)) { const p = picked.indexOf(j); set(T(1.5 + p * 0.07), '#' + id + '-nt' + j, { attr: { class: 'box card nt sel' } }); pop(T(1.5 + p * 0.07), '#' + id + '-ck' + j, 0.3, 0.25); }
        else to(T(1.62), '#' + id + '-nt' + j, { opacity: 0.35 }, 0.2);
      });
      const fold = T(1.75);
      r.notes.forEach((_, j) => out(fold + (picked.includes(j) ? 0.15 : 0), '#' + id + '-nt' + j, 0.2));
      out(fold, '#' + id + '-nl', 0.2);
      r.topics.forEach((v, j) => {
        const n = r.notes[v.note], m = v.media || n.media;
        html += '<span id="' + id + '-tp' + j + '" class="box card tp" style="' + box(tx[j], 237, 424, 565) + '">' + img(m, 'timg', '') + '<span id="' + id + '-tt' + j + '" class="ttx"><span class="tti hv">' + esc(v.title) + '</span><span class="tde">' + esc(v.text) + '</span>'
          + '<span class="tft">' + pf('xiaohongshu', 26, '') + esc(r.source) + ' · <i class="ic ic-heart"></i>' + n.likes + '</span></span>' + (v.badge ? '<i id="' + id + '-tb' + j + '" class="tbadge hv">' + esc(v.badge) + '</i>' : '') + '</span>';
        const from = nx[v.note];
        ft(fold + 0.1, '#' + id + '-tp' + j, { opacity: 0, x: from - tx[j] - (424 - 277) / 2, y: 48 - (565 - 465) / 2, scaleX: 277 / 424, scaleY: 465 / 565 }, { opacity: 1, x: 0, y: 0, scaleX: 1, scaleY: 1 }, 0.5, 'power3.inOut');
        fade(fold + 0.5 + j * 0.05, '#' + id + '-tt' + j, 0.3);
        if (v.badge) pop(T(3.1), '#' + id + '-tb' + j, 0.4, 0.3);
      });
    }
    return html;
  }

  function overlayFor(r, id) {
    if (r.kind !== 'ads') return '';
    return '<span id="' + id + '-badge" class="box badge hv" style="left:365px;top:167px">' + esc(r.badge).replace(/^(.{3})/, '$1<br>') + '</span>';
  }

  // Overlay timing for the ads demo: the cursor picks the ad, the badge stamps it.
  config.scenes.forEach((s, index) => {
    if (s.type !== 'demo' || s.demo.result.kind !== 'ads') return;
    const sc = scenes[index], id = sc.id, beats = demoBeats(s.demo.menu), k = (sc.end - sc.start) / beats.length, R = beats.result;
    const T = off => sc.start + (R + off) * k, pick = s.demo.result.pick, px = [418, 820, 1222][pick] + 150;
    to(T(1.0), '#' + id + '-cur', { opacity: 1, x: 1500, y: 1000 }, 0.01);
    to(T(1.05), '#' + id + '-cur', { x: px + 30, y: 610 }, 0.55, 'power2.inOut');
    to(T(1.68), '#' + id + '-cur', { scale: 0.85 }, 0.07); to(T(1.75), '#' + id + '-cur', { scale: 1 }, 0.12);
    to(T(1.85), '#' + id + '-cur', { x: 1300, y: 960 }, 0.5, 'power2.inOut');
    ft(T(2.05), '#' + id + '-badge', { opacity: 0, scale: 0.3, rotation: -40 }, { opacity: 1, scale: 1, rotation: -12 }, 0.35, 'back.out(1.8)');
  });

  const duration = scenes.at(-1).end;
  const music = config.music.file ? (asset(config.music.file), config.music.file) : config.music.bed ? musicBed(duration) : '';
  const timing = s => ' data-start="' + fixed(s.start) + '" data-duration="' + fixed(s.end - s.start) + '"';
  const tokens = {
    DURATION: fixed(duration), PLAN: JSON.stringify({ duration, steps }), PLATFORM_CSS: platformCss(),
    SCENES: scenes.map(s => '    <div id="' + s.id + '" class="scene ' + s.cls + ' clip"' + timing(s) + ' data-track-index="1">' + s.base + '</div>').join('\n'),
    MEDIA: clips.map(x => '    ' + x).join('\n'),
    OVERLAYS: scenes.filter(s => s.over).map(s => '    <div id="' + s.id + '-over" class="over clip"' + timing(s) + ' data-track-index="3">' + s.over + '</div>').join('\n'),
    AUDIO: music ? '<audio id="music" class="clip" src="' + esc(music) + '" data-start="0" data-duration="' + fixed(duration) + '" data-track-index="5" data-volume="' + config.music.volume + '" preload="auto"></audio>' : ''
  };
  const html = fs.readFileSync(path.join(root, 'scripts/feature-launch.html'), 'utf8').replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: W, height: H, scenes: scenes.map(s => ({ type: s.cls.split(' ')[0], start: s.start, end: s.end })), media: clips.length, music };
  if (!write) return { config, metadata, html };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), html);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log('Built feature-launch: ' + duration.toFixed(2) + 's, ' + scenes.length + ' scenes (' + metadata.scenes.map(s => s.type).join(' → ') + '), ' + clips.length + ' video clips.');
  return { config, metadata, html };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { config: { type: 'string' } } });
    if ((positionals[0] || 'build') !== 'build') throw new Error('Usage: node scripts/build.mjs [build] [--config file.json]');
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
