import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, sceneTypes, glyphNames, readConfig, normalizeConfig, timeline, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));

test('the bundled sample builds the reference structure with the YouMind brand', () => {
  const { metadata, html } = build(readConfig(), { write: false });
  assert.deepEqual(metadata.scenes.map(s => s.kind || s.type), ['kicker', 'icon', 'logo', 'island', 'widgets', 'snapshot', 'progress', 'kicker', 'logo']);
  assert.ok(Math.abs(metadata.duration - 24.1) < 1e-9);
  assert.match(html, /<span class="l-name">YouMind<\/span>/);
  assert.match(html, /--mark:url\('assets\/brand\/youmind-mark\.png'\)/);
  assert.doesNotMatch(html, /\{\{[A-Z_]+\}\}/);
  assert.doesNotMatch(html, /Strivio/i);
  // Scenes are flat inline markup, so HyperFrames shows one timeline row per scene.
  const inside = html.slice(html.indexOf('<div id="sc-0"'), html.indexOf('<audio'));
  assert.doesNotMatch(inside.replace(/<div id="sc-\d+"[^>]*>|<\/div>/g, ''), /<(div|img|svg)\b/);
  assert.match(metadata.soundtrack, /^assets\/audio\/mix-[0-9a-f]{16}\.m4a$/);
});

test('the spotlight comes on with the first logo and goes out for the closing logo', () => {
  const { scenes } = timeline(readConfig());
  assert.deepEqual(scenes.map(s => s.lit), [false, false, true, true, true, true, true, true, false]);
  assert.deepEqual(scenes.map(s => s.overlap), [0, 0, 0, 0.4, 0.4, 0.4, 0, 0, 0]);
  const forced = timeline(normalizeConfig({ ...sample(), scenes: [{ type: 'kicker', text: 'Hi', light: true }, { type: 'logo' }] })).scenes;
  assert.deepEqual(forced.map(s => s.lit), [true, true]);
});

test('every scene type, card kind and glyph renders', () => {
  const scenes = [
    { type: 'kicker', text: 'Introducing' },
    ...['brand', 'app', ...glyphNames].map(icon => ({ type: 'icon', icon, duration: 0.6 })),
    { type: 'logo', name: 'A longer product name' },
    { type: 'island', title: 'Count', icon: 'bolt', value: { from: 1.5, to: 9.75 } },
    { type: 'widgets', title: 'Widgets', progress: { from: 0, to: 9, goal: 10, days: 6, dayAt: 1 }, streak: { value: '3 days', label: 'Streak' } },
    { type: 'card', kind: 'snapshot', title: 'Snap', name: 'Run', from: 1, to: 2 },
    { type: 'card', kind: 'progress', title: 'Prog', value: 5, goal: 4 }
  ];
  const { metadata, html } = build({ ...sample(), scenes }, { write: false });
  assert.deepEqual([...new Set(metadata.scenes.map(s => s.type))], sceneTypes);
  assert.match(html, /class="pic app" style="background-image:url\('assets\/brand\/youmind-app-icon\.png'\)"/);
  assert.match(html, /<b id="n-\d+">1\.50<\/b>/); // decimals follow the inputs
  assert.ok(!html.includes('tb-')); // no "then" headline unless asked
});

test('invalid configs are rejected with the field name', () => {
  const base = sample(), with1 = scene => ({ ...base, scenes: [scene] });
  assert.throws(() => normalizeConfig(with1({ type: 'zoom' })), /type must be one of/);
  assert.throws(() => normalizeConfig(with1({ type: 'kicker' })), /\.text must be text/);
  assert.throws(() => normalizeConfig(with1({ type: 'kicker', text: 'x', duration: 0.2 })), /duration/);
  assert.throws(() => normalizeConfig(with1({ type: 'icon', icon: 'rocket' })), /icon must be brand, app/);
  assert.throws(() => normalizeConfig(with1({ type: 'island', title: 'x', value: { from: 1 } })), /value\.to/);
  assert.throws(() => normalizeConfig(with1({ type: 'widgets', title: 'x', streak: { value: 'a', label: 'b' }, progress: { from: 1, to: 2, goal: 3, days: 7, dayAt: 1 } })), /day left/);
  assert.throws(() => normalizeConfig(with1({ type: 'card', kind: 'ring', title: 'x' })), /kind must be/);
  assert.throws(() => normalizeConfig(with1({ type: 'card', kind: 'snapshot', title: 'x', name: 'y', from: 1, to: 2, stats: [{}, {}, {}, {}] })), /up to 3/);
  assert.throws(() => normalizeConfig({ ...base, colors: { accent: 'red' } }), /colors\.accent/);
  assert.throws(() => normalizeConfig({ ...base, brand: { name: 'x', mark: 'logo.gif' } }), /brand\.mark/);
  assert.throws(() => build({ ...base, brand: { ...base.brand, mark: '../swap-list/assets/brand/youmind-app-icon.png' } }, { write: false }), /leaves the template/);
});
