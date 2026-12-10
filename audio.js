// Held-note detection from raw audio (runs in the main process on EyezIfy's own playback).
// A held note = loud in the vocal band with a steady pitch for a while.
// shortcut: works on the full mix, so a long steady synth or bass note can also count as "held";
// the lyrics side only uses it when the estimated word should already be over, which filters most of that.

const RATE = 16000;
const N = 2048; // ~128 ms window, 7.8 Hz bins
const HOP = 512; // analyse every 32 ms
const BIN = RATE / N;
const hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));

// in-place iterative radix-2 FFT
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
        const a = i + k, b = a + len / 2;
        const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
      }
    }
  }
}

// One window of samples (-1..1) -> { energy in 200–3000 Hz, pitch in Hz (0 if none) }
function analyzeFrame(x) {
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = (x[i] || 0) * hann[i];
  fft(re, im);
  const mag = new Float64Array(N / 2);
  for (let k = 0; k < N / 2; k++) mag[k] = Math.hypot(re[k], im[k]);
  let energy = 0;
  for (let k = Math.ceil(200 / BIN); k <= Math.floor(3000 / BIN); k++) energy += mag[k] * mag[k];
  energy /= N;
  // harmonic product spectrum: the fundamental lines up with its 2nd and 3rd harmonics
  let best = 0;
  let bk = 0;
  for (let k = Math.ceil(100 / BIN); k <= Math.floor(1000 / BIN); k++) {
    const v = mag[k] * mag[2 * k] * mag[3 * k];
    if (v > best) { best = v; bk = k; }
  }
  let pitch = 0;
  if (bk > 0 && best > 0) {
    const a = mag[bk - 1], b = mag[bk], c = mag[bk + 1];
    const den = a - 2 * b + c;
    pitch = (bk + (den ? (0.5 * (a - c)) / den : 0)) * BIN;
  }
  return { energy, pitch };
}

// state { avg, last, run, held } + frame + ms since last frame -> next state
function holdStep(s, f, dt) {
  const avg = s.avg ? s.avg * 0.97 + f.energy * 0.03 : f.energy;
  const loud = f.energy > 1e-7 && f.energy > avg * 0.5;
  const stable = s.last > 0 && f.pitch > 0 && Math.abs(f.pitch - s.last) / s.last < 0.03;
  const run = loud && stable ? s.run + dt : 0;
  return { avg, last: f.pitch, run, held: run >= 300 };
}

module.exports = { RATE, N, HOP, analyzeFrame, holdStep };
