const SETTINGS_BACKUP_KEY='mzp_settings_backup_v1';
// Rotating local recovery snapshots. Never overwrite the last known-good snapshot
// until the current database has been serialized and validated successfully.
const DATA_BACKUP_KEY='mzp_data_backup_v1';
const DATA_BACKUP_PREVIOUS_KEY='mzp_data_backup_previous_v1';
function validLocalPersonalData(data){
 return Boolean(data&&typeof data==='object'&&Array.isArray(data.items)
  &&data.items.every(item=>item&&typeof item==='object'&&!Array.isArray(item)&&typeof item.name==='string')
  &&(data.tasks===undefined||Array.isArray(data.tasks))
  &&(data.history===undefined||Boolean(data.history&&typeof data.history==='object'&&!Array.isArray(data.history))));
}
function createLocalDataBackup(){
 try{
  const raw=profileStore.getItem('moyZikrPro');
  if(!raw)return false;
  const parsed=JSON.parse(raw);
  if(!validLocalPersonalData(parsed))return false;
  let owner=null;try{owner=JSON.parse(profileStore.getItem('mzp_cloud_base_v2')||'null')?.uid||null;}catch(_){}
  const snapshot=JSON.stringify({schemaVersion:1,savedAt:new Date().toISOString(),owner,data:parsed});
  const current=profileStore.getItem(DATA_BACKUP_KEY);
  if(current){
   try{const check=JSON.parse(current);if(check&&check.schemaVersion===1&&validLocalPersonalData(check.data))profileStore.setItem(DATA_BACKUP_PREVIOUS_KEY,current);}catch(_){}
  }
  profileStore.setItem(DATA_BACKUP_KEY,snapshot);
  return true;
 }catch(error){console.warn('Local recovery snapshot could not be saved',error);return false}
}

const dayNames=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
const todayKey=()=>new Date().toLocaleDateString('en-CA');
const defaults=[
['СубхьаналлохI','سبحان الله','«Пречист Аллах»',99,'custom'],
['Ла илахIа иллалохI','لا إله إلا الله','«Нет божества, достойного поклонения, кроме Аллаха»',99,'custom'],
['АстагIфируллохI','أستغفر الله','«Прошу прощения у Аллаха»',99,'custom'],
['АллахIу Акбар','الله أكبر','«Аллах Велик»',99,'custom'],
['АльхIамдуллахI','الحمد لله','«Хвала Аллаху»',99,'custom'],
['Ла хьавла вала къуввата илла биллах1','لا حول ولا قوة إلا بالله','«Нет силы и мощи ни у кого, кроме Аллаха»',99,'custom']
];
function readValidDataBackup(key,owner){
 try{
  const raw=profileStore.getItem(key);if(!raw)return null;
  const snapshot=JSON.parse(raw),data=snapshot&&snapshot.data;
  if(!snapshot||snapshot.schemaVersion!==1||!validLocalPersonalData(data)||(owner!==undefined&&snapshot.owner!==owner))return null;
  return data;
 }catch(_){return null}
}
let db;
try{db=JSON.parse(profileStore.getItem('moyZikrPro'))}catch(e){}
if(!validLocalPersonalData(db)){
 const recovered=readValidDataBackup(DATA_BACKUP_KEY)||readValidDataBackup(DATA_BACKUP_PREVIOUS_KEY);
 if(recovered){db=recovered;try{profileStore.setItem('moyZikrPro',JSON.stringify(db));console.warn('AZKAR: recovered personal data from a local backup.')}catch(error){console.warn('Recovered data could not be written to primary storage',error)}}
 else db=null;
}
// Startup without a write must not rotate either local recovery slot.
if(db&&(!(Number(db.defaultZikrCatalogVersion)>=2)||!readValidDataBackup(DATA_BACKUP_KEY)))createLocalDataBackup();
if(!db){
  // Автоматическая миграция данных из предыдущих прототипов.
  let legacy=null;
  try{legacy=JSON.parse(profileStore.getItem('myZikrV2'))||JSON.parse(profileStore.getItem('myZikrData'))}catch(e){}
  if(legacy&&Array.isArray(legacy.items)){
    const k=new Date().toLocaleDateString('en-CA');
    db={version:3,items:legacy.items.map((x,i)=>({id:Number(x.id)||i+1,name:x.name||'Зикр',arabic:x.arabic||'',translation:x.translation||'',target:Number(x.target)||100,group:['custom','morning','evening'].includes(x.group)?x.group:'custom',counts:x.counts&&typeof x.counts==='object'?x.counts:{[k]:Number(x.count)||0}})),tasks:legacy.tasks||[],history:legacy.history||{},nextId:Math.max(1,...legacy.items.map(x=>Number(x.id)||0))+1,maghrib:legacy.maghrib||'18:00',coords:legacy.coords||null,method:legacy.method||14,streak:legacy.streak||0,lastActive:legacy.lastActive||null,theme:legacy.theme||'system',reminders:legacy.reminders||{morning:'07:00',evening:'20:00',enabled:false},prayerTimes:legacy.prayerTimes||null,prayerDate:legacy.prayerDate||null};
  }else db={version:3,items:defaults.map((a,i)=>({id:i+1,name:a[0],arabic:a[1],translation:a[2],target:a[3],group:a[4],counts:{}})),tasks:[],history:{},nextId:7,maghrib:'18:00',coords:null,method:14,streak:0,lastActive:null,theme:'system',reminders:{morning:'07:00',evening:'20:00',enabled:false},prayerTimes:null,prayerDate:null};
}
// The startup snapshot was handled before migration.
if(!Array.isArray(db.items))db.items=[];
// Обновление стандартных зикров: сохраняем счётчики и настройки пользователя.
// Однократная миграция встроенного каталога для старых установок и облачных копий.
// Не трогаем счётчики, пользовательские зикры и пользовательские настройки целей.
function migrateDefaultZikrs(data){
 if(!data||!Array.isArray(data.items)||Number(data.defaultZikrCatalogVersion)>=2)return false;
 const recognized=[
  {aliases:['Субханаллах','СубханаЛлах','СубхьаналлохI'],index:0},
  {aliases:['Ля иляха илляллах','Ла илахIа иллалохI'],index:1},
  {aliases:['Астагфируллах','АстагIфируллохI'],index:2},
  {aliases:['Аллаху Акбар','АллахIу Акбар'],index:3},
  {aliases:['Альхамдулиллях','АльхIамдуллахI'],index:4}
 ];
 let count=0;
 recognized.forEach(spec=>{
  const item=data.items.find(x=>x&&spec.aliases.includes(x.name));
  if(!item)return;
  count++;
  const def=defaults[spec.index];
  item.name=def[0];item.arabic=def[1];item.translation=def[2];
 });
 // В ранней миграции этот зикр добавлялся только при 4 совпадениях, но
 // флаг завершения выставлялся даже когда ни один новый зикр не был добавлен.
 if(count>0&&!data.items.some(x=>x&&(x.name===defaults[5][0]||x.arabic===defaults[5][1]))){
  const next=Math.max(Number(data.nextId)||1,...data.items.map(x=>(Number(x?.id)||0)+1));
  data.items.push({id:next,name:defaults[5][0],arabic:defaults[5][1],translation:defaults[5][2],target:99,group:'custom',counts:{}});
  data.nextId=next+1;
 }
 data.defaultZikrCatalogVersion=2;
 return true;
}
if(migrateDefaultZikrs(db)){
 profileStore.setItem('moyZikrPro',JSON.stringify(db));
 profileStore.setItem('mzp_cloud_dirty','1');
}
if(!Array.isArray(db.tasks))db.tasks=[];if(!db.history||typeof db.history!=='object'||Array.isArray(db.history))db.history={};if(!db.adhkarCounts||typeof db.adhkarCounts!=='object'||Array.isArray(db.adhkarCounts))db.adhkarCounts={};db.items=db.items.filter(x=>x&&typeof x==='object').map((x,i)=>({...x,id:x.id??i+1,name:String(x.name||'Зикр'),target:Math.max(1,Number(x.target)||100),counts:x.counts&&typeof x.counts==='object'&&!Array.isArray(x.counts)?x.counts:{},group:['custom','morning','evening'].includes(x.group)?x.group:'custom'}));db.tasks=db.tasks.filter(x=>x&&typeof x==='object').map((x,i)=>({...x,id:x.id??i+1,days:Array.isArray(x.days)?x.days:[0,1,2,3,4,5,6]}));db.maghrib||='18:00';db.method=Number.isInteger(db.method)&&db.method!==99?db.method:14;db.school=0;db.latitudeAdjustmentMethod=Number.isInteger(db.latitudeAdjustmentMethod)&&[1,2,3].includes(db.latitudeAdjustmentMethod)?db.latitudeAdjustmentMethod:1;db.nextId=Math.max(Number(db.nextId)||1,...db.items.map(x=>(Number(x.id)||0)+1));db.reminders||={morning:'07:00',evening:'20:00',enabled:false};db.reminders.morning=db.reminders.morning||'07:00';db.reminders.evening=db.reminders.evening||'20:00';db.reminders.morningEnabled=typeof db.reminders.morningEnabled==='boolean'?db.reminders.morningEnabled:!!db.reminders.enabled;db.reminders.eveningEnabled=typeof db.reminders.eveningEnabled==='boolean'?db.reminders.eveningEnabled:!!db.reminders.enabled;db.reminders.days=Array.isArray(db.reminders.days)?db.reminders.days:[0,1,2,3,4,5,6];
try{
 const savedSettings=JSON.parse(profileStore.getItem('mzp_settings_backup_v1')||'null');
 if(savedSettings&&typeof savedSettings==='object'){
  if(savedSettings.maghrib)db.maghrib=savedSettings.maghrib;
  if(savedSettings.coords&&typeof savedSettings.coords.lat==='number'&&typeof savedSettings.coords.lon==='number')db.coords=savedSettings.coords;
  if(Number.isInteger(savedSettings.method)&&savedSettings.method!==99)db.method=savedSettings.method;
  db.school=0;
  if(Number.isInteger(savedSettings.latitudeAdjustmentMethod)&&[1,2,3].includes(savedSettings.latitudeAdjustmentMethod))db.latitudeAdjustmentMethod=savedSettings.latitudeAdjustmentMethod;
  if(savedSettings.prayerTimes&&typeof savedSettings.prayerTimes==='object')db.prayerTimes=savedSettings.prayerTimes;
  if(savedSettings.prayerDate)db.prayerDate=savedSettings.prayerDate;
  if(typeof savedSettings.pushEnabled==='boolean')db.pushEnabled=savedSettings.pushEnabled;
  if(savedSettings.reminders&&typeof savedSettings.reminders==='object')db.reminders={...db.reminders,...savedSettings.reminders};
 }
}catch(error){console.warn('Saved settings backup could not be restored',error)}

let currentPage='dashboard', cloudClient=null, cloudUser=null, lastReminderDate=null, freeTasbihCount=Math.max(0,Number(profileStore.getItem('mzp_free_tasbih_count'))||0);
