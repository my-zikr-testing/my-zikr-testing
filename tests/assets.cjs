// The optimized shell must reference exact original bytes; update and offline
// behavior are exercised by the browser tests below.
const assert=require('node:assert/strict');
const {readFileSync,readdirSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {brotliCompressSync}=require('node:zlib');
const html=readFileSync('index.html','utf8'),sw=readFileSync('sw.js','utf8');
const paths=[...new Set([...html.matchAll(/assets\/immutable\/[a-f0-9]{64}\.(?:webp|woff2|ttf)/g)].map(m=>m[0]))].sort();
const list=sw.match(/^const HASHED_ASSETS=(\[.*\]);$/m);
assert(list,'Missing generated immutable asset manifest');
assert(paths.length>0,'Expected external artwork and fonts');
assert.deepEqual(JSON.parse(list[1]).map(path=>path.replace(/^\.\//,'')).sort(),paths);
assert(!/data:(?:image\/webp|font\/(?:woff2|ttf));base64,/.test(html),'Embedded heavyweight data remains');
const sourceFiles=[...new Set(readdirSync('src/styles').filter(name=>name.endsWith('.css')).flatMap(name=>[...readFileSync('src/styles/'+name,'utf8').matchAll(/url\(assets\/([\w.-]+)\)/g)].map(m=>m[1])))];
const expectedPaths=sourceFiles.map(name=>'assets/immutable/'+createHash('sha256').update(readFileSync('assets/'+name)).digest('hex')+'.'+name.split('.').pop()).sort();
assert.deepEqual(paths,expectedPaths,'Build references must match original source bytes');
for(const path of paths){
 assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),path.match(/([a-f0-9]{64})\./)[1]);
}
assert(brotliCompressSync(html).length<250000,'Compressed shell budget exceeded');
console.log('Content-addressed assets, manifest and compressed shell budget OK',Buffer.byteLength(html),brotliCompressSync(html).length);
