async function loadAdminSupportTickets(){
 const list=$('adminSupportInbox'),status=$('adminSupportInboxStatus'),total=$('adminSupportTotal'),filter=$('adminSupportFilter');
 if(!list||!status||!appServices())return;
 status.textContent='Загружаем обращения…';list.innerHTML='';
 try{
  const {data,error}=await appServices().rpc('admin_get_support_tickets',{p_status:filter?.value||'all',p_limit:150});
  if(error)throw error;
  const tickets=Array.isArray(data)?data:[];
  total.textContent=adminFormatCount(tickets.length);
  status.textContent=tickets.length?'Обращений: '+adminFormatCount(tickets.length):'Обращений в этой категории пока нет';
  const categories={bug:'Ошибка',idea:'Предложение',complaint:'Жалоба',question:'Вопрос'};
  const states={new:'Новое',in_progress:'В работе',resolved:'Решено'};
  list.innerHTML=tickets.map(ticket=>{
   const when=ticket.created_at?new Date(ticket.created_at).toLocaleString('ru-RU'):'—';
   const device=ticket.device_info&&typeof ticket.device_info==='object'?ticket.device_info:{};
   const deviceText=[device.platform,device.screen,device.language].filter(Boolean).map(esc).join(' · ');
   const contact=ticket.contact?'<div>Контакт: '+esc(ticket.contact)+'</div>':'<div>Контакт для ответа не указан</div>';
   const attachment=ticket.attachment_path?'<div>Прикреплён скриншот: '+esc(ticket.attachment_path)+'</div>'+(!PUSH_PROJECT_URL&&/^image\/(jpeg|png|webp)$/.test(ticket.attachment?.mimeType)?'<img alt="Скриншот" src="data:'+ticket.attachment.mimeType+';base64,'+esc(ticket.attachment.base64)+'">':''):'';
   const actions=[
    ticket.status!=='new'?'<button class="btn" type="button" data-support-status="new" data-support-id="'+esc(ticket.id)+'">Новое</button>':'',
    ticket.status!=='in_progress'?'<button class="btn" type="button" data-support-status="in_progress" data-support-id="'+esc(ticket.id)+'">В работу</button>':'',
    ticket.status!=='resolved'?'<button class="btn primary" type="button" data-support-status="resolved" data-support-id="'+esc(ticket.id)+'">Решено</button>':''
   ].join('');
   return '<article class="adminSupportTicket"><div class="adminSupportTicketHead"><strong>№'+adminFormatCount(ticket.ticket_number)+' · '+esc(categories[ticket.category]||ticket.category)+'</strong><span class="adminSupportStatus '+esc(ticket.status)+'">'+esc(states[ticket.status]||ticket.status)+'</span></div><div class="adminSupportTicketMeta"><span>'+esc(when)+'</span><span>Версия: '+esc(ticket.app_version||'—')+'</span></div><div class="adminSupportTicketMessage">'+esc(ticket.message)+'</div><div class="adminSupportTicketDetails">'+contact+(deviceText?'<div>Устройство: '+deviceText+'</div>':'')+attachment+'</div><div class="adminSupportTicketActions">'+actions+'</div></article>';
  }).join('');
 }catch(error){status.textContent=error?.message||'Не удалось загрузить обращения';list.innerHTML='';console.warn('Admin support inbox failed:',error)}
}
$('adminSupportFilter')?.addEventListener('change',loadAdminSupportTickets);
$('adminSupportReload')?.addEventListener('click',loadAdminSupportTickets);
$('adminSupportInbox')?.addEventListener('click',async event=>{
 const button=event.target.closest('[data-support-status]');if(!button||!appServices())return;
 const ticketId=button.getAttribute('data-support-id'),nextStatus=button.getAttribute('data-support-status');
 button.disabled=true;
 try{
  const {error}=await appServices().rpc('admin_update_support_ticket',{p_ticket_id:ticketId,p_status:nextStatus});
  if(error)throw error;
  await loadAdminSupportTickets();
  if(adminDashboardData){adminDashboardData=null;await refreshAdminPanelAccess()}
  toast('Статус обращения обновлён');
 }catch(error){console.warn('Admin support status update failed:',error);toast(error?.message||'Не удалось обновить статус');button.disabled=false}
});
