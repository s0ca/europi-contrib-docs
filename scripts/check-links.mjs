import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'parse5';

const dist = process.argv[2] || 'dist';
const site = new URL('https://s0ca.github.io/europi-contrib-docs/');
const failures = new Set();
const pages = readdirSync(dist, { recursive: true }).filter(path => path.endsWith('.html'));
if (!pages.includes('index.html')) throw new Error('Missing built Overview');

for (const path of pages) {
  const page = new URL(path, site);
  function visit(node) {
    for (const { name, value } of node.attrs || []) {
      if (!['href', 'src'].includes(name) || !value || value.startsWith('#')) continue;
      // Astro emits 404.html with a /404/ canonical URL on static hosts.
      if (path === '404.html' && node.tagName === 'link' && value === site.href + '404/' &&
          node.attrs.some(attr => attr.name === 'rel' && attr.value === 'canonical')) continue;
      const url = new URL(value, page);
      if (url.origin !== site.origin) continue;
      const target = decodeURIComponent(url.pathname);
      const file = join(dist, target.slice(site.pathname.length));
      if (!target.startsWith(site.pathname) || target.split('/').includes('..') ||
          !existsSync(file) || (statSync(file).isDirectory() && !existsSync(join(file, 'index.html')))) {
        failures.add(`${path} → ${value}`);
      }
    }
    node.childNodes?.forEach(visit);
  }
  visit(parse(readFileSync(join(dist, path), 'utf8')));
}
if (failures.size) throw new Error([...failures].join('\n'));
console.log(`Internal paths checked on ${pages.length} HTML pages.`);
