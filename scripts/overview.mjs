const begin = '<!-- BEGIN AUTO-GENERATED SCRIPTS -->';
const end = '<!-- END AUTO-GENERATED SCRIPTS -->';
const heading = '# List of packaged scripts';

export function overview(home, readme, output) {
  const start = home.indexOf(begin);
  const stop = home.indexOf(end);
  const homeLines = home.split(/\r?\n/);
  if (!homeLines.includes(begin) || !homeLines.includes(end) || stop < start || start !== home.lastIndexOf(begin) ||
      stop !== home.lastIndexOf(end) || readme.includes(begin) || readme.includes(end)) {
    throw new Error('Expected exactly one ordered pair of Overview markers');
  }

  const lines = readme.replaceAll('\r\n', '\n').trimEnd().split('\n');
  const first = lines.indexOf(heading);
  if (first < 0 || first !== lines.lastIndexOf(heading)) throw new Error('Invalid packaged scripts heading');
  const section = lines.slice(first);
  const pages = new Set(output);
  const ids = new Set();
  const body = section.map(line => {
    if (!line.startsWith('#') || line === heading) return line;
    const script = line.match(/^### .+ \[script\]\(\/software\/contrib\/([\w-]+)\.(?:py|md)\) \\\]$/);
    if (!script) throw new Error(`Invalid script entry: ${line}`);
    // Upstream sometimes links "script" to a guide, including a typo for DCSN-2.
    const id = script[1] === 'dcsn2' ? 'dscn2' : script[1];
    if (!pages.has(`code/${id}.md`) || ids.has(id)) throw new Error(`Missing or duplicate script: ${id}`);
    ids.add(id);
    const guide = line.match(/\[documentation\]\(\/software\/contrib\/([\w-]+)\.md\)/);
    if (line.includes('[documentation]') && (!guide || !pages.has(guide[1] + '.md')))
      throw new Error(`Invalid guide for ${id}`);
    const entry = guide ? line.replace(guide[0], `[documentation](${guide[1]})`) : line;
    return entry.replace(/\[script\]\([^)]+\)/, `[script](code/${id})`);
  });
  if (!ids.size) throw new Error('Empty packaged scripts list');
  const newline = home.includes('\r\n') ? '\r\n' : '\n';
  const block = ['', '', ...body, '', ''].join(newline);
  return { text: home.slice(0, start + begin.length) + block + home.slice(stop), count: ids.size };
}
