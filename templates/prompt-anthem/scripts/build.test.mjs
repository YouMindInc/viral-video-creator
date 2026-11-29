import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { root, sceneTypes, readConfig, normalizeConfig, build } from './build.mjs';

const sample = () => JSON.parse(fs.readFileSync(path.join(root, 'template.json'), 'utf8'));
const layers = html => [...html.matchAll(/<div id="s\d+(?:-over)?" class="(?:scene|over)[^"]*clip"[^>]*>([\s\S]*?)<\/div>\n/g)].map(m => m[1]);
const planOf = html => JSON.parse(/var plan = (\{.*\});/.exec(html)[1]);

test('the bundled sample uses every scene type, back to back', () => {
  const { metadata, html } = build(readConfig(), { write: false });
  assert.deepEqual([...new Set(metadata.scenes.map(s => s.type))].sort(), [...sceneTypes].sort());
  metadata.scenes.forEach((s, i) => assert.ok(i === 0 || Math.abs(s.start - metadata.scenes[i - 1].end) < 1e-9));
  assert.equal(metadata.width, 1920);
  assert.ok(fs.existsSync(path.join(root, metadata.soundtrack)));
  assert.doesNotMatch(html, /\{\{[A-Z0-9_]+\}\}/);
});

test('scene layers hold plain spans only; media are their own clips', () => {
  const { html } = build(readConfig(), { write: false });
  for (const body of layers(html)) assert.doesNotMatch(body, /<(div|svg|img|video)\b/);
  assert.match(html, /<span id="s\d+-m0" class="clip media win"[^>]*data-start=/);
});

test('soft shapes are images, not CSS gradients or blur filters', () => {
  const { html } = build(readConfig(), { write: false });
  const css = /<style>([\s\S]*?)<\/style>/.exec(html)[1];
  assert.equal((css.match(/radial-gradient/g) || []).length, 2, 'only the dot mask uses radial gradients');
  assert.doesNotMatch(css + html, /filter:\s*blur/);
  for (const [, file] of html.matchAll(/url\('(assets\/stills\/[^']+)'\)/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
});

test('the intro holds each beat, and typed prompts finish before their send', () => {
  const { metadata, html } = build(readConfig(), { write: false });
  const plan = planOf(html), intro = metadata.scenes[0];
  const typed = plan.steps.filter(s => s.k === 'text');
  assert.ok(typed.length >= 8);
  const word = plan.steps.find(s => s.k === 'to' && s.s === '#s0-orb' && s.v.scale > 10);
  assert.ok(word.t - intro.start >= 1.3, 'the word stays up before the orb zooms');
  for (const t of typed) assert.ok(t.t + t.d <= metadata.duration);
});

test('config errors name the scene and field', () => {
  const bad = (edit, pattern) => { const c = sample(); edit(c); assert.throws(() => normalizeConfig(c), pattern); };
  bad(c => { c.scenes[0].type = 'nope'; }, /scenes\[0\]\.type/);
  bad(c => { c.scenes[0].word = 'Y{o}{u}'; }, /at most one \{letter\}/);
  bad(c => { c.scenes[4].pick = 7; }, /pick must be an item index/);
  bad(c => { c.scenes[7].zoom = { x: 2, y: 0.5, scale: 1.5 }; }, /zoom needs x and y/);
  bad(c => { c.scenes[3].media = 'notes.txt'; }, /must be an image or a video/);
  bad(c => { c.colors = { accent: 'violet' }; }, /#RRGGBB/);
});
