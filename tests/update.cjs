// Exercise a real waiting worker under a Pages-style path. The second release
// is generated in memory so the test also works with a shallow checkout.
const engine=require('playwright')[process.env.BROWSER||'chromium'];
const {readFileSync}=require('node:fs');
const {createServer}=require('node:http');
const {createHash}=require('node:crypto');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {inlinePolicy}=require('../tools/policy.cjs');

const files=['index.html','release-history.json','release.json','sw.js'];
const candidate=Object.fromEntries(files.map(f=>[f,readFileSync(f,'utf8')]));
// Optional explicit pre-optimization checkout: exercise migration from the
// exact shipped embedded shell, then keep the default CI run self-contained.
const legacy=process.env.AZKAR_LEGACY_DIR;
const original=legacy?Object.fromEntries(files.map(f=>[f,readFileSync(join(legacy,f),'utf8')])):candidate;
const previous=JSON.parse(original['release.json']);
const candidateRelease=JSON.parse(candidate['release.json']);
const version=legacy&&candidateRelease.version!==previous.version?candidateRelease.version:previous.version.replace(/\d+$/,n=>String(Number(n)+1));
const release={...previous,previousVersion:previous.version,version};
const history=JSON.parse(original['release-history.json']);
history.releases.unshift(release);
const bump=text=>text.replace("const APP_VERSION='"+candidateRelease.version+"';","const APP_VERSION='"+version+"';");
const html=inlinePolicy(bump(candidate['index.html']).replace(/script-src [^;]+;/,'script-src @scripts@;'));
const digest=createHash('sha256').update(html).digest('hex');
const next={
 'index.html':html,
 'sw.js':bump(candidate['sw.js']).replace(/moy-zikr-pro-v(\d+)/,(_,n)=>'moy-zikr-pro-v'+(legacy&&candidateRelease.version!==previous.version?Number(n):Number(n)+1))
  .replace(/const SHELL_SHA256='\w+';/,"const SHELL_SHA256='"+digest+"';"),
 'release.json':JSON.stringify(release),
 'release-history.json':JSON.stringify(history)
};

const assets=JSON.parse(candidate['sw.js'].match(/^const HASHED_ASSETS=(\[.*\]);$/m)[1]);
const assetPaths=new Set(assets.map(path=>path.slice(2)));
// Corrupt an otherwise unused resource once on the initial worker fetch. Its
// SHA must fail, so staging retries instead of caching incorrect bytes.
const tamperAsset='assets/immutable/'+createHash('sha256').update(readFileSync('assets/rubik-latin-wght-normal.woff2')).digest('hex')+'.woff2';
assert(assetPaths.has(tamperAsset));
let current=original,stale=!legacy,retried=false,contentTampered=false,originUnavailable=false;
let blockedOriginRequests=0;
const assetRequests={initial:0,update:0};
const server=createServer((req,res)=>{
 if(originUnavailable){blockedOriginRequests++;req.socket.destroy();return;}
 const url=new URL(req.url,'http://localhost');
 const file=url.pathname.slice('/stand/'.length)||'index.html';
 // The public announcement can fail while the versioned worker assets are valid.
 if(current===next&&file==='release.json'&&url.searchParams.has('check')){
  res.writeHead(503);res.end();return;
 }
 const icon=/^icons\/[\w.-]+\.png$/.test(file);
 const asset=assetPaths.has(file);
 if(!files.includes(file)&&!icon&&!asset&&file!=='manifest.webmanifest'){
  res.writeHead(404);res.end();return;
 }
 const type=icon?'image/png':asset?({webp:'image/webp',woff2:'font/woff2',ttf:'font/ttf'}[file.split('.').pop()]):file.endsWith('.html')?'text/html; charset=utf-8':
  file.endsWith('.js')?'application/javascript':'application/json';
 // Deliberately disable the browser HTTP cache in this fixture. This proves
 // update reuse and offline fetches come from verified Cache Storage rather
 // than HTTP-cache hits, and eviction cannot silently self-repair offline.
 res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});
 if(asset){
  assetRequests[current===next?'update':'initial']++;
  if(file===tamperAsset&&!contentTampered){
   contentTampered=true;res.end('intentionally wrong asset');return;
  }
 }
 if(current===next&&file==='index.html'&&url.searchParams.has('build')){
  if(stale){stale=false;res.end(original[file]);return}
  if(url.searchParams.has('retry'))retried=true;
 }
 res.end(current[file]||readFileSync(file));
});

(async()=>{
 const browser=await engine.launch(engine.name()==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const address='http://127.0.0.1:'+server.address().port+'/stand/?page=settings';
  const page=await browser.newPage({viewport:{width:390,height:700},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(30000);
  page.on('pageerror',e=>console.error(e.message));
  page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,200))});
  await page.goto(address);
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  await page.waitForFunction(()=>document.getElementById('offlineReady').textContent.startsWith('Готово к работе без интернета'));
  if(legacy){assert.equal(assetRequests.initial,0);assert(!contentTampered);}
  else{
  assert(contentTampered,'Expected a failed asset integrity check and retry');
  await page.waitForFunction(async paths=>{
   const key=(await caches.keys()).find(name=>name.startsWith('mzp-content-sha256-v1:'));
   if(!key)return false;
   const cache=await caches.open(key);
   return (await Promise.all(paths.map(path=>cache.match(new URL(path,location.href).href)))).every(Boolean);
  },assets);
  }
  await page.click('#appDataSettings>summary');
  await page.evaluate(()=>changeCount(currentZikr().id,1));
  // WebKit's protocol-level offline emulation aborts fetches before they reach
  // the service worker. Take the real origin offline instead, without changing
  // the actual cache/SW implementation or the integrity assertion.
  originUnavailable=true;
  await assert.rejects(fetch(address,{cache:'no-store'}));
  const requestsBeforeOffline={...assetRequests};
  if(engine.name()==='chromium')await page.context().setOffline(true);
  async function checkEveryAssetOffline(){assert.deepEqual(await page.evaluate(async paths=>Promise.all(paths.map(async path=>{
   const response=await fetch(path,{cache:'no-store'});
   const data=await response.arrayBuffer();
   const hash=await crypto.subtle.digest('SHA-256',data);
   return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  })),assets),assets.map(path=>path.match(/([a-f0-9]{64})\./)[1]));}
  if(!legacy)await checkEveryAssetOffline();
  assert.deepEqual(assetRequests,requestsBeforeOffline,'Offline reads must not download resources');
  await page.click('#releaseHistory');
  await page.waitForSelector('#appUpdateModal.visible.historyOnly');
  assert.equal(await page.locator('#appUpdateNow').isVisible(),false);
  assert.equal(await page.locator('.releaseMeta span').first().textContent(),previous.version);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#appUpdateModal.visible',{state:'hidden'});
  await page.waitForFunction(()=>!updateCheckInFlight);
  current=next;
  originUnavailable=false;
  await page.context().setOffline(false);
  // Some browser engines don't emit an online event in network emulation.
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForSelector('#appUpdateModal.visible');
  assert(retried);
  assert.equal(await page.textContent('#appUpdateTo'),version);
  if(legacy){assert(contentTampered);assert(assetRequests.update>=assets.length);}
  else assert.equal(assetRequests.update,0,'Unchanged immutable resources must not be downloaded by the next worker');
  await page.click('#appUpdateLater');
  await page.waitForSelector('#appUpdateModal.visible',{state:'hidden'});
  assert.equal(await page.evaluate(()=>APP_VERSION),previous.version);
  // Stop the actual server. WebKit's protocol-level offline emulation can
  // abort a navigation before it even reaches a service worker.
  server.close();
  server.closeAllConnections();
  await assert.rejects(fetch(address,{cache:'no-store'}));
  if(engine.name()==='chromium')await page.context().setOffline(true);
  page.on('requestfailed',request=>console.log(request.resourceType(),request.failure()?.errorText));
  page.on('response',response=>{
   if(response.request().isNavigationRequest())console.log('Navigation from worker:',response.fromServiceWorker());
  });
  await page.click('#manualAppUpdate');
  await page.click('#appUpdateModal.visible #appUpdateNow');
  try{
   await page.waitForFunction(v=>document.getElementById('appVersionLabel')?.textContent===v,version);
  }catch(error){
   console.log(await page.evaluate(async()=>({
    page:document.title,version:document.getElementById('appVersionLabel')?.textContent,
    button:document.getElementById('appUpdateNow')?.textContent,
    controller:navigator.serviceWorker?.controller?.state,caches:await window.caches?.keys()
   })));
   throw error;
  }
  assert.equal(await page.evaluate(()=>APP_VERSION),version);
  assert.equal(await page.evaluate(()=>getCount(db.items[0])),1);
  await page.waitForFunction(()=>document.getElementById('offlineReady').textContent.startsWith('Готово к работе без интернета'));
  await checkEveryAssetOffline();
  // Evict only the shared resource cache, retaining the approved shell.
  // Never claim complete offline readiness until the resources are repaired.
  await page.waitForFunction(()=>offlineReadinessCheck===null);
  await page.evaluate(async()=>{
   const key=(await caches.keys()).find(name=>name.startsWith('mzp-content-sha256-v1:'));
   if(!key||!await caches.delete(key))throw Error('Missing resource cache to evict');
   window.dispatchEvent(new Event('focus'));
  });
  await page.waitForFunction(()=>offlineReadinessCheck===null&&!document.getElementById('offlineReady').textContent.startsWith('Готово к работе без интернета'));
  assert(blockedOriginRequests>0,'Expected at least one real disconnected-origin probe');
  console.log(legacy?'Exact embedded legacy migration, tamper retry, offline assets, consent and saved count OK':'Asset tamper retry, offline integrity, zero immutable refetch on next worker, stale shell retry, consent and saved count OK',assetRequests);
 }finally{await browser.close();if(server.listening)server.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
