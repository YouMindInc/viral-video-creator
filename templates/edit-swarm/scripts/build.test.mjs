import test from 'node:test';
import assert from 'node:assert/strict';
import { build, cursorRoles, normalizeConfig, readConfig, timeline } from './build.mjs';

const sample = () => JSON.parse(JSON.stringify(readConfig()));
const timedBlocks = html => [...html.matchAll(/<(div|video|img|audio)[^>]*class="clip[^"]*"[^>]*>([\s\S]*?)<\/\1>|<img[^>]*class="clip[^"]*"[^>]*>/g)];

test('the sample rebuilds the reference desk: title card, typed caption, three cuts', () => {
  const { metadata, html } = build(readConfig(), { write: false });
  assert.equal(metadata.width, 1080);
  assert.equal(metadata.height, 1350);
  const { scene, outro } = timeline(readConfig());
  assert.equal(scene.start, 3.5, 'the logo scene follows the 3.5 s of clips');
  assert.ok(Math.abs(metadata.duration - (scene.end + 4.2)) < 1e-9, 'then the 4.2 s YouMind outro');
  assert.match(html, new RegExp(`id="endcard" class="clip endcard" data-start="${outro.card}"`));
  assert.match(html.replace(/<\/?i[^>]*>/g, ''), />YouMind</, 'the name types letter by letter, so it is split into <i> per letter');
  assert.deepEqual(metadata.clips.map(c => c.type), ['card', 'media', 'media', 'media']);
  assert.equal(metadata.runs.filter(r => r.text).length, 1, 'one caption types out; later clips keep it');
  assert.match(html.replace(/<\/?i[^>]*>/g, ''), /NEW CAPTION/, 'the placeholder shows until the first caption types');
  assert.match(html, /data-fps="60"/);
  assert.doesNotMatch(html, /ROCKSTAR|VICE CITY|GTA/i, 'no reference footage or copy in the sample');
  for (const m of timedBlocks(html)) assert.doesNotMatch(m[2] || '', /<(div|img|svg|video)\b/, 'timed clips hold inline markup only');
  assert.equal(metadata.cursors, 18, 'eight working cursors plus ten roaming ones');
  for (const role of cursorRoles.keys()) assert.match(html, new RegExp(`id="cu-${role}"`));
});

test('cuts punch the camera into each beat, and camera: false keeps the desk still', () => {
  const { metadata, html } = build(readConfig(), { write: false });
  assert.deepEqual(metadata.clips.map(c => c.focus[0]), ['monitor', 'caption', 'inspector', 'output']);
  const plan = h => JSON.parse(h.match(/var plan = (\{.*\});/)[1]);
  const moves = plan(html).anims.filter(a => a.s === '.cam' && a.k === 'to');
  assert.ok(moves.length >= 6, 'a punch and settle per cut, plus mid-clip moves');
  for (const a of moves) assert.ok(a.v.scale >= 1, 'the desk never zooms out past the frame');
  const still = sample(); still.camera = false;
  assert.ok(!plan(build(still, { write: false }).html).anims.some(a => a.s === '.cam' && a.t < metadata.outro.start), 'only the outro dive moves the desk');
});

test('the edit ends on the logo scene, and the dive lands on it at 1:1', () => {
  const { html } = build(readConfig(), { write: false });
  const { scene, outro } = timeline(readConfig());
  const plan = JSON.parse(html.match(/var plan = (\{.*\});/)[1]);
  // Monitor and phone each hold a copy of the scene from its start until the end card takes over.
  for (const id of ['mv-end', 'pv-end']) assert.match(html, new RegExp(`id="${id}" class="clip cam [a-z]+ endscene" data-start="${scene.start}" data-duration="${+(outro.card + 0.1 - scene.start).toFixed(3)}"`));
  // The mark drops, then each letter of the name types before the background comes up, all before the export rush.
  const at = s => plan.anims.filter(a => a.s === s).map(a => a.t);
  assert.ok(at('.es-mark')[0] < at('.es-l-0')[0] && at('.es-l-6').at(-1) < at('.es-bg')[0] && at('.es-bg')[0] < outro.start);
  assert.match(html, /id="fc-end"/, 'the inspector field types the name too');
  // The camera ends with the phone exactly as wide as the frame, so the phone's copy is the end card at 1:1.
  const dive = plan.anims.filter(a => a.s === '.cam' && a.k === 'to').at(-1);
  assert.equal(dive.v.scale, 1080 / 64);
  assert.equal(+(dive.t + dive.d).toFixed(3), +outro.card.toFixed(3));
  assert.doesNotMatch(html, /outflash/, 'no white flash');
});

test('captions carry over, and a change types out before the next change', () => {
  const config = sample();
  config.clips = [
    { type: 'card', text: 'HELLO', duration: 0.5 },
    { media: 'assets/sample/kitten-close.mp4', caption: 'A FAIRLY LONG CAPTION TO TYPE', duration: 0.4 },
    { media: 'assets/sample/kitten-city.mp4', duration: 1 },
    { media: 'assets/sample/gradient.mp4', caption: '', duration: 1 }
  ];
  const { clips, runs } = timeline(normalizeConfig(config));
  assert.equal(clips[2].caption, 'A FAIRLY LONG CAPTION TO TYPE');
  assert.deepEqual(runs.map(r => r.text), ['', 'A FAIRLY LONG CAPTION TO TYPE', '']);
  assert.ok(runs[1].typeEnd <= runs[2].start, 'typing speeds up to finish before the caption changes');
});

test('crop pans, hidden cursors and image clips build', () => {
  const config = sample();
  config.clips[2].crop = [20, 80];
  config.clips.push({ media: 'assets/sample/still.jpg', duration: 1, caption: 'A STILL' });
  config.cursors[7] = null;
  const { html, metadata } = build(config, { write: false });
  assert.match(html, /<img id="mv-4" class="clip cam mv"/);
  assert.doesNotMatch(html, /id="cu-7"/);
  const plan = JSON.parse(html.match(/var plan = (\{.*\});/)[1]);
  assert.ok(plan.anims.some(a => a.s === '#crop' && a.e === 'none'), 'a [from, to] crop pans through the clip');
  assert.equal(metadata.runs.at(-1).text, 'A STILL');
});

test('outro: false ends on the desk', () => {
  const config = sample(); config.outro = false;
  const { metadata, html } = build(config, { write: false });
  assert.equal(metadata.duration.toFixed(2), '3.50');
  assert.doesNotMatch(html, /id="endcard"/);
});

test('invalid configs are rejected', () => {
  const bad = edit => { const c = sample(); edit(c); return () => normalizeConfig(c); };
  assert.throws(bad(c => { c.clips[1].media = 'assets/sample/clip.gif'; }), /video .* or an image/);
  assert.throws(bad(c => { c.clips = [{ type: 'card', text: 'ONLY TEXT' }]; }), /at least one video or image/);
  assert.throws(bad(c => { c.cursors = c.cursors.slice(0, 7); }), /cursors must list 8–24/);
  assert.throws(bad(c => { c.cursors.push(...Array(10).fill({ label: 'X', color: '#FFFFFF' })); }), /cursors must list 8–24/);
  assert.throws(bad(c => { c.clips[1].focus = 'ceiling'; }), /focus must be/);
  assert.throws(bad(c => { c.toolkit.items = ['one', 'two']; }), /5–20 names/);
  assert.throws(bad(c => { c.clips[1].crop = [10, 20, 30]; }), /crop must be/);
  assert.throws(bad(c => { c.colors.accent = 'pink'; }), /#RRGGBB/);
  assert.throws(bad(c => { c.outro.duration = 1; }), /outro.duration/);
  assert.throws(bad(c => { c.brand.mark = 'logo.gif'; }), /brand.mark must be an image/);
  assert.throws(bad(c => { c.clips[1].caption = 'X'.repeat(41); }), /caption must be text up to 40/);
});
