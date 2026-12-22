function saveSettingsBackup(){
 try{
  profileStore.setItem(SETTINGS_BACKUP_KEY,JSON.stringify({
   maghrib:db.maghrib,coords:db.coords||null,method:db.method||14,latitudeAdjustmentMethod:db.latitudeAdjustmentMethod||1,
   prayerTimes:db.prayerTimes||null,prayerDate:db.prayerDate||null,
   pushEnabled:!!db.pushEnabled,reminders:db.reminders||{}
  }));
 }catch(error){console.warn('Settings backup could not be saved',error)}
}
function persist(renderNow=true){
 createLocalDataBackup();
 profileStore.setItem('moyZikrPro',JSON.stringify(db));
 saveSettingsBackup();
 if(PUSH_PROJECT_URL){profileStore.setItem('mzp_cloud_dirty','1');queuePersonalCloudSync()}
 if(renderNow)render();
}
