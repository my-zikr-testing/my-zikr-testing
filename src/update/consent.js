function onApprovedWorkerState(event){
 if(event.target!==pendingAppUpdateWorker)return;
 if(event.target.state==='redundant')reportAppUpdateFailure();
 else finishApprovedAppUpdate();
}
function finishApprovedAppUpdate(){
 const worker=pendingAppUpdateWorker;
 if(!appUpdateReloadApproved||appUpdateReloadStarted||!worker||worker.state!=='activated')return;
 if(pendingAppUpdateRegistration?.active!==worker||navigator.serviceWorker.controller!==worker)return;
 pendingAppUpdateWorker.removeEventListener('statechange',onApprovedWorkerState);
 appUpdateReloadStarted=true;
 clearTimeout(appUpdateInstallTimer);
 // Progress is persisted on input. A stale tab must not overwrite newer edits on restart.
 location.reload();
}
function reportAppUpdateFailure(){
 if(appUpdateReloadStarted)return;
 pendingAppUpdateWorker?.removeEventListener('statechange',onApprovedWorkerState);
 pendingAppUpdateWorker=null;
 appUpdateReloadApproved=false;
 if(appUpdateInstallTimer){clearTimeout(appUpdateInstallTimer);appUpdateInstallTimer=null;}
 const button=$('appUpdateNow');
 button.disabled=false;
 button.textContent='Повторить обновление';
 const status=$('offlineStatus');
 if(status)status.textContent='Не удалось установить обновление. Проверь интернет и повтори попытку.';
}
// The installed event can race a manual check. Share verification for the same
// worker and wait for an older probe to finish if the candidate changed.
async function showWaitingAppUpdate(registration,metadata){
 const worker=registration?.waiting||registration?.active;
 if(!worker)return;
 if(updateModalInFlight){
  await updateModalInFlight;
  if($('appUpdateModal').classList.contains('visible')&&verifiedWaitingWorker===worker)return;
  if((registration.waiting||registration.active)!==worker)return;
 }
 const task=verifyAppUpdate(registration,worker,metadata);
 updateModalInFlight=task;
 try{await task}finally{if(updateModalInFlight===task)updateModalInFlight=null}
}
async function verifyAppUpdate(registration,worker,metadata){
 try{
  const release={...(metadata||await preparedRelease(registration)||await readAppRelease())};
  if(!isNewerAppRelease(release.version)||isAppUpdateSnoozed(release.version)||appUpdateReloadApproved)return;
  if(verifiedWaitingWorker===worker&&pendingAppRelease?.version===release.version&&$('appUpdateModal').classList.contains('visible'))return;
  const active=registration.active;
  const activeVersion=active&&await workerRelease(active);
  const candidateVersion=worker===active?activeVersion:await workerRelease(worker);
  if(!activeVersion||compareAppVersions(activeVersion,release.version)>0||candidateVersion!==release.version||(registration.waiting||registration.active)!==worker)return;
  // The worker can be newer than the approved document after all tabs were closed.
  release.fromVersion=APP_VERSION;
  let history;
  try{if(release.previousVersion!==APP_VERSION&&navigator.onLine)history=await fetchUpdateJson('./release-history.json',2500)}
  catch(error){console.warn('Release history unavailable',error)}
  const entries=Array.isArray(history?.releases)?history.releases:[];
  release.releases=entries.filter(entry=>entry&&entry.visibility!=='internal'&&isNewerAppRelease(entry.version)&&compareAppVersions(entry.version,release.version)<=0)
   .sort((a,b)=>compareAppVersions(b.version,a.version));
  if(release.releases[0]?.version!==release.version)release.releases.unshift({version:release.version,date:release.date,title:release.title,changes:release.changes||[]});
  release.previousVersion=APP_VERSION;
  if(appUpdateReloadApproved||(registration.waiting||registration.active)!==worker||isAppUpdateSnoozed(release.version))return;
  verifiedWaitingWorker=worker;
  pendingAppUpdateRegistration=registration;
  openAppUpdateModal(release);
 }catch(error){console.warn('Could not load update history',error)}
}
$('appUpdateLater').onclick=()=>{
 if(appUpdateReloadApproved)return;
 if(!pendingAppRelease){closeAppUpdateModal();return}
 if(pendingAppRelease?.version)snoozeAppUpdate(pendingAppRelease.version);
 verifiedWaitingWorker=null;
 pendingAppRelease=null;
 closeAppUpdateModal();
 $('manualAppUpdateStatus').textContent='Обновление отложено. Чтобы установить его, нажми «Проверить обновления».';
};
$('appUpdateModal').addEventListener('click',event=>{if(event.target===$('appUpdateModal'))$('appUpdateLater').click()});
$('appUpdateNow').onclick=()=>{
 if(appUpdateReloadApproved||!pendingAppRelease)return;
 const registration=pendingAppUpdateRegistration;
 const waiting=registration?.waiting;
 const worker=waiting||registration?.active;
 if(!worker||worker!==verifiedWaitingWorker){closeAppUpdateModal();checkAppRelease(registration);return;}
 try{sessionStorage.setItem('mzp_expected_version',pendingAppRelease.version)}catch(_){}
 appUpdateReloadApproved=true;
 appUpdateReloadStarted=false;
 const button=$('appUpdateNow');
 button.disabled=true;
 button.textContent='Устанавливаем…';
 pendingAppUpdateWorker=null;
 const expected=pendingAppRelease.version;
 const channel=new MessageChannel();
 appUpdateInstallTimer=setTimeout(()=>{channel.port1.close();reportAppUpdateFailure()},20000);
 channel.port1.onmessage=event=>{
  channel.port1.close();
  if(!event.data?.ok||event.data.version!==expected||!appUpdateReloadApproved){reportAppUpdateFailure();return;}
  pendingAppUpdateWorker=worker;
  worker.addEventListener('statechange',onApprovedWorkerState);
  finishApprovedAppUpdate();
 };
 try{
  worker.postMessage({type:waiting?'MZP_SKIP_WAITING':'MZP_APPROVE_UPDATE',version:expected},[channel.port2]);
 }catch(error){channel.port1.close();reportAppUpdateFailure();}
};
navigator.serviceWorker?.addEventListener('controllerchange',finishApprovedAppUpdate);
