const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin=process.env.AZKAR_TEST_ORIGIN||'http://localhost:8080/';
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
 await context.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const click=s=>page.locator(s).first().click();
 const fit=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
 await page.goto(origin+'?azkar=morning');await page.locator('#startupLoader').waitFor({state:'detached'});
 await click('#adhkarItems .is-current [data-adhkar]');
 await click('.bottomTabs [data-page="home"]');await click('#zikrList [data-repeat]');
 await click('.bottomTabs [data-page="dashboard"]');await click('#statsExpandButton');
 assert.equal(await page.locator('.weekBars button').count(),7);
 assert.equal(await page.locator('#myZikrTotal').textContent(),'1');assert.equal(await page.locator('#myAzkarTotal').textContent(),'1');
 await click('.weekBars button:last-child');assert.equal(await page.locator('.weekBars button:last-child').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('.weekBars button:last-child i').evaluate(el=>el.style.getPropertyValue('--zikr-share')),'50%');
 if(process.env.SCREENSHOT_DIR)await page.locator('#communityWeek').screenshot({path:process.env.SCREENSHOT_DIR+'/community.png'});
 await click('#azSettings');
 const sections=await page.locator('.settingsGrid>details:not([hidden])').evaluateAll(nodes=>nodes.map(x=>x.id));
 assert(sections.includes('personalCabinetSettings'));
 for(const mode of ['light','dark']){
  const current=await page.locator('html').getAttribute('data-theme');if(current!==mode)await click('#themeQuickToggle');
  for(const width of [320,390,430,768,1440]){
   await page.setViewportSize({width,height:844});
   for(const id of sections){
    const root=page.locator('#'+id);if(!await root.isVisible())continue;
    await root.locator(':scope>summary').focus();await page.keyboard.press('Enter');
    if(id==='installInstructionsSettings')await click('#azkarInstallGuide');
    await page.waitForFunction(id=>document.getElementById(id).open,id);assert(await fit(),mode+' '+width+' '+id);
    if(id==='personalCabinetSettings'){
     for(const days of [7,30,90,365]){
      await click('#mzpCabinetPeriods [data-days="'+days+'"]');
      assert.equal(await page.locator('#mzpCabinetPeriodZikr').textContent(),'1');
      assert.equal(await page.locator('#mzpCabinetPeriodAzkar').textContent(),'1');
      assert.equal(await page.locator('#activityPlot i:not(.empty)').evaluate(el=>el.style.getPropertyValue('--zikr-share')),'50%');
      assert(await page.locator('#activityPlot').evaluate(el=>{const b=el.getBoundingClientRect();return [...el.children].every(x=>{const r=x.getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1})}), 'chart clipping '+width+' '+days);
     }
     if(width===390&&process.env.SCREENSHOT_DIR){await page.locator('.mzpCabinetGroup[aria-label="Статистика"]').screenshot({path:process.env.SCREENSHOT_DIR+'/cabinet-'+mode+'.png'});}
    }
    await root.locator(':scope>summary').focus();await page.keyboard.press('Enter');
    await page.waitForFunction(id=>!document.getElementById(id).open,id);
   }
  }
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 await click('#appearanceSettings>summary');assert.equal(await page.locator('#appearanceSettings .mzpSettingsBody').evaluate(e=>e.getAnimations().length),0);
 assert.deepEqual(errors,[]);
 console.log('Settings: '+sections.length+' sections × 5 widths × 2 themes; chart series, account periods and reduced motion OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
