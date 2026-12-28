async function initPersonalCloudSync(){
 if(!PUSH_PROJECT_URL)return;
 if(!window.supabase?.createClient){
  // The Supabase SDK is loaded with async; wait for its onload event instead of
  // permanently skipping cloud initialization when this script runs first.
  const sdkReady=await new Promise(resolve=>{
   let settled=false;
   let timeout;
   const finish=()=>{
    if(settled)return;
    settled=true;
    clearTimeout(timeout);
    window.removeEventListener('mzp-supabase-ready',finish);
    resolve(!!window.supabase?.createClient);
   };
   timeout=setTimeout(finish,15000);
   window.addEventListener('mzp-supabase-ready',finish,{once:true});
  });
  if(!sdkReady){setPersonalCloudStatus('Облачная синхронизация недоступна');return}
 }
 try{
  if(cloudClient||leavingAccount)return;
  cloudClient=window.supabase.createClient(PUSH_PROJECT_URL,PUSH_ANON_KEY,{
   global:{fetch:(input,options)=>{
    // The SDK resolves the current bearer asynchronously, after an RPC starts.
    const url=new URL(input instanceof Request?input.url:input,location.href);
    if(url.origin!==new URL(PUSH_PROJECT_URL).origin)throw new Error('Неизвестный адрес сервиса');
    if(url.pathname.startsWith('/rest/v1/')&&
       (leavingAccount||accountId(storedUser())!==activeAccount)){
     throw new Error('Сессия изменилась. Операция отменена.');
    }
    return fetch(input,{...options,redirect:'error',cache:'no-store'});
   }},
   auth:{storage:sessionStorageAdapter,storageKey:authStorageKey,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  cloudClient.auth.onAuthStateChange((_event,session)=>{if(!profileMatches(session?.user))return;if(session?.user){cloudUser=session.user;refreshPasswordAuthPanel(session.user);setTimeout(()=>{refreshAdminPanelAccess();if($('personalCabinetSettings')?.open)loadRecoveredPersonalStats()},0)}else{cloudUser=null;recoveredPersonalRequest++;recoveredPersonalStats=null;recoveredPersonalUser=null;setTimeout(()=>{refreshAdminPanelAccess();renderAllTime()},0)}});
  await syncPersonalCloud();
  if(!leavingAccount)await Promise.all([loadPublishedAdhkar(),applyRuntimeAppSettings(),loadPublicAdCampaigns()]);
 }catch(error){console.warn('Personal cloud initialization failed:',error);setPersonalCloudStatus('Облако недоступно — данные сохранены на устройстве')}
}
// Cloud SDK loads asynchronously so an unavailable CDN cannot block local app startup.
// The regular startup call below handles the fast-CDN case; this event handles late loading.
window.addEventListener('mzp-supabase-ready',()=>{if(!cloudClient)initPersonalCloudSync()});
window.addEventListener('online',()=>{if(cloudClient){loadPublicAdCampaigns();syncPersonalCloud();if($('personalCabinetSettings')?.open)loadRecoveredPersonalStats()}});
window.addEventListener('pageshow',()=>{if(cloudClient&&navigator.onLine)loadPublicAdCampaigns()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&cloudClient&&navigator.onLine)loadPublicAdCampaigns()});
window.addEventListener('focus',()=>{if(cloudClient&&navigator.onLine){syncPersonalCloud();loadPublicAdCampaigns()}});
