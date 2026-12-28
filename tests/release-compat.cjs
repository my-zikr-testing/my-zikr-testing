// Exercise the cloud UI with synthetic responses only. Never enable the SDK.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin=process.env.AZKAR_TEST_ORIGIN||'http://localhost:8080/';
// The synthetic cloud fixture changes script text. Bind its CSP to those exact scripts.
const html=require('../tools/policy.cjs').inlinePolicy(require('node:fs').readFileSync('index.html','utf8')
 .replace("const PUSH_PROJECT_URL=''","const PUSH_PROJECT_URL=location.origin")
 .replace('if(PUSH_PROJECT_URL)initPersonalCloudSync();else startStand();','')
 .replace(/script-src [^;]+;/,'script-src @scripts@;'));
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
 for(const conflict of [false,true]){
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:360,height:800}});
  const failures=[];
  let offline=false;
  page.on('pageerror',e=>failures.push(e.message));
  await page.route('**/*',r=>{
   const url=r.request().url();
   if(url===origin)return r.fulfill({contentType:'text/html',body:html});
   // A fulfilled RPC bypasses the browser's offline emulation. Only serve the fixture shell offline.
   if(offline)return r.abort('internetdisconnected');
   if(url.endsWith('/get_community_stats'))return r.fulfill({json:{zikr_repeats:12480,azkar_completed:1624,active_users:386}});
   if(url.endsWith('/get_community_stats_all_time'))return r.fulfill({json:[{total_zikr_repeats:2846310,total_azkar_repeats:184526,total_users:8412}]});
   return r.abort();
  });
  await page.goto(origin);
  const values=()=>page.locator('#azCommunity dd').allTextContents();
  await page.waitForFunction(()=>document.querySelector('#globalUsersTotal').textContent==='8 412',{},{timeout:5000});
  const totals=['12 480','1 624','386','2 846 310','184 526','8 412'];
  assert.deepEqual(await values(),totals);
  offline=true;
  await page.context().setOffline(true);
  await page.reload();
  assert.deepEqual(await values(),totals);
  await page.evaluate(()=>{
   const key='mzp_community_daily_stats_v1';
   const old=JSON.parse(localStorage.getItem(key));
   old.date='2020-01-01';
   localStorage.setItem(key,JSON.stringify(old));
  });
  await page.reload();
  assert.deepEqual(await values(),['—','—','—',...totals.slice(3)]);
  offline=false;
  await page.context().setOffline(false);
  await page.evaluate(conflict=>{
   const day=communityDateKey();
   db.history={[day]:42};
   db.adhkarCounts={[day]:{m1:1}};
   persist(false);
   const payload=buildPersonalCloudPayload();
   payload.db.history={[day]:20,'2020-01-01':81};
   payload.db.adhkarCounts={[day]:{m1:2},'2020-01-01':{m1:1}};
   const user={id:'fixture',email:'demo@example.test',email_confirmed_at:'2025-01-01'};
   cloudClient={auth:{
    signInWithPassword:async({email,password})=>{
     if(email!==user.email||password!=='fixture-only')throw Error('Incorrect fixture');
     localStorage.setItem(authStorageKey,JSON.stringify({user}));
     return {data:{user}};
    },
    getUser:async()=>({data:{user}}),getSession:async()=>({data:{session:{user}}})
   },rpc:async(name,args)=>{
    if(name==='get_my_data_sync')return {data:{payload,revision:7}};
    if(name==='save_my_data_sync'){
     window.saved=args;
     return {data:{ok:!conflict,conflict,revision:8}};
    }
    return {data:null};
   }};
   navigate('settings');
  },conflict);
  await page.click('#personalCabinetSettings>summary',{timeout:4000});
  await page.click('.mzpCabinetProfile',{timeout:4000});
  const form=page.locator('#passwordSignIn');
  await form.waitFor({state:'visible',timeout:3500});
  await page.fill('#accountLoginEmail','demo@example.test');
  await page.fill('#accountLoginPassword','fixture-only');
  await page.press('#accountLoginPassword','Enter');
  await page.waitForFunction(()=>window.saved&&!personalCloudBusy,null,{timeout:3500});
  const result=await page.evaluate(()=>({
   revision:saved.p_expected_revision,counts:personalAllTime(saved.p_payload.db),
   backup:!!profileStore.getItem('mzp_auth_guest_backup_v1'),
   conflict:profileStore.getItem('mzp_cloud_conflict_v1')==='1'
  }));
  assert(await page.locator('#accountNewPassword').isVisible());
  assert(!await form.isVisible());
  assert.equal(await page.locator('#accountLoginPassword').inputValue(),'');
  assert.equal(result.revision,7);
  assert.deepEqual([result.counts.todayZikr,result.counts.todayAzkar,result.counts.zikr,result.counts.azkar],[42,2,123,3]);
  assert.equal(result.backup,conflict);
  assert.equal(result.conflict,conflict);
  assert.deepEqual(failures,[]);
  await page.close();
 }
 console.log('Daily and lifetime RPC fixtures, offline cache, date rollover, password login, guest merge and revision conflict OK');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
