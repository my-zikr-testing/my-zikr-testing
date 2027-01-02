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
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chromium'});
 const errors=[];
 try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await context.route('**/*',route=>{
  const url=route.request().url();
  if(url.startsWith(origin))return route.continue();
  if(url.startsWith('https://api.aladhan.com/v1/calendar/'))return route.fulfill({json:{code:200,data:[]}});
  if(url.startsWith('https://api.aladhan.com/v1/timings/'))return route.fulfill({json:{code:200,data:{timings}}});
  errors.push('Unexpected request: '+url);return route.abort();
 });
 const page=await context.newPage();
 page.on('console',msg=>{
  if(/content security policy/i.test(msg.text()))errors.push(msg.text().slice(0,160));
 });
 page.setDefaultTimeout(7500);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
 const find=s=>page.locator(s).first();
 const click=s=>find(s).click();
 const value=s=>find(s).textContent();
 const visible=s=>find(s).waitFor({state:'visible'});
 // Wait for the app's automatic scroll before interacting with a moving target.
 const settled=selector=>find(selector).evaluate(el=>new Promise(resolve=>{
  let last,frames=0;
  function check(){
   const top=el.getBoundingClientRect().top;
   frames=last===top?frames+1:0;last=top;
   if(frames>=4)resolve();else requestAnimationFrame(check);
  }
  requestAnimationFrame(check);
 }));
 const nav=async id=>{await click('.bottomTabs [data-page="'+id+'"]');await visible('#page-'+id)};
 const flat=async selector=>{
  const rows=page.locator(selector);
  assert(await rows.count()>0,selector);
  assert(await rows.evaluateAll(items=>items.every(el=>{
   const style=getComputedStyle(el);
   return style.backgroundColor==='rgba(0, 0, 0, 0)'&&style.boxShadow==='none'&&style.borderLeftWidth==='0px';
  })),selector+' should share the parent surface');
 };
 const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // Keep the initial frame for a layout comparison before the loader is released.
 await page.route(origin,route=>route.fulfill({contentType:'text/html',body:require('../tools/policy.cjs').inlinePolicy(html.replace(
  'fallback=setTimeout(revealStartup,120);','window.finishLoading=revealStartup;').replace(
  'requestAnimationFrame(revealStartup);','').replace(/script-src [^;]+;/,'script-src @scripts@;'))}));
 await page.goto(origin);
 const layout=()=>page.locator('#schedule,.tile,#azCommunity,.bottomTabs button').evaluateAll(nodes=>
  nodes.map(el=>[el.offsetTop,el.offsetLeft,el.offsetWidth,el.offsetHeight]));
 const skeleton=await layout();
 assert.equal(await find('#schedule').evaluate(el=>getComputedStyle(el,'::after').visibility),'visible');
 assert.equal(await find('#schedule').evaluate(el=>getComputedStyle(el).visibility),'hidden');
 await page.evaluate(()=>window.finishLoading());
 assert.deepEqual(await layout(),skeleton);
 await page.unroute(origin);
 // Each day starts on the first unread card. Browsing alone must never add an event.
 await page.goto(origin+'?azkar=morning');
 assert.equal(await value('#globalAzkarTotal'),'0');
 assert.equal(await value('#page-adhkar h2'),'Азкары');
 assert.equal(await page.locator('#page-adhkar .metrics,#page-adhkar #statsExpandPanel,#page-adhkar .sectionHead button').count(),0);
 assert.equal(await value('#daySettings>summary strong'),'Местоположение');
 assert.equal(await page.locator('#azHeader nav svg .gold').count(),4);
 const front='#adhkarItems .adhkarItem.is-current';
 assert.equal(await page.locator('.azkarInstallBanner,footer,#dashboard .verse,.readingDeck,.textPager').count(),0);
 assert.equal(await page.locator('[name=azkarLanguage]').count(),2);
 const verifyList=async(selector,n)=>{
  const items=page.locator(selector);
  assert.equal(await items.count(),n);
  assert(await items.evaluateAll(nodes=>nodes.every((node,i)=>{
   const bounds=node.getBoundingClientRect();
   const prev=nodes[i-1]?.getBoundingClientRect();
   if(!bounds.height||prev&&bounds.top<prev.bottom&&bounds.left<prev.right)return false;
   return [...node.querySelectorAll('.arabic,.adhkarTranslation,.adhkarTranslit,.desc')].every(el=>{
    const range=document.createRange();
    range.selectNodeContents(el);
    const text=range.getBoundingClientRect();
    return text.top>=bounds.top&&text.bottom<=bounds.bottom&&
     (getComputedStyle(el).overflowY==='visible'||el.scrollHeight<=el.clientHeight+1);
   });
  })));
  await noOverflow();
 };
 for(const width of [320,390,1440,390]){
  await page.setViewportSize({width,height:844});
  await verifyList('#adhkarItems .adhkarItem',16);
 }
 const checkSources=async()=>{
  const sources=await page.locator('#adhkarItems .adhkarSource').allTextContents();
  assert(sources.every(text=>!/azkar\.ru/i.test(text)&&text.replace('Источник:','').trim()));
  assert(sources.includes('Источник: сура Ан-Нас'));
 };
 const checkReadingOrder=async()=>assert(await page.locator('#adhkarItems .adhkarTranslit').evaluateAll(rows=>
  rows.length>0&&rows.every(row=>row.previousElementSibling.matches('.arabic')&&
   row.nextElementSibling.matches('.adhkarTranslation')&&getComputedStyle(row).fontWeight==='600'&&
   getComputedStyle(row).color===(document.documentElement.dataset.theme==='dark'?'rgb(255, 255, 255)':'rgb(0, 0, 0)')&&
   row.getBoundingClientRect().top-row.previousElementSibling.getBoundingClientRect().bottom>=19&&
   row.nextElementSibling.getBoundingClientRect().top-row.getBoundingClientRect().bottom>=15&&
   getComputedStyle(row.nextElementSibling).fontWeight==='400')));
 await checkReadingOrder();await checkSources();
 await page.locator('#adhkarItems article').last().scrollIntoViewIfNeeded();
 assert.equal(await value('#globalAzkarTotal'),'0');
 await page.emulateMedia({reducedMotion:'reduce'});
 await click(front+' [data-adhkar]');
 await visible('#adhkarItems article:first-child.done button:disabled');
 assert.equal(await value('#adhkarProgress'),'1 / 16 прочитано');
 await page.waitForFunction(()=>{
  const rect=document.querySelector('#adhkarItems article:nth-child(2).is-current')?.getBoundingClientRect();
  return rect&&rect.top>=0&&rect.top<innerHeight/2;
 });
 await click(front+' [data-adhkar]');
 assert.equal(await value(front+' .count'),'1 / 10');
 await page.reload();
 assert.equal(await value(front+' .count'),'1 / 10');
 await click('#eveningTab');await visible('#eveningTab.active');await checkReadingOrder();await checkSources();
 assert.equal(await page.locator('#adhkarItems article.done').count(),0);
 await click('#morningTab');
 assert.equal(await value(front+' .count'),'1 / 10');
 await nav('home');
 const z='#zikrList .zikrCard.is-current';
 for(const width of [320,390,1440,390]){
  await page.setViewportSize({width,height:844});
  await verifyList('#zikrList .zikrCard',6);
 }
 assert.equal(await page.locator('#zikrList .is-waiting .zikrPlus:disabled').count(),5);
 await click(z+' [data-edit]');await find('#editZikrTarget').fill('2');
 await click('#saveEditZikr');await settled(z);
 await click(z+' [data-repeat]');assert.equal(await value(z+' .count'),'1');await settled(z);
 await click(z+' [data-repeat]');
 await visible('#zikrList article:nth-child(2).is-current');
 assert(await find('#zikrList article:first-child .zikrPlus').isDisabled());
 await nav('dashboard');assert.equal(await value('#globalZikrTotal'),'2');await nav('home');
 await click('#filterTrigger');await click('[data-filter=active]');await visible(z+' [data-repeat]');
 await verifyList('#zikrList .zikrCard',5);
 await click('#filterTrigger');await click('[data-filter=done]');
 await verifyList('#zikrList .zikrCard.is-done',1);
 assert(await find('#zikrList .zikrPlus').isDisabled());
 await click('#addBtn');await find('#fName').fill('Личный азкар');
 await find('#fGroup').selectOption('morning');await find('#fTarget').fill('1');
 await click('#saveZikr');await nav('adhkar');await click('#adhkarItems [data-custom]');
 assert(await find('#adhkarItems article:last-child button').isDisabled());
 await nav('settings');
 for(const id of ['appearanceSettings','daySettings','feedbackSettings','automaticRemindersSettings','appDataSettings','installInstructionsSettings']){
  await click('#'+id+'>summary');
  if(id==='installInstructionsSettings'){
   for(const [button,steps,other] of [['guideAndroid','androidSteps','iosSteps'],['guideIOS','iosSteps','androidSteps']]){
    await click('#'+button);
    await visible('#'+steps);
    assert.equal(await page.locator('#'+steps+' li').count(),4);
    assert(!await find('#'+other).isVisible());
    assert.equal(await find('#'+button).getAttribute('aria-pressed'),'true');
   }
   await page.evaluate(()=>{
    window.__azkarEarlyInstallPrompt={prompt:async()=>{window.promptRequested=true},userChoice:Promise.resolve({outcome:'dismissed'})};
    window.__azkarRefreshInstallUI();
   });
   assert(!await find('#azkarInstallAction').isVisible());
   await click('#guideAndroid');await click('#azkarInstallAction');
   assert(await page.evaluate(()=>window.promptRequested));
   assert(!await find('#azkarInstallAction').isVisible());
   await visible('#androidSteps');
  }
  await visible('#'+id+'[open]>.mzpSettingsBody');await noOverflow();
  await visible('#page-settings h2');
  for(const panel of await page.locator('#'+id+' :is(.lookCard,.mzpPushPanel,.mzpSoundVolumeCard,.mzpDataPanel,.mzpSoundChoice)').all()){
   assert(await panel.evaluate(el=>{
    const style=getComputedStyle(el);
    return style.boxShadow==='none'&&style.borderLeftWidth==='0px'&&style.borderRadius==='0px';
   }),id+' should have no nested cards');
  }
  if(id==='feedbackSettings'){
   for(const selector of ['#soundEnabled','#vibrationEnabled']){
    const control=find(selector);
    assert.equal(await control.getAttribute('role'),'switch');
    const initial=await control.isChecked();
    await click(selector);assert.equal(await control.isChecked(),!initial);
    await click(selector);assert.equal(await control.isChecked(),initial);
   }
   await find('#soundVolume').fill('54');
   assert.equal(await find('#soundVolumeLabel').textContent(),'54%');
   await find('#soundVolume').press('ArrowRight');
   assert.equal(await value('#volumeDrop'),'55');
   assert.equal(await find('#soundVolume').getAttribute('aria-valuetext'),'55%');
  }
  if(id==='automaticRemindersSettings'){
   const button=find('#toggleReminders'),before=await button.getAttribute('aria-pressed');
   await click('#toggleReminders');assert.notEqual(await button.getAttribute('aria-pressed'),before);
   await click('#toggleReminders');assert.equal(await button.getAttribute('aria-pressed'),before);
  }
  if(id==='appearanceSettings'){
   assert.equal(await page.locator('#palette button').count(),8);
   await click('#palette button:nth-of-type(2)');
   assert.equal(await page.locator('html').getAttribute('data-accent'),'#00796d');
  }
  await click('#'+id+'>summary');
  assert(!await find('#'+id).evaluate(e=>e.open));
 }
 assert(await page.evaluate(()=>{
  const height=s=>document.querySelector(s).getBoundingClientRect().height;
  const delta=height('#personalCabinetSettings>summary')-height('#azkarLanguageSettings>summary');
  return delta>0&&delta<=16&&height('#personalCabinetSettings>summary .mzpSettingIcon')<=38;
 }));
 assert.equal(await value('#personalCabinetSettings>summary .mzpSettingCopy'),'Личный кабинет');
 await click('#appearanceSettings>summary');
 const rowSize=()=>find('#appearanceSettings>summary strong').evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
 const normalSize=await rowSize();
 assert.equal(await value('#interfaceFont span'),'Inter');
 const sampleOffset=()=>find('.typeSample').evaluate(el=>el.getBoundingClientRect().top+scrollY);
 await settled('#interfaceFont');
 const beforeMenu=await sampleOffset();
 await click('#interfaceFont');
 await visible('#fontList');
 assert.equal(await sampleOffset(),beforeMenu);
 assert(await find('#fontList').evaluate(el=>{
  const menu=el.getBoundingClientRect(),button=document.querySelector('#interfaceFont').getBoundingClientRect();
  return menu.width<=190&&Math.abs(menu.right-button.right)<2&&menu.top>=0&&menu.bottom<=innerHeight;
 }));
 assert(await find('#fontList').evaluate(el=>!el.closest('dialog')&&el.clientHeight<innerHeight/3&&el.scrollHeight>el.clientHeight));
 await page.keyboard.press('Escape');
 assert(!await find('#fontList').isVisible());
 await click('#interfaceFont');
 for(const family of ['inter','nunito','lora','rubik']){
  assert(await page.evaluate(async family=>(await document.fonts.load('600 16px '+family,'Азкары AZKAR')).length>=2,family),family);
 }
 await click('#fontList [value=lora]');
 assert(!await find('#fontList').isVisible());
 assert.equal(await find('#interfaceFont').getAttribute('aria-expanded'),'false');
 await find('#interfaceSize').press('End');
 await find('#interfaceDensity').press('End');
 await find('#interfaceRadius').press('Home');
 await click('#interfaceMotion');
 await click('#interfaceContrast');
 await page.reload();await nav('settings');
 assert(await page.evaluate(()=>document.documentElement.hasAttribute('data-high-contrast')));
 assert(await find('#appearanceSettings>summary strong').evaluate(el=>getComputedStyle(el).fontFamily.toLowerCase().includes('lora')));
 assert(Math.abs(await rowSize()-normalSize*1.2)<0.1);
 await click('#appearanceSettings>summary');
 assert(await find('#interfaceContrast').isChecked());
 await page.setViewportSize({width:320,height:667});await noOverflow();
 assert.equal(await find('#interfaceDensity').inputValue(),'2');
 assert.equal(await find('#interfaceRadius').inputValue(),'4');
 assert(await page.evaluate(()=>document.documentElement.hasAttribute('data-static')));
 await find('#interfaceSize').press('Home');
 for(let i=0;i<2;i++)await find('#interfaceSize').press('ArrowRight');
 assert.equal(await find('#interfaceSize').inputValue(),'100');
 await click('#interfaceMotion');
 await click('#interfaceContrast');
 assert(!await page.evaluate(()=>document.documentElement.hasAttribute('data-high-contrast')));
 await page.setViewportSize({width:390,height:844});
 await noOverflow();
 console.log('Classic lists, auto advance, partial counts, round order, filters, custom items and settings OK');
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
  const cells=await page.locator('.communityToday dl>div').evaluateAll(nodes=>nodes.map(el=>{
   const {left,right,top}=el.getBoundingClientRect();
   return {left,right,top,overflow:el.scrollWidth-el.clientWidth};
  }));
  assert.equal(cells.length,3);
  // Grid thirds are fractional at widths like 360px. Compare the rendered edges within one CSS pixel.
  assert(cells.every((cell,i)=>cell.overflow<=1&&cell.top===cells[0].top&&
   (!i||Math.abs(cell.left-cells[i-1].right)<1)), 'Horizontal daily totals at '+w+JSON.stringify(cells));
  assert(await page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   const brand=rect('#azBrand'),time=rect('#ramadanCountdown'),actions=rect('.azActions');
   return brand.right<time.left&&time.right<actions.left&&actions.right<=innerWidth-4;
  }),'Header at '+w);
 }
 assert(await find('#scheduleTimer').evaluate(el=>el.hidden));
 await click('#azChoose');await click('#azCities button');
 await visible('#times .selected');
 assert.deepEqual(await page.locator('#times b').allTextContents(),Object.values(timings));
 await click('#azOpenPrayer');await visible('#page-namaz');
 assert.equal(await page.locator('#page-namaz .prayerHero,#prayerCountdown').count(),0);
 assert.match(await value('#azRemaining'),/^\d{2}:\d{2}:\d{2}$/);
 assert.equal(await page.locator('#prayerGrid .next').count(),1);
 await visible('#scheduleTimer');
 assert(await page.evaluate(()=>document.querySelector('#scheduleRemaining').textContent===document.querySelector('#azRemaining').textContent&&
  document.querySelector('#scheduleNext').textContent===document.querySelector('#prayerGrid .next .prayerCardLabel').textContent));
 await flat('.prayerConfigStatus');
 const skies=await page.evaluate(()=>{
  const real=Date;
  return ['05:31','05:32','07:52','12:14','15:35','18:27','19:56','23:59'].map(time=>prayerSky(db.prayerTimes,new real('2026-12-26T'+time)));
 });
 assert.deepEqual(skies,['night','dawn','day','day','day','evening','night','night']);
 // The approved illustrations now use immutable same-origin files instead of data URLs.
 const hasPhoto=(selector,pseudo=null)=>find(selector).evaluate(async(el,pseudo)=>{
  const style=getComputedStyle(el,pseudo).backgroundImage;
  const match=style.match(/url\(["']?([^)"']*\/assets\/immutable\/[a-f0-9]{64}\.webp)["']?\)/);
  if(!match||new URL(match[1],location.href).origin!==location.origin)return false;
  const image=new Image();image.src=match[1];
  try{await image.decode();return image.naturalWidth>0&&image.naturalHeight>0}catch(_){return false}
 },pseudo);
 assert(await hasPhoto('.prayerScheduleCard','::before'));
 await click('#qiblaOpenButton');await visible('#qiblaCompass');
 for(const id of ['adhkar','home','namaz','settings','dashboard'])await nav(id);
 await click('[data-collection="evening"]');await visible('#eveningTab.active');
 await click('#morningTab');await visible('#morningTab.active');
 await click('#adhkarItems [data-adhkar]');
 await nav('dashboard');
 assert.equal(await value('#globalAzkarTotal'),'1');
 assert.equal(await value('#globalUsersTotal'),'1');
 assert.equal(await find('[data-collection="morning"] progress').evaluate(e=>e.value),1);

 assert(await hasPhoto('.communityToday'));
 assert.equal(await value('#azRead'),'1');
 assert.equal(await value('#azPeople'),'1');
 assert.equal(await find('#statsExpandPanel').isVisible(),false);
 await click('#statsExpandButton');await visible('#statsExpandPanel');
 assert.equal(await value('#totalHeading'),'За всё время');
 assert.equal(await find('#statsExpandButton').getAttribute('aria-expanded'),'true');
 assert.equal(await value('#communityTitle small'),'Все пользователи · Сегодня');
 await find('#statsExpandPanel').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
 assert.equal(await find('#statsExpandPanel').getAttribute('aria-hidden'),'false');
 await settled('#azCommunity');
 assert(await find('#azCommunity').evaluate(el=>{
  const bounds=el.getBoundingClientRect(),edge=document.querySelector('.bottomTabs').getBoundingClientRect().top;
  return Math.abs((bounds.top+bounds.bottom-edge)/2)<3;
 }),'Totals at the end of the page should be centered above navigation');
 assert.equal(await page.locator('#azCommunity progress,#communityWeek').count(),0);
 for(const row of ['.communityToday','#statsExpandPanel']){
  assert.deepEqual(await page.locator(row+' dt').allTextContents(),['Зикров','Азкаров','Участников']);
  assert(await page.locator(row+' dl>div').evaluateAll(cells=>new Set(cells.map(el=>el.offsetTop)).size===1));
 }
 await click('#statsExpandButton');
 await find('#statsExpandPanel').waitFor({state:'hidden'});
 assert.equal(await find('#statsExpandButton').getAttribute('aria-expanded'),'false');
 await click('#azStats');await visible('#statsExpandPanel');
 await nav('dashboard');await click('[data-collection="zikr"]');
 const repeat=find('#zikrList [data-repeat]');
 assert.equal(await repeat.innerText(),'Повторить');
 assert.equal(await repeat.locator('svg').count(),0);
 const id=await repeat.getAttribute('data-repeat');
 const count=()=>find('#zikrList [data-repeat="'+id+'"]').locator('xpath=ancestor::article').locator('.count').innerText();
 const before=Number(await count());
 await repeat.click();assert.equal(Number(await count()),before+1);
 await click('#addBtn');await find('#fName').fill('Личный зикр');await find('#fTarget').fill('12');
 await click('#saveZikr');await visible('#zikrList article:has-text("Личный зикр")');
 await page.reload();await visible('#times .selected');
 assert.equal(await value('#globalZikrTotal'),'1');
 await nav('home');assert.equal(Number(await count()),before+1);
 const theme=()=>page.locator('html').getAttribute('data-theme');
 const previous=await theme();await click('#themeQuickToggle');
 const changed=await theme();assert.notEqual(changed,previous);
 assert.equal(await find('#themeQuickToggle').getAttribute('aria-pressed'),String(changed==='light'));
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
 assert.equal(await page.locator('#adminPulse').count(),0);
 assert.equal(await find('#adminModuleNav').evaluate(el=>getComputedStyle(el).rowGap),'0px');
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
 await click('#azSettings');
 assert(await hasPhoto('#personalCabinetSettings>summary'));
 await click('#personalCabinetSettings>summary');
 assert(await hasPhoto('#personalCabinetSettings>summary'));
 assert.equal(await page.locator('#mzpCabinetAvatar').count(),0);
 assert.equal(await find('.periodDetails>summary').evaluate(e=>e.firstChild.textContent),'Вся статистика');
 await flat('#personalCabinetSettings .mzpCabinetGroup');
 assert(!await find('#mzpCabinetPeriods').isVisible());
 assert(!await find('.standProfiles form').isVisible());
 assert(await find('#personalCabinetSettings').evaluate(e=>e.offsetHeight<500));
 await click('.mzpCabinetAchievementsTab>summary');
 assert.equal(await page.locator('#mzpCabinetAchievements details').count(),4);
 assert.equal(await page.locator('.awardRow').count(),23);
 assert.equal(await page.locator('.awardRow.earned').count(),Number((await value('#mzpCabinetAchievementsCount')).split('/')[0]));
 assert(await page.locator('.awardRow.earned').count()>0);
 await click('#mzpCabinetAchievements summary');await visible('.awardRow');await noOverflow();
 const activeDays='#mzpCabinetAchievements details:nth-child(3)';
 await settled(activeDays);
 await find(activeDays+'>summary').press('Enter');
 await visible(activeDays+' .awardRow');
 await settled(activeDays);
 assert(await find(activeDays).evaluate(el=>{
  const bounds=el.getBoundingClientRect(),edge=document.querySelector('.bottomTabs').getBoundingClientRect().top;
  return bounds.bottom<edge&&Math.abs((bounds.top+bounds.bottom-edge)/2)<3;
 }),'Active days list should be centered above navigation');
 const openOffset=await page.evaluate(()=>scrollY);
 await click(activeDays+'>summary');
 await settled(activeDays);
 assert.equal(await page.evaluate(()=>scrollY),openOffset);
 await click('.mzpCabinetAchievementsTab>summary');
 await click('.periodDetails>summary');
 for(const n of [7,30,90,365]){
  await click('#mzpCabinetPeriods [data-days="'+n+'"]');
  assert.equal(await value('#mzpCabinetPeriodZikr'),'1');
  assert.equal(await value('#mzpCabinetPeriodDays'),'1');
  assert.equal(await page.locator('#activityPlot i').count(),Math.min(n,15));
 }
 const nickname='.standProfiles [name=nickname]',mail='.standProfiles [name=email]';
 const profileCount=()=>page.evaluate(()=>JSON.parse(localStorage.azkar_stand_v1).profiles.length);
 const accountTitle=()=>value('#personalCabinetSettings>summary strong');
 assert(!await find(nickname).isVisible());
 assert.equal(await page.locator('#personalCabinetSettings .profileList').count(),0);
 await click('.mzpCabinetProfile');
 await visible('#passwordSignIn');
 await find('#accountLoginEmail').fill('test@example.com');
 await find('#accountLoginPassword').fill('temporary');
 await page.emulateMedia({reducedMotion:'reduce'});
 await click('.profileModes button:last-child');
 assert.equal(await find(mail).inputValue(),'test@example.com');
 assert.equal(await find('#accountLoginPassword').inputValue(),'');
 assert.equal(await find('#standRegistration .authField').evaluate(el=>getComputedStyle(el,'::after').animationName),'none');
 await click('.profileModes button:first-child');
 assert.equal(await find('#accountLoginEmail').inputValue(),'test@example.com');
 await page.emulateMedia({reducedMotion:'no-preference'});
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  for(const mode of ['last','first']){
   await click('.profileModes button:'+mode+'-child');
   await noOverflow();
   assert(await find('.standAuth form:not([hidden])').evaluate(el=>
    el.scrollWidth<=el.clientWidth+1&&[...el.querySelectorAll('input')].every(i=>i.labels.length)));
   assert.equal(await page.locator('.standAuth input[autocomplete=one-time-code]').count(),0);
  }
  await click('#themeQuickToggle');
 }
 await click('.profileModes button:last-child');
 await find(nickname).fill('Тест');
 await find(mail).fill('test@example.com');
 await click('.standProfiles form button');
 await visible('.demoLetter');
 assert.equal(await value('#mzpCabinetGreeting'),'Мой профиль');
 await click('.demoLetter button:last-child');
 assert.equal(await find(nickname).inputValue(),'Тест');
 await click('#standRegistration .primary');
 await click('.demoLetter .primary');
 assert.equal(await value('.authSuccess'),'Профиль создан');
 assert.equal(await accountTitle(),'Личный кабинет');
 assert.equal(await value('#mzpCabinetGreeting'),'Тест');
 assert.equal(await profileCount(),1);
 await click('[data-logout]');
 assert(!await find(nickname).isVisible());
 await visible('#passwordSignIn');
 await find('#accountLoginEmail').fill('test@example.com');
 const pw=find('#accountLoginPassword');
 await pw.fill('wrong');
 await pw.press('Enter');
 await visible('#passwordSignIn [role=alert]');
 assert.equal(await pw.getAttribute('aria-invalid'),'true');
 assert(await pw.evaluate(el=>document.activeElement===el));
 assert.equal(await pw.inputValue(),'');
 await pw.fill('azkar-demo');
 assert.equal(await pw.getAttribute('aria-invalid'),null);
 await click('#passwordSignIn .passwordEye');
 assert.equal(await pw.getAttribute('type'),'text');
 await pw.press('Enter');
 assert.equal(await pw.inputValue(),'');
 assert.equal(await pw.getAttribute('type'),'password');
 assert.equal(await value('.authSuccess'),'Вход выполнен');
 assert.equal(await value('#mzpCabinetPeriodZikr'),'1');
 assert(!await page.evaluate(()=>JSON.stringify(localStorage).includes('azkar-demo')));
 await click('[data-logout]');
 await find('#accountLoginEmail').fill('test@example.com');
 await click('#accountMagicLink');await click('.demoLetter .primary');
 assert.equal(await value('#mzpCabinetGreeting'),'Тест');
 page.once('dialog',d=>d.dismiss());await click('[data-delete]');
 assert.equal(await value('#mzpCabinetGreeting'),'Тест');
 page.once('dialog',d=>d.accept());await click('[data-delete]');
 assert.equal(await value('#mzpCabinetGreeting'),'Мой профиль');
 assert.equal(await value('#mzpCabinetPeriodZikr'),'1');
 assert.equal(await profileCount(),1);
 // Simulate an existing multi-persona installation to check role and history isolation.
 await page.evaluate(()=>{
  const state=JSON.parse(localStorage.azkar_stand_v1);
  state.profiles.push({id:'user1',invite:'legacyuser01',initialName:'Новый профиль',created_at:new Date().toISOString()});
  localStorage.azkar_stand_v1=JSON.stringify(state);
  localStorage.azkar_stand_active_v1='user1';
 });
 await page.reload();
 await visible('#page-dashboard');await click('#azSettings');
 assert(!await find('#adminPanelCard').isVisible());
 assert.equal(await accountTitle(),'Личный кабинет');
 assert.equal(await page.locator('html').getAttribute('data-accent'),'#205ed7');
 await nav('home');await click('#zikrList [data-repeat]');await nav('dashboard');await click('#azStats');
 assert.equal(await value('#globalZikrTotal'),'2');
 assert.equal(await value('#globalUsersTotal'),'2');
 await click('#azSettings');await click('#personalCabinetSettings>summary');
 await visible('#mzpCabinetGreeting:text-is("Новый профиль")');
 assert.equal(await value('#mzpCabinetGreeting'),'Новый профиль');
 await page.evaluate(()=>localStorage.removeItem('azkar_stand_active_v1'));
 await page.reload();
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
 await installed.route('https://api.aladhan.com/v1/timings/**',route=>route.fulfill({json:{code:200,data:{timings}}}));
 const tomorrow=await installed.evaluate(()=>{
  const date=new Date();date.setDate(date.getDate()+1);return localPrayerDate(date);
 });
 await installed.route('https://api.aladhan.com/v1/calendar/**',route=>route.fulfill({json:{code:200,data:[
  {date:{gregorian:{date:tomorrow}},timings:{...timings,Fajr:'05:36'}}
 ]}}));
 await installed.click('#azChoose');await installed.locator('#azCities button').first().click();
 await installed.waitForFunction(()=>localStorage.azkar_prayer_calendar_v1?.includes('05:36'),null,{timeout:5000});
 // navigator.onLine can remain true on a disconnected Chromium target.
 // Require the same network-only resource to succeed before disconnection
 // and fail on both cold launches while cached pages and artwork still load.
 const networkProbe=()=>fetch('./release.json',{cache:'no-store'}).then(r=>r.status,()=>null);
 assert.equal(await installed.evaluate(networkProbe),200);
 await installed.close();
 await offline.setOffline(true);
 async function launch(){
  const app=await offline.newPage();
  app.on('pageerror',e=>errors.push(e.message));
  app.setDefaultTimeout(7500);
  const response=await app.goto(new URL(manifest.start_url,origin).href);
  assert(response.fromServiceWorker());
  await app.locator('#page-dashboard').waitFor({state:'visible'});
  assert.equal(await app.evaluate(networkProbe),null);
  return app;
 }
 const reader=await launch();
 assert(await reader.evaluate(async()=>{
  const manifest=await (await fetch('./manifest.webmanifest?icons=v1')).json();
  return (await Promise.all(manifest.icons.map(async icon=>(await fetch(icon.src)).ok))).every(Boolean);
 }));
 assert.equal(await reader.locator('#times b').first().textContent(),'05:32');
 await reader.click('[data-collection="morning"]');
 await reader.locator('#adhkarItems [data-adhkar]').first().click();
 await reader.click('.bottomTabs [data-page="home"]');
 await reader.locator('#zikrList [data-repeat]').first().click();
 await reader.close();
 const reopened=await launch();
 assert.equal(await reopened.textContent('#azZikr'),'1');
 assert.equal(await reopened.textContent('#azRead'),'1');
 await reopened.click('#azSettings');await reopened.locator('#page-settings').waitFor({state:'visible'});
 await reopened.clock.setFixedTime(new Date(tomorrow.split('-').reverse().join('-')+'T10:00:00'));
 await reopened.evaluate(()=>refreshVisibleData());
 await reopened.click('.bottomTabs [data-page="namaz"]');
 assert.equal(await reopened.textContent('#prayerDateLabel'),tomorrow);
 assert.equal(await reopened.locator('.prayerCardTime').first().textContent(),'05:36');
 // The clock skips sunrise and switches prayers at the exact boundary, even offline.
 const datePrefix=tomorrow.split('-').reverse().join('-')+'T';
 for(const [clock,prayer,remaining] of [['05:36:00','Зухр','06:38:00'],['12:13:59','Зухр','00:00:01'],['12:14:00','Аср','03:21:00']]){
  await reopened.clock.setFixedTime(new Date(datePrefix+clock));
  await reopened.evaluate(()=>updatePrayerCountdown());
  assert.equal(await reopened.textContent('#scheduleNext'),prayer);
  assert.equal(await reopened.textContent('#scheduleRemaining'),remaining);
  assert.equal(await reopened.textContent('#azRemaining'),remaining);
 }
 await reopened.evaluate(()=>{db.prayerDate='01-01-2000';db.method=999;refreshVisibleData();renderPrayer()});
 assert.equal(await reopened.locator('.prayerCardTime').count(),0);
 assert(await reopened.locator('#scheduleTimer').isHidden());
 assert.deepEqual(errors,[]);
 console.log('Offline PWA startup OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
