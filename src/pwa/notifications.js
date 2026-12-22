
let pushRegistrationCache=null,pushPublicKeyBytesCache=null,pushSubscriptionCache=null,pushPreparationError=null,pushPreparationPromise=null;
function withPushTimeout(promise,label,ms=20000){
 let timer;
 return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label)),ms)})]).finally(()=>clearTimeout(timer));
}
function preparePushDependencies(){
 if(!PUSH_PROJECT_URL)return;
 if(pushPreparationPromise)return pushPreparationPromise;
 pushPreparationPromise=(async()=>{
  try{
   const [registration,keyResponse]=await Promise.all([
    navigator.serviceWorker.ready,
    fetch(PUSH_PROJECT_URL+'/functions/v1/push?action=public-key',{headers:{apikey:PUSH_ANON_KEY}})
   ]);
   if(!keyResponse.ok)throw new Error('Не удалось получить публичный Push-ключ (HTTP '+keyResponse.status+').');
   const keyData=await keyResponse.json();
   if(!keyData.publicKey)throw new Error('Сервер не вернул публичный Push-ключ.');
   pushRegistrationCache=registration;
   pushPublicKeyBytesCache=base64UrlToBytes(keyData.publicKey);
   pushSubscriptionCache=await registration.pushManager.getSubscription();
   if(pushSubscriptionCache){
    const currentKey=new Uint8Array(pushSubscriptionCache.options.applicationServerKey);
    const matches=currentKey.length===pushPublicKeyBytesCache.length&&currentKey.every((value,index)=>value===pushPublicKeyBytesCache[index]);
    if(!matches){await pushSubscriptionCache.unsubscribe();pushSubscriptionCache=null;}
   }
   pushPreparationError=null;
   return true;
  }catch(error){pushPreparationError=error;pushPreparationPromise=null;console.warn('Push preparation failed',error);return false;}
 })();
 return pushPreparationPromise;
}

function base64UrlToBytes(value){const pad='='.repeat((4-value.length%4)%4);const base=(value+pad).replace(/-/g,'+').replace(/_/g,'/');const raw=atob(base);return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)))}
async function pushHeaders(){
 const headers={'Content-Type':'application/json',apikey:PUSH_ANON_KEY};
 if(activeAccount){
  const session=(await cloudClient?.auth.getSession())?.data?.session;
  if(!session?.access_token||session.user.id!==activeAccount)throw new Error('Войди повторно для настройки уведомлений.');
  headers.Authorization='Bearer '+session.access_token;
 }
 if(accountId(storedUser())!==activeAccount)throw new Error('Аккаунт изменился.');
 return headers;
}
function pushIdentity(){
 let deviceSecret=profileStore.getItem('mzp_push_device_secret');
 if(!deviceSecret){
  deviceSecret=randomSecret();
  profileStore.setItem('mzp_push_device_secret',deviceSecret);
 }
 return {installationId:getInstallationId(),deviceSecret};
}
function rotatePushIdentity(){
 profileStore.setItem('mzp_push_installation',crypto.randomUUID());
 profileStore.setItem('mzp_push_device_secret',randomSecret());
}
async function detachAccountPush(){
 if(!PUSH_PROJECT_URL)return;
 if(!db.pushEnabled||!('serviceWorker' in navigator))return;
 const reg=await navigator.serviceWorker.getRegistration();
 const subscription=await reg?.pushManager?.getSubscription();
 if(subscription)await subscription.unsubscribe();
 pushSubscriptionCache=null;
 if(navigator.onLine){
  const response=await fetch(PUSH_PROJECT_URL+'/functions/v1/push',{method:'POST',headers:await pushHeaders(),
   body:JSON.stringify({action:'unregister',...pushIdentity()}),signal:AbortSignal.timeout(2500)});
  if(response.ok)rotatePushIdentity();
 }
}
function getInstallationId(){let id=profileStore.getItem('mzp_push_installation');if(!id){id=crypto.randomUUID();profileStore.setItem('mzp_push_installation',id)}return id}
function pushErrorText(value){
 if(value==null)return 'Неизвестная ошибка';
 if(typeof value==='string')return value;
 if(value.message)return String(value.message);
 if(value.error){const nested=value.error;if(typeof nested==='string')return nested;if(nested.message)return String(nested.message);try{return JSON.stringify(nested)}catch(_){}}
 try{return JSON.stringify(value)}catch(_){return String(value)}
}
function updatePushControl(){
 const button=$('toggleReminders');
 if(!button)return;
 const enabled=!!db.pushEnabled;
 button.textContent=enabled?'Выключить уведомления':'Включить уведомления';
 button.setAttribute('aria-pressed',enabled?'true':'false');
 button.classList.toggle('mzpPushEnabled',enabled);
}
updatePushControl();
async function enableAutomaticPush(){
 if(!PUSH_PROJECT_URL)return;
 const status=$('reminderStatus');
 if(!window.isSecureContext||!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window)){status.textContent='Этот браузер не поддерживает Web Push. Открой установленное приложение на современном устройстве.';return}
 const isIOS=/iPhone|iPad|iPod/i.test(navigator.userAgent);
 const isStandalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 if(isIOS&&!isStandalone){status.textContent='На iPhone Web Push работает только в приложении, добавленном на экран «Домой». Открой приложение с иконки на экране «Домой», не во вкладке Safari.';return}
 let stage='подготовка';
 try{
  if(!pushRegistrationCache||!pushPublicKeyBytesCache){
   status.textContent='Подготавливаем восстановление уведомлений…';
   const prepared=await preparePushDependencies();
   if(!prepared||!pushRegistrationCache||!pushPublicKeyBytesCache){
    throw new Error('Не удалось подготовить Push-службу. Проверь интернет и повтори попытку.');
   }
  }
  stage='разрешение уведомлений';status.textContent='Запрашиваем разрешение на уведомления…';
  const permission=await Notification.requestPermission();
  if(permission!=='granted'){status.textContent='Разрешение на уведомления не получено. Разреши их в настройках iPhone.';return}
  stage='создание Push-подписки';
  let subscription=pushSubscriptionCache;
  if(!subscription){
   status.textContent='Разрешение получено. Создаём Push-подписку на устройстве…';
   subscription=await withPushTimeout(pushRegistrationCache.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushPublicKeyBytesCache}),'iPhone не завершил создание Push-подписки за 20 секунд. Проверь, что приложение открыто с иконки на экране «Домой», и повтори попытку.',20000);
   pushSubscriptionCache=subscription;
  }
  stage='определение местоположения';
  if(!db.coords||!Number.isFinite(Number(db.coords.lat))||!Number.isFinite(Number(db.coords.lon))){
   if(!navigator.geolocation)throw new Error('Браузер не предоставляет доступ к геолокации.');
   status.textContent='Подписка создана. Определяем местоположение для расчёта времени намазов…';
   const position=await withPushTimeout(new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:false,timeout:20000,maximumAge:3600000})),'Не удалось определить местоположение за 20 секунд.',22000);
   await loadPrayer(position.coords.latitude,position.coords.longitude);
  }
  const latitude=Number(db.coords?.lat),longitude=Number(db.coords?.lon);
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude))throw new Error('Не удалось сохранить координаты. Разреши доступ к геолокации и повтори попытку.');
  stage='проверка расписания внутри приложения';
  const now=new Date(),todayKey=localPrayerDate(now);
  if(db.prayerDate!==todayKey||!validPrayerTimes(db.prayerTimes)){status.textContent='Обновляем расписание намазов для сохранённого местоположения…';await loadPrayer(latitude,longitude);}
  const prayerTimes=db.prayerTimes;
  if(!validPrayerTimes(prayerTimes)||db.prayerDate!==todayKey){
   throw new Error('Не удалось получить актуальное расписание. Проверь интернет и доступ к геолокации во вкладке «Намаз».');
  }
  const prayerDate=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
  stage='регистрация устройства';status.textContent='Регистрируем Push-подписку на сервере…';
  const response=await withPushTimeout(fetch(PUSH_PROJECT_URL+'/functions/v1/push',{
   method:'POST',headers:await pushHeaders(),
   body:JSON.stringify({action:'register',...pushIdentity(),subscription:subscription.toJSON(),latitude,longitude,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',method:Number(db.method||14),school:0,latitudeAdjustmentMethod:Number(db.latitudeAdjustmentMethod||1),prayerDate,fajrTime:prayerTimes.Fajr,asrTime:prayerTimes.Asr})
  }),'Сервер не ответил при регистрации устройства за 20 секунд.',20000);
  const responseText=await response.text();let result={};try{result=responseText?JSON.parse(responseText):{}}catch(_){result={error:responseText}}
  if(!response.ok)throw new Error(pushErrorText(result.error||result)||('HTTP '+response.status));
  db.pushEnabled=true;db.coords={lat:latitude,lon:longitude};persist();updatePushControl();
  status.textContent='Уведомления о пяти намазах включены. На Фаджр и Аср также приходят напоминания об азкарах.';
  toast('Автоматические уведомления включены');
 }catch(error){
  console.error('Push setup failed at: '+stage,error);
  const message=error&&error.code===1?'Доступ к местоположению запрещён. Разреши геолокацию в настройках устройства.':pushErrorText(error);
  status.textContent='Этап: '+stage+'. Ошибка: '+message;
  toast('Настройка уведомлений не завершена');
 }finally{updatePushControl();}
}
async function disableAutomaticPush(){
 if(!PUSH_PROJECT_URL)return;
 const status=$('reminderStatus');
 try{
  status.textContent='Отключаем уведомления…';
  const registration=await navigator.serviceWorker.ready;
  const subscription=await registration.pushManager.getSubscription();
  if(subscription)await subscription.unsubscribe();
  pushSubscriptionCache=null;
  const response=await fetch(PUSH_PROJECT_URL+'/functions/v1/push',{
   method:'POST',headers:await pushHeaders(),
   body:JSON.stringify({action:'unregister',...pushIdentity()})
  });
  const raw=await response.text();let result={};try{result=raw?JSON.parse(raw):{}}catch(_){result={error:raw}}
  if(!response.ok)throw new Error(pushErrorText(result.error||result)||('HTTP '+response.status));
  rotatePushIdentity();
  db.pushEnabled=false;persist();updatePushControl();
  status.textContent='Автоматические уведомления отключены.';
  toast('Уведомления отключены');
 }catch(error){status.textContent='Не удалось полностью отключить уведомления: '+pushErrorText(error);}finally{updatePushControl();}
}
$('toggleReminders').onclick=()=>db.pushEnabled?disableAutomaticPush():enableAutomaticPush();
async function restoreAutomaticPushState(){
 if(!PUSH_PROJECT_URL)return;
 if(!db.pushEnabled||leavingAccount)return;
 const status=$('reminderStatus');
 if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))return;
 try{
  if(Notification.permission==='denied'){
   status.textContent=db.pushEnabled?'Уведомления запрещены в настройках устройства. Разреши их, чтобы восстановить напоминания.':'Уведомления выключены.';
   return;
  }
  if(Notification.permission!=='granted'){
   status.textContent=db.pushEnabled?'Разрешение на уведомления больше не выдано. Проверь настройки уведомлений устройства.':'Уведомления выключены. Их можно включить в любой момент.';
   return;
  }
  status.textContent='Проверяем и восстанавливаем Push-подписку…';
  const prepared=await withPushTimeout(preparePushDependencies(),'Не удалось подготовить уведомления за 20 секунд.',22000);
  if(!prepared||!pushRegistrationCache||!pushPublicKeyBytesCache){status.textContent='Не удалось проверить Push-подписку. Проверь интернет и повтори попытку позже.';return;}
  let subscription=pushSubscriptionCache||await pushRegistrationCache.pushManager.getSubscription();
  if(!subscription){
   try{
    subscription=await withPushTimeout(pushRegistrationCache.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushPublicKeyBytesCache}),'Браузер не разрешил автоматически восстановить подписку.',15000);
    pushSubscriptionCache=subscription;
   }catch(subscribeError){
    status.textContent='Разрешение на уведомления сохранено, но подписка устройства отсутствует. Нажми «Включить уведомления» для восстановления.';
    return;
   }
  }
  if(!db.coords||!Number.isFinite(Number(db.coords.lat))||!Number.isFinite(Number(db.coords.lon))){status.textContent='Push-подписка устройства найдена. Для восстановления расписания открой вкладку «Намаз» и укажи местоположение.';return;}
  const latitude=Number(db.coords.lat),longitude=Number(db.coords.lon);
  const now=new Date(),todayKey=localPrayerDate(now);
  let prayerTimes=db.prayerTimes;
  if(db.prayerDate!==todayKey||!validPrayerTimes(prayerTimes)){status.textContent='Подписка найдена. Обновляем расписание без повторного запроса разрешения…';await loadPrayer(latitude,longitude);prayerTimes=db.prayerTimes;}
  if(!validPrayerTimes(prayerTimes)||db.prayerDate!==todayKey){status.textContent='Подписка устройства сохранена, но актуальное расписание не удалось обновить. Проверь интернет и повтори попытку.';return;}
  const prayerDate=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
  const response=await withPushTimeout(fetch(PUSH_PROJECT_URL+'/functions/v1/push',{method:'POST',headers:await pushHeaders(),body:JSON.stringify({action:'register',...pushIdentity(),subscription:subscription.toJSON(),latitude,longitude,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',method:Number(db.method||14),school:0,latitudeAdjustmentMethod:Number(db.latitudeAdjustmentMethod||1),prayerDate,fajrTime:prayerTimes.Fajr,asrTime:prayerTimes.Asr})}),'Сервер не ответил при восстановлении Push-подписки за 20 секунд.',20000);
  const raw=await response.text();let result={};try{result=raw?JSON.parse(raw):{}}catch(_){result={error:raw}}
  if(!response.ok)throw new Error(pushErrorText(result.error||result)||('HTTP '+response.status));
  db.pushEnabled=true;persist(false);updatePushControl();
  status.textContent='Уведомления о пяти намазах подключены и проверены. На Фаджр и Аср также приходят напоминания об азкарах.';
 }catch(error){console.warn('Push subscription restore failed',error);status.textContent='Не удалось автоматически восстановить уведомления: '+pushErrorText(error)+'. Нажми «Включить уведомления», если проблема сохраняется.';}finally{updatePushControl();}
}
function sendReminder(title,body){if('Notification'in window&&Notification.permission==='granted'&&navigator.serviceWorker?.controller){navigator.serviceWorker.ready.then(reg=>reg.showNotification(title,{body,icon:'./icon.svg',badge:'./icon.svg'})).catch(()=>{})}}
$('resetCurrent').onclick=()=>{if(confirm('Обнулить все счётчики за текущий период? История прошлых периодов останется.')){const day=periodKey();db.items.forEach(x=>{x.counts=x.counts||{};x.counts[day]=0});db.history[day]=0;persist();toast('Текущий период обнулён')}};
