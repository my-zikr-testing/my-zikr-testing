const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const origin=process.env.AZKAR_TEST_ORIGIN||'http://localhost:8080/';
const timings={Fajr:'05:32',Sunrise:'07:52',Dhuhr:'12:14',Asr:'15:35',Maghrib:'18:27',Isha:'19:56'};
(async()=>{
 for(const args of [['tools/build.mjs','--check'],['.github/scripts/validate-update-contract.mjs'],['--check','sw.js']])
  execFileSync(process.execPath,args,{stdio:'inherit'});
 const html=fs.readFileSync('index.html','utf8');
 assert(!html.includes('.supabase.co')&&!html.includes('sb_publishable_'));
 assert(html.includes("connect-src 'self' https://api.aladhan.com;"));
 const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
 for(const icon of manifest.icons)assert(fs.existsSync(icon.src),icon.src);
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 const errors=[];
 try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await context.route('**/*',route=>{
  const url=route.request().url();
  if(url.startsWith(origin))return route.continue();
  if(url.startsWith('https://api.aladhan.com/v1/timings/'))return route.fulfill({json:{code:200,data:{timings}}});
  errors.push('Unexpected request: '+url);return route.abort();
 });
 const page=await context.newPage();
 page.setDefaultTimeout(7500);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
 const find=s=>page.locator(s).first();
 const click=s=>find(s).click();
 const value=s=>find(s).textContent();
 const visible=s=>find(s).waitFor({state:'visible'});
 const nav=async id=>{await click('.bottomTabs [data-page="'+id+'"]');await visible('#page-'+id)};
 const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // Each day starts on the first unread card. Browsing alone must never add an event.
 await page.goto(origin+'?azkar=morning');
 assert.equal(await value('#azRead'),'0');
 const front='#adhkarItems .paper:not(.departing)';
 const pos=async deck=>(await value(deck+' .pageNumber span')).split(' / ')[0];
 const touch=await context.newCDPSession(page);
 async function swipe(selector,sign){
  const box=await find(selector+' .paper:not(.departing) .paperText').boundingBox();
  const y=box.y+box.height/2;
  for(let n=0;n<=8;n++){
   const x=box.x+box.width*(.5+sign*(n-4)*.078);
   await touch.send('Input.dispatchTouchEvent',{type:n?'touchMove':'touchStart',touchPoints:[{x,y}]});
  }
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(sel=>!document.querySelector(sel+' .departing'),selector);
 }
 assert.equal(await page.locator('.azkarInstallBanner,footer,#dashboard .verse').count(),0);
 assert.equal(await page.locator('[name=azkarLanguage]').count(),2);
 await visible(front+' .moreText');
 await click(front+' .moreText');
 await page.waitForFunction(()=>document.querySelector('#adhkarItems .paperText').scrollLeft>0);
 await click(front+' .previousText');
 assert.equal(await find(front+' .paperText').evaluate(e=>e.scrollLeft),0);
 await swipe('#adhkarItems',-1);
 assert.equal(await pos('#adhkarItems'),'2');
 await visible('#page-adhkar.active');
 await swipe('#adhkarItems',1);
 assert.equal(await pos('#adhkarItems'),'1');
 assert.equal(await value('#azRead'),'0');
 await click(front+' [data-adhkar]');
 await visible('#adhkarItems .departing');
 assert.equal(await pos('#adhkarItems'),'2');
 await click(front+' [data-adhkar]');
 assert.equal(await pos('#adhkarItems'),'2');
 assert.equal(await value(front+' .count'),'1');
 await click('#adhkarItems .pageNumber');
 await click('.cardPicker button.picked');
 await page.reload();
 assert.equal(await pos('#adhkarItems'),'2');
 assert.equal(await value(front+' .count'),'1');
 await click('#eveningTab');assert.equal(await pos('#adhkarItems'),'1');
 await nav('home');
 const z='#zikrList .paper:not(.departing)';
 await swipe('#zikrList',-1);assert.equal(await pos('#zikrList'),'2');
 await click(z+' .resumeDeck');assert.equal(await pos('#zikrList'),'1');
 await click(z+' [data-edit]');await find('#editZikrTarget').fill('2');
 await click('#saveEditZikr');
 await click(z+' [data-repeat]');assert.equal(await pos('#zikrList'),'1');
 await click(z+' [data-repeat]');assert.equal(await pos('#zikrList'),'2');
 await nav('dashboard');assert.equal(await value('#azZikr'),'2');await nav('home');
 await page.emulateMedia({reducedMotion:'reduce'});
 await click('#zikrList [data-turn="-1"]');
 assert(!await find('#zikrList .departing').isVisible());
 assert(await find(z+' .readButton').isDisabled());
 await click('#filterTrigger');await click('[data-filter=active]');await visible(z+' [data-repeat]');
 await click('#filterTrigger');await click('[data-filter=done]');assert(await find(z+' .readButton').isDisabled());
 await nav('settings');
 for(const id of ['appearanceSettings','daySettings','feedbackSettings','automaticRemindersSettings','appDataSettings','installInstructionsSettings']){
  await click('#'+id+'>summary');
  if(id==='installInstructionsSettings')await click('#azkarInstallGuide');
  await visible('#'+id+'[open]>.mzpSettingsBody');await noOverflow();
  await visible('#page-settings h2');
  if(id==='appearanceSettings'){
   assert.equal(await page.locator('#palette button').count(),6);
   await click('#palette button:nth-of-type(3)');
   assert.equal(await page.locator('html').getAttribute('data-accent'),'#00796d');
  }
  await click('#'+id+'>summary');
  assert(!await find('#'+id).evaluate(e=>e.open));
 }
 await noOverflow();
 console.log('Touch swipes, auto advance, partial counts, round order, filters, motion and settings screens OK');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(()=>localStorage.clear());
 await page.goto(origin);
 await visible('#page-dashboard');
 assert.equal(await page.locator('#ramadanCountdown').count(),1);
 await visible('#azHeader .azIdentity #ramadanCountdownValue');
 assert.match(await value('#ramadanCountdownValue'),/^(?:[0-9]+ д [0-9]+ ч [0-9]+ мин|Рамадан Мубарак)$/);
 for(const w of [320,360,375,390,430,768,900,981,1024,1181,1440,390]){
  await page.setViewportSize({width:w,height:844});
  await noOverflow();
  assert.equal(await page.locator('#dashboard .tile:visible').count(),3);
  assert(await page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   const brand=rect('#azBrand'),time=rect('#ramadanCountdown'),actions=rect('.azActions');
   return brand.right<time.left&&time.right<actions.left&&actions.right<=innerWidth-4;
  }),'Header at '+w);
 }
 await click('#azChoose');await click('#azCities button');
 await visible('#times .selected');
 assert.deepEqual(await page.locator('#times b').allTextContents(),Object.values(timings));
 await click('#azOpenPrayer');await visible('#page-namaz');
 await click('#qiblaOpenButton');await visible('#qiblaCompass');
 for(const id of ['adhkar','home','namaz','settings','dashboard'])await nav(id);
 await click('[data-collection="evening"]');await visible('#eveningTab.active');
 await click('#morningTab');await visible('#morningTab.active');
 await click('#adhkarItems [data-adhkar]');
 await nav('dashboard');
 assert.equal(await value('#azRead'),'1');
 assert.equal(await value('#azPeople'),'1');
 assert.equal(await find('[data-collection="morning"] progress').evaluate(e=>e.value),1);
 await click('#weekLink');await visible('#statsExpandPanel.open');
 await click('.weekBars button');
 assert.equal(await find('.weekBars button').getAttribute('aria-pressed'),'true');
 assert.equal(await value('#myAzkarTotal'),'1');
 assert.equal(await value('#globalAzkarTotal'),'1');
 await click('#statsExpandButton');
 assert.equal(await find('#statsExpandButton').getAttribute('aria-expanded'),'false');
 await nav('dashboard');await click('[data-collection="zikr"]');
 const repeat=find('#zikrList [data-repeat]');
 assert.equal(await repeat.innerText(),'Нажать');
 assert.equal(await repeat.locator('svg').count(),0);
 const id=await repeat.getAttribute('data-repeat');
 const count=()=>find('#zikrList [data-repeat="'+id+'"]').locator('xpath=ancestor::article').locator('.count').innerText();
 const before=Number(await count());
 await repeat.click();assert.equal(Number(await count()),before+1);
 await click('#addBtn');await find('#fName').fill('Личный зикр');await find('#fTarget').fill('12');
 await click('#saveZikr');await visible('#zikrList article:has-text("Личный зикр")');
 await page.reload();await visible('#times .selected');
 assert.equal(await value('#azZikr'),'1');
 await nav('home');assert.equal(Number(await count()),before+1);
 const theme=()=>page.locator('html').getAttribute('data-theme');
 const previous=await theme();await click('#themeQuickToggle');
 const changed=await theme();assert.notEqual(changed,previous);
 await page.reload();assert.equal(await theme(),changed);
 console.log('Navigation, schedule, reading, personal counter, persistence, theme and totals OK');
 await click('#azSettings');await click('#azkarLanguageSettings>summary');
 await find('input[name="azkarLanguage"][value=en]').evaluate(e=>e.click());
 await nav('dashboard');assert.equal(await value('.heading h2'),'My day');
 assert.match(await value('#ramadanCountdownLabel'),/^(Until Ramadan|Blessed month)$/);
 await noOverflow();await click('#azSettings');
 await find('input[name="azkarLanguage"][value=ru]').evaluate(e=>e.click());
 await click('#supportCard>summary');await click('#supportOpen');
 await find('#supportMessage').fill('Проверка тестовой панели');await click('#supportSubmit');
 assert.match(await value('#supportFormStatus'),/№1/);
 const admin=async name=>{
  await click('[data-admin-view="'+name+'"]');
  await visible('[data-admin-panel="'+name+'"]');
  assert(!await find('#adminModuleNav').isVisible());
 };
 const back=()=>click('#adminFullscreenBack');
 await click('#supportCard>summary');
 await click('#adminPanelCard>summary');
 for(const name of ['overview','statistics','users','support','team','content','notifications','app-settings','ads','audit','access']){
  console.log('Admin:',name);
  await admin(name);
  if(name==='support'){
   await click('button[data-support-status="resolved"]');await visible('[data-support-status="new"]');
  }else if(name==='app-settings'){
   for(const expected of [false,true]){
    await click('#adminRuntimeNamaz');await click('#adminRuntimeSave');
    assert.equal(await find('.bottomTabs [data-page="namaz"]').evaluate(e=>!e.hidden),expected);
   }
  }else if(name==='content'){
   await click('#adminNewContentButton');
   for(const [key,text] of [['Name','Проверка каталога'],['Arabic','الله'],['Translation','Аллах']])await find('#adminContent'+key).fill(text);
   await click('#adminSaveContentButton');
   await visible('#adminContentList :text("Проверка каталога")');
  }else if(name==='ads'){
   await find('#adminAdTitle').fill('Тестовая кампания');await find('#adminAdTarget').fill('https://example.com');
   await find('#adminAdActive').check();await click('#adminAdSave');await visible('#adminAdsList article');
  }else if(name==='audit')assert(Number(await value('#adminAuditTotal'))>=4);
  await back();
 }
 await back();await nav('dashboard');await visible('#publicAdsHome .publicAdCard');
 assert.equal(await find('[data-collection="morning"] progress').evaluate(e=>e.max),17);
 await click('#azSettings');await click('#personalCabinetSettings>summary');
 for(const n of [7,30,90,365]){
  await click('#mzpCabinetPeriods [data-days="'+n+'"]');
  assert.equal(await value('#mzpCabinetPeriodZikr'),'1');
  assert.equal(await value('#mzpCabinetPeriodDays'),'1');
  assert.equal(await page.locator('#activityPlot i').count(),Math.min(n,15));
 }
 await find('#mzpCabinetName').fill('Тест');await click('#mzpCabinetNameSave');
 await click('.profileModes button:last-child');
 await find('.standProfiles form input').fill('Новый профиль');
 await Promise.all([page.waitForNavigation(),click('.standProfiles form button')]);
 await visible('#page-dashboard');await click('#azSettings');
 assert(!await find('#adminPanelCard').isVisible());
 assert.equal(await value('#personalCabinetSettings>summary strong'),'Новый профиль');
 assert.equal(await page.locator('html').getAttribute('data-accent'),'#205ed7');
 await nav('home');await click('#zikrList [data-repeat]');await nav('dashboard');await click('#azStats');
 assert.equal(await value('#globalZikrTotal'),'2');assert.equal(await value('#myZikrTotal'),'1');
 assert.equal(await value('#globalUsersTotal'),'2');
 await click('#azSettings');await click('#personalCabinetSettings>summary');
 await Promise.all([page.waitForNavigation(),click('.profileList [data-profile=owner]')]);
 await click('#azSettings');await click('#adminPanelCard>summary');await admin('access');
 await find('#adminMemberEmail').fill('user1@azkar.test');await find('#adminMemberRole').selectOption('editor');
 await click('#adminAddMemberButton');await back();await admin('team');await visible('[data-admin-revoke="user1"]');
 await page.goto(origin+'?azkar=evening');await visible('#eveningTab.active');
 await page.goto(origin+'?page=namaz');await visible('#page-namaz');
 console.log('All 11 admin modules, settings, ads, catalog, support, audit, local profiles, roles, deep links OK');
 assert.deepEqual(errors,[]);
 await context.close();
 // Fresh installation: the real worker must boot from cache without a network.
 const offline=await browser.newContext();
 const installed=await offline.newPage();
 installed.on('pageerror',e=>errors.push(e.message));
 await installed.goto(origin);
 await installed.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:15000});
 await offline.setOffline(true);
 await installed.reload();await installed.locator('#page-dashboard').waitFor({state:'visible'});
 await installed.locator('#azSettings').click();
 await installed.locator('#page-settings').waitFor({state:'visible'});
 assert.deepEqual(errors,[]);
 console.log('Offline PWA startup OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
