import assert from 'node:assert/strict';
import audio from './audio.js';
import { orbAt } from './app/ambient.js';
import { parseTrackId, parseTime, fmt, gain, dominantColor, duckStep, unseen, parseLrc, lineAt, unitTimes, isStretched, heldExtra, parseYrc, isHeld, stretchOf, trackClock, summarize, fmtListen, hourKey } from './app/util.js';

const id = '4cOdK2wGLETKBW3PvgPWqT';
assert.equal(parseTrackId(`https://open.spotify.com/track/${id}?si=abc`), id);
assert.equal(parseTrackId(`https://open.spotify.com/intl-de/track/${id}`), id);
assert.equal(parseTrackId(`spotify:track:${id}`), id);
assert.equal(parseTrackId('https://open.spotify.com/album/xyz'), null);

assert.equal(parseTime('1:23'), 83000);
assert.equal(parseTime('45'), 45000);
assert.equal(parseTime('0:01.5'), 1500);
assert.equal(parseTime(''), null);
assert.ok(isNaN(parseTime('abc')));
assert.ok(isNaN(parseTime('1:2:3')));

assert.equal(fmt(83000), '1:23');
assert.equal(fmt(null), '–');

const t = { start: 10000, end: 70000, fadeIn: 4000, fadeOut: 10000 };
assert.equal(gain(10000, t), 0);
assert.equal(gain(12000, t), 0.5);
assert.equal(gain(40000, t), 1);
assert.equal(gain(65000, t), 0.5);
assert.equal(gain(71000, t), 0);
assert.equal(gain(5000, { end: 9000 }), 1);

const px = (rgb, n) => Array.from({ length: n }, () => [...rgb, 255]).flat();
assert.equal(dominantColor(new Uint8ClampedArray(px([220, 30, 30], 50))), '#dc1e1e');
assert.equal(dominantColor(new Uint8ClampedArray([...px([128, 128, 128], 90), ...px([20, 60, 220], 10)])), '#143cdc');
assert.equal(dominantColor(new Uint8ClampedArray(px([128, 128, 128], 50))), null);

let d = 1;
for (let k = 0; k < 3; k++) d = duckStep(d, 0.3);
assert.ok(d < 0.35, 'ducks within ~600ms');
for (let k = 0; k < 5; k++) d = duckStep(d, 1);
assert.ok(d > 0.5 && d < 1, 'recovers gradually');

const pls = [{ tracks: [{ id: 'a' }] }];
assert.deepEqual(unseen([{ id: 'a' }, { id: 'b' }, { id: 'b' }, { id: 'c' }], pls).map((t) => t.id), ['b', 'c']);
assert.deepEqual(unseen([{ id: 'x' }, { id: 'x' }], []).map((t) => t.id), ['x']);

const lrc = parseLrc('[ar: x]\n[00:01.50] Hello\n[00:03.00][00:10.00] Again\n[00:05.25]');
assert.deepEqual(lrc, [{ t: 1500, text: 'Hello' }, { t: 3000, text: 'Again' }, { t: 5250, text: '' }, { t: 10000, text: 'Again' }]);
assert.equal(lineAt(lrc, 1000), -1);
assert.equal(lineAt(lrc, 3000), 1);
assert.equal(lineAt(lrc, 99999), 3);

const ut = unitTimes([2, 2], 1000, 1650); // short gap limits the line to 500 ms
assert.deepEqual(ut, [{ t: 1000, d: 250 }, { t: 1250, d: 250 }]);
const capped = unitTimes([5], 0, 60000);
assert.equal(capped[0].d, 950, 'long gaps do not stretch the line');

assert.ok(isStretched('yeahhh') && isStretched('Nooo') && isStretched('ooooh'));
assert.ok(!isStretched('hello') && !isStretched('ooh') && !isStretched('...'));
assert.equal(heldExtra([{ t: 0, d: 1000 }], 3400), 2000);
assert.equal(heldExtra([{ t: 0, d: 1000 }], 1500), 0, 'no real pause');
assert.equal(heldExtra([{ t: 0, d: 1000 }], 9000), 0, 'instrumental break');

// sample copied from a real NetEase response (Blinding Lights)
const yrc = [
  '{"t":0,"c":[{"tx":"制作人: "}]}',
  '[32820,4800](32820,540,0)Maybe (33360,120,0)you (33480,180,0)can (33660,240,0)show (33900,330,0)me (34230,390,0)how(34620,120,0)to (34740,900,0)love(35640,30,0), (35670,1950,0)maybe',
  '[30150,2610](30150,240,0)I\'ve (30390,210,0)been (31410,420,0)long (31830,930,0)enough',
].join('\n');
const yl = parseYrc(yrc, '[00:30.15]I\'ve been long enough\n[00:32.82]Maybe you can show me how to love, maybe');
assert.equal(yl.length, 2, 'metadata line ignored');
assert.equal(yl[0].t, 30150, 'sorted by time');
assert.equal(yl[1].text, 'Maybe you can show me how to love, maybe', 'glued "how"+"to" gets its space back');
assert.deepEqual(yl[1].words.at(-1), { t: 35670, d: 1950, text: 'maybe' });
const word = (text, d) => ({ text, d });
assert.ok(isHeld(word('maybe', 1950)) && isHeld(word('love', 900)));
assert.ok(!isHeld(word('enough', 930)) && !isHeld(word('withdrawals', 1410)) && !isHeld(word('me ', 330)));

assert.equal(stretchOf(600, 5), 0, 'normal word: no stretch');
assert.equal(stretchOf(1950, 5), 0.9, '"maybe" held ~2 s: strong stretch');
assert.equal(stretchOf(5000, 3), 1, 'capped');

let ck = trackClock(null, { position: 10000, paused: false }, 0, 0);
assert.equal(ck.pos, 10000);
ck = trackClock(ck, { position: 10000, paused: false }, 200, 200); // stale repeat: keep counting
assert.equal(ck.pos, 10200, 'stale SDK position does not pull the clock back');
ck = trackClock(ck, { position: 10350, paused: false }, 400, 400); // fresh, close: stay smooth
assert.equal(ck.pos, 10400);
ck = trackClock(ck, { position: 60000, paused: false }, 600, 600); // seek: jump
assert.equal(ck.pos, 60000);
assert.equal(trackClock(null, { position: 60100, paused: false, timestamp: 500 }, 800, 800).pos, 60400, 'uses state timestamp when present');
assert.equal(trackClock(ck, { position: 61000, paused: true }, 800, 800).pos, 61000, 'pause takes the real position');

for (let k = 0; k < 400; k++) {
  const o = orbAt(k % 6 * 1.7 + 0.3, k * 3.7);
  assert.ok(o.x > 0.1 && o.x < 0.9 && o.y > 0.1 && o.y < 0.9, 'orbs stay inside the window');
}

// statistics: Wed 2026-12-09 21:xx and Thu 2026-12-10 08:xx, plus one old entry
const now = new Date(2026, 11, 10, 12);
const st = {
  hours: { [hourKey(new Date(2026, 11, 9, 21))]: 30 * 60000, [hourKey(new Date(2026, 11, 10, 8))]: 10 * 60000, '2026-01-01 10': 99 * 60000 },
  plays: [
    { id: 'a', at: new Date(2026, 11, 9, 21).getTime(), ms: 200000 },
    { id: 'a', at: new Date(2026, 11, 10, 8).getTime(), ms: 180000 },
    { id: 'b', at: new Date(2026, 11, 10, 8).getTime(), ms: 10000 }, // skipped after 10 s: not a play
  ],
  meta: { a: { artists: 'overtonight, someone' }, b: { artists: 'x' } },
};
const w = summarize(st, 7, now);
assert.equal(w.total, 40 * 60000, 'old hours fall outside the 7-day window');
assert.equal(w.plays, 2);
assert.equal(w.unique, 1);
assert.equal(w.peakHour, 21);
assert.equal(w.peakWeekday, 2, 'Wednesday (Monday = 0)');
assert.equal(w.byDay.length, 7);
assert.equal(w.byDay.at(-1).ms, 10 * 60000, 'today is last');
assert.deepEqual(w.topArtists, [{ name: 'overtonight', ms: 380000 }]);
assert.equal(summarize(st, 0, now).total, 139 * 60000, 'all time includes everything');
assert.equal(fmtListen(42 * 60000), '42 min');
assert.equal(fmtListen(192 * 60000), '3 h 12 min');

// held-note detection on synthetic "voices": a tone with harmonics, like a sung vowel
const tone = (f0, ms, phase = 0) => Float32Array.from({ length: audio.N }, (_, i) => {
  const t = (i + phase) / audio.RATE;
  return 0.3 * Math.sin(2 * Math.PI * f0 * t) + 0.2 * Math.sin(4 * Math.PI * f0 * t) + 0.1 * Math.sin(6 * Math.PI * f0 * t);
});
const p220 = audio.analyzeFrame(tone(220));
assert.ok(Math.abs(p220.pitch - 220) < 4, `pitch ~220 Hz, got ${p220.pitch}`);
const runHold = (frames) => frames.reduce((s, f) => audio.holdStep(s, f, 32), { avg: 0, last: 0, run: 0, held: false });
const steady = Array.from({ length: 20 }, (_, k) => audio.analyzeFrame(tone(220, 0, k * audio.HOP)));
assert.ok(runHold(steady).held, 'steady sung note is held');
const sliding = Array.from({ length: 20 }, (_, k) => audio.analyzeFrame(tone(180 * 1.06 ** k, 0, k * audio.HOP)));
assert.ok(!runHold(sliding).held, 'moving melody is not held');
const silence = Array.from({ length: 20 }, () => audio.analyzeFrame(new Float32Array(audio.N)));
assert.ok(!runHold(silence).held, 'silence is not held');

console.log('ok');
