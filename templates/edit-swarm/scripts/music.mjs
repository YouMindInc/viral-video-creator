// The built-in soundtrack: a 128 BPM F-minor electro groove, synthesised sample by sample (nothing to license).
// The beat grid is anchored on `drop` (the outro's brand card). Before `build` the desk grooves; from `build` a snare
// roll and a riser climb over a held Eb; at `drop` everything hits on Fm, and a final Fm9 rings out two bars later.
export const SR = 48000;
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mod = (a, n) => ((a % n) + n) % n;

// Chord tones (pads and arp) and the bass root, as MIDI notes.
const chords = {
  Fm: { root: 41, tones: [53, 56, 60, 65] },
  Db: { root: 37, tones: [49, 53, 56, 61] },
  Ab: { root: 44, tones: [51, 56, 60, 63] },
  Eb: { root: 39, tones: [51, 55, 58, 63] },
  Fm9: { root: 41, tones: [53, 56, 60, 63, 67] }
};
const progression = ['Fm', 'Db', 'Ab', 'Eb'];
const arpOrder = [0, 2, 1, 4, 3, 1, 2, 5];

function random(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
// Zero-delay state-variable filter (Cytomic); returns the low-pass or band-pass output.
function svf() {
  let ic1 = 0, ic2 = 0;
  return (x, fc, q, band = false) => {
    const g = Math.tan(Math.PI * clamp(fc, 20, SR * 0.45) / SR), k = 1 / q;
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return band ? v1 : v2;
  };
}
// Band-limited saw (polyBLEP).
function saw(freq, phase = 0) {
  let ph = phase;
  const dt = freq / SR;
  return () => {
    let t = ph, b = 0;
    if (t < dt) { t /= dt; b = t + t - t * t - 1; } else if (t > 1 - dt) { t = (t - 1) / dt; b = t * t + t + t + 1; }
    const v = 2 * ph - 1 - b;
    ph += dt; if (ph >= 1) ph -= 1;
    return v;
  };
}
// Freeverb-style room: eight damped combs into four allpasses.
function reverb(input, spread) {
  const out = new Float32Array(input.length);
  const combs = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map(d => ({ buf: new Float32Array(Math.round((d + spread) * SR / 44100)), i: 0, low: 0 }));
  const passes = [556, 441, 341, 225].map(d => ({ buf: new Float32Array(Math.round((d + spread) * SR / 44100)), i: 0 }));
  for (let n = 0; n < input.length; n++) {
    let acc = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.low = y * 0.72 + c.low * 0.28;
      c.buf[c.i] = input[n] + c.low * 0.86;
      c.i = (c.i + 1) % c.buf.length;
      acc += y;
    }
    acc /= 8;
    for (const p of passes) {
      const y = p.buf[p.i];
      p.buf[p.i] = acc + y * 0.5;
      p.i = (p.i + 1) % p.buf.length;
      acc = y - acc;
    }
    out[n] = acc;
  }
  return out;
}

export function compose({ duration, drop = null, build = null, bpm = 128, seed = 11 }) {
  const beat = 60 / bpm, N = Math.ceil(duration * SR);
  const rand = random(seed), noise = () => rand() * 2 - 1;
  // Buses: drums (dry), music (ducked by the kick), reverb and delay sends.
  const bus = () => [new Float32Array(N), new Float32Array(N)];
  const drums = bus(), music = bus(), rev = bus(), dly = bus();
  const duck = new Float32Array(N).fill(1);
  const put = (b, i, l, r) => { if (i >= 0 && i < N) { b[0][i] += l; b[1][i] += r; } };
  const pan = p => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];
  const at = t => Math.round(t * SR);

  function kick(t0, gain = 0.95) {
    const i0 = at(t0); let ph = 0;
    for (let j = 0; j < 0.42 * SR; j++) {
      const t = j / SR, f = 44 + 125 * Math.exp(-t * 32);
      ph += 2 * Math.PI * f / SR;
      const v = (Math.tanh(1.9 * Math.sin(ph) * Math.exp(-t * 6.5)) * 0.92 + noise() * Math.exp(-t * 700) * 0.22) * gain;
      put(drums, i0 + j, v, v);
    }
    // Sidechain: the music dips under each kick and swells back.
    for (let j = 0; j < 0.26 * SR; j++) {
      const i = i0 + j, g = 1 - 0.8 * (1 - j / (0.26 * SR)) ** 2;
      if (i >= 0 && i < N && g < duck[i]) duck[i] = g;
    }
  }
  function clap(t0, gain = 0.42, send = 0.3) {
    const i0 = at(t0), f = svf(), hits = [0, 0.011, 0.023, 0.034];
    for (let j = 0; j < 0.32 * SR; j++) {
      const t = j / SR;
      let env = Math.exp(-(t - 0.034) * 16) * (t >= 0.034 ? 1 : 0);
      for (const h of hits.slice(0, 3)) if (t >= h && t < h + 0.011) env = Math.max(env, Math.exp(-(t - h) * 160));
      const v = f(noise(), 1350, 1.1, true) * env * gain * 2.2;
      put(drums, i0 + j, v, v); put(rev, i0 + j, v * send, v * send);
    }
  }
  function snare(t0, gain) {
    const i0 = at(t0), f = svf(); let ph = 0;
    for (let j = 0; j < 0.14 * SR; j++) {
      const t = j / SR; ph += 2 * Math.PI * 195 / SR;
      const v = (f(noise(), 2400, 0.8, true) * 1.6 * Math.exp(-t * 26) + Math.sin(ph) * 0.5 * Math.exp(-t * 45)) * gain;
      put(drums, i0 + j, v, v); put(rev, i0 + j, v * 0.25, v * 0.25);
    }
  }
  function hat(t0, gain, open = false, p = 0.2) {
    const i0 = at(t0), f = svf(), [l, r] = pan(p); let prev = 0, hp = 0;
    for (let j = 0; j < (open ? 0.22 : 0.05) * SR; j++) {
      const t = j / SR, x = noise();
      hp = 0.82 * (hp + x - prev); prev = x;
      const v = (hp * 0.6 + f(hp, 9500, 1.4, true)) * Math.exp(-t * (open ? 15 : 85)) * gain;
      put(drums, i0 + j, v * l, v * r);
    }
  }
  function bass(t0, midi, len, gain) {
    const i0 = at(t0), osc = saw(mtof(midi)), f = svf(), w = 2 * Math.PI * mtof(midi) / SR;
    for (let j = 0; j < (len + 0.02) * SR; j++) {
      const t = j / SR, env = Math.min(1, t / 0.003) * (t > len ? Math.max(0, 1 - (t - len) / 0.02) : 1);
      const v = (Math.sin(w * j) * 0.62 + f(osc(), 170 + 1500 * Math.exp(-t * 24), 0.85) * 0.55) * env * gain;
      put(music, i0 + j, v, v);
    }
  }
  function pluck(t0, midi, gain, cut, p = 0, len = 0.2) {
    const i0 = at(t0), a = saw(mtof(midi) * 1.0035, rand()), b = saw(mtof(midi) / 1.0035, rand()), f = svf(), [l, r] = pan(p);
    for (let j = 0; j < (len + 0.05) * SR; j++) {
      const t = j / SR, env = Math.min(1, t / 0.002) * Math.exp(-t * 13) * (t > len ? Math.max(0, 1 - (t - len) / 0.05) : 1);
      const v = f((a() + b()) * 0.5, 260 + cut * Math.exp(-t * 20), 2.2) * env * gain;
      put(music, i0 + j, v * l, v * r); put(dly, i0 + j, v * 0.5 * l, v * 0.5 * r);
    }
  }
  // Detuned saw stack per note, filtered per channel; `cut` may be a function of time for sweeps.
  function saws(t0, notes, len, { gain, cut, attack = 0.006, release = 0.35, send = 0.35, width = 0.85, sustain = 0.75 }) {
    const i0 = at(t0), total = Math.ceil((len + release) * SR), cents = [-16, -8, 0, 8, 16];
    const voices = notes.flatMap(m => cents.map((c, v) => ({ osc: saw(mtof(m) * 2 ** (c / 1200), rand()), pan: pan((v / 2 - 1) * width) })));
    const fl = svf(), fr = svf(), cutAt = typeof cut === 'function' ? cut : () => cut, norm = 1 / Math.sqrt(voices.length);
    for (let j = 0; j < total; j++) {
      const t = j / SR;
      const env = Math.min(1, t / attack) * (sustain + (1 - sustain) * Math.exp(-t * 4)) * (t > len ? Math.max(0, 1 - (t - len) / release) ** 2 : 1);
      let l = 0, r = 0;
      for (const v of voices) { const s = v.osc(); l += s * v.pan[0]; r += s * v.pan[1]; }
      const c = cutAt(t);
      l = fl(l * norm, c, 0.9) * env * gain; r = fr(r * norm, c, 0.9) * env * gain;
      put(music, i0 + j, l, r); put(rev, i0 + j, l * send, r * send);
    }
  }
  function riser(a, b) {
    const fl = svf(), fr = svf(), i0 = at(a), len = Math.max(1, at(b) - i0);
    for (let j = 0; j < len; j++) {
      const p = j / len, fc = 350 * (9000 / 350) ** p, amp = 0.04 + 0.34 * p * p;
      const l = fl(noise(), fc, 2.6, true) * amp, r = fr(noise(), fc, 2.6, true) * amp;
      const tone = Math.sin(2 * Math.PI * (160 * j / SR + 700 * p * p * (len / SR) / 3)) * 0.06 * p;
      put(drums, i0 + j, l + tone, r + tone); put(rev, i0 + j, l * 0.4, r * 0.4);
    }
  }
  function impact(t0, gain = 1) {
    const i0 = at(t0); let ph = 0; let prevL = 0, prevR = 0, hl = 0, hr = 0;
    for (let j = 0; j < 1.8 * SR; j++) {
      const t = j / SR, f = 30 + 60 * Math.exp(-t * 3.2);
      ph += 2 * Math.PI * f / SR;
      const sub = Math.sin(ph) * Math.exp(-t * 2.4) * 0.8 * (t < 1.4 ? 1 : 0);
      const xl = noise(), xr = noise();
      hl = 0.9 * (hl + xl - prevL); prevL = xl; hr = 0.9 * (hr + xr - prevR); prevR = xr;
      const crash = Math.exp(-t * 2.6) * 0.26;
      put(drums, i0 + j, (sub + hl * crash) * gain, (sub + hr * crash) * gain);
      put(rev, i0 + j, hl * crash * 0.6, hr * crash * 0.6);
    }
  }

  // ---- Arrangement ----
  const anchor = drop ?? 0, tOf = k => anchor + k * beat;
  const buildAt = drop !== null ? (build ?? drop - 2 * beat) : Infinity;
  const dropBeats = drop !== null ? clamp(Math.floor((duration - drop - 0.9) / beat), 0, 4) : 0;
  const endHit = drop !== null ? drop + dropBeats * beat : null;
  const swing = s => (s % 2 ? beat * 0.03 : 0);
  const chordAt = k => drop !== null && tOf(k) >= drop ? (k < 2 ? 'Fm' : 'Db') : progression[mod(Math.floor(k / 2), 4)];
  const first = Math.floor((0 - anchor) / beat) - 1, last = Math.ceil((duration - anchor) / beat);
  const deskEnd = drop !== null ? buildAt : duration;

  for (let k = first; k <= last; k++) {
    const t = tOf(k), m = mod(k, 4);
    const inDesk = t < deskEnd, inBuild = drop !== null && t >= buildAt - beat * 0.5 && t < drop && !inDesk, inDrop = drop !== null && t >= drop && t < endHit;
    if (t > duration) break;
    const chord = chords[inBuild ? 'Eb' : chordAt(k)];
    const arp = [...chord.tones.slice(0, 4), chord.tones[0] + 12, chord.tones[1] + 12];
    if (inDesk || inDrop) {
      const loud = inDrop ? 1.15 : 1, progress = drop !== null ? clamp(t / deskEnd, 0, 1) : clamp(t / duration, 0, 1);
      kick(t, inDrop ? 0.95 : 0.8);
      if (m === 1 || m === 3) clap(t, inDrop ? 0.5 : 0.36);
      for (let s = 0; s < 4; s++) {
        const ts = t + s * beat / 4 + swing(s);
        if (s === 2) hat(ts, 0.13 * loud, true, -0.25); else hat(ts, [0.15, 0.07, 0, 0.09][s] * loud, false, 0.3);
        const cut = inDrop ? 5200 : 900 + 2600 * progress;
        pluck(ts, arp[arpOrder[mod(k * 4 + s, 8)]] + 12, inDrop ? 0.17 : 0.13, cut, s % 2 ? 0.45 : -0.45);
      }
      bass(t + beat / 4 + swing(1), chord.root, beat / 4 * 0.7, 0.32 * loud);
      bass(t + beat / 2, chord.root, beat / 4 * 0.9, 0.5 * loud);
      bass(t + beat * 3 / 4 + swing(3), chord.root + 12, beat / 4 * 0.7, 0.34 * loud);
      if (inDesk && mod(k, 2) === 0) saws(t, chord.tones, beat * 2, { gain: 0.1, cut: 1300, attack: 0.04, release: 0.25, send: 0.3 });
    }
    if (inBuild && t >= buildAt - beat * 0.5) {
      // Kick only on the first build beat, bass eighths, the arp opening up.
      const p0 = clamp((t - buildAt) / (drop - buildAt), 0, 1);
      if (drop - t > beat * 1.5) { kick(t); bass(t + beat / 2, chord.root, beat / 2 * 0.9, 0.45); }
      for (let s = 0; s < 4; s++) {
        const ts = t + s * beat / 4;
        if (ts < drop - beat / 8) pluck(ts, arp[arpOrder[mod(k * 4 + s, 8)]] + 12, 0.13 + 0.06 * p0, 3500 + 4000 * p0, s % 2 ? 0.5 : -0.5);
      }
    }
  }
  if (drop !== null) {
    // Build: held Eb swelling open, snare roll 16ths then 32nds, riser into a short gap before the drop.
    const gap = drop - beat / 8, span = Math.max(0.2, gap - buildAt);
    saws(buildAt, chords.Eb.tones, span, { gain: 0.16, cut: t => 600 + 5200 * (t / span) ** 2, attack: span * 0.6, release: 0.05, send: 0.4, sustain: 1 });
    for (let t = buildAt; t < gap - 0.01;) {
      const p = (t - buildAt) / span;
      snare(t, 0.12 + 0.4 * p * p);
      t += drop - t > beat ? beat / 4 : beat / 8;
    }
    riser(buildAt, gap);
    // Drop: impact, pumping supersaw chords.
    impact(drop);
    for (let k = 0; k < dropBeats; k += 2) saws(tOf(k), chords[chordAt(k)].tones, beat * Math.min(2, dropBeats - k) - 0.02, { gain: 0.32, cut: 5600, release: 0.12, send: 0.32, width: 1 });
    // Final Fm9 that rings out.
    if (endHit < duration - 0.2) {
      kick(endHit, 1);
      impact(endHit, 0.75);
      const ring = Math.max(0.3, duration - endHit - 0.2);
      saws(endHit, chords.Fm9.tones, ring * 0.35, { gain: 0.26, cut: t => 600 + 4800 * Math.exp(-t * 1.6), release: ring * 0.65, send: 0.55, width: 1, sustain: 0.6 });
      bass(endHit, chords.Fm9.root, Math.min(1.2, ring), 0.45);
    }
  }

  // ---- Mix: ducked music, ping-pong delay (dotted eighth), room, soft clip ----
  const out = bus();
  const D = Math.round(beat * 0.75 * SR), dl = new Float32Array(D), dr = new Float32Array(D);
  let di = 0, lowL = 0, lowR = 0;
  for (let n = 0; n < N; n++) {
    const yl = dl[di], yr = dr[di];
    lowL += (yr - lowL) * 0.35; lowR += (yl - lowR) * 0.35;
    dl[di] = dly[0][n] + dly[1][n] + lowL * 0.4; dr[di] = lowR * 0.4;
    di = (di + 1) % D;
    out[0][n] = drums[0][n] + music[0][n] * duck[n] + yl * 0.32; out[1][n] = drums[1][n] + music[1][n] * duck[n] + yr * 0.32;
    rev[0][n] += yl * 0.15; rev[1][n] += yr * 0.15;
  }
  const wetL = reverb(rev[0], 0), wetR = reverb(rev[1], 23);
  let peak = 0;
  for (let n = 0; n < N; n++) {
    out[0][n] = Math.tanh((out[0][n] + wetL[n] * 0.9) * 1.1); out[1][n] = Math.tanh((out[1][n] + wetR[n] * 0.9) * 1.1);
    peak = Math.max(peak, Math.abs(out[0][n]), Math.abs(out[1][n]));
  }
  // Peak at -1 dBFS, 5 ms fade in, 250 ms fade out.
  const gain = peak > 0 ? 0.89 / peak : 1, fadeIn = 0.005 * SR, fadeOut = 0.25 * SR;
  for (let n = 0; n < N; n++) {
    const g = gain * Math.min(1, n / fadeIn) * Math.min(1, (N - n) / fadeOut);
    out[0][n] *= g; out[1][n] *= g;
  }
  return { left: out[0], right: out[1] };
}

// 16-bit stereo PCM WAV.
export function wav(left, right) {
  const n = left.length, data = Buffer.alloc(44 + n * 4);
  data.write('RIFF', 0); data.writeUInt32LE(36 + n * 4, 4); data.write('WAVE', 8); data.write('fmt ', 12);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22); data.writeUInt32LE(SR, 24);
  data.writeUInt32LE(SR * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    data.writeInt16LE(Math.round(clamp(left[i], -1, 1) * 32767), 44 + i * 4);
    data.writeInt16LE(Math.round(clamp(right[i], -1, 1) * 32767), 46 + i * 4);
  }
  return data;
}
