const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const root=__dirname+'/build/web/';
const html=fs.readFileSync(root+'index.html');
const digest=createHash('sha256').update(html).digest('hex');
const sw=fs.readFileSync(root+'sw.js','utf8');
assert(sw.includes("SHELL_SHA256='"+digest+"'"));
console.log('Site digest',digest);
const release=JSON.parse(fs.readFileSync(root+'release.json'));
assert.deepEqual(JSON.parse(fs.readFileSync(root+'release-history.json')).releases[0],release);
const url='http://127.0.0.1:8081/?page=settings&widgets=timer&place=lock';
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage({viewport:{width:375,height:812}});
   page.setDefaultTimeout(12000);
   const errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{
    document.addEventListener('securitypolicyviolation',e=>window.violation=[e.violatedDirective,e.sourceFile,e.lineNumber,e.blockedURI]);
   });
   await page.goto(url);
   await page.waitForSelector('#wDeviceTime');
   assert.equal(await page.inputValue('#wKind'),'timer');
   assert(await page.isVisible('#wBrowser'));
   await page.click('#wApple');
   await page.click('#wHome');
   for(const scene of ['mosque','dawn','moon','beads','glass']){
    await page.selectOption('#wArt',scene);
    assert.equal(await page.getAttribute('#wPreview','data-art'),scene);
   }
   await page.selectOption('#wKind','morning');
   assert.equal(await page.evaluate(()=>window.violation),undefined);
   // Leave the caret alone so the screenshot helper doesn't inject inline CSS.
   await page.locator('#wStage').scrollIntoViewIfNeeded();
   await page.screenshot({caret:'initial',path:__dirname+'/build/'+engine.name()+'-home.png'});
   await page.click('#wLock');
   await page.locator('#wStage').scrollIntoViewIfNeeded();
   await page.screenshot({caret:'initial',path:__dirname+'/build/'+engine.name()+'-lock.png'});
   assert.equal(await page.evaluate(()=>window.violation),undefined);
   if(engine===chromium) {
    await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active);
    await page.reload();
    await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector('#wDeviceTime');
    assert.equal(await page.inputValue('#wKind'),'timer');
    assert.equal(await page.evaluate(()=>window.violation),undefined);
    await page.context().setOffline(false);
   }
   assert.deepEqual(errors,[]);
  }finally{await browser.close()}
 }
})().catch(err=>{console.error(err);process.exitCode=1});
