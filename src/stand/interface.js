function standProfilePicker(parent){
 const group=document.createElement('div');
 group.className='standProfiles';
 group.innerHTML='<div class="profileModes"><button type="button" aria-pressed="true">Войти</button><button type="button" aria-pressed="false">Регистрация</button></div><div class="profileList"></div><form hidden><label>Имя профиля<input required maxlength="40" autocomplete="nickname"></label><button class="btn primary">Создать профиль</button></form>';
 const [login,register]=group.querySelectorAll('button'),list=group.querySelector('.profileList'),form=group.querySelector('form');
 function mode(create){
  register.setAttribute('aria-pressed',String(create));
  login.setAttribute('aria-pressed',String(!create));
  form.hidden=!create;list.hidden=create;
  if(create)form.querySelector('input').focus();
 }
 login.onclick=()=>mode(false);register.onclick=()=>mode(true);
 for(const p of stand.read().profiles){
  const button=document.createElement('button');
  button.type='button';button.dataset.profile=p.id;
  button.disabled=p.id===testProfile;
  const name=document.createElement('span');
  name.textContent=stand.displayName(p.id);
  const action=document.createElement('small');
  action.textContent=button.disabled?'Текущий профиль':'Войти';
  button.append(name,action);
  button.title=stand.email(p.id);
  button.onclick=()=>stand.switchProfile(p.id);
  list.append(button);
 }
 form.onsubmit=e=>{
  e.preventDefault();
  const input=form.querySelector('input'),name=input.value.trim();
  if(!name){input.value='';input.reportValidity();return}
  stand.switchProfile(null,name);
 };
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
 $('mzpCabinetProfileStatus').textContent='Локальные профили без пароля. Доступны каждому в этом браузере.';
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

function showCommunityWeek(){
 const chart=$('communityWeek'),week=stand.week();
 const peak=Math.max(1,...week.map(d=>d.zikr_repeats+d.azkar_repeats));
 const bars=chart.querySelector('.weekBars'),output=chart.querySelector('output');
 bars.replaceChildren();
 for(const d of week){
  const b=document.createElement('button'),total=d.zikr_repeats+d.azkar_repeats;
  b.type='button';b.setAttribute('aria-label',d.day+' · '+total);
  b.innerHTML='<i></i><span>'+d.day.slice(-2)+'</span>';
  b.firstChild.style.height=Math.round(58*total/peak)+4+'px';
  b.onclick=()=>{
   for(const node of bars.children)node.setAttribute('aria-pressed',String(node===b));
   output.textContent=d.day.slice(5).split('-').reverse().join('.')+' · '+d.zikr_repeats+' '+azkarTranslate('Зикров')+' · '+d.azkar_repeats+' '+azkarTranslate('Азкаров')+' · '+d.participants+' '+azkarTranslate('Участников');
  };
  bars.append(b);
 }
 bars.lastChild.click();
}
