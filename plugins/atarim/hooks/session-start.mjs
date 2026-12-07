import { pathToFileURL } from 'node:url';
import { contextOutput, formatArg, inputCwd } from './harness.mjs';
import { git, readSiteLinks, readStdinJson } from './lib.mjs';

export function siteContext(links) {
  if (!links.length) return undefined;
  const rows = links.map((link) => {
    const parts = [`site UUID ${link.site}`];
    if (link.folder) parts.push(`code in \`${link.folder}\``);
    if (link.devServer) parts.push(`dev server ${link.devServer}`);
    return `- ${link.name ?? 'Unnamed site'}: ${parts.join('; ')}`;
  });
  return [
    'Atarim: this workspace builds these Atarim sites (`atarim.sites` in .vscode/settings.json):',
    ...rows,
    'Reviewers leave feedback on them as Atarim tasks. Use the Atarim skills to list or work on them; a commit for a task ends with an `Atarim-Task: <task UUID>` trailer.',
  ].join('\n');
}

/** The context for a session in `cwd`, or undefined when its repo links no Atarim site. */
export function sessionContextFor(cwd) {
  const root = git(cwd, ['rev-parse', '--show-toplevel']) || cwd;
  return siteContext(readSiteLinks(root));
}

async function main() {
  const input = await readStdinJson();
  process.stdout.write(contextOutput(formatArg(process.argv), 'SessionStart', sessionContextFor(inputCwd(input))));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {});
}
