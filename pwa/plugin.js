/**
 * Vite plugin: writes dist/sw.js for each production build, listing every
 * file of that build so the installed app can run offline.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Every file under a folder, as forward-slash paths relative to it. */
export function listFiles(dir, root = dir) {
  let files = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) files = files.concat(listFiles(full, root));
    else files.push(relative(root, full).split('\\').join('/'));
  }
  return files;
}

/**
 * Fills the service worker template.
 * @param {string} template contents of pwa/sw.js
 * @param {string[]} files every file the build outputs (relative paths)
 * @returns {{source: string, version: string, precache: string[]}}
 */
export function buildServiceWorker(template, files) {
  const precache = ['./', ...[...new Set(files)].filter((f) => f !== 'sw.js' && !f.endsWith('.map')).sort().map((f) => `./${f}`)];
  // The version changes whenever any file name changes (Vite hashes contents into names)
  const version = createHash('sha256').update(precache.join('\n')).digest('hex').slice(0, 10);
  const source = template
    .replace("'__VERSION__'", JSON.stringify(version))
    .replace("['__PRECACHE__']", JSON.stringify(precache, null, 2));
  return { source, version, precache };
}

export function serviceWorker({ publicDir = 'public' } = {}) {
  return {
    name: 'canyon-dash-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const template = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
      const files = [...Object.keys(bundle), ...listFiles(publicDir)];
      const { source } = buildServiceWorker(template, files);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}
