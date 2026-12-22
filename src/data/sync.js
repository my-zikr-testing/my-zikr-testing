let personalSyncExtras=null;
function refreshPersonalSyncExtras(uid){
 if(personalSyncExtras||leavingAccount||storedUser()?.id!==uid)return;
 personalSyncExtras=Promise.allSettled([
  Promise.resolve().then(()=>{if(!leavingAccount&&storedUser()?.id===uid)return refreshAdminPanelAccess()}),
  Promise.resolve().then(()=>{if(!leavingAccount&&storedUser()?.id===uid)return processIncomingReferral()})
 ]).finally(()=>{personalSyncExtras=null});
}
async function syncPersonalCloud(mode='refresh'){
 if(personalCloudBusy||!cloudClient||!navigator.onLine)return;
 if(personalCloudConflict||profileStore.getItem('mzp_cloud_conflict_v1')==='1'){
  personalCloudConflict=true;
  setPersonalCloudStatus('Конфликт синхронизации: локальные данные сохранены на устройстве');
  return;
 }
 if(mode==='queued'&&profileStore.getItem('mzp_cloud_dirty')!=='1')return;
 personalCloudBusy=true;
 try{
  setPersonalCloudStatus('Синхронизация…');
  const {data:sessionData,error:sessionError}=await cloudClient.auth.getSession();
  if(sessionError)throw sessionError;
  let session=sessionData.session;
  if(!session){
   if(!profileMatches(null))return;
   const {data,error}=await cloudClient.auth.signInAnonymously();
   if(error)throw error;
   session=data.session;
  }
  const uid=session.user.id;
  if(!uid||storedUser()?.id!==uid||!profileMatches(session.user))throw new Error('Сессия изменилась.');
  cloudUser=session.user;
  if(mode==='queued'&&personalCloudReady){
   const known=readPersonalBase();
   // Only an acknowledged revision for this page and account can skip the read.
   // save_my_data_sync checks the revision atomically and archives conflicts.
   if(known?.uid===uid&&known.revision>0&&known.revision===personalCloudRevision){
    await savePersonalCloudSnapshot(uid,known.revision);
    return;
   }
  }
  refreshAccountSecurityPanel();
  const cloudRead=Promise.resolve(cloudClient.rpc('get_my_data_sync'));
  // Account extras must not delay reading or saving personal progress.
  refreshPersonalSyncExtras(session.user.id);
  const {data:cloudData,error:readError}=await cloudRead;
  if(readError)throw readError;
  const remoteRevision=cloudRevisionOf(cloudData),base=readPersonalBase();
  requireSyncOwner(uid);
  if(base?.uid===uid&&cloudData&&remoteRevision<base.revision)throw new Error('Получена устаревшая ревизия.');
  const dirty=profileStore.getItem('mzp_cloud_dirty')==='1';
  if((dirty||!cloudData)&&base&&base.uid!==uid){
   markPersonalCloudConflict(JSON.stringify(buildPersonalCloudPayload()),remoteRevision);
  }else if(dirty||!cloudData){
   const snapshot=buildPersonalCloudPayload();
   if(cloudData?.payload&&sameCloudSnapshot(snapshot,cloudData.payload)){
    recordPersonalBase(uid,remoteRevision);profileStore.setItem('mzp_cloud_dirty','0');
    setPersonalCloudStatus('Синхронизировано с облаком');
   }else if(base?.revision===remoteRevision&&(!personalCloudRevision||personalCloudRevision===remoteRevision)||
            (base===null&&cloudData==null&&personalCloudRevision===0)){
    await savePersonalCloudSnapshot(uid,remoteRevision);
   }else markPersonalCloudConflict(JSON.stringify(snapshot),remoteRevision);
  }else{
   personalCloudApplying=true;
   try{applyPersonalCloudSnapshot(cloudData.payload,!base||base.uid===uid)}finally{personalCloudApplying=false}
   recordPersonalBase(uid,remoteRevision);
   setPersonalCloudStatus(profileStore.getItem('mzp_cloud_dirty')==='1'?'Сохраняем локальный прогресс азкаров в облако':'Данные восстановлены из облака');
  }
  personalCloudReady=true;
  if(personalCloudConflict)return;
  if(profileStore.getItem('mzp_cloud_dirty')==='1')queuePersonalCloudSync();
 }catch(error){
  console.warn('Personal cloud sync unavailable:',error);personalCloudReady=false;
  const message=String(error?.message||'');
  setPersonalCloudStatus(/anonymous|sign.?up|disabled|not enabled/i.test(message)?'Облако: включи анонимный вход в Supabase Auth':'Облако недоступно — данные сохранены на устройстве');
 }finally{personalCloudBusy=false;scheduleCommunitySnapshotSync()}
}
$('keepLocalSyncVersion')?.addEventListener('click',()=>resolvePersonalCloudConflict('local'));
$('keepCloudSyncVersion')?.addEventListener('click',()=>resolvePersonalCloudConflict('cloud'));
refreshPersonalCloudConflictControls();
