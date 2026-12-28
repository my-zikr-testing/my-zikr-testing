// Exercise a real waiting worker under a Pages-style path. The second release
// is generated in memory so the test also works with a shallow checkout.
const engine=require('playwright')[process.env.BROWSER||'chromium'];
const {readFileSync}=require('node:fs');
const {createServer}=require('node:http');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const {inlinePolicy}=require('../tools/policy.cjs');

const files=['index.html','release-history.json','release.json','sw.js'];
const original=Object.fromEntries(files.map(f=>[f,readFileSync(f,'utf8')]));
const previous=JSON.parse(original['release.json']);
const version=previous.version.replace(/\d+$/,n=>String(Number(n)+1));
const release={...previous,previousVersion:previous.version,version};
const history=JSON.parse(original['release-history.json']);
history.releases.unshift(release);
const bump=text=>text.replace("const APP_VERSION='"+previous.version+"';","const APP_VERSION='"+version+"';");
const html=inlinePolicy(bump(original['index.html']).replace(/script-src [^;]+;/,'script-src @scripts@;'));
const digest=createHash('sha256').update(html).digest('hex');
const next={
 'index.html':html,
 'sw.js':bump(original['sw.js']).replace(/moy-zikr-pro-v(\d+)/,(_,n)=>'moy-zikr-pro-v'+(Number(n)+1))
  .replace(/const SHELL_SHA256='\w+';/,"const SHELL_SHA256='"+digest+"';"),
 'release.json':JSON.stringify(release),
 'release-history.json':JSON.stringify(history)
};

let current=original,stale=true,retried=false;
const server=createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const file=url.pathname.slice('/stand/'.length)||'index.html';
 // The public announcement can fail while the versioned worker assets are valid.
 if(current===next&&file==='release.json'&&url.searchParams.has('check')){
  res.writeHead(503);res.end();return;
 }
 const icon=/^icons\/[\w.-]+\.png$/.test(file);
 if(!files.includes(file)&&!icon&&file!=='manifest.webmanifest'){
  res.writeHead(404);res.end();return;
 }
 const type=icon?'image/png':file.endsWith('.html')?'text/html; charset=utf-8':
  file.endsWith('.js')?'application/javascript':'application/json';
 res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});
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
  await page.click('#appDataSettings>summary');
  await page.evaluate(()=>changeCount(currentZikr().id,1));
  await page.context().setOffline(true);
  await page.click('#releaseHistory');
  await page.waitForSelector('#appUpdateModal.visible.historyOnly');
  assert.equal(await page.locator('#appUpdateNow').isVisible(),false);
  assert.equal(await page.locator('.releaseMeta span').first().textContent(),previous.version);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#appUpdateModal.visible',{state:'hidden'});
  await page.waitForFunction(()=>!updateCheckInFlight);
  current=next;
  await page.context().setOffline(false);
  // Some browser engines don't emit an online event in network emulation.
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForSelector('#appUpdateModal.visible');
  assert(retried);
  assert.equal(await page.textContent('#appUpdateTo'),version);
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
  console.log('Automatic recovery, stale asset retry, offline approval and saved count OK');
 }finally{await browser.close();if(server.listening)server.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
