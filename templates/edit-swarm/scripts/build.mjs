#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { compose, wav } from './music.mjs';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(path.join(root, 'package.json'));
const imageTypes = ['.png', '.jpg', '.jpeg', '.webp'], videoTypes = ['.mp4', '.mov', '.webm', '.m4v'];
const audioTypes = ['.mp3', '.m4a', '.wav', '.aac', '.aiff', '.mp4', '.mov'];
// The first eight cursors have fixed jobs; every cursor after them roams the desk and pokes whatever it lands on.
export const cursorRoles = ['select', 'type', 'size', 'easing', 'keyframe', 'reframe', 'trim', 'audio'];
export const focusNames = ['wide', 'monitor', 'caption', 'inspector', 'output', 'timeline', 'toolkit'];
const defaultCursors = [
  ['01 Select', '#FF5FA8'], ['02 Type', '#FFC6A0'], ['03 Size', '#FF9D8C'], ['04 Easing', '#B9A6FF'], ['05 Keyframe', '#F2EE8C'],
  ['06 Reframe', '#7FEEEF'], ['07 Trim', '#FF5FA8'], ['08 Audio', '#8FE3C4'], ['09 Hook', '#FF8A3D'], ['10 B-Roll', '#7CC4FF'],
  ['11 Subs', '#C8F27A'], ['12 Grade', '#D58CFF'], ['13 Mix', '#FF7A7A'], ['14 Export', '#F4E9FF'], ['15 Review', '#6EF0B8'],
  ['16 Color', '#FFD84D'], ['17 Retime', '#9AA7FF'], ['18 Publish', '#FF9FD6']
].map(([label, color]) => ({ label, color }));
const defaults = {
  header: { project: 'PROJECT / CLIPS', mode: 'EDIT PREVIEW', title: 'CLIP STUDIO', tag: '/ 01', sub: '', slogan: ['CLIP IT.', 'SHIP IT.'], step: '01 / CAPTURE' },
  monitor: { title: 'PROGRAM / SOURCE_01', credit: 'yt-dlp × FFmpeg' },
  caption: { placeholder: 'NEW CAPTION', speed: 25, size: { from: 36, to: 43 } },
  sequence: { name: 'SHORT_01', length: 30, captions: [] },
  toolkit: { title: 'THE TOOLKIT', badge: '', items: [] },
  cursors: defaultCursors,
  colors: { accent: '#FF4FA0', teal: '#7FEEEF', green: '#8FE3C4', glow: '#6E1A55' },
  brand: { name: 'YouMind', mark: 'assets/brand/youmind-mark.png' },
  outro: { kicker: 'MADE WITH', line: 'YOU CAN MAKE THIS TOO.', duration: 4.2 },
  camera: true, music: { file: '', volume: 0.8 }, sfx: true, clips: []
};

// Fixed 1080×1350 layout, measured from the reference (480×600, scaled ×2.25). The CSS uses the same numbers.
export const L = {
  monitor: { x: 47, y: 352, w: 567, h: 320 },
  phone: { x: 669, y: 740, w: 64, h: 115 },
  bin: [667, 791, 914].map(x => ({ x, y: 295, w: 117, h: 66 })),
  field: { x: 667, y: 451, w: 364, h: 41 },
  slider: { x: 818, y: 509, w: 118, min: 12, max: 72 },
  capbox: { x: 82, y: 700, w: 495, h: 52 },
  graph: { x: 800, y: 540 },
  seq: { x: 133, w: 898, video: 951, videoH: 37, caps: 994, audio: 1058 },
  tools: { x: [45, 245, 447, 645, 846], y: [1168, 1203, 1238, 1273], w: 185 }
};
// Camera targets: the point to lean towards and the zoom. Offsets are clamped so the desk always fills the frame.
const focusPoints = {
  wide: [540, 675, 1], monitor: [330, 512, 1.16], caption: [330, 726, 1.24], inspector: [849, 545, 1.22],
  output: [849, 785, 1.26], timeline: [582, 1005, 1.18], toolkit: [540, 1224, 1.16]
};
// Bezier handles of the two easing curves (graph-local); the cursors drag them between these spots.
const curves = {
  u: { start: [58, 78], end: [232, 22], c2: [190, 26], spots: [[112, 76], [148, 30]] },
  l: { start: [12, 124], end: [232, 104], c2: [176, 108], spots: [[86, 122], [124, 92]] }
};
const curvePath = (c, h) => `M${c.start[0]} ${c.start[1]} C${h[0]} ${h[1]} ${c.c2[0]} ${c.c2[1]} ${c.end[0]} ${c.end[1]}`;

export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fixed = value => Number(value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
const round = value => Number(value.toFixed(3));
const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const rgba = (value, alpha) => `rgba(${[1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16)).join(', ')}, ${alpha})`;
const hash = value => createHash('sha1').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const svgUrl = body => "url('data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${body}</svg>`).replaceAll("'", '%27') + "')";

export function asset(relative) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative)) throw new Error('Paths must be relative to templates/edit-swarm: ' + relative);
  const resolved = fs.realpathSync(path.resolve(root, relative));
  if (!resolved.startsWith(root + path.sep)) throw new Error('Path leaves the template folder: ' + relative);
  return resolved;
}
function probe(file) {
  const result = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=width,height', '-of', 'json', file], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error('ffprobe could not read ' + path.basename(file) + '.');
  const info = JSON.parse(result.stdout);
  return { seconds: Number(info.format.duration) || Infinity, ...info.streams.find(s => s.width) };
}

const text = (value, where, max) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(`${where} must be text up to ${max} characters.`);
  return value;
};
const optional = (value, where, max) => {
  if (typeof value !== 'string' || value.length > max) throw new Error(`${where} must be text up to ${max} characters (may be empty).`);
  return value;
};
const number = (value, where, min, max) => {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(`${where} must be a number from ${min} to ${max}.`);
  return value;
};
const media = (value, where) => {
  const ext = typeof value === 'string' ? path.extname(value).toLowerCase() : '';
  if (!imageTypes.includes(ext) && !videoTypes.includes(ext)) throw new Error(where + ' must be a video (.mp4, .mov, .webm) or an image (.png, .jpg, .webp).');
  return value;
};

export function readConfig(file = path.join(root, 'template.json')) { return normalizeConfig(JSON.parse(fs.readFileSync(file, 'utf8'))); }
export function normalizeConfig(input) {
  if (!input || typeof input !== 'object') throw new Error('template.json must be an object.');
  const merge = key => ({ ...defaults[key], ...input[key] });
  const c = { ...defaults, ...input, header: merge('header'), monitor: merge('monitor'), sequence: merge('sequence'), toolkit: merge('toolkit'), colors: merge('colors'), music: merge('music') };
  c.caption = { ...defaults.caption, ...input.caption, size: { ...defaults.caption.size, ...input.caption?.size } };
  const h = c.header;
  text(h.title, 'header.title', 18); optional(h.tag, 'header.tag', 8); optional(h.sub, 'header.sub', 44);
  text(h.project, 'header.project', 40); optional(h.mode, 'header.mode', 20); text(h.step, 'header.step', 20);
  if (!Array.isArray(h.slogan) || h.slogan.length > 2) throw new Error('header.slogan must be a list of up to 2 short lines.');
  h.slogan.forEach((line, i) => text(line, `header.slogan[${i}]`, 12));
  text(c.monitor.title, 'monitor.title', 30); optional(c.monitor.credit, 'monitor.credit', 30);
  text(c.caption.placeholder, 'caption.placeholder', 24);
  number(c.caption.speed, 'caption.speed', 4, 80);
  number(c.caption.size.from, 'caption.size.from', L.slider.min, L.slider.max); number(c.caption.size.to, 'caption.size.to', L.slider.min, L.slider.max);
  if (c.caption.size.at !== undefined) number(c.caption.size.at, 'caption.size.at', 0, 600);
  text(c.sequence.name, 'sequence.name', 14);
  number(c.sequence.length, 'sequence.length', 5, 600);
  if (!Array.isArray(c.sequence.captions) || c.sequence.captions.length > 8) throw new Error('sequence.captions must be a list of up to 8 labels.');
  c.sequence.captions.forEach((label, i) => text(label, `sequence.captions[${i}]`, 24));
  text(c.toolkit.title, 'toolkit.title', 40); optional(c.toolkit.badge, 'toolkit.badge', 14);
  if (!Array.isArray(c.toolkit.items) || c.toolkit.items.length < 5 || c.toolkit.items.length > 20) throw new Error('toolkit.items must be a list of 5–20 names.');
  c.toolkit.items.forEach((item, i) => text(item, `toolkit.items[${i}]`, 22));
  if (!Array.isArray(c.cursors) || c.cursors.length < cursorRoles.length || c.cursors.length > 24) throw new Error(`cursors must list ${cursorRoles.length}–24 entries (the first ${cursorRoles.length}: ${cursorRoles.join(', ')}); use null to hide one.`);
  c.cursors = c.cursors.map((cur, i) => {
    if (cur === null) return null;
    const merged = { ...defaultCursors[i], ...cur };
    text(merged.label, `cursors[${i}].label`, 14);
    if (!hex(merged.color)) throw new Error(`cursors[${i}].color must be #RRGGBB.`);
    return merged;
  });
  for (const [name, value] of Object.entries(c.colors)) if (!hex(value)) throw new Error('colors.' + name + ' must be #RRGGBB.');
  if (typeof c.camera !== 'boolean') throw new Error('camera must be true or false.');
  c.brand = merge('brand');
  text(c.brand.name, 'brand.name', 24);
  if (typeof c.brand.mark !== 'string' || !imageTypes.includes(path.extname(c.brand.mark).toLowerCase())) throw new Error('brand.mark must be an image (.png, .jpg, .webp); a transparent mark is tinted white.');
  if (input.outro !== false) {
    c.outro = merge('outro');
    optional(c.outro.kicker, 'outro.kicker', 24); optional(c.outro.line, 'outro.line', 32);
    number(c.outro.duration, 'outro.duration', 3, 10);
  }
  if (c.music.file && !audioTypes.includes(path.extname(c.music.file).toLowerCase())) throw new Error('music.file must be an audio file, or empty for no music.');
  number(c.music.volume, 'music.volume', 0, 2);
  if (typeof c.sfx !== 'boolean') throw new Error('sfx must be true or false.');
  if (!Array.isArray(c.clips) || !c.clips.length || c.clips.length > 40) throw new Error('clips must be a list of 1–40 clips.');
  let previous = { caption: '', crop: 50, status: 'DROP / Bring the source in' };
  c.clips = c.clips.map((clip, i) => (previous = normalizeClip(clip, i, previous)));
  if (!c.clips.some(clip => clip.type === 'media')) throw new Error('clips needs at least one video or image clip (the media bin and timeline show them).');
  return c;
}
function normalizeClip(input, i, previous) {
  if (!input || typeof input !== 'object') throw new Error(`clips[${i}] must be an object.`);
  const s = { ...input }, where = `clips[${i}]`;
  s.duration = number(s.duration ?? 1.6, where + '.duration', 0.2, 60);
  if (s.type === 'card') {
    text(s.text, where + '.text', 28);
    s.sub = s.sub === undefined ? '' : optional(s.sub, where + '.sub', 28);
  } else {
    if (s.type !== undefined && s.type !== 'media') throw new Error(where + '.type must be card, or left out for a video/image clip.');
    s.type = 'media';
    media(s.media, where + '.media');
    s.from = number(s.from ?? 0, where + '.from', 0, 36000);
  }
  s.label = text(s.label ?? (s.type === 'card' ? s.text : path.basename(s.media, path.extname(s.media))).toUpperCase(), where + '.label', 28);
  // Caption, crop and status carry over from the clip before unless set; "" falls back to the placeholder.
  s.caption = s.caption === undefined ? previous.caption : (s.caption === '' ? '' : text(s.caption, where + '.caption', 40));
  const crop = s.crop ?? previous.crop;
  const pair = Array.isArray(crop) ? crop : [crop, crop];
  if (pair.length !== 2) throw new Error(where + '.crop must be a number (0–100) or [from, to].');
  s.crop = pair.map((v, k) => number(v, `${where}.crop${Array.isArray(crop) ? `[${k}]` : ''}`, 0, 100));
  s.status = text(s.status ?? previous.status, where + '.status', 40);
  if (s.focus !== undefined) {
    const list = Array.isArray(s.focus) ? s.focus : [s.focus];
    if (!list.length || list.length > 2 || list.some(f => !focusNames.includes(f))) throw new Error(`${where}.focus must be one or two of ${focusNames.join(', ')}.`);
    s.focus = list;
  }
  return s;
}

// Clips run end to end. A caption change types itself out, finishing before the next change.
export function timeline(config) {
  let t = 0;
  const clips = config.clips.map((s, i) => { const out = { ...s, index: i, start: t, end: t + s.duration }; t = out.end; return out; });
  // With an outro, the edit ends on one more scene the cursors build: the brand logo, its name typed, the background coming up.
  // That scene's last frame is the end card, so the dive into the phone lands on it without a cut.
  const clipsEnd = t, scene = config.outro ? endScene(clipsEnd, [...config.brand.name].length) : null;
  const duration = scene ? scene.end : clipsEnd, runs = [];
  clips.forEach((s, i) => { if (!runs.length || runs.at(-1).text !== s.caption) runs.push({ text: s.caption, start: s.start, end: clipsEnd }); });
  runs.forEach((r, k) => {
    if (runs[k + 1]) r.end = runs[k + 1].start;
    if (!r.text) return;
    const chars = [...r.text].length, window = Math.max(0.1, r.end - r.start - 0.12);
    r.step = Math.min(1 / config.caption.speed, window * 0.75 / chars);
    r.typeStart = r.start + Math.min(0.1, window / 4);
    r.typeEnd = r.typeStart + chars * r.step;
  });
  // The camera leans into whatever the beat is about: the caption while it types, then the other panels in turn.
  const cycle = ['inspector', 'timeline', 'output', 'monitor', 'toolkit'];
  let next = 0;
  clips.forEach(s => {
    if (s.focus) return;
    const typed = runs.some(r => r.text && r.start === s.start);
    const first = s.type === 'card' ? 'monitor' : typed ? 'caption' : cycle[next++ % cycle.length];
    s.focus = s.duration >= 1.4 ? [first, cycle[next++ % cycle.length]] : [first];
  });
  // Outro: every cursor rushes EXPORT, then the camera dives into the phone until its screen (the logo scene) is the frame.
  const outro = config.outro ? { start: duration, dive: duration + 0.7, card: duration + 1.22, end: duration + config.outro.duration } : null;
  return { clips, runs, duration, clipsEnd, scene, total: outro ? outro.end : duration, outro };
}
// Beats of the logo scene: add the scene, drop the mark, type the name, bring up the background.
function endScene(start, chars) {
  const type = start + 0.5, step = Math.min(0.075, 0.9 / chars), bg = type + chars * step + 0.05;
  return { start, mark: start + 0.32, type, step, bg, end: bg + 0.7 };
}

// One seeded generator per build keeps every random-looking detail identical between builds.
function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
const cropX = c => L.monitor.x + Math.min(Math.max(c / 100, 90 / L.monitor.w), 1 - 90 / L.monitor.w) * L.monitor.w;
// Background position that centres a 16:9 still on the crop centre inside the 9:16 phone.
const phonePos = c => {
  const f = L.phone.w / (L.phone.h * 16 / 9), centre = (cropX(c) - L.monitor.x) / L.monitor.w;
  return `${(Math.min(1, Math.max(0, (centre - f / 2) / (1 - f))) * 100).toFixed(2)}% 50%`;
};
function camera(name, boost = 1) {
  const [px, py, zoom] = focusPoints[name], s = 1 + (zoom - 1) * boost;
  const clamp = (v, max) => Math.max(-max, Math.min(max, v));
  return { scale: round(s), x: round(clamp((px - 540) * (0.3 - s), 540 * (s - 1))), y: round(clamp((py - 675) * (0.3 - s), 675 * (s - 1))) };
}

// 16:9 cover stills (bin, timeline strip, phone preview, drag ghost), cached in assets/stills/.
function still(clip, at, write) {
  const relative = `assets/stills/${hash([clip.media, at.toFixed(3)])}.jpg`, target = path.join(root, relative);
  if (write && !fs.existsSync(target)) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const image = imageTypes.includes(path.extname(clip.media).toLowerCase());
    const args = ['-v', 'error', '-y', ...(image ? [] : ['-ss', at.toFixed(3)]), '-i', asset(clip.media), '-frames:v', '1', '-vf', 'scale=640:360:force_original_aspect_ratio=increase,crop=640:360', '-q:v', '3', target + '.tmp.jpg'];
    const result = spawnSync('ffmpeg', args);
    if (result.error || result.status !== 0) throw new Error('ffmpeg could not take a still from ' + clip.media + '.');
    fs.renameSync(target + '.tmp.jpg', target);
  }
  return relative;
}

const arrow = color => svgUrl(`viewBox="0 0 20 20"><path d="M2 2L2 16.4 5.9 12.8 8.6 18.6 11.3 17.4 8.7 11.7 13.9 11.5Z" fill="${color}" stroke="#14091A" stroke-width="1.5" stroke-linejoin="round"/>`);
function waveform(rand) {
  const bars = [];
  for (let k = 0; k < 224; k++) {
    const h = 6 + Math.abs(Math.sin(k * 0.21) * 0.6 + Math.sin(k * 0.057) * 0.4) * 22 + rand() * 9;
    bars.push(`<rect x="${k * 4}" y="${(20 - h / 2).toFixed(1)}" width="2.4" height="${h.toFixed(1)}" rx="1"/>`);
  }
  return svgUrl(`viewBox="0 0 896 40" preserveAspectRatio="none"><g fill="#3E9A7A">${bars.join('')}</g>`);
}
const keyline = svgUrl('viewBox="0 0 898 22" preserveAspectRatio="none"><path d="M0 16 L898 7" stroke="#8C7FA6" stroke-width="1.4"/>'
  + Array.from({ length: 12 }, (_, k) => { const x = 30 + k * 75, y = 16 - 9 * x / 898; return `<rect x="${x - 3}" y="${(y - 3).toFixed(1)}" width="6" height="6" fill="#E9DDF2" transform="rotate(45 ${x} ${y.toFixed(1)})"/>`; }).join(''));

export function build(input = readConfig(), { write = true } = {}) {
  const config = normalizeConfig(input);
  const { clips, runs, duration, clipsEnd, scene, total, outro } = timeline(config);
  const rand = seeded(11), pick = list => list[Math.floor(rand() * list.length)];
  const anims = [], effects = [], extras = [];
  const A = (k, s, t, extra = {}) => anims.push({ k, s, t: round(Math.max(0, t)), ...extra });
  // Effect elements that several cursors can hit are booked so their tweens never overlap.
  const busy = {};
  const book = (key, t, until) => { if ((busy[key] ?? 0) > t) return false; busy[key] = until; return true; };

  // Media: probe once, take stills for the bin, strip, phone and ghosts.
  const shots = clips.filter(s => s.type === 'media');
  for (const s of shots) {
    const info = write ? probe(asset(s.media)) : { seconds: Infinity };
    const image = imageTypes.includes(path.extname(s.media).toLowerCase());
    if (!image && s.from + s.duration > info.seconds + 0.05) throw new Error(`${s.media} is ${info.seconds.toFixed(2)}s; clip ${s.index + 1} needs it from ${s.from}s for ${s.duration}s.`);
    s.image = image; s.seconds = info.seconds;
    s.still = still(s, s.from + s.duration / 2, write);
    s.extra = image ? s.still : still(s, s.from + s.duration * 0.15, write);
  }
  const bin = shots.slice(0, 3);
  while (bin.length < 3) bin.push(shots[bin.length % shots.length]);

  // The logo scene at 1080×1350: centre glow, mark and name. The monitor, the phone and the end card each hold a copy;
  // its tweens target classes, so every copy plays in step. Sizes come from character counts so nothing measures a hidden clip.
  const mark = scene && write ? probe(asset(config.brand.mark)) : { width: 398, height: 240 }, ratio = mark.width / mark.height;
  const name = config.brand.name, nameSize = Math.round(Math.min(124, 900 / (0.9 * ratio + 0.22 + 0.6 * [...name].length))), logoY = 640;
  const brandScene = (id = '') => `<span class="ec-bg es-bg"></span><span class="ec-logo"${id} style="top:${logoY - nameSize * 0.6}px;font-size:${nameSize}px">`
    + `<span class="ec-mark es-mark" style="width:${(nameSize * 0.9 * ratio).toFixed(1)}px;height:${(nameSize * 0.9).toFixed(1)}px;-webkit-mask-image:url('${esc(config.brand.mark)}');mask-image:url('${esc(config.brand.mark)}')"></span>`
    + `<span class="ec-name">${[...name].map((ch, j) => `<i class="es-l es-l-${j}">${esc(ch)}</i>`).join('')}</span></span>`;

  // Monitor media and phone previews are top-level timed clips; everything else is static UI layers driven by the timeline.
  const timed = clips.map(s => {
    const timing = `data-start="${fixed(s.start)}" data-duration="${fixed(s.duration)}"`, pvTiming = timing;
    const pos = `background-position:${phonePos(s.crop[0])}`;
    if (s.type === 'card') return `<div id="mv-${s.index}" class="clip cam mv card" ${timing} data-track-index="1"><span class="cd-t">${esc(s.text)}</span>${s.sub ? `<span class="cd-s">${esc(s.sub)}</span>` : ''}</div>`
      + `\n<div id="pv-${s.index}" class="clip cam pv card" ${pvTiming} data-track-index="3"><span class="cd-t" data-layout-ignore>${esc(s.text)}</span>${s.sub ? `<span class="cd-s" data-layout-ignore>${esc(s.sub)}</span>` : ''}</div>`;
    const tag = s.image ? `<img id="mv-${s.index}" class="clip cam mv" src="${esc(s.media)}" ${timing} data-track-index="1" alt="">`
      : `<video id="mv-${s.index}" class="clip cam mv" src="${esc(s.media)}" ${timing} data-media-start="${fixed(s.from)}" data-track-index="1" muted playsinline preload="auto"></video>`;
    return tag + `\n<div id="pv-${s.index}" class="clip cam pv" ${pvTiming} data-track-index="3" style="background-image:url('${esc(s.still)}');${pos}"></div>`;
  });
  if (scene) {
    // The logo scene in the program (centred in the 9:16 crop) and in the phone (full width); both hold until the end card takes over.
    const timing = `data-start="${fixed(scene.start)}" data-duration="${fixed(outro.card + 0.1 - scene.start)}"`;
    // The offset lives in the transform: a fractional top would snap to a whole pixel, which the dive magnifies 17×.
    const copy = (scale, left, top) => `<span class="endcard escard" data-layout-ignore style="transform:translate(${fixed(left)}px,${fixed(top)}px) scale(${scale.toFixed(6)})">${brandScene()}</span>`;
    const inMonitor = 180 / 1080, inPhone = L.phone.w / 1080;
    timed.push(`<div id="mv-end" class="clip cam mv endscene" ${timing} data-track-index="1">${copy(inMonitor, cropX(50) - L.monitor.x - 90, (L.monitor.h - 1350 * inMonitor) / 2)}</div>`
      + `\n<div id="pv-end" class="clip cam pv endscene" ${timing} data-track-index="3">${copy(inPhone, 0, (L.phone.h - 1350 * inPhone) / 2)}</div>`);
  }

  // Per-clip labels in the header strip and over the monitor switch at each cut.
  const swap = (prefix, values) => values.map((v, i) => `<span class="sw" id="${prefix}-${i}"${i ? ' style="opacity:0"' : ''}>${esc(v)}</span>`).join('');
  const cutTimes = [...clips.map(s => s.start), ...(scene ? [scene.start] : [])];
  const labels = [...clips.map(s => s.label), ...(scene ? [`${name.toUpperCase()} / ENDING`] : [])];
  const statuses = [...clips.map(s => s.status), ...(scene ? ['EXPORT / Ship the short'] : [])];
  cutTimes.forEach((t, i) => {
    if (i) { A('set', `#lb-${i - 1}, #ss-${i - 1}`, t, { v: { opacity: 0 } }); A('set', `#lb-${i}, #ss-${i}`, t, { v: { opacity: 1 } }); }
  });

  // Every cut hits: the monitor flashes, a pink cut mark drops on the video track, and (with the camera on) the desk punches in.
  const seqX = t => L.seq.x + Math.min(1, t / config.sequence.length) * L.seq.w;
  const marks = [];
  cutTimes.forEach((t, i) => {
    if (!i) return;
    A('from', '#flash', t, { d: 0.22, f: { opacity: 0.75 }, v: { opacity: 0 }, e: 'power2.out' });
    A('from', '#mframe', t, { d: 0.35, f: { opacity: 1 }, v: { opacity: 0 }, e: 'power2.in' });
    marks.push(`<i class="razor" id="rz-${marks.length}" style="left:${seqX(t).toFixed(1)}px"></i>`);
    A('from', `#rz-${marks.length - 1}`, t, { d: 0.3, f: { opacity: 1, scaleY: 1.8 }, v: { opacity: 0.55, scaleY: 1 }, e: 'power3.out' });
    effects.push({ name: 'whoosh', at: t - 0.16 }, { name: 'hit', at: t });
  });
  if (scene) {
    // The new ENDING block on the video track, from the scene to the end of the short.
    marks.push(`<span class="endblk" id="endblk" data-layout-ignore style="left:${seqX(scene.start).toFixed(1)}px;width:${(seqX(total) - seqX(scene.start)).toFixed(1)}px">${esc(name.toUpperCase())} · ENDING</span>`);
    A('from', '#endblk', scene.start - 0.1, { d: 0.32, f: { scaleX: 0, opacity: 1 }, v: { scaleX: 1 }, e: 'expo.out' });
  }
  if (config.camera) {
    let shot = camera(clips[0].focus[0]);
    A('set', '.cam', 0, { v: shot });
    clips.forEach(s => {
      const [first, second] = s.focus, target = camera(first);
      if (s.index) {
        // Punch past the target with a little shake, then settle.
        const d1 = Math.min(0.1, s.duration * 0.2), d2 = Math.min(0.45, s.duration - d1 - 0.02), over = camera(first, 1.35);
        A('to', '.cam', s.start, { d: round(d1), v: { scale: over.scale, x: round(over.x + (rand() - 0.5) * 18), y: round(over.y + (rand() - 0.5) * 14) }, e: 'power2.out' });
        A('to', '.cam', s.start + d1, { d: round(d2), v: target, e: 'power3.out' });
      }
      if (second && s.duration >= 1.4) A('to', '.cam', s.start + s.duration / 2, { d: 0.55, v: camera(second), e: 'power3.inOut' });
      shot = target;
    });
    if (scene) {
      // Punch into the monitor for the logo scene.
      const over = camera('monitor', 1.35);
      A('to', '.cam', scene.start, { d: 0.1, v: { scale: over.scale, x: round(over.x), y: round(over.y) }, e: 'power2.out' });
      A('to', '.cam', scene.start + 0.1, { d: 0.45, v: camera('monitor'), e: 'power3.out' });
    }
  }

  // Logo scene: the mark drops in, the name types letter by letter (also in the inspector field), then the background comes up.
  if (scene) {
    A('set', '.capwrap, .capphone', scene.start, { v: { opacity: 0 } });
    A('from', '.es-mark', scene.mark, { d: 0.42, f: { opacity: 0, scale: 1.8, rotation: -10 }, v: { opacity: 1, scale: 1, rotation: 0 }, e: 'back.out(1.8)' });
    [...name].forEach((ch, j) => {
      const t = scene.type + j * scene.step;
      A('set', `.es-l-${j}`, t, { v: { opacity: 1 } });
      A('from', `.es-l-${j}`, t, { d: 0.2, f: { scale: 1.7, y: -14, color: config.colors.accent }, v: { scale: 1, y: 0, color: '#FFFFFF' }, e: 'back.out(2.4)' });
      A('set', `#fc-end .ce-${j}`, t, { v: { display: 'inline-block' } });
      if (ch.trim()) effects.push({ name: 'tick', at: t });
    });
    A('from', '.es-bg', scene.bg, { d: 0.55, f: { opacity: 0, scale: 0.6 }, v: { opacity: 1, scale: 1 }, e: 'power2.out' });
    effects.push({ name: 'click', at: scene.mark }, { name: 'whoosh', at: scene.bg - 0.12 });
  }

  // Captions: the same characters in the program box, the inspector field and the phone; each change types out with a pop.
  const capSets = { pc: [], fc: [], qc: [] };
  runs.forEach((r, k) => {
    const value = r.text || config.caption.placeholder, typed = Boolean(r.text);
    const chars = [...value].map((ch, j) => `<i class="c${k}-${j}">${esc(ch)}</i>`).join('');
    for (const key of Object.keys(capSets)) capSets[key].push(`<span class="cap${typed ? ' ty' : ' ph'}" id="${key}-${k}"${k ? ' style="opacity:0"' : ''}>${chars}</span>`);
    if (k) { A('set', `#pc-${k - 1}, #fc-${k - 1}, #qc-${k - 1}`, r.start, { v: { opacity: 0 } }); A('set', `#pc-${k}, #fc-${k}, #qc-${k}`, r.start, { v: { opacity: 1 } }); }
    if (!typed) return;
    A('from', '#capbox', r.typeStart, { d: round(r.typeEnd - r.typeStart + 0.4), f: { borderColor: config.colors.accent, boxShadow: `0 0 22px ${rgba(config.colors.accent, 0.55)}` }, v: { borderColor: 'rgba(236, 226, 240, 0.7)', boxShadow: `0 0 0px ${rgba(config.colors.accent, 0)}` }, e: 'power1.in' });
    [...value].forEach((ch, j) => {
      const t = r.typeStart + j * r.step;
      A('set', `#qc-${k} .c${k}-${j}`, t, { v: { display: 'inline' } });
      A('set', `#pc-${k} .c${k}-${j}, #fc-${k} .c${k}-${j}`, t, { v: { display: 'inline-block' } });
      A('from', `#pc-${k} .c${k}-${j}`, t, { d: 0.18, f: { scale: 1.9, y: -10, color: '#FFFFFF' }, v: { scale: 1, y: 0, color: config.colors.accent }, e: 'back.out(2.6)' });
      if (ch.trim()) effects.push({ name: 'tick', at: t });
    });
  });
  if (scene) {
    // The inspector field switches to the brand name, which types with the scene.
    capSets.fc.push(`<span class="cap ty" id="fc-end" style="opacity:0">${[...name].map((ch, j) => `<i class="ce-${j}">${esc(ch)}</i>`).join('')}</span>`);
    A('set', `#fc-${runs.length - 1}`, scene.start, { v: { opacity: 0 } });
    A('set', '#fc-end', scene.start, { v: { opacity: 1 } });
  }

  // ---- Cursors ------------------------------------------------------------------------------------
  const cursors = config.cursors.map((c, i) => ({ i, on: Boolean(c), color: c?.color ?? config.colors.accent, x: 0, y: 0, t: 0 }));
  const place = (c, x, y) => { c.x = x; c.y = y; c.home = [x, y]; };
  const move = (c, t, x, y, d, extra = {}) => {
    t = Math.max(t, c.t);
    if (t >= duration) return t;
    d = Math.min(d, duration - t);
    A('to', `#cu-${c.i}`, t, { d: round(d), v: { x: round(x), y: round(y) }, e: extra.ease ?? 'power3.inOut' });
    c.x = x; c.y = y; c.t = t + d;
    return t + d;
  };
  const ring = (c, t, sound = false) => { if (t < duration) { A('ring', `#cu-${c.i} .ring`, t); if (sound && c.on) effects.push({ name: 'click', at: t }); } };
  const [select, type, sizer, easing, keyframe, reframe, trim, audio] = cursors;
  const thumbCentre = j => [L.bin[j].x + L.bin[j].w * 0.55, L.bin[j].y + L.bin[j].h * 0.55];
  const ghosts = [];
  const ghost = (still, x, y) => { ghosts.push(`<span class="ghost" id="gh-${ghosts.length}" data-layout-ignore aria-hidden="true" style="background-image:url('${esc(still)}')"></span>`); return `#gh-${ghosts.length - 1}`; };

  // 01 Select: picks the next clip in the media bin and drags it onto the monitor.
  const cuts = clips.filter(s => s.index > 0 && s.type === 'media');
  const binIndex = s => { const j = bin.indexOf(s); return j >= 0 ? j : s.index % 3; };
  place(select, ...thumbCentre(cuts.length ? binIndex(cuts[0]) : 0));
  let activeThumb = bin.indexOf(shots[0]) >= 0 ? bin.indexOf(shots[0]) : 0;
  for (const s of cuts) {
    const c = select, j = binIndex(s), tc = Math.max(c.t + 0.12, s.start - 0.22);
    if (tc > s.start + 0.1 || tc + 0.45 > duration) continue;
    move(c, Math.max(c.t, tc - 0.2), ...thumbCentre(j), Math.min(0.18, Math.max(0.05, tc - c.t)));
    ring(c, tc, true);
    if (j !== activeThumb) { A('set', `#sel-${activeThumb}`, tc, { v: { opacity: 0 } }); A('set', `#sel-${j}`, tc, { v: { opacity: 1 } }); activeThumb = j; }
    const drop = [L.monitor.x + L.monitor.w * (0.42 + rand() * 0.16), L.monitor.y + L.monitor.h * (0.42 + rand() * 0.16)];
    const g = ghost(s.still), off = [c.x - L.bin[j].x, c.y - L.bin[j].y];
    A('set', g, tc, { v: { x: L.bin[j].x, y: L.bin[j].y, opacity: 0.92, scale: 1, rotation: 0 } });
    A('to', g, tc + 0.04, { d: 0.3, v: { x: round(drop[0] - off[0]), y: round(drop[1] - off[1]), scale: 0.86, rotation: -4 }, e: 'power3.inOut' });
    move(c, tc + 0.04, ...drop, 0.3);
    A('to', g, tc + 0.34, { d: 0.16, v: { opacity: 0, scale: 0.7 }, e: 'power1.in' });
    const free = scene ? scene.start - 0.4 : duration;
    for (let t = tc + 0.42; t < Math.min(free - 0.2, (cuts[cuts.indexOf(s) + 1]?.start ?? free) - 0.6); t += 0.32 + rand() * 0.15) {
      const k = Math.floor(rand() * 3), [bx, by] = thumbCentre(k);
      const end = move(c, t, bx + (rand() - 0.5) * 70, by + (rand() - 0.5) * 30, 0.24);
      if (rand() < 0.5) ring(c, end);
    }
  }
  if (scene) {
    // Adds the ENDING scene at the end of the video track, then drags the brand mark from it onto the monitor.
    const c = select, plus = [seqX(scene.start) + 18, L.seq.video + 18], drop = [cropX(50), L.monitor.y + L.monitor.h * 0.47];
    move(c, Math.max(c.t, scene.start - 0.4), ...plus, 0.26);
    ring(c, scene.start - 0.1, true);
    ghosts.push(`<span class="ghost lghost" id="lghost" data-layout-ignore aria-hidden="true"><i style="-webkit-mask-image:url('${esc(config.brand.mark)}');mask-image:url('${esc(config.brand.mark)}')"></i></span>`);
    const d = scene.mark - scene.start - 0.06;
    A('set', '#lghost', scene.start + 0.02, { v: { x: round(plus[0] - 46), y: round(plus[1] - 26), opacity: 0.95, scale: 0.6, rotation: 0 } });
    A('to', '#lghost', scene.start + 0.04, { d: round(d), v: { x: round(drop[0] - 46), y: round(drop[1] - 26), scale: 1, rotation: -5 }, e: 'power3.inOut' });
    A('to', '#lghost', scene.mark - 0.02, { d: 0.12, v: { opacity: 0, scale: 1.25 }, e: 'power1.in' });
    move(c, scene.start + 0.04, ...drop, d);
    ring(c, scene.mark);
    for (let t = scene.mark + 0.3; t < duration - 0.2; t += 0.36 + rand() * 0.15) move(c, t, drop[0] + 70 + (rand() - 0.5) * 60, drop[1] + 40 + (rand() - 0.5) * 50, 0.26);
  }

  // 02 Type: follows the caret while a caption types, then works the caption box's resize handles.
  const fieldEnd = (value, n) => L.field.x + 14 + Math.min(L.field.w - 30, [...value].slice(0, n).reduce((w, ch) => w + (ch === ' ' ? 5 : 10.4), 0));
  const corners = [[L.capbox.x + L.capbox.w + 2, L.capbox.y + L.capbox.h + 2], [L.capbox.x - 2, L.capbox.y - 2], [L.capbox.x + L.capbox.w + 2, L.capbox.y - 2], [L.capbox.x - 2, L.capbox.y + L.capbox.h + 2]];
  place(type, L.field.x + 120, L.field.y + 30);
  for (const r of runs.filter(r => r.text)) {
    move(type, r.typeStart - 0.2, fieldEnd(r.text, 0), L.field.y + 30, 0.18);
    move(type, r.typeStart, fieldEnd(r.text, [...r.text].length), L.field.y + 30, r.typeEnd - r.typeStart, { ease: 'none' });
    ring(type, move(type, r.typeEnd + 0.06, ...corners[0], 0.32));
  }
  for (let t = type.t + 0.1; t < (scene ? scene.type - 0.45 : duration - 0.25); t += 0.42) { const [x, y] = pick(corners); ring(type, move(type, t, x + (rand() - 0.5) * 10, y + (rand() - 0.5) * 8, 0.28)); }
  if (scene) {
    // Types the brand name into the field while it types into the scene.
    const typed = [...name].length;
    move(type, scene.type - 0.22, fieldEnd(name, 0), L.field.y + 30, 0.2);
    move(type, scene.type, fieldEnd(name, typed), L.field.y + 30, typed * scene.step, { ease: 'none' });
    ring(type, type.t + 0.04);
    for (let t = type.t + 0.3; t < duration - 0.2; t += 0.42) move(type, t, fieldEnd(name, typed) + (rand() - 0.5) * 30, L.field.y + 26 + (rand() - 0.5) * 14, 0.26);
  }

  // 03 Size: drags the caption size slider once the first caption has typed; the program caption grows with it.
  const size = config.caption.size, knob = v => L.slider.x + (v - L.slider.min) / (L.slider.max - L.slider.min) * L.slider.w;
  place(sizer, knob(size.from) + 2, L.slider.y + 2);
  const firstTyped = runs.find(r => r.text);
  const sizeAt = size.at ?? (firstTyped ? firstTyped.typeEnd + 0.15 : 0.4);
  if (size.from !== size.to && sizeAt + 0.3 < duration) {
    const d = Math.min(0.45, duration - sizeAt);
    ring(sizer, sizeAt);
    move(sizer, sizeAt, knob(size.to) + 2, L.slider.y + 2, d, { ease: 'back.out(1.6)' });
    A('to', '#knob', sizeAt, { d, v: { x: round(knob(size.to) - knob(size.from)) }, e: 'back.out(1.6)' });
    A('count', '#szv', sizeAt, { d, from: size.from, to: size.to, digits: 0 });
    A('to', '#capscale', sizeAt, { d, v: { scale: 1 }, e: 'back.out(1.6)' });
  }
  for (let t = Math.max(0.2, sizer.t + 0.15); t < duration - 0.2; t += 0.5) move(sizer, t, sizer.home[0] + (knob(size.to) - knob(size.from)) * (t > sizeAt ? 1 : 0) + (rand() - 0.5) * 14, L.slider.y + 2 + (rand() - 0.5) * 10, 0.22);

  // 04 Easing / 05 Keyframe: yank the bezier handles back and forth.
  for (const [c, key, first] of [[easing, 'u', 0.2], [keyframe, 'l', 0.5]]) {
    const curve = curves[key];
    let spot = 0, h = curve.spots[0];
    place(c, L.graph.x + h[0], L.graph.y + h[1]);
    for (let t = first; t + 0.25 < duration; t += 0.62) {
      spot = 1 - spot; h = curve.spots[spot];
      const jig = [h[0] + (rand() - 0.5) * 16, h[1] + (rand() - 0.5) * 10], d = Math.min(0.38, duration - t);
      ring(c, t);
      move(c, t, L.graph.x + jig[0], L.graph.y + jig[1], d, { ease: 'back.out(1.4)' });
      A('to', `#h${key}`, t, { d, v: { attr: { cx: round(jig[0]), cy: round(jig[1]) } }, e: 'back.out(1.4)' });
      A('to', `#k${key}`, t, { d, v: { attr: { x2: round(jig[0]), y2: round(jig[1]) } }, e: 'back.out(1.4)' });
      A('to', `#g${key}`, t, { d, v: { attr: { d: curvePath(curve, jig.map(round)) } }, e: 'back.out(1.4)' });
    }
  }

  // 06 Reframe: holds the crop's top-right handle; the crop pans per clip and keeps hunting a little ("auto track").
  const cropAt = c => [cropX(c) + 90, L.monitor.y];
  const crop0 = clips[0].crop[0];
  place(reframe, ...cropAt(crop0));
  let crop = crop0;
  const pan = (t, to, d, ease) => {
    if (Math.abs(to - crop) < 0.05 || t >= duration) return;
    d = Math.min(d, duration - t);
    A('to', '#crop', t, { d: round(d), v: { x: round(cropX(to) - cropX(crop0)) }, e: ease });
    A('count', '#cropv', t, { d: round(d), from: crop, to, digits: 1, ease });
    move(reframe, t, ...cropAt(to), d, { ease });
    crop = to;
  };
  for (const s of clips) {
    let t = s.start + (s.index ? 0.06 : 0.05);
    if (s.index && s.crop[0] !== crop) { ring(reframe, t); pan(t, s.crop[0], Math.min(0.4, s.duration - 0.1), 'expo.out'); t += Math.min(0.4, s.duration - 0.1) + 0.04; }
    if (s.crop[1] !== s.crop[0]) {
      pan(t, s.crop[1], s.end - t - 0.05, 'none');
      A('to', `#pv-${s.index}`, t, { d: round(Math.min(s.end - t - 0.05, duration - t)), v: { backgroundPosition: phonePos(s.crop[1]) }, e: 'none' });
    } else {
      for (; t + 0.3 < s.end; t += 0.34) pan(t, round(s.crop[0] + (rand() - 0.5) * 3.4), 0.26, 'power2.inOut');
    }
  }
  // The logo scene is framed dead centre and the crop holds still, so the phone shows exactly the end card.
  if (scene) { ring(reframe, scene.start + 0.06); pan(scene.start + 0.06, 50, 0.32, 'expo.out'); }

  // 07 Trim: drags the pink selection on the video track.
  const trimW = 58, trimStart = L.seq.x + L.seq.w * 0.62;
  let trimX = trimStart;
  place(trim, trimX + trimW / 2, L.seq.video + 6);
  for (let t = 0.25; t + 0.2 < duration; t += 0.55) {
    const to = Math.min(L.seq.x + L.seq.w - trimW - 4, Math.max(L.seq.x + 200, trimX + (rand() < 0.5 ? -1 : 1) * (40 + rand() * 90)));
    const d = Math.min(0.32, duration - t);
    ring(trim, t);
    move(trim, t, to + trimW / 2, L.seq.video + 6, d, { ease: 'back.out(1.3)' });
    A('to', '#trim', t, { d, v: { x: round(to - trimStart) }, e: 'back.out(1.3)' });
    trimX = to;
  }

  // 08 Audio: scrubs along the audio track, clicking as it goes.
  place(audio, L.seq.x + 70, L.seq.audio + 20);
  for (let t = 0.15; t + 0.15 < duration; t += 0.3 + rand() * 0.15) {
    const end = move(audio, t, L.seq.x + 30 + rand() * 420, L.seq.audio + 10 + rand() * 22, 0.22);
    if (rand() < 0.6) ring(audio, end);
  }

  // Toolkit underlines also sweep on their own, one every ~0.2 s, in the cursor colours.
  const colours = cursors.filter(c => c.on).map(c => c.color);
  const underline = (k, t, color) => {
    if (!book(`ul-${k}`, t, t + 1.5)) return false;
    A('from', `#ul-${k}`, t, { d: 0.3, f: { scaleX: 0, opacity: 1, backgroundColor: color }, v: { scaleX: 1 }, e: 'expo.out' });
    A('to', `#ul-${k}`, t + 0.9 + rand() * 0.3, { d: 0.25, v: { opacity: 0 }, e: 'power1.in' });
    return true;
  };
  for (let t = 0.1; t < duration - 0.2; t += 0.2) underline(Math.floor(rand() * config.toolkit.items.length), t, pick(colours.length ? colours : [config.colors.accent]));

  // ---- Roaming cursors: each hops to a hotspot and does what that spot does -------------------------
  const blocks = config.sequence.captions.length ? config.sequence.captions : [...new Set(runs.map(r => r.text).filter(Boolean))];
  const slot = L.seq.w / Math.max(blocks.length, 1);
  const marquees = [];
  const spots = [
    ['tool', 6], ['bin', 3], ['cblock', 3], ['monitor', 2], ['kbtn', 1], ['export', 1], ['ruler', 1], ['phone', 1], ['graph', 1], ['strip', 2], ['status', 1]
  ].flatMap(([kind, weight]) => Array(weight).fill(kind));
  const hotspot = kind => {
    if (kind === 'tool') { const k = Math.floor(rand() * config.toolkit.items.length); return { k, x: L.tools.x[k % 5] + 26 + rand() * 100, y: L.tools.y[Math.floor(k / 5)] + 4 + rand() * 10 }; }
    if (kind === 'bin') { const j = Math.floor(rand() * 3); return { j, x: L.bin[j].x + 15 + rand() * 85, y: L.bin[j].y + 12 + rand() * 40 }; }
    if (kind === 'cblock') { const k = Math.floor(rand() * blocks.length); return { k, x: L.seq.x + 16 + k * slot + rand() * (slot - 50), y: L.seq.caps + 6 + rand() * 12 }; }
    if (kind === 'monitor') return { x: L.monitor.x + 30 + rand() * (L.monitor.w - 230), y: L.monitor.y + 24 + rand() * (L.monitor.h - 150) };
    if (kind === 'kbtn') return { x: 690 + rand() * 100, y: 610 + rand() * 10 };
    if (kind === 'export') return { x: 770 + rand() * 160, y: 832 + rand() * 10 };
    if (kind === 'ruler') return { x: L.seq.x + rand() * L.seq.w, y: 929 + rand() * 8 };
    if (kind === 'phone') return { x: 678 + rand() * 46, y: 760 + rand() * 80 };
    if (kind === 'graph') return { x: 830 + rand() * 190, y: 560 + rand() * 90 };
    if (kind === 'strip') return { x: L.seq.x + rand() * L.seq.w, y: L.seq.video + 8 + rand() * 22 };
    return { x: 260 + rand() * 600, y: 212 + rand() * 10 };
  };
  const act = (c, kind, h, t) => {
    ring(c, t, rand() < 0.3);
    if (kind === 'tool') {
      if (underline(h.k, t, c.color) && book(`tn-${h.k}`, t, t + 0.7)) {
        A('to', `#tn-${h.k}`, t, { d: 0.1, v: { color: c.color }, e: 'none' });
        A('to', `#tn-${h.k}`, t + 0.35, { d: 0.3, v: { color: '#D9CDE0' }, e: 'power1.out' });
      }
    } else if (kind === 'bin') {
      if (book(`hv-${h.j}`, t, t + 0.45)) A('from', `#hv-${h.j}`, t, { d: 0.45, f: { opacity: 1, borderColor: c.color }, v: { opacity: 0 }, e: 'power2.in' });
      // Sometimes the clip gets dragged down into the video track.
      if (rand() < 0.45 && t + 0.6 < duration) {
        const g = ghost(bin[h.j].extra), to = [L.seq.x + 40 + rand() * (L.seq.w - 120), L.seq.video + 10];
        const off = [h.x - L.bin[h.j].x, h.y - L.bin[h.j].y];
        A('set', g, t + 0.02, { v: { x: L.bin[h.j].x, y: L.bin[h.j].y, opacity: 0.9, scale: 1, rotation: 0 } });
        A('to', g, t + 0.05, { d: 0.38, v: { x: round(to[0] - off[0] * 0.5), y: round(to[1] - off[1] * 0.5), scale: 0.5, rotation: 5 }, e: 'power3.inOut' });
        A('to', g, t + 0.43, { d: 0.14, v: { opacity: 0 }, e: 'power1.in' });
        move(c, t + 0.05, ...to, 0.38);
        marks.push(`<i class="razor drop" id="rz-${marks.length}" style="left:${to[0].toFixed(1)}px;--c:${c.color}"></i>`);
        A('from', `#rz-${marks.length - 1}`, t + 0.43, { d: 0.5, f: { opacity: 1, scaleY: 1.6 }, v: { opacity: 0, scaleY: 1 }, e: 'power2.out' });
        ring(c, t + 0.43, true);
      }
    } else if (kind === 'cblock') {
      if (book(`cb-${h.k}`, t, t + 0.5)) A('from', `#cb-${h.k}`, t, { d: 0.5, f: { borderColor: c.color, backgroundColor: rgba(c.color, 0.35) }, v: { borderColor: '#4A3A54', backgroundColor: 'rgba(42, 31, 49, 1)' }, e: 'power2.in' });
    } else if (kind === 'monitor') {
      // Rubber-band a selection over the shot.
      const w = 90 + rand() * 130, hgt = 50 + rand() * 80, id = `mq-${marquees.length}`;
      marquees.push(`<span class="marquee" id="${id}" data-layout-ignore style="left:${h.x.toFixed(1)}px;top:${h.y.toFixed(1)}px;width:${w.toFixed(0)}px;height:${hgt.toFixed(0)}px;--c:${c.color}"></span>`);
      A('from', `#${id}`, t, { d: 0.3, f: { scaleX: 0.04, scaleY: 0.04, opacity: 1 }, v: { scaleX: 1, scaleY: 1 }, e: 'power2.out' });
      move(c, t, h.x + w, h.y + hgt, 0.3, { ease: 'power2.out' });
      A('to', `#${id}`, t + 0.42, { d: 0.18, v: { opacity: 0 }, e: 'power1.in' });
    } else if (kind === 'kbtn') {
      if (book('kbtn', t, t + 0.4)) A('from', '#kbtn', t, { d: 0.4, f: { backgroundColor: '#3FBFAE', color: '#08201E' }, v: { backgroundColor: '#163331', color: config.colors.green }, e: 'power2.in' });
    } else if (kind === 'export') {
      if (t + 0.8 <= duration && book('exfill', t, t + 0.8)) {
        A('from', '#exfill', t, { d: 0.5, f: { scaleX: 0, opacity: 1, backgroundColor: rgba(c.color, 0.55) }, v: { scaleX: 1 }, e: 'power2.out' });
        A('to', '#exfill', t + 0.55, { d: 0.2, v: { opacity: 0 }, e: 'power1.in' });
      }
    }
  };
  cursors.slice(cursorRoles.length).forEach(c => {
    const kind = pick(spots), h = hotspot(kind);
    place(c, h.x, h.y);
    for (let t = 0.05 + rand() * 0.25; t < duration - 0.15;) {
      const kind = pick(spots), h = hotspot(kind);
      const arrive = move(c, t, h.x, h.y, 0.2 + rand() * 0.16);
      if (arrive >= duration - 0.05) break;
      act(c, kind, h, arrive);
      t = c.t + 0.06 + rand() * 0.18;
    }
  });

  // ---- Outro: rush EXPORT, dive into the phone until the logo scene is the frame, then the cursor crew --
  const endcard = [], endInitial = [];
  if (outro) {
    const O = outro.start, E = outro.card, live = cursors.filter(c => c.on);
    // Every cursor slams into the export bar; the bar fills and the camera swings to the output panel.
    live.forEach((c, n) => {
      const t = Math.max(c.t, O + n * 0.014), d = 0.3 + rand() * 0.1;
      A('to', `#cu-${c.i}`, t, { d: round(d), v: { x: round(840 + (rand() - 0.5) * 170), y: round(838 + (rand() - 0.5) * 30) }, e: 'power3.in' });
      A('ring', `#cu-${c.i} .ring`, t + d);
      if (n % 4 === 0) effects.push({ name: 'click', at: t + d });
    });
    A('to', '.cam', O, { d: 0.42, v: camera('output'), e: 'power3.inOut' });
    A('from', '#exfill', O + 0.38, { d: 0.3, f: { scaleX: 0, opacity: 1, backgroundColor: rgba(config.colors.accent, 0.9) }, v: { scaleX: 1 }, e: 'power2.in' });
    // Dive: scale every layer until the phone screen is exactly the frame width. The phone's copy of the logo scene then
    // sits at 1:1 where the end card starts, so the end card takes over without a visible cut.
    const P = [L.phone.x + L.phone.w / 2, L.phone.y + L.phone.h / 2], zoom = 1080 / L.phone.w;
    A('to', '.cam', outro.dive, { d: round(E - outro.dive), v: { scale: zoom, x: round(-zoom * (P[0] - 540)), y: round(-zoom * (P[1] - 675)) }, e: 'power3.inOut' });
    // The phone bezel fades as the camera passes through it, so no sliver of it is left at the frame edge.
    A('to', '.phone', outro.dive + (E - outro.dive) * 0.45, { d: round((E - outro.dive) * 0.4), v: { opacity: 0 }, e: 'power1.in' });
    effects.push({ name: 'whoosh', at: E - 0.3 }, { name: 'hit', at: E });
    A('set', '#ui, #over, #cursors', E + 0.12, { v: { visibility: 'hidden' } });

    // End card: the logo scene as it finished, plus the corner glow and scan lines, which come up only after the takeover.
    const line = config.outro.line, lineSize = Math.round(Math.min(66, 940 / Math.max(1, [...line].reduce((w, ch) => w + (ch === ' ' ? 0.25 : 0.52), 0))));
    endcard.push(`<span class="ec-corner" id="ecc"></span><span class="ec-glow" id="ecg"></span>`, brandScene(' id="ecl"'), `<span class="ec-wave" id="ecw"></span>`);
    if (config.outro.kicker) endcard.push(`<span class="ec-kick" id="eck">${esc(config.outro.kicker)}</span>`);
    if (line) endcard.push(`<span class="ec-line" id="ecline" style="font-size:${lineSize}px">${[...line].map((ch, j) => `<i id="el-${j}">${esc(ch)}</i>`).join('')}</span>`);
    A('from', '#ecc, #ecg', E + 0.1, { d: 0.7, f: { opacity: 0 }, v: { opacity: 1 }, e: 'power1.out' });
    A('from', '#eck', E + 0.12, { d: 0.45, f: { opacity: 0, y: 26, letterSpacing: '0.8em' }, v: { opacity: 1, y: 0, letterSpacing: '0.42em' }, e: 'power3.out' });
    A('from', '#ecw', E, { d: 0.6, f: { scale: 0.3, opacity: 0.8 }, v: { scale: 3.4, opacity: 0 }, e: 'power2.out' });
    // The crew flies in from off-frame, lands in arcs above and below the logo, then everyone clicks it at once.
    const click = E + 0.74;
    live.forEach((c, n) => {
      const top = n % 2 === 0, k = Math.floor(n / 2), per = Math.ceil(live.length / 2);
      const x = 90 + (per > 1 ? k / (per - 1) : 0.5) * 820 + (rand() - 0.5) * 50;
      const curve = ((x - 540) / 420) ** 2 * 70;
      const y = top ? 300 + curve + (rand() - 0.5) * 50 : 900 - curve + (rand() - 0.5) * 50;
      const angle = rand() * Math.PI * 2, sx = 540 + Math.cos(angle) * 1100, sy = 675 + Math.sin(angle) * 1100;
      const id = `ec-${n}`;
      endInitial.push({ s: `#${id}`, x: round(sx), y: round(sy) });
      endcard.push(`<span class="cur ec-cur" id="${id}" data-layout-ignore aria-hidden="true" style="--c:${c.color}"><i class="ring"></i><i class="arw" style="background-image:${arrow(c.color)}"></i><b class="tag">${esc(config.cursors[c.i].label)}</b></span>`);
      const fly = E + 0.05 + n * 0.022;
      A('from', `#${id}`, fly, { d: round(Math.min(0.5, click - 0.1 - fly)), f: { x: round(sx), y: round(sy) }, v: { x: round(x), y: round(y) }, e: 'power3.out' });
      // Lean in towards the logo for the click, then settle back.
      const lean = [round(x + (540 - x) * 0.08), round(y + (logoY - y) * 0.12)];
      A('to', `#${id}`, click - 0.08, { d: 0.08, v: { x: lean[0], y: lean[1] }, e: 'power2.in' });
      A('ring', `#${id} .ring`, click + n * 0.004);
      A('to', `#${id}`, click + 0.02, { d: 0.35, v: { x: round(x), y: round(y) }, e: 'back.out(2)' });
      for (let t = click + 0.5; t < outro.end - 0.4; t += 0.55 + rand() * 0.3) A('to', `#${id}`, t, { d: 0.4, v: { x: round(x + (rand() - 0.5) * 24), y: round(y + (rand() - 0.5) * 18) }, e: 'sine.inOut' });
    });
    A('from', '#ecl', click, { d: 0.4, f: { scale: 1.14 }, v: { scale: 1 }, e: 'back.out(3)' });
    A('from', '#ecw', click, { d: 0.7, f: { scale: 0.3, opacity: 1 }, v: { scale: 4.2, opacity: 0 }, e: 'power2.out' });
    effects.push({ name: 'hit', at: click }, { name: 'click', at: click });
    // The line types out with the same pop as the captions.
    const lineStart = click + 0.12, step = Math.min(1 / config.caption.speed, Math.max(0.02, (outro.end - lineStart - 1.6) / Math.max(1, [...line].length)));
    [...line].forEach((ch, j) => {
      const t = lineStart + j * step;
      A('set', `#el-${j}`, t, { v: { display: 'inline-block' } });
      A('from', `#el-${j}`, t, { d: 0.18, f: { scale: 1.9, y: -10, color: '#FFFFFF' }, v: { scale: 1, y: 0, color: config.colors.accent }, e: 'back.out(2.6)' });
      if (ch.trim()) effects.push({ name: 'tick', at: t });
    });
  }

  // Output meters bounce; the RMS readout and timecode tick on their own.
  const meters = 8;
  for (let b = 0; b < meters; b++) for (let t = 0; t < duration; t += 0.08) A('to', `#mb-${b}`, t, { d: 0.08, v: { scaleY: round(0.2 + rand() * 0.8 * (1 - b * 0.04)) }, e: 'none' });
  let rms = -1;
  for (let t = 0.2; t < duration - 0.1; t += 0.25) { const next = round(-0.4 - rand() * 3.2); A('count', '#rmsv', t, { d: 0.2, from: rms, to: next, digits: 1 }); rms = next; }

  // ---- Static markup -----------------------------------------------------------------------------
  const thumbs = bin.map((s, j) => `<span class="thumb" style="left:${L.bin[j].x}px;background-image:url('${esc(s.still)}')"></span>`
    + `<span class="sel" id="sel-${j}" style="left:${L.bin[j].x - 2}px${j === activeThumb ? '' : ';opacity:0'}"></span>`
    + `<span class="hover" id="hv-${j}" style="left:${L.bin[j].x - 2}px"></span>`
    + `<span class="tlabel" style="left:${L.bin[j].x}px">${esc(s.label)}</span>`).join('');
  const stills = shots.flatMap(s => [s.extra, s.still]);
  const cells = 14, cellW = L.seq.w / cells;
  const strip = Array.from({ length: cells }, (_, k) => `<span class="cell" style="left:${(k * cellW).toFixed(1)}px;width:${(cellW - 1).toFixed(1)}px;background-image:url('${esc(stills[k % stills.length])}')"></span>`).join('');
  const capBlocks = blocks.map((label, k) => `<span class="cblock${k ? '' : ' on'}" id="cb-${k}" style="left:${(L.seq.x + 6 + k * slot).toFixed(1)}px;width:${(slot - 22).toFixed(1)}px">${esc(label)}</span>`).join('');
  const ruler = Array.from({ length: 7 }, (_, k) => `<span class="rl" style="left:${(L.seq.x + k * L.seq.w / 6).toFixed(1)}px">${String(Math.round(k * config.sequence.length / 6)).padStart(2, '0')}</span>`).join('');
  const tools = config.toolkit.items.map((name, k) => {
    const x = L.tools.x[k % 5], y = L.tools.y[Math.floor(k / 5)];
    return `<span class="tool" style="left:${x}px;top:${y}px"><b>${String(k + 1).padStart(2, '0')}</b><span class="tn" id="tn-${k}">${esc(name)}</span><i class="ul" id="ul-${k}"></i></span>`;
  }).join('');
  const cursorHtml = config.cursors.map((c, i) => c ? `<span class="cur" id="cu-${i}" data-layout-ignore aria-hidden="true" style="--c:${c.color}"><i class="ring"></i><i class="arw" style="background-image:${arrow(c.color)}"></i><b class="tag">${esc(c.label)}</b></span>` : '').join('');
  const graph = `<svg class="graph" width="240" height="135" viewBox="0 0 240 135">`
    + Object.entries(curves).map(([key, c]) => `<path id="g${key}" d="${curvePath(c, c.spots[0])}"/><line id="k${key}" class="hl" x1="${c.start[0]}" y1="${c.start[1]}" x2="${c.spots[0][0]}" y2="${c.spots[0][1]}"/>`
      + `<circle class="node" cx="${c.start[0]}" cy="${c.start[1]}" r="3.5"/><circle class="node" cx="${c.end[0]}" cy="${c.end[1]}" r="3.5"/><circle id="h${key}" class="hnd" cx="${c.spots[0][0]}" cy="${c.spots[0][1]}" r="5"/>`).join('') + '</svg>';

  const initial = cursors.filter(c => c.on).map(c => ({ s: `#cu-${c.i}`, x: round(c.home[0]), y: round(c.home[1]) }));
  const soundtrack = mixdown(config, effects, total, write, outro ? { drop: outro.card, build: outro.start } : {});
  const plan = { duration: round(total), seqLength: config.sequence.length, seqW: L.seq.w, anims, initial: [...initial, ...endInitial] };
  const h = config.header;
  const tokens = {
    DURATION: fixed(total), ACCENT: config.colors.accent, TEAL: config.colors.teal, GREEN: config.colors.green, GLOW: config.colors.glow,
    PROJECT: esc(h.project), MODE: esc(h.mode), TITLE: esc(h.title), TAG: esc(h.tag), SUB: esc(h.sub), SLOGAN: h.slogan.map(esc).join('<br>'), STEP: esc(h.step),
    STATUSES: swap('ss', statuses), LABELS: swap('lb', labels), MONITOR_TITLE: esc(config.monitor.title), CREDIT: esc(config.monitor.credit),
    CROP_X: (cropX(crop0) - 90).toFixed(1), CROP_V: crop0.toFixed(1),
    CAP_PROGRAM: capSets.pc.join(''), CAP_FIELD: capSets.fc.join(''), CAP_PHONE: capSets.qc.join(''),
    CAP_SCALE: (size.from / size.to).toFixed(4), SIZE_V: size.from, KNOB_X: (knob(size.from) - 4.5).toFixed(1),
    THUMBS: thumbs, GRAPH: graph, SHORT: esc(config.sequence.name), METERS: Array.from({ length: meters }, (_, b) => `<i id="mb-${b}" style="left:${b * 9}px"></i>`).join(''),
    RULER: ruler, STRIP: strip, CAPBLOCKS: capBlocks, KEYLINE: keyline, WAVE: waveform(seeded(5)), TRIM_X: trimStart.toFixed(1),
    SEQ_LEN: config.sequence.length.toFixed(2), TOOLKIT_TITLE: esc(config.toolkit.title), BADGE: esc(config.toolkit.badge), TOOLS: tools,
    TIMED: timed.join('\n') + (outro ? `\n<div id="endcard" class="clip endcard" data-start="${fixed(outro.card)}" data-duration="${fixed(total - outro.card)}" data-track-index="4">${endcard.join('')}</div>` : ''), MARKS: marks.join(''), MARQUEES: marquees.join(''), GHOSTS: ghosts.join(''), CURSORS: cursorHtml,
    AUDIO: soundtrack ? `<audio id="soundtrack" class="clip" src="${esc(soundtrack)}" data-start="0" data-duration="${fixed(total)}" data-track-index="5" data-volume="1" preload="auto"></audio>` : '',
    PLAN: JSON.stringify(plan)
  };
  const page = fs.readFileSync(path.join(root, 'scripts/edit-swarm.html'), 'utf8').replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    if (!(name in tokens)) throw new Error('Unknown template field ' + name); return String(tokens[name]);
  });
  const metadata = { duration: total, outro, width: 1080, height: 1350, clips: clips.map(({ type, start, end, caption, focus }) => ({ type, start, end, caption, focus })), runs, effects, soundtrack, cursors: initial.length };
  if (!write) return { config, metadata, html: page };
  fs.mkdirSync(path.join(root, 'assets/vendor'), { recursive: true });
  fs.copyFileSync(require.resolve('gsap/dist/gsap.min.js'), path.join(root, 'assets/vendor/gsap.min.js'));
  fs.writeFileSync(path.join(root, 'index.html.tmp'), page);
  fs.renameSync(path.join(root, 'index.html.tmp'), path.join(root, 'index.html'));
  console.log(`Built edit-swarm: ${total.toFixed(2)}s, ${clips.length} clips${outro ? ' + outro' : ''}, ${initial.length} cursors, ${runs.filter(r => r.text).length} typed captions, camera ${config.camera ? 'on' : 'off'}, ${effects.length} sound effects${config.music.volume > 0 ? ', music ' + (config.music.file || 'built-in 128 BPM track') : ''}.`);
  return { config, metadata, html: page };
}

// Synthesised keystrokes, clicks and cut hits (nothing to license), generated once into assets/audio/ (gitignored).
const synth = {
  tick: "aevalsrc='(0.5*sin(2*PI*2900*t)+0.35*sin(2*PI*5100*t))*exp(-t*160)':s=48000:d=0.06,highpass=f=900",
  click: "aevalsrc='0.7*sin(2*PI*(1500-600*t)*t)*exp(-t*70)+0.25*sin(2*PI*3400*t)*exp(-t*220)':s=48000:d=0.1,highpass=f=300",
  whoosh: 'anoisesrc=d=0.34:c=pink:a=0.5:r=48000:seed=7,highpass=f=500,lowpass=f=6000,afade=t=in:d=0.24:curve=exp,afade=t=out:st=0.24:d=0.1',
  hit: "aevalsrc='0.95*sin(2*PI*(78-40*t)*t)*exp(-t*9)+0.3*sin(2*PI*156*t)*exp(-t*18)':s=48000:d=0.5,lowpass=f=1800"
};
const levels = { tick: 0.3, click: 0.4, whoosh: 0.45, hit: 0.8 };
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
// The built-in track (scripts/music.mjs), timed to the cues and cached by them and the synth's source.
function builtInMusic(duration, cues, write) {
  const source = fs.readFileSync(path.join(root, 'scripts/music.mjs'), 'utf8');
  const relative = `assets/audio/music-${hash([source, duration.toFixed(3), cues]).slice(0, 12)}.wav`, target = path.join(root, relative);
  if (write && !fs.existsSync(target)) {
    const { left, right } = compose({ duration, ...cues });
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target + '.tmp', wav(left, right));
    fs.renameSync(target + '.tmp', target);
  }
  return relative;
}
// Music (the user's file looped and faded, or the built-in track) plus the interface sounds in one file, cached by its inputs.
export function mixdown(config, effects, duration, write = true, cues = {}) {
  const parts = [];
  // The built-in track is mastered hot; half level sits it just above the interface sounds.
  if (config.music.volume > 0) parts.push(config.music.file
    ? { file: config.music.file, at: 0, volume: config.music.volume, music: true, loop: true }
    : { file: builtInMusic(duration, cues, write), at: 0, volume: config.music.volume * 0.5, music: true });
  if (config.sfx) for (const e of effects) parts.push({ file: generated(e.name, synth[e.name], write), at: Math.max(0, e.at), volume: levels[e.name] });
  if (!parts.length) return null;
  const stamp = file => write ? fs.statSync(asset(file)).mtimeMs : 0;
  // Music is loudness-normalised; interface sounds alone keep their level and only pass the limiter.
  const master = parts.some(p => p.music) ? 'loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.95' : 'alimiter=limit=0.9';
  const relative = 'assets/audio/mix-' + hash([parts.map(p => [p.file, stamp(p.file), p.at.toFixed(3), p.volume]), duration.toFixed(3), master]) + '.m4a';
  const target = path.join(root, relative);
  if (!write || fs.existsSync(target)) return relative;
  const args = ['-v', 'error', '-y'], chains = [], labels = [];
  parts.forEach((p, i) => {
    if (p.loop) args.push('-stream_loop', '-1');
    args.push('-i', asset(p.file));
    const ms = Math.round(p.at * 1000), fade = Math.max(0, duration - 1.5).toFixed(3);
    // The built-in track already ends on its own ring-out; only the user's music gets the fade.
    const tail = p.music ? `,atrim=0:${duration.toFixed(3)}` + (p.loop ? `,afade=t=out:st=${fade}:d=1.5` : '') : `,adelay=${ms}|${ms}`;
    chains.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${p.volume.toFixed(3)}${tail}[a${i}]`);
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
