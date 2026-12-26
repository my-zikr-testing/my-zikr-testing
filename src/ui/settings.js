const settingsScreens=(()=>{
 const page=$('page-settings'),grid=page.querySelector('.settingsGrid'),cabinet=$('personalCabinetSettings');
 const profile=cabinet.querySelector('summary .mzpSettingCopy');
 const security=$('accountSecuritySettings');
 security.classList.add('mzpCabinetNestedSettings');
 $('mzpCabinetSecurityDataHost').append(security);
 const share=$('openShareInvite');
 share.innerHTML=dailyView.icon('share');
 share.setAttribute('aria-label','Поделиться');
 const title=page.querySelector('h2');
 title.textContent='Настройки';
 title.append(share);
 page.querySelector('.shareInviteCard').remove();
 const back=document.createElement('button');
 back.id='settingsBack';back.setAttribute('aria-label','Назад');back.innerHTML=dailyView.icon('left');
 title.before(back);
 page.insertBefore(grid,$('adminPanelCard'));
 const sections=[
  ['Параметры',['azkarLanguageSettings','appearanceSettings','daySettings','automaticRemindersSettings','feedbackSettings']],
  ['Приложение',['appDataSettings','supportCard','installInstructionsSettings']]
 ];
 let opened,position=0;
 function refresh(){
  profile.querySelector('strong').textContent=db.profileName||'Личный кабинет';
  const {days}=personalAllTime();
  const units={one:'активный день',few:'активных дня',many:'активных дней'};
  profile.querySelector('small').textContent=days?days+' '+units[new Intl.PluralRules('ru').select(days)]:'Профиль, статистика и достижения';
  $('appearanceSettings').querySelector('summary small').textContent={system:'Системная',dark:'Тёмная',light:'Светлая'}[db.theme||'system'];
  $('automaticRemindersSettings').querySelector('summary small').textContent=db.standReminders?'Включены':'Выключены';
  $('appDataSettings').querySelector('summary small').textContent='AZKAR '+APP_VERSION;
 }
 function close(){
  if(!opened)return;
  const prev=opened;
  opened=null;prev.open=false;
  page.classList.remove('inSection');
  refresh();
  prev.querySelector('summary').focus({preventScroll:true});
  schedulePageScroll('settings',position);
 }
 function open(item){
  if(opened===item)return;
  position=window.scrollY;
  opened=item;item.open=true;
  page.classList.add('inSection');
  schedulePageScroll('settings',0);
  back.focus({preventScroll:true});
 }
 for(const [name,ids] of sections){
  const heading=document.createElement('h3');
  heading.textContent=name;heading.className='preferenceLabel';
  grid.append(heading);
  ids.forEach((id,index)=>{
   const item=$(id);
   if(!index)item.classList.add('groupFirst');
   if(index===ids.length-1)item.classList.add('groupLast');
   grid.append(item);
  });
 }
 for(const item of grid.querySelectorAll(':scope > details')){
  item.querySelector('summary').addEventListener('click',e=>{
   if(e.defaultPrevented)return;
   e.preventDefault();
   if(opened===item)close();else open(item);
  });
 }
 back.onclick=close;
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||document.querySelector('.appModal.visible, dialog[open]'))return;
  if($('adminPanelCard').classList.contains('adminFullscreen'))$('adminFullscreenBack').click();
  else if(opened)close();
 });
 refresh();
 return {close,open,refresh};
})();
