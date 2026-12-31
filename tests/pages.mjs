// Confirm the actual stand serves exactly the release tested by this commit.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
const expected=JSON.parse(readFileSync('release.json','utf8')).version;
const site='https://my-zikr-testing.github.io/my-zikr-testing/';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const assets=JSON.parse(readFileSync('sw.js','utf8').match(/^const HASHED_ASSETS=(\[.*\]);$/m)[1]);
async function check(path,attempt){
 const url=new URL(path,site);
 url.searchParams.set(path==='release.json'?'check':'build',path==='release.json'?Date.now():expected);
 if(attempt)url.searchParams.set('retry',Date.now());
 const response=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
 const body=Buffer.from(await response.arrayBuffer());
 console.log(path||'/',response.status,body.length,response.headers.get('content-type'));
 if(!response.ok||digest(body)!==digest(readFileSync(path||'index.html')))throw Error('Release mismatch for '+url);
}
for(let attempt=0;;attempt++){
 try{
  await check('release.json',attempt);
  await Promise.all(['','index.html','sw.js','release-history.json',...assets].map(path=>check(path,attempt)));
  console.log('Pages release verified',expected);
  break;
 }catch(error){
  if(attempt>=9)throw error;
  console.warn(error.message);
  await delay(12000);
 }
}
