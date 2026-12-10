// castlabs Electron: stock Electron has no Widevine, which the Spotify Web Playback SDK needs.
const { app, BrowserWindow, components, dialog, ipcMain, shell, screen } = require('electron');
const { spawn, execFile } = require('child_process');
const audio = require('./audio');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Fixed loopback origin: Spotify redirect URI must match it exactly, and localStorage is keyed by it.
const PORT = 8888;
const ROOT = path.join(__dirname, 'app');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(ROOT + path.sep)) return res.writeHead(403).end();
  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.on('error', (e) => {
  dialog.showErrorBox('EyezIfy', `Cannot start on port ${PORT}: ${e.message}`);
  app.quit();
});

// ---------- Discord voice detection (Linux, PipeWire)
// Finds Discord's playback stream via pactl and records only that stream with pw-record,
// so the renderer can lower the music while someone in the call is talking.
let win = null;
let voiceTimer = null;
let voiceProc = null;
let voiceTarget = null;

const DISCORD = /discord|vesktop|webcord|legcord|armcord|equibop/i;
const sendVoice = (v) => win?.webContents.send('voice', v);

// All app playback streams (their PipeWire properties), via pactl.
function listStreams(cb) {
  execFile('pactl', ['-f', 'json', 'list', 'sink-inputs'], (err, out) => {
    if (err) return cb(null, 'pactl not found');
    try {
      cb(JSON.parse(out).map((s) => s.properties));
    } catch {
      cb(null, 'Could not read audio streams');
    }
  });
}

function findDiscordStream(cb) {
  listStreams((streams, error) => {
    if (error) return cb(null, error);
    const voice = streams.find((p) => p['application.name'] === 'WEBRTC VoiceEngine')
      || streams.find((p) => DISCORD.test(`${p['application.name']} ${p['application.process.binary']}`));
    cb(voice ? voice['object.serial'] : null);
  });
}

function stopRecorder() {
  voiceProc?.kill();
  voiceProc = null;
  voiceTarget = null;
}

function pollVoice() {
  findDiscordStream((target, error) => {
    if (error) return sendVoice({ active: false, error });
    if (target === voiceTarget) return;
    stopRecorder();
    if (!target) return sendVoice({ active: false });
    voiceTarget = target;
    // 8 kHz mono 16-bit is plenty for a loudness level
    const proc = spawn('pw-record', ['--target', String(target), '--rate', '8000', '--channels', '1', '--format', 's16', '--raw', '-']);
    voiceProc = proc;
    let sum = 0;
    let n = 0;
    proc.stdout.on('data', (buf) => {
      for (let i = 0; i + 1 < buf.length; i += 2) { const v = buf.readInt16LE(i) / 32768; sum += v * v; n++; }
      if (n >= 400) { // ~50 ms
        sendVoice({ active: true, level: Math.sqrt(sum / n) });
        sum = 0;
        n = 0;
      }
    });
    proc.on('error', () => sendVoice({ active: false, error: 'pw-record not found' }));
    proc.on('exit', () => { if (voiceProc === proc) { voiceProc = null; voiceTarget = null; } });
  });
}

ipcMain.on('voice-watch', (_e, on) => {
  clearInterval(voiceTimer);
  stopRecorder();
  if (!on) return;
  pollVoice();
  voiceTimer = setInterval(pollVoice, 3000); // Discord's stream appears/changes when a call starts
});

// ---------- held-note detection on EyezIfy's own playback (opt-in setting)
// Records only this app's output stream and tells the page when a note is being held,
// so lyrics can stretch the word being sung. Nothing is saved or sent anywhere.
let selfTimer = null;
let selfProc = null;
let selfTarget = null;

function stopSelf() {
  selfProc?.kill();
  selfProc = null;
  selfTarget = null;
}

function pollSelf() {
  listStreams((streams) => {
    // our audio comes from one of Electron's own processes (the audio service)
    const pids = new Set(app.getAppMetrics().map((m) => m.pid));
    const target = streams?.find((p) => pids.has(Number(p['application.process.id'])))?.['object.serial'] ?? null;
    if (target === selfTarget) return;
    stopSelf();
    if (!target) return;
    selfTarget = target;
    const proc = spawn('pw-record', ['--target', String(target), '--rate', String(audio.RATE), '--channels', '1', '--format', 's16', '--raw', '-']);
    selfProc = proc;
    const ring = new Float32Array(audio.N);
    let w = 0;
    let total = 0;
    let rest = null; // half a sample left over from the previous chunk
    let st = { avg: 0, last: 0, run: 0, held: false };
    proc.stdout.on('data', (chunk) => {
      const buf = rest ? Buffer.concat([rest, chunk]) : chunk;
      const end = buf.length & ~1;
      rest = end < buf.length ? buf.subarray(end) : null;
      for (let i = 0; i < end; i += 2) {
        ring[w] = buf.readInt16LE(i) / 32768;
        w = (w + 1) % audio.N;
        if (++total % audio.HOP || total < audio.N) continue;
        const frame = new Float32Array(audio.N);
        frame.set(ring.subarray(w));
        frame.set(ring.subarray(0, w), audio.N - w);
        const f = audio.analyzeFrame(frame);
        const next = audio.holdStep(st, f, (audio.HOP / audio.RATE) * 1000);
        if (next.held !== st.held) win?.webContents.send('hold', { held: next.held });
        // loudness vs. the song's recent average, for the background pulse (~15 per second)
        if (total % (audio.HOP * 2) === 0 && next.avg > 0) win?.webContents.send('level', f.energy / next.avg);
        st = next;
      }
    });
    proc.on('error', () => {});
    proc.on('exit', () => { if (selfProc === proc) { selfProc = null; selfTarget = null; } });
  });
}

ipcMain.on('hold-watch', (_e, on) => {
  clearInterval(selfTimer);
  stopSelf();
  if (!on) return;
  pollSelf();
  selfTimer = setInterval(pollSelf, 3000); // the stream appears once playback starts
});

// ---------- word-timed lyrics (NetEase Cloud Music, unofficial API)
// Lives here because NetEase sends no CORS headers, so the page can't fetch it directly.
const norm = (s) => s.toLowerCase().replace(/\(.*?\)|\[.*?\]|\s-\s.*$/g, '').replace(/[^\p{L}\p{N}]/gu, '');

async function wordLyrics({ name, artist, duration } = {}) {
  const okStr = (s) => typeof s === 'string' && s.length > 0 && s.length <= 200;
  if (!okStr(name) || !okStr(artist) || !Number.isFinite(duration)) return null;
  const get = async (url) => (await fetch(url, { signal: AbortSignal.timeout(6000) })).json();
  const q = new URLSearchParams({ s: `${name} ${artist}`, type: '1', limit: '10' });
  const songs = (await get(`https://music.163.com/api/search/get?${q}`)).result?.songs || [];
  const n = norm(name);
  const a = norm(artist);
  // strict match so we never show another song's lyrics
  const hit = songs.find((s) => {
    const sn = norm(s.name);
    return (sn === n || sn.startsWith(n) || n.startsWith(sn)) && sn
      && s.artists?.some((x) => norm(x.name) === a)
      && Math.abs(s.duration - duration) < 3000;
  });
  if (!hit) return null;
  const j = await get(`https://music.163.com/api/song/lyric/v1?id=${hit.id}&lv=1&yv=1`);
  const yrc = /^\[\d+,\d+\]/m.test(j.yrc?.lyric || '') ? j.yrc.lyric : '';
  const lrc = /^\[\d+:\d+/m.test(j.lrc?.lyric || '') ? j.lrc.lyric : '';
  return yrc || lrc ? { yrc, lrc } : null; // line-timed lrc alone still beats "no lyrics"
}

ipcMain.handle('word-lyrics', (_e, q) => wordLyrics(q).catch(() => null));

app.whenReady().then(async () => {
  await components.whenReady();
  server.listen(PORT, '127.0.0.1', () => {
    // never open larger than the screen (the right panel and player bar got cut off)
    const area = screen.getPrimaryDisplay().workAreaSize;
    const fits = area.width >= 1320 && area.height >= 840;
    win = new BrowserWindow({
      width: Math.min(1320, area.width), height: Math.min(840, area.height), minWidth: 900, minHeight: 560,
      backgroundColor: '#0e0e10', autoHideMenuBar: true, title: 'EyezIfy',
      webPreferences: { preload: path.join(__dirname, 'preload.js') },
    });
    // links like "Read more on Wikipedia" open in the system browser, never inside the app
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://')) shell.openExternal(url);
      return { action: 'deny' };
    });
    if (!fits) win.maximize();
    win.loadURL(`http://127.0.0.1:${PORT}/`);
  });
});

app.on('before-quit', () => { stopRecorder(); stopSelf(); });

app.on('window-all-closed', () => app.quit());
