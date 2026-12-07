import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const TASK_TRAILER = 'Atarim-Task';

const UUID_SOURCE = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const UUID = new RegExp(`^${UUID_SOURCE}$`, 'i');

const HOSTS = {
  'github.com': 'github',
  'gitlab.com': 'gitlab',
  'bitbucket.org': 'bitbucket',
};

const PROVIDER_NAMES = { github: 'GitHub', gitlab: 'GitLab', bitbucket: 'Bitbucket' };

export const providerName = (provider) => PROVIDER_NAMES[provider] ?? provider;

export async function readStdinJson() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString('utf8').trim();
  return text ? JSON.parse(text) : {};
}

export function git(cwd, args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }).trim();
  } catch {
    return undefined;
  }
}

/** The provider and lower-cased `owner/name` of a remote URL (https, ssh or scp form) on a known host. */
export function repoFromRemote(remote) {
  const match = String(remote)
    .trim()
    .match(/^(?:[a-z+]+:\/\/)?(?:[^@/\s]+@)?([^/:\s]+)(?::\d+)?[:/]+(.+?)(?:\.git)?\/?$/i);
  const provider = match && HOSTS[match[1].toLowerCase()];
  if (!match || !provider) return undefined;
  const path = match[2].toLowerCase();
  const parts = path.split('/');
  if (parts.length < 2 || (provider !== 'gitlab' && parts.length !== 2)) return undefined;
  return { provider, repo: path };
}

/** Fetch remotes of the repository at `cwd` that are on GitHub, GitLab or Bitbucket, de-duplicated. */
export function repoRemotes(cwd) {
  const out = git(cwd, ['remote', '-v']) ?? '';
  const found = new Map();
  for (const line of out.split('\n')) {
    const [name, url] = line.split(/\s+/);
    const repo = url && repoFromRemote(url);
    if (repo && !found.has(`${repo.provider}:${repo.repo}`)) found.set(`${repo.provider}:${repo.repo}`, { remote: name, ...repo });
  }
  return [...found.values()];
}

export function commitUrl(provider, repo, sha) {
  switch (provider) {
    case 'github':
      return `https://github.com/${repo}/commit/${sha}`;
    case 'gitlab':
      return `https://gitlab.com/${repo}/-/commit/${sha}`;
    case 'bitbucket':
      return `https://bitbucket.org/${repo}/commits/${sha}`;
    default:
      return undefined;
  }
}

/** The task UUIDs a commit message names in `Atarim-Task:` trailers. */
export function taskTrailers(message) {
  const found = new Set();
  for (const match of String(message).matchAll(new RegExp(`^${TASK_TRAILER}:\\s*(${UUID_SOURCE})\\s*$`, 'gim'))) {
    found.add(match[1].toLowerCase());
  }
  return [...found];
}

/** JSON with comments and trailing commas, as VS Code writes settings files. */
export function parseJsonc(text) {
  let out = '';
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inString) {
      out += char;
      if (char === '\\') out += text[++i] ?? '';
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = true;
      out += char;
    } else if (char === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (char === '/' && text[i + 1] === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i++;
    } else {
      out += char;
    }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}

export function cleanFolder(value) {
  if (typeof value !== 'string') return undefined;
  const folder = value.trim().replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
  if (!folder || folder === '.' || /^([a-z]:|\/)/i.test(folder) || folder.split('/').includes('..')) return undefined;
  return folder;
}

export function cleanDevServer(value) {
  let url;
  try {
    url = new URL(String(value).trim());
  } catch {
    return undefined;
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.username || url.password) return undefined;
  const host = url.hostname.toLowerCase();
  const local =
    host === 'localhost' ||
    host === '[::1]' ||
    /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
    /\.(localhost|test|local)$/.test(host);
  return local ? `${url.origin}${url.pathname === '/' ? '' : url.pathname}` : undefined;
}

/** `atarim.sites` entries with a site UUID, read the way the Atarim editor extension reads them. */
export function parseSiteLinks(value) {
  if (!Array.isArray(value)) return [];
  const links = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const { site, name, devServer, folder } = entry;
    if (typeof site !== 'string' || !UUID.test(site.trim())) continue;
    const key = site.trim().toLowerCase();
    if (links.some((link) => link.site === key)) continue;
    const link = { site: key };
    if (typeof name === 'string' && name) link.name = name;
    const dev = typeof devServer === 'string' ? cleanDevServer(devServer) : undefined;
    if (dev) link.devServer = dev;
    const dir = cleanFolder(folder);
    if (dir) link.folder = dir;
    links.push(link);
  }
  return links;
}

/** The sites `.vscode/settings.json` at `root` links the workspace to; empty when there is no readable file. */
export function readSiteLinks(root) {
  try {
    return parseSiteLinks(parseJsonc(readFileSync(join(root, '.vscode', 'settings.json'), 'utf8'))['atarim.sites']);
  } catch {
    return [];
  }
}

/**
 * The ref updates `git push` printed (on stderr, porcelain or not), with the
 * remote URL from its `To <url>` line. `from` is absent for a new ref; deletes
 * and rejected refs are left out.
 */
export function parsePushOutput(text) {
  const updates = [];
  let url;
  for (const raw of String(text).split('\n')) {
    const line = raw.replace(/\r$/, '');
    const to = line.match(/^To\s+(\S+)/);
    if (to) {
      url = to[1];
      continue;
    }
    const range = line.match(/^\s*[+ ]?\s*([0-9a-f]{7,40})\.\.\.?([0-9a-f]{7,40})\s+(\S+)\s+->\s+(\S+)/i);
    if (range) {
      updates.push({ url, from: range[1], to: range[2], src: range[3], dst: range[4], forced: line.includes('...') });
      continue;
    }
    const created = line.match(/^\s*\*\s+\[new (branch|tag|reference)\]\s+(\S+)\s+->\s+(\S+)/);
    if (created && created[1] !== 'tag') updates.push({ url, src: created[2], dst: created[3] });
  }
  return updates;
}

/** Whether a shell command runs `git push` (also `git -C dir push`, after `&&`, etc.). */
export function isGitPush(command) {
  return /(^|[\s;&|(])git(\s+-[cC]\s+\S+|\s+--[a-z-]+(=\S+)?)*\s+push\b/.test(String(command));
}
