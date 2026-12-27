(()=>{
 const ios=$('guideIOS'),android=$('guideAndroid'),action=$('azkarInstallAction'),status=$('installState');
 const apple=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 let selected=apple||!/android/i.test(navigator.userAgent)?ios:android;
 let busy=false;
 function refresh(){
  for(const button of [ios,android]){
   button.setAttribute('aria-pressed',String(selected===button));
   $(button.getAttribute('aria-controls')).hidden=selected!==button;
  }
  const installed=window.__azkarInstallCompleted||window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  status.hidden=!installed;
  status.textContent=installed?'AZKAR уже установлен.':'';
  action.hidden=installed||apple||selected!==android||!window.__azkarEarlyInstallPrompt;
  action.disabled=busy;
 }
 for(const button of [ios,android])button.onclick=()=>{selected=button;refresh()};
 window.__azkarRefreshInstallUI=refresh;
 action.onclick=async()=>{
  const prompt=window.__azkarEarlyInstallPrompt;
  if(!prompt||busy)return;
  busy=action.disabled=true;
  window.__azkarEarlyInstallPrompt=null;
  try{
   await prompt.prompt();
   if((await prompt.userChoice).outcome==='accepted')toast('Запрос на установку AZKAR принят');
  }catch{toast('Следуйте инструкции ниже.')}
  finally{busy=false;refresh()}
 };
 $('copyInstallLink').onclick=async()=>{
  const url=new URL('.',location.href).href,field=$('manualInstallLink');
  try{
   await navigator.clipboard.writeText(url);
   field.hidden=true;
   toast('Ссылка скопирована');
  }catch{
   field.value=url;field.hidden=false;field.focus();field.select();
   toast('Скопируйте выделенную ссылку');
  }
 };
 refresh();
})();
