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
 assert.equal(cloud.length,0,cloud.join('\n'));
 assert.equal(errors.length,0,errors.join('\n'));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
