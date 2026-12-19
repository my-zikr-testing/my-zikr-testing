const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const html=fs.readFileSync('index.html','utf8');
 const release=JSON.parse(fs.readFileSync('release.json','utf8'));
 assert(html.includes("const APP_VERSION='"+release.version+"'"));
 assert(!html.includes('npuzokbkpkabsccxazkq.supabase.co'));
 assert(html.includes("connect-src 'self'"));
 const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
 for(const icon of manifest.icons)assert(fs.existsSync(icon.src),icon.src);
 const browser=await chromium.launch();
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
 const errors=[],cloud=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR:',e.stack||e.message)});
 page.on('console',m=>{if(m.type()==='error')console.error('BROWSER:',m.text())});
 page.on('request',r=>{if(r.url().includes('supabase.co'))cloud.push(r.url())});
 await page.route('**/*',route=>route.request().url().startsWith('http://localhost:8080/')?route.continue():route.abort());
 await page.goto('http://localhost:8080/',{waitUntil:'domcontentloaded'});
 await page.locator('.bottomTabs').waitFor({state:'visible',timeout:30000});
 assert.equal(errors.length,0,errors.join('\n'));
 for(const button of await page.locator('.bottomTabs button[data-page]').all()){
  const id=await button.getAttribute('data-page');
  console.log('Opening',id);
  await button.click();
  console.log(await page.evaluate(()=>({page:document.documentElement.dataset.currentPage,active:[...document.querySelectorAll('.page.active')].map(p=>p.id),runtime:window.__mzpRuntimeSettings,ready:document.readyState})));
  await page.locator('#page-'+id).waitFor({state:'visible'});
 }

 await page.locator('.bottomTabs [data-page="adhkar"]').click();
 await page.locator('#eveningTab').click();
 assert(await page.locator('#eveningTab').evaluate(e=>e.classList.contains('active')));
 await page.locator('#morningTab').click();
 assert(await page.locator('#morningTab').evaluate(e=>e.classList.contains('active')));
 await page.locator('#statsExpandButton').click();
 assert.equal(await page.locator('#statsExpandButton').getAttribute('aria-expanded'),'true');
 await page.locator('.bottomTabs [data-page="home"]').click();
 const repeat=page.locator('#zikrList [data-repeat]').first();
 await repeat.waitFor({state:'visible'});
 const id=await repeat.getAttribute('data-repeat');
 const count=()=>page.locator('#zikrList [data-repeat="'+id+'"]').locator('xpath=ancestor::article').locator('.count').innerText();
 const before=Number(await count());
 await repeat.click();
 assert.equal(Number(await count()),before+1);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('.bottomTabs [data-page="home"]').click();
 assert.equal(Number(await count()),before+1);
 const theme=await page.locator('html').getAttribute('data-theme');
 await page.locator('#themeQuickToggle').evaluate(e=>e.click());
 const changed=await page.locator('html').getAttribute('data-theme');
 assert.notEqual(changed,theme);
 await page.reload({waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('html').getAttribute('data-theme'),changed);
 console.log('Functional checks: morning/evening, statistics, counter persistence, theme persistence passed');
 assert.equal(cloud.length,0,cloud.join('\n'));
 assert.equal(errors.length,0,errors.join('\n'));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
