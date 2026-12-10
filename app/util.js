// Pure helpers, shared by the app and test.mjs.

// Accepts open.spotify.com/track/ID (with or without intl-xx/ and ?si=) and spotify:track:ID.
export function parseTrackId(s) {
  const m = String(s).match(/track[/:]([A-Za-z0-9]{22})/);
  return m ? m[1] : null;
}

// "1:23" -> 83000, "45" -> 45000, "" -> null, garbage -> NaN
export function parseTime(s) {
  s = String(s ?? '').trim();
  if (!s) return null;
  const parts = s.split(':');
  if (parts.length > 2 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return NaN;
  const [m, sec] = parts.length === 2 ? parts : [0, parts[0]];
  return Math.round((Number(m) * 60 + Number(sec)) * 1000);
}

export function fmt(ms) {
  if (ms == null || isNaN(ms)) return '–';
  const t = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

// Volume factor 0..1 at position pos (ms) for a track with start/end/fadeIn/fadeOut (ms).
export function gain(pos, { start = 0, end, fadeIn = 0, fadeOut = 0 }) {
  let g = 1;
  if (fadeIn > 0) g = Math.min(g, (pos - start) / fadeIn);
  if (fadeOut > 0 && end != null) g = Math.min(g, (end - pos) / fadeOut);
  return Math.max(0, Math.min(1, g));
}

// Most prominent vivid color of RGBA pixel data, as #rrggbb; null for grey/black/white covers.
// Pixels are bucketed by hue and weighted by saturation, so a small vivid area beats a big dull one.
export function dominantColor(data) {
  const buckets = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const v = max / 255, s = max ? (max - min) / max : 0;
    if (s < 0.25 || v < 0.2) continue;
    let h = max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min);
    h = ((h * 60) + 360) % 360;
    const k = buckets[Math.floor(h / 30) % 12], w = s * s * v;
    k.w += w; k.r += r * w; k.g += g * w; k.b += b * w;
  }
  const best = buckets.reduce((a, c) => (c.w > a.w ? c : a));
  if (best.w < 0.5) return null;
  return '#' + [best.r, best.g, best.b].map((c) => Math.round(c / best.w).toString(16).padStart(2, '0')).join('');
}

// One 200 ms step of the ducking volume: drop quickly, recover slowly.
export function duckStep(cur, target) {
  return cur + (target - cur) * (target < cur ? 0.6 : 0.12);
}

// Tracks whose id is in none of the playlists, without duplicates (keeps first occurrence).
export function unseen(tracks, playlists) {
  const seen = new Set(playlists.flatMap((p) => p.tracks.map((t) => t.id)));
  return tracks.filter((t) => !seen.has(t.id) && seen.add(t.id));
}

// LRC "[01:23.45] text" -> [{ t: ms, text }] sorted by time; a line may carry several time tags.
export function parseLrc(lrc) {
  const out = [];
  for (const line of String(lrc ?? '').split('\n')) {
    const text = line.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)) out.push({ t: Math.round((m[1] * 60 + Number(m[2])) * 1000), text });
  }
  return out.sort((a, b) => a.t - b.t);
}

// Index of the line being sung at pos (ms), -1 before the first line.
export function lineAt(lines, pos) {
  let i = -1;
  while (i + 1 < lines.length && lines[i + 1].t <= pos) i++;
  return i;
}

// Estimated start/duration (ms) of each word or letter in a lyric line. LRC only times lines,
// so the line's sung time is split by unit length. Capped so long instrumental gaps don't stretch it.
export function unitTimes(lengths, start, next) {
  const total = lengths.reduce((a, n) => a + n, 0) || 1;
  const gap = (next ?? start + 6000) - start;
  const dur = Math.max(300, Math.min(gap - 150, total * 90 + 500));
  let acc = 0;
  return lengths.map((n) => {
    const r = { t: start + (dur * acc) / total, d: (dur * n) / total };
    acc += n;
    return r;
  });
}

// Words written stretched ("yeahhh", "nooo"): some letter repeated 3+ times in a row.
export const isStretched = (word) => /(\p{L})\1{2,}/iu.test(word);

// Extra ms the line's last word is probably held: the pause before the next line, minus breathing room.
// shortcut: pauses over ~4 s are treated as instrumental breaks, not held notes.
export function heldExtra(times, next) {
  const last = times[times.length - 1];
  if (!last || next == null) return 0;
  const spare = next - (last.t + last.d) - 400;
  return spare > 800 && spare < 4000 ? Math.min(spare, 2500) : 0;
}

// NetEase word-timed lyrics ("yrc"): "[lineStart,lineDur](wStart,wDur,0)word(…)word" per line.
// -> [{ t, text, words: [{ t, d, text }] }]. JSON metadata lines are skipped.
// NetEase sometimes glues words ("how" + "to"); the plain LRC line closest in time tells us
// whether a space belongs there.
export function parseYrc(yrc, lrc) {
  const ref = parseLrc(lrc);
  const lines = [];
  for (const raw of String(yrc ?? '').split('\n')) {
    const m = raw.match(/^\[(\d+),(\d+)\](.*)$/);
    if (!m) continue;
    const words = [...m[3].matchAll(/\((\d+),(\d+),-?\d+\)((?:(?!\(\d+,\d+,-?\d+\)).)*)/g)]
      .map((w) => ({ t: Number(w[1]), d: Number(w[2]), text: w[3] }));
    if (!words.length) continue;
    const t = Number(m[1]);
    const near = ref.reduce((best, l) => (Math.abs(l.t - t) < Math.abs(best.t - t) ? l : best), { t: Infinity, text: '' });
    const refText = Math.abs(near.t - t) < 1500 ? near.text.toLowerCase() : '';
    for (let k = 1; k < words.length && refText; k++) {
      const a = words[k - 1];
      const b = words[k];
      if (/\s$/.test(a.text) || /^\s/.test(b.text)) continue;
      if (refText.includes(`${a.text.trim()} ${b.text.trim()}`.toLowerCase())) a.text += ' ';
    }
    lines.push({ t, text: words.map((w) => w.text).join('').trim(), words });
  }
  return lines.sort((a, b) => a.t - b.t);
}

// A word sung much longer than its letters need: held note, gets the stretch effect.
export function isHeld(w) {
  const letters = (w.text.match(/\p{L}/gu) || []).length || 1;
  return w.d >= 800 && w.d / letters >= 180;
}

// How much a word should stretch (0..1) from how long it's sung per letter:
// ~120 ms/letter is normal speech-like singing (0), ~420+ ms/letter is a long held note (1).
export function stretchOf(d, letters) {
  return Math.max(0, Math.min(1, (d / Math.max(1, letters) - 120) / 300));
}

// Smooth playback clock. The SDK reports the position as of its last internal update, which can be
// stale; trusting it every poll made the lyrics jump back and lag. Keep our own running prediction
// and only re-anchor on genuinely new data that disagrees by > 250 ms (seek, pause, real drift).
// prev/return: { pos, at, raw, paused }; s: SDK state; now: performance.now(); wall: Date.now().
export function trackClock(prev, s, now, wall) {
  let measured = s.position;
  const age = wall - s.timestamp;
  if (!s.paused && Number.isFinite(age) && age > 0 && age < 5000) measured += age;
  const running = prev && !prev.paused && !s.paused;
  const fresh = !prev || s.position !== prev.raw;
  const predicted = running ? prev.pos + (now - prev.at) : measured;
  const pos = running && (!fresh || Math.abs(predicted - measured) < 250) ? predicted : measured;
  return { pos, at: now, raw: s.position, paused: s.paused };
}

// ---------- listening statistics (recorded locally by EyezIfy)
// stats = { plays: [{ id, at, ms }], meta: { id: { name, artists, image } }, hours: { 'YYYY-MM-DD HH': ms } }
const pad2 = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const hourKey = (d) => `${dayKey(d)} ${pad2(d.getHours())}`;

// days = 7 / 30 for a window ending today, 0 for all time. A play counts from 30 s (like Spotify).
export function summarize(stats, days, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days ? days - 1 : 0));
  const from = days ? start.getTime() : -Infinity;
  const byHour = new Array(24).fill(0);
  const byWeekday = new Array(7).fill(0); // Monday first
  const perDay = {};
  let total = 0;
  for (const [k, ms] of Object.entries(stats.hours || {})) {
    const [y, m, d, h] = k.split(/[- ]/).map(Number);
    const at = new Date(y, m - 1, d, h);
    if (at.getTime() < from) continue;
    total += ms;
    byHour[h] += ms;
    byWeekday[(at.getDay() + 6) % 7] += ms;
    perDay[dayKey(at)] = (perDay[dayKey(at)] || 0) + ms;
  }
  const byDay = days ? Array.from({ length: days }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { date: dayKey(d), ms: perDay[dayKey(d)] || 0 };
  }) : [];
  const tracks = {};
  const artists = {};
  let plays = 0;
  for (const p of stats.plays || []) {
    if (p.at < from || p.ms < 30000) continue;
    plays++;
    const t = (tracks[p.id] ||= { id: p.id, ms: 0, plays: 0 });
    t.ms += p.ms;
    t.plays++;
    const a = stats.meta?.[p.id]?.artists?.split(', ')[0];
    if (a) artists[a] = (artists[a] || 0) + p.ms;
  }
  const activeDays = Object.keys(perDay).length;
  const argmax = (arr) => (arr.some((v) => v > 0) ? arr.indexOf(Math.max(...arr)) : -1);
  return {
    total, plays, unique: Object.keys(tracks).length,
    perDayAvg: activeDays ? total / (days || activeDays) : 0,
    byHour, byWeekday, byDay,
    peakHour: argmax(byHour), peakWeekday: argmax(byWeekday),
    topTracks: Object.values(tracks).sort((a, b) => b.ms - a.ms).slice(0, 10),
    topArtists: Object.entries(artists).map(([name, ms]) => ({ name, ms })).sort((a, b) => b.ms - a.ms).slice(0, 5),
  };
}

// 2_520_000 -> "42 min", 11_520_000 -> "3 h 12 min"
export function fmtListen(ms) {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return min % 60 && h < 100 ? `${h} h ${min % 60} min` : `${h} h`;
}
