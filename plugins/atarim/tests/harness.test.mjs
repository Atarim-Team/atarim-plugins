import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contextOutput, formatArg, inputCommand, inputCwd, inputOutput } from '../hooks/harness.mjs';

const PUSH = 'To github.com:acme/site.git\n   1a2b3c4..5d6e7f8  main -> main';

const fixtures = {
  'Claude Code / Droid': {
    cwd: '/repo',
    tool_name: 'Bash',
    tool_input: { command: 'git push' },
    tool_response: { stdout: '', stderr: PUSH, interrupted: false },
  },
  Codex: { cwd: '/repo', tool_name: 'Bash', tool_input: { command: 'git push' }, tool_response: PUSH },
  Cursor: {
    workspace_roots: ['/repo'],
    cwd: '/repo',
    tool_name: 'Shell',
    tool_input: { command: 'git push' },
    tool_output: JSON.stringify({ exitCode: 0, stdout: '', stderr: PUSH }),
  },
  'Copilot (VS Code format)': {
    hook_event_name: 'PostToolUse',
    cwd: '/repo',
    tool_name: 'bash',
    tool_input: { command: 'git push' },
    tool_result: { result_type: 'success', text_result_for_llm: PUSH },
  },
  'Copilot (camelCase format)': {
    cwd: '/repo',
    toolName: 'bash',
    toolArgs: { command: 'git push' },
    toolResult: { resultType: 'success', textResultForLlm: PUSH },
  },
  'Agent Plugins 1.1': {
    hook_event_name: 'PostToolUse',
    cwd: '/repo',
    tool_name: 'RunCommand',
    tool_input: { cmd: 'git push' },
    tool_result: 'ignored',
    tool_profile: { name: 'shell', input: { command: 'git push' }, result: { output: PUSH, exit_code: 0 } },
  },
};

for (const [agent, input] of Object.entries(fixtures)) {
  test(`reads the command, output and cwd from ${agent}`, () => {
    assert.equal(inputCommand(input), 'git push');
    assert.match(inputOutput(input), /1a2b3c4\.\.5d6e7f8 {2}main -> main/);
    assert.equal(inputCwd(input, {}), '/repo');
  });
}

test('falls back to the agent project directory for cwd', () => {
  assert.equal(inputCwd({}, { CURSOR_PROJECT_DIR: '/cursor' }), '/cursor');
  assert.equal(inputCwd({}, { CLAUDE_PROJECT_DIR: '/claude' }), '/claude');
});

test('ignores tool calls that carry no shell command', () => {
  assert.equal(inputCommand({ tool_name: 'Edit', tool_input: { file_path: 'a.js' } }), undefined);
});

test('writes context in each agent format, and nothing when there is none', () => {
  assert.deepEqual(JSON.parse(contextOutput('claude', 'SessionStart', 'x')), {
    hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: 'x' },
  });
  assert.deepEqual(JSON.parse(contextOutput('cursor', 'PostToolUse', 'x')), { additional_context: 'x' });
  assert.deepEqual(JSON.parse(contextOutput('agent-plugins', 'PostToolUse', 'x')), { additional_context: 'x' });
  assert.deepEqual(JSON.parse(contextOutput('copilot', 'PostToolUse', 'x')), { additionalContext: 'x' });
  assert.equal(contextOutput('copilot', 'PostToolUse', undefined), '');
});

test('reads --format and defaults to claude', () => {
  assert.equal(formatArg(['node', 'x.mjs', '--format', 'copilot']), 'copilot');
  assert.equal(formatArg(['node', 'x.mjs']), 'claude');
  assert.equal(formatArg(['node', 'x.mjs', '--format', 'nope']), 'claude');
});
