function standProfilePicker(parent){
 const group=document.createElement('div');
 group.className='standProfiles';
 const select=document.createElement('select');
 select.setAttribute('aria-label','Тестовый профиль');
 for(const p of stand.read().profiles){
  select.add(new Option([stand.email(p.id),adminRoleNames[p.role]||'Участник'].join(' · '),p.id,false,p.id===testProfile));
 }
 select.onchange=()=>stand.switchProfile(select.value);
 const create=document.createElement('button');
 create.textContent='Создать тестовый профиль';
 create.className='btn soft';
 create.onclick=()=>stand.switchProfile();
 group.append(select,create);
 parent.append(group);
}
function startStand(){
 stand.init();
 // Preserve the canonical build marker in the source for legacy update readers.
 $('appBuildVariant').textContent='Тестовая';
 setPersonalCloudStatus('Только на этом устройстве');
 $('accountSecuritySettings').hidden=true;
 $('accountSecuritySettings').inert=true;
 $('mzpCabinetAccountType').textContent=stand.email(testProfile);
 $('mzpCabinetProfileStatus').textContent='Профили хранятся в этом браузере. Вход в рабочий аккаунт отключён.';
 standProfilePicker(document.querySelector('.mzpCabinetProfileGroup'));
 const access=$('adminMemberEmail');
 const list=document.createElement('datalist');
 list.id='standMembers';
 for(const p of stand.read().profiles)if(p.role!=='owner')list.append(new Option(stand.email(p.id)));
 access.setAttribute('list',list.id);access.placeholder='user1@azkar.test';
 access.after(list);
 $('adminAddMemberBox').querySelector('label[for="adminMemberEmail"]').textContent='Адрес тестового профиля из личного кабинета';
 $('adminPushSendButton').textContent='Предпросмотр уведомления';
 $('supportSubmit').textContent='Сохранить обращение';
 const button=$('toggleReminders');
 function update(){
  button.setAttribute('aria-pressed',String(!!db.standReminders));
  button.textContent=db.standReminders?'Выключить напоминания':'Включить напоминания';
  $('reminderStatus').textContent='На стенде напоминания о намазах и азкарах видны только в открытом приложении.';
 }
 button.onclick=()=>{db.standReminders=!db.standReminders;persist(false);update()};
 update();
 refreshAdminPanelAccess();
 applyRuntimeAppSettings();
 loadPublishedAdhkar();
 loadPublicAdCampaigns();
 // Select a published dhikr as the starting point for a personal counter.
 const library=document.createElement('select');
 library.id='standLibrary';
 library.setAttribute('aria-label','Из каталога');
 $('addForm').querySelector('h3').after(library);
 $('addBtn').addEventListener('click',()=>{
  const texts=stand.catalog().filter(x=>x.is_published&&x.content_type==='zikr');
  library.replaceChildren(new Option('Из каталога',''),...texts.map(x=>new Option(x.title,x.slug)));
  library.onchange=()=>{
   const item=texts.find(x=>x.slug===library.value);
   $('fGroup').value='custom';$('fName').value=item?.title||'';$('fArabic').value=item?.arabic||'';
   $('fTrans').value=item?.translation||'';$('fTarget').value=item?.target||99;
  };
 });
}
function checkStandReminders(){
 if(!db.standReminders||db.prayerDate!==localPrayerDate()||!validPrayerTimes(db.prayerTimes))return;
 const time=new Date().toTimeString().slice(0,5);
 const slot=prayerKeys.find(k=>k!=='Sunrise'&&db.prayerTimes[k]===time);
 if(!slot||lastReminderDate===db.prayerDate+time)return;
 lastReminderDate=db.prayerDate+time;
 const message={Fajr:'Фаджр · Утренние азкары',Dhuhr:'Зухр',Asr:'Аср',Maghrib:'Магриб · Вечерние азкары',Isha:'Иша'}[slot];
 toast(time+' · '+message);
}
