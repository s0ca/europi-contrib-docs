// Resolve repository-relative links at build time, leaving synced Markdown intact.
export function docsLinks({ base }) {
  function visit(node) {
    if (node.tagName === 'a' && node.properties.href) {
      const href = node.properties.href;
      const path = href.replace(/^\.\.\/CONFIGURATION\.md/, '/software/CONFIGURATION.md')
        .replace(/^\.\/consequencer\.md$/, '/software/contrib/consequencer.md')
        .replace(/README\.md\.md$/, 'README.md');
      const local = path.match(/^\/software\/contrib\/([\w-]+)\.(md|py)(#.*)?$/);
      if (local) {
        const [, name, ext, hash = ''] = local;
        node.properties.href = `${base}/${ext === 'py' ? 'code/' : ''}${name}/${hash}`;
      } else if (path.startsWith('/software/')) {
        node.properties.href = 'https://github.com/Allen-Synthesis/EuroPi/blob/main' + path;
      }
    }
    node.children?.forEach(visit);
  }
  return visit;
}

// Astro processes Markdown images but leaves inline HTML image paths untouched.
export function waveformImages() {
  function visit(node) {
    if (node.type === 'link' && node.children.length === 1) {
      const image = node.children[0].value?.match(/^<img src="\.\/(egressus_melodiam-docs\/([\w-]+)\.png)" width="15"\/>$/);
      if (image) {
        node.url = 'https://github.com/Allen-Synthesis/EuroPi/blob/main/software/contrib/' + image[1];
        node.children = [{ type: 'image', url: './' + image[1], alt: image[2],
          data: { hProperties: { width: 15 } } }];
      }
    }
    node.children?.forEach(visit);
  }
  return visit;
}
