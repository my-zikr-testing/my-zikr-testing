// Device-local calendar for AlAdhan and push. Progress uses Moscow time.
const prayerKeys=['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha'];
function localPrayerDate(now=new Date()){
 return [now.getDate(),now.getMonth()+1,now.getFullYear()].map(n=>String(n).padStart(2,'0')).join('-');
}
function validPrayerTimes(times){
 return prayerKeys.every(key=>typeof times?.[key]==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(times[key]));
}
function parsePrayerTimes(timings){
 const clean={};
 for(const key of prayerKeys){
  const time=timings?.[key];
  if(typeof time!=='string')throw Error('Missing timing');
  clean[key]=time.split(/\s/,1)[0];
 }
 if(!validPrayerTimes(clean))throw Error('Invalid timing');
 return clean;
}

// Keep the calendar device-local, outside cloud snapshots and reading history.
const prayerCacheKey='azkar_prayer_calendar_v1';
let calendarAttempt='',calendarRetry=0;
function prayerParams(lat,lon){
 return new URLSearchParams({latitude:lat,longitude:lon,method:db.method||14,school:0,latitudeAdjustmentMethod:db.latitudeAdjustmentMethod||1});
}
function savedCalendar(key){
 try{
  const cache=JSON.parse(profileStore.getItem(prayerCacheKey));
  if(cache?.key===key&&cache.days)return cache.days;
 }catch{}
 return {};
}
// Coordinates belong only in the request to the selected timetable service.
function fetchTimetable(url,signal){
 return fetch(url,{signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
}
async function preparePrayerCalendar(){
 if(!navigator.onLine||!db.coords)return;
 const key=String(prayerParams(db.coords.lat,db.coords.lon));
 const now=new Date(),end=new Date(now);
 end.setDate(now.getDate()+7);
 const attempt=key+'/'+localPrayerDate(now);
 if(calendarAttempt===attempt&&Date.now()<calendarRetry)return;
 calendarAttempt=attempt;
 calendarRetry=Date.now()+3600000;
 const months=new Set([localPrayerDate(now).slice(3),localPrayerDate(end).slice(3)]);
 const days=savedCalendar(key);
 for(const month of months){
  const [m,y]=month.split('-');
  const last=new Date(+y,+m,0);
  if(validPrayerTimes(days[localPrayerDate(last)])&&validPrayerTimes(days['01-'+month]))continue;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  try{
   const response=await fetchTimetable('https://api.aladhan.com/v1/calendar/'+y+'/'+Number(m)+'?'+key,controller.signal);
   if(!response.ok)continue;
   const result=await response.json();
   if(result.code!==200||!Array.isArray(result.data))continue;
   if(!db.coords||key!==String(prayerParams(db.coords.lat,db.coords.lon)))return;
   for(const row of result.data){
    const date=row?.date?.gregorian?.date;
    if(typeof date!=='string'||date.slice(3)!==month||!/^\d{2}-/.test(date))continue;
    try{days[date]=parsePrayerTimes(row.timings)}catch{}
   }
   for(const date in days)if(!months.has(date.slice(3)))delete days[date];
   profileStore.setItem(prayerCacheKey,JSON.stringify({key,days}));
   renderPrayer();
  }catch{/* Daily timings remain available if the calendar cannot be saved. */}
  finally{clearTimeout(timeout)}
 }
}
let pendingPrayerRequest, nextPrayerRetry=0;
let lastPrayerDay='';

function refreshPrayerForCurrentDate(){
 if(document.hidden)return;
 const today=localPrayerDate();
 if(lastPrayerDay!==today){lastPrayerDay=today;nextPrayerRetry=0;renderPrayer()}
 if(pendingPrayerRequest)return;
 if(!Number.isFinite(db.coords?.lat)||!Number.isFinite(db.coords?.lon))return;
 if(db.prayerDate===today&&validPrayerTimes(db.prayerTimes)){preparePrayerCalendar();return}
 const {lat,lon}=db.coords;
 const saved=savedCalendar(String(prayerParams(lat,lon)))[today];
 if(validPrayerTimes(saved)){
  Object.assign(db,{prayerTimes:saved,prayerDate:today,maghrib:saved.Maghrib});
  persist();
  preparePrayerCalendar();
  return;
 }
 if(!navigator.onLine||Date.now()<nextPrayerRetry)return;
 nextPrayerRetry=Date.now()+300000;
 return loadPrayer(db.coords.lat,db.coords.lon);
}
function loadPrayer(lat,lon){
 const date=localPrayerDate(),method=db.method||14;
 const params=prayerParams(lat,lon);
 if(!navigator.onLine){
  pendingPrayerRequest?.controller.abort();
  const message='Для обновления расписания подключитесь к интернету.';
  setPrayerStatus(message);toast(message);return;
 }
 const url='https://api.aladhan.com/v1/timings/'+date+'?'+params;
 // Startup, push restoration and a manual refresh can need the same data.
 if(pendingPrayerRequest?.url===url)return pendingPrayerRequest.result;
 pendingPrayerRequest?.controller.abort();
 const request={url,controller:new AbortController()};
 pendingPrayerRequest=request;
 request.result=fetchPrayer(request,{lat,lon,date,method});
 return request.result;
}
async function fetchPrayer(request,{lat,lon,date,method}){
 const timeout=setTimeout(()=>request.controller.abort(),15000);
 try{
  setPrayerStatus('Загружаем расчётное расписание…');
  const response=await fetchTimetable(request.url,request.controller.signal);
  if(!response.ok)throw Error('network');
  const result=await response.json();
  if(request!==pendingPrayerRequest)return;
  if(date!==localPrayerDate()){nextPrayerRetry=0;return}
  if(result.code!==200||request.controller.signal.aborted)throw Error('api');
  const clean=parsePrayerTimes(result.data.timings);
  nextPrayerRetry=0;
  Object.assign(db,{prayerTimes:clean,prayerDate:date,maghrib:clean.Maghrib,coords:{lat,lon}});
  persist();
  setPrayerStatus(`Расчёт AlAdhan, метод ${method}. Магриб: ${clean.Maghrib}. Сверь расписание с местной мечетью.`);
  preparePrayerCalendar();
  toast('Расписание обновлено');
 }catch(error){
  if(request!==pendingPrayerRequest)return;
  setPrayerStatus('Не удалось загрузить расписание. Проверь доступ к геолокации и подключение к интернету.');
  toast('Ошибка загрузки расписания');
 }finally{
  clearTimeout(timeout);
  if(pendingPrayerRequest===request)pendingPrayerRequest=null;
 }
}
