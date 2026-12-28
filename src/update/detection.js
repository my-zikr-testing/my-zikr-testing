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
function waitForAppUpdateWorker(registration,timeout=90000){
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
async function findAppUpdate(registration,release){
 if(!isNewerAppRelease(release.version)||isAppUpdateSnoozed(release.version)||appUpdateReloadApproved)return;
 const candidate=registration.waiting||registration.active;
 const version=candidate&&await workerRelease(candidate);
 if(version&&compareAppVersions(version,release.version)>0)return;
 if(version!==release.version){
  if(!registration.installing)await registration.update();
  await waitForAppUpdateWorker(registration);
 }
 await showWaitingAppUpdate(registration,release);
}
async function checkAppRelease(registration){
 if(!registration||!navigator.onLine||updateCheckInFlight||appUpdateReloadApproved)return;
 updateCheckInFlight=true;
 try{await findAppUpdate(registration,await readAppRelease())}
 catch(error){console.warn('App release check failed',error)}
 finally{updateCheckInFlight=false}
}
