let adminRuntimeSettingsCache=null;
async function applyRuntimeAppSettings(){
 if(!appServices())return;
 try{
  const {data,error}=await appServices().rpc('get_public_app_settings');if(error)throw error;
  const cfg=data||{};
  const sections={adhkar:cfg.sections?.adhkar!==false,home:cfg.sections?.home!==false,namaz:cfg.sections?.namaz!==false};
  window.__mzpRuntimeSettings={sections,maintenance_mode:!!cfg.maintenance_mode};
  document.querySelectorAll('.bottomTabs [data-page]').forEach(button=>{
   const page=button.dataset.page;
   if(Object.prototype.hasOwnProperty.call(sections,page))button.hidden=!sections[page];
  });
  dailyView.sections(sections);
  if(sections[currentPage]===false){
   const next=['adhkar','home','namaz'].find(page=>sections[page]);
   navigate(next||'dashboard');
  }
  if(cfg.maintenance_mode){
   let isAdmin=false;
   try{
    const {data:userData}=await appServices().auth.getUser();
    if(userData?.user&&!userData.user.is_anonymous){
     const {data:adminData}=await appServices().rpc('admin_get_dashboard');
     isAdmin=['owner','co_owner','chief_admin','editor','support','analyst'].includes(adminData?.role);
    }
   }catch(_){}
   if(!isAdmin&&!$('adminMaintenanceOverlay')){
    const overlay=document.createElement('div');overlay.id='adminMaintenanceOverlay';overlay.className='adminMaintenanceOverlay';
    overlay.innerHTML='<section class="adminMaintenanceCard"><h2>Ведутся технические работы</h2><p>'+esc(cfg.maintenance_message||'Приложение временно недоступно. Попробуйте позже.')+'</p></section>';
    document.body.appendChild(overlay);
    if(!PUSH_PROJECT_URL)standProfilePicker(overlay.firstElementChild);
   }
  }else $('adminMaintenanceOverlay')?.remove();
 }catch(error){console.warn('Runtime app settings unavailable:',error)}
}
async function loadAdminRuntimeSettings(){
 const status=$('adminRuntimeStatus');if(!status||!appServices())return;
 status.textContent='Загружаем настройки…';
 try{
  const {data,error}=await appServices().rpc('admin_get_app_settings');if(error)throw error;
  adminRuntimeSettingsCache=data||{};
  $('adminRuntimeMaintenance').checked=!!data?.maintenance_mode;
  $('adminRuntimeMessage').value=data?.maintenance_message||'Приложение временно недоступно. Попробуйте позже.';
  $('adminRuntimeAdhkar').checked=data?.sections?.adhkar!==false;
  $('adminRuntimeHome').checked=data?.sections?.home!==false;
  $('adminRuntimeNamaz').checked=data?.sections?.namaz!==false;
  $('adminRuntimeVersion').textContent=APP_VERSION;
  $('adminRuntimeUpdatedAt').textContent=data?.updated_at?'Последнее изменение: '+new Date(data.updated_at).toLocaleString('ru-RU'):'Настройки ещё не изменялись';
  status.textContent='Настройки загружены';
 }catch(error){status.textContent=error?.message||'Не удалось загрузить настройки'}
}
async function saveAdminRuntimeSettings(){
 const status=$('adminRuntimeStatus');status.textContent='Сохраняем…';
 try{
  const settings={maintenance_mode:$('adminRuntimeMaintenance').checked,maintenance_message:$('adminRuntimeMessage').value.trim(),sections:{adhkar:$('adminRuntimeAdhkar').checked,home:$('adminRuntimeHome').checked,namaz:$('adminRuntimeNamaz').checked}};
  if(!Object.values(settings.sections).some(Boolean)){status.textContent='Нельзя отключить все основные разделы одновременно';return}
  const {data,error}=await appServices().rpc('admin_update_app_settings',{p_settings:settings});if(error)throw error;
  adminRuntimeSettingsCache=data;status.textContent='Настройки сохранены';
  $('adminRuntimeUpdatedAt').textContent='Последнее изменение: '+new Date(data.updated_at).toLocaleString('ru-RU');
  await applyRuntimeAppSettings();
   await loadPublicAdCampaigns();
 }catch(error){status.textContent=error?.message||'Не удалось сохранить настройки'}
}
$('adminRuntimeSave')?.addEventListener('click',saveAdminRuntimeSettings);
$('adminRuntimeReload')?.addEventListener('click',loadAdminRuntimeSettings);
