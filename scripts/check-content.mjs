// Bundle and run the TypeScript content self-check (web/src/data/selfcheck.ts)
// with the esbuild that ships inside web/node_modules. No extra packages needed.
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const webPkg = join(root, 'web', 'package.json');
const require = createRequire(webPkg);
let esbuild;
try {
  esbuild = require('esbuild');
} catch (error) {
  console.error('Could not load esbuild from web/node_modules. Run "npm run setup" first.');
  console.error(String(error?.message || error));
  process.exit(1);
}

const outfile = join(tmpdir(), `keystone-content-check-${process.pid}.mjs`);
try {
  await esbuild.build({
    entryPoints: [join(root, 'web', 'src', 'data', 'selfcheck.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    outfile,
    logLevel: 'silent',
  });
  await import(pathToFileURL(outfile).href);
  if (process.exitCode !== 1) {
    // Keep the README and landing page totals in step with the content data.
    const sync = spawnSync(process.execPath, [join(root, 'scripts', 'sync-content-stats.mjs')], { stdio: 'inherit' });
    if (sync.status !== 0) process.exitCode = sync.status || 1;
  }
} catch (error) {
  console.error('Content check crashed:', error?.message || error);
  process.exitCode = 1;
} finally {
  rmSync(outfile, { force: true });
}
