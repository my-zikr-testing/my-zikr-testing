// Demo only. A registration attaches to the current reading history, never a new persona.
function mountStandAccount(){
 const key='azkar_demo_account_v1',root=$('personalCabinetSettings');
 const group=document.createElement('div');
 group.className='standProfiles standAuth';
 group.innerHTML=`
  <div class="profileModes">
   <button type="button" aria-controls="passwordSignIn">Войти</button>
   <button type="button" aria-controls="standRegistration">Регистрация</button>
  </div>
  <form id="standRegistration" class="passwordCard" method="post">
   <label for="standEmail">Электронная почта</label>
   <input id="standEmail" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="name@example.com">
   <label for="standNickname">Имя</label>
   <div class="authField"><input id="standNickname" name="nickname" required maxlength="40" autocomplete="given-name" pattern=".*\\S.*"></div>
   <button class="btn primary">Получить ссылку</button>
  </form>
  <section class="demoLetter" hidden>
   <strong>Тестовое письмо</strong><small translate="no"></small>
   <button class="btn primary">Подтвердить почту</button>
   <button class="btn">Назад</button>
  </section>
  <div class="authSuccess" role="status" tabindex="-1"></div>
  <button class="btn" data-logout>Выйти</button>
  <button class="btn" data-delete>Удалить аккаунт</button>`;
 root.querySelector('.mzpCabinetProfileGroup').append(group);
 const signIn=$('passwordSignIn'),password=$('accountLoginPassword'),loginEmail=$('accountLoginEmail');
 const hint=document.createElement('p'),message=document.createElement('p');
 hint.className='demoHint';
 hint.innerHTML='<span>Тестовый пароль</span> — <code translate="no">azkar-demo</code>. <span>Не вводите настоящий пароль.</span>';
 message.setAttribute('role','alert');
 signIn.querySelector('.passwordField').classList.add('authField');
 $('accountLoginButton').before(message);
 loginEmail.required=true;
 password.required=true;
 password.autocomplete=loginEmail.autocomplete='off';
 const modes=group.querySelector('.profileModes'),[login,register]=modes.children;
 signIn.append(hint);
 const form=group.querySelector('form'),{nickname,email}=form.elements;
 form.after(signIn);
 const letter=group.querySelector('section'),[,address,verify,back]=letter.children;
 const logout=group.querySelector('[data-logout]'),remove=group.querySelector('[data-delete]');
 const success=group.querySelector('.authSuccess');
 const read=()=>JSON.parse(profileStore.getItem(key)||'null');
 function reject(input,text){
  message.textContent=text;
  input.setAttribute('aria-invalid','true');
  input.focus();
  if(preferredScroll()!=='instant')input.animate(
   [0,-5,4,-3,2,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:320});
 }
 message.id='standLoginError';
 for(const field of [loginEmail,password])field.setAttribute('aria-describedby',message.id);
 function clearError(){
  message.textContent='';
  loginEmail.removeAttribute('aria-invalid');
  password.removeAttribute('aria-invalid');
 }
 group.addEventListener('input',clearError);
 $('mzpCabinetProfileStatus').textContent='Тестовый режим. Письма не отправляются. Данные доступны только в этом браузере.';
 function show(create=false){
  const account=read(),active=account?.active;
  $('mzpCabinetAccountType').textContent=active?account.email:'Гостевой режим';
  $('profileAction').textContent=active?'Аккаунт':'Войти';
  modes.hidden=!!account;
  register.setAttribute('aria-pressed',String(create));
  login.setAttribute('aria-pressed',String(!create));
  nickname.disabled=!create;
  letter.hidden=true;
  form.hidden=!!active||!create;
  signIn.hidden=!!active||create;
  signIn.reset();
  clearError();
  success.textContent='';
  logout.hidden=!active;
  remove.hidden=!account&&!db.profileName;
 }
 function save(account,created=false){
  if(account)profileStore.setItem(key,JSON.stringify(account));
  else profileStore.removeItem(key);
  db.profileName=account?.active?account.name:'';
  persist(false);
  root.dispatchEvent(new Event('profilechange'));
  form.reset();
  show();
  if(account?.active){
   success.textContent=created?'Профиль создан':'Вход выполнен';
   success.focus();
  }else loginEmail.focus();
 }
 function switchMode(create){
  if(create===signIn.hidden)return;
  const mail=create?loginEmail.value:email.value;
  show(create);
  (create?email:loginEmail).value=mail;
 }
 login.onclick=()=>switchMode(false);
 register.onclick=()=>switchMode(true);
 signIn.onsubmit=e=>{
  e.preventDefault();
  const account=read();
  const validDemo=password.value==='azkar-demo';
  password.value='';
  if(password.type==='text')signIn.querySelector('.passwordEye').click();
  if(!account)return reject(loginEmail,'Сначала зарегистрируйтесь на этом устройстве.');
  if(account.email!==loginEmail.value.trim().toLowerCase()||!validDemo){
   return reject(account.email===loginEmail.value.trim().toLowerCase()?password:loginEmail,'Проверьте почту и тестовый пароль.');
  }
  save({...account,active:true});
 };
 $('accountMagicLink').onclick=()=>{
  clearError();
  if(!loginEmail.reportValidity())return;
  email.value=loginEmail.value;
  form.requestSubmit();
 };
 form.onsubmit=e=>{
  e.preventDefault();
  clearError();
  const account=read(),mail=email.value.trim().toLowerCase();
  if(!account&&nickname.disabled)return reject(loginEmail,'Сначала зарегистрируйтесь на этом устройстве.');
  if(account&&account.email!==mail)return reject(loginEmail,'Введите почту текущего аккаунта.');
  const pending=account||{name:nickname.value.trim().replace(/\s+/g,' '),email:mail};
  signIn.reset();
  signIn.hidden=modes.hidden=form.hidden=remove.hidden=true;
  address.textContent=mail;
  letter.hidden=false;
  verify.onclick=()=>{
   const current=read();
   if(current?.email!==account?.email){show();return}
   save({...pending,active:true},!account);
  };
  verify.focus();
 };
 back.onclick=()=>{
  const create=!nickname.disabled;
  show(create);
  if(!create)loginEmail.value=email.value;
  (create?email:loginEmail).focus();
 };
 logout.onclick=()=>save({...read(),active:false});
 remove.onclick=()=>{
  if(confirm('Удалить имя и почту с этого устройства? Прогресс чтения сохранится.'))save(null);
 };
 show();
}
function standProfilePicker(parent){
 const group=document.createElement('div');
 group.className='standProfiles';
 const list=document.createElement('div');
 list.className='profileList';
 group.append(list);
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
 parent.append(group);
}
function startStand(){
 stand.init();
 // Preserve the canonical build marker in the source for legacy update readers.
 $('appBuildVariant').textContent='Тестовая';
 setPersonalCloudStatus('Только на этом устройстве');
 $('syncDetails').hidden=true;
 $('storageModeLabel').textContent='Только в этом браузере';
 $('accountSecuritySettings').hidden=true;
 $('accountSecuritySettings').inert=true;
 mountStandAccount();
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
 button.onclick=()=>{db.standReminders=!db.standReminders;persist(false);update();settingsScreens.refresh()};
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
