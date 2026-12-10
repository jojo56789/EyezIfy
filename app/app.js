import { createAmbient } from './ambient.js';
import { parseTrackId, parseTime, fmt, gain, dominantColor, duckStep, unseen, parseLrc, lineAt, unitTimes, isStretched, heldExtra, parseYrc, isHeld, stretchOf, trackClock, summarize, fmtListen, hourKey } from './util.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EASE = 'cubic-bezier(.2,.8,.2,1)';
// range inputs show their value as a filled track (CSS reads --fill)
const paintRange = (r) => r.style.setProperty('--fill', `${((r.value - r.min) / (r.max - r.min || 1)) * 100}%`);
const paintRanges = () => document.querySelectorAll('input[type=range]').forEach(paintRange);
document.addEventListener('input', (e) => { if (e.target.type === 'range') paintRange(e.target); });
// Web Animations helper; no-op when the OS asks for reduced motion.
const anim = (el, kf, o) =>
  el && !matchMedia('(prefers-reduced-motion: reduce)').matches
    ? el.animate(kf, { duration: 320, easing: EASE, ...o }).finished.catch(() => {})
    : Promise.resolve();
const REDIRECT = location.origin + '/';
const SCOPES = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state user-read-recently-played user-top-read';

const I = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.6-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M5 6.2v11.6a1 1 0 0 0 1.5.86l9-5.8a1 1 0 0 0 0-1.72l-9-5.8A1 1 0 0 0 5 6.2z"/><rect x="17" y="5" width="2.5" height="14" rx="1"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M5 6.2v11.6a1 1 0 0 0 1.5.86l9-5.8a1 1 0 0 0 0-1.72l-9-5.8A1 1 0 0 0 5 6.2z"/><rect x="17" y="5" width="2.5" height="14" rx="1"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>',
  tune: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  volLow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5m0-5-5 5"/></svg>',
  vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h4v4M4 20 20 4M20 16v4h-4M15 15l5 5M4 4l5 5"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/></svg>',
  expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>',
  lyrics: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h10M4 18h7"/><circle cx="17.5" cy="17.5" r="2.5"/><path d="M20 17.5V10"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 20V11M10 20V5M15 20v-7M20 20V9"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20h-5v-6h-6v6H4z"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>',
};

// ---------- persistence
const store = JSON.parse(localStorage.getItem('eyezify') || 'null') || { clientId: '', playlists: [], sel: null, volume: 0.8 };
let auth = JSON.parse(localStorage.getItem('eyezify-auth') || 'null');
store.repeat ||= 'off'; // 'off' | 'all' | 'one'
const save = () => localStorage.setItem('eyezify', JSON.stringify(store));

// ---------- appearance
// light sources, not a UI kit palette: each one should read as something glowing in a dark room
const THEMES = {
  sodium: ['#ffae42', '#ff5a36'],
  neon: ['#ff3d71', '#ff9b3d'],
  blacklight: ['#a07cff', '#ff5fd2'],
  ice: ['#5ee2ff', '#4d7cff'],
  acid: ['#c8ff3d', '#3dffb0'],
  ghost: ['#e4e2dc', '#8c8a96'],
};
// old theme names -> their closest new light
const OLD_THEMES = { violet: 'blacklight', ocean: 'ice', sunset: 'sodium', emerald: 'acid', rose: 'neon', mono: 'ghost' };
store.theme = OLD_THEMES[store.theme] || store.theme || 'sodium';
store.custom ||= '#ffae42';
store.duckLevel ??= 0.3;
// 'off' | 'orbs' | 'aurora' | 'dust'. Off by default (calm look); turned off once for people who had the old default.
if (!store.bgCalm) { store.bg = 'off'; store.bgCalm = true; }
store.bgIntensity ??= 0.5;
store.bgSpeed ??= 0.4;

// ---------- animated background (app/ambient.js)
let ambient = null;
const bgReacts = () => store.bg !== 'off' && !!store.bgReact;
function applyBackground() {
  ambient ||= createAmbient($('#ambient'));
  document.body.classList.toggle('bg-on', store.bg !== 'off');
  ambient.set({ mode: store.bg, intensity: store.bgIntensity, speed: store.bgSpeed });
  syncAudioWatch();
}
// one audio listener (main.js) serves held-note detection and the background pulse
function syncAudioWatch() {
  window.eyez?.watchHold(!!store.holdDetect || bgReacts());
  if (!bgReacts()) ambient?.quiet();
}

// ---------- Discord ducking (levels come from main.js via preload.js)
// shortcut: fixed loudness threshold; add a sensitivity slider if quiet voices get missed.
const VOICE_THRESHOLD = 0.01;
const voice = { active: false, error: null, at: -Infinity };
let duck = 1;
function voiceStatus() {
  const el = $('#voiceStatus');
  if (!el) return;
  const talking = performance.now() - voice.at < 800;
  el.textContent = !window.eyez ? 'Only works in the desktop app.'
    : !store.duck ? 'Off'
    : voice.error ? voice.error
    : !voice.active ? 'Waiting for a Discord call'
    : talking ? 'Someone is talking, music lowered' : 'In a call, listening';
  el.classList.toggle('live', !!store.duck && voice.active && talking);
}
// One base color -> readable accent pair (clamped lightness so dark covers still glow).
const pairFrom = (c) => [
  `hsl(from ${c} h clamp(45, s, 90) clamp(55, l, 68))`,
  `hsl(from ${c} calc(h + 35) clamp(45, s, 90) clamp(50, l, 62))`,
];
let coverAccent = null;
const coverCache = new Map();

function applyTheme() {
  const [a1, a2] = (store.adaptive && coverAccent && pairFrom(coverAccent))
    || THEMES[store.theme] || pairFrom(store.custom);
  document.documentElement.style.setProperty('--a1', a1);
  document.documentElement.style.setProperty('--a2', a2);
  document.body.classList.toggle('glass', !!store.glass);
}

async function coverColor(url) {
  if (!coverCache.has(url)) {
    coverCache.set(url, (async () => {
      const img = new Image();
      img.crossOrigin = 'anonymous'; // i.scdn.co sends CORS headers, so the canvas stays readable
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, 32, 32);
      return dominantColor(ctx.getImageData(0, 0, 32, 32).data);
    })().catch(() => null));
  }
  return coverCache.get(url);
}

async function syncCoverTheme() {
  const t = playing.track;
  coverAccent = store.adaptive && t?.image ? await coverColor(t.image) : null;
  if (t === playing.track) applyTheme();
}

function renderSwatches() {
  $('#swatches').innerHTML = Object.entries(THEMES).map(([k, [a]]) => `
    <button class="swatch ${store.theme === k ? 'on' : ''}" data-theme="${k}" style="--s1:${a}">
      <span></span>${k[0].toUpperCase() + k.slice(1)}
    </button>`).join('') + `
    <label class="swatch custom ${store.theme === 'custom' ? 'on' : ''}" style="--s1:${store.custom}">
      <span></span>Custom<input type="color" id="customColor" value="${store.custom}">
    </label>`;
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove('show'), 3800);
}

// ---------- Spotify auth (PKCE, no client secret)
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function login() {
  const clientId = $('#clientId').value.trim();
  if (!clientId) return toast('Paste your Client ID first');
  store.clientId = clientId;
  save();
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  sessionStorage.setItem('verifier', verifier);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
    client_id: clientId, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPES,
    code_challenge_method: 'S256', code_challenge: challenge,
  });
}

async function tokenRequest(params) {
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: store.clientId, ...params }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.error || 'Spotify login failed');
  auth = { access: j.access_token, refresh: j.refresh_token || auth?.refresh, scope: j.scope || auth?.scope, exp: Date.now() + j.expires_in * 1000 };
  localStorage.setItem('eyezify-auth', JSON.stringify(auth));
}

let refreshing = null; // one refresh at a time: Spotify rotates refresh tokens
async function token() {
  if (auth.exp - 60000 < Date.now()) {
    await (refreshing ||= tokenRequest({ grant_type: 'refresh_token', refresh_token: auth.refresh }).finally(() => (refreshing = null)));
  }
  return auth.access;
}

async function api(path, opts = {}) {
  const r = await fetch('https://api.spotify.com/v1' + path, {
    ...opts,
    headers: { Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json' },
  });
  const text = await r.text();
  let j = null;
  try { j = text ? JSON.parse(text) : null; } catch { /* play endpoint may answer with empty/non-JSON body */ }
  if (!r.ok) throw new Error(j?.error?.message || `Spotify error ${r.status}`);
  return j;
}

function logout() {
  localStorage.removeItem('eyezify-auth');
  location.reload();
}

// ---------- listening statistics: recorded here, summarized in util.js
const stats = (() => {
  try { return JSON.parse(localStorage.getItem('eyezify-stats')) || null; } catch { return null; }
})() || { plays: [], meta: {}, hours: {} };
const listen = { since: 0, play: null, lastAt: 0, savedAt: 0 };
function saveStats() {
  listen.savedAt = Date.now();
  try { localStorage.setItem('eyezify-stats', JSON.stringify(stats)); } catch (e) { console.warn('stats not saved', e); }
}
addEventListener('beforeunload', saveStats);

// Called from tick() ~5x per second while a song is loaded: adds the real listening time.
function recordListen(t, paused) {
  const now = Date.now();
  if (paused) { listen.lastAt = 0; return; }
  if (listen.since !== playing.since) {
    // skips under 30 s don't count as plays (their minutes still count as listening time)
    if (listen.play && listen.play.ms < 30000) stats.plays.splice(stats.plays.indexOf(listen.play), 1);
    listen.since = playing.since;
    listen.play = { id: t.id, at: now, ms: 0 };
    stats.plays.push(listen.play);
    stats.meta[t.id] = { name: t.name, artists: t.artists, image: t.image };
    listen.lastAt = now;
    return;
  }
  const dt = now - (listen.lastAt || now);
  listen.lastAt = now;
  if (dt <= 0 || dt > 1500) return; // gaps (sleep, stalls) aren't listening
  listen.play.ms += dt;
  const k = hourKey(new Date(now));
  stats.hours[k] = (stats.hours[k] || 0) + dt;
  if (now - listen.savedAt > 15000) saveStats();
}

// ---------- rendering
const STATS = '__stats'; // store.sel value for the Statistics page (null = Home, else a playlist id)
const sel = () => store.playlists.find((p) => p.id === store.sel);
const span = (t) => (t.end ?? t.duration) - (t.start || 0);
const art = (src, cls = '') => (src ? `<img class="${cls}" src="${esc(src)}" alt="">` : `<div class="${cls} ph">${I.note}</div>`);

function renderSidebar() {
  const pl = playing.track ? playing.plId : null;
  $('#playlists').innerHTML = store.playlists.map((p) => `
    <button class="pl ${p.id === store.sel ? 'active' : ''}" data-id="${p.id}">
      ${art(p.tracks[0]?.image, 'pl-cover')}
      <div class="pl-text"><div class="pl-name">${esc(p.name)}</div><div class="pl-meta">${p.tracks.length} ${p.tracks.length === 1 ? 'song' : 'songs'} · ${fmt(p.tracks.reduce((a, t) => a + span(t), 0))}</div></div>
      ${p.id === pl ? '<span class="eq"><i></i><i></i><i></i></span>' : ''}
    </button>`).join('') || '<p class="side-empty">No playlists yet.</p>';
  $('#homeBtn').classList.toggle('active', store.sel == null);
  $('#statsBtn').classList.toggle('active', store.sel === STATS);
  moveSideInd();
}

// Song's own fade wins; 0 falls back to the playlist default.
const fades = (t, p) => ({ fadeIn: t.fadeIn || p?.fadeIn || 0, fadeOut: t.fadeOut || p?.fadeOut || 0 });
let plsetOpen = false;

// enter=true when switching view: plays the entrance animation.
// Page changes run inside a View Transition (old page slides out, new one rises in; see CSS).
// The DOM update then happens a moment later, so callers that touch the new DOM use render().
let inTransition = false;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function render(enter = false) {
  if (enter && !inTransition && document.startViewTransition && !reducedMotion()) {
    inTransition = true;
    document.startViewTransition(() => {
      try { render(true); } finally { inTransition = false; }
    });
    return;
  }
  renderSidebar();
  const p = sel();
  const view = $('#view');
  view.classList.toggle('enter', enter);
  if (enter) {
    if (!inTransition) anim(view, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    view.scrollTop = 0;
    view.classList.remove('scrolled');
  }
  view.classList.toggle('pl-view', !!p);
  if (store.sel === STATS) return renderStats(view);
  if (!p) return renderHome(view);

  const covers = p.tracks.slice(0, 4).map((t) => t.image);
  const total = p.tracks.reduce((a, t) => a + span(t), 0);
  const isPlaying = playing.plId === p.id && sdkState && !sdkState.paused;
  $('#view').innerHTML = `
    <div class="topbar">
      <button class="play-btn" data-act="playall" title="Play">${isPlaying ? I.pause : I.play}</button>
      <span class="topbar-title">${esc(p.name)}</span>
    </div>
    <header class="hero">
      <div class="hero-cover ${covers.length >= 4 ? 'grid4' : ''}">
        ${covers.length >= 4 ? covers.map((c) => art(c)).join('') : art(covers[0])}
      </div>
      <div class="hero-info">
        <span class="eyebrow">Playlist</span>
        <h1 class="pl-title" contenteditable="plaintext-only" spellcheck="false">${esc(p.name)}</h1>
        <div class="hero-meta">${p.tracks.length} ${p.tracks.length === 1 ? 'song' : 'songs'} · ${fmt(total)}</div>
      </div>
    </header>
    <div class="toolbar">
      <button class="play-btn xl" data-act="playall" title="Play">${isPlaying ? I.pause : I.play}</button>
      <button class="icon-btn mode ${store.shuffle ? 'on' : ''}" data-act="shuf" title="Shuffle">${I.shuffle}</button>
      <button class="icon-btn ${plsetOpen ? 'on' : ''}" data-act="plset" title="Playlist fade defaults">${I.tune}</button>
      <button class="icon-btn" data-act="delpl" title="Delete playlist">${I.trash}</button>
      <form class="add" id="addForm">
        <input name="link" placeholder="Search a song or paste a link…" autocomplete="off" spellcheck="false">
        <button class="btn primary">${I.plus}Add</button>
      </form>
    </div>
        <div class="plset ${plsetOpen ? 'open' : ''}">
          <div class="plset-inner">
            <p>Default fades for songs without their own.</p>
            ${['fadeIn', 'fadeOut'].map((k) => `
            <label>${k === 'fadeIn' ? 'Fade in' : 'Fade out'} <output>${(p[k] || 0) / 1000}s</output>
              <input type="range" data-k="${k}" min="0" max="15" step="0.5" value="${(p[k] || 0) / 1000}">
            </label>`).join('')}
          </div>
        </div>
    <div class="tracks">
      ${p.tracks.length ? `<div class="row head"><span>#</span><span></span><span>Title</span><span>Trim &amp; fades</span><span class="r">Length</span><span></span></div>` : '<div class="tracks-empty"><b>This playlist is empty</b><span>Search for a song in the box above, or paste a Spotify link.</span></div>'}
      ${p.tracks.map((t, i) => {
        const now = playing.plId === p.id && playing.track === t;
        const f = fades(t, p);
        // playlist defaults are shown dimmer than the song's own values
        const fadeTxt = (k, label) => f[k] > 0 && `<span class="${t[k] ? '' : 'inh'}" title="${t[k] ? '' : 'Playlist default'}">${label} ${f[k] / 1000}s</span>`;
        const chips = [
          (t.start || t.end != null) && `<span>${fmt(t.start || 0)}–${t.end != null ? fmt(t.end) : 'end'}</span>`,
          fadeTxt('fadeIn', 'in'),
          fadeTxt('fadeOut', 'out'),
        ].filter(Boolean).join('<i>·</i>');
        return `
        <div class="row ${now ? 'now' : ''}" data-i="${i}" draggable="true" style="--i:${Math.min(i, 20)}">
          <span class="idx">${now ? '<span class="eq"><i></i><i></i><i></i></span>' : `<b>${i + 1}</b>`}<button class="row-play" data-act="play" title="Play">${I.play}</button></span>
          ${art(t.image, 'row-art')}
          <div class="ti"><div class="tn">${esc(t.name)}</div><div class="ta">${esc(t.artists)}</div></div>
          <div class="shape">${chips}</div>
          <span class="dur r">${fmt(span(t))}</span>
          <span class="row-actions">
            <button class="icon-btn sm" data-act="edit" title="Start, end and fades">${I.tune}</button>
            <button class="icon-btn sm" data-act="rm" title="Remove">${I.trash}</button>
          </span>
        </div>`;
      }).join('')}
    </div>
    ${recsHtml(p)}`;
  paintRanges();
}

// ---------- recommended: more songs from the playlist's main artists (Spotify search)
const recs = new Map(); // playlist id -> { list, err, at, loading }
const songKey = (t) => `${t.name}|${t.artists}`.toLowerCase();

function recsHtml(p) {
  if (!p.tracks.length) return '';
  const r = recs.get(p.id);
  if (!r || (!r.loading && Date.now() - r.at > 600000)) loadRecs(p);
  const body = r?.err ? `<p class="home-note">${esc(r.err)}</p>`
    : !r?.list ? '<p class="home-note">Finding songs…</p>'
    : !r.list.length ? '<p class="home-note">No more songs found for these artists.</p>'
    : r.list.map((t, k) => `
      <div class="rec">
        ${art(t.image, 'row-art')}
        <div class="ti"><div class="tn">${esc(t.name)}</div><div class="ta">${esc(t.artists)}</div></div>
        <span class="dur">${fmt(t.duration)}</span>
        <button class="btn ghost" data-act="radd" data-k="${k}">Add</button>
      </div>`).join('');
  return `
    <section class="recs" id="recs">
      <div class="recs-head">
        <div><h2>Recommended</h2><p>More from the artists in this playlist</p></div>
        <button class="icon-btn" data-act="rrefresh" title="Show other songs">${I.repeat}</button>
      </div>
      ${body}
    </section>`;
}

async function loadRecs(p, shuffle = false) {
  const r = recs.get(p.id) || {};
  if (r.loading) return;
  r.loading = true;
  recs.set(p.id, r);
  const counts = {};
  for (const t of p.tracks) { const a = t.artists.split(', ')[0]; counts[a] = (counts[a] || 0) + 1; }
  const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 2);
  try {
    const lists = await Promise.all(top.map((a) => searchTracks(`artist:"${a}"`)));
    const mixed = [];
    for (let i = 0; i < 10; i++) for (const l of lists) if (l[i]) mixed.push(l[i]);
    // drop songs already in the playlist (also the same song released twice under another id)
    const have = new Set(p.tracks.map(songKey));
    const fresh = unseen(mixed, [p]).filter((t) => !have.has(songKey(t)) && have.add(songKey(t)));
    if (shuffle) fresh.sort(() => Math.random() - 0.5);
    r.list = fresh.slice(0, 6);
    r.err = null;
  } catch (e) {
    r.err = e.message;
  }
  r.at = Date.now();
  r.loading = false;
  const box = store.sel === p.id && $('#recs');
  if (box) box.outerHTML = recsHtml(p);
}

// play <-> pause: the new icon spins and grows in instead of just appearing
function swapIcon(btn, svg) {
  if (btn.dataset.icon === svg) return;
  const first = !btn.dataset.icon && btn.innerHTML;
  btn.dataset.icon = svg;
  btn.innerHTML = svg;
  if (!first) anim(btn.querySelector('svg'), [{ opacity: 0, transform: 'scale(.4) rotate(-90deg)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' });
}

// sliding highlight behind the active sidebar item (Home, Statistics or a playlist)
function moveSideInd() {
  const aside = $('aside');
  const ind = $('.side-ind');
  const el = aside?.querySelector('.pl.nav.active, #playlists .pl.active');
  if (!ind) return;
  if (!el || !el.offsetParent) { ind.style.opacity = '0'; return; }
  const a = aside.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const wasHidden = ind.style.opacity !== '1';
  ind.classList.toggle('instant', wasHidden); // appear in place, then slide on later changes
  ind.style.transform = `translate(${r.left - a.left}px, ${r.top - a.top}px)`;
  ind.style.width = `${r.width}px`;
  ind.style.height = `${r.height}px`;
  ind.style.opacity = '1';
  // hide it when the active playlist is scrolled out of the list
  const list = $('#playlists').getBoundingClientRect();
  if (el.closest('#playlists') && (r.bottom < list.top || r.top > list.bottom)) ind.style.opacity = '0';
}

let shownTrack;
let shownPaused;
function updatePlayer() {
  const t = playing.track;
  if (t !== shownTrack) {
    shownTrack = t;
    $('#npTitle').textContent = t ? t.name : 'Nothing playing';
    $('#npArtist').textContent = t ? t.artists : '';
    $('#npArt').src = t?.image || '';
    $('#npArt').parentElement.classList.toggle('on', !!t?.image);
    $('#backdrop').style.backgroundImage = t?.image ? `url("${t.image}")` : '';
    $('#panel').classList.toggle('has-np', !!t);
    $('#pnArt').src = t?.image || '';
    $('#pnTitle').textContent = t?.name || '';
    const from = store.playlists.find((x) => x.id === playing.plId);
    $('#pnFrom').textContent = t ? `Playing from ${from ? from.name : 'Home'}` : '';
    $('#pnArtist').textContent = t?.artists || '';
    anim($('#backdrop'), [{ opacity: 0 }, { opacity: 1 }], { duration: 1400, easing: 'ease-out' });
    anim($('.np'), [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 450 });
    syncCoverTheme();
    renderPanel();
    if (!t) prog = null;
  }
  const paused = !t || !sdkState || sdkState.paused;
  if (paused !== shownPaused) {
    shownPaused = paused;
    if (paused) ambient?.quiet();
    swapIcon($('#play'), paused ? I.play : I.pause);
  }
  for (const b of document.querySelectorAll('[data-act="playall"]')) swapIcon(b, playing.plId === store.sel && !paused ? I.pause : I.play);
}

function setVolume(v) {
  volume = v;
  store.volume = v;
  save();
  $('#vol').value = Math.round(v * 100);
  paintRange($('#vol'));
  $('#volIcon').innerHTML = v === 0 ? I.mute : v < 0.5 ? I.volLow : I.vol;
  $('#volIcon').title = v === 0 ? 'Unmute' : 'Mute';
  if (!playing.track) setVol(v); // while playing, tick() applies it together with fades
}

function updateModes() {
  $('#shuffle').classList.toggle('on', !!store.shuffle);
  document.querySelectorAll('[data-act="shuf"]').forEach((b) => b.classList.toggle('on', !!store.shuffle));
  $('#repeat').classList.toggle('on', store.repeat !== 'off');
  $('#repeat').classList.toggle('one', store.repeat === 'one');
  $('#repeat').title = { off: 'Repeat: off', all: 'Repeat: playlist', one: 'Repeat: this song' }[store.repeat];
}

// Progress is sampled every 200ms by tick(); this draws it every frame so the bar glides.
let prog = null; // { pos, at, end, dur, start, paused }
function drawProgress() {
  requestAnimationFrame(drawProgress);
  if (!prog) {
    $('#fill').style.width = '0';
    $('#trim').style.width = '0';
    $('#pos').textContent = $('#dur').textContent = '0:00';
    return;
  }
  const pos = prog.paused ? prog.pos : Math.min(prog.pos + performance.now() - prog.at, prog.end);
  $('#fill').style.width = `${(pos / prog.dur) * 100}%`;
  $('#trim').style.left = `${(prog.start / prog.dur) * 100}%`;
  $('#trim').style.width = `${((prog.end - prog.start) / prog.dur) * 100}%`;
  $('#pos').textContent = fmt(pos);
  $('#dur').textContent = fmt(prog.end);
  syncLyrics(pos + (store.lyricOffset || 0)); // offset compensates audio output delay (e.g. Bluetooth)
}

// ---------- side panel: lyrics (LRCLIB) + artist (Spotify, Wikipedia)
store.panelTab ||= 'lyrics';
store.panel ??= true; // lyrics/artist panel open by default
store.lyricMode ||= 'word'; // 'line' | 'word' | 'letter'
const panelCache = new Map(); // track id -> Promise of panel data
let lyricLines = [];
let lyricUnits = []; // per line: [{ el, t, d }] for word/letter modes
let lyricIdx = -2;
let shownLyrics; // LRCLIB result: undefined = nothing loaded yet, null = none found
let shownWords = null; // NetEase word-timed lines, when the song is there
// held-note signal from main.js (audio analysis of our own playback, opt-in)
const hold = { held: false };
let holdingEl = null;
let lastSyncPos = 0;
let userScrolledAt = 0;

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function findLyrics(full) {
  const artist = full.artists[0].name;
  const q = { track_name: full.name, artist_name: artist, album_name: full.album.name, duration: Math.round(full.duration_ms / 1000) };
  try {
    return await getJson('https://lrclib.net/api/get?' + new URLSearchParams(q));
  } catch { /* no exact match: fall back to search */ }
  const list = await getJson('https://lrclib.net/api/search?' + new URLSearchParams({ track_name: full.name, artist_name: artist }));
  return list.find((x) => x.syncedLyrics) || list[0] || null;
}

// shortcut: guesses the Wikipedia page from the name; artists with unusual page titles show no bio.
async function findWiki(name) {
  for (const title of [name, `${name} (musician)`, `${name} (band)`, `${name} (rapper)`, `${name} (singer)`]) {
    try {
      const w = await getJson('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')));
      if (w.type !== 'disambiguation' && /music|sing|band|rapper|dj|produc|songwriter|group|duo|composer/i.test(w.description || '')) return w;
    } catch { /* page missing: try next title */ }
  }
  return null;
}

function panelData(t) {
  if (!panelCache.has(t.id)) {
    panelCache.set(t.id, (async () => {
      const full = await api(`/tracks/${t.id}`);
      const a = full.artists[0];
      const [lyrics, artist, wiki, wl] = await Promise.allSettled([
        findLyrics(full),
        api(`/artists/${a.id}`),
        findWiki(a.name),
        window.eyez?.wordLyrics({ name: full.name, artist: a.name, duration: full.duration_ms }),
      ]);
      const words = wl.value ? parseYrc(wl.value.yrc, wl.value.lrc) : null;
      let lrc = lyrics.value ?? null;
      // LRCLIB lacks small artists; NetEase often has their line-timed lyrics (minus its credit lines)
      if (!lrc?.syncedLyrics && wl.value?.lrc) {
        const synced = wl.value.lrc.split('\n').filter((x) => !/\]\s*(作词|作曲|编曲|制作人|混音|母带|录音|和声|吉他|贝斯|鼓)\s*[:：]/.test(x)).join('\n');
        lrc = { syncedLyrics: synced, source: 'NetEase Cloud Music' };
      }
      return { full, lyrics: lrc, words: words?.length ? words : null, artist: artist.value ?? a, wiki: wiki.value ?? null };
    })().catch((e) => { panelCache.delete(t.id); throw e; }));
  }
  return panelCache.get(t.id);
}

// Slides a container's ::after indicator under its .on child (tabs, segmented control).
function moveIndicator(box) {
  const on = box?.querySelector('.on');
  if (!on || !box.offsetWidth) return; // hidden: measured again when shown
  box.style.setProperty('--ix', `${on.offsetLeft}px`);
  box.style.setProperty('--iw', `${on.offsetWidth}px`);
}

function showTab() {
  document.querySelectorAll('#panel [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === store.panelTab));
  moveIndicator($('.panel-tabs'));
  $('#panel').classList.toggle('tab-lyrics', store.panelTab === 'lyrics');
  $('#lyricsBody').hidden = store.panelTab !== 'lyrics';
  $('#artistBody').hidden = store.panelTab !== 'artist';
}

async function renderPanel() {
  $('#app').classList.toggle('with-panel', !!store.panel);
  $('#panel').hidden = !store.panel;
  $('#panelBtn').classList.toggle('on', !!store.panel);
  if (!store.panel) return;
  showTab();
  const t = playing.track;
  lyricLines = [];
  lyricUnits = [];
  lyricIdx = -2;
  shownLyrics = undefined;
  shownWords = null;
  $('#panel').classList.toggle('idle', !t);
  if (!t) {
    $('#lyricsBody').innerHTML = $('#artistBody').innerHTML = `
      <div class="panel-empty">${I.lyrics}<b>Nothing playing</b><span>Lyrics and artist info show up here when a song plays.</span></div>`;
    return;
  }
  $('#lyricsBody').innerHTML = $('#artistBody').innerHTML = '<p class="panel-note">Loading…</p>';
  let d;
  try {
    d = await panelData(t);
  } catch (e) {
    if (playing.track === t) $('#lyricsBody').innerHTML = $('#artistBody').innerHTML = `<p class="panel-note">${esc(e.message)}</p>`;
    return;
  }
  if (playing.track !== t) return; // song changed while loading

  shownLyrics = d.lyrics;
  shownWords = d.words;
  renderLyrics();

  const a = d.artist;
  const others = d.full.artists.slice(1).map((x) => esc(x.name)).join(', ');
  const followers = a.followers?.total != null ? `${new Intl.NumberFormat('en', { notation: 'compact' }).format(a.followers.total)} followers` : '';
  $('#artistBody').innerHTML = `
    <div class="artist">
      <div class="artist-hero">
        ${a.images?.[0] ? `<img src="${esc(a.images[0].url)}" alt="">` : ''}
        <div class="artist-hero-text"><span>Artist</span><h2>${esc(a.name)}</h2></div>
      </div>
      ${followers ? `<p class="artist-meta">${followers}</p>` : ''}
      ${a.genres?.length ? `<p class="artist-meta">${a.genres.slice(0, 4).map(esc).join(' · ')}</p>` : ''}
      ${others ? `<p class="artist-meta">With ${others}</p>` : ''}
      ${d.wiki ? `<p class="artist-bio">${esc(d.wiki.extract)}</p>
        <a class="link" href="${esc(d.wiki.content_urls?.desktop?.page || '')}" target="_blank" rel="noopener">Read more on Wikipedia</a>` : ''}
      <dl class="artist-facts">
        <dt>Album</dt><dd>${esc(d.full.album.name)}</dd>
        <dt>Released</dt><dd>${esc(d.full.album.release_date || '–')}</dd>
      </dl>
    </div>`;
}

// A line split into display tokens { text, trail (whitespace after), long, t?, d? }.
// timed: NetEase words carry real times; otherwise split the LRC text and guess later.
function lineTokens(line, timed) {
  if (timed) {
    return line.words.map((w) => {
      const [, text, trail] = w.text.match(/^(.*?)(\s*)$/s);
      return { text, trail, t: w.t, d: w.d, long: isHeld(w) };
    }).filter((x) => x.text || x.trail);
  }
  return line.text.split(/(\s+)/).filter(Boolean)
    .map((w) => (/^\s+$/.test(w) ? { text: '', trail: w } : { text: w, trail: '', long: isStretched(w) }));
}

// Word/letter modes wrap each unit in .u so syncLyrics can light it up;
// letters sit inside a nowrap word so lines never break mid-word.
function lineHtml(tokens, mode) {
  if (!tokens.some((x) => x.text)) return '♪';
  return tokens.map((x) => {
    const sp = esc(x.trail);
    if (!x.text) return sp;
    if (mode === 'line') return esc(x.text) + sp;
    const long = x.long ? ' long' : '';
    if (mode === 'word') return `<span class="u${long}">${esc(x.text)}</span>${sp}`;
    return `<span class="wd${long}">${Array.from(x.text).map((c, k) => `<span class="u" style="--k:${k}">${esc(c)}</span>`).join('')}</span>${sp}`;
  }).join('');
}

// --s = stretch strength per word (0..1), from how long it's sung per letter. Words flagged as held
// (spelling, pause after the line, NetEase timing) get at least a clear stretch.
function setStretch(units, mode) {
  const words = new Map(); // word element -> { d, letters }
  for (const u of units) {
    const w = mode === 'letter' ? u.el.parentElement : u.el;
    const acc = words.get(w) || { d: 0, letters: 0 };
    acc.d += u.d;
    acc.letters += (u.el.textContent.match(/\p{L}/gu) || []).length;
    words.set(w, acc);
  }
  for (const [w, { d, letters }] of words) {
    const s = Math.max(stretchOf(d, letters), w.classList.contains('long') ? 0.6 : 0);
    w.style.setProperty('--s', s.toFixed(2));
  }
}

// Estimated unit times for LRCLIB lines (no word timing): split the line by length,
// and give a likely-held last word the pause after the line.
function guessTimes(els, mode, line, next) {
  const times = unitTimes(els.map((e) => e.textContent.length + (mode === 'word' ? 1 : 0)), line.t, next?.t);
  const extra = heldExtra(times, next?.t);
  if (extra && els.length) {
    const lastWord = mode === 'word' ? els.at(-1) : els.at(-1).parentElement;
    const held = els.filter((e) => e === lastWord || e.parentElement === lastWord);
    held.forEach((e, j) => {
      const u = times[els.indexOf(e)];
      u.t += (extra * j) / held.length;
      u.d += extra / held.length;
    });
    lastWord.classList.add('long');
  }
  return times;
}

function renderLyrics() {
  const l = shownLyrics;
  const timed = !!shownWords;
  const body = $('#lyricsBody');
  lyricLines = [];
  lyricUnits = [];
  lyricIdx = -2;
  if (timed || l?.syncedLyrics) {
    const mode = store.lyricMode;
    lyricLines = timed ? shownWords : parseLrc(l.syncedLyrics);
    const toks = lyricLines.map((x) => lineTokens(x, timed));
    body.innerHTML = `<div class="lyrics synced mode-${mode} ${store.lyricReveal ? 'reveal' : ''}">${
      toks.map((tk, i) => `<p data-l="${i}">${lineHtml(tk, mode)}</p>`).join('')}</div>`;
    if (mode !== 'line') {
      lyricUnits = [...body.querySelectorAll('[data-l]')].map((p, i) => {
        const els = [...p.querySelectorAll('.u')];
        const words = toks[i].filter((x) => x.text);
        const times = !timed ? guessTimes(els, mode, lyricLines[i], lyricLines[i + 1])
          : mode === 'word' ? words.map((w) => ({ t: w.t, d: w.d }))
          // letters share their word's real time evenly
          : words.flatMap((w) => {
            const n = Array.from(w.text).length;
            return Array.from({ length: n }, (_, k) => ({ t: w.t + (w.d * k) / n, d: w.d / n }));
          });
        const units = els.map((el, k) => ({ el, ...times[k], p: -1 }));
        setStretch(units, mode);
        return units;
      });
    }
  } else if (l?.plainLyrics) {
    body.innerHTML = `<div class="lyrics">${esc(l.plainLyrics).replace(/\n/g, '<br>')}</div>`;
  } else if (l !== undefined) {
    body.innerHTML = `<p class="panel-note">${l?.instrumental ? 'Instrumental' : 'No lyrics found for this song.'}</p>`;
  }
  if (timed || l) {
    body.insertAdjacentHTML('beforeend', `<p class="panel-src">${timed ? 'Word timing from NetEase Cloud Music' : `Lyrics from ${l.source || 'LRCLIB'}`}</p>`);
  }
}

// Runs every frame: picks the current line, sets each line's distance (drives blur/fade in CSS),
// and fills words/letters of the current line as they're sung. Follows the line unless the
// user scrolled in the last 3 s.
function syncLyrics(pos) {
  if (!lyricLines.length || !store.panel || store.panelTab !== 'lyrics') return;
  const i = lineAt(lyricLines, pos + 250); // small lead so the line lights up as it starts
  const box = $('#lyricsBody');
  if (i !== lyricIdx) {
    for (const u of lyricUnits[lyricIdx] || []) { u.el.style.removeProperty('--p'); u.el.classList.remove('lit'); u.p = -1; }
    setHolding(null);
    lyricIdx = i;
    box.querySelectorAll('[data-l]').forEach((el, k) => {
      el.style.setProperty('--d', Math.min(Math.abs(k - i), 5));
      el.classList.toggle('on', k === i);
      el.classList.toggle('past', k < i);
    });
    const el = box.querySelector(`[data-l="${i}"]`);
    if (el && performance.now() - userScrolledAt > 3000) {
      box.scrollTo({ top: el.offsetTop - box.clientHeight * 0.38, behavior: 'smooth' });
    }
  }
  const dt = Math.max(0, Math.min(100, pos - lastSyncPos)); // ms since last frame; 0 after seeks back
  lastSyncPos = pos;
  applyHold(lyricUnits[i], pos, dt);
  for (const u of lyricUnits[i] || []) {
    const p = Math.round(Math.min(1, Math.max(0, (pos + 80 - u.t) / u.d)) * 100) / 100;
    if (p === u.p) continue;
    u.p = p;
    u.el.style.setProperty('--p', p);
    u.el.classList.toggle('lit', p > 0);
  }
}

// Estimated timing says the current word is done, but the audio says the note is still held:
// keep that word going (push the rest of the line back) and stretch it while it's held.
// Only for guessed timing; NetEase word timing is already real.
function applyHold(units, pos, dt) {
  if (!units?.length || !store.holdDetect || shownWords) return setHolding(null);
  let c = -1;
  for (let k = 0; k < units.length; k++) if (units[k].t <= pos + 80) c = k;
  const u = units[c];
  if (!hold.held || !u || (pos + 80 - u.t) / u.d < 0.85) return setHolding(null);
  for (let k = c + 1; k < units.length; k++) units[k].t += dt;
  u.d += dt;
  u.h = Math.min(1, (u.h || 0) + dt / 1500); // stretch builds up over ~1.5 s of holding
  const el = store.lyricMode === 'letter' ? u.el.parentElement : u.el;
  setHolding(el);
  el.style.setProperty('--h', u.h);
}

function setHolding(el) {
  if (holdingEl === el) return;
  holdingEl?.classList.remove('holding');
  holdingEl = el;
  el?.classList.add('holding');
}

function showBgValues() {
  $('#bgIntensity').previousElementSibling.value = `${$('#bgIntensity').value}%`;
  $('#bgSpeed').previousElementSibling.value = `${$('#bgSpeed').value}%`;
}

function showOffset() {
  const v = store.lyricOffset || 0;
  $('#lyricOffset').previousElementSibling.value = !v ? 'in sync' : v > 0 ? `${v} ms earlier` : `${-v} ms later`;
}

function setFullLyrics(on) {
  $('#app').classList.toggle('lyrics-full', on);
  if (on && store.panelTab !== 'lyrics') { store.panelTab = 'lyrics'; showTab(); }
  lyricIdx = -2; // re-center on the next frame
  moveIndicator($('.panel-tabs'));
}

// ---------- home dashboard
const home = { at: 0, loading: false, recent: null, top: null, recentErr: null, topErr: null, q: '', search: null, searchErr: null };
const hasScopes = () => /user-top-read/.test(auth?.scope) && /user-read-recently-played/.test(auth?.scope);

const toTrack = (t) => {
  const imgs = t.album?.images || [];
  return {
    id: t.id, uri: t.uri, name: t.name, artists: t.artists.map((a) => a.name).join(', '),
    image: (imgs[1] || imgs[0])?.url || '', duration: t.duration_ms,
    start: 0, end: null, fadeIn: 0, fadeOut: 0,
  };
};

async function loadHome() {
  home.loading = true;
  const [r, t] = await Promise.allSettled([
    api('/me/player/recently-played?limit=50'),
    api('/me/top/tracks?time_range=short_term&limit=50'),
  ]);
  Object.assign(home, {
    loading: false,
    at: Date.now(),
    recent: r.status === 'fulfilled' ? unseen(r.value.items.map((x) => x.track).filter(Boolean).map(toTrack), []).slice(0, 12) : null,
    recentErr: r.reason?.message ?? null,
    top: t.status === 'fulfilled' ? unseen(t.value.items.map(toTrack), store.playlists).slice(0, 12) : null,
    topErr: t.reason?.message ?? null,
  });
  if (store.sel == null) {
    render();
    $('#view').classList.add('enter'); // cards fade in as they arrive
  }
}

const homeCard = (t, src, i) => `
  <div class="card" data-src="${src}" data-k="${i}" style="--i:${i}">
    <div class="card-art">${art(t.image)}
      <button class="card-play" data-act="dplay" title="Play">${I.play}</button>
      <button class="card-add" data-act="dadd" title="Add to playlist">${I.plus}</button>
    </div>
    <div class="tn">${esc(t.name)}</div>
    <div class="ta">${esc(t.artists)}</div>
  </div>`;

function homeSection(title, src, empty) {
  const list = home[src];
  const err = home[src + 'Err'];
  const body = err ? `<p class="home-note">${esc(err)}</p>`
    : !list ? `<div class="cards">${'<div class="card placeholder"><div class="card-art"></div></div>'.repeat(6)}</div>`
    : !list.length ? `<p class="home-note">${empty}</p>`
    : `<div class="cards">${list.map((t, i) => homeCard(t, src, i)).join('')}</div>`;
  return `<section class="home-sec"><h2>${title}</h2>${body}</section>`;
}

const searching = () => home.q.trim().length >= 2;
function updateHomeResults() {
  const box = $('#homeResults');
  if (!box) return;
  box.innerHTML = searching() ? homeSection(`Results for “${esc(home.q.trim())}”`, 'search', 'No songs found.') : '';
  $('.home').classList.toggle('searching', searching());
}

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function renderHome(view) {
  const ok = hasScopes();
  if (ok && !home.loading && Date.now() - home.at > 120000) loadHome();
  // keep typing uninterrupted when data arrives and Home re-renders
  const focused = document.activeElement?.id === 'homeSearch' ? document.activeElement.selectionStart : null;
  const tiles = store.playlists.slice(0, 8).map((p) => `
    <div class="tile" data-act="openpl" data-id="${p.id}">
      ${art(p.tracks[0]?.image, 'tile-art')}
      <span class="tile-name">${esc(p.name)}</span>
      <button class="tile-play" data-act="tileplay" title="Play">${I.play}</button>
    </div>`).join('');
  view.innerHTML = `
    <div class="home ${searching() ? 'searching' : ''}">
      <header class="home-head">
        <h1>${greeting()}</h1>
        <label class="home-search">${I.search}
          <input id="homeSearch" placeholder="Search songs" value="${esc(home.q)}" autocomplete="off" spellcheck="false">
        </label>
      </header>
      ${tiles ? `<div class="tiles">${tiles}</div>` : `
      <div class="notice">
        <p>No playlists yet. Make one and add songs by link or by searching.</p>
        <button class="btn primary" data-act="newpl">${I.plus}Create playlist</button>
      </div>`}
      <div id="homeResults"></div>
      <div class="home-feed">
        ${ok ? `${homeSection('Recently played', 'recent', 'Nothing played recently.')}
        ${homeSection('You might like', 'top', 'Your top songs are all in your playlists already.')}` : `
        <div class="notice">
          <p>To show what you've been listening to, EyezIfy needs two more Spotify permissions.</p>
          <button class="btn primary" data-act="reconnect">Reconnect Spotify</button>
        </div>`}
      </div>
    </div>`;
  updateHomeResults();
  if (focused != null) {
    const input = $('#homeSearch');
    input.focus();
    input.setSelectionRange(focused, focused);
  }
}

// ---------- song search (Spotify)
async function searchTracks(q) {
  const r = await api('/search?' + new URLSearchParams({ q, type: 'track', limit: '10' }));
  return (r.tracks?.items || []).filter(Boolean).map(toTrack);
}

// Debounced search; only the newest query's answer is used.
let searchSeq = 0;
let searchTimer = null;
function debouncedSearch(q, done) {
  clearTimeout(searchTimer);
  const seq = ++searchSeq;
  searchTimer = setTimeout(async () => {
    let list = null;
    let err = null;
    try { list = await searchTracks(q); } catch (e) { err = e.message; }
    if (seq === searchSeq) done(list, err);
  }, 250);
}

// playlist toolbar: typing a name instead of a link shows results to add
let addResults = [];
function showAddResults(list) {
  addResults = list || [];
  const form = $('#addForm');
  form?.querySelector('.results')?.remove();
  if (!form || !addResults.length) return;
  form.insertAdjacentHTML('beforeend', `<div class="results">${addResults.map((t, k) => `
    <button type="button" class="res ${k ? '' : 'sel'}" data-act="sadd" data-k="${k}">
      ${art(t.image)}<span class="res-text"><span class="tn">${esc(t.name)}</span><span class="ta">${esc(t.artists)}</span></span>
      <span class="dur">${fmt(t.duration)}</span>
    </button>`).join('')}</div>`);
  anim(form.querySelector('.results'), [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 160 });
}

function addTrackTo(p, t) {
  p.tracks.push({ ...t });
  save();
  render();
  const row = $(`.row[data-i="${p.tracks.length - 1}"]`);
  row?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  anim(row, [{ opacity: 0, transform: 'translateY(12px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 450 });
}

let menuTrack = null;
function openAddMenu(btn, t) {
  menuTrack = t;
  const m = $('#menu');
  m.innerHTML = store.playlists.length
    ? `<p>Add to</p>${store.playlists.map((p) => `<button data-id="${p.id}">${esc(p.name)}</button>`).join('')}`
    : '<p>Create a playlist first.</p>';
  m.hidden = false;
  const r = btn.getBoundingClientRect();
  m.style.left = `${Math.min(r.left, innerWidth - m.offsetWidth - 8)}px`;
  m.style.top = `${Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 8)}px`;
  anim(m, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 140 });
}

function goHome() {
  if (store.sel == null) return;
  store.sel = null;
  save();
  render(true);
}

function goStats() {
  if (store.sel === STATS) return;
  store.sel = STATS;
  save();
  render(true);
}

// ---------- statistics page
store.statRange ??= 7; // 7 / 30 days, 0 = all time
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const tipVal = (ms) => (ms > 0 && ms < 60000 ? 'under 1 min' : fmtListen(ms));

// Single-series bar chart. Each bar is a focusable button carrying its value (tooltip + aria-label),
// so nothing is hover-only. axis: label per bar or '' to skip; the tallest bar is labeled directly.
function barsHtml(values, labels, axis, peak) {
  const max = Math.max(...values, 1);
  return `
    <div class="bars" style="--n:${values.length}">
      ${values.map((v, i) => `
        <button class="bar ${i === peak ? 'peak' : ''}" style="--h:${(v / max).toFixed(3)};--i:${i}"
          data-v="${esc(tipVal(v))}" data-l="${esc(labels[i])}" aria-label="${esc(labels[i])}: ${esc(tipVal(v))}">
          <i></i>${i === peak ? `<b>${esc(fmtListen(v))}</b>` : ''}
        </button>`).join('')}
    </div>
    <div class="bars-x" style="--n:${values.length}">${axis.map((a) => `<span>${esc(a)}</span>`).join('')}</div>`;
}

function renderStats(view) {
  const sm = summarize(stats, store.statRange);
  const hourLabel = (h) => `${h}:00–${h + 1}:00`;
  const dayFmt = new Intl.DateTimeFormat('en', { weekday: 'short', day: 'numeric', month: 'short' });
  const dateOf = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const range = `
    <div class="seg" id="statRange">
      ${[[7, '7 days'], [30, '30 days'], [0, 'All time']].map(([v, l]) => `<button data-range="${v}" class="${store.statRange === v ? 'on' : ''}">${l}</button>`).join('')}
    </div>`;
  if (!sm.total) {
    view.innerHTML = `
      <div class="stats">
        <header class="stats-head"><h1>Statistics</h1>${range}</header>
        <div class="panel-empty stats-empty">${I.chart}<b>No listening ${store.statRange ? 'in this period' : 'yet'}</b>
          <span>EyezIfy counts what you play here, starting with your first song. Nothing leaves your computer.</span></div>
      </div>`;
    return moveIndicator($('#statRange'));
  }
  const meta = (id) => stats.meta[id] || { name: 'Unknown song', artists: '', image: '' };
  const topArtistMax = sm.topArtists[0]?.ms || 1;
  const insight = [
    sm.peakHour >= 0 && `around <b>${sm.peakHour}:00</b>`,
    sm.peakWeekday >= 0 && `on <b>${WEEKDAYS[sm.peakWeekday]}s</b>`,
  ].filter(Boolean).join(' and ');
  view.innerHTML = `
    <div class="stats">
      <header class="stats-head"><h1>Statistics</h1>${range}</header>
      <p class="stats-insight">You listen most ${insight}.</p>
      <div class="kpis">
        <div class="kpi"><span class="kpi-v" data-count="${sm.total}" data-fmt="listen">${fmtListen(sm.total)}</span><span class="kpi-l">Listening time</span></div>
        <div class="kpi"><span class="kpi-v" data-count="${sm.plays}">${sm.plays}</span><span class="kpi-l">Songs played</span></div>
        <div class="kpi"><span class="kpi-v" data-count="${sm.unique}">${sm.unique}</span><span class="kpi-l">Different songs</span></div>
        <div class="kpi"><span class="kpi-v" data-count="${sm.perDayAvg}" data-fmt="listen">${fmtListen(sm.perDayAvg)}</span><span class="kpi-l">Per day on average</span></div>
      </div>
      <section class="chart-card">
        <h2>Time of day</h2><p>Listening time per hour</p>
        ${barsHtml(sm.byHour, sm.byHour.map((_, h) => hourLabel(h)), sm.byHour.map((_, h) => (h % 6 ? '' : `${h}:00`)), sm.peakHour)}
      </section>
      <div class="chart-row">
        <section class="chart-card">
          <h2>Day of the week</h2><p>Listening time per weekday</p>
          ${barsHtml(sm.byWeekday, WEEKDAYS, WEEKDAYS.map((d) => d.slice(0, 3)), sm.peakWeekday)}
        </section>
        ${store.statRange ? `
        <section class="chart-card">
          <h2>Day by day</h2><p>Last ${store.statRange} days</p>
          ${barsHtml(sm.byDay.map((d) => d.ms), sm.byDay.map((d) => dayFmt.format(dateOf(d.date))),
            sm.byDay.map((d, i) => (store.statRange === 7 || i % 5 === 0 || i === sm.byDay.length - 1 ? dayFmt.format(dateOf(d.date)).split(',')[0] : '')),
            sm.byDay.reduce((b, d, i, a) => (d.ms > (a[b]?.ms ?? -1) ? i : b), -1))}
        </section>` : ''}
      </div>
      <div class="chart-row">
        <section class="chart-card">
          <h2>Top songs</h2><p>By listening time</p>
          <table class="top">
            <thead><tr><th>#</th><th>Song</th><th class="r">Plays</th><th class="r">Time</th></tr></thead>
            <tbody>${sm.topTracks.map((t, i) => { const m = meta(t.id); return `
              <tr style="--i:${i}"><td class="r-num">${i + 1}</td>
                <td><div class="top-song">${art(m.image, 'row-art')}<div class="ti"><div class="tn">${esc(m.name)}</div><div class="ta">${esc(m.artists)}</div></div></div></td>
                <td class="r">${t.plays}</td><td class="r">${fmtListen(t.ms)}</td></tr>`; }).join('') || '<tr><td colspan="4" class="home-note">No full plays yet.</td></tr>'}</tbody>
          </table>
        </section>
        <section class="chart-card">
          <h2>Top artists</h2><p>By listening time</p>
          <ol class="top-artists">${sm.topArtists.map((a, i) => `
            <li style="--i:${i}"><div class="ta-row"><span>${esc(a.name)}</span><span>${fmtListen(a.ms)}</span></div>
              <div class="share"><i style="--w:${((a.ms / topArtistMax) * 100).toFixed(1)}%"></i></div></li>`).join('') || '<li class="home-note">No full plays yet.</li>'}</ol>
        </section>
      </div>
    </div>`;
  moveIndicator($('#statRange'));
  countUp();
}

// KPI numbers count up from 0 when the page opens
function countUp() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const el of document.querySelectorAll('[data-count]')) {
    const target = Number(el.dataset.count);
    const show = el.dataset.fmt === 'listen' ? fmtListen : (v) => Math.round(v).toLocaleString('en');
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 800);
      el.textContent = show(target * (1 - (1 - k) ** 3));
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

// one tooltip for every bar: value first, label second; text only (no HTML from data)
function showTip(bar) {
  const tip = $('#chartTip');
  const v = document.createElement('b');
  v.textContent = bar.dataset.v;
  const l = document.createElement('span');
  l.textContent = bar.dataset.l;
  tip.replaceChildren(v, l);
  const r = bar.querySelector('i').getBoundingClientRect();
  tip.style.left = `${r.left + r.width / 2}px`;
  tip.style.top = `${Math.min(r.top, bar.getBoundingClientRect().bottom - 4) - 8}px`;
  tip.hidden = false;
}

// ---------- playlist actions
function newPlaylist() {
  const p = { id: crypto.randomUUID(), name: `Playlist ${store.playlists.length + 1}`, tracks: [] };
  store.playlists.push(p);
  store.sel = p.id;
  save();
  render(); // not render(true): the title must exist right away to focus it
  anim($('#view'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320 });
  const h = $('.pl-title');
  h.focus();
  getSelection().selectAllChildren(h);
}

async function addSong(p, link) {
  const id = parseTrackId(link);
  if (!id) return toast('That is not a Spotify song link');
  try {
    addTrackTo(p, toTrack(await api(`/tracks/${id}`)));
  } catch (e) {
    toast(e.message);
  }
}

// ---------- editor
let editing = null;
function openEditor(t) {
  editing = t;
  const f = $('#editForm');
  $('#edArt').src = t.image;
  $('#edTitle').textContent = t.name;
  $('#edMeta').textContent = `${t.artists} · ${fmt(t.duration)}`;
  f.start.value = t.start ? fmt(t.start) : '';
  f.end.value = t.end != null ? fmt(t.end) : '';
  f.fadeIn.value = t.fadeIn / 1000;
  f.fadeOut.value = t.fadeOut / 1000;
  syncOutputs();
  $('#editor').showModal();
}
function syncOutputs() {
  const f = $('#editForm');
  paintRanges();
  const dur = editing?.duration || 1;
  const start = parseTime(f.start.value) ?? 0;
  const end = parseTime(f.end.value) ?? dur;
  if (!isNaN(start) && !isNaN(end) && end > start) {
    const len = Math.min(end, dur) - start;
    const viz = $('#trimviz');
    viz.style.setProperty('--l', `${(start / dur) * 100}%`);
    viz.style.setProperty('--w', `${(len / dur) * 100}%`);
    viz.style.setProperty('--fi', `${Math.min(100, ((f.fadeIn.value * 1000) / len) * 100)}%`);
    viz.style.setProperty('--fo', `${Math.min(100, ((f.fadeOut.value * 1000) / len) * 100)}%`);
    $('#tvStart').textContent = fmt(start);
    $('#tvEnd').textContent = `${fmt(Math.min(end, dur))} · plays ${fmt(len)}`;
  }
  f.fiOut.value = `${f.fadeIn.value}s`;
  f.foOut.value = `${f.fadeOut.value}s`;
}
function saveEditor(e) {
  e.preventDefault();
  const f = $('#editForm');
  const t = editing;
  const start = parseTime(f.start.value) ?? 0;
  let end = parseTime(f.end.value);
  if (isNaN(start) || isNaN(end)) return toast('Use times like 1:23 or 45');
  if (end != null && end >= t.duration) end = null;
  if (start >= (end ?? t.duration)) return toast('Start must be before the end');
  Object.assign(t, { start, end, fadeIn: f.fadeIn.value * 1000, fadeOut: f.fadeOut.value * 1000 });
  save();
  closeEditor();
  render();
}
async function closeEditor() {
  const d = $('#editor');
  await anim(d, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96) translateY(6px)' }], { duration: 180, easing: 'ease-in' });
  d.close();
}

// ---------- playback engine (Spotify Web Playback SDK)
let player = null;
let deviceId = null;
let sdkState = null;
let playing = { plId: null, track: null, i: -1, since: 0 };
let volume = store.volume ?? 0.8;
let lastVol = -1;
let busy = false;

async function setVol(v) {
  if (!player || Math.abs(v - lastVol) < 0.005) return;
  lastVol = v;
  await player.setVolume(v);
}

function initPlayer() {
  window.onSpotifyWebPlaybackSDKReady = () => {
    player = new Spotify.Player({ name: 'EyezIfy', getOAuthToken: (cb) => token().then(cb, (e) => toast(e.message)), volume });
    player.addListener('ready', ({ device_id }) => (deviceId = device_id));
    player.addListener('not_ready', () => (deviceId = null));
    for (const ev of ['initialization_error', 'authentication_error', 'account_error', 'playback_error']) {
      player.addListener(ev, ({ message }) => toast(ev === 'account_error' ? 'Spotify Premium is required for playback' : message));
    }
    player.addListener('player_state_changed', (s) => { sdkState = s; updatePlayer(); });
    player.connect();
    setInterval(tick, 200);
  };
  const s = document.createElement('script');
  s.src = 'https://sdk.scdn.co/spotify-player.js';
  document.head.append(s);
}

// loose: a song outside any playlist (from Home); it plays once, then playback stops.
async function playTrack(plId, i, loose) {
  const p = loose ? null : store.playlists.find((x) => x.id === plId);
  const t = loose || p?.tracks[i];
  if (loose) plId = null;
  if (!t) return stop();
  if (!deviceId) return toast('Player is still connecting…');
  busy = true;
  try {
    playing = { plId, track: t, i, since: Date.now() };
    prog = null;
    await setVol(fades(t, p).fadeIn > 0 ? 0 : volume);
    await api(`/me/player/play?device_id=${deviceId}`, {
      method: 'PUT', body: JSON.stringify({ uris: [t.uri], position_ms: t.start || 0 }),
    });
  } catch (e) {
    toast(e.message);
  } finally {
    busy = false;
  }
  render();
  updatePlayer();
}

async function stop() {
  playing = { plId: null, track: null, i: -1, since: 0 };
  await player?.pause();
  await setVol(volume);
  render();
  updatePlayer();
}

// auto=true when the song reached its end point (repeat-one applies only then).
async function advance(dir, fade = true, auto = false) {
  if (!playing.track || busy) return;
  busy = true;
  if (fade && sdkState && !sdkState.paused) {
    const from = lastVol; // quick fade-out on manual skip
    for (let k = 1; k <= 12; k++) { await setVol(from * (1 - k / 12)); await sleep(35); }
  }
  busy = false;
  const p = store.playlists.find((x) => x.id === playing.plId);
  if (!p) return stop();
  const n = p.tracks.length;
  let i = p.tracks.indexOf(playing.track);
  const removed = i < 0;
  if (removed) i = playing.i - 1; // current song was removed: continue where it was
  let j;
  if (auto && store.repeat === 'one' && !removed) j = i;
  // shortcut: shuffle picks randomly with no history, so "previous" goes back in list order.
  else if (store.shuffle && dir > 0 && n > 1) do j = Math.floor(Math.random() * n); while (j === i);
  else {
    j = i + dir;
    if (j >= n && store.repeat === 'all') j = 0; // past the end without repeat: playTrack stops
    if (j < 0) j = 0;
  }
  await playTrack(p.id, j);
}

async function prev() {
  if (!playing.track) return;
  const start = playing.track.start || 0;
  if (sdkState && sdkState.position - start > 3000) return player.seek(start);
  advance(-1);
}

async function togglePlay() {
  if (playing.track) return player?.togglePlay();
  const p = sel();
  if (p?.tracks.length) playTrack(p.id, 0);
}

async function tick() {
  const t = playing.track;
  if (!t || busy || Date.now() - playing.since < 1000) return;
  const s = await player.getCurrentState();
  if (!s) return;
  sdkState = s;
  const cur = s.track_window.current_track;
  if (cur?.uri !== t.uri && cur?.linked_from?.uri !== t.uri) return; // still switching tracks
  const end = Math.min(t.end ?? s.duration, s.duration);
  const clock = trackClock(prog?.track === t ? prog : null, s, performance.now(), Date.now());
  prog = { ...clock, track: t, end, dur: s.duration, start: t.start || 0 };
  recordListen(t, s.paused);
  if (!s.paused && clock.pos >= end - 250) return advance(1, false, true);
  const p = store.playlists.find((x) => x.id === playing.plId);
  const talking = store.duck && performance.now() - voice.at < 800;
  duck = duckStep(duck, talking ? store.duckLevel : 1);
  setVol(volume * duck * gain(clock.pos, { start: t.start || 0, end, ...fades(t, p) }));
}

// ---------- events
function bind() {
  $('#newPl').insertAdjacentHTML('afterbegin', I.plus);
  $('#prev').innerHTML = I.prev;
  $('#next').innerHTML = I.next;
  $('#volIcon').onclick = () => {
    if (volume > 0) { store.unmuted = volume; setVolume(0); } else setVolume(store.unmuted || 0.6);
  };
  $('#shuffle').innerHTML = I.shuffle;
  $('#repeat').innerHTML = I.repeat;
  setVolume(volume);
  updatePlayer();
  updateModes();
  drawProgress();

  // appearance dialog
  $('#openSettings').insertAdjacentHTML('afterbegin', I.tune);

  // compact top bar once the playlist header scrolls away
  $('#view').addEventListener('scroll', (e) => e.currentTarget.classList.toggle('scrolled', e.currentTarget.scrollTop > 200), { passive: true });

  // cursor spotlight on rows, cards and sidebar items
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest?.('.row:not(.head), .pl, .card-art');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
  addEventListener('resize', () => moveIndicator($('.panel-tabs')));
  document.fonts.ready.then(() => moveIndicator($('.panel-tabs')));
  $('#openSettings').onclick = () => {
    renderSwatches();
    $('#optGlass').checked = !!store.glass;
    $('#optAdaptive').checked = !!store.adaptive;
    $('#optReveal').checked = !!store.lyricReveal;
    $('#optHold').checked = !!store.holdDetect;
    $('#lyricOffset').value = store.lyricOffset || 0;
    showOffset();
    document.querySelectorAll('#lyricMode [data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === store.lyricMode));
    $('#optDuck').checked = !!store.duck;
    $('#duckLevel').value = Math.round(store.duckLevel * 100);
    $('#duckLevel').previousElementSibling.value = `${$('#duckLevel').value}%`;
    voiceStatus();
    $('#settings').showModal();
    document.querySelectorAll('#bgMode [data-bg]').forEach((b) => b.classList.toggle('on', b.dataset.bg === store.bg));
    $('#bgIntensity').value = Math.round(store.bgIntensity * 100);
    $('#bgSpeed').value = Math.round(store.bgSpeed * 100);
    $('#optBgReact').checked = !!store.bgReact;
    showBgValues();
    moveIndicator($('#lyricMode')); // needs the dialog open to measure
    moveIndicator($('#bgMode'));
    paintRanges();
  };
  $('#setDone').onclick = async () => {
    await anim($('#settings'), [{ opacity: 1 }, { opacity: 0, transform: 'scale(.96) translateY(6px)' }], { duration: 180, easing: 'ease-in' });
    $('#settings').close();
  };
  $('#swatches').onclick = (e) => {
    const k = e.target.closest('[data-theme]')?.dataset.theme;
    if (!k) return;
    store.theme = k;
    save();
    applyTheme();
    renderSwatches();
  };
  $('#swatches').oninput = (e) => {
    if (e.target.id !== 'customColor') return;
    store.custom = e.target.value;
    store.theme = 'custom';
    save();
    applyTheme();
    const sw = e.target.closest('.swatch');
    sw.style.setProperty('--s1', store.custom);
    $('#swatches .on')?.classList.remove('on');
    sw.classList.add('on');
  };
  $('#optGlass').onchange = (e) => { store.glass = e.target.checked; save(); applyTheme(); };
  $('#lyricMode').onclick = (e) => {
    const m = e.target.closest('[data-mode]')?.dataset.mode;
    if (!m) return;
    store.lyricMode = m;
    save();
    document.querySelectorAll('#lyricMode [data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    moveIndicator($('#lyricMode'));
    renderLyrics();
  };
  $('#optReveal').onchange = (e) => { store.lyricReveal = e.target.checked; save(); renderLyrics(); };
  $('#lyricOffset').oninput = (e) => { store.lyricOffset = Number(e.target.value); save(); showOffset(); };
  $('#optHold').onchange = (e) => { store.holdDetect = e.target.checked; save(); syncAudioWatch(); };
  window.eyez?.onHold((v) => (hold.held = v.held));
  window.eyez?.onLevel((v) => { if (bgReacts() && !shownPaused) ambient?.pulse(v); });
  $('#bgMode').onclick = (e) => {
    const m = e.target.closest('[data-bg]')?.dataset.bg;
    if (!m) return;
    store.bg = m;
    save();
    document.querySelectorAll('#bgMode [data-bg]').forEach((b) => b.classList.toggle('on', b.dataset.bg === m));
    moveIndicator($('#bgMode'));
    applyBackground();
  };
  $('#bgIntensity').oninput = (e) => { store.bgIntensity = e.target.value / 100; save(); showBgValues(); applyBackground(); };
  $('#bgSpeed').oninput = (e) => { store.bgSpeed = e.target.value / 100; save(); showBgValues(); applyBackground(); };
  $('#optBgReact').onchange = (e) => { store.bgReact = e.target.checked; save(); syncAudioWatch(); };
  $('#optAdaptive').onchange = (e) => { store.adaptive = e.target.checked; save(); syncCoverTheme(); };
  $('#optDuck').onchange = (e) => { store.duck = e.target.checked; save(); window.eyez?.watchVoice(store.duck); voiceStatus(); };
  $('#duckLevel').oninput = (e) => {
    store.duckLevel = e.target.value / 100;
    e.target.previousElementSibling.value = `${e.target.value}%`;
    save();
  };
  window.eyez?.onVoice((v) => {
    voice.active = v.active;
    voice.error = v.error;
    if (v.level > VOICE_THRESHOLD) voice.at = performance.now();
    voiceStatus();
  });
  window.eyez?.watchVoice(store.duck);

  $('#shuffle').onclick =() => { store.shuffle = !store.shuffle; save(); updateModes(); };
  $('#repeat').onclick = () => {
    store.repeat = { off: 'all', all: 'one', one: 'off' }[store.repeat];
    save();
    updateModes();
  };

  $('#newPl').onclick = newPlaylist;
  $('#logout').onclick = logout;
  $('#play').onclick = togglePlay;
  $('#next').onclick = () => advance(1);
  $('#prev').onclick = prev;
  $('#vol').oninput = (e) => setVolume(e.target.value / 100);
  $('#bar').onclick = (e) => {
    const t = playing.track;
    if (!t || !sdkState) return;
    const r = e.currentTarget.getBoundingClientRect();
    const end = t.end ?? sdkState.duration;
    const ms = ((e.clientX - r.left) / r.width) * sdkState.duration;
    player.seek(Math.round(Math.min(Math.max(ms, t.start || 0), end - 1500)));
  };

  $('#panelBtn').innerHTML = I.lyrics;
  $('#fullBtn').innerHTML = I.expand;
  $('#panelBtn').onclick = () => { store.panel = !store.panel; save(); renderPanel(); };
  $('#panel').onclick = (e) => {
    const tab = e.target.closest('[data-tab]')?.dataset.tab;
    if (tab) { store.panelTab = tab; save(); showTab(); lyricIdx = -2; }
    if (e.target.closest('#fullBtn')) setFullLyrics(!$('#app').classList.contains('lyrics-full'));
    const line = e.target.closest('.lyrics.synced [data-l]');
    if (line && playing.track) { userScrolledAt = 0; player?.seek(lyricLines[line.dataset.l].t); }
  };
  $('#lyricsBody').addEventListener('wheel', () => (userScrolledAt = performance.now()), { passive: true });
  renderPanel();
  $('#homeBtn').insertAdjacentHTML('afterbegin', I.home);
  $('#homeBtn').onclick = goHome;
  $('#statsBtn').insertAdjacentHTML('afterbegin', I.chart);
  $('#statsBtn').onclick = goStats;
  $('#playlists').addEventListener('scroll', moveSideInd, { passive: true });
  addEventListener('resize', moveSideInd);
  document.fonts.ready.then(moveSideInd);
  for (const ev of ['pointerover', 'focusin']) document.addEventListener(ev, (e) => { const b = e.target.closest?.('.bar'); if (b) showTip(b); });
  for (const ev of ['pointerout', 'focusout']) document.addEventListener(ev, (e) => { if (e.target.closest?.('.bar')) $('#chartTip').hidden = true; });
  $('aside .brand').onclick = goHome;
  $('#menu').onclick = (e) => {
    const id = e.target.closest('button[data-id]')?.dataset.id;
    const p = store.playlists.find((x) => x.id === id);
    if (!p || !menuTrack) return;
    p.tracks.push({ ...menuTrack });
    home.top = home.top?.filter((x) => x.id !== menuTrack.id) ?? null;
    save();
    $('#menu').hidden = true;
    toast(`Added to ${p.name}`);
    render();
  };
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#menu, [data-act="dadd"]')) $('#menu').hidden = true;
  });

  $('#playlists').onclick = (e) => {
    const b = e.target.closest('.pl');
    if (!b || b.dataset.id === store.sel) return;
    store.sel = b.dataset.id;
    save();
    render(true);
  };

  const view = $('#view');
  view.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    const p = sel();
    const i = Number(e.target.closest('.row')?.dataset.i);
    if (act === 'newpl') newPlaylist();
    if (act === 'reconnect') logout();
    const range = e.target.closest('#statRange [data-range]');
    if (range) { store.statRange = Number(range.dataset.range); save(); render(); return; }
    if (act === 'openpl') { store.sel = e.target.closest('.tile').dataset.id; save(); render(true); return; }
    if (act === 'tileplay') { const id = e.target.closest('.tile').dataset.id; if (store.playlists.find((x) => x.id === id)?.tracks.length) playTrack(id, 0); return; }
    if (act === 'radd') {
      const r = recs.get(p?.id);
      const t = r?.list?.[e.target.closest('[data-k]').dataset.k];
      if (t) { r.list = r.list.filter((x) => x !== t); addTrackTo(p, t); toast(`Added ${t.name}`); }
      return;
    }
    if (act === 'rrefresh' && p) { recs.delete(p.id); loadRecs(p, true); return; }
    if (act === 'sadd') {
      const t = addResults[e.target.closest('.res').dataset.k];
      if (t && p) { addTrackTo(p, t); toast(`Added ${t.name}`); }
      return;
    }
    const c = e.target.closest('.card[data-src]');
    const ct = c && home[c.dataset.src]?.[c.dataset.k];
    if (act === 'dplay' && ct) playTrack(null, 0, ct);
    if (act === 'dadd' && ct) openAddMenu(e.target.closest('button'), ct);
    if (!p) return; // Home view: the actions below need a playlist
    if (act === 'shuf') { store.shuffle = !store.shuffle; save(); updateModes(); }
    if (act === 'playall') playing.plId === p.id ? togglePlay() : p.tracks.length && playTrack(p.id, 0);
    if (act === 'play') playTrack(p.id, i);
    if (act === 'edit') openEditor(p.tracks[i]);
    if (act === 'rm') {
      const t = p.tracks[i];
      anim(e.target.closest('.row'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-16px)' }], { duration: 220, easing: 'ease-in' })
        .then(() => {
          const k = p.tracks.indexOf(t);
          if (k < 0) return; // double click: already removed
          p.tracks.splice(k, 1);
          save();
          render();
        });
    }
    if (act === 'plset') {
      plsetOpen = !plsetOpen;
      e.target.closest('[data-act]').classList.toggle('on', plsetOpen);
      $('.plset').classList.toggle('open', plsetOpen);
    }
    if (act === 'delpl' && confirm(`Delete "${p.name}"?`)) {
      if (playing.plId === p.id) stop();
      store.playlists = store.playlists.filter((x) => x !== p);
      store.sel = store.playlists[0]?.id ?? null;
      save();
      render(true);
    }
  };
  // playlist fade defaults: update live while dragging, re-render chips on release
  view.addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (!k) return;
    sel()[k] = e.target.value * 1000;
    e.target.previousElementSibling.value = `${e.target.value}s`;
    save();
  });
  view.addEventListener('change', (e) => { if (e.target.dataset.k) render(); });

  // drag to reorder
  let dragFrom = null;
  const clearDrop = () => view.querySelectorAll('.drop-before, .drop-after').forEach((r) => r.classList.remove('drop-before', 'drop-after'));
  view.addEventListener('dragstart', (e) => {
    const row = e.target.closest?.('.row[data-i]');
    if (!row) return;
    dragFrom = Number(row.dataset.i);
    e.dataTransfer.effectAllowed = 'move';
    requestAnimationFrame(() => row.classList.add('dragging'));
  });
  view.addEventListener('dragover', (e) => {
    const row = e.target.closest('.row[data-i]');
    if (dragFrom == null || !row) return;
    e.preventDefault();
    const r = row.getBoundingClientRect();
    clearDrop();
    row.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
  });
  view.addEventListener('drop', (e) => {
    const row = e.target.closest('.row[data-i]');
    if (dragFrom == null || !row) return;
    e.preventDefault();
    const tracks = sel().tracks;
    let to = Number(row.dataset.i) + (row.classList.contains('drop-after') ? 1 : 0);
    if (to > dragFrom) to--;
    const [moved] = tracks.splice(dragFrom, 1);
    tracks.splice(to, 0, moved);
    save();
    render();
    anim($(`.row[data-i="${to}"]`), [{ background: 'color-mix(in srgb, var(--a1) 35%, transparent)' }, { background: 'transparent' }], { duration: 700 });
  });
  view.addEventListener('dragend', () => {
    dragFrom = null;
    clearDrop();
    view.querySelector('.dragging')?.classList.remove('dragging');
  });
  view.ondblclick = (e) => {
    const row = e.target.closest('.row[data-i]');
    if (row && !e.target.closest('button')) playTrack(store.sel, Number(row.dataset.i));
  };
  // search as you type: Home search box and the playlist add box
  view.addEventListener('input', (e) => {
    if (e.target.id === 'homeSearch') {
      home.q = e.target.value;
      if (!searching()) { home.search = null; return updateHomeResults(); }
      home.search = null;
      home.searchErr = null;
      updateHomeResults();
      return debouncedSearch(home.q.trim(), (list, err) => { home.search = list; home.searchErr = err; updateHomeResults(); });
    }
    if (e.target.name === 'link') {
      const q = e.target.value.trim();
      if (q.length < 2 || parseTrackId(q)) { clearTimeout(searchTimer); searchSeq++; return showAddResults(null); }
      debouncedSearch(q, (list, err) => { if (err) toast(err); showAddResults(list); });
    }
  });
  view.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && e.target.name === 'link') showAddResults(null);
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#addForm')) showAddResults(null); });

  view.onsubmit = (e) => {
    e.preventDefault();
    const input = e.target.link;
    if (parseTrackId(input.value)) addSong(sel(), input.value);
    else if (addResults[0]) { addTrackTo(sel(), addResults[0]); toast(`Added ${addResults[0].name}`); }
    else return; // typed a name but results haven't arrived yet: keep the text
    input.value = '';
    showAddResults(null);
  };
  view.addEventListener('focusout', (e) => {
    if (!e.target.matches('.pl-title')) return;
    sel().name = e.target.textContent.trim() || 'Untitled';
    e.target.textContent = sel().name;
    $('.topbar-title').textContent = sel().name;
    save();
    renderSidebar();
  });
  view.addEventListener('keydown', (e) => {
    if (e.target.matches('.pl-title') && e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
  });

  $('#editForm').oninput = syncOutputs;
  $('#editForm').onsubmit = saveEditor;
  $('#edCancel').onclick = closeEditor;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#app').classList.contains('lyrics-full') && !document.querySelector('dialog[open]')) setFullLyrics(false);
    if (e.code !== 'Space' || e.target.closest('input, [contenteditable], dialog')) return;
    e.preventDefault();
    togglePlay();
  });
}

// ---------- boot
async function boot() {
  // Discord ducking, held-note detection and the music pulse record audio through PipeWire (Linux)
  document.body.classList.toggle('no-linux-audio', !!window.eyez && window.eyez.platform !== 'linux');
  applyTheme();
  applyBackground();
  const q = new URLSearchParams(location.search);
  if (q.has('code') || q.has('error')) {
    history.replaceState(null, '', '/');
    if (q.has('error')) toast('Spotify login: ' + q.get('error'));
    else {
      try {
        await tokenRequest({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: REDIRECT, code_verifier: sessionStorage.getItem('verifier') });
      } catch (e) {
        toast(e.message);
      }
    }
  }
  if (!auth) {
    $('#setup').hidden = false;
    $('#redirect').textContent = REDIRECT;
    $('#clientId').value = store.clientId;
    $('#connect').onclick = login;
    return;
  }
  $('#app').hidden = false;
  bind();
  render();
  initPlayer();
}

boot();
