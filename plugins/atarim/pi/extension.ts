import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { pushReportFor } from '../hooks/push-report.mjs';
import { sessionContextFor } from '../hooks/session-start.mjs';

const API_URL = (process.env.ATARIM_API_URL || 'https://api.atarim.io').replace(/\/+$/, '');

function resultText(content: unknown): string {
  if (!Array.isArray(content)) return '';
  return content
    .map((block) => (block && typeof block === 'object' && 'text' in block && typeof block.text === 'string' ? block.text : ''))
    .filter(Boolean)
    .join('\n');
}

export default function atarim(pi: ExtensionAPI) {
  pi.registerMcpServer('atarim', { url: `${API_URL}/mcp` });

  let sessionContext: string | undefined;
  let contextSent = false;

  pi.on('session_start', async (event, ctx) => {
    if (event.reason === 'reload') return;
    sessionContext = sessionContextFor(ctx.cwd);
    contextSent = false;
  });

  pi.on('before_agent_start', async () => {
    if (contextSent || !sessionContext) return;
    contextSent = true;
    return { message: { customType: 'atarim', content: sessionContext, display: false } };
  });

  pi.on('tool_result', async (event, ctx) => {
    if (event.toolName !== 'bash') return;
    const command = (event.input as { command?: unknown } | undefined)?.command;
    if (typeof command !== 'string') return;
    const report = pushReportFor({ cwd: ctx.cwd, tool_input: { command }, tool_response: resultText(event.content) });
    if (!report) return;
    return { content: [...event.content, { type: 'text', text: `\n\n${report}` }] };
  });
}
