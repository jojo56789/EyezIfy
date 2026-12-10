// Only bridge exposed to the page: Discord voice levels, word-timed lyrics, held-note signal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('eyez', {
  platform: process.platform, // the audio-listening features need PipeWire, i.e. Linux
  watchVoice: (on) => ipcRenderer.send('voice-watch', !!on),
  onVoice: (cb) => ipcRenderer.on('voice', (_e, v) => cb(v)),
  wordLyrics: (q) => ipcRenderer.invoke('word-lyrics', q),
  watchHold: (on) => ipcRenderer.send('hold-watch', !!on),
  onHold: (cb) => ipcRenderer.on('hold', (_e, v) => cb(v)),
  onLevel: (cb) => ipcRenderer.on('level', (_e, v) => cb(v)),
});
