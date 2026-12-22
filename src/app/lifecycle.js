// One foreground clock for the daily boundary, schedule and visible statistics.
// Restart from wall time after suspension, without replaying missed ticks.
let displayedPeriod, dailyClock, prayerClock;
function refreshDailyPeriod(){
 const key=periodKey();
 if(key!==displayedPeriod){
  displayedPeriod=key;
  render();
 }
 refreshPrayerForCurrentDate();
}
function refreshVisibleData(){
 if(document.hidden)return;
 refreshDailyPeriod();
 if(currentPage==='adhkar'||currentPage==='dashboard')loadCommunityStats();
 if(currentPage==='dashboard')dailyView.refreshDate();
 refreshRamadanCountdown();
 if(!PUSH_PROJECT_URL)checkStandReminders();
}
function syncPrayerClock(){
 clearInterval(prayerClock);
 if(!document.hidden&&(currentPage==='namaz'||currentPage==='dashboard')){
  renderPrayer();
  prayerClock=setInterval(updatePrayerCountdown,1000);
 }
}
function syncForeground(){
 clearInterval(dailyClock);
 syncPrayerClock();
 if(document.hidden)return;
 dailyClock=setInterval(refreshVisibleData,15000);
 refreshVisibleData();
 if(profileStore.getItem(COMMUNITY_SNAPSHOT_DIRTY_KEY)==='1')scheduleCommunitySnapshotSync();
}
function startForeground(){
 displayedPeriod=periodKey();
 document.addEventListener('visibilitychange',syncForeground);
 window.addEventListener('pageshow',event=>{if(event.persisted)syncForeground()});
 window.addEventListener('online',refreshVisibleData);
 syncForeground();
}
