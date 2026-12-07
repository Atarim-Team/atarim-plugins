#!/usr/bin/env node
// Bumps the plugin version in every manifest, runs the tests, commits and tags.
// Usage: node scripts/release.mjs <patch|minor|major|X.Y.Z>
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFESTS = [
  'package.json',
  'plugins/atarim/plugin.json',
  'plugins/atarim/.claude-plugin/plugin.json',
  'plugins/atarim/.cursor-plugin/plugin.json',
];
const VERSION_LINE = /^(\s*"version":\s*")(\d+\.\d+\.\d+)(")/m;

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const fail = (message) => {
  console.error(`release: ${message}`);
  process.exit(1);
};

const arg = process.argv[2];
if (!arg) fail('give patch, minor, major or a version such as 1.2.3');
if (git('status', '--porcelain')) fail('the working tree has uncommitted changes');
if (git('branch', '--show-current') !== 'main') fail('run it on main');

const current = MANIFESTS.map((file) => {
  const match = readFileSync(join(root, file), 'utf8').match(VERSION_LINE);
  if (!match) fail(`no "version" in ${file}`);
  return match[2];
});
if (new Set(current).size !== 1) {
  fail(`manifests disagree: ${MANIFESTS.map((file, i) => `${file} ${current[i]}`).join(', ')}`);
}

const [major, minor, patch] = current[0].split('.').map(Number);
const next =
  arg === 'major' ? `${major + 1}.0.0`
  : arg === 'minor' ? `${major}.${minor + 1}.0`
  : arg === 'patch' ? `${major}.${minor}.${patch + 1}`
  : /^\d+\.\d+\.\d+$/.test(arg) ? arg
  : fail(`not a version: ${arg}`);
if (git('tag', '--list', `v${next}`)) fail(`tag v${next} already exists`);

for (const file of MANIFESTS) {
  const path = join(root, file);
  writeFileSync(path, readFileSync(path, 'utf8').replace(VERSION_LINE, `$1${next}$3`));
}

try {
  execFileSync('npm', ['test'], { cwd: root, stdio: 'inherit' });
} catch {
  git('checkout', '--', ...MANIFESTS);
  fail('tests failed; versions restored');
}

git('add', ...MANIFESTS);
git('commit', '-m', `Release v${next}`);
git('tag', '-a', `v${next}`, '-m', `v${next}`);
console.log(`Bumped ${current[0]} → ${next} and tagged v${next}. Publish with:\n  git push origin main v${next}`);
