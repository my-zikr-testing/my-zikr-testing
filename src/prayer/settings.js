// The original selects stay as the source of truth for storage and prayer calculations.
// Radio cards provide a branded native-keyboard-accessible interface on iPhone, Android and desktop.
function syncPrayerChoiceCards(){
 for(const [selectId,radioName,labelId] of [['calcMethod','mzpPrayerMethodChoice','mzpMethodAccordionValue'],['latitudeAdjustment','mzpLatitudeChoice','mzpLatitudeAccordionValue']]){
  const selected=$(selectId).value;
  const radios=[...document.querySelectorAll('input[name="'+radioName+'"]')];
  radios.forEach(input=>{input.checked=input.value===selected});
  const chosen=radios.find(input=>input.checked);
  const label=chosen?.closest('.mzpCategory')?.querySelector('.mzpCategoryContent span:nth-of-type(1)');
  const summary=$(labelId);
  if(summary&&label)summary.textContent=label.textContent.trim();
 }
}
syncPrayerChoiceCards();
async function savePrayerCalculationSettings(){
 const method=Number($('calcMethod').value)||14,adjustment=Number($('latitudeAdjustment').value)||1;
 if(method!==Number(db.method||14)||adjustment!==Number(db.latitudeAdjustmentMethod||1)){
  db.prayerTimes=null;db.prayerDate=null;
 }
 db.method=method;db.school=0;db.latitudeAdjustmentMethod=adjustment;
 syncPrayerChoiceCards();persist(false);renderPrayer();
 if(db.coords)await loadPrayer(db.coords.lat,db.coords.lon);
 if(db.pushEnabled)toast('Настройки сохранены. Переподключи уведомления для обновления расписания на сервере.')}
$('calcMethod').onchange=savePrayerCalculationSettings;$('latitudeAdjustment').onchange=savePrayerCalculationSettings;
document.querySelectorAll('input[name="mzpPrayerMethodChoice"],input[name="mzpLatitudeChoice"]').forEach(input=>{
 input.addEventListener('change',()=>{
  if(!input.checked)return;
  const select=input.name==='mzpPrayerMethodChoice'?$('calcMethod'):$('latitudeAdjustment');
  if(select.value===input.value)return;
  select.value=input.value;
  select.dispatchEvent(new Event('change',{bubbles:true}));
 });
});
function setPrayerStatus(message){document.querySelectorAll('[data-prayer-status]').forEach(node=>{node.textContent=message})}
$('locatePrayer').onclick=()=>{if(!navigator.geolocation){toast('Геолокация недоступна');return}setPrayerStatus('Запрашиваем разрешение на геолокацию…');navigator.geolocation.getCurrentPosition(pos=>loadPrayer(pos.coords.latitude,pos.coords.longitude),()=>{setPrayerStatus('Доступ к геолокации не получен. Разреши геолокацию и повтори попытку.');toast('Не удалось определить местоположение')},{enableHighAccuracy:false,timeout:12000,maximumAge:3600000})};
$('refreshPrayer').onclick=()=>{if(db.coords)loadPrayer(db.coords.lat,db.coords.lon);else navigate('settings')};
