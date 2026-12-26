render();
saveSettingsBackup();
if(PUSH_PROJECT_URL)initPersonalCloudSync();else startStand();
// Проверяем существующую Push-подписку без повторного запроса разрешений и геолокации.
restoreAutomaticPushState();
// The single HTML document streams its final design styles after this script.
 // Never disclose the partially styled app while those bytes are still arriving.
const startupLoader=$('startupLoader');
if(startupLoader){
 const revealStartup=()=>{
  if(startupLoader.classList.contains('is-hidden'))return;
  document.documentElement.removeAttribute('data-startup');
  startupLoader.classList.add('is-hidden');
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)startupLoader.remove();
  else setTimeout(()=>startupLoader.remove(),200);
 };
 const afterParse=()=>{
  let fallback=setTimeout(revealStartup,120);
  requestAnimationFrame(()=>{clearTimeout(fallback);revealStartup()});
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',afterParse,{once:true});
 else afterParse();
}
const requestedAzkar=new URLSearchParams(location.search).get('azkar');
if(requestedAzkar==='morning'||requestedAzkar==='evening'){navigate('adhkar');setAdhkarTab(requestedAzkar)}
const notificationPage=new URLSearchParams(location.search).get('page');
if(['dashboard','home','settings','adhkar','namaz'].includes(notificationPage))navigate(notificationPage);
startForeground();
