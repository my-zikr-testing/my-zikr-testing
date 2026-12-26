/* AZKAR_PERSONAL_CABINET_V1: real profile, activity, achievements and account tools. */
(function(){
 const root=document.getElementById('personalCabinetSettings');if(!root)return;
 let cabinetReferralCount=0,cabinetReferralLoaded=false,cabinetReferralUid=null,cabinetReferralBusy=false;
 let nameEdited=false,nameUid=cloudUser?.id??null;
 async function refreshCabinetReferrals(){
  const uid=cloudUser?.id??null;
  if(uid!==cabinetReferralUid){cabinetReferralUid=uid;cabinetReferralCount=0;cabinetReferralLoaded=false;cabinetReferralBusy=false;}
  if(!uid||!cloudClient||cabinetReferralLoaded||cabinetReferralBusy)return;
  cabinetReferralBusy=true;
  try{
   const {data,error}=await cloudClient.rpc('get_my_referral_stats');
   if(error)throw error;
   if(cabinetReferralUid!==uid||cloudUser?.id!==uid)return;
   cabinetReferralCount=Math.max(0,Number(data?.total)||0);cabinetReferralLoaded=true;
   if(root.open)render();
  }catch(error){console.warn('Referral achievements unavailable',error)}
  finally{if(cabinetReferralUid===uid)cabinetReferralBusy=false;}
 }
 const byId=id=>document.getElementById(id),nameKey='mzp_profile_name_v1';
 function activityMap(){
  const dayKey=date=>/^\d{4}-\d{2}-\d{2}$/.test(date),items=Array.isArray(db.items)?db.items:[],keys=[...new Set([...Object.keys(db.history||{}),...items.flatMap(item=>Object.keys(item.counts||{})),...Object.keys(db.adhkarCounts||{})])].filter(dayKey),zikr={},azkar={};
  for(const date of keys){const saved=statsNum(db.history?.[date]);zikr[date]=saved===null?items.reduce((sum,item)=>sum+Math.max(0,Number(item.counts?.[date])||0),0):saved}
  const goals=new Set(stand.catalog().filter(x=>x.content_type==='adhkar').map(x=>x.slug));
  for(const [date,values] of Object.entries(db.adhkarCounts||{}))if(dayKey(date)&&values&&typeof values==='object')azkar[date]=Object.entries(values).filter(([id])=>goals.has(id)).reduce((sum,[,n])=>sum+Math.max(0,Number(n)||0),0);
  for(const item of items.filter(item=>item.group==='morning'||item.group==='evening'))for(const [date,n] of Object.entries(item.counts||{}))if(dayKey(date))azkar[date]=(azkar[date]||0)+Math.max(0,Number(n)||0);
  if(recoveredPersonalUser===cloudUser?.id)for(const [date,row] of Object.entries(recoveredPersonalStats?.daily||{})){if(dayKey(date)){zikr[date]=Math.max(zikr[date]||0,statsNum(row.zikr)||0);azkar[date]=Math.max(azkar[date]||0,statsNum(row.azkar)||0)}}
  const total={};for(const date of new Set([...Object.keys(zikr),...Object.keys(azkar)]))total[date]=(zikr[date]||0)+(azkar[date]||0);
  return {total,zikr,azkar};
 }
 function render(){
  const activity=activityMap(),p={zikr:Object.values(activity.zikr).reduce((a,b)=>a+b,0),azkar:Object.values(activity.azkar).reduce((a,b)=>a+b,0),days:Object.values(activity.total).filter(n=>n>0).length},name=String(db.profileName||'').trim();
  if(recoveredPersonalStats&&recoveredPersonalUser===cloudUser?.id){p.zikr=Math.max(p.zikr,statsNum(recoveredPersonalStats.zikr)||0);p.azkar=Math.max(p.azkar,statsNum(recoveredPersonalStats.azkar)||0);p.days=Math.max(p.days,statsNum(recoveredPersonalStats.days)||0)}
  const uid=cloudUser?.id??null;
  if(!PUSH_PROJECT_URL)cabinetReferralCount=stand.invites();
  if(uid!==nameUid){nameUid=uid;nameEdited=false;}
  if(PUSH_PROJECT_URL&&uid!==cabinetReferralUid)cabinetReferralCount=0;
  if(!nameEdited)byId('mzpCabinetName').value=name;
  byId('mzpCabinetGreeting').textContent=name||'Мой профиль';byId('mzpCabinetAvatar').textContent=(name||'А').charAt(0).toLocaleUpperCase('ru-RU');
  byId('mzpCabinetZikr').textContent=statsFmt(p.zikr);byId('mzpCabinetAzkar').textContent=statsFmt(p.azkar);byId('mzpCabinetDays').textContent=statsFmt(p.days);
  const today=communityDateKey();
  const milestones=[['🌱','1 зикр',p.zikr>=1],['🌿','100 зикров',p.zikr>=100],['🌳','500 зикров',p.zikr>=500],['🏅','1 000 зикров',p.zikr>=1000],['🏆','5 000 зикров',p.zikr>=5000],['💎','10 000 зикров',p.zikr>=10000],['👑','50 000 зикров',p.zikr>=50000],['✨','100 000 зикров',p.zikr>=100000],['📿','1 азкар',p.azkar>=1],['🌙','10 азкаров',p.azkar>=10],['⭐','50 азкаров',p.azkar>=50],['🕌','100 азкаров',p.azkar>=100],['🌟','500 азкаров',p.azkar>=500],['💫','1 000 азкаров',p.azkar>=1000],['📅','1 активный день',p.days>=1],['🗓️','7 активных дней',p.days>=7],['🔥','30 активных дней',p.days>=30],['🏵️','100 активных дней',p.days>=100],['🥇','365 активных дней',p.days>=365],['🤝','1 приглашённый друг',cabinetReferralCount>=1],['👥','10 приглашённых друзей',cabinetReferralCount>=10],['💚','50 приглашённых друзей',cabinetReferralCount>=50],['🌍','100 приглашённых друзей',cabinetReferralCount>=100]];
  const earned=milestones.filter(item=>item[2]).length;byId('mzpCabinetAchievementsCount').textContent=earned+' из '+milestones.length+' получено';
  byId('mzpCabinetAchievements').innerHTML=milestones.map(([icon,label,done])=>'<div class="mzpCabinetAchievement'+(done?'':' is-locked')+'"><i>'+icon+'</i><span>'+label+'<small>'+(done?'Получено':'Ещё впереди')+'</small></span></div>').join('');
  const selected=Number(root.querySelector('.mzpCabinetPeriods button.is-selected')?.dataset.days)||7;
  const end=Date.parse(today);
  const buckets=Array(Math.min(selected,15)).fill(0);
  let zikr=0,azkar=0,days=0;
  // Both keys represent calendar days in the community time zone.
  for(const [date,total] of Object.entries(activity.total)){
   const offset=(end-Date.parse(date))/86400000;
   if(!(offset>=0&&offset<selected))continue;
   zikr+=activity.zikr[date]||0;
   azkar+=activity.azkar[date]||0;
   if(total>0)days++;
   buckets[Math.floor((selected-1-offset)*buckets.length/selected)]+=total;
  }
  byId('mzpCabinetPeriodZikr').textContent=statsFmt(zikr);
  byId('mzpCabinetPeriodAzkar').textContent=statsFmt(azkar);
  byId('mzpCabinetPeriodDays').textContent=statsFmt(days);
  const peak=Math.max(1,...buckets);
  const plot=byId('activityPlot');
  plot.hidden=!days;
  if(days){
   const dateLabel=ms=>new Date(ms).toISOString().slice(5,10).split('-').reverse().join('.');
   byId('activityStart').textContent=dateLabel(end-(selected-1)*86400000);
   byId('activityEnd').textContent=dateLabel(end);
   plot.innerHTML=buckets.map(n=>n?'<i style="height:'+100*n/peak+'%"></i>':'<i class="empty"></i>').join('');
  }
  root.querySelectorAll('.mzpCabinetPeriods button').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.days)===selected)));

 }
 window.addEventListener('mzp-personal-stats-ready',()=>{if(root.open){render();refreshCabinetReferrals()}});
 byId('mzpCabinetName').addEventListener('input',()=>{nameEdited=true});
 root.addEventListener('toggle',()=>{
  if(!root.open)return;render();loadRecoveredPersonalStats();
  refreshCabinetReferrals();
  if(cloudClient)cloudClient.auth.getUser().then(({data,error})=>{
   if(error||!data?.user){byId('mzpCabinetAccountType').textContent='Гостевой режим';return}
   const user=data.user;byId('mzpCabinetAccountType').textContent=user.is_anonymous?'Гостевой аккаунт · привяжи email для восстановления':(user.email||'Подтверждённый аккаунт');
   if(user.created_at)byId('mzpCabinetProfileStatus').textContent='Аккаунт создан: '+new Date(user.created_at).toLocaleDateString('ru-RU')+'. Имя профиля синхронизируется вместе с данными аккаунта.';
  }).catch(()=>{byId('mzpCabinetAccountType').textContent='Локальный профиль'});
 });
 byId('mzpCabinetPeriods').addEventListener('click',event=>{const button=event.target.closest('button[data-days]');if(!button)return;byId('mzpCabinetPeriods').querySelectorAll('button').forEach(item=>item.classList.toggle('is-selected',item===button));render()});
 byId('mzpCabinetNameSave').addEventListener('click',()=>{
  const name=String(byId('mzpCabinetName').value||'').trim().replace(/\s+/g,' ');
  if(name.length>40){byId('mzpCabinetProfileStatus').textContent='Имя должно быть не длиннее 40 символов.';return}
  try{db.profileName=name;persist(false);nameEdited=false;
   const active=root.querySelector('.profileList button:disabled span');
   if(active)active.textContent=stand.displayName(testProfile);
   settingsScreens.refresh();byId('mzpCabinetProfileStatus').textContent='Имя профиля сохранено на устройстве.';render();toast('Профиль обновлён')}
  catch(error){byId('mzpCabinetProfileStatus').textContent='Не удалось сохранить имя на устройстве.'}
 });

})();
