// electron-builder afterSign hook: VMP-sign the packaged app with castlabs EVS.
// (afterSign, not afterPack: electron-builder edits the .exe after afterPack, which breaks the signature.)
// Without this signature Widevine on Windows/macOS is refused, so Spotify songs won't play.
// Needs `pip install castlabs-evs` and a logged-in EVS account (CI does `account reauth` first).
const { execFileSync } = require('child_process');

module.exports = async (context) => {
  if (!['win32', 'darwin'].includes(context.electronPlatformName)) return;
  if (!process.env.EVS_SIGN) {
    console.warn('\n[evs-sign] EVS_SIGN not set: building UNSIGNED. Spotify playback will likely fail on this build.\n');
    return;
  }
  const python = process.platform === 'win32' ? 'python' : 'python3';
  execFileSync(python, ['-m', 'castlabs_evs.vmp', 'sign-pkg', context.appOutDir], { stdio: 'inherit' });
};
