'use strict';
const APP_VERSION='@release.version@';
const $=id=>document.getElementById(id);
document.querySelector('script[src]')?.addEventListener('load',()=>window.dispatchEvent(new Event('mzp-supabase-ready')),{once:true});
const installBanner=document.querySelector('.azkarInstallBanner');
installBanner.addEventListener('click',()=>openInstallExperience());
installBanner.addEventListener('keydown',event=>{
 if(event.key==='Enter'||event.key===' '){event.preventDefault();openInstallExperience()}
});
$('morningTab').addEventListener('click',()=>setAdhkarTab('morning'));
$('eveningTab').addEventListener('click',()=>setAdhkarTab('evening'));
document.querySelector('.prayerConfigButton').addEventListener('click',()=>dailyView.prayerSettings());
const appVersionLabel=$('appVersionLabel');if(appVersionLabel)appVersionLabel.textContent=APP_VERSION;
// iOS Safari: suppress double-tap zoom on page areas while preserving
// scrolling, pinch zoom, and native clicks on interactive controls.
(function(){
  let lastTap=0, multiTouch=false;
  document.addEventListener('touchstart',e=>{
    if(e.touches && e.touches.length>1) multiTouch=true;
  },{passive:true});
  document.addEventListener('touchend',e=>{
    if(multiTouch){
      if(!e.touches || e.touches.length===0) multiTouch=false;
      lastTap=0;
      return;
    }
    const target=e.target;
    if(target && target.closest && target.closest('button,a,input,select,textarea,[role="button"],label')) {
      lastTap=0;
      return;
    }
    const now=Date.now();
    if(now-lastTap<320 && e.cancelable) e.preventDefault();
    lastTap=now;
  },{passive:false});
})();
