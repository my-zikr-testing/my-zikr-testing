// Keep the single-document wire format understood by installed Azkar workers.
// Templates control evaluation order. Only HTML may include other sources.
import { readFileSync, readdirSync, writeFileSync, renameSync } from 'node:fs';
import { createHash } from 'node:crypto';
import policy from './policy.cjs';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const src = join(root, 'src');
const output = join(root, 'index.html');
const inputs = new Set();
const {version} = JSON.parse(readFileSync(join(root, 'release.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('Invalid release version');

function sourceFiles(dir, prefix = '') {
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    const name = prefix + entry.name;
    if (entry.isDirectory()) sourceFiles(join(dir, entry.name), name + '/');
    else if (entry.isFile() && /\.(js|css|html)$/.test(name)) inputs.add(name);
    else throw Error('Unsupported source: ' + name);
  }
}
function assemble(name) {
  if (!inputs.delete(name)) throw Error('Duplicate or missing source: ' + name);
  const text = readFileSync(join(src, name), 'utf8');
  if (name.endsWith('.html')) {
    return text.replace(/^\{\{([\w./-]+)\}\}\n/gm, (_, child) => assemble(child));
  }
  if (name.endsWith('.js')) new Script(text, {filename: name});
  if (/<\/script\b|<\/style\b/i.test(text)) throw Error('Unexpected closing tag: ' + name);
  // Scale fixed text sizes without scaling tap targets, icons or layout dimensions.
  if (name.endsWith('.css')) return text.replace(/(font-size:\s*|--(?:body|heading|caption):)([\d.]+px)/g,
    '$1calc($2 * var(--text-scale, 1))');
  return text;
}

sourceFiles(src);
// The worker caches a single document. Embed the artwork and type for offline starts.
const template = assemble('index.html').replace(/url\(assets\/([\w.-]+)\)/g, (_, file) => {
  const type = file.endsWith('.woff2') ? 'font/woff2' : 'image/webp';
  return 'url(data:' + type + ';base64,' + readFileSync(join(root, 'assets', file), 'base64') + ')';
});
if (template.split('@release.version@').length !== 2) throw Error('Expected exactly one release version placeholder');
const html = policy.inlinePolicy(template.replace('@release.version@', version));
const workerPath = join(root, 'sw.js');
const worker = readFileSync(workerPath, 'utf8');
const digest = createHash('sha256').update(html).digest('hex');
const marker = /^const SHELL_SHA256='[a-f0-9]{64}';$/gm;
if (worker.match(marker)?.length !== 1) throw Error('Expected one worker shell digest');
const updatedWorker = worker.replace(marker, "const SHELL_SHA256='" + digest + "';");
if (inputs.size) throw Error('Unused sources: ' + [...inputs].join(', '));
if (/^\{\{/m.test(html)) throw Error('Unresolved include');
for (const [, body] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
  new Script(body, {filename: 'index.html'});
}
if (process.argv.length === 3 && process.argv[2] === '--check') {
  if (worker !== updatedWorker) throw Error('Stale shell digest. Run node tools/build.mjs');
  if (readFileSync(output, 'utf8') !== html) throw Error('Stale index.html. Run node tools/build.mjs');
} else {
  if (process.argv.length !== 2) throw Error('Usage: node tools/build.mjs [--check]');
  const temporary = output + '.' + process.pid + '.tmp';
  writeFileSync(temporary, html, {flag: 'wx'});
  renameSync(temporary, output);
  if (worker !== updatedWorker) writeFileSync(workerPath, updatedWorker);
}
console.log('Azkar index.html', Buffer.byteLength(html), 'bytes');
