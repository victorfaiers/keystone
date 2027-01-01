import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

/**
 * Emit `dist/sw.js` after each build with the exact list of built files.
 * The service worker then serves the whole app (HTML, JS, CSS, WASM, fonts, icons) offline.
 */
function offlineServiceWorker(): Plugin {
  let outDir = '';
  let root = '';
  return {
    name: 'keystone-offline-sw',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const full = join(dir, name);
          const stat = statSync(full);
          if (stat.isDirectory()) walk(full);
          else files.push(full);
        }
      };
      try {
        walk(outDir);
      } catch {
        return;
      }
      const rel = files
        .map((file) => relative(outDir, file).split(sep).join('/'))
        .filter((file) => file !== 'sw.js' && !file.endsWith('.map'))
        .sort();
      const hash = createHash('sha256');
      for (const file of rel) {
        hash.update(file);
        hash.update(readFileSync(join(outDir, file)));
      }
      const version = hash.digest('hex').slice(0, 10);
      // Absolute paths: the service worker is served from /sw.js and must cache
      // the same URLs whichever route (/ or /app/) first loaded it.
      const assets = ['/index.html', '/landing.html', ...rel.map((file) => `/${file}`)];
      const unique = [...new Set(assets)];
      const template = readFileSync(resolve(root, 'src/sw.js'), 'utf8');
      const sw = template.replace('__SW_VERSION__', version).replace('__SW_PRECACHE__', JSON.stringify(unique, null, 2));
      writeFileSync(join(outDir, 'sw.js'), sw);
    },
  };
}

// `npm --prefix web run dev` serves the UI on 5173 and proxies API/WebSocket
// calls to the local Keystone server on 3000. Production is served by the
// Keystone server itself (scripts/start.sh) or bundled into the Tauri apps.
export default defineConfig({
  base: './',
  plugins: [offlineServiceWorker()],
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2500,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        // The app shell is served at /app/; the public welcome page is served at /.
        main: resolve(rootDir, 'index.html'),
        landing: resolve(rootDir, 'landing.html'),
        terms: resolve(rootDir, 'terms.html'),
        privacy: resolve(rootDir, 'privacy.html'),
        eula: resolve(rootDir, 'eula.html'),
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
        ws: true,
      },
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
  },
});
