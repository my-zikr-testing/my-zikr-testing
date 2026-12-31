// Deterministic foreground/RPC fixture. All requests are intercepted; never
// enable a real SDK, account, remote database, or wall-clock load test.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const origin=process.env.AZKAR_TEST_ORIGIN||'http://localhost:8080/';
const baseline=process.env.AZKAR_STATS_BASELINE==='1';
const source=fs.readFileSync(process.env.AZKAR_STATS_HTML||'index.html','utf8');
const html=require('../tools/policy.cjs').inlinePolicy(source
 .replace("const PUSH_PROJECT_URL=''","const PUSH_PROJECT_URL=location.origin")
 .replace('if(PUSH_PROJECT_URL)initPersonalCloudSync();else startStand();','')
 .replace(/script-src [^;]+;/,'script-src @scripts@;'));
assert.notEqual(source,html);
const start=Date.parse('2026-12-31T12:00:00Z');
const cacheKey='mzp_community_daily_stats_v1';
const mime={'.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf','.png':'image/png','.svg':'image/svg','.css':'text/css'};
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844},reducedMotion:'reduce'});
  const calls={daily:0,lifetime:0,history:0,snapshot:0},errors=[];
  let failDaily=false,gate;
  const hold=name=>{
   let release,started;
   const pending=new Promise(resolve=>{release=resolve});
   const reached=new Promise(resolve=>{started=resolve});
   gate={name,pending,started};
   return {release,reached};
  };
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
   window.fixtureHidden=false;window.fixtureOnline=true;
   Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.fixtureHidden});
   Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>window.fixtureOnline});
  });
  await page.route('**/*',async r=>{
   const url=r.request().url();
   if(url===origin)return r.fulfill({contentType:'text/html',body:html});
   if(!url.startsWith(new URL(origin).origin+'/'))return r.abort();
   const endpoint=new URL(url).pathname.split('/').pop();
   const names={get_community_stats:'daily',get_community_stats_all_time:'lifetime',
    sync_community_activity_history:'history',sync_community_activity_snapshot:'snapshot'};
   const kind=names[endpoint];
   if(kind){
    const number=++calls[kind];
    if(gate?.name===kind){const pending=gate.pending;gate.started();gate=null;await pending}
    if(kind==='daily'){
     if(failDaily){failDaily=false;return r.fulfill({status:503,json:{error:'fixture unavailable'}})}
     return r.fulfill({json:{zikr_repeats:1000+number,azkar_repeats:12,active_users:3}});
    }
    if(kind==='lifetime')return r.fulfill({json:{zikr_repeats:5000,azkar_repeats:120,unique_users:8}});
    return r.fulfill({json:{}});
   }
   // Assets are the local fixture's own files, including content-addressed
   // assets added by the build. Never continue an unknown HTTP request.
   const rel=decodeURIComponent(new URL(url).pathname.slice(new URL(origin).pathname.length));
   if(/^(?:assets|icons)\/[a-zA-Z0-9._/-]+$/.test(rel)&&!rel.split('/').some(part=>part==='..')&&mime[path.extname(rel)]&&fs.existsSync(rel))
    return r.fulfill({path:rel,contentType:mime[path.extname(rel)]});
   return r.abort();
  });
  const stopClocks=()=>page.evaluate(()=>{clearInterval(dailyClock);clearInterval(prayerClock)});
  const settled=()=>page.waitForFunction(()=>!communityStatsLoading&&!allTimeLoading);
  const advance=ms=>page.clock.setFixedTime(start+ms);
  const visible=async value=>{
   await page.evaluate(value=>{window.fixtureHidden=!value;document.dispatchEvent(new Event('visibilitychange'));},value);
   await stopClocks();
  };
  const display=()=>page.locator('#azZikr').textContent();
  const number=async()=>Number((await display()).replace(/\s/g,''));
  await advance(0);
  await page.goto(origin);
  await stopClocks();await settled();
  assert.equal(calls.daily,1);assert.equal(calls.lifetime,1);
  // Invoke the same foreground tick at deterministic 15-second intervals.
  for(let ms=15000;ms<=120000;ms+=15000){
   await advance(ms);
   await page.evaluate(()=>refreshVisibleData());
   await settled();
  }
  assert.equal(calls.daily,baseline?9:3,JSON.stringify(calls));
  assert.equal(calls.lifetime,3);
  assert.equal(await number(),1000+calls.daily);
  console.log(`Public daily RPCs over 120 seconds (including startup): ${calls.daily}; lifetime: ${calls.lifetime}`);
  if(baseline)return;

  // Direct concurrent reads coalesce into one in-flight request.
  await advance(180000);
  let before=calls.daily,held=hold('daily');
  await page.evaluate(()=>{window.dailyBatch=Promise.all(Array.from({length:20},()=>loadDailyCommunityStats()))});
  await held.reached;
  assert.equal(calls.daily,before+1);
  held.release();await page.evaluate(()=>window.dailyBatch);await settled();
  assert.equal(await number(),1000+calls.daily);
  await page.evaluate(()=>loadDailyCommunityStats());
  assert.equal(calls.daily,before+1);

  // Neither periodic nor direct read paths should send cloud RPCs while hidden.
  await advance(245000);
  await visible(false);before=calls.daily;
  let lifetime=calls.lifetime;
  const cached=await display();
  await page.evaluate(async()=>{refreshVisibleData();await loadCommunityStats()});
  assert.equal(calls.daily,before);assert.equal(calls.lifetime,lifetime);
  assert.equal(await display(),cached);
  await visible(true);await settled();
  assert.equal(calls.daily,before+1);assert.equal(calls.lifetime,lifetime+1);

  // A transient failure leaves the readable day's snapshot in place, and the
  // retry interval avoids an error-driven request storm.
  await advance(310000);before=calls.daily;failDaily=true;
  const old=await display();
  await page.evaluate(()=>loadDailyCommunityStats());
  assert.equal(calls.daily,before+1);assert.equal(await display(),old);
  await advance(325000);await page.evaluate(()=>loadDailyCommunityStats());
  assert.equal(calls.daily,before+1);
  await advance(340000);await page.evaluate(()=>loadDailyCommunityStats());
  assert.equal(calls.daily,before+2);assert.equal(await number(),1000+calls.daily);

  // A response for yesterday must not repaint today's panel. The new date
  // gets a fresh read without waiting on yesterday's throttle.
  await page.clock.setFixedTime(Date.parse('2026-12-31T20:59:50Z'));
  before=calls.daily;held=hold('daily');
  await page.evaluate(()=>{window.oldDayRead=loadDailyCommunityStats()});
  await held.reached;
  await page.clock.setFixedTime(Date.parse('2026-12-31T21:00:01Z'));
  await page.evaluate(()=>loadDailyCommunityStats());
  assert.equal(await display(),'—');
  assert.equal(calls.daily,before+1);
  held.release();await page.evaluate(()=>window.oldDayRead);await settled();
  assert.equal(calls.daily,before+2);
  assert.equal(await number(),1000+calls.daily);
  assert.equal(await page.evaluate(key=>JSON.parse(profileStore.getItem(key)).date,cacheKey),'2027-01-01');

  // Retain the same-day stale cache offline, resume only in the foreground.
  await page.clock.setFixedTime(Date.parse('2026-12-31T21:01:05Z'));
  await page.evaluate(()=>{window.fixtureOnline=false;window.dispatchEvent(new Event('offline'))});
  before=calls.daily;const offlineValue=await display();
  await page.evaluate(()=>loadDailyCommunityStats());
  assert.equal(calls.daily,before);assert.equal(await display(),offlineValue);
  await visible(false);
  await page.evaluate(()=>{window.fixtureOnline=true;window.dispatchEvent(new Event('online'))});
  assert.equal(calls.daily,before);
  await visible(true);await settled();
  assert.equal(calls.daily,before+1);

  // Existing write flow may finish across a visibility change. If the tab
  // hid while its write was pending, don't dispatch the follow-up public read.
  await page.clock.setFixedTime(Date.parse('2026-12-31T21:02:10Z'));
  held=hold('history');lifetime=calls.lifetime;
  const priorHistory=calls.history,priorSnapshot=calls.snapshot;
  await page.evaluate(()=>{
   const day=communityDateKey();
   db.history={[day]:42};db.adhkarCounts={[day]:{m1:1}};
   window.pendingLifetime=loadLifetimeCommunityStats();
  });
  await held.reached;
  await visible(false);
  held.release();await page.evaluate(()=>window.pendingLifetime);await settled();
  assert.equal(calls.history,priorHistory+1);assert.equal(calls.snapshot,priorSnapshot+1);
  assert.equal(calls.lifetime,lifetime); // no public read after hiding
  await page.evaluate(()=>syncCommunityPersonalHistory());
  assert.equal(calls.history,priorHistory+2);assert.equal(calls.snapshot,priorSnapshot+2);
  assert.deepEqual(errors,[]);
  console.log('Concurrent coalescing, hidden/resume, error backoff, Moscow midnight, offline, and uninterrupted activity writes OK');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
