# EyezIfy

A desktop player for your Spotify songs, with your own playlists and control over how each song plays:
start and end points, fade in and out, synced lyrics, listening statistics and themes.

EyezIfy is a hobby project. It is not made by or affiliated with Spotify.

## Features

- Playlists built from Spotify song links or by searching song names
- Per song: start/end points and fade in/out; per playlist: default fades
- Shuffle, repeat, drag to reorder
- Lyrics panel with line, word-by-word or letter-by-letter highlighting, and an artist tab
- Home page with recently played and suggestions, a statistics page (recorded locally)
- Accent colors, "match the cover" colors, liquid glass look, optional animated background
- Linux only: lower the music while someone talks on Discord, detect held notes, pulse the background with the music

## Setup

You need **Spotify Premium** (Spotify only allows playback in other apps for Premium accounts).

1. Go to [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), log in and click **Create app**.
2. Name and description can be anything. Add this **Redirect URI** exactly: `http://127.0.0.1:8888/`
3. Tick **Web API** and **Web Playback SDK**, save.
4. Open the app's settings and copy the **Client ID**.
5. Start EyezIfy, paste the Client ID and click **Connect with Spotify**.

## Install (Windows)

Download `EyezIfy-Setup-….exe` (installer) or `EyezIfy-Portable-….exe` (no install) from the
[Releases](../../releases) page. Windows SmartScreen will warn because the app isn't code-signed with a
paid certificate: click **More info → Run anyway**.

## Run from source (Linux / Windows)

Needs Node.js 22 or newer.

```sh
npm install      # npm 12+: also run `npm approve-scripts electron` and `npm rebuild electron`
npm test
npm start
```

## Building the Windows release

The app uses [castlabs Electron](https://github.com/castlabs/electron-releases), which includes Widevine
(needed for Spotify playback). On Windows, Widevine only works when the app is VMP-signed with castlabs EVS:

1. Create a free EVS account: `pip install castlabs-evs` then `python -m castlabs_evs.account signup`.
2. In the GitHub repo, add the secrets `EVS_ACCOUNT_NAME` and `EVS_PASSWD`
   (Settings → Secrets and variables → Actions).
3. Run the workflow by hand: Actions → **Release Windows build** → **Run workflow**, enter a tag like `v1.0.1`.
   It builds, signs and publishes the release (`.github/workflows/release.yml`).

Or build locally with a logged-in EVS account: `EVS_SIGN=1 npm run dist:win`, then upload `dist/*.exe` to a release.

## Data and privacy

- Playlists, settings and listening statistics are stored only on your computer.
- To find lyrics, the song title, artist and album are sent to [LRCLIB](https://lrclib.net) and
  NetEase Cloud Music (an unofficial API that may stop working); artist bios come from Wikipedia.
- The Linux audio features (Discord ducking, held notes, music pulse) analyze audio locally and save nothing.
  Note that analyzing Spotify's audio stream is against Spotify's terms.
