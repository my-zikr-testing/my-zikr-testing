const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const origin=process.env.AZKAR_TEST_ORIGIN||'http://127.0.0.1:8092/';
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 const errors=[];
 try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'?azkar=morning');await page.locator('#startupLoader').waitFor({state:'detached'});await page.evaluate(()=>document.fonts.ready);
 const checked=async(id,value)=>assert.equal(await page.locator(id).getAttribute('aria-pressed'),String(value));
 const progress=async(id,value)=>assert.equal(await page.locator(id).evaluate(x=>x.value),value);
 const verify=async()=>{
  assert.equal(await page.locator('#adhkarItems .adhkarItem').count(),16);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert(await page.locator('#adhkarItems .arabic').evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1)));
 };
 for(const width of [320,375,390,430,768,1440]){await page.setViewportSize({width,height:844});await verify();}
 await page.setViewportSize({width:390,height:844});
 await checked('#morningTab',true);await progress('#morningReadingProgress',0);await progress('#eveningReadingProgress',0);
 if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/morning.png'});
 await page.locator('#eveningTab').tap();await checked('#eveningTab',true);await checked('#morningTab',false);await verify();await page.waitForTimeout(210);
 if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/evening.png'});
 await page.locator('#morningTab').focus();await page.keyboard.press('Enter');await checked('#morningTab',true);await progress('#morningReadingProgress',0);await progress('#eveningReadingProgress',0);
 await page.locator('.adhkarWisdom summary').click();assert.equal(await page.locator('.adhkarWisdom').evaluate(el=>el.open),true);assert(await page.locator('.adhkarWisdom .dailyAyahText').isVisible());await page.locator('.adhkarWisdom summary').click();
 await page.emulateMedia({reducedMotion:'reduce'});await page.locator('#eveningTab').tap();assert.equal(await page.locator('#adhkarItems').evaluate(el=>el.getAnimations().length),0);
 await page.locator('#morningTab').tap();await page.locator('#adhkarItems .is-current [data-adhkar]').click();await progress('#morningReadingProgress',1);await progress('#eveningReadingProgress',0);
 await page.reload();await progress('#morningReadingProgress',1);await page.locator('#eveningTab').tap();await progress('#eveningReadingProgress',0);await page.locator('#morningTab').tap();await progress('#morningReadingProgress',1);
 await page.locator('#themeQuickToggle').click();await page.evaluate(()=>scrollTo(0,0));await verify();
 if(process.env.SCREENSHOT_DIR){await page.screenshot({path:process.env.SCREENSHOT_DIR+'/dark-morning.png'});await page.locator('#eveningTab').tap();await page.screenshot({path:process.env.SCREENSHOT_DIR+'/dark-evening.png'});}
 await checked('#eveningTab',!!process.env.SCREENSHOT_DIR);assert.deepEqual(errors,[]);
 console.log('Six viewport sizes; touch, keyboard, reduced motion, period-specific progress, reload, dark mode and quote OK');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
