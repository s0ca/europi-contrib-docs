import { sidebar } from './sidebar.mjs';
import { overview } from './overview.mjs';
import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [source, stage, docs] = process.argv.slice(2);

function files(root, dir = '') {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Unexpected symlink: ${root}/${path}`);
    return entry.isDirectory() ? files(root, path) : [path];
  });
}

function guide(path) {
  const title = path.split('/').pop().slice(0, -3).replace(/[_-]/g, ' ')
    .replace(/(^| )\S/g, c => c.toUpperCase());
  const field = 'title: ' + (/^[\w ]+$/.test(title) ? title : JSON.stringify(title));
  const body = readFileSync(join(stage, path), 'utf8')
    .replace(/^\x60{3}Python(?=\r?$)/gm, '```python')
    .replace(/\.(png|jpe?g|svg)\.\1\b/g, '.$1');
  if (!/^---\r?\n/.test(body)) return `---\n${field}\n---\n\n${body}`;
  const header = body.match(/^---\r?\n([\s\S]*?)^---\r?$/m);
  if (!header) throw new Error(`Unclosed frontmatter: ${path}`);
  return /^title:/m.test(header[1]) ? body : body.replace(/^---/, `---\n${field}`);
}

const local = new Set(files(docs));
const guides = files(stage).filter(path => path.endsWith('.md'));
for (const path of guides) {
  if (/^(home|about|overview|index|readme)\.md$/i.test(path) || /^code\//i.test(path))
    throw new Error(`Reserved path: ${path}`);
  writeFileSync(join(stage, path), guide(path));
}

mkdirSync(join(stage, 'code'), { recursive: true });
const scripts = readdirSync(source).filter(name => name.endsWith('.py'));
for (const name of scripts) {
  const base = name.slice(0, -3);
  if (!/^[\w-]+$/.test(base)) throw new Error(`Unsupported script name: ${name}`);
  const path = join(source, name);
  if (!lstatSync(path).isFile()) throw new Error(`Expected file: ${path}`);
  const code = readFileSync(path, 'utf8');
  const fence = '`'.repeat(Math.max(3, ...Array.from(code.matchAll(/`{3,}/g), m => m[0].length + 1)));
  const header = `---\ntitle: Code — ${base}\n---\n\n# ${name}\n\n`;
  writeFileSync(join(stage, 'code', base + '.md'),
    header + fence + 'python\n' + code + (code.endsWith('\n') ? '' : '\n') + fence + '\n');
}

const output = files(stage);
const changed = [];
const navigation = [];
console.log(`${guides.length} guides, ${scripts.length} Python pages, ${output.length - guides.length - scripts.length} assets`);
for (const path of output) {
  const exists = local.delete(path);
  if (exists && readFileSync(join(stage, path)).equals(readFileSync(join(docs, path)))) continue;
  changed.push(path);
  console.log(exists ? 'UPDATE' : 'ADD', path);
}
for (const path of local) {
  if (!['home.md', 'about.md'].includes(path)) console.log('KEEP local only', path);
}

const current = sidebar(docs);
const proposed = sidebar(docs, stage);
for (const [index, group] of proposed.entries()) {
  const before = new Map(current[index].items.map(item => [item.link, item.label]));
  console.log(`Sidebar: ${group.label} (${group.items.length})`);
  for (const { link, label } of group.items) {
    if (before.get(link) !== label) navigation.push(link);
    if (!before.has(link)) console.log('ADD sidebar', label, link);
    else if (before.get(link) !== label) console.log('UPDATE sidebar', before.get(link), '->', label, link);
  }
}

const home = readFileSync(join(docs, 'home.md'), 'utf8');
const readme = readFileSync(join(source, 'README.md'), 'utf8');
const result = overview(home, readme, output);
console.log(`Overview: ${result.count} scripts. Custom content and About preserved.`);
if (result.text !== home) {
  changed.push('home.md');
  console.log('UPDATE home.md (script list only)');
  writeFileSync(join(stage, 'home.md'), result.text);
}

if (process.env.EUROPI_PREVIEW) {
  writeFileSync(process.env.EUROPI_PREVIEW, JSON.stringify({
    changed, navigation, scripts: result.count,
  }));
}
