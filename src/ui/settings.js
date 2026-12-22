/* AZKAR_SETTINGS_ORDER_V3: compact settings order and single data/update section. */
(function(){
 const grid=document.querySelector('#page-settings .settingsGrid');
 if(!grid)return;
 const order=[
  'Личный кабинет',
  'Язык',
  'Оформление',
  'Начало нового дня',
  'Автоматические уведомления',
  'Звук и вибрация',
  'Защита аккаунта',
  'Данные приложения',
  'Поддержка',
  'Установка приложения'
 ];
 const items=Array.from(grid.querySelectorAll(':scope > details.mzpSettingsItem')).filter(item=>item.id!=='accountSecuritySettings');
 const byTitle=new Map(items.map(item=>[
  item.querySelector(':scope > summary .mzpSettingCopy strong')?.textContent.trim(),
  item
 ]));
 order.forEach(title=>{
  const item=byTitle.get(title);
  if(item){item.open=false;grid.appendChild(item);byTitle.delete(title);}
 });
 byTitle.forEach(item=>grid.appendChild(item));
 const cabinetHost=document.getElementById('mzpCabinetSecurityDataHost');
 ['accountSecuritySettings'].forEach(id=>{const panel=grid.querySelector('#'+id);if(panel&&cabinetHost){panel.classList.add('mzpCabinetNestedSettings');cabinetHost.appendChild(panel);}});
 const settings=document.getElementById('page-settings');
 if(settings){
  settings.querySelectorAll('details').forEach(panel=>{
   panel.addEventListener('toggle',()=>{
    if(!panel.open||panel.hidden)return;
    window.setTimeout(()=>{
     if(!panel.open||panel.hidden||!settings.classList.contains('active'))return;
     panel.scrollIntoView({behavior:'smooth',block:'start'});
    },120);
   });
  });
 }
})();
