const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const {chromium}=require('playwright');
const source=fs.readFileSync('index.html','utf8');
const split=source.indexOf('@font-face{font-family:Manrope');
assert(split>0,'Expected final design styles in the streamed document');
(async()=>{
 const server=http.createServer((req,res)=>{
  if(req.url.startsWith('/slow')){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
   res.write(source.slice(0,split));
   setTimeout(()=>res.end(source.slice(split)),6500);
  }else if(req.url==='/favicon.ico')res.end();
  else{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(source)}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
 for(const theme of ['light','dark']){
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:theme,serviceWorkers:'block',reducedMotion:'reduce'});
  await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Chromium route interception buffers the response, so remove origin interception
  // for the streaming test and block only external calls.
  await ctx.unroute('**/*');
  await ctx.route('https://**/*',r=>r.abort());
  await page.goto(origin+'/slow?page=settings',{waitUntil:'commit'});
  await page.locator('#startupLoader').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#azHeader')&&document.querySelector('#page-settings'));
  // Even after the old diagnostic timeout, the incomplete document must stay covered.
  await page.waitForTimeout(5400);
  assert.equal(await page.locator('html').getAttribute('data-startup'),'pending');
  assert.equal(await page.locator('#azHeader').evaluate(e=>getComputedStyle(e).visibility),'hidden');
  assert.equal(await page.locator('main.shell').evaluate(e=>getComputedStyle(e).opacity),'0');
  assert.equal(await page.locator('.startupSkeletonNavItem').count(),5);
  assert.equal(await page.locator('.startupSkeletonTiles>.startupSkeletonTile').count(),3);
  assert.equal(await page.locator('#startupDiagnosticError').count(),0);
  assert(await page.locator('#startupLoader svg').evaluate(e=>e.getBoundingClientRect().width<=32));
  if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/startup-'+theme+'.png'});
  await page.locator('#startupLoader').waitFor({state:'detached',timeout:15000});
  assert.equal(await page.locator('html').getAttribute('data-startup'),null);
  await page.locator('#page-settings').waitFor({state:'visible'});
  assert.equal(await page.locator('#azHeader').evaluate(e=>getComputedStyle(e).opacity),'1');
  for(const width of [320,375,390,430,768,1440]){
   await page.setViewportSize({width,height:844});
   const results=await page.locator('.settingsGrid>details:not([hidden])').evaluateAll(nodes=>nodes.filter(x=>x.getClientRects().length).map((el,i,all)=>{
    const r=el.getBoundingClientRect(),s=getComputedStyle(el),prev=all[i-1]?.getBoundingClientRect();
    return {id:el.id,corners:[s.borderTopLeftRadius,s.borderTopRightRadius,s.borderBottomLeftRadius,s.borderBottomRightRadius].map(parseFloat),gap:prev?r.top-prev.bottom:null}
   }));
   assert(results.length>=8);
   for(const r of results){assert(r.corners.every(c=>c>=16),JSON.stringify(r));if(r.gap!==null)assert(r.gap>=9,JSON.stringify(r))}
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.setViewportSize({width:390,height:844});
  if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/settings-'+theme+'.png'});
  await page.locator('#appearanceSettings>summary').click();
  assert(await page.locator('#appearanceSettings').evaluate(e=>e.open));
  assert.deepEqual(errors,[]);
  await ctx.close();
 }
 console.log('Streamed HTML 6.5s, both themes, new skeleton, no unstyled UI, 6 widths and all settings corners/gaps OK');
 }finally{await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
