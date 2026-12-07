import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOKS = join(dirname(fileURLToPath(import.meta.url)), '..', 'hooks');
const TASK = '0b8f3a52-1c3d-4e5f-8a9b-0c1d2e3f4a5b';
const OTHER_TASK = '2c9e4b63-2d4e-4f60-9bac-1d2e3f4a5b6c';

let dir;
let repo;

const sh = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };

function commit(message, email = 'me@example.com') {
  writeFileSync(join(repo, 'file.txt'), `${message}\n${Math.random()}`);
  sh(repo, 'add', '.');
  execFileSync('git', ['-c', `user.email=${email}`, '-c', 'user.name=Someone', 'commit', '-q', '-m', message], { cwd: repo, env });
}

function push(...args) {
  const result = spawnSync('git', ['push', ...args], { cwd: repo, encoding: 'utf8', env });
  return { stdout: result.stdout, stderr: result.stderr };
}

function runHook(script, input, extraEnv = {}, format) {
  const args = format ? [join(HOOKS, script), '--format', format] : [join(HOOKS, script)];
  const result = spawnSync('node', args, {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: { ...env, ...extraEnv },
  });
  assert.equal(result.status, 0, result.stderr);
  if (!result.stdout) return undefined;
  const output = JSON.parse(result.stdout);
  return format && format !== 'claude' ? output : output.hookSpecificOutput;
}

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'atarim-plugin-'));
  const bare = join(dir, 'remote.git');
  repo = join(dir, 'work');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bare]);
  execFileSync('git', ['init', '-q', '-b', 'main', repo]);
  sh(repo, 'config', 'user.email', 'me@example.com');
  sh(repo, 'config', 'user.name', 'Me');
  sh(repo, 'remote', 'add', 'origin', bare);
  sh(repo, 'remote', 'add', 'gh', 'git@github.com:acme/site.git');
  commit('Initial');
  push('-u', 'origin', 'main');
});

after(() => rmSync(dir, { recursive: true, force: true }));

test('session start is silent without atarim.sites and lists linked sites when present', () => {
  assert.equal(runHook('session-start.mjs', { cwd: repo }), undefined);
  mkdirSync(join(repo, '.vscode'), { recursive: true });
  writeFileSync(
    join(repo, '.vscode', 'settings.json'),
    `{\n  // team link\n  "atarim.sites": [{ "site": "${TASK}", "name": "Marketing", "folder": "apps/web" }],\n}`
  );
  const output = runHook('session-start.mjs', { cwd: repo });
  assert.equal(output.hookEventName, 'SessionStart');
  assert.match(output.additionalContext, /Marketing: site UUID 0b8f3a52-.*code in `apps\/web`/);
  rmSync(join(repo, '.vscode'), { recursive: true });
});

test('push report names my commits with task trailers and skips others', () => {
  commit(`Fix header\n\nAtarim-Task: ${TASK}`);
  commit(`Teammate fix\n\nAtarim-Task: ${OTHER_TASK}`, 'teammate@example.com');
  commit('No trailer');
  const response = push();
  const output = runHook('push-report.mjs', { cwd: repo, tool_name: 'Bash', tool_input: { command: 'git push' }, tool_response: response });
  assert.equal(output.hookEventName, 'PostToolUse');
  assert.match(output.additionalContext, new RegExp(`Task ${TASK}:\\n  - [0-9a-f]{12} "Fix header" to main`));
  assert.match(output.additionalContext, /is_note: true/);
  assert.doesNotMatch(output.additionalContext, new RegExp(OTHER_TASK));
});

test('push report covers a new branch only by its own commits', () => {
  sh(repo, 'checkout', '-q', '-b', 'fix/footer');
  commit(`Fix footer\n\nAtarim-Task: ${OTHER_TASK}`);
  const response = push('-u', 'origin', 'fix/footer');
  const output = runHook(
    'push-report.mjs',
    { cwd: repo, tool_name: 'Bash', tool_input: { command: 'git push -u origin fix/footer' }, tool_response: response },
    { CLAUDE_PLUGIN_OPTION_REPORT_PUSHES: 'comment' }
  );
  assert.match(output.additionalContext, new RegExp(`Task ${OTHER_TASK}:\\n  - [0-9a-f]{12} "Fix footer" to fix/footer`));
  assert.doesNotMatch(output.additionalContext, new RegExp(TASK));
  assert.match(output.additionalContext, /is_note: false/);
});

test('push report is silent when off, for other commands, and when nothing new is pushed', () => {
  commit(`Another\n\nAtarim-Task: ${TASK}`);
  const response = push();
  const input = { cwd: repo, tool_name: 'Bash', tool_input: { command: 'git push' }, tool_response: response };
  assert.equal(runHook('push-report.mjs', input, { CLAUDE_PLUGIN_OPTION_REPORT_PUSHES: 'off' }), undefined);
  assert.equal(runHook('push-report.mjs', { ...input, tool_input: { command: 'git status' } }), undefined);
  assert.equal(runHook('push-report.mjs', { ...input, tool_response: push() }), undefined);
});

test('push report falls back to the reflog when the agent passes no push output', () => {
  commit(`Fix nav\n\nAtarim-Task: ${TASK}`);
  push();
  const output = runHook(
    'push-report.mjs',
    { workspace_roots: [repo], tool_name: 'Shell', tool_input: { command: 'git push' }, tool_output: '{"exitCode":0,"stdout":"","stderr":""}' },
    {},
    'cursor'
  );
  assert.match(output.additional_context, new RegExp(`Task ${TASK}:\\n  - [0-9a-f]{12} "Fix nav" to fix/footer`));
});

test('session start writes Copilot and Cursor formats', () => {
  mkdirSync(join(repo, '.vscode'), { recursive: true });
  writeFileSync(join(repo, '.vscode', 'settings.json'), `{ "atarim.sites": [{ "site": "${TASK}" }] }`);
  assert.match(runHook('session-start.mjs', { cwd: repo }, {}, 'copilot').additionalContext, /site UUID 0b8f3a52-/);
  assert.match(runHook('session-start.mjs', { workspace_roots: [repo] }, {}, 'cursor').additional_context, /site UUID 0b8f3a52-/);
  rmSync(join(repo, '.vscode'), { recursive: true });
});
