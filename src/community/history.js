const COMMUNITY_SNAPSHOT_DIRTY_KEY='mzp_community_snapshot_dirty_v1';
let communitySnapshotSyncTimer=null,communitySnapshotSyncBusy=false;
function scheduleCommunitySnapshotSync(){
 if(!PUSH_PROJECT_URL)return;
 try{profileStore.setItem(COMMUNITY_SNAPSHOT_DIRTY_KEY,'1')}catch(_){}
 if(communitySnapshotSyncTimer)clearTimeout(communitySnapshotSyncTimer);
 communitySnapshotSyncTimer=setTimeout(()=>{
  communitySnapshotSyncTimer=null;
  syncCommunityPersonalHistory().catch(error=>console.warn('Community activity snapshot remains queued:',error));
 },1200);
}
async function syncCommunityPersonalHistory(){
 if(!PUSH_PROJECT_URL)return;
 if(communitySnapshotSyncBusy){try{profileStore.setItem(COMMUNITY_SNAPSHOT_DIRTY_KEY,'1')}catch(_){};return null}
 communitySnapshotSyncBusy=true;
 const personal=personalAllTime(),date=communityDateKey(),installationId=getCommunityInstallationId();
 const zikrTotal=Math.max(0,Math.trunc(Number(personal.zikr)||0));
 const azkarTotal=Math.max(0,Math.trunc(Number(personal.azkar)||0));
 const zikrToday=Math.max(0,Math.trunc(Number(personal.todayZikr)||0));
 const azkarToday=Math.max(0,Math.trunc(Number(personal.todayAzkar)||0));
 try{
  if(zikrTotal>0||azkarTotal>0){
   const historyResponse=await fetch(COMMUNITY_STATS_URL+'sync_community_activity_history',{
    method:'POST',
    headers:{'Content-Type':'application/json','apikey':PUSH_ANON_KEY},
    body:JSON.stringify({p_installation_id:installationId,p_zikr_repeats:zikrTotal,p_azkar_repeats:azkarTotal}),
    cache:'no-store'
   });
   if(!historyResponse.ok)throw Error('Lifetime sync HTTP '+historyResponse.status);
  }
  let result=null;
  if(zikrToday>0||azkarToday>0){
   const dailyResponse=await fetch(COMMUNITY_STATS_URL+'sync_community_activity_snapshot',{
    method:'POST',
    headers:{'Content-Type':'application/json','apikey':PUSH_ANON_KEY},
    body:JSON.stringify({p_installation_id:installationId,p_activity_date:date,p_zikr_repeats:zikrToday,p_azkar_repeats:azkarToday}),
    cache:'no-store'
   });
   if(!dailyResponse.ok)throw Error('Daily snapshot sync HTTP '+dailyResponse.status);
   result=await dailyResponse.json();
  }
  const latest=personalAllTime();
  if(latest.zikr===zikrTotal&&latest.azkar===azkarTotal&&latest.todayZikr===zikrToday&&latest.todayAzkar===azkarToday){
   try{profileStore.removeItem(COMMUNITY_SNAPSHOT_DIRTY_KEY)}catch(_){}
  }else{
   scheduleCommunitySnapshotSync();
  }
  return result;
 }finally{
  communitySnapshotSyncBusy=false;
 }
}
window.addEventListener('online',()=>{
 if(profileStore.getItem(COMMUNITY_SNAPSHOT_DIRTY_KEY)==='1')scheduleCommunitySnapshotSync();
});
async function requestAllTime(){
 if(!PUSH_PROJECT_URL){
  stand.refreshStats();
  $('globalTotalsStatus').textContent='Учитываются только тестовые профили в этом браузере.';
  renderAllTime();
  return;
 }
 const date=communityDateKey();
 if(allTimeLoading)return;
 if(allTimeFetchedAt>0&&Date.now()-allTimeFetchedAt<60*1000){
  $('globalTotalsStatus').textContent='Шкалы показывают долю сегодняшних результатов в общих показателях.';
  renderAllTime();
  return;
 }
 if(!navigator.onLine){
  $('globalTotalsStatus').textContent='Нет интернета. Личная статистика доступна по сохранённой истории.';
  renderAllTime();
  return;
 }
 allTimeLoading=true;
 $('globalTotalsStatus').textContent='Получаем суммарные данные сообщества…';
 try{
  try{await syncCommunityPersonalHistory()}catch(syncError){console.warn('Personal activity history sync deferred:',syncError)}
  const response=await fetch(COMMUNITY_STATS_URL+'get_community_stats_all_time',{method:'POST',headers:{'Content-Type':'application/json','apikey':PUSH_ANON_KEY},body:'{}',cache:'no-store'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const totals=parseCommunityTotals(await response.json());
  if(!totals)throw Error('Missing totals');
  allTimeCommunity=totals;
  allTimeFetchedAt=Date.now();
  try{profileStore.setItem(COMMUNITY_LIFETIME_CACHE_KEY,JSON.stringify({data:totals,fetchedAt:allTimeFetchedAt}))}catch(_){}
  $('globalTotalsStatus').textContent='Шкалы показывают долю сегодняшних результатов в общих показателях.';
  try{profileStore.setItem(COMMUNITY_LIFETIME_CHECK_KEY,date)}catch(_){}
 }catch(error){
  if(!allTimeCommunity)$('globalTotalsStatus').textContent='Не удалось загрузить общую статистику. Проверь интернет и открой этот раздел ещё раз.';
  console.warn('All-time totals unavailable',error);
 }finally{
  allTimeLoading=false;renderAllTime();
 }
}
$('statsExpandButton').addEventListener('click',()=>{
 const button=$('statsExpandButton'),opened=button.getAttribute('aria-expanded')!=='true';
 button.setAttribute('aria-expanded',String(opened));
 button.setAttribute('aria-label',opened?'Свернуть статистику':'Раскрыть статистику за всё время');
 $('statsExpandPanel').classList.toggle('open',opened);
 $('statsExpandPanel').setAttribute('aria-hidden',String(!opened));
 if(opened){
  $('azCommunity').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  if(!PUSH_PROJECT_URL)showCommunityWeek();
  renderAllTime();requestAllTime();loadRecoveredPersonalStats();
 }
});
