# Atarim plugins

One plugin, [`plugins/atarim`](plugins/atarim), that lets coding agents work on Atarim feedback from the repository that builds the site. It packages the same skills, the Atarim MCP server and two hooks for each agent's plugin format.

<a href="https://www.youtube.com/watch?v=fi2DajUmagg">
  <img src="https://img.youtube.com/vi/fi2DajUmagg/maxresdefault.jpg" alt="Watch: working Atarim feedback from your coding agent" width="720">
</a>

<sub>Watch it on YouTube</sub>

## Client feedback, straight into the repo

A client leaves feedback on their site. It usually reaches you as an email, a screenshot or a voice memo, and the first ten minutes go on working out what they meant and where it lives in the code.

With this plugin, your coding agent picks it up from the repo that builds the site. Ask "what feedback is open on this site?" and it lists the tasks. Point it at one, or paste a task link, and it reads the task and the client's thread, checks that this repo really builds that site, makes the smallest change that fixes it, and comments back on the task.

You still sign it off. The agent never completes a task. It sets it to pending review and leaves the call to you. Every commit carries an `Atarim-Task` trailer, and when you push, those commits are noted on their task. By default that note is for your team only, so the client sees nothing until you decide they should.

## Install

| Agent | Install |
|---|---|
| Claude Code | `/plugin marketplace add Atarim-Team/atarim-plugins`, then `/plugin install atarim@atarim` |
| Cursor | Teams/Enterprise: Dashboard → Plugins & MCPs → import this repo as a team marketplace. Others: copy `plugins/atarim` to `~/.cursor/plugins/local/atarim` |
| OpenAI Codex | `codex plugin marketplace add Atarim-Team/atarim-plugins`, then `/plugins` |
| GitHub Copilot CLI | `copilot plugin install Atarim-Team/atarim-plugins:plugins/atarim` |
| VS Code (agent plugins) | Agent Customizations → Plugins → `+` → this repo's URL |
| pi | `pi install git:github.com/Atarim-Team/atarim-plugins` |
| Devin / Windsurf | `devin plugins install Atarim-Team/atarim-plugins#plugins/atarim` |
| Factory Droid | `droid plugin marketplace add Atarim-Team/atarim-plugins`, then `droid plugin install atarim@atarim` |
| Kiro | Powers → Add Custom Power → this repo's URL |

Then sign in to the `atarim` MCP server in the agent's MCP panel or command (`/mcp` in Claude Code and pi). Atarim's server supports OAuth discovery and dynamic client registration, so no client ID is needed.

## What works where

| | Skills | MCP server | Session context hook | Push report hook |
|---|---|---|---|---|
| Claude Code | ✓ | ✓ | ✓ | ✓ |
| Cursor | ✓ | ✓ | ✓ `sessionStart` | ✓ `postToolUse` on `Shell` |
| Codex | ✓ | ✓ | ✓ | ✓ |
| Copilot CLI, VS Code | ✓ | ✓ | ✓ | ✓ |
| pi | ✓ | ✓ via the extension | ✓ | ✓ appended to the `bash` result |
| Devin, Factory | ✓ | ✓ | ✓ | — |
| Kiro | ✓ | ✓ | — | — |

## More than this repo

The plugin also connects the Atarim MCP, so the same agent can reach every site on your Atarim account, not only the one this repo builds. It acts as you, with your Atarim permissions, and nothing more.

Behind it is Atarim: the AI web agency, plugged into yours. It learns what each client is trying to do, builds a plan for their site, and runs the routine round across your whole book, from the backup before the update to the report before the invoice. When it finds work worth doing, it lands on your desk scoped and priced at your rate, ready to pitch. You decide what runs on its own and what waits for you, and your clients only ever see your agency.

- Everyday MCP calls cost nothing in Atarim. Your agent spends its own credits. SEO operations and scheduled jobs use Atarim credits, and each job shows its cost before it runs.
- We do not use your data to train models.
- SOC 2 and GDPR compliant, audited every year by a third party.

New to Atarim? Paste your agency's URL at **[atarim.io](https://atarim.io)** and see what it would do for one of your clients before you pay anything. Free plan, no card.
