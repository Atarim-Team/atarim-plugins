import { pathToFileURL } from 'node:url';
import { contextOutput, formatArg, inputCommand, inputCwd, inputOutput } from './harness.mjs';
import { commitUrl, git, isGitPush, parsePushOutput, readStdinJson, repoFromRemote, repoRemotes, taskTrailers } from './lib.mjs';

const MAX_COMMITS = 200;
const RECENT_PUSH_SECONDS = 120;

function remoteByUrl(cwd, url) {
  const wanted = url && repoFromRemote(url);
  const remotes = repoRemotes(cwd);
  return (
    (wanted && remotes.find((remote) => remote.provider === wanted.provider && remote.repo === wanted.repo)) ??
    (wanted ? { ...wanted, remote: undefined } : undefined)
  );
}

function remoteByName(cwd, name) {
  return repoRemotes(cwd).find((remote) => remote.remote === name) ?? { remote: name };
}

/**
 * Ref updates from the remote-tracking reflogs: git logs each ref a push moved
 * as "update by push". Used when the agent does not pass on the push output.
 */
export function pushedFromReflog(cwd, now = Date.now() / 1000) {
  const remotes = (git(cwd, ['remote']) ?? '').split('\n').filter(Boolean).sort((a, b) => b.length - a.length);
  const refs = (git(cwd, ['for-each-ref', '--format=%(refname)', 'refs/remotes']) ?? '').split('\n').filter(Boolean);
  const updates = [];
  for (const ref of refs) {
    const remote = remotes.find((name) => ref.startsWith(`refs/remotes/${name}/`));
    if (!remote) continue;
    const entries = (git(cwd, ['log', '-g', '-n', '2', '--date=unix', '--format=%H%x00%gs%x00%gd', ref]) ?? '')
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [hash, subject, selector] = line.split('\0');
        return { hash, subject, time: Number(selector.match(/@\{(\d+)\}$/)?.[1] ?? 0) };
      });
    const [latest, previous] = entries;
    if (!latest || latest.subject !== 'update by push' || now - latest.time > RECENT_PUSH_SECONDS) continue;
    const dst = ref.slice(`refs/remotes/${remote}/`.length);
    updates.push(previous ? { remote, from: previous.hash, to: latest.hash, src: dst, dst } : { remote, src: latest.hash, dst });
  }
  return updates;
}

/** The commits a ref update sent: `from..to`, or for a new ref what the remote's other branches did not have. */
function pushedCommits(cwd, update, remote) {
  if (update.from) return git(cwd, ['rev-list', `--max-count=${MAX_COMMITS}`, `${update.from}..${update.to}`]);
  const tip = git(cwd, ['rev-parse', '--verify', '--quiet', `${update.src}^{commit}`]);
  if (!tip) return undefined;
  const dst = update.dst.replace(/^refs\/heads\//, '');
  const others = remote?.remote
    ? [`--exclude=refs/remotes/${remote.remote}/${dst}`, `--glob=refs/remotes/${remote.remote}/*`]
    : [`--exclude=refs/remotes/*/${dst}`, '--glob=refs/remotes/*'];
  return git(cwd, ['rev-list', `--max-count=${MAX_COMMITS}`, tip, '--not', ...others]);
}

/** Task UUID → the pushed commits by `email` that name it in an `Atarim-Task` trailer. */
export function collectReports(cwd, output, email) {
  const mine = email?.trim().toLowerCase();
  const byTask = new Map();
  if (!mine) return byTask;
  const updates = output.trim()
    ? parsePushOutput(output).map((update) => ({ update, remote: remoteByUrl(cwd, update.url) }))
    : pushedFromReflog(cwd).map((update) => ({ update, remote: remoteByName(cwd, update.remote) }));
  for (const { update, remote } of updates) {
    for (const sha of (pushedCommits(cwd, update, remote) ?? '').split('\n').filter(Boolean)) {
      const raw = git(cwd, ['log', '-1', '--format=%H%x00%ae%x00%s%x00%B', sha]);
      if (!raw) continue;
      const [hash, author, subject, body] = raw.split('\0');
      if (author.trim().toLowerCase() !== mine) continue;
      for (const task of taskTrailers(body)) {
        const commits = byTask.get(task) ?? [];
        if (!commits.some((commit) => commit.hash === hash)) {
          const url = remote?.provider ? commitUrl(remote.provider, remote.repo, hash) : undefined;
          commits.push({ hash, subject, url, branch: update.dst });
        }
        byTask.set(task, commits);
      }
    }
  }
  return byTask;
}

export function reportContext(byTask, mode) {
  if (!byTask.size || mode === 'off') return undefined;
  const asNote = mode !== 'comment';
  const lines = [
    `Atarim: this push sent commits that name Atarim tasks in \`Atarim-Task\` trailers. Report each on its task with comments-create (${asNote ? 'is_note: true, a team-only note' : 'is_note: false, a public comment'}): one short message listing the commits with their links, nothing else.`,
    'Before posting, read the task with comments-list and skip any commit a comment already names (the Atarim editor extension may have reported it). Leave the task status alone.',
  ];
  for (const [task, commits] of byTask) {
    lines.push(`- Task ${task}:`);
    for (const commit of commits) {
      lines.push(`  - ${commit.hash.slice(0, 12)} "${commit.subject}" to ${commit.branch}${commit.url ? ` ${commit.url}` : ''}`);
    }
  }
  return lines.join('\n');
}

export function reportMode(env = process.env) {
  return (env.CLAUDE_PLUGIN_OPTION_REPORT_PUSHES || env.ATARIM_REPORT_PUSHES || 'note').trim().toLowerCase();
}

/** The context to add after a tool call, or undefined when it was not a push of task commits. */
export function pushReportFor(input, env = process.env) {
  const mode = reportMode(env);
  const command = inputCommand(input);
  if (mode === 'off' || !command || !isGitPush(command)) return undefined;
  const cwd = inputCwd(input, env);
  return reportContext(collectReports(cwd, inputOutput(input), git(cwd, ['config', 'user.email'])), mode);
}

async function main() {
  const input = await readStdinJson();
  process.stdout.write(contextOutput(formatArg(process.argv), 'PostToolUse', pushReportFor(input)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {});
}
