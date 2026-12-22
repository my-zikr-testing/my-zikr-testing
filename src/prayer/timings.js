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

let pendingPrayerRequest, nextPrayerRetry=0;
function refreshPrayerForCurrentDate(){
 if(document.hidden||!navigator.onLine||pendingPrayerRequest||Date.now()<nextPrayerRetry)return;
 if(!Number.isFinite(db.coords?.lat)||!Number.isFinite(db.coords?.lon))return;
 if(db.prayerDate===localPrayerDate()&&validPrayerTimes(db.prayerTimes))return;
 nextPrayerRetry=Date.now()+300000;
 return loadPrayer(db.coords.lat,db.coords.lon);
}
function loadPrayer(lat,lon){
 const date=localPrayerDate(),method=db.method||14;
 const params=new URLSearchParams({latitude:lat,longitude:lon,method,school:0,latitudeAdjustmentMethod:db.latitudeAdjustmentMethod||1});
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
  const response=await fetch(request.url,{signal:request.controller.signal});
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
