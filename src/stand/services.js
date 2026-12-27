// Test-only storage. Profiles are personas on one device, never Supabase users.
// Only the admin/catalog views use this adapter. Authentication and sync stay off.
function appServices(){return PUSH_PROJECT_URL?cloudClient:stand}
const stand=(()=>{
 const key='azkar_stand_v1';
 const now=()=>new Date().toISOString();
 const makeProfile=id=>({id,invite:crypto.randomUUID().replaceAll('-','').slice(0,12),created_at:now(),last_sign_in_at:now()});
 const fresh=()=>({profiles:[{...makeProfile('owner'),role:'owner'}],settings:{},audit:[],edits:[],tickets:[],ads:[],events:[]});
 function read(){
  const raw=localStorage.getItem(key);
  if(!raw)return fresh();
  return JSON.parse(raw);
 }
 function write(state,action,target_id,group='other'){
  if(action){
   state.audit.unshift({action,group,target_id,created_at:now(),actor_email:email(testProfile)});
   state.audit.length=Math.min(200,state.audit.length);
  }
  localStorage.setItem(key,JSON.stringify(state));
 }
 const email=id=>id+'@azkar.test';
 const profile=(s=read())=>s.profiles.find(p=>p.id===testProfile);
 const invites=()=>read().profiles.filter(p=>p.invitedBy===testProfile).length;
 function data(id){
  if(id===testProfile)return db;
  const prefix=id==='owner'?profileIndex().guest:'azkar_stand_'+id+':';
  try{return JSON.parse(localStorage.getItem(prefix+'moyZikrPro')||'{}')}catch{return {}}
 }
 function init(){
  const s=read(),user=profile(s);
  if(!user){localStorage.removeItem(standProfileKey);reloadProfile();return}
  if(user.initialName){
   if(!db.profileName){db.profileName=user.initialName;persist(false)}
   delete user.initialName;
  }
  user.last_sign_in_at=now();
  write(s);
 }
 function switchProfile(id,name){
  const s=read();
  if(!id){
   const user=makeProfile('user'+s.profiles.length);
   let ref;
   try{ref=JSON.parse(profileStore.getItem(REFERRAL_PENDING_KEY)||'null')?.code}catch{}
   user.invitedBy=s.profiles.find(p=>p.invite===ref)?.id;
   user.initialName=name;
   s.profiles.push(user);write(s);
   profileStore.removeItem(REFERRAL_PENDING_KEY);
   id=user.id;
  }
  if(!s.profiles.some(p=>p.id===id))return;
  localStorage.setItem(standProfileKey,id);
  reloadProfile();
 }
 const baseRows=['morning','evening'].flatMap(collection=>BUILTIN_ADHKAR[collection].map((x,i)=>({
  ...x,slug:x.id,collection,content_type:'adhkar',transliteration:x.translit,sort_order:i+1,is_published:true
 }))).concat(defaults.map(([title,arabic,translation,target],i)=>({
  title,arabic,translation,target,slug:'zikr-'+(i+1),sort_order:i+1,collection:'zikr',content_type:'zikr',is_published:true
 })));
 function catalog(s=read()){
  const bySlug=new Map(baseRows.map(x=>[x.slug,x]));
  for(const entry of s.edits)bySlug.set(entry.slug,entry.content_type==='adhkar'
   ?{...entry,source:adhkarSource(entry.source)}:entry);
  return [...bySlug.values()].sort((a,b)=>a.sort_order-b.sort_order);
 }
 function days(n){
  const today=new Date(communityDateKey()+'T12:00:00Z');
  return Array.from({length:n},(_,i)=>new Date(today.getTime()-(n-1-i)*86400000).toISOString().slice(0,10));
 }
 function totals(s){
  const goals=new Set(catalog(s).filter(x=>x.content_type==='adhkar').map(x=>x.slug));
  const people=s.profiles.map(x=>personalAllTime(data(x.id),goals));
  const sum=k=>people.reduce((n,x)=>n+x[k],0);
  return {people,all:{zikr:sum('zikr'),azkar:sum('azkar'),users:people.filter(x=>x.days).length},
   daily:{zikr_repeats:sum('todayZikr'),azkar_repeats:sum('todayAzkar'),active_users:people.filter(x=>x.todayZikr+x.todayAzkar).length}};
 }
 function refreshStats(){
  const {all,daily}=totals(read());
  allTimeCommunity=all;
  showStatValue('azZikr',daily.zikr_repeats);
  showStatValue('azRead',daily.azkar_repeats);
  showStatValue('azPeople',daily.active_users);
  renderAllTime();
 }
 function activity(people,dates){
  return dates.map(day=>{
   let participants=0,zikr_repeats=0,azkar_repeats=0;
   for(const p of people){
    const z=p.zikrs[day]||0,a=p.azkars[day]||0;
    if(z+a)participants++;
    zikr_repeats+=z;azkar_repeats+=a;
   }
   return {day,participants,zikr_repeats,azkar_repeats};
  });
 }
 function dashboard(s){
  const {people,daily}=totals(s),dates=days(30),week=dates.slice(-7);
  const daily_activity=activity(people,dates);
  const daily_signups=dates.map(day=>({day,count:s.profiles.filter(p=>communityCalendar.format(new Date(p.created_at))===day).length}));
  const active_users_7d=people.filter(p=>week.some(day=>p.zikrs[day]||p.azkars[day])).length;
  const sum=k=>daily_activity.slice(-7).reduce((n,x)=>n+x[k],0);
  const count=status=>s.tickets.filter(t=>t.status===status).length;
  const items=catalog(s).filter(x=>x.content_type==='adhkar');
  let completed=0;
  for(const {id} of s.profiles){
   const counts=data(id).adhkarCounts;
   for(const day of week)for(const set of Object.values(BUILTIN_ADHKAR)){
    if(set.length&&set.every(x=>counts?.[day]?.[x.id]>=x.target))completed++;
   }
  }
  return {role:profile(s).role,members:s.profiles.filter(p=>p.role).map(p=>({role:p.role,email:email(p.id),user_id:p.id})),daily_activity,daily_signups,
   stats:{users:people.length,registered_accounts:0,guest_installs:people.length,active_users_today:daily.active_users,
    new_users_today:daily_signups.at(-1).count,new_users_7d:daily_signups.slice(-7).reduce((n,x)=>n+x.count,0),
    active_users_7d,zikr_repeats_7d:sum('zikr_repeats'),azkar_repeats_7d:sum('azkar_repeats'),azkar_completed_7d:completed,
    referrals:s.profiles.filter(x=>x.invitedBy).length,support_new:count('new'),support_progress:count('in_progress'),support_resolved:count('resolved'),
    published_content:items.filter(x=>x.is_published).length,draft_content:items.filter(x=>!x.is_published).length}};
 }
 function saveTicket({category,message,contact,attachment}){
  const s=read(),ticket_number=s.tickets.length+1;
  const id=crypto.randomUUID(),fileKey='azkar_stand_ticket_'+id;
  s.tickets.unshift({category,message,contact,id,ticket_number,app_version:APP_VERSION,
   created_at:now(),attachment_path:attachment?.name,status:'new'});
  // Keep large screenshots out of activity reads and journal writes.
  try{
   if(attachment)localStorage.setItem(fileKey,JSON.stringify(attachment));
   write(s);
  }catch{
   localStorage.removeItem(fileKey);
   throw Error('Недостаточно места в браузере. Попробуй без вложения.');
  }
  return ticket_number;
 }
 function analytics(s){
  const counts=events=>({impressions:events.filter(e=>e.type==='impression').length,clicks:events.filter(e=>e.type==='click').length});
  return {totals:counts(s.events),campaigns:s.ads.map(({id})=>({id,...counts(s.events.filter(e=>e.id===id))})),
   daily:days(14).map(day=>({day,...counts(s.events.filter(e=>e.day===day))}))};
 }
 function run(name,p){
  const s=read(),role=profile(s)?.role;
  if(name==='get_public_app_settings')return s.settings;
  if(name==='get_active_ad_campaigns')return s.ads.filter(a=>a.is_active&&!a.archived_at&&(!a.starts_at||Date.parse(a.starts_at)<=Date.now())&&(!a.ends_at||Date.parse(a.ends_at)>Date.now())).sort((a,b)=>b.priority-a.priority);
  if(name==='log_ad_campaign_event'){
   const event={day:communityDateKey(),id:p.p_campaign_id,type:p.p_event_type,profile:testProfile};
   if(!s.events.some(e=>Object.keys(event).every(k=>e[k]===event[k]))){s.events.push(event);write(s)}
   return;
  }
  if(!role)throw Error('admin_access_denied');
  const manages=['owner','co_owner'].includes(role);
  if(name==='admin_get_dashboard')return dashboard(s);
  if(name==='admin_get_users'){
   const users=s.profiles.map(x=>({user_id:x.id,email:email(x.id),created_at:x.created_at,last_sign_in_at:x.last_sign_in_at,account_status:'guest'}))
    .filter(x=>x.email.includes(p.p_search.toLowerCase()));
   return {users,total:users.length};
  }
  if(manages||role==='chief_admin'||role==='editor'){
   if(name==='admin_get_content')return catalog(s);
   if(name==='admin_save_content'||name==='admin_archive_content'){
    const item=p.p_content||{...catalog(s).find(x=>x.slug===p.p_slug),is_published:false};
    if(!item.slug||!Number.isSafeInteger(item.target)||item.target<1)throw Error('Проверь количество повторений');
    s.edits=s.edits.filter(x=>x.slug!==item.slug).concat(item);
    if(Object.values(mapAzkarContent(catalog(s))).some(rows=>!rows.length))throw Error('В каждом наборе должен остаться хотя бы один азкар');
    return write(s,p.p_content?'content.saved':'content.archived',item.slug,'content');
   }
  }
  if(manages||role==='chief_admin'||role==='support'){
   if(name==='admin_get_support_tickets')return s.tickets.filter(x=>p.p_status==='all'||p.p_status===x.status)
    .map(t=>({...t,attachment:JSON.parse(localStorage.getItem('azkar_stand_ticket_'+t.id)||'null')}));
   if(name==='admin_update_support_ticket'){
    const t=s.tickets.find(x=>x.id===p.p_ticket_id);t.status=p.p_status;
    return write(s,'support_ticket_status_updated',t.ticket_number,'support');
   }
  }
  if(!manages)throw Error('admin_access_denied');
  switch(name){
   case 'admin_get_app_settings':return s.settings;
   case 'admin_update_app_settings':
    s.settings={...p.p_settings,updated_at:now()};write(s,'Настройки приложения');return s.settings;
   case 'admin_get_audit_log':return s.audit.filter(x=>(p.p_group==='all'||x.group===p.p_group)&&Date.now()-Date.parse(x.created_at)<p.p_days*86400000);
   case 'admin_get_ad_campaigns':return s.ads;
   case 'admin_get_ad_analytics':return analytics(s);
   case 'admin_save_ad_campaign':{
    const id=p.p_campaign.id||crypto.randomUUID();
    s.ads=s.ads.filter(x=>x.id!==id).concat({...p.p_campaign,id});return write(s,'Сохранение кампании',id);
   }
   case 'admin_delete_ad_campaign':
    s.ads.find(x=>x.id===p.p_campaign_id).archived_at=now();
    return write(s,'Архивация кампании',p.p_campaign_id);
   case 'admin_set_member_role':
   case 'admin_revoke_member':{
    const u=s.profiles.find(x=>email(x.id)===p.p_email||x.id===p.p_user_id);
    if(!u)throw Error('Сначала создай тестовый профиль в личном кабинете');
    if(u.role==='owner'||(role!=='owner'&&[u.role,p.p_role].includes('co_owner')))throw Error('Недостаточно прав');
    u.role=p.p_role||null;
    return write(s,p.p_role?'admin.member_role_set':'admin.member_revoked',u.id,'access');
   }
   default:throw Error('Недоступно в тестовой версии');
  }
 }
 async function rpc(name,p={}){try{return {data:run(name,p)}}catch(error){return {error}}}
 function preview(title,body){
  $('adminPushStatus').textContent=title+' — '+body;
  toast(title+' · '+body);
 }
 return {init,displayName:id=>data(id).profileName||email(id),profile,read,invites,email,switchProfile,catalog,refreshStats,saveTicket,preview,rpc,
  auth:{getUser:async()=>({data:{user:{id:testProfile}}})}};
})();
