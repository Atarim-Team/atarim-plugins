import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanDevServer, isGitPush, parseJsonc, parsePushOutput, parseSiteLinks, repoFromRemote, taskTrailers } from '../hooks/lib.mjs';

const UUID = '0b8f3a52-1c3d-4e5f-8a9b-0c1d2e3f4a5b';

test('repoFromRemote reads https, ssh and scp remotes on known hosts', () => {
  assert.deepEqual(repoFromRemote('https://github.com/Acme/Site.git'), { provider: 'github', repo: 'acme/site' });
  assert.deepEqual(repoFromRemote('git@github.com:acme/site.git'), { provider: 'github', repo: 'acme/site' });
  assert.deepEqual(repoFromRemote('ssh://git@gitlab.com:22/group/sub/site'), { provider: 'gitlab', repo: 'group/sub/site' });
  assert.deepEqual(repoFromRemote('https://user@bitbucket.org/acme/site.git'), { provider: 'bitbucket', repo: 'acme/site' });
});

test('repoFromRemote ignores unknown hosts and nested non-GitLab paths', () => {
  assert.equal(repoFromRemote('https://git.example.com/acme/site.git'), undefined);
  assert.equal(repoFromRemote('https://github.com/acme/site/extra'), undefined);
  assert.equal(repoFromRemote('/srv/git/site.git'), undefined);
});

test('taskTrailers finds each task once, only as a trailer line', () => {
  const message = `Fix header\n\nMentions ${UUID} in passing.\n\nAtarim-Task: ${UUID.toUpperCase()}\natarim-task: ${UUID}`;
  assert.deepEqual(taskTrailers(message), [UUID]);
  assert.deepEqual(taskTrailers('Atarim-Task: not-a-uuid'), []);
});

test('parseJsonc handles comments, trailing commas and slashes inside strings', () => {
  const text = `{
    // linked sites
    "atarim.sites": [{ "site": "${UUID}", "devServer": "http://localhost:5173", }], /* end */
    "url": "https://example.com//path",
  }`;
  const parsed = parseJsonc(text);
  assert.equal(parsed.url, 'https://example.com//path');
  assert.equal(parsed['atarim.sites'][0].site, UUID);
});

test('parseSiteLinks keeps valid entries and drops unsafe values', () => {
  const links = parseSiteLinks([
    { site: UUID.toUpperCase(), name: 'Marketing', folder: './apps/web/', devServer: 'http://localhost:5173/?token=x' },
    { site: UUID },
    { site: 'nope' },
    { site: '1b8f3a52-1c3d-4e5f-8a9b-0c1d2e3f4a5b', folder: '../outside', devServer: 'https://evil.example.com' },
  ]);
  assert.deepEqual(links, [
    { site: UUID, name: 'Marketing', devServer: 'http://localhost:5173', folder: 'apps/web' },
    { site: '1b8f3a52-1c3d-4e5f-8a9b-0c1d2e3f4a5b' },
  ]);
  assert.equal(cleanDevServer('http://user:pw@localhost:3000'), undefined);
  assert.equal(cleanDevServer('https://site.test/app'), 'https://site.test/app');
});

test('parsePushOutput reads fast-forward, forced and new-branch updates, skipping tags and rejects', () => {
  const output = [
    'To github.com:acme/site.git',
    '   1a2b3c4..5d6e7f8  main -> main',
    ' + 9a8b7c6...1f2e3d4 feature -> feature (forced update)',
    ' * [new branch]      fix/header -> fix/header',
    ' * [new tag]         v1.0 -> v1.0',
    ' ! [rejected]        old -> old (non-fast-forward)',
  ].join('\n');
  assert.deepEqual(parsePushOutput(output), [
    { url: 'github.com:acme/site.git', from: '1a2b3c4', to: '5d6e7f8', src: 'main', dst: 'main', forced: false },
    { url: 'github.com:acme/site.git', from: '9a8b7c6', to: '1f2e3d4', src: 'feature', dst: 'feature', forced: true },
    { url: 'github.com:acme/site.git', src: 'fix/header', dst: 'fix/header' },
  ]);
});

test('isGitPush matches pushes, not look-alikes', () => {
  assert.ok(isGitPush('git push'));
  assert.ok(isGitPush('npm test && git push -u origin HEAD'));
  assert.ok(isGitPush('git -C app push origin main'));
  assert.ok(!isGitPush('git status'));
  assert.ok(!isGitPush('echo "git pushes"'));
  assert.ok(!isGitPush('git stash push'));
});
