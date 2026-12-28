const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {chromium}=require('playwright');
const origin=process.env.AZKAR_TEST_ORIGIN||'http://localhost:8080/';
assert(['localhost','127.0.0.1'].includes(new URL(origin).hostname));
const html=readFileSync('index.html','utf8');
const sw=readFileSync('sw.js','utf8');
const digest=text=>createHash('sha256').update(text);
assert(sw.includes("const SHELL_SHA256='"+digest(html).digest('hex')+"';"));
const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
const policy=new Map(csp.split(';').map(d=>{const [key,...values]=d.trim().split(/\s+/);return [key,values]}));
for(const key of ['default-src','form-action','base-uri','object-src','frame-src','script-src-attr']){
 assert.deepEqual(policy.get(key),["'none'"]);
}
for(const [directive,regex] of [
 ['script-src',/<script>([\s\S]*?)<\/script>/g],
 ['style-src-elem',/<style\b[^>]*>([\s\S]*?)<\/style>/g]
]){
 const allowed=new Set([...html.matchAll(regex)].map(([,s])=>"'sha256-"+digest(s).digest('base64')+"'"));
 assert(allowed.size>0);
 assert.deepEqual(policy.get(directive),[...allowed]);
}
assert.deepEqual(policy.get('connect-src'),["'self'",'https://api.aladhan.com']);
assert(html.includes("const PUSH_PROJECT_URL='', PUSH_ANON_KEY=''"));
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  await page.goto(origin);
  const result=await page.evaluate(async()=>{
   const canvas=document.createElement('canvas');
   canvas.width=canvas.height=8;
   const png=await new Promise(resolve=>canvas.toBlob(resolve));
   const attachment=await supportScreenshot(new File([png],'test.png',{type:'image/png'}));
   const invalid=await Promise.allSettled([
    supportScreenshot(new File([png],'test.jpg',{type:'image/jpeg'})),
    supportScreenshot(new File([],'empty.png',{type:'image/png'}))
   ]);
   return [attachment.name,attachment.mimeType,attachment.base64.length>0,invalid.map(r=>r.status),
    publicCampaignUrl('https://example.org/'),publicCampaignUrl('http://example.org/'),
    publicCampaignUrl('https://demo@example.org/')];
  });
  assert.deepEqual(result,['screenshot.jpg','image/jpeg',true,['rejected','rejected'],'https://example.org/','','']);
  assert.deepEqual(errors,[]);
  console.log('Shell digest, CSP, stand isolation, attachment conversion and campaign URLs OK');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
