render();
saveSettingsBackup();
if(PUSH_PROJECT_URL)initPersonalCloudSync();else startStand();
// Проверяем существующую Push-подписку без повторного запроса разрешений и геолокации.
restoreAutomaticPushState();
// The local view has rendered; release the overlay at the next paint without
// waiting for a minimum duration, the network, or a suspended tab's frame.
const startupLoader=$('startupLoader');
if(startupLoader){
 let fallback;
 function revealStartup(){
  if(startupLoader.classList.contains('is-hidden'))return;
  clearTimeout(fallback);
  startupLoader.classList.add('is-hidden');
  setTimeout(()=>startupLoader.remove(),450);
 }
 fallback=setTimeout(revealStartup,120);
 requestAnimationFrame(revealStartup);
}
const requestedAzkar=new URLSearchParams(location.search).get('azkar');
if(requestedAzkar==='morning'||requestedAzkar==='evening'){navigate('adhkar');setAdhkarTab(requestedAzkar)}
const notificationPage=new URLSearchParams(location.search).get('page');
if(['dashboard','home','settings','adhkar','namaz'].includes(notificationPage))navigate(notificationPage);
startForeground();
