function workerRelease(worker){return new Promise(resolve=>{const channel=new MessageChannel();const timer=setTimeout(()=>{channel.port1.close();resolve(null)},3000);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data?.version||null)};try{worker.postMessage({type:'MZP_GET_VERSION'},[channel.port2])}catch(_){clearTimeout(timer);channel.port1.close();resolve(null)}})}
let updateTrigger=null;
let appUpdateReloadApproved = false;
let appUpdateReloadStarted = false;
let appUpdateInstallTimer = null;
let pendingAppUpdateWorker = null;
function closeAppUpdateModal(){
 const modal=$('appUpdateModal');
 modal.classList.remove('visible');
 if(modal.contains(document.activeElement))document.activeElement.blur();
 updateTrigger?.focus({preventScroll:true});
 updateTrigger=null;
 modal.setAttribute('aria-hidden','true');
}
function compareAppVersions(a,b){
 const pa=String(a||'0').split('.').map(x=>parseInt(x,10)||0),pb=String(b||'0').split('.').map(x=>parseInt(x,10)||0);
 for(let i=0;i<Math.max(pa.length,pb.length);i++){const x=pa[i]||0,y=pb[i]||0;if(x!==y)return x-y;}
 return 0;
}
function displayReleaseMetadata(release){
 if(!release?.version)return;
 $('appAvailableVersion').textContent=release.version;
 if(release.version===APP_VERSION&&release.date){
  $('appReleaseDate').textContent=new Date(release.date+'T00:00:00').toLocaleDateString('ru-RU');
 }
}
async function refreshWorkerLabel(registration){
 if(!registration)return;
 const active=registration.active;
 const version=active&&await workerRelease(active);
 if(active===registration.active)$('appWorkerVersion').textContent=version||'—';
}
async function initInstalledAppTracking(){
 recordInstalledAppVersion(APP_VERSION);
 try{
  // Use the metadata packaged with the displayed shell, even offline.
  for(const key of (await caches.keys()).filter(k=>k.startsWith('moy-zikr-pro-'))){
   const response=await caches.match('./release.json',{cacheName:key});
   const release=await response?.json();
   if(release?.version===APP_VERSION&&release.date){
    $('appReleaseDate').textContent=new Date(release.date+'T00:00:00').toLocaleDateString('ru-RU');
    break;
   }
  }
 }catch(error){console.warn('Cached release date unavailable',error)}
}
function getInstalledAppVersion(){return APP_VERSION}
function recordInstalledAppVersion(version){
 $('appVersionLabel').textContent=APP_VERSION;
 if(version!==APP_VERSION)return;
 try{
  const previous=localStorage.getItem('mzp_installed_app_version');
  // A background tab must never move the installation timestamp backwards.
  if(previous&&compareAppVersions(previous,APP_VERSION)>0)return;
  if(previous!==APP_VERSION){
   localStorage.setItem('mzp_installed_app_at',new Date().toISOString());
   localStorage.setItem('mzp_installed_app_version',APP_VERSION);
  }
  const at=localStorage.getItem('mzp_installed_app_at');
  $('appLastUpdatedLabel').textContent=at?new Date(at).toLocaleDateString('ru-RU'):'Дата не сохранена';
 }catch(error){console.warn('Could not record installed version',error)}
}
let snoozedRelease=null;
function isAppUpdateSnoozed(version){
 if(snoozedRelease===version)return true;
 try{return sessionStorage.getItem('mzp_update_snoozed_version')===String(version||'')}catch(error){return false}
}
function snoozeAppUpdate(version){
 snoozedRelease=version;
 try{sessionStorage.setItem('mzp_update_snoozed_version',String(version||''))}catch(error){}
}
