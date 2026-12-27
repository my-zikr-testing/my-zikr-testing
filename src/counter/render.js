function render(){
 const key=periodKey();
 syncDailyHistory(key);
 renderZikrList(key);
 renderAdhkar(key);
 dailyView.progress(key);
 if(!PUSH_PROJECT_URL&&['adhkar','dashboard'].includes(currentPage))stand.refreshStats();

$('calcMethod').value=String(db.method||14);$('latitudeAdjustment').value=String(db.latitudeAdjustmentMethod||1);syncPrayerChoiceCards();syncThemeChoices();$('soundEnabled').checked=db.soundEnabled!==false;$('soundVolume').value=Math.round((Number.isFinite(Number(db.soundVolume))?Number(db.soundVolume):0.35)*100);syncSoundVolumeVisual();renderPrayer();$('offlineStatus').textContent=navigator.onLine?'Онлайн':'Офлайн'}
