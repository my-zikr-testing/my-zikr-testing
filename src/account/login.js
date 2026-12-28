let pairRequest=null;
function randomSecret(){
 return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
}
function clearPair(){
 pairRequest=null;
 $('pairCode').textContent='';
 $('pairFinish').hidden=true;
}
$('pairStart').onclick=async()=>{
 const email=$('accountLoginEmail').value.trim().toLowerCase();
 if(activeAccount||!cloudClient||!navigator.onLine||!/^\S+@\S+\.\S+$/.test(email)){
  $('accountPasswordStatus').textContent='Для входа нужен интернет и email аккаунта.';return;
 }
 const deadline=Math.floor(Date.now()/1000)+150,secret=randomSecret();
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(['azkar-v5',email,deadline,secret])));
 const code=Array.from(new Uint8Array(bytes).slice(0,16),n=>n.toString(16).padStart(2,'0')).join('');
 pairRequest={action:'redeem',deadline,secret,email};
 $('pairCode').textContent=deadline+'-'+code;
 $('pairFinish').hidden=false;
 setTimeout(()=>{if(pairRequest?.secret===secret)clearPair()},150000);
};
$('pairApprove').onclick=async()=>{
 const status=$('accountPasswordStatus'),email=cloudUser?.email?.toLowerCase();
 const input=$('pairInput'),match=input.value.trim().match(/^(\d{10})-([a-f0-9]{32})$/);
 if(!match||!email||!activeAccount||leavingAccount){status.textContent='Проверь код и аккаунт.';return}
 if(!confirm('Разрешить вход в '+email+' на устройстве с этим кодом? Подтверждай только код, который видишь в своём установленном приложении.'))return;
 input.value='';
 try{
  const {data,error}=await cloudClient.functions.invoke('azkar-auth-handoff',{body:{action:'approve',email,deadline:Number(match[1]),code:match[2]}});
  if(error||!data?.ok)throw new Error();
  status.textContent='Вход разрешён. Заверши его в установленном приложении.';
 }catch{status.textContent='Не удалось подтвердить код. Можно войти по паролю.'}
};
async function redeemPair(request){
 const response=await fetch(PUSH_PROJECT_URL+'/functions/v1/azkar-auth-handoff',{
  method:'POST',headers:{apikey:PUSH_ANON_KEY,'Content-Type':'application/json'},
  body:JSON.stringify(request),cache:'no-store',redirect:'error'
 });
 if(!response.ok)throw new Error();
 const tokens=await response.json();
 if(activeAccount||accountId(storedUser())||leavingAccount||pairRequest!==request)throw new Error();
 if(!tokens.access_token||!tokens.refresh_token||Date.now()>=request.deadline*1000)throw new Error();
 clearPair();
 return cloudClient.auth.setSession({access_token:tokens.access_token,refresh_token:tokens.refresh_token});
}
$('pairFinish').onclick=()=>{if(pairRequest&&!activeAccount)loginAccount(pairRequest)};
for(const button of document.querySelectorAll('.passwordEye')){
 const input=$(button.getAttribute('aria-controls'));
 const mask=()=>{input.type='password';button.setAttribute('aria-pressed','false')};
 button.onclick=()=>{
  if(input.type==='password'){input.type='text';button.setAttribute('aria-pressed','true')}
  else mask();
 };
 input.form?.addEventListener('reset',mask);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)mask()});
 document.addEventListener('toggle',event=>{if(event.target.contains(input)&&!event.target.open)mask()},true);
}
$('passwordSignIn').onsubmit=event=>{
 event.preventDefault();
 loginAccount();
};
async function loginAccount(pair=null){
 const email=String($('accountLoginEmail')?.value||'').trim().toLowerCase();
 const password=String($('accountLoginPassword')?.value||'');
 const button=$('accountLoginButton'),status=$('accountPasswordStatus');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){status.textContent='Введи корректный email.';return}
 if(!pair&&!password){status.textContent='Введи пароль.';return}
 if(!cloudClient||!navigator.onLine){status.textContent='Для входа необходимо подключение к интернету.';return}
 if(personalCloudConflict||profileStore.getItem('mzp_cloud_conflict_v1')==='1'){status.textContent='Сначала разреши конфликт синхронизации. Локальная копия сохранена.';return}
 if(personalCloudBusy){status.textContent='Дождись завершения текущей синхронизации и повтори вход.';return}
 button.disabled=true;button.textContent='Входим…';status.textContent='Сохраняем текущие данные и проверяем аккаунт…';
 $('accountLoginPassword').value='';
 const guestPayload=buildPersonalCloudPayload();
 const wasReady=personalCloudReady;
 let signedIn=false;
 try{
  profileStore.setItem('mzp_auth_guest_backup_v1',JSON.stringify(guestPayload));
  createLocalDataBackup();
  clearTimeout(personalCloudTimer);
  personalCloudBusy=true;personalCloudReady=false;
  if(pair&&email!==pair.email)throw new Error();
  const {data,error}=pair?await redeemPair(pair):await cloudClient.auth.signInWithPassword({email,password});
  if(error)throw error;
  if(!profileMatches(data.user))return;
  $('passwordSignIn').reset();
  signedIn=true;cloudUser=data.user;status.textContent='Аккаунт найден. Объединяем личные данные…';
  refreshAccountSecurityPanel();refreshPasswordAuthPanel(data.user);refreshAdminPanelAccess();
  const saved=await mergeGuestDataAfterPasswordLogin(data.user.id);
  if(!saved){
   status.textContent='Вход выполнен, но есть конфликт синхронизации. Гостевая копия сохранена.';
   render();return;
  }
  profileStore.removeItem('mzp_auth_guest_backup_v1');
  status.textContent='Вход выполнен. Данные аккаунта синхронизированы.';
  setPersonalCloudStatus('Синхронизировано с облаком');
  render();
 }catch(error){

  status.textContent=pair?'Не удалось завершить вход. Проверь подтверждение или создай новый код.':error?.message||'Не удалось войти. Проверь email и пароль.';
  personalCloudReady=!signedIn&&wasReady;
  if(personalCloudReady&&profileStore.getItem('mzp_cloud_dirty')==='1')queuePersonalCloudSync();
  if(signedIn&&!personalCloudConflict)markPersonalCloudConflict(JSON.stringify(buildPersonalCloudPayload()),personalCloudRevision);
 }finally{
  personalCloudBusy=false;button.disabled=false;button.textContent='Войти в аккаунт';
  refreshAccountSecurityPanel();refreshPasswordAuthPanel();
  await refreshAdminPanelAccess();
  renderAllTime();
 }
}
if(PUSH_PROJECT_URL)$('accountMagicLink')?.addEventListener('click',async()=>{
 const email=String($('accountLoginEmail')?.value||$('accountSecurityEmail')?.value||'').trim().toLowerCase();
 const status=$('accountPasswordStatus'),button=$('accountMagicLink');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){status.textContent='Сначала введи email существующего аккаунта.';return}
 if(!cloudClient||!navigator.onLine){status.textContent='Для отправки ссылки необходимо подключение к интернету.';return}
 button.disabled=true;status.textContent='Отправляем ссылку для входа…';
 try{
  const {error}=await cloudClient.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:location.origin+location.pathname}});
  if(error)throw error;
  status.textContent='Ссылка для входа отправлена на '+email+'. Открой письмо на этом устройстве, чтобы войти в существующий аккаунт.';
 }catch(error){status.textContent=error?.message||'Не удалось отправить ссылку для входа.'}
 finally{button.disabled=false}
});
$('accountSetPasswordButton')?.addEventListener('click',async()=>{
 const password=String($('accountNewPassword')?.value||''),button=$('accountSetPasswordButton'),status=$('accountPasswordStatus');
 if(password.length<8){status.textContent='Пароль должен содержать не менее 8 символов.';return}
 if(!cloudClient||!navigator.onLine){status.textContent='Для установки пароля необходимо подключение к интернету.';return}
 button.disabled=true;button.textContent='Сохраняем…';status.textContent='Проверяем подтверждение email…';
 try{
  const {data,error:userError}=await cloudClient.auth.getUser();if(userError)throw userError;
  if(!data.user||data.user.is_anonymous||!(data.user.email_confirmed_at||data.user.confirmed_at))throw new Error('Сначала подтверди email по ссылке из письма.');
  const {error}=await cloudClient.auth.updateUser({password});if(error)throw error;
  $('accountNewPassword').value='';status.textContent='Пароль сохранён. Теперь можно входить в AZKAR по email и паролю.';
  refreshAccountSecurityPanel();refreshPasswordAuthPanel(data.user);
 }catch(error){status.textContent=error?.message||'Не удалось сохранить пароль.'}
 finally{button.disabled=false;button.textContent='Установить пароль'}
});
