const adminRoleNames={owner:'Владелец',co_owner:'Совладелец',chief_admin:'Главный администратор',editor:'Редактор',support:'Поддержка',analyst:'Аналитик'};
let adminDashboardData=null;
async function refreshAdminPanelAccess(){
 const card=$('adminPanelCard');if(!card)return;
 if(!appServices()){card.hidden=true;adminDashboardData=null;if(card.classList.contains('adminFullscreen'))closeAdminFullscreen();return}
 card.hidden=true;
 try{
  const {data:userResult,error:userError}=await appServices().auth.getUser();if(userError)throw userError;
  const user=userResult.user;
  if(!user||user.is_anonymous){adminDashboardData=null;return}
  const {data,error}=await appServices().rpc('admin_get_dashboard');
  if(error)throw error;
  const allowedRoles=['owner','co_owner','chief_admin','editor','support','analyst'];
  if(!data||!allowedRoles.includes(data.role)){adminDashboardData=null;card.hidden=true;return}
  adminDashboardData=data;
  renderAdminDashboard();
  card.hidden=false;
  loadAdminContent();
 }catch(error){
  adminDashboardData=null;
  card.hidden=true;
  if(!/admin_access_denied/i.test(error?.message||''))console.warn('Admin panel access check failed:',error);
 }finally{
  if(card.hidden&&card.classList.contains('adminFullscreen'))closeAdminFullscreen();
 }
}
let adminAnalyticsPeriod=7;
function adminFormatCount(value){return Number(value||0).toLocaleString('ru-RU')}
function renderAdminMiniChart(targetId,rows,valueKey,periodLabel,totalId){
 const target=$(targetId);if(!target)return;
 const values=rows.map(row=>Number(row[valueKey]||0)),max=Math.max(1,...values);
 target.innerHTML=rows.map((row,index)=>{
  const value=values[index],height=value?Math.max(5,Math.round(value/max*100)):2;
  const date=new Date(row.day+'T12:00:00');
  const label=date.toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'});
  return '<div class="adminBarColumn" title="'+esc(label+': '+adminFormatCount(value))+'"><div class="adminBarValue">'+(value?adminFormatCount(value):'')+'</div><div class="adminBarTrack"><i style="height:'+height+'%"></i></div><small>'+label+'</small></div>';
 }).join('');
 const total=values.reduce((sum,value)=>sum+value,0);
 if($(totalId))$(totalId).textContent=periodLabel+' · '+adminFormatCount(total);
}
function renderAdminAnalytics(){
 if(!adminDashboardData)return;
 const days=adminAnalyticsPeriod;
 const signups=(Array.isArray(adminDashboardData.daily_signups)?adminDashboardData.daily_signups:[]).slice(-days);
 const activity=(Array.isArray(adminDashboardData.daily_activity)?adminDashboardData.daily_activity:[]).slice(-days);
 const label='За '+days+' дней';
 renderAdminMiniChart('adminSignupChart',signups,'count',label,'adminSignupTotal');
 renderAdminMiniChart('adminActivityChart',activity.map(row=>({...row,amount:Number(row.zikr_repeats||0)+Number(row.azkar_repeats||0)+Number(row.azkars_completed||0)})),'amount',label,'adminActivityTotal');
 renderAdminMiniChart('adminParticipantsChart',activity,'participants',label,'adminParticipantsTotal');
 const stats=adminDashboardData.stats||{};
 $('adminSupportStats').innerHTML=[
  ['Новые',stats.support_new],['В работе',stats.support_progress],['Решённые',stats.support_resolved]
 ].map(([label,value])=>'<div><span>'+label+'</span><b>'+adminFormatCount(value)+'</b></div>').join('');
 $('adminHealthStats').innerHTML=[
  ['Активные push-подписки',stats.active_push],['Опубликовано азкаров',stats.published_content],['Черновики',stats.draft_content]
 ].map(([label,value])=>'<div><span>'+label+'</span><b>'+adminFormatCount(value)+'</b></div>').join('');
}
document.querySelectorAll('[data-admin-period]').forEach(button=>button.addEventListener('click',()=>{
 adminAnalyticsPeriod=Number(button.getAttribute('data-admin-period'))===30?30:7;
 document.querySelectorAll('[data-admin-period]').forEach(item=>item.classList.toggle('active',item===button));
 renderAdminAnalytics();
}));
