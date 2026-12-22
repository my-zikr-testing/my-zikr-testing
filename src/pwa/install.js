let deferredAzkarInstallPrompt=window.__azkarEarlyInstallPrompt,azkarInstallBusy=false,azkarInstallDone=window.__azkarInstallCompleted===true;
const azkarIsIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const azkarIsStandalone=()=>window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true;
function refreshAzkarInstallUI(){
 const installed=azkarIsStandalone()||azkarInstallDone,setting=$('azkarInstallSettingsHint'),description=$('azkarInstallDescription'),action=$('azkarInstallAction'),hint=$('azkarInstallHint');
 if(setting)setting.textContent=installed?'Приложение установлено':azkarIsIOS?'Инструкция для iPhone и iPad':deferredAzkarInstallPrompt?'Установка одним нажатием':'Android и iPhone';
 if(!description||!action||!hint)return;
 action.disabled=azkarInstallBusy;
 action.hidden=installed||azkarIsIOS||!deferredAzkarInstallPrompt;
 if(installed){description.textContent='AZKAR уже установлен.';hint.textContent='Открой AZKAR с главного экрана.';}
 else if(azkarIsIOS){description.textContent='Нажми «Поделиться» в браузере → «На экран Домой» → «Добавить».';hint.textContent='iPhone требует подтверждения через меню браузера.';}
 else if(deferredAzkarInstallPrompt){description.textContent='Нажми «Установить» и подтверди системный запрос.';hint.textContent='Иконка AZKAR появится на главном экране.';}
 else{description.textContent='Браузер пока не предоставил автоматическую установку.';hint.textContent='Открой обычную вкладку Chrome (не инкогнито), взаимодействуй со страницей и повтори попытку через 30 секунд. Если браузер разрешит установку, кнопка появится здесь.';}
}
window.__azkarRefreshInstallUI=()=>{deferredAzkarInstallPrompt=window.__azkarEarlyInstallPrompt;azkarInstallDone=window.__azkarInstallCompleted===true;refreshAzkarInstallUI();};
function closeAzkarInstallModal(){const modal=$('azkarInstallModal');modal.classList.remove('visible');modal.setAttribute('aria-hidden','true');}
function openInstallInstructions(){closeAzkarInstallModal();navigate('settings');requestAnimationFrame(()=>{setTimeout(()=>{const panel=$('installInstructionsSettings');if(!panel)return;panel.open=true;panel.scrollIntoView({behavior:'smooth',block:'start'});},260)})}
function openInstallExperience(){
 const modal=$('azkarInstallModal');if(!modal)return;
 modal.classList.add('visible');modal.setAttribute('aria-hidden','false');refreshAzkarInstallUI();
}
async function requestAzkarInstall(){
 if(azkarInstallBusy)return;
 if(azkarIsStandalone()||azkarInstallDone||azkarIsIOS||!deferredAzkarInstallPrompt){openInstallExperience();return;}
 const prompt=deferredAzkarInstallPrompt;deferredAzkarInstallPrompt=null;window.__azkarEarlyInstallPrompt=null;azkarInstallBusy=true;
 try{
  await prompt.prompt();const choice=await prompt.userChoice;
  if(choice?.outcome==='accepted'){closeAzkarInstallModal();toast('Запрос на установку AZKAR принят');}
  else{openInstallExperience();const hint=$('azkarInstallHint');if(hint)hint.textContent='Установка отменена. Повтори попытку, когда браузер разрешит установку.';}
 }catch(_){openInstallExperience();const hint=$('azkarInstallHint');if(hint)hint.textContent='Не удалось открыть системное окно. Используй инструкцию.';}
 finally{azkarInstallBusy=false;const action=$('azkarInstallAction');if(action)action.disabled=false;const setting=$('azkarInstallSettingsHint');if(setting&&!azkarInstallDone&&!deferredAzkarInstallPrompt)setting.textContent='Android и iPhone';}
}
$('installInstructionsSettings')?.querySelector('summary')?.addEventListener('click',event=>{event.preventDefault();requestAzkarInstall();});
$('azkarInstallAction')?.addEventListener('click',requestAzkarInstall);
$('azkarInstallGuide')?.addEventListener('click',openInstallInstructions);
refreshAzkarInstallUI();
$('azkarInstallBackdrop')?.addEventListener('click',closeAzkarInstallModal);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&$('azkarInstallModal')?.classList.contains('visible'))closeAzkarInstallModal()});
