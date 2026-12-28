function isNewerAppRelease(version){
 return /^\d+\.\d+\.\d+$/.test(version)&&compareAppVersions(version,APP_VERSION)>0;
}
async function fetchUpdateJson(path,timeoutMs=15000){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetch(path+'?check='+Date.now(),{cache:'no-store',redirect:'error',signal:controller.signal});
  if(!response.ok)throw Error('Не удалось проверить версию');
  return await response.json();
 }finally{clearTimeout(timeout)}
}
// Focus, pageshow, installation and the manual button can overlap. Share only
// the in-flight response, never reuse release metadata across completed checks.
let releaseRequest=null;
function readAppRelease(){
 if(!releaseRequest){
  releaseRequest=fetchUpdateJson('./release.json').then(release=>{
   if(!/^\d+\.\d+\.\d+$/.test(release?.version)||release.visibility==='internal')throw Error('Некорректная версия');
   displayReleaseMetadata(release);
   return release;
  }).finally(()=>{releaseRequest=null});
 }
 return releaseRequest;
}
function waitForAppUpdateWorker(registration,timeout=45000){
 if(!registration.installing)return Promise.resolve(registration.waiting);
 return new Promise(resolve=>{
  const installing=registration.installing;
  let retry;
  const finish=worker=>{
   clearTimeout(deadline);
   clearTimeout(retry);
   installing.removeEventListener('statechange',inspect);
   resolve(worker);
  };
  const inspect=()=>{
   if(registration.waiting===installing||installing.state==='redundant'||installing.state==='activated'){
    finish(registration.waiting);
   }else if(installing.state==='installed'){
    // Some browsers expose waiting shortly after the final statechange.
    clearTimeout(retry);
    retry=setTimeout(inspect,250);
   }
  };
  const deadline=setTimeout(()=>finish(registration.waiting),timeout);
  installing.addEventListener('statechange',inspect);
  inspect();
 });
}
// A waiting worker (or one activated while the app was closed) already
// downloaded verified metadata. Read only the cache for its exact version.
async function preparedRelease(registration){
 const worker=registration.waiting||registration.active;
 if(!worker||!window.caches)return null;
 const version=await workerRelease(worker);
 if(!isNewerAppRelease(version)||isAppUpdateSnoozed(version))return null;
 try{
  const keys=(await caches.keys()).filter(key=>/^moy-zikr-pro-v\d+$/.test(key));
  for(const cacheName of keys.reverse()){
   const response=await caches.match('./release.json',{cacheName});
   if(!response)continue;
   const release=await response.json();
   if(release.version===version&&release.showChanges===true&&release.visibility!=='internal'){
    return release;
   }
  }
 }catch(error){console.warn('Cached release unavailable',error)}
 return null;
}

let updateDownload;
async function refreshUpdateWorker(registration){
 if(!updateDownload){
  updateDownload=(async()=>{
   if(!registration.installing)await registration.update();
   await waitForAppUpdateWorker(registration);
  })().finally(()=>{updateDownload=null});
 }
 return updateDownload;
}

async function findAppUpdate(registration,manual=false){
 const ready=await preparedRelease(registration);
 if(ready){
  await showWaitingAppUpdate(registration,ready);
  return ready;
 }
 if(!navigator.onLine)throw Error('Offline');
 // A stale or unreachable release.json must not prevent a direct worker check.
 // Manual checks always ask the browser. Background refreshes normally use
 // the small JSON file, with an independent check on startup and every 5 min.
 let advertised;
 const now=Date.now();
 const force=manual||now-lastWorkerProbe>=300000;
 const metadata=readAppRelease().catch(()=>null);
 if(!force)advertised=await metadata;
 if(force||!advertised||(isNewerAppRelease(advertised.version)&&!isAppUpdateSnoozed(advertised.version))){
  lastWorkerProbe=now;
  try{await refreshUpdateWorker(registration)}
  catch(error){
   if(!registration.waiting)throw error;
  }
  const downloaded=await preparedRelease(registration);
  if(downloaded){
   await showWaitingAppUpdate(registration,downloaded);
   return downloaded;
  }
 }
 advertised=await metadata;
 if(!advertised)throw Error('Release unavailable');
 if(isNewerAppRelease(advertised.version))await showWaitingAppUpdate(registration,advertised);
 return advertised;
}
let lastWorkerProbe=0;
async function checkAppRelease(registration){
 if(!registration||updateCheckInFlight||appUpdateReloadApproved||pendingAppRelease)return;
 updateCheckInFlight=true;
 try{await findAppUpdate(registration)}
 catch(error){if(navigator.onLine)console.warn('App release check failed',error)}
 finally{updateCheckInFlight=false}
}
