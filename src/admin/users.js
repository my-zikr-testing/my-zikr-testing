let adminUsersSearchTimer=null;
async function loadAdminUsers(){
 const list=$('adminUsersList'),status=$('adminUsersStatus'),total=$('adminUsersTotal');
 if(!list||!status||!appServices())return;
 const search=String($('adminUsersSearch')?.value||'').trim();
 status.textContent='Загружаем пользователей…';
 try{
  const {data,error}=await appServices().rpc('admin_get_users',{p_search:search,p_limit:100,p_offset:0});
  if(error)throw error;
  const users=Array.isArray(data?.users)?data.users:[];
  total.textContent=adminFormatCount(data?.total||0);
  status.textContent=users.length?'Показано '+adminFormatCount(users.length)+' из '+adminFormatCount(data?.total||0):'Пользователи не найдены';
  list.innerHTML=users.map(user=>{
   const created=user.created_at?new Date(user.created_at).toLocaleDateString('ru-RU'):'—';
   const last=user.last_sign_in_at?new Date(user.last_sign_in_at).toLocaleString('ru-RU'):'Ещё не входил';
   const blocked=user.account_status==='blocked',guest=user.account_status==='guest';
   return '<article class="adminUserRow"><div class="adminUserTop"><strong>'+esc(user.email||(guest?'Анонимный пользователь':'Аккаунт без email'))+'</strong><span class="adminUserStatus '+(blocked?'blocked':'')+'">'+(blocked?'Заблокирован':guest?'Гость':'Активен')+'</span></div><div class="adminUserMeta"><span>Регистрация: '+esc(created)+'</span><span>Последний вход: '+esc(last)+'</span></div><small>ID: '+esc(user.user_id)+'</small></article>';
  }).join('');
 }catch(error){status.textContent=error?.message||'Не удалось загрузить пользователей';list.innerHTML='';console.warn('Admin users list failed:',error)}
}
$('adminUsersSearch')?.addEventListener('input',()=>{clearTimeout(adminUsersSearchTimer);adminUsersSearchTimer=setTimeout(loadAdminUsers,250)});
$('adminModuleNav')?.addEventListener('click',event=>{
 const button=event.target.closest('[data-admin-view]');
 if(!button||button.hidden)return;
 openAdminView(button.getAttribute('data-admin-view'));
});
async function loadAdminPushAudience(){
 if(!PUSH_PROJECT_URL){$('adminPushAudience').textContent='Предпросмотр на этом устройстве. Рассылка отключена.';return}
 const target=$('adminPushAudience');if(!target||!appServices())return;
 target.textContent='Получатели: проверяем активные подписки…';
 try{
  const {data,error}=await appServices().functions.invoke('push',{body:{action:'audience'}});
  if(error)throw error;
  if(!data?.ok)throw new Error(data?.error||'Не удалось проверить получателей');
  target.textContent='Активных устройств с разрешёнными уведомлениями: '+Number(data.count||0);
 }catch(error){target.textContent='Количество получателей временно недоступно';console.warn('Push audience count unavailable:',error)}
}
$('adminPushSendButton')?.addEventListener('click',async()=>{
 const button=$('adminPushSendButton'),title=String($('adminPushTitle')?.value||'').trim(),body=String($('adminPushBody')?.value||'').trim(),status=$('adminPushStatus');
 if(!title||!body){toast('Заполни заголовок и текст уведомления');return}
 if(!PUSH_PROJECT_URL){stand.preview(title,body);return}
 if(!confirm('Отправить уведомление на устройства с активной подпиской (до 5000)?'))return;
 button.disabled=true;button.textContent='Отправляем…';status.textContent='Выполняется рассылка…';
 try{
  const {data,error}=await appServices().functions.invoke('push',{body:{action:'broadcast',title,body}});
  if(error)throw error;
  if(!data?.ok)throw new Error(data?.error?.message||data?.error||'Не удалось выполнить рассылку');
  status.textContent='Готово. Устройств: '+Number(data.checked||0)+', отправлено: '+Number(data.sent||0)+', ошибок: '+Number(data.failed||0)+'.';
  toast('Рассылка завершена');
 }catch(error){console.warn('Admin push broadcast failed:',error);status.textContent=error?.message||'Ошибка отправки уведомлений';toast('Не удалось отправить уведомления')}
 finally{button.disabled=false;button.textContent='Отправить уведомление'}
});
$('adminMembersList')?.addEventListener('click',async event=>{
 const button=event.target.closest('[data-admin-revoke]');if(!button||!appServices())return;
 const userId=button.getAttribute('data-admin-revoke');
 if(!confirm('Убрать этого участника из команды AZKAR?'))return;
 button.disabled=true;
 try{const {error}=await appServices().rpc('admin_revoke_member',{p_user_id:userId});if(error)throw error;toast('Доступ администратора отозван');await refreshAdminPanelAccess()}
 catch(error){console.warn('Admin revoke failed:',error);toast(error?.message||'Не удалось изменить права');button.disabled=false}
});
$('adminAddMemberButton')?.addEventListener('click',async()=>{
 const email=String($('adminMemberEmail')?.value||'').trim().toLowerCase(),role=$('adminMemberRole')?.value,button=$('adminAddMemberButton');
 if(!PUSH_PROJECT_URL&&!email.endsWith('@azkar.test')){toast('Выбери адрес тестового профиля');return}
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){toast('Укажи корректный email');return}
 if(!appServices())return;
 button.disabled=true;button.textContent='Добавляем…';
 try{const {error}=await appServices().rpc('admin_set_member_role',{p_email:email,p_role:role});if(error)throw error;$('adminMemberEmail').value='';toast('Участник добавлен в команду');await refreshAdminPanelAccess()}
 catch(error){console.warn('Admin role assignment failed:',error);toast(error?.message||'Не удалось назначить роль')}
 finally{button.disabled=false;button.textContent='Добавить в команду'}
});
