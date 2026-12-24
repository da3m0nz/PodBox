import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { isNewer } from '../src/lib/version.ts';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('update check compares versions numerically', () => {
  assert.equal(isNewer('0.3.0', '0.2.2'), true);
  assert.equal(isNewer('0.10.0', '0.9.9'), true);
  assert.equal(isNewer('1.0.0', '1.0.0'), false);
  assert.equal(isNewer('0.2.2', '0.3.0'), false);
  assert.equal(isNewer('1.0', '1.0.0'), false);
});

test('package.json, tauri.conf.json and Cargo.toml carry the same version, with release notes', () => {
  const { version } = JSON.parse(read('package.json'));
  assert.equal(JSON.parse(read('src-tauri/tauri.conf.json')).version, version);
  assert.match(read('src-tauri/Cargo.toml'), new RegExp(`^version = "${version}"$`, 'm'));
  assert.match(read('src-tauri/Cargo.lock'), new RegExp(`name = "podbox"\\nversion = "${version}"`));
  const notes = new URL(`../docs/releases/v${version}.md`, import.meta.url);
  assert.ok(existsSync(notes), `docs/releases/v${version}.md is missing`);
});

test('installers follow the YoRHa Software layout', () => {
  const conf = JSON.parse(read('src-tauri/tauri.conf.json'));
  assert.equal(conf.bundle.publisher, 'YoRHa Software');
  assert.equal(conf.bundle.windows.nsis.installMode, 'perMachine');
  assert.equal(conf.bundle.windows.nsis.startMenuFolder, 'YoRHa Software');
  assert.match(read('src-tauri/windows/installer.nsi'), /\$PROGRAMFILES64\\YoRHa Software\\\$\{PRODUCTNAME\}/);
  assert.match(read('scripts/linux-deb.sh'), /\/opt\/yorha-software\/podbox/);
  assert.ok(conf.app.security?.csp, 'the WebView needs a Content Security Policy');
});
