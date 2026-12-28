// Worker lifecycle and explicit manual check.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // Service Worker updates take effect without reloading the active page.
  // Never reload automatically on controllerchange: it can restart the startup
  // loader repeatedly on mobile browsers and installed PWAs.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const status = $('offlineStatus');
    if (status) status.textContent = 'Обновление готово — новая версия будет использована при следующем запуске';
  });

  navigator.serviceWorker.ready.then(()=>{
    $('offlineReady').textContent='Готово к работе без интернета. Азкары, зикры и личный прогресс доступны на устройстве.';
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then(registration => {
      if(!registration)return;
      refreshWorkerLabel(registration);
      navigator.serviceWorker.ready.then(refreshWorkerLabel);
      navigator.serviceWorker.addEventListener('controllerchange',()=>refreshWorkerLabel(registration));
      preparePushDependencies();

      // Проверяем обновления при запуске, возвращении в приложение и периодически.
      const checkAppUpdate = () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          checkAppRelease(registration);
        }
      };
      // Сначала подключаем обработчики установки, и только потом запускаем проверку.
      // registration.update() может обнаружить новую версию ещё до завершения регистрации
      // обработчика updatefound — поэтому также проверяем уже существующий installing.
      const watchInstallingWorker = installing => {
        if(!installing)return;
        const onStateChange = () => {
          if(installing.state==='redundant'||installing.state==='installed')installing.removeEventListener('statechange',onStateChange);
          if(installing.state==='installed'){
            if(registration.active)$('offlineStatus').textContent='Проверяем загруженную версию…';
            // Состояние installed может наступить раньше, чем registration.waiting станет доступен.
            // Запускаем полный цикл проверки здесь, чтобы не оставить пользователя только с объявлением.
            if(registration.waiting)showWaitingAppUpdate(registration);
            else checkAppRelease(registration);
          }
        };
        installing.addEventListener('statechange',onStateChange);
        onStateChange();
      };
      registration.addEventListener('updatefound',()=>{
        watchInstallingWorker(registration.installing);
      });
      if(registration.installing)watchInstallingWorker(registration.installing);
      if(registration.waiting&&navigator.serviceWorker.controller)showWaitingAppUpdate(registration);
      window.addEventListener('focus', checkAppUpdate);
      window.addEventListener('pageshow', checkAppUpdate);
      window.addEventListener('online', checkAppUpdate);
      document.addEventListener('visibilitychange', checkAppUpdate);
      setInterval(checkAppUpdate, 30000);
      checkAppUpdate();
    })
    .catch(() => $('offlineStatus').textContent = 'Не удалось включить офлайн-режим и автообновление');
}
$('manualAppUpdate').onclick=async()=>{
 const button=$('manualAppUpdate'),status=$('manualAppUpdateStatus');
 button.disabled=true;
 status.textContent='Проверяем версию…';
 try{
  if(!navigator.onLine)throw Error('Нет интернета');
  let release;
  try{release=await readAppRelease()}
  catch(error){
   if(error.name!=='AbortError'&&error.name!=='TypeError')throw error;
   status.textContent='Повторяем проверку…';
   release=await readAppRelease();
  }
  if(!isNewerAppRelease(release.version)){status.textContent='Установлена последняя версия';return}
  const registration=await navigator.serviceWorker?.getRegistration();
  if(!registration){status.textContent='Сервис обновлений недоступен.';return}
  snoozedRelease=null;
  try{sessionStorage.removeItem('mzp_update_snoozed_version')}catch(_){}
  status.textContent='Загружаем обновление '+release.version+'…';
  for(let attempt=0;attempt<2;attempt++){
   try{await findAppUpdate(registration,release)}
   catch(error){
    if(attempt||!navigator.onLine||!['AbortError','TypeError'].includes(error.name))throw error;
    status.textContent='Повторяем проверку…';
   }
   if(isAppUpdateSnoozed(release.version)||appUpdateReloadApproved)return;
   if($('appUpdateModal').classList.contains('visible')){
    status.textContent='';
    return;
   }
   if(!attempt)await new Promise(resolve=>setTimeout(resolve,1200));
  }
  status.textContent='Версия '+release.version+' найдена, но ещё не готова к установке. Повтори проверку через минуту.';
 }catch(error){
  status.textContent=!navigator.onLine?'Нет интернета. Проверь подключение.':
   error.name==='AbortError'?'Сервер не ответил. Повтори проверку позже.':'Не удалось проверить обновления. Попробуй ещё раз.';
 }
 finally{button.disabled=false}
};
