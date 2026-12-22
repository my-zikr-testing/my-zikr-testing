// One immutable storage prefix per open page. Switching profiles always reloads
// before reading a different database, including in suspended tabs.
// The test origin never accepts production sessions or remote credentials.
const PUSH_PROJECT_URL='', PUSH_ANON_KEY='';
const authStorageKey='azkar_stand_auth_v1';
const standProfileKey='azkar_stand_active_v1';
const testProfile=localStorage.getItem(standProfileKey)||'owner';
const profileIndexKey='mzp_profiles_v1';
function storedUser(){
 try{return JSON.parse(localStorage.getItem(authStorageKey))?.user||null}catch(_){return null}
}
function accountId(user){return user?.id&&!user.is_anonymous?user.id:null}
function profileIndex(){
 const raw=localStorage.getItem(profileIndexKey);
 if(raw)return JSON.parse(raw);
 // Legacy backups and the primary record must remain together.
 let owner=null;
 try{owner=JSON.parse(localStorage.getItem('mzp_cloud_base_v2'))?.uid}catch(_){}
 const user=storedUser();
 if(user?.is_anonymous&&owner===user.id)owner=null;
 else owner=owner||accountId(user);
 const index={guest:'',accounts:{}};
 if(owner){
  index.accounts[owner]='';
  index.guest='mzp_guest_'+crypto.randomUUID()+':';
 }
 localStorage.setItem(profileIndexKey,JSON.stringify(index));
 return index;
}
function selectProfile(uid){
 const index=profileIndex();
 if(!uid)return index.guest;
 if(!Object.hasOwn(index.accounts,uid)){
  // Claim the guest dataset atomically, without copying or deleting its records.
  index.accounts[uid]=index.guest;
  index.guest='mzp_guest_'+crypto.randomUUID()+':';
  localStorage.setItem(profileIndexKey,JSON.stringify(index));
 }
 return index.accounts[uid];
}
let activeAccount=accountId(storedUser()),leavingAccount=false;
const profilePrefix=testProfile==='owner'?selectProfile(activeAccount):'azkar_stand_'+testProfile+':';
const profileStore={
 getItem:key=>localStorage.getItem(profilePrefix+key),
 setItem:(key,value)=>localStorage.setItem(profilePrefix+key,value),
 removeItem:key=>localStorage.removeItem(profilePrefix+key)
};
function reloadProfile(){
 document.documentElement.hidden=true;
 // Drop one-time login codes and fragments before reloading the application.
 history.replaceState(null,'',location.pathname);
 location.reload();
}
function profileMatches(user){
 // A late SDK callback must never claim guest data for a superseded session.
 const saved=storedUser();
 if(leavingAccount||user?.id!==saved?.id||accountId(user)!==accountId(saved))return false;
 const uid=accountId(user);
 if((activeAccount&&uid!==activeAccount)||selectProfile(uid)!==profilePrefix){
  leavingAccount=true;
  reloadProfile();
  return false;
 }
 activeAccount=uid;
 return true;
}
// A suspended tab may resume a refresh after another tab has signed out.
// Do not let that response recreate the previous session or erase a newer one.
const sessionStorageAdapter={
 getItem:key=>localStorage.getItem(key),
 setItem(key,value){
  if(leavingAccount)return;
  if(key===authStorageKey&&accountId(storedUser())!==activeAccount)return;
  localStorage.setItem(key,value);
 },
 removeItem(key){
  if(key===authStorageKey&&accountId(storedUser())!==activeAccount)return;
  localStorage.removeItem(key);
 }
};
function checkProfile(){
 if((localStorage.getItem(standProfileKey)||'owner')!==testProfile)reloadProfile();
}
window.addEventListener('storage',e=>{
 if(e.key===standProfileKey||e.key===authStorageKey||e.key===profileIndexKey||!e.key)checkProfile();
});
window.addEventListener('pageshow',checkProfile);
window.__azkarEarlyInstallPrompt=null;
window.__azkarInstallCompleted=false;
window.addEventListener('beforeinstallprompt',function(event){
 event.preventDefault();
 window.__azkarEarlyInstallPrompt=event;
 if(typeof window.__azkarRefreshInstallUI==='function')window.__azkarRefreshInstallUI();
});
window.addEventListener('appinstalled',function(){
 window.__azkarEarlyInstallPrompt=null;
 window.__azkarInstallCompleted=true;
 if(typeof window.__azkarRefreshInstallUI==='function')window.__azkarRefreshInstallUI();
});
(function(){
  try {
    var saved = JSON.parse(profileStore.getItem('moyZikrPro') || 'null');
    if (!saved) saved = JSON.parse(profileStore.getItem('myZikrV2') || profileStore.getItem('myZikrData') || 'null');
    var theme = saved && saved.theme ? saved.theme : 'system';
    var dark = theme === 'dark' || (theme === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#101916' : '#f3f6f4');
  } catch (e) {
    document.documentElement.dataset.theme = 'light';
  }
})();
