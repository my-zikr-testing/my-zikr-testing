// Service worker registration can fail on the first offline launch. Keep the
// recovery listeners outside the registration promise so they survive failure.
let connectingWorker,observedRegistration;
function observeReleaseWorker(registration){
 if(!registration||observedRegistration===registration)return;
 observedRegistration=registration;
 refreshWorkerLabel(registration);
 preparePushDependencies();
 const watch=worker=>{
  if(!worker)return;
  const inspect=()=>{
   if(worker.state==='redundant'||worker.state==='installed')worker.removeEventListener('statechange',inspect);
   if(worker.state==='installed'&&registration.active){
    if(registration.waiting)showWaitingAppUpdate(registration);
    else checkAppRelease(registration);
   }
  };
  worker.addEventListener('statechange',inspect);
  inspect();
 };
 registration.addEventListener('updatefound',()=>watch(registration.installing));
 watch(registration.installing);
}
function connectReleaseWorker(){
 if(!navigator.serviceWorker)return Promise.resolve(null);
 if(!connectingWorker){
  connectingWorker=(async()=>{
   const existing=await navigator.serviceWorker.getRegistration();
   const registration=existing?.scope===new URL('./',location.href).href&&existing.updateViaCache==='none'
    ?existing:await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
   observeReleaseWorker(registration);
   return registration;
  })().finally(()=>{connectingWorker=null});
 }
 return connectingWorker;
}
// Readiness now includes the separate, integrity-checked resource cache. A
// surviving shell alone is not proof of offline artwork/fonts after eviction.
let offlineReadinessCheck=null,offlineRecheckQueued=false;
function refreshOfflineReader(registration){
 if(offlineReadinessCheck){offlineRecheckQueued=true;return offlineReadinessCheck;}
 const worker=navigator.serviceWorker.controller||registration?.active;
 const status=$('offlineReady');
 const pendingText='После установки откройте AZKAR с главного экрана при подключении к интернету.';
 if(!worker){status.textContent=pendingText;return;}
 offlineReadinessCheck=new Promise(resolve=>{
  const channel=new MessageChannel();
  const timer=setTimeout(()=>{channel.port1.close();resolve(false)},12000);
  channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data?.ready===true&&e.data.version===APP_VERSION)};
  try{worker.postMessage({type:'MZP_CHECK_OFFLINE_ASSETS',version:APP_VERSION,repair:navigator.onLine},[channel.port2]);}
  catch(_){clearTimeout(timer);channel.port1.close();resolve(false);}
 }).then(ready=>{
  // A later focus/visibility event can arrive during an earlier checksum pass.
  // Its state may already have changed; never leave the old result as final.
  status.textContent=ready&&!offlineRecheckQueued?'Готово к работе без интернета. Азкары, зикры и личный прогресс доступны на устройстве.':pendingText;
 }).finally(()=>{
  offlineReadinessCheck=null;
  if(offlineRecheckQueued){offlineRecheckQueued=false;return refreshOfflineReader(observedRegistration||registration);}
 });
 return offlineReadinessCheck;
}
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){ 
 navigator.serviceWorker.ready.then(refreshWorkerLabel);
 navigator.serviceWorker.ready.then(refreshOfflineReader);
 navigator.serviceWorker.addEventListener('controllerchange',()=>{refreshWorkerLabel(observedRegistration);refreshOfflineReader(observedRegistration)});
 const refreshOfflineWhenVisible=()=>{if(document.visibilityState==='visible')refreshOfflineReader(observedRegistration);};
 for(const event of ['focus','pageshow','online','offline'])window.addEventListener(event,refreshOfflineWhenVisible);
 document.addEventListener('visibilitychange',refreshOfflineWhenVisible);
 $('installInstructionsSettings').addEventListener('toggle',()=>{if($('installInstructionsSettings').open)refreshOfflineWhenVisible();});
 const checkAppUpdate=async()=>{
  if(document.visibilityState!=='visible')return;
  try{await checkAppRelease(await connectReleaseWorker())}
  catch(error){console.warn('Update service unavailable',error)}
 };
 window.addEventListener('focus',checkAppUpdate);
 window.addEventListener('pageshow',checkAppUpdate);
 window.addEventListener('online',()=>{lastWorkerProbe=0;checkAppUpdate()});
 document.addEventListener('visibilitychange',checkAppUpdate);
 setInterval(checkAppUpdate,30000);
 checkAppUpdate();
}
$('manualAppUpdate').onclick=async()=>{
 const button=$('manualAppUpdate'),status=$('manualAppUpdateStatus');
 button.disabled=true;
 status.textContent='Проверяем версию…';
 try{
  const registration=await connectReleaseWorker();
  if(!registration){status.textContent='Сервис обновлений недоступен.';return}
  snoozedRelease=null;
  try{sessionStorage.removeItem('mzp_update_snoozed_version')}catch(_){}
  let release;
  for(let attempt=0;attempt<2;attempt++){
   try{release=await findAppUpdate(registration,true)}
   catch(error){
    if(attempt||!navigator.onLine)throw error;
    status.textContent='Повторяем проверку…';
    await new Promise(resolve=>setTimeout(resolve,1200));
    continue;
   }
   if(!isNewerAppRelease(release.version)){status.textContent='Установлена последняя версия';return}
   if(isAppUpdateSnoozed(release.version)||appUpdateReloadApproved)return;
   if($('appUpdateModal').classList.contains('visible')){
    status.textContent='';
    return;
   }
   if(!attempt)await new Promise(resolve=>setTimeout(resolve,1200));
  }
  status.textContent='Версия '+release.version+' найдена, но ещё не готова к установке. Повтори проверку через минуту.';
 }catch(error){
  status.textContent=!navigator.onLine?'Нет интернета. Проверь подключение.':
   error.name==='AbortError'?'Сервер не ответил. Повтори проверку позже.':'Не удалось проверить обновления. Попробуй ещё раз.';
 }
 finally{button.disabled=false}
};
