function renderAdminDashboard(){
 if(!adminDashboardData)return;
 const data=adminDashboardData,stats=data.stats||{};
 $('adminRoleLabel').textContent='Тестовая роль: '+(adminRoleNames[data.role]||data.role);
 $('adminOverviewRole').textContent=$('adminRoleLabel').textContent;
 $('adminDashboardStatus').textContent=(PUSH_PROJECT_URL?'Данные загружены с сервера · ':'Этот браузер · ')+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
 const statItems=[
  ['Всего тестовых профилей',stats.users],
  ['Зарегистрированные аккаунты',stats.registered_accounts],
  ['Локальные профили',stats.guest_installs],
  ['Активные сегодня',stats.active_users_today],
  ['Новые профили сегодня',stats.new_users_today],
  ['Новые за 7 дней',stats.new_users_7d],
  ['Активные за 7 дней',stats.active_users_7d],
  ['Повторения зикров · 7 дней',stats.zikr_repeats_7d],
  ['Повторения азкаров · 7 дней',stats.azkar_repeats_7d],
  ['Завершённые наборы азкаров · 7 дней',stats.azkar_completed_7d],
  ['Активные push-подписки',stats.active_push],
  ['Профили по приглашениям',stats.referrals]
 ];
 $('adminStatsGrid').innerHTML=statItems.map(([label,value])=>'<div class="metric"><b>'+adminFormatCount(value)+'</b><span>'+label+'</span></div>').join('');
 renderAdminAnalytics();
 const figures=[stats.active_users_today,stats.zikr_repeats_7d,stats.azkar_repeats_7d];
 $('adminPulse').querySelectorAll('b').forEach((el,i)=>el.textContent=adminFormatCount(figures[i]));
 $('inboxCount').textContent=adminFormatCount(stats.support_new);
 $('inboxCount').hidden=!stats.support_new;
 const canManage=['owner','co_owner'].includes(data.role);
 $('adminAdsNav').hidden=!canManage;
 $('adminRuntimeSettingsNav').hidden=!canManage;
 $('adminModuleNav').querySelector('[data-admin-view="notifications"]').hidden=!['owner','co_owner','chief_admin'].includes(data.role);
 $('adminSupportNav').hidden=!['owner','co_owner','chief_admin','support'].includes(data.role);
 $('adminModuleNav').querySelector('[data-admin-view="audit"]').hidden=!['owner','co_owner'].includes(data.role);
 $('adminAccessNav').hidden=!canManage;
 $('adminAddMemberBox').hidden=!canManage||!$('adminAddMemberBox').classList.contains('active');
 $('adminContentNav').hidden=!['owner','co_owner','chief_admin','editor'].includes(data.role);
 if([...$('adminModuleNav').querySelectorAll('[data-admin-view]')].some(button=>button.hidden&&button.classList.contains('active')))openAdminView('home');
 $('adminMemberRole').querySelector('option[value="co_owner"]').hidden=data.role!=='owner';
 const members=Array.isArray(data.members)?data.members:[];
 $('adminMembersList').innerHTML=members.length?members.map(member=>{
  const protectedOwner=member.role==='owner';
  const actions=canManage&&!protectedOwner?'<button class="btn danger" type="button" data-admin-revoke="'+esc(member.user_id)+'" style="margin-top:7px">Убрать из команды</button>':'';
  return '<div class="card" style="padding:12px;margin:8px 0;box-shadow:none"><div class="row wrap"><strong>'+esc(member.email||'Аккаунт без email')+'</strong><span class="pill">'+esc(adminRoleNames[member.role]||member.role)+'</span></div><div class="small" style="margin-top:5px">'+(member.status==='active'?'Активен':'Отозван')+'</div>'+actions+'</div>';
 }).join(''):'<p class="small">В команде пока никого нет.</p>';
}
const adminPanelCard=$('adminPanelCard');
$('adminPulse').onclick=()=>openAdminView('statistics');
$('adminScreenTitle').closest('.adminFullscreenTop').append($('adminRefreshButton'));
$('adminPanelCard').querySelector('.adminPanelActions').remove();
let adminCurrentView='home';
adminPanelCard?.querySelector(':scope > summary')?.addEventListener('click',event=>{
 event.preventDefault();
 if(adminPanelCard.hidden)return;
 if(!PUSH_PROJECT_URL)refreshAdminPanelAccess();
 adminPanelCard.classList.add('adminFullscreen');adminPanelCard.open=true;document.body.classList.add('adminFullscreenOpen');
 openAdminView('home');
});
function closeAdminFullscreen(){if(!adminPanelCard)return;adminPanelCard.classList.remove('adminFullscreen');adminPanelCard.open=false;document.body.classList.remove('adminFullscreenOpen');adminCurrentView='home';}
$('adminFullscreenBack')?.addEventListener('click',()=>{if(adminCurrentView==='home')closeAdminFullscreen();else openAdminView('home');});
$('adminRefreshButton')?.addEventListener('click',async()=>{const button=$('adminRefreshButton');if(button.disabled)return;button.disabled=true;try{await refreshAdminPanelAccess()}finally{button.disabled=false}});
function openAdminView(view){
 const allowed=['home','overview','statistics','users','support','team','content','notifications','ads','app-settings','audit','access'];
 if(!allowed.includes(view))return;
 const nav=$('adminModuleNav'),home=view==='home';
 const selected=home?null:nav?.querySelector('[data-admin-view="'+view+'"]');
 if(!home&&(!selected||selected.hidden))return;
 adminCurrentView=view;
 $('adminPulse').hidden=!home;
 nav.hidden=!home;
 $('adminDashboardContent').hidden=home;
 $('adminScreenTitle').textContent=home?'Управление':selected.querySelector('strong').textContent;
 $('adminScreenSubtitle').textContent=home?(PUSH_PROJECT_URL?'AZKAR · Управление приложением':'AZKAR · Только на этом устройстве'):selected.querySelector('small').textContent;
 $('adminFullscreenBack').setAttribute('aria-label',home?'Вернуться в настройки':'Вернуться в административную панель');
 nav.querySelectorAll('[data-admin-view]').forEach(button=>{
  const active=button===selected;
  button.classList.toggle('active',active);
  if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
 });
 document.querySelectorAll('#adminDashboardContent [data-admin-panel]').forEach(panel=>{
  const active=panel.getAttribute('data-admin-panel')===view;
  panel.hidden=!active;
  panel.classList.toggle('active',active);
 });
 const scrollArea=adminPanelCard.querySelector(':scope > .mzpSettingsBody');
 if(scrollArea){
  scrollArea.scrollTop=0;
  requestAnimationFrame(()=>{scrollArea.scrollTop=0;});
 }
 if(view==='users')loadAdminUsers();
 if(view==='support')loadAdminSupportTickets();
 if(view==='audit')loadAdminAuditLog();
 if(view==='notifications')loadAdminPushAudience();
 if(view==='ads')loadAdminAdCampaigns();
 if(view==='app-settings')loadAdminRuntimeSettings();
}
