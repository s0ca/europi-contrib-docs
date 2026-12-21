// Run in both jobs. Only inspect the index, never execute files in the patch.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const prefix = 'src/content/docs/';
const previous = git('rev-parse', 'HEAD:upstream');
const revision = process.argv[2];
if (!/^[a-f0-9]{40}$/.test(revision) || previous === revision ||
    git('rev-parse', ':upstream') !== revision || !git('ls-files', '-s', 'upstream').startsWith('160000 ')) {
  throw new Error('Expected the selected EuroPi revision in the index');
}

function customContent(text) {
  const parts = text.split(/^<!-- (BEGIN|END) AUTO-GENERATED SCRIPTS -->$/m);
  if (parts.length !== 5 || parts[1] !== 'BEGIN' || parts[3] !== 'END' || !parts[2].trim())
    throw new Error('Invalid Overview markers');
  return [parts[0], parts[4]];
}

const guide = /^(?!about\.|home\.|index\.|overview\.|readme\.)[\w-]+\.md$/i;
const asset = /^[\w-]+-docs\/(?:[\w-]+\/)*[\w .-]+\.(?:png|jpe?g|svg)$/;
const changes = [];
const diff = git('diff', '--cached', '--no-renames', '--name-status', '-z', 'HEAD').split('\0');
for (let i = 0; i < diff.length - 1; i += 2) {
  const status = diff[i], path = diff[i + 1];
  if (path === 'upstream') continue;
  const name = path.slice(prefix.length);
  const type = name === 'home.md' ? 'Overview' : guide.test(name) ? 'Guides' :
    /^code\/[\w-]+\.md$/.test(name) ? 'Python' : asset.test(name) ? 'Images' : null;
  if (!path.startsWith(prefix) || !type || !['A', 'M'].includes(status) ||
      !git('ls-files', '-s', '--', path).startsWith('100644 ')) {
    throw new Error(`Unexpected change: ${status} ${path}`);
  }
  if (type === 'Overview') {
    const read = ref => execFileSync('git', ['show', ref + ':' + path], { encoding: 'utf8' });
    if (JSON.stringify(customContent(read('HEAD'))) !== JSON.stringify(customContent(read(''))))
      throw new Error('Overview custom content changed');
  }
  changes.push({ status, name, type });
}

if (process.argv[3] === '--verify') process.exit(0);

const preview = JSON.parse(readFileSync(process.argv[3], 'utf8'));
if (JSON.stringify(preview.changed.sort()) !== JSON.stringify(changes.map(c => c.name).sort()))
  throw new Error('Staged files differ from the dry run');

// Include deletion-only updates for review. Keep the corresponding site files.
const removed = git('-C', 'upstream', 'diff', '--no-renames', '--diff-filter=D', '--name-only',
  '-z', previous, revision, '--', 'software/contrib/').split('\0')
  .map(path => path.slice('software/contrib/'.length))
  .filter(name => guide.test(name) || asset.test(name) || /^[\w-]+\.py$/.test(name));

const relevant = changes.length > 0 || removed.length > 0;
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `relevant=${relevant}\n`);
if (!relevant) {
  console.log('No publishable documentation changes.');
  process.exit(0);
}
console.log(`Update EuroPi from \`${previous.slice(0, 7)}\` to \`${revision.slice(0, 7)}\`.
[Compare revisions](https://github.com/Allen-Synthesis/EuroPi/compare/${previous}...${revision})

| Content | Added | Updated |
| --- | ---: | ---: |`);
for (const type of ['Guides', 'Python', 'Images', 'Overview']) {
  const count = status => changes.filter(c => c.type === type && c.status === status).length;
  console.log(`| ${type} | ${count('A')} | ${count('M')} |`);
}
console.log(`\nOverview lists ${preview.scripts} scripts. Sidebar entries added or renamed: ${preview.navigation.length}.\n`);
for (const link of preview.navigation) {
  if (!/^\/(code\/)?[\w-]+\/$/.test(link)) throw new Error('Invalid sidebar route');
  console.log(`- Sidebar \`${link}\``);
}
for (const { status, name } of changes) console.log(`- ${status === 'A' ? 'Add' : 'Update'} \`${name}\``);
if (removed.length) {
  console.log('\n**Removed upstream. Review manually. No site files were deleted.**\n');
  for (const name of removed) console.log(`- \`${name}\``);
}
console.log('\nPassed protection tests, repeat preview, Astro build and internal path checks. About and custom Overview text are unchanged.');
