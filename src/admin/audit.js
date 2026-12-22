let adminAuditRows=[];
function adminAuditActionLabel(action){
 const labels={'admin.owner_initialized':'Первичная настройка владельца','admin.member_role_set':'Изменение роли администратора','admin.member_revoked':'Отзыв доступа администратора','content.saved':'Сохранение материала','content.archived':'Архивация материала','support_ticket_status_updated':'Изменение статуса обращения'};
 return labels[action]||String(action||'Действие').replace(/[._]/g,' ');
}
async function loadAdminAuditLog(){
 const list=$('adminAuditList'),status=$('adminAuditStatus'),total=$('adminAuditTotal');
 if(!list||!appServices())return;
 status.textContent='Загружаем журнал…';list.innerHTML='';
 try{
  const {data,error}=await appServices().rpc('admin_get_audit_log',{p_limit:200,p_days:Number($('adminAuditPeriod')?.value||30),p_group:$('adminAuditGroup')?.value||'all'});
  if(error)throw error;
  adminAuditRows=Array.isArray(data)?data:[];
  total.textContent=adminFormatCount(adminAuditRows.length);
  renderAdminAuditRows();
 }catch(error){status.textContent=error?.message||'Не удалось загрузить журнал';list.innerHTML='';console.warn('Admin audit log failed:',error)}
}
function renderAdminAuditRows(){
 const list=$('adminAuditList'),status=$('adminAuditStatus');if(!list||!status)return;
 const query=String($('adminAuditSearch')?.value||'').trim().toLocaleLowerCase('ru');
 const rows=adminAuditRows.filter(item=>{
  const details=item.details&&typeof item.details==='object'?JSON.stringify(item.details):String(item.details||'');
  return [adminAuditActionLabel(item.action),item.actor_email,item.target_type,item.target_id,details].join(' ').toLocaleLowerCase('ru').includes(query);
 });
 status.textContent=query?'Найдено: '+adminFormatCount(rows.length)+' из '+adminFormatCount(adminAuditRows.length):'Записей: '+adminFormatCount(rows.length);
 list.innerHTML=rows.length?rows.map(item=>{
  const when=item.created_at?new Date(item.created_at).toLocaleString('ru-RU'):'—';
  const details=item.details&&typeof item.details==='object'?Object.entries(item.details).map(([key,value])=>'<div><span class="small">'+esc(key)+'</span>: '+esc(typeof value==='object'?JSON.stringify(value):String(value))+'</div>').join(''):'';
  const target=item.target_type||item.target_id?'<div class="adminAuditEntryMeta">Объект: '+esc([item.target_type,item.target_id].filter(Boolean).join(' · '))+'</div>':'';
  return '<article class="adminAuditEntry"><div class="adminAuditEntryHead"><strong>'+esc(adminAuditActionLabel(item.action))+'</strong><time>'+esc(when)+'</time></div><div class="adminAuditEntryMeta">'+esc(item.actor_email||'Системное действие')+'</div>'+target+'<div class="adminAuditEntryDetails">'+details+'</div></article>';
 }).join(''):'<p class="small">Записей по выбранным условиям нет.</p>';
}
$('adminAuditPeriod')?.addEventListener('change',loadAdminAuditLog);
$('adminAuditGroup')?.addEventListener('change',loadAdminAuditLog);
$('adminAuditSearch')?.addEventListener('input',renderAdminAuditRows);
