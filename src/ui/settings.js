const settingsScreens=(()=>{
 const page=$('page-settings'),grid=page.querySelector('.settingsGrid');
 const security=$('accountSecuritySettings');
 security.classList.add('mzpCabinetNestedSettings');
 $('mzpCabinetSecurityDataHost').append(security);
 if(PUSH_PROJECT_URL){
  page.querySelector('.mzpCabinetProfileGroup').append($('accountPasswordAuth'));
  $('profileAction').textContent=activeAccount?'Аккаунт':'Войти';
 }
 const share=$('openShareInvite');
 share.innerHTML=dailyView.icon('share');
 share.setAttribute('aria-label','Поделиться');
 const title=page.querySelector('h2');
 title.textContent='Настройки';
 title.append(share);
 page.querySelector('.shareInviteCard').remove();
 page.insertBefore(grid,$('adminPanelCard'));
 const sections=[
  ['Параметры',['azkarLanguageSettings','appearanceSettings','daySettings','automaticRemindersSettings','feedbackSettings']],
  ['Приложение',['appDataSettings','supportCard','installInstructionsSettings']]
 ];
 grid.addEventListener('change',refresh);
 let opened;
 function refresh(){
  $('daySettings').querySelector('summary small').textContent=db.coords?$('azCityName').textContent:'Не задано';
  $('appearanceSettings').querySelector('summary small').textContent={system:'Авто',dark:'Тёмная',light:'Светлая'}[db.theme||'system'];
  $('automaticRemindersSettings').querySelector('summary small').textContent=db.standReminders?'Вкл.':'Выкл.';
  $('appDataSettings').querySelector('summary small').textContent=APP_VERSION;
 }
 function close(){
  for(const item of grid.querySelectorAll(':scope>details[open]'))item.open=false;
  opened=null;
  refresh();
 }
 function open(item){
  if(opened!==item)close();
  opened=item;
  item.open=true;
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
  item.addEventListener('toggle',()=>{
   if(item.open){
    opened=item;
    requestAnimationFrame(()=>{
     if(item.open&&opened===item&&item.getClientRects().length)
      item.scrollIntoView({block:'start',behavior:preferredScroll()});
    });
   }
   else if(opened===item)opened=null;
   refresh();
  });
 }
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||document.querySelector('.appModal.visible, dialog[open]'))return;
  if($('adminPanelCard').classList.contains('adminFullscreen'))$('adminFullscreenBack').click();
  else if(opened)close();
 });
 refresh();
 return {close,open,refresh};
})();
