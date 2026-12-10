<p align="center">
  <img src="docs/banner.png" alt="EyezIfy: your Spotify songs, cut and faded the way you want, with lyrics that light up as they're sung" width="100%">
</p>

<p align="center">
  <a href="https://github.com/jojo56789/EyezIfy/releases/latest"><img src="https://img.shields.io/github/v/release/jojo56789/EyezIfy?style=for-the-badge&label=download&color=ffae42&labelColor=131316" alt="Latest release"></a>
  <a href="https://github.com/jojo56789/EyezIfy/actions/workflows/release.yml"><img src="https://img.shields.io/github/actions/workflow/status/jojo56789/EyezIfy/release.yml?style=for-the-badge&label=build&labelColor=131316" alt="Build status"></a>
  <a href="https://github.com/jojo56789/EyezIfy/releases"><img src="https://img.shields.io/github/downloads/jojo56789/EyezIfy/total?style=for-the-badge&color=ff5a36&labelColor=131316" alt="Downloads"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-131316?style=flat-square&logo=windows&logoColor=ededef" alt="Windows">
  <img src="https://img.shields.io/badge/Linux-131316?style=flat-square&logo=linux&logoColor=ededef" alt="Linux">
  <img src="https://img.shields.io/badge/Electron-131316?style=flat-square&logo=electron&logoColor=ededef" alt="Electron">
  <img src="https://img.shields.io/badge/Spotify_Premium-131316?style=flat-square&logo=spotify&logoColor=ededef" alt="Needs Spotify Premium">
</p>

<h3 align="center">
  <a href="https://github.com/jojo56789/EyezIfy/releases/latest">⬇ Download for Windows</a>
  &nbsp;·&nbsp;
  <a href="#-setup">🔑 Connect Spotify</a>
</h3>

<br>

<table>
<tr>
<td width="45%" valign="top">

### Play songs your way

EyezIfy is a desktop player for your Spotify songs. Build your own playlists from song links or by searching, then decide how each song plays: **start late, stop early, fade in and fade out**.

While a song plays, the lyrics panel follows along **line by line, word by word or letter by letter**, and can fill the whole window.

Everything you set up stays on your computer.

</td>
<td width="55%" align="center">
<img src="docs/screenshot-lyrics.png" alt="Full-screen lyrics with the cover on the left" width="520">
<br><sub>Full-screen lyrics</sub>
</td>
</tr>
</table>

## ✨ Features

| | |
| --- | --- |
| 🎵 **Your own playlists** | Add songs by Spotify link or by searching, drag to reorder, shuffle and repeat |
| ✂️ **Trims** | Set where each song starts and ends |
| 🌅 **Fades** | Fade in and out per song, or a default for the whole playlist |
| 🎤 **Synced lyrics** | Line, word-by-word or letter-by-letter highlighting, optional "reveal as sung", and a full-screen mode |
| 👤 **Artist tab** | Photo, bio from Wikipedia and facts about the artist |
| 🏠 **Home** | Your playlists, recently played and suggestions |
| 📊 **Statistics** | Listening time, top songs and artists, by hour and weekday, recorded only on your computer |
| 🎨 **Themes** | Six accent colors or your own, "match the cover", and an optional liquid glass look |
| 🌌 **Animated background** | Orbs, aurora or dust, with intensity and speed |
| 🐧 **Linux extras** | Lower the music while someone talks on Discord, stretch held notes in the lyrics, pulse the background with the music |

## 📸 Screenshots

<p align="center">
  <img src="docs/screenshot-playlist.png" alt="A playlist with the lyrics panel open" width="100%">
</p>

<p align="center">
  <img src="docs/screenshot-home.png" alt="Home page" width="49%">
  &nbsp;
  <img src="docs/screenshot-settings.png" alt="Settings" width="49%">
</p>

<sub>Screenshots use made-up songs and artists.</sub>

## ⬇️ Download

Everything is on the **[Releases page](https://github.com/jojo56789/EyezIfy/releases/latest)**.

| Platform | File | First start |
| --- | --- | --- |
| 🪟 **Windows** | `EyezIfy-Setup-….exe` (installer) or `EyezIfy-Portable-….exe` (no install) | SmartScreen warns because the app isn't signed with a paid certificate: *More info* → *Run anyway* |
| 🐧 **Linux** | no release yet | [Run from source](#%EF%B8%8F-run-from-source) |

## 🔑 Setup

You need **Spotify Premium**: Spotify only allows playback in other apps for Premium accounts.

1. Go to [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), log in and click **Create app**.
2. Name and description can be anything. Add this **Redirect URI** exactly: `http://127.0.0.1:8888/`
3. Tick **Web API** and **Web Playback SDK**, save.
4. Open the app's settings and copy the **Client ID**.
5. Start EyezIfy, paste the Client ID and click **Connect with Spotify**.

> [!NOTE]
> A new Spotify app runs in *Development Mode*. Only accounts listed under **User Management** in your app on the dashboard can use it; anyone else gets "Spotify refused this account". Add every Spotify account that should use your copy of EyezIfy there (up to 25).

## ⌨️ Keyboard shortcuts

| Key | Action |
| --- | --- |
| <kbd>Space</kbd> | Play / pause |
| <kbd>Esc</kbd> | Leave full-screen lyrics |

## 🔧 How it works

EyezIfy is an [Electron](https://www.electronjs.org) app. It plays through Spotify's [Web Playback SDK](https://developer.spotify.com/documentation/web-playback-sdk) and talks to the [Web API](https://developer.spotify.com/documentation/web-api) for songs, search and artists. Login uses PKCE, so no client secret is stored.

Playback needs Widevine, so the app is built on [castlabs Electron](https://github.com/castlabs/electron-releases). Lyrics come from [LRCLIB](https://lrclib.net), with NetEase Cloud Music as a fallback that also gives word timing.

```
app/        the interface (HTML, CSS, JS)
main.js     Electron main process: window, local server on port 8888, PipeWire capture on Linux
audio.js    held-note detection from the captured audio
preload.js  bridge between the window and main.js
scripts/    VMP signing for the Windows build
docs/       images for this page
```

## 🛠️ Run from source

Needs Node.js 22 or newer.

```sh
npm install      # npm 12+: also run `npm approve-scripts electron` and `npm rebuild electron`
npm test
npm start
```

### Building the Windows release

On Windows, Widevine only works when the app is VMP-signed with castlabs EVS:

1. Create a free EVS account: `pip install castlabs-evs` then `python -m castlabs_evs.account signup`.
2. In the GitHub repo, add the secrets `EVS_ACCOUNT_NAME` and `EVS_PASSWD`
   (Settings → Secrets and variables → Actions).
3. Run the workflow by hand: Actions → **Release Windows build** → **Run workflow**, enter a tag like `v1.0.1`.
   It builds, signs and publishes the release (`.github/workflows/release.yml`).

Or build locally with a logged-in EVS account: `EVS_SIGN=1 npm run dist:win`, then upload `dist/*.exe` to a release.

## 🔒 Data and privacy

- Playlists, settings and listening statistics are stored only on your computer.
- To find lyrics, the song title, artist and album are sent to [LRCLIB](https://lrclib.net) and
  NetEase Cloud Music (an unofficial API that may stop working); artist bios come from Wikipedia.
- The Linux audio features (Discord ducking, held notes, music pulse) analyze audio locally and save nothing.
  Note that analyzing Spotify's audio stream is against Spotify's terms.

---

<sub>EyezIfy is a hobby project. It is not made by or affiliated with Spotify.</sub>
