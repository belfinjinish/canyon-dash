/**
 * Installable app support: registers the offline service worker and runs
 * the "Install app" button on the title screen.
 *
 * Chrome and Edge (Android, Windows, Mac) offer a real install prompt
 * through `beforeinstallprompt`. iPhone Safari has no prompt, so there the
 * button shows how to use Share → Add to Home Screen instead.
 */

/** Running as an installed app (no browser bars)? */
export function isInstalled(win = window) {
  const mode = (m) => win.matchMedia?.(`(display-mode: ${m})`).matches;
  return mode('standalone') || mode('fullscreen') || win.navigator.standalone === true;
}

export function isIOS(nav = navigator) {
  return /iphone|ipad|ipod/i.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

/** Inside another page (e.g. the claude.ai preview)? Installing only works on its own page. */
function isFramed(win) {
  try {
    return win.self !== win.top;
  } catch {
    return true;
  }
}

export function registerServiceWorker(win = window) {
  if (!('serviceWorker' in win.navigator) || isFramed(win)) return;
  win.addEventListener('load', () => {
    win.navigator.serviceWorker.register('./sw.js').catch(() => {
      // Not available here (e.g. plain http): the game still works online.
    });
  });
}

export function setupInstallButton(doc = document, win = window) {
  const button = doc.getElementById('btn-install');
  const hint = doc.getElementById('install-hint');
  if (!button || isInstalled(win) || isFramed(win)) return;

  let prompt = null;
  win.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // show our own button instead of the browser's mini-bar
    prompt = event;
    button.hidden = false;
  });
  win.addEventListener('appinstalled', () => {
    prompt = null;
    button.hidden = true;
    hint.hidden = true;
  });
  if (isIOS(win.navigator)) button.hidden = false;

  button.addEventListener('click', async () => {
    if (prompt) {
      prompt.prompt();
      const { outcome } = await prompt.userChoice;
      prompt = null;
      if (outcome === 'accepted') button.hidden = true;
      return;
    }
    hint.hidden = !hint.hidden; // iPhone: explain how to add it
  });
}
