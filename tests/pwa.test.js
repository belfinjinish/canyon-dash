import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { buildServiceWorker, listFiles } from '../pwa/plugin.js';
import { isInstalled, isIOS } from '../src/ui/install.js';

const template = readFileSync(new URL('../pwa/sw.js', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));

describe('service worker', () => {
  const files = ['index.html', 'assets/index-abc.js', 'assets/index-abc.css', 'assets/index-abc.js.map', 'sw.js', 'favicon.svg'];

  it('precaches every game file, but not itself or source maps', () => {
    const { precache } = buildServiceWorker(template, files);
    expect(precache).toEqual(['./', './assets/index-abc.css', './assets/index-abc.js', './favicon.svg', './index.html']);
  });

  it('fills in the template', () => {
    const { source, version } = buildServiceWorker(template, files);
    expect(source).not.toContain('__VERSION__');
    expect(source).not.toContain('__PRECACHE__');
    expect(source).toContain(JSON.stringify(version));
    expect(() => new Function(source)).not.toThrow(); // still valid JavaScript
  });

  it('gets a new version whenever the build changes, so installed apps update', () => {
    const a = buildServiceWorker(template, files).version;
    const b = buildServiceWorker(template, files.map((f) => f.replace('abc', 'def'))).version;
    expect(a).not.toBe(b);
    expect(buildServiceWorker(template, [...files].reverse()).version).toBe(a); // order doesn't matter
  });

  it('lists public files with forward slashes', () => {
    const list = listFiles('public');
    expect(list).toContain('manifest.webmanifest');
    expect(list).toContain('icons/icon-192.png');
  });
});

describe('app manifest', () => {
  it('has what browsers need to offer an install', () => {
    for (const key of ['name', 'short_name', 'start_url', 'display', 'icons']) expect(manifest[key]).toBeTruthy();
    const sizes = manifest.icons.map((i) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  });

  it('every icon file exists', () => {
    for (const icon of manifest.icons) expect(existsSync(new URL(`../public/${icon.src}`, import.meta.url))).toBe(true);
  });
});

describe('install button helpers', () => {
  const fakeWindow = (modes = [], standalone = false) => ({
    matchMedia: (q) => ({ matches: modes.some((m) => q.includes(m)) }),
    navigator: { standalone },
  });

  it('knows when it is running as an installed app', () => {
    expect(isInstalled(fakeWindow())).toBe(false);
    expect(isInstalled(fakeWindow(['fullscreen']))).toBe(true);
    expect(isInstalled(fakeWindow([], true))).toBe(true); // iPhone home-screen app
  });

  it('spots iPhones and iPads', () => {
    expect(isIOS({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })).toBe(true);
    expect(isIOS({ userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true); // iPad
    expect(isIOS({ userAgent: 'Mozilla/5.0 (Linux; Android 15)', platform: 'Linux', maxTouchPoints: 5 })).toBe(false);
  });
});
