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
export const sceneTypes = ['kicker', 'icon', 'logo', 'island', 'widgets', 'card'];
export const cardKinds = ['snapshot', 'progress'];
export const sounds = ['hit', 'whoosh', 'shimmer', 'none'];
const imageTypes = ['.png', '.jpg', '.jpeg', '.webp', '.svg'], audioTypes = ['.mp3', '.m4a', '.wav', '.aac', '.aiff', '.mp4', '.mov'];
const defaults = {
  brand: { name: 'YouMind', mark: 'assets/brand/youmind-mark.png', icon: 'assets/brand/youmind-app-icon.png' },
  colors: { accent: '#E8285C', accentLight: '#FF5D8A', glow: '#7D1840', green: '#34C759' },
  music: { file: '', volume: 0.9 }, sfx: true, particles: 44,
  weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], scenes: []
};
// Scene lengths measured from the reference post (see BREAKDOWN.md).
const lengths = { kicker: 1.6, icon: 1.5, logo: 1.6, island: 3.8, widgets: 4.8, card: 2.6 };
const devices = ['island', 'widgets', 'card'];
export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const rgb = value => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16)).join(', ');
const hash = value => createHash('sha1').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const decimals = (...values) => Math.max(...values.map(v => (String(v).split('.')[1] || '').length));

// 24×24 line icons; the filled ones carry their own fill.
const glyphs = {
  walk: '<circle cx="13.5" cy="4" r="2" fill="currentColor" stroke="none"/><path d="M10.5 21.5l2-6.5 2.8 2.6v3.9M9.2 12.3l1.6-4.1 3.6.4 2 3.4 2.6.8M12.5 15l-1.7-6.8M10.8 8.2L7.6 9.8 6.8 13"/>',
  flame: '<path fill="currentColor" stroke="none" d="M12 2.2c.7 3.4 5.8 5.9 5.8 11.5a5.8 5.8 0 0 1-11.6 0c0-2.7 1.4-4.6 2.7-5.8.1 1.9 1 3.3 2.5 3.8-.5-3.6.2-6.6.6-9.5z"/><path fill="#FFFFFF" stroke="none" d="M12 12.6c1.5 1.6 2.7 2.7 2.7 4.3a2.7 2.7 0 0 1-5.4 0c0-1.6 1.2-2.8 2.7-4.3z"/>',
  spark: '<path fill="currentColor" stroke="none" d="M11 2.5l2 5.9 5.9 2-5.9 2-2 5.9-2-5.9-5.9-2 5.9-2zM18.6 14.6l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  note: '<path d="M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bolt: '<path fill="currentColor" stroke="none" d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z"/>',
  heart: '<path fill="currentColor" stroke="none" d="M12 21s-7.5-4.6-9.5-9.3C1.2 8.4 3.3 5 6.6 5c2 0 3.4 1.1 4.4 2.5C12 6.1 13.4 5 15.4 5c3.3 0 5.4 3.4 4.1 6.7C19.5 16.4 12 21 12 21z"/>',
  chart: '<path d="M4 20V11M10 20V5M16 20v-6M2 20h20"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
};
export const glyphNames = Object.keys(glyphs);
// Icons are background images (a data-URI SVG in the colour each slot needs), so scenes stay flat inline markup.
const svgUrl = body => "url('data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${body}</svg>`).replaceAll("'", '%27') + "')";
const glyph = (name, color, width = 2.2) => `<span class="glyph" style="background-image:${svgUrl(`viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${glyphs[name].replaceAll('currentColor', color)}`)}"></span>`;
const spark = color => svgUrl(`viewBox="0 0 120 70"><path d="M6 52C26 52 30 16 52 24S78 62 96 34" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/><circle cx="102" cy="30" r="7" fill="none" stroke="${color}" stroke-width="4"/>`);

export function asset(relative) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative)) throw new Error('Paths must be relative to templates/launch-teaser: ' + relative);
  const resolved = fs.realpathSync(path.resolve(root, relative));
  if (!resolved.startsWith(root + path.sep)) throw new Error('Path leaves the template folder: ' + relative);
  return resolved;
}
function imageSize(file) {
  const result = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', file], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error('ffprobe could not read ' + path.basename(file) + '.');
  const { width, height } = JSON.parse(result.stdout).streams[0];
  return { width, height };
}

const text = (value, where, max) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(`${where} must be text up to ${max} characters.`);
  return value;
};
const number = (value, where, min, max) => {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(`${where} must be a number from ${min} to ${max}.`);
  return value;
};
const image = (value, where) => {
  if (typeof value !== 'string' || !imageTypes.includes(path.extname(value).toLowerCase())) throw new Error(where + ' must be an image (.png, .jpg, .webp or .svg).');
  return value;
};
// "brand" is the tinted brand mark, "app" the app icon picture, otherwise a built-in glyph or an image path.
const iconValue = (value, where) => {
  if (value === 'brand' || value === 'app' || value in glyphs) return value;
  if (typeof value === 'string' && imageTypes.includes(path.extname(value).toLowerCase())) return value;
  throw new Error(`${where} must be brand, app, one of ${glyphNames.join(', ')} or an image path.`);
};

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const c = { ...defaults, ...input, brand: { ...defaults.brand, ...input.brand }, colors: { ...defaults.colors, ...input.colors }, music: { ...defaults.music, ...input.music } };
  text(c.brand.name, 'brand.name', 24);
  image(c.brand.mark, 'brand.mark');
  if (c.brand.icon) image(c.brand.icon, 'brand.icon');
  for (const [name, value] of Object.entries(c.colors)) if (!hex(value)) throw new Error('colors.' + name + ' must be #RRGGBB.');
  if (c.music.file && !audioTypes.includes(path.extname(c.music.file).toLowerCase())) throw new Error('music.file must be an audio file, or empty for the built-in ambient pad.');
  number(c.music.volume, 'music.volume', 0, 2);
  if (typeof c.sfx !== 'boolean') throw new Error('sfx must be true or false.');
  if (!Number.isInteger(c.particles) || c.particles < 0 || c.particles > 120) throw new Error('particles must be a whole number from 0 to 120.');
  if (!Array.isArray(c.weekdays) || c.weekdays.length !== 7 || c.weekdays.some(d => typeof d !== 'string' || !d || d.length > 4)) throw new Error('weekdays must be 7 labels of up to 4 characters.');
  if (!Array.isArray(c.scenes) || !c.scenes.length || c.scenes.length > 24) throw new Error('scenes must be a list of 1–24 scenes.');
  c.scenes = c.scenes.map((scene, i) => normalizeScene(scene, i, c));
  return c;
}
function normalizeScene(input, i, config) {
  if (!input || !sceneTypes.includes(input.type)) throw new Error(`scenes[${i}].type must be one of ${sceneTypes.join(', ')}.`);
  const s = { ...input }, where = `scenes[${i}] (${s.type})`;
  s.duration = number(s.duration ?? lengths[s.type], where + '.duration', 0.6, 12);
  if (s.sound !== undefined && !sounds.includes(s.sound)) throw new Error(`${where}.sound must be one of ${sounds.join(', ')}.`);
  if (s.light !== undefined && typeof s.light !== 'boolean') throw new Error(where + '.light must be true or false.');
  const value = (v, label) => {
    if (!v || typeof v !== 'object') throw new Error(`${where}.${label} must be { from, to, ... }.`);
    number(v.from, `${where}.${label}.from`, 0, 1e9); number(v.to, `${where}.${label}.to`, 0, 1e9);
    return v;
  };
  if (s.type === 'kicker') text(s.text, where + '.text', 40);
  if (s.type === 'icon') s.icon = iconValue(s.icon ?? 'brand', where + '.icon');
  if (s.type === 'logo') s.name = text(s.name ?? config.brand.name, where + '.name', 24);
  if (devices.includes(s.type)) text(s.title, where + '.title', 48);
  if (s.type === 'island') {
    if (s.then !== undefined) text(s.then, where + '.then', 48);
    s.thenAt = number(s.thenAt ?? s.duration / 2, where + '.thenAt', 0.6, s.duration - 0.4);
    s.icon = iconValue(s.icon ?? 'brand', where + '.icon');
    value(s.value, 'value');
    s.value = { unit: '', ...s.value };
    if (s.value.unit) text(s.value.unit, where + '.value.unit', 14);
    s.bars = s.bars ?? 22;
    if (!Number.isInteger(s.bars) || s.bars < 8 || s.bars > 36) throw new Error(where + '.bars must be a whole number from 8 to 36.');
  }
  if (s.type === 'widgets') {
    const streak = { icon: 'flame', ...s.streak };
    s.streak = { ...streak, icon: iconValue(streak.icon, where + '.streak.icon'), value: text(streak.value, where + '.streak.value', 14), label: text(streak.label, where + '.streak.label', 22) };
    const p = value(s.progress, 'progress');
    number(p.goal, where + '.progress.goal', 1e-9, 1e9);
    s.progress = { days: 0, ...p };
    if (!Number.isInteger(s.progress.days) || s.progress.days < 0 || s.progress.days > 7) throw new Error(where + '.progress.days must be 0–7.');
    if (s.progress.dayAt !== undefined) {
      number(s.progress.dayAt, where + '.progress.dayAt', 0.3, s.duration);
      if (s.progress.days === 7) throw new Error(where + '.progress.dayAt needs a day left to check (days < 7).');
    }
  }
  if (s.type === 'card') {
    if (!cardKinds.includes(s.kind)) throw new Error(`${where}.kind must be one of ${cardKinds.join(', ')}.`);
    s.icon = iconValue(s.icon ?? (s.kind === 'snapshot' ? 'walk' : 'flame'), where + '.icon');
    if (s.kind === 'snapshot') {
      text(s.name, where + '.name', 16);
      if (s.sub !== undefined) text(s.sub, where + '.sub', 18);
      number(s.from, where + '.from', 0, 1e9); number(s.to, where + '.to', 0, 1e9);
      s.unit = s.unit ?? '';
      if (s.unit) text(s.unit, where + '.unit', 10);
      s.split = number(s.split ?? 0.6, where + '.split', 0, 1);
      s.stats = s.stats ?? [];
      if (!Array.isArray(s.stats) || s.stats.length > 3) throw new Error(where + '.stats must be a list of up to 3 { icon, value, label }.');
      s.stats = s.stats.map((stat, j) => ({ icon: iconValue(stat.icon ?? 'chart', `${where}.stats[${j}].icon`), value: text(String(stat.value ?? ''), `${where}.stats[${j}].value`, 6), label: text(stat.label, `${where}.stats[${j}].label`, 10) }));
    } else {
      s.label = text(s.label ?? 'STREAK', where + '.label', 12);
      if (s.sub !== undefined) text(s.sub, where + '.sub', 16);
      s.days = s.days ?? 0;
      if (!Number.isInteger(s.days) || s.days < 0 || s.days > 7) throw new Error(where + '.days must be 0–7.');
      s.metric = text(s.metric ?? 'PROGRESS', where + '.metric', 12);
      number(s.value, where + '.value', 0, 1e9);
      number(s.goal, where + '.goal', 1e-9, 1e9);
    }
  }
  return s;
}

// Scenes run end to end. The spotlight and particles come on with the first logo and go out for a closing logo.
export function timeline(config) {
  let t = 0;
  const scenes = config.scenes.map((s, i) => { const out = { ...s, index: i, start: t, end: t + s.duration }; t = out.end; return out; });
  const first = scenes.findIndex(s => s.type === 'logo'), last = scenes.length - 1;
  scenes.forEach((s, i) => {
    s.lit = s.light ?? (first >= 0 && i >= first && !(i === last && i !== first && s.type === 'logo'));
    // Device scenes cross-fade into a following device scene, like the reference's continuous camera.
    s.overlap = devices.includes(s.type) && devices.includes(scenes[i + 1]?.type) ? 0.4 : 0;
  });
  return { scenes, duration: t };
}

// A small seeded generator keeps the particle field identical on every build.
function particles(count, duration) {
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const html = [], motion = [];
  for (let k = 0; k < count; k++) {
    const bokeh = rand() < 0.28, size = bokeh ? 14 + rand() * 14 : 4 + rand() * 6;
    const x = rand() * 1060, y = 60 + rand() * 1500, opacity = 0.35 + rand() * 0.6;
    html.push(`<i id="pt-${k}" class="pt${bokeh ? ' bokeh' : ''}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;opacity:${opacity.toFixed(2)}"></i>`);
    motion.push({ dy: Math.round(60 + rand() * 170), dx: Math.round(-30 + rand() * 60), low: Number((0.12 + rand() * 0.3).toFixed(2)), blink: Number((1.2 + rand() * 2).toFixed(2)), delay: Number((rand() * Math.min(2, duration)).toFixed(2)) });
  }
  return { html: html.join(''), motion };
}

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input);
  const mark = imageSize(asset(config.brand.mark)), markRatio = mark.width / mark.height;
  const { scenes, duration } = timeline(config);
  const anims = [], effects = [], html = [];
  const A = (k, s, t, extra = {}) => anims.push({ k, s, t: Number(Math.max(0, t).toFixed(3)), ...extra });
  const icon = (value, color) => {
    if (value === 'brand') return `<span class="mark" style="background:${color}"></span>`;
    if (value in glyphs) return glyph(value, color);
    const file = value === 'app' ? config.brand.icon : value;
    if (!file) throw new Error('A scene uses the app icon but brand.icon is empty.');
    asset(file);
    return `<span class="pic${value === 'app' ? ' app' : ''}" style="background-image:url('${esc(file)}')"></span>`;
  };
  // Headline words reveal one at a time: grey, then white ({braced} words flash the accent first).
  const title = (id, value, t, cls = '') => {
    const words = value.trim().split(/\s+/).map((word, j) => {
      const hl = /\{/.test(word);
      A('word', `#${id}-${j}`, t + j * 0.2, { hl });
      return `<span id="${id}-${j}" class="w">${esc(word.replace(/[{}]/g, ''))}</span>`;
    });
    return `<span class="title${cls ? ' ' + cls : ''}" id="${id}">${words.join(' ')}</span>`;
  };
  const days = id => config.weekdays.map((day, k) =>
    `<span class="day"><span class="dot" id="${id}-${k}"><span class="chk">${glyph('check', '#FFFFFF', 3.2)}</span></span>${esc(day)}</span>`).join('');

  let lit = false;
  for (const s of scenes) {
    const i = s.index, t0 = s.start, d = s.duration, id = `sc-${i}`, last = i === scenes.length - 1;
    if (s.lit !== lit) {
      if (s.lit) A('fade', '#beam, #particles', t0 + 0.1, { to: 1, d: 0.9 });
      else A('fade', '#beam, #particles', t0 - 0.5, { to: 0, d: 0.6 });
      lit = s.lit;
    }
    const sound = s.sound ?? { kicker: 'shimmer', icon: 'hit', logo: 'hit', island: 'whoosh', widgets: 'whoosh', card: 'whoosh' }[s.type];
    if (sound !== 'none') effects.push({ name: sound, at: Math.max(0, t0 + { hit: 0.06, whoosh: -0.2, shimmer: 0.05 }[sound]) });

    let inner = '';
    if (s.type === 'kicker') {
      inner = `<span class="k-wrap" id="k-${i}"><span class="k-glow" data-layout-ignore aria-hidden="true">${esc(s.text)}</span><span class="k-text">${esc(s.text)}</span></span>`;
      A('enter', `#k-${i}`, t0 + 0.05, { blur: 14, scale: 0.97, d: 0.5 });
      A('sweep', `#${id} .k-text, #${id} .k-glow`, t0 + 0.05, { d: d * 0.85 });
    }
    if (s.type === 'icon') {
      inner = `<span class="i-wrap" id="i-${i}"><span class="i-disc"></span><span class="i-rimwrap"><span class="i-rim" id="rim-${i}"></span></span><span class="i-glyph">${icon(s.icon, '#C9C9CE')}</span></span>`;
      A('enter', `#i-${i}`, t0 + 0.05, { blur: 10, scale: 0.86, d: 0.55 });
      A('spin', `#rim-${i}`, t0, { from: -40, to: 200, d });
    }
    if (s.type === 'logo') {
      const row = `<span class="l-mark" style="width:${(100 * markRatio).toFixed(1)}px"><span class="mark"></span></span><span class="l-name">${esc(s.name)}</span>`;
      inner = `<span class="l-wrap" id="l-${i}"><span class="l-row lit">${row}</span><span class="l-row grey" data-layout-ignore aria-hidden="true">${row}</span></span>`;
      A('enter', `#l-${i}`, t0 + 0.05, { blur: 18, scale: 1.04, d: 0.6 });
      // Mid-video the crimson drains to grey before the cut; the closing logo just dims.
      if (last) A('fade', `#l-${i}`, Math.max(t0 + 1, s.end - 1.8), { to: 0.5, d: 1.6 });
      else { A('fade', `#${id} .l-row.lit`, s.end - 0.75, { to: 0, d: 0.4 }); A('fade', `#${id} .l-row.grey`, s.end - 0.75, { to: 1, d: 0.4 }); }
    }
    if (s.type === 'island') {
      const v = s.value, digits = decimals(v.from, v.to);
      const bars = Array.from({ length: s.bars }, (_, b) => `<i id="b-${i}-${b}"></i>`).join('');
      inner = title(`ta-${i}`, s.title, t0 + 0.2) + (s.then ? title(`tb-${i}`, s.then, t0 + s.thenAt + 0.15) : '')
        + `<span class="stage" id="st-${i}" style="transform-origin:1137px 775px"><span class="phone" id="ph-${i}"><span class="isl" id="isl-${i}"><span class="isl-row" id="ir-${i}">`
        + `<span class="isl-icon">${icon(s.icon, '#FFFFFF')}</span><span class="isl-meter">${bars}</span><span class="isl-badge"><b id="n-${i}">${v.from.toFixed(digits)}</b>${v.unit ? ' ' + esc(v.unit) : ''}</span></span></span></span></span>`;
      A('rise', `#ph-${i}`, t0 + 0.15, { y: 620, d: 0.8 });
      A('clip', `#isl-${i}`, t0 + 0.75, { from: 'inset(34px 265px 34px 265px round 34px)', to: 'inset(0px 0px 0px 0px round 68px)', d: 0.5 });
      A('show', `#ir-${i}`, t0 + 1.0, { d: 0.3 });
      A('count', `#n-${i}`, t0 + 1.0, { from: v.from, to: v.to, d: Math.max(0.5, d - 1.3), digits });
      // The meter starts a quarter full and climbs to three quarters while the number counts.
      const startLit = Math.ceil(s.bars * 0.25), endLit = Math.ceil(s.bars * 0.75);
      for (let b = 0; b < endLit; b++) A('lit', `#b-${i}-${b}`, b < startLit ? t0 + 1.0 + b * 0.03 : t0 + 1.0 + (b - startLit + 1) / (endLit - startLit) * Math.max(0.5, d - 1.6));
      if (s.then) {
        A('leave', `#ta-${i}`, t0 + s.thenAt - 0.1, { d: 0.3, y: -24, blur: 8 });
        A('camera', `#st-${i}`, t0 + s.thenAt, { scale: 1.8, d: 0.9, ease: 'power3.inOut' });
      } else A('camera', `#st-${i}`, t0 + 1, { scale: 1.08, d: d - 1, ease: 'none' });
    }
    if (s.type === 'widgets') {
      const p = s.progress, digits = decimals(p.from, p.to);
      inner = title(`ta-${i}`, s.title, t0 + 0.2, 'small')
        + `<span class="stage" id="st-${i}" style="transform-origin:300px 1000px"><span class="phone" id="ph-${i}">`
        + `<span class="tile sq"><span class="sq-icon">${icon(s.streak.icon, config.colors.accent)}</span><span class="sq-value">${esc(s.streak.value)}</span><span class="sq-label">${esc(s.streak.label)}</span></span>`
        + `<span class="tile wide"><span class="wd-value"><b id="n-${i}">${p.from.toFixed(digits)}</b><small>/ ${esc(p.goal)}</small></span><span class="wd-bar"><span class="wd-fill" id="f-${i}"></span></span><span class="wd-days">${days(`d-${i}`)}</span></span>`
        + '</span></span>';
      A('rise', `#ph-${i}`, t0, { y: 220, d: 0.6 });
      A('count', `#n-${i}`, t0 + 0.5, { from: p.from, to: p.to, d: Math.max(0.5, d - 1.2), digits });
      A('fill', `#f-${i}`, t0 + 0.5, { from: Math.min(1, p.from / p.goal), to: Math.min(1, p.to / p.goal), d: Math.max(0.5, d - 1.2), ease: 'power1.inOut' });
      for (let k = 0; k < p.days; k++) A('check', `#d-${i}-${k}`, t0 + 0.55 + k * 0.12, { color: config.colors.accent });
      if (p.dayAt !== undefined) A('check', `#d-${i}-${p.days}`, t0 + p.dayAt, { color: config.colors.accent });
      // Push in on the widgets, pan across to the wide one, then pull back out as the scene hands over.
      A('camera', `#st-${i}`, t0 + 0.6, { scale: 1.22, d: d * 0.45 });
      A('camera', `#st-${i}`, t0 + 0.6 + d * 0.45, { scale: 1.22, x: -230, d: d * 0.3 });
      if (!last) A('camera', `#st-${i}`, s.end - 0.5, { scale: 0.5, x: 0, y: -60, d: 0.6, ease: 'power3.in' });
    }
    if (s.type === 'card' && s.kind === 'snapshot') {
      const digits = decimals(s.from, s.to);
      const stats = s.stats.map(stat => `<span class="stat"><i class="ic">${icon(stat.icon, '#8E8E95')}</i><span><b>${esc(stat.value)}</b><span class="lbl">${esc(stat.label)}</span></span></span>`).join('');
      inner = title(`ta-${i}`, s.title, t0 + 0.35, 'small')
        + `<span class="widget snapshot" id="c-${i}"><span class="sn-icon">${icon(s.icon, '#FFFFFF')}</span><span class="sn-name">${esc(s.name)}</span>${s.sub ? `<span class="sn-sub">${esc(s.sub)}</span>` : ''}`
        + `<span class="sn-bar"><span class="sn-split" id="sp-${i}"></span></span><span class="sn-value"><b id="n-${i}">${s.from.toFixed(digits)}</b>${s.unit ? `<small>${esc(s.unit)}</small>` : ''}</span>`
        + `<span class="sn-spark" id="sk-${i}" style="background-image:${spark(config.colors.accent)}"></span>`
        + (stats ? `<span class="sn-stats">${stats}</span>` : '') + '</span>';
      A('enter', `#c-${i}`, t0, { scale: 0.6, blur: 12, d: 0.55 });
      A('camera', `#c-${i}`, t0 + 0.55, { scale: 1.06, d: Math.max(0.3, d - 0.55), ease: 'none' });
      A('fill', `#sp-${i}`, t0 + 0.3, { from: 0.08, to: s.split, d: Math.max(0.5, d - 0.6), ease: 'power1.inOut' });
      A('count', `#n-${i}`, t0 + 0.3, { from: s.from, to: s.to, d: Math.max(0.5, d - 0.6), digits });
      A('wipe', `#sk-${i}`, t0 + 0.5, { d: 1.2 });
    }
    if (s.type === 'card' && s.kind === 'progress') {
      const ratio = Math.min(1, s.value / s.goal), digits = decimals(s.value), from = s.value * 0.6;
      inner = title(`ta-${i}`, s.title, t0 + 0.25, 'small high')
        + `<span class="widget progress" id="c-${i}"><span class="pg-icon">${icon(s.icon, config.colors.accent)}</span><span class="pg-label">${esc(s.label)}</span>${s.sub ? `<span class="pg-sub">${esc(s.sub)}</span>` : ''}`
        + `<span class="pg-rule" id="r-${i}"></span><span class="pg-days">${days(`d-${i}`)}</span><span class="pg-metric">${esc(s.metric)}</span>`
        + `<span class="pg-value"><b id="n-${i}">${from.toFixed(digits)}</b><small>/ ${esc(s.goal)}</small></span><span class="pg-pct"><span id="p-${i}">${Math.round(ratio * 60)}</span>%</span>`
        + `<span class="pg-bar"><span class="pg-fill" id="f-${i}"></span></span></span>`;
      A('enter', `#c-${i}`, t0, { scale: 0.92, blur: 10, d: 0.45 });
      A('fill', `#r-${i}`, t0 + 0.2, { from: 0, to: 1, d: 0.5 });
      for (let k = 0; k < s.days; k++) A('check', `#d-${i}-${k}`, t0 + 0.35 + k * 0.1, { color: config.colors.green });
      A('count', `#n-${i}`, t0 + 0.4, { from, to: s.value, d: Math.max(0.5, d - 0.9), digits });
      A('count', `#p-${i}`, t0 + 0.4, { from: Math.round(ratio * 60), to: Math.round(ratio * 100), d: Math.max(0.5, d - 0.9) });
      A('fill', `#f-${i}`, t0 + 0.4, { from: 0, to: ratio, d: Math.max(0.5, d - 0.9), ease: 'power1.inOut' });
    }

    const end = Math.min(duration, s.end + s.overlap);
    html.push(`<div id="${id}" class="scene clip ${s.type} t${2 + i % 2}" data-start="${fixed(t0)}" data-duration="${fixed(end - t0)}" data-track-index="${2 + i % 2}">${inner}</div>`);
    A('enter', `#${id}`, t0, { d: devices.includes(s.type) ? 0.4 : 0.3 });
    if (!last) s.overlap ? A('leave', `#${id}`, s.end, { d: s.overlap }) : A('leave', `#${id}`, s.end - 0.35, { d: 0.35, blur: 10 });
  }

  const field = particles(config.particles, duration);
  const soundtrack = mixdown(config, effects, duration, write);
  const plan = { duration: Number(duration.toFixed(3)), accent: config.colors.accent, anims, particles: field.motion };
  const tokens = {
    DURATION: fixed(duration), ACCENT: config.colors.accent, ACCENT_LIGHT: config.colors.accentLight, ACCENT_RGB: rgb(config.colors.accent),
    GLOW_RGB: rgb(config.colors.glow), GREEN: config.colors.green, MARK: esc(config.brand.mark), PARTICLES: field.html, SCENES: html.join('\n'),
    AUDIO: soundtrack ? `<audio id="soundtrack" class="clip" src="${esc(soundtrack)}" data-start="0" data-duration="${fixed(duration)}" data-track-index="5" data-volume="1" preload="auto"></audio>` : '',
    PLAN: JSON.stringify(plan)
  };
  const page = fs.readFileSync(path.join(root, 'scripts/launch-teaser.html'), 'utf8').replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration, width: 1080, height: 1920, scenes: scenes.map(({ type, kind, start, end, lit }) => ({ type, ...(kind ? { kind } : {}), start, end, lit })), effects, soundtrack };
  if (!write) return { config, metadata, html: page };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log(`Built launch-teaser: ${duration.toFixed(2)}s, ${scenes.length} scenes (${scenes.map(s => s.kind || s.type).join(' → ')}), ${effects.length} sound effects${config.music.file ? ', music ' + config.music.file : ', ambient pad'}.`);
  return { config, metadata, html: page };
}

// Synthesised sounds (nothing to license), generated once into assets/audio/ (gitignored).
const synth = {
  hit: "aevalsrc='0.9*sin(2*PI*(58-22*t)*t)*exp(-t*2.8)+0.25*sin(2*PI*116*t)*exp(-t*6)':s=48000:d=1.8,lowpass=f=2400,aecho=0.8:0.6:120|260:0.25|0.15",
  whoosh: 'anoisesrc=d=0.7:c=pink:a=0.42:r=48000:seed=7,highpass=f=420,lowpass=f=5200,afade=t=in:d=0.42:curve=exp,afade=t=out:st=0.42:d=0.28',
  shimmer: "aevalsrc='0.1*(sin(2*PI*2093*t)+sin(2*PI*2637*t)+0.7*sin(2*PI*3136*t)+0.5*sin(2*PI*4186*t))*exp(-t*2.2)*(0.6+0.4*sin(2*PI*11*t))':s=48000:d=1.6,aecho=0.8:0.7:90|170:0.35|0.25"
};
// The sample's music: a slow, detuned A-minor pad with a little echo.
const pad = seconds => `aevalsrc='0.05*(sin(2*PI*110*t)+sin(2*PI*110.7*t)+0.8*sin(2*PI*164.81*t)+0.7*sin(2*PI*220*t)+0.6*sin(2*PI*261.63*t)+0.45*sin(2*PI*329.63*t)+0.3*sin(2*PI*493.88*t))*(0.7+0.3*sin(2*PI*0.18*t))':s=48000:d=${seconds.toFixed(3)},lowpass=f=1600,aecho=0.8:0.75:420|780:0.3|0.22,afade=t=in:d=2.2,afade=t=out:st=${Math.max(0, seconds - 2.4).toFixed(3)}:d=2.4`;
function generated(name, source, write) {
  const relative = `assets/audio/${name}-${hash(source).slice(0, 8)}.wav`, target = path.join(root, relative);
  if (write && !fs.existsSync(target)) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const result = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', source, '-ac', '2', target + '.tmp.wav']);
    if (result.error || result.status !== 0) throw new Error('ffmpeg could not generate the ' + name + ' sound.');
    fs.renameSync(target + '.tmp.wav', target);
  }
  return relative;
}
// Music (the user's track, looped and faded, or the pad) and the scene sounds in one file, cached by its inputs.
export function mixdown(config, effects, duration, write = true) {
  const parts = [];
  if (config.music.volume > 0) parts.push({ file: config.music.file || generated('pad', pad(duration), write), at: 0, volume: config.music.volume, music: Boolean(config.music.file) });
  if (config.sfx) for (const e of effects) parts.push({ file: generated(e.name, synth[e.name], write), at: e.at, volume: { hit: 0.8, whoosh: 0.5, shimmer: 0.6 }[e.name] });
  if (!parts.length) return null;
  const stamp = file => write ? fs.statSync(asset(file)).mtimeMs : 0;
  // Loudness-normalised to a typical short-video level; the master chain is part of the cache key.
  const master = 'loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.95';
  const relative = 'assets/audio/mix-' + hash([parts.map(p => [p.file, stamp(p.file), p.at.toFixed(3), p.volume]), duration.toFixed(3), master]) + '.m4a';
  const target = path.join(root, relative);
  if (!write || fs.existsSync(target)) return relative;
  const args = ['-v', 'error', '-y'], chains = [], labels = [];
  parts.forEach((p, i) => {
    if (p.music) args.push('-stream_loop', '-1');
    args.push('-i', asset(p.file));
    const ms = Math.round(p.at * 1000), fade = Math.max(0, duration - 1.5).toFixed(3);
    chains.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${p.volume.toFixed(3)}` + (p.music ? `,atrim=0:${duration.toFixed(3)},afade=t=out:st=${fade}:d=1.5` : `,adelay=${ms}|${ms}`) + `[a${i}]`);
    labels.push(`[a${i}]`);
  });
  chains.push(`${labels.join('')}amix=inputs=${labels.length}:normalize=0:dropout_transition=0,${master},apad,atrim=0:${duration.toFixed(3)}[out]`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const result = spawnSync('ffmpeg', [...args, '-filter_complex', chains.join(';'), '-map', '[out]', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', target + '.tmp.m4a'], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error('ffmpeg could not mix the soundtrack. ' + (result.stderr || ''));
  fs.renameSync(target + '.tmp.m4a', target);
  return relative;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { config: { type: 'string' } } });
    build(readConfig(values.config ? path.resolve(values.config) : undefined));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
