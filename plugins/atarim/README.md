# Atarim plugin

Work Atarim feedback tasks from the repo that builds the site. The plugin connects Atarim's MCP server, adds skills for the task loop, and reports pushed commits on their tasks. It loads in Claude Code, Cursor, Codex, GitHub Copilot, VS Code, pi and other agents; see the [repo README](../../README.md) for how to install it in each.

## Install (Claude Code)

```
/plugin marketplace add Atarim-Team/atarim-plugins
/plugin install atarim@atarim
```

Then sign in to the `atarim` server from `/mcp`.

## What it adds

| Piece | What it does |
|---|---|
| MCP server `atarim` | `https://api.atarim.io/mcp`, signed in with OAuth. |
| `tasks` skill | Open tasks for the site this repo builds. The site is found from `atarim.sites`, or from the repo's GitHub, GitLab or Bitbucket remotes through `sites-list-by-repo`. |
| `work-on-task` skill | Reads the task and its thread, checks this repo builds the site, makes the change, comments and sets pending-review, and adds an `Atarim-Task` trailer to commits. Several tasks are worked one at a time. |
| `link-site` skill | Writes the site to `atarim.sites` in `.vscode/settings.json`, with an optional code `folder` and local `devServer`. |
| `task-from-code` skill | Creates a task on the linked site about some code. |
| Session-start hook | When the repo has `atarim.sites`, tells the agent which sites it builds. Says nothing otherwise. |
| Push hook | After a `git push` the agent runs, finds the pushed commits that carry `Atarim-Task: <uuid>` trailers and asks the agent to note each one on its task. |

Skills are invoked as `/atarim:<skill>` in Claude Code and `/skill:<skill>` in pi, and agents also pick them up from plain requests such as "what feedback is open on this site?" or a pasted Atarim task link.

## Settings

| Setting | Where | Default | Meaning |
|---|---|---|---|
| Report pushed commits | Claude Code: `report_pushes` option. Other agents: `ATARIM_REPORT_PUSHES` environment variable | `note` | How pushed commits are reported on their tasks: `note` (team only), `comment` (public) or `off`. |
| API address | pi only: `ATARIM_API_URL` | `https://api.atarim.io` | Point pi at a different Atarim API address. Other agents: change the server address in their own MCP settings. |

The hooks need `node` on the PATH. Without it they do nothing, and the skills still work.

## Layout

Each agent reads its own manifest; the skills and hook scripts are shared.

| Path | Read by |
|---|---|
| `skills/` | All |
| `plugin.json`, `mcp.json` | Agent Plugins 1.0 clients: Codex, Copilot, VS Code, Kiro, and Cursor when `.cursor-plugin/` is absent |
| `.claude-plugin/plugin.json`, `.mcp.json`, `hooks/hooks.json` | Claude Code, Devin, Factory Droid; Codex also reads `hooks/hooks.json` |
| `.cursor-plugin/plugin.json`, `hooks/cursor.json` | Cursor |
| `com.github.copilot/hooks/hooks.json` | Copilot CLI and VS Code |
| `pi/extension.ts` (with the repo-root `package.json`) | pi |
| `hooks/*.mjs` | Every hooks file above, with `--format claude`, `cursor` or `copilot` for each agent's output |

The push hook reads the refs a push updated from the push output. When an agent passes on no output, it falls back to the remote-tracking reflog entries git writes for a push in the last two minutes.

## Shared with the Atarim editor extension

The Atarim VS Code/Cursor extension and this plugin use the same conventions, so a repo set up for one works with the other:

- `atarim.sites` in `.vscode/settings.json` (`site`, `name`, `folder`, `devServer`), parsed with the same rules. A `devServer` must be a local address, and a `folder` must not leave the repo.
- Repo-to-site lookup with `sites-list-by-repo`, using the same remote parsing.
- The `Atarim-Task: <uuid>` commit trailer, and only your own commits being reported.
- The task-prompt rules: check the repo builds the site before editing, make the smallest change, and leave completing the task to the reviewer.

What only the extension does: the task tree, the stage panel with pins, the local dev-server proxy, Go to Code, and posting screenshots.

If you use both, a push can be reported twice: once by the extension, which watches the repository, and once by this hook. The hook asks the agent to check the task's comments first and skip commits that are already there.

## Already connected Atarim elsewhere?

If the agent already has an Atarim MCP server (the claude.ai connector, or one you added by hand), its tools load next to the plugin's. Both work; to avoid duplicates, turn one off in the agent's MCP settings.

## Develop

```
node --test tests/*.test.mjs      # hook tests, including each agent's hook payloads and real git pushes
claude plugin validate .
claude --plugin-dir .             # run Claude Code with this checkout
pi -e ./pi/extension.ts           # run pi with the extension
```

## Release

Agents pick up changes from `main`, but Claude Code and Cursor only update installed copies when the version goes up. From the repo root:

```
npm run release -- patch          # or minor, major, or an exact version such as 1.0.0
git push origin main v<version>
```

The script refuses a dirty tree or a branch other than `main`, sets the same version in `package.json` and the three `plugin.json` manifests, runs the tests, then commits and tags `v<version>`.
