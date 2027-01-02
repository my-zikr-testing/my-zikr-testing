const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const base='http://127.0.0.1:8081/';
const open=base+'?page=settings&widgets=morning';
const previews=__dirname+'/previews/';
fs.mkdirSync(previews,{recursive:true});
const manifest=JSON.parse(fs.readFileSync(__dirname+'/build/manifest.webmanifest'));
const kinds=Object.keys(require('../mobile/catalog.json'));
const root=fs.readFileSync(__dirname+'/build/index.html','utf8');
assert.doesNotMatch(root,/azkartest:\/\/|wNative|AZKAR-test\.zip|\.apk\b|AZKAR_ARTIFACT|настроить в AZKAR Тест/i);

async function check(browser,width,apple){
 const options={viewport:{width,height:760},colorScheme:apple?'light':'dark'};
 const page=await browser.newPage(options);
 const errors=[];
 page.on('pageerror',err=>errors.push(String(err)));
 page.setDefaultTimeout(7500);
 await page.addInitScript(isApple=>{
  Object.defineProperty(navigator,'userAgent',{value:isApple?'iPhone':'Android'});
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}});
  document.addEventListener('securitypolicyviolation',e=>window.violation=e.violatedDirective);
 },apple);
 const shown=async selector=>assert(await page.isVisible(selector),selector+' should be visible');
 const hidden=async selector=>assert(await page.isHidden(selector),selector+' should be hidden');
 async function layout(){
  const stats=await page.locator('#widgetStudio').evaluate(e=>({
   width:e.clientWidth,scroll:e.scrollWidth,buttons:[...e.querySelectorAll('button')].filter(el=>el.getClientRects().length&&el.clientHeight<40).map(b=>b.id)
  }));
  assert(stats.width>0&&stats.scroll<=stats.width+1,JSON.stringify(stats));
  assert.deepEqual(stats.buttons,[]);
  assert.equal(await page.evaluate(()=>window.violation),undefined);
 }
 await page.goto(open);
 await page.waitForSelector('#wSample .wFace');
 await shown('#wPin');await hidden('#wRemove');await hidden('#wMore');await hidden('#wLooks');
 await layout();
 await page.click('#wStyle');
 await page.selectOption('#wArt','moon');
 await page.selectOption('#wTheme','dark');
 await page.click('#wPin');
 await page.waitForSelector('#wList [data-kind=morning]');
 assert.equal(await page.getAttribute('#wList .wFace','data-art'),'moon');
 await page.goto(base);
 await page.waitForSelector('#wList .wFace.night');
 assert.equal(await page.locator('#wList .wFace').count(),1);
 assert.equal(await page.locator('#wList .wFace').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
 assert.equal(await page.locator('#wList .wFace').evaluate(el=>getComputedStyle(el,':before').backgroundImage.includes('.webp')),true);
 await page.click('#wList [data-kind=morning]');
 assert.equal(await page.getAttribute('html','data-current-page'),'adhkar');
 await page.goto(open);
 await shown('#wRemove');
 await page.selectOption('#wKind','reading');
 await page.fill('#wPage','42');
 await page.click('#wPin');
 await page.waitForSelector('#wList [data-kind=reading]');
 assert.equal(await page.locator('#wList .wFace').count(),2);
 assert.match(await page.textContent('#wList [data-kind=reading]'),/42 из 604/);
 await page.click('#wEdit');
 await page.click('#wRemove');
 await hidden('#wRemove');
 await page.selectOption('#wKind','prayer');
 assert.equal(await page.textContent('#wPin'),'Выбрать город');
 await page.click('#wPin');await shown('#azPlaces');
 await page.keyboard.press('Escape');
 await page.selectOption('#wKind','reading');
 await page.click('#wPhone');
 await shown('#wPrepare');await hidden('#wCards');await hidden('#wExtra');await layout();
 const before=page.url();
 await page.click('#wPrepare');
 assert.equal(page.url(),base+'?openWidget=reading');
 assert.equal(await page.title(),'Чтение Корана');
 await shown('#wLink');
 assert.equal(await page.textContent('#wOS'),apple?'На iPhone':'На Android');
 await page.click('#wLink');
 assert.equal(await page.evaluate(()=>window.copied),base+'?openWidget=reading');
 if(!apple){
  await hidden('#wMore');
  await page.selectOption('#wKind','dashboard');
  assert.equal(page.url(),before);
  await page.evaluate(()=>{
   const e=new Event('beforeinstallprompt',{cancelable:true});
   e.prompt=async()=>{window.installRequested=true};
   e.userChoice=Promise.resolve({outcome:'accepted'});
   window.dispatchEvent(e);
  });
  await page.click('#wInstall');
  assert(await page.evaluate(()=>window.installRequested));
  await page.selectOption('#wKind','reading');
  await page.click('#wPrepare');
  await page.click('#wChangeOS');
 }
 await page.click('#wMore');
 assert.equal(page.url(),before);
 await page.click('#wCopy');
 await page.waitForSelector('#wHow');
 assert((await page.evaluate(()=>window.copied)).includes('"image":"/9j/'));
 await page.selectOption('#wPlace','lock');
 await shown('#wPrivacy');
 await page.click('#wCopy');
 await page.waitForSelector('#wHow');
 const script=await page.evaluate(()=>window.copied);
 assert(script.includes('"count":null'));
 assert(!script.includes('"value":42'));
 await layout();
 await page.click('#wInside');
 assert.equal(page.url(),before);
 await page.selectOption('#wKind','morning');
 await page.click('#wRemove');
 await page.goto(base);
 await hidden('#wShelf');
 await page.evaluate(()=>Object.defineProperty(navigator,'standalone',{value:true}));
 await page.evaluate(()=>{navigate('settings');settingsScreens.open(document.getElementById('widgetSettings'))});
 await page.click('#wPhone');
 await hidden('#wPrepare');await shown('#wLink');
 await page.click('#wLink');
 assert.equal(await page.evaluate(()=>window.copied),base+'?openWidget=morning');
 assert.equal(page.url(),base);
 assert.deepEqual(errors,[]);
 for(const id of kinds){
  await page.goto(base+'?openWidget='+id);
  const target={prayer:'namaz',timer:'namaz',morning:'adhkar',evening:'adhkar',zikr:'home',verse:'home',reading:'settings'}[id];
  assert.equal(await page.getAttribute('html','data-current-page'),target,id);
  if(id==='reading')assert.equal(await page.inputValue('#wPage'),'42');
  assert.equal(await page.evaluate(()=>window.violation),undefined);
 }
 if(!apple){
  await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active);
  await page.reload();
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  await page.context().setOffline(true);
  for(const item of manifest.shortcuts){
   await page.goto(new URL(item.url,base).href);
   assert.notEqual(await page.getAttribute('html','data-current-page'),'dashboard');
  }
  await page.context().setOffline(false);
 }
 assert.deepEqual(errors,[]);
 await page.close();
 const preview=await browser.newPage(options);
 await preview.addInitScript(isApple=>Object.defineProperty(navigator,'userAgent',{value:isApple?'iPhone':'Android'}),apple);
 await preview.goto(open);
 for(const mode of ['azkar','phone']){
  if(mode==='phone'){
   await preview.click('#wPhone');
   await preview.click('#wPrepare');
  }
  await preview.locator('#widgetStudio').scrollIntoViewIfNeeded();
  await preview.waitForTimeout(300);
  await preview.screenshot({path:previews+width+'-'+mode+'.png'});
 }
 await preview.click('#wInside');
 await preview.click('#wPin');
 await preview.waitForSelector('#wList [data-kind=morning]');
 await preview.waitForFunction(()=>document.fonts.status==='loaded');
 await preview.screenshot({path:previews+width+'-dashboard.png'});
 await preview.close();
}
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{await check(browser,engine===chromium?320:390,engine===webkit)}
  finally{await browser.close()}
  console.log(engine.name(),'passed');
 }
})().catch(err=>{console.error(err);process.exitCode=1});
