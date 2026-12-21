import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from 'js-yaml';

function guideTitle(path) {
  const header = readFileSync(path, 'utf8').match(/^---\r?\n([\s\S]*?)^---\r?$/m);
  const title = header && load(header[1])?.title;
  if (typeof title !== 'string' || !title.trim()) throw new Error(`Missing guide title: ${path}`);
  return title;
}

// Later roots overlay staged files without hiding pages retained locally.
export function sidebar(...roots) {
  function items(folder) {
    const pages = new Map();
    for (const root of roots) {
      const dir = join(root, folder);
      if (!existsSync(dir)) continue;
      for (const file of readdirSync(dir, { withFileTypes: true })) {
        if (!file.isFile() || !file.name.endsWith('.md')) continue;
        const id = file.name.slice(0, -3);
        if (!folder && /^(about|home|index|overview|readme)$/i.test(id)) continue;
        const label = folder ? id : guideTitle(join(dir, file.name));
        const link = `/${folder}${id}/`;
        pages.set(link, { label, link });
      }
    }
    return [...pages.values()].sort((a, b) => a.label.localeCompare(b.label, 'en'));
  }
  return [
    { label: 'Guides', items: items('') },
    { label: 'Source code', collapsed: true, items: items('code/') },
  ];
}
