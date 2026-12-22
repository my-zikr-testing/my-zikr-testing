let personalCloudTimer=null,personalCloudBusy=false,personalCloudReady=false,personalCloudApplying=false;
const PERSONAL_BASE_KEY='mzp_cloud_base_v2';
let personalCloudRevision=0;
function cloudRevisionOf(row){
 if(row==null)return 0;
 const revision=Number(row.revision);
 if(!(typeof row.revision==='number'||(typeof row.revision==='string'&&/^(0|[1-9]\d*)$/.test(row.revision)))||!Number.isSafeInteger(revision)||revision<0)throw new Error('Облако вернуло неизвестную ревизию');
 return revision;
}
function requireSyncOwner(uid){
 // Auth storage can change in another tab before its storage event arrives.
 if(!uid||cloudUser?.id!==uid||storedUser()?.id!==uid||!profileMatches(cloudUser)){
  throw new Error('Аккаунт изменился во время синхронизации.');
 }
}
function confirmPersonalSave(uid,expected,result){
 requireSyncOwner(uid);
 const revision=cloudRevisionOf(result);
 if(result?.ok!==true||revision!==expected+1)throw new Error('Облако не подтвердило новую ревизию');
 recordPersonalBase(uid,revision);
}
function readPersonalBase(){
 try{
  const base=JSON.parse(profileStore.getItem(PERSONAL_BASE_KEY)||'null');
  return typeof base?.uid==='string'&&Number.isSafeInteger(base.revision)&&base.revision>=0?base:null;
 }catch(_){return null}
}
function recordPersonalBase(uid,revision){
 if(!uid)throw new Error('Нет подтверждённого аккаунта для синхронизации.');
 profileStore.setItem(PERSONAL_BASE_KEY,JSON.stringify({uid,revision}));
 personalCloudRevision=revision;
}
function sameCloudSnapshot(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const ak=Object.keys(a),bk=Object.keys(b);
 return ak.length===bk.length&&ak.every(k=>Object.hasOwn(b,k)&&sameCloudSnapshot(a[k],b[k]));
}
function markPersonalCloudConflict(snapshot,revision){
 personalCloudConflict=true;
 profileStore.setItem('mzp_cloud_conflict_v1','1');
 profileStore.setItem('mzp_cloud_dirty','1');
 try{
  profileStore.setItem('mzp_cloud_conflict_payload_v1',snapshot);
  profileStore.setItem('mzp_cloud_conflict_revision_v1',String(revision));
 }catch(error){console.error('Conflict copy could not be saved locally',error)}
 setPersonalCloudStatus('Конфликт синхронизации: локальные данные сохранены на устройстве');
}
let personalCloudConflict=profileStore.getItem('mzp_cloud_conflict_v1')==='1';
function setPersonalCloudStatus(message){const node=$('cloudSyncStatus'),mode=$('storageModeLabel');if(node)node.textContent=message;if(mode)mode.textContent=/облаком|облака|из облака/i.test(message)?'На устройстве + облако':'На этом устройстве';refreshPersonalCloudConflictControls()}
function buildPersonalCloudPayload(){
 const cloudDb=JSON.parse(JSON.stringify(db));
 delete cloudDb.pushEnabled;
 return {schemaVersion:1,db:cloudDb,freeTasbihCount};
}
function queuePersonalCloudSync(){
 if(personalCloudApplying)return;
 profileStore.setItem('mzp_cloud_dirty','1');
 if(!personalCloudReady||!cloudUser||!navigator.onLine)return;
 clearTimeout(personalCloudTimer);
 personalCloudTimer=setTimeout(()=>syncPersonalCloud('queued'),850);
}
async function savePersonalCloudSnapshot(uid,expectedRevision){
 requireSyncOwner(uid);
 if(personalCloudConflict||profileStore.getItem('mzp_cloud_conflict_v1')==='1')throw new Error('Сначала разреши конфликт синхронизации.');
 const snapshot=buildPersonalCloudPayload();
 const {data,error}=await cloudClient.rpc('save_my_data_sync',{
  p_payload:snapshot,
  p_expected_revision:expectedRevision
 });
 if(error)throw error;
 if(data?.conflict){
  requireSyncOwner(uid);
  markPersonalCloudConflict(JSON.stringify(snapshot),cloudRevisionOf(data));
  return false;
 }
 confirmPersonalSave(uid,expectedRevision,data);
 if(sameCloudSnapshot(buildPersonalCloudPayload(),snapshot)){
  profileStore.setItem('mzp_cloud_dirty','0');
  setPersonalCloudStatus('Синхронизировано с облаком');
 }else{
  queuePersonalCloudSync();
 }
 return true;
}
function refreshPersonalCloudConflictControls(){
 const panel=$('personalSyncConflictPanel');
 if(panel)panel.hidden=!(personalCloudConflict||profileStore.getItem('mzp_cloud_conflict_v1')==='1');
}
async function resolvePersonalCloudConflict(choice){
 const status=$('personalSyncConflictActionStatus');
 const localButton=$('keepLocalSyncVersion'),cloudButton=$('keepCloudSyncVersion');
 if(!['local','cloud'].includes(choice)||!cloudClient||!navigator.onLine||personalCloudBusy)return;
 personalCloudBusy=true;
 [localButton,cloudButton].forEach(button=>{if(button)button.disabled=true});
 if(status)status.textContent='Проверяем актуальность обеих версий…';
 try{
  const localPayload=buildPersonalCloudPayload();
  createLocalDataBackup();
  const {data:sessionData,error:sessionError}=await cloudClient.auth.getSession();
  if(sessionError)throw sessionError;
  if(!sessionData.session)throw new Error('Сессия не найдена. Повтори вход в облако.');
  if(!profileMatches(sessionData.session.user))return;
  const uid=sessionData.session.user.id;
  if(choice==='local'&&!validLocalPersonalData(localPayload?.db))throw new Error('Локальная конфликтующая копия не найдена или повреждена.');
  const {data:cloudData,error:readError}=await cloudClient.rpc('get_my_data_sync');
  if(readError)throw readError;
  requireSyncOwner(uid);
  if(choice==='local'){
   const previousBase=readPersonalBase();
   if(previousBase&&previousBase.uid!==uid)throw new Error('Локальные данные принадлежат другому аккаунту. Войди в него, прежде чем сохранять эту копию.');
   const expected=cloudRevisionOf(cloudData);
   const {data,error}=await cloudClient.rpc('save_my_data_sync',{p_payload:localPayload,p_expected_revision:expected});
   if(error)throw error;
   requireSyncOwner(uid);
   if(data?.conflict){profileStore.setItem('mzp_cloud_conflict_revision_v1',String(data.revision||0));throw new Error('Облачные данные снова изменились. Обе версии сохранены; повтори выбор.')}
   confirmPersonalSave(uid,expected,data);
  }else{
   if(!cloudData?.payload)throw new Error('В облаке нет сохранённой версии для восстановления.');
   const revision=cloudRevisionOf(cloudData);
   if(!sameCloudSnapshot(buildPersonalCloudPayload(),localPayload))throw new Error('Локальные данные изменились. Обе версии сохранены, повтори выбор.');
   applyPersonalCloudSnapshot(cloudData.payload,false);
   recordPersonalBase(uid,revision);
  }
  ['mzp_cloud_conflict_payload_v1','mzp_cloud_conflict_revision_v1','mzp_cloud_conflict_v1'].forEach(key=>profileStore.removeItem(key));
  personalCloudConflict=false;
  const changed=choice==='local'&&!sameCloudSnapshot(buildPersonalCloudPayload(),localPayload);
  profileStore.setItem('mzp_cloud_dirty',changed?'1':'0');
  personalCloudReady=true;
  if(changed)queuePersonalCloudSync();
  if(status)status.textContent=choice==='local'?'Локальная версия сохранена в облаке.':'Облачная версия восстановлена на этом устройстве.';
  setPersonalCloudStatus('Синхронизировано с облаком');
 }catch(error){
  console.error('Personal sync conflict resolution failed:',error);
  if(status)status.textContent=String(error?.message||'Не удалось разрешить конфликт.');
 }finally{
  personalCloudBusy=false;
  [localButton,cloudButton].forEach(button=>{if(button)button.disabled=false});
  refreshPersonalCloudConflictControls();
 }
}
function applyPersonalCloudSnapshot(payload,preserveLocalCounts=true,mergeGuest=false){
 if(payload?.schemaVersion!==1||!validLocalPersonalData(payload.db)||!Array.isArray(payload.db.tasks))throw new Error('Некорректная резервная копия');
 const keepPushEnabled=!!db.pushEnabled,restored=JSON.parse(JSON.stringify(payload.db));
 // Preserve counters from this device and its last known-good backup before applying an older cloud snapshot.
 const localSources=[];
 if(preserveLocalCounts){
  if(db&&typeof db==='object')localSources.push(db);
  const previousBackup=cloudUser?.id?readValidDataBackup(DATA_BACKUP_PREVIOUS_KEY,cloudUser.id):null;
  if(previousBackup&&previousBackup!==db)localSources.push(previousBackup);
 }
 restored.adhkarCounts=restored.adhkarCounts&&typeof restored.adhkarCounts==='object'&&!Array.isArray(restored.adhkarCounts)?restored.adhkarCounts:{};
 restored.history=restored.history&&typeof restored.history==='object'&&!Array.isArray(restored.history)?restored.history:{};
 let localDataAhead=mergeGuest;
 const validCounter=value=>Number.isFinite(Number(value))&&Number(value)>=0?Number(value):0;
 localSources.forEach(source=>{
  Object.entries(source.adhkarCounts&&typeof source.adhkarCounts==='object'?source.adhkarCounts:{}).forEach(([day,counts])=>{
   if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!counts||typeof counts!=='object'||Array.isArray(counts))return;
   restored.adhkarCounts[day]=restored.adhkarCounts[day]&&typeof restored.adhkarCounts[day]==='object'&&!Array.isArray(restored.adhkarCounts[day])?restored.adhkarCounts[day]:{};
   Object.entries(counts).forEach(([id,value])=>{
    const localCount=validCounter(value),cloudCount=validCounter(restored.adhkarCounts[day][id]);
    if(localCount>cloudCount){restored.adhkarCounts[day][id]=localCount;localDataAhead=true;}
   });
  });
  Object.entries(source.history&&typeof source.history==='object'?source.history:{}).forEach(([day,value])=>{
   const localCount=validCounter(value),cloudCount=validCounter(restored.history[day]);
   if(localCount>cloudCount){restored.history[day]=localCount;localDataAhead=true;}
  });
 });
 restored.pushEnabled=keepPushEnabled;
 restored.items=restored.items.filter(x=>x&&typeof x==='object').map((x,i)=>({...x,id:x.id??i+1,counts:x.counts&&typeof x.counts==='object'&&!Array.isArray(x.counts)?x.counts:{}}));
 // Index once for both the live profile and its recovery snapshot.
 const byId=new Map(restored.items.map(item=>[String(item.id),item]));
 if(mergeGuest){
  for(const item of db.items){
   if(byId.has(String(item.id)))continue;
   const copy=JSON.parse(JSON.stringify(item));
   restored.items.push(copy);
   byId.set(String(copy.id),copy);
  }
  restored.nextId=restored.items.reduce((next,item)=>Math.max(next,(Number(item.id)||0)+1),Math.max(Number(db.nextId)||1,Number(restored.nextId)||1));
  const taskKey=task=>task?.id!=null?String(task.id):JSON.stringify(task);
  const keys=new Set(restored.tasks.map(taskKey));
  for(const task of db.tasks){
   const key=taskKey(task);
   if(keys.has(key))continue;
   restored.tasks.push(JSON.parse(JSON.stringify(task)));
   keys.add(key);
  }
  if(db.profileName&&!restored.profileName)restored.profileName=db.profileName;
 }
 localSources.forEach(source=>{
  (Array.isArray(source.items)?source.items:[]).forEach(localItem=>{
   const cloudItem=byId.get(String(localItem?.id));
   if(!cloudItem||!localItem||typeof localItem!=='object')return;
   Object.entries(localItem.counts&&typeof localItem.counts==='object'?localItem.counts:{}).forEach(([day,value])=>{
    const localCount=validCounter(value),cloudCount=validCounter(cloudItem.counts[day]);
    if(localCount>cloudCount){cloudItem.counts[day]=localCount;localDataAhead=true;}
   });
  });
 });
 // Reconcile daily zikr totals with item counters so personalAllTime cannot hide a larger saved count.
 const itemTotalsByDay=new Map();
 restored.items.forEach(item=>Object.entries(item.counts||{}).forEach(([day,value])=>{
  itemTotalsByDay.set(day,(itemTotalsByDay.get(day)||0)+validCounter(value));
 }));
 itemTotalsByDay.forEach((total,day)=>{
  const previous=validCounter(restored.history[day]);
  if(total>previous){restored.history[day]=total;localDataAhead=true;}
 });
 if(localDataAhead)profileStore.setItem('mzp_cloud_dirty','1');
 restored.tasks=restored.tasks.filter(x=>x&&typeof x==='object');
 restored.method=Number.isInteger(restored.method)?restored.method:14;restored.school=0;
 restored.latitudeAdjustmentMethod=[1,2,3].includes(restored.latitudeAdjustmentMethod)?restored.latitudeAdjustmentMethod:1;
 restored.soundEnabled=typeof restored.soundEnabled==='boolean'?restored.soundEnabled:true;
 restored.vibrationEnabled=typeof restored.vibrationEnabled==='boolean'?restored.vibrationEnabled:true;
 restored.soundVolume=Number.isFinite(Number(restored.soundVolume))?Math.max(0,Math.min(1,restored.soundVolume)):0.35;
 if(migrateDefaultZikrs(restored))profileStore.setItem('mzp_cloud_dirty','1');
 const nextFreeCount=Math.max(mergeGuest?freeTasbihCount:0,validCounter(payload.freeTasbihCount));
 profileStore.setItem('moyZikrPro',JSON.stringify(restored));
 profileStore.setItem('mzp_free_tasbih_count',String(nextFreeCount));
 db=restored;freeTasbihCount=nextFreeCount;
 saveSettingsBackup();
 $('soundEnabled').checked=db.soundEnabled;$('vibrationEnabled').checked=db.vibrationEnabled;
 $('soundVolume').value=Math.round(db.soundVolume*100);syncSoundVolumeVisual();
 syncThemeChoices();$('calcMethod').value=String(db.method||14);
 $('latitudeAdjustment').value=String(db.latitudeAdjustmentMethod||1);
 syncPrayerChoiceCards();
 applyTheme();render();renderPrayer();
}
