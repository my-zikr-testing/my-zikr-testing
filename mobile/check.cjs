const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{
   for(const [width,colorScheme] of [[320,'light'],[390,'dark']]){
    const page=await browser.newPage({viewport:{width,height:800},colorScheme});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.addInitScript(()=>{
     window.AzkarWidgets={canPin:()=>true,pin:k=>(window.pinned=k,true),sync:s=>window.payload=JSON.parse(s)};
     document.addEventListener('securitypolicyviolation',e=>{window.violation=e.violatedDirective});
    });
    await page.goto('http://127.0.0.1:8081/?page=settings');
    await page.locator('#widgetSettings summary').click({timeout:5000});
    await page.context().setOffline(true);
    for(const id of Object.keys(require('./catalog.json'))){
     await page.selectOption('#wKind',id);
     await page.click('#wHome');
     await page.click('#wPin');
     assert.equal(await page.evaluate(()=>window.pinned),id);
     await page.click('#wLock');
     assert(await page.isHidden('#wPin'));
     assert(await page.locator('#widgetStudio').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    }
    await page.fill('#wPage','222');
    await page.click('#wSave');
    assert.equal(await page.textContent('#wValue'),'Открыть');
    await page.check('#wReveal');
    assert.equal(await page.textContent('#wValue'),'222 / 604');
    await page.context().setOffline(false);
    await page.reload();
    await page.waitForFunction(()=>window.payload);
    assert.equal(await page.evaluate(()=>window.payload.counts.reading.value),222);
    for(const [id,target] of Object.entries({prayer:'namaz',timer:'namaz',morning:'adhkar',evening:'adhkar',zikr:'home',verse:'home',reading:'settings'})){
     await page.evaluate(k=>window.openAzkarWidget(k),id);
     assert.equal(await page.evaluate(()=>document.documentElement.dataset.currentPage),target);
    }
    assert.equal(await page.evaluate(()=>window.violation),undefined);
    assert.deepEqual(errors,[]);
    await page.close();
   }
  }finally{await browser.close()}
 }
})().catch(err=>{console.error(err);process.exitCode=1});
