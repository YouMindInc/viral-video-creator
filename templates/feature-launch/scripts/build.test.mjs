import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, sceneTypes, resultKinds, platforms, readConfig, normalizeConfig, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const planOf = html => JSON.parse(/var plan = (\{.*\});/.exec(html)[1]);

test('the bundled sample uses every scene type and result kind, back to back, at the reference length', () => {
  const { metadata, config } = build(readConfig(), { write: false });
  assert.deepEqual([...new Set(metadata.scenes.map(s => s.type))].sort(), [...sceneTypes].sort());
  assert.deepEqual(config.scenes.filter(s => s.type === 'demo').map(s => s.demo.result.kind).sort(), [...resultKinds].sort());
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || Math.abs(s.start - metadata.scenes[i - 1].end) < 1e-9));
  assert.ok(Math.abs(metadata.duration - 52.5) < 0.01, 'sample keeps the 52.5 s reference timing');
  assert.equal(metadata.width, 1920);
});

test('the output is self-contained: no unfilled fields, every referenced file exists', () => {
  const { html } = build(readConfig(), { write: false });
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
  for (const [, file] of html.matchAll(/url\('(assets\/[^']+)'\)/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
  for (const id of Object.keys(platforms)) assert.match(html, new RegExp('\\.pf-' + id + '\\{'));
});

test('a scene with a new duration stretches its beats to fit', () => {
  const c = sample();
  c.scenes[0].duration = 6.6;
  const { metadata, html } = build(c, { write: false });
  const first = planOf(html).steps.filter(s => s.s === '#s0-c6');
  assert.ok(Math.abs(metadata.scenes[0].end - 6.6) < 1e-9);
  assert.ok(Math.abs(first[0].t - (1.15 + 6 * 0.14) * 2) < 0.01, 'the last cover arrives twice as late');
});

test('the end card closes on the brand logo: the card clears, then the mark and name come in', () => {
  const { html } = build(readConfig(), { write: false });
  const steps = planOf(html).steps, clear = steps.find(s => s.s.startsWith('#s8-pill')), mark = steps.find(s => s.s === '#s8-mark');
  assert.match(html, /id="s8-mark" class="en-mark" style="width:\d+px;background-image:url\('assets\/brand\/youmind-mark\.png'\)"/);
  assert.match(html, /<span id="s8-name" class="en-name">YouMind<\/span>/);
  assert.ok(clear.v.opacity === 0 && mark.t > clear.t);
});

test('every timed step lands inside its scene', () => {
  const { metadata, html } = build(readConfig(), { write: false });
  for (const s of planOf(html).steps) {
    const scene = /^#(s\d+)/.exec(s.s)?.[1];
    if (!scene) continue;
    const { start, end } = metadata.scenes[Number(scene.slice(1))];
    assert.ok(s.t >= start - 1e-6 && s.t <= end + 1e-6, s.s + ' at ' + s.t + ' is outside ' + start + '–' + end);
  }
});

test('config errors name the scene and field', () => {
  const bad = (edit, pattern) => { const c = sample(); edit(c); assert.throws(() => normalizeConfig(c), pattern); };
  bad(c => { c.scenes[0].type = 'nope'; }, /scenes\[0\]\.type/);
  bad(c => { c.scenes[1].platforms = ['myspace']; }, /platforms\[0\] must be one of/);
  bad(c => { c.scenes[2].result.kind = 'poll'; }, /result\.kind must be one of/);
  bad(c => { c.scenes[5].result.pick = 9; }, /pick must be an ad index/);
  bad(c => { c.scenes[6].result.topics[0].note = 12; }, /note must be a note index/);
  bad(c => { c.scenes[3].tint = ['pink']; }, /tint must be two/);
  bad(c => { c.scenes[0].cards[0].media = 'cover.mp4'; }, /must be an image\./);
  bad(c => { c.scenes[8].logo.at = 9.8; }, /logo\.at must be/);
  bad(c => { c.scenes[8].logo.mark = 'logo.mp4'; }, /logo\.mark must be an image/);
});
