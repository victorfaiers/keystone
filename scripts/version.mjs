#!/usr/bin/env node
// Keystone version tool.
//
//   node scripts/version.mjs --bump        bump the patch version (+0.01): 0.1.0 -> 0.1.1
//   node scripts/version.mjs --set 0.2.0   set an exact version (used by the release workflow tag)
//   node scripts/version.mjs --sync        write the current package.json version to every file
//   node scripts/version.mjs --show        print the current version
//
// The version is kept in one place for the whole project: the npm packages, the
// Rust workspace (server + WASM core), the Tauri desktop/Android app, both
// Cargo.lock files, the web client default and tauri.conf.json. Every build
// script calls --bump once, so each new build has a new version in /api/health,
// the app footer and the Settings version cards.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const p = (...parts) => join(root, ...parts);
const args = process.argv.slice(2);

function readJson(rel) {
  return JSON.parse(readFileSync(p(rel), 'utf8'));
}

function bumpPatch(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!m) throw new Error(`Version is not major.minor.patch: ${version}`);
  return `${m[1]}.${m[2]}.${Number(m[3]) + 1}`;
}

function checkVersion(version) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Version must look like 0.1.2, got: ${version}`);
  return version;
}

function writeAll(version) {
  const changed = [];
  const edit = (rel, fn) => {
    if (!existsSync(p(rel))) return;
    const before = readFileSync(p(rel), 'utf8');
    const after = fn(before);
    if (after !== before) {
      writeFileSync(p(rel), after);
      changed.push(rel);
    }
  };

  // npm packages
  for (const rel of ['package.json', 'web/package.json', 'apps/keystone-app/package.json']) {
    edit(rel, (text) => text.replace(/("version"\s*:\s*")[^"]+(")/, `$1${version}$2`));
  }

  // Rust workspace version
  edit('Cargo.toml', (text) =>
    text.replace(/(\[workspace\.package\][\s\S]*?\nversion\s*=\s*")[^"]+(")/, `$1${version}$2`),
  );

  // Tauri shell package + config
  edit('apps/keystone-app/src-tauri/Cargo.toml', (text) =>
    text.replace(/(\[package\][\s\S]*?\nname\s*=\s*"keystone-app"[\s\S]*?\nversion\s*=\s*")[^"]+(")/, `$1${version}$2`),
  );
  edit('apps/keystone-app/src-tauri/tauri.conf.json', (text) =>
    text.replace(/^(\s*"version"\s*:\s*")[^"]+(")/m, `$1${version}$2`),
  );

  // Cargo.lock entries for the workspace crates and the Tauri app
  edit('Cargo.lock', (text) =>
    text.replace(/(name = "keystone-(?:core|server|wasm)"\nversion = ")[^"]+(")/g, `$1${version}$2`),
  );
  edit('apps/keystone-app/src-tauri/Cargo.lock', (text) =>
    text.replace(/(name = "keystone-(?:app|core|server|wasm)"\r?\nversion = ")[^"]+(")/g, `$1${version}$2`),
  );

  // npm lock files (root package entry only, not dependency versions)
  for (const rel of ['web/package-lock.json', 'apps/keystone-app/package-lock.json']) {
    edit(rel, (text) => {
      const lock = JSON.parse(text);
      lock.version = version;
      if (lock.packages && lock.packages['']) lock.packages[''].version = version;
      return JSON.stringify(lock, null, 2) + '\n';
    });
  }

  // Web client fallback version (replaced at boot by the WASM engine version)
  edit('web/src/app.ts', (text) =>
    text.replace(/(\r?\n  version = ')[^']+(';\r?\n)/, `$1${version}$2`),
  );

  return changed;
}

const pkg = readJson('package.json');
let current = checkVersion(pkg.version);

if (args.includes('--show')) {
  console.log(current);
  process.exit(0);
}

if (args.includes('--set')) {
  const i = args.indexOf('--set');
  const value = args[i + 1];
  if (!value) throw new Error('--set needs a version, for example --set 0.2.0');
  const next = checkVersion(value.replace(/^v/, ''));
  const changed = writeAll(next);
  console.log(`Keystone version set to ${next} (${changed.length} files updated)`);
  process.exit(0);
}

if (args.includes('--bump')) {
  const next = bumpPatch(current);
  const changed = writeAll(next);
  console.log(`Keystone version bumped ${current} -> ${next} (${changed.length} files updated)`);
  process.exit(0);
}

// --sync (or no flag): make every file match package.json
const changed = writeAll(current);
console.log(`Keystone version ${current} synced (${changed.length} files updated)`);
