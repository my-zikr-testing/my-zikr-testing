// Keep the release-specific HTML wire format understood by installed Azkar workers.
// Templates control evaluation order. Only HTML may include other sources.
import { readFileSync, readdirSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs';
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
// Separate stable artwork and fonts from the release-specific shell. Content
// identity is independent of APP_VERSION, so workers reuse verified bytes.
const checking=process.argv.length===3&&process.argv[2]==='--check';
const assets=new Map();
const template = assemble('index.html').replace(/url\(assets\/([\w.-]+)\)/g, (_, file) => {
  const extension=file.match(/\.(webp|woff2|ttf)$/)?.[1];
  if(!extension)throw Error('Unsupported asset: '+file);
  const bytes=readFileSync(join(root,'assets',file));
  const path='./assets/immutable/'+createHash('sha256').update(bytes).digest('hex')+'.'+extension;
  assets.set(path,bytes);
  return 'url('+path+')';
});
if (template.split('@release.version@').length !== 2) throw Error('Expected exactly one release version placeholder');
const html = policy.inlinePolicy(template.replace('@release.version@', version));
const workerPath = join(root, 'sw.js');
const worker = readFileSync(workerPath, 'utf8');
const digest = createHash('sha256').update(html).digest('hex');
const marker = /^const SHELL_SHA256='[a-f0-9]{64}';$/gm;
if (worker.match(marker)?.length !== 1) throw Error('Expected one worker shell digest');
const assetMarker=/^const HASHED_ASSETS=\[.*\];$/gm;
if(worker.match(assetMarker)?.length!==1)throw Error('Expected one worker asset manifest');
const updatedWorker = worker.replace(marker, "const SHELL_SHA256='" + digest + "';")
  .replace(assetMarker,'const HASHED_ASSETS='+JSON.stringify([...assets.keys()].sort())+';');
if (inputs.size) throw Error('Unused sources: ' + [...inputs].join(', '));
if (/^\{\{/m.test(html)) throw Error('Unresolved include');
for (const [, body] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
  new Script(body, {filename: 'index.html'});
}
if(!checking&&process.argv.length!==2)throw Error('Usage: node tools/build.mjs [--check]');
for(const [path,bytes] of assets){
  const destination=join(root,path);
  if(existsSync(destination)&&readFileSync(destination).equals(bytes))continue;
  if(checking)throw Error('Missing or stale asset: '+path);
  mkdirSync(join(root,'assets','immutable'),{recursive:true});
  writeFileSync(destination,bytes);
}
if (checking) {
  if (worker !== updatedWorker) throw Error('Stale shell digest. Run node tools/build.mjs');
  if (readFileSync(output, 'utf8') !== html) throw Error('Stale index.html. Run node tools/build.mjs');
} else {
  const temporary = output + '.' + process.pid + '.tmp';
  writeFileSync(temporary, html, {flag: 'wx'});
  renameSync(temporary, output);
  if (worker !== updatedWorker) writeFileSync(workerPath, updatedWorker);
}
console.log('Azkar index.html', Buffer.byteLength(html), 'bytes');
