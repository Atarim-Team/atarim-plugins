/**
 * Hook input and output differ by agent. These read the fields each one sends
 * and write context the way each one expects, so one script serves them all.
 *
 * | --format      | Agents                               | Output                                     |
 * |---------------|--------------------------------------|--------------------------------------------|
 * | claude        | Claude Code, Codex, Devin, Droid     | hookSpecificOutput.additionalContext       |
 * | agent-plugins | Agent Plugins 1.1 clients, Cursor    | additional_context                         |
 * | copilot       | GitHub Copilot CLI and VS Code       | additionalContext                          |
 */
export const FORMATS = ['claude', 'agent-plugins', 'cursor', 'copilot'];

export function formatArg(argv) {
  const index = argv.indexOf('--format');
  const value = index >= 0 ? argv[index + 1] : undefined;
  return FORMATS.includes(value) ? value : 'claude';
}

export function contextOutput(format, eventName, text) {
  if (!text) return '';
  switch (format) {
    case 'agent-plugins':
    case 'cursor':
      return JSON.stringify({ additional_context: text });
    case 'copilot':
      return JSON.stringify({ additionalContext: text });
    default:
      return JSON.stringify({ hookSpecificOutput: { hookEventName: eventName, additionalContext: text } });
  }
}

/** The agent's working directory: `cwd` where the agent sends it, else the workspace root. */
export function inputCwd(input, env = process.env) {
  return input.cwd || input.workspace_roots?.[0] || env.CURSOR_PROJECT_DIR || env.CLAUDE_PROJECT_DIR || process.cwd();
}

/** The shell command a tool call ran, or undefined when the call was not a shell command. */
export function inputCommand(input) {
  const candidates = [
    input.tool_profile?.name === 'shell' ? input.tool_profile.input?.command : undefined,
    input.tool_input?.command,
    input.toolArgs?.command,
    input.command,
  ];
  return candidates.find((value) => typeof value === 'string');
}

function parseMaybeJson(value) {
  const trimmed = value.trim();
  if (!trimmed.startsWith('{')) return value;
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

/** Every piece of text in a tool result, whatever shape the agent wraps it in. */
export function textOf(value, depth = 0) {
  if (value == null || depth > 4) return '';
  if (typeof value === 'string') {
    const parsed = parseMaybeJson(value);
    return parsed === value ? value : textOf(parsed, depth + 1);
  }
  if (Array.isArray(value)) return value.map((item) => textOf(item, depth + 1)).join('\n');
  if (typeof value !== 'object') return String(value);
  const keys = ['stdout', 'stderr', 'output', 'text', 'text_result_for_llm', 'textResultForLlm', 'content', 'result'];
  return keys
    .filter((key) => key in value)
    .map((key) => textOf(value[key], depth + 1))
    .filter(Boolean)
    .join('\n');
}

/** The output of a completed shell tool call, as far as the agent passes it on. */
export function inputOutput(input) {
  if (input.tool_profile?.name === 'shell' && typeof input.tool_profile.result?.output === 'string') {
    return input.tool_profile.result.output;
  }
  return [input.tool_response, input.tool_output, input.tool_result, input.toolResult, input.output]
    .map((value) => textOf(value))
    .filter(Boolean)
    .join('\n');
}
