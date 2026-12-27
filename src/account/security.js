async function refreshAccountSecurityPanel(){
 const status=$('accountSecurityStatus'),emailInput=$('accountSecurityEmail'),send=$('accountSecuritySend');
 if(!status||!cloudClient)return;
 try{
  const {data,error}=await cloudClient.auth.getUser();if(error)throw error;
  const user=data.user;
  if(!user){status.textContent='Аккаунт не найден. Проверь подключение к облаку.';return}
  if(user.is_anonymous){status.textContent='Сейчас используется гостевой аккаунт. Привяжи подтверждённый email, чтобы сохранить доступ и затем установить пароль. Текущие данные сохранятся.';emailInput.hidden=false;send.hidden=false}
  else if(user.email){status.textContent='Email привязан: '+user.email+'. Этот аккаунт больше не является гостевым.';emailInput.hidden=true;send.hidden=true;emailInput.value=user.email}
  else status.textContent='Для этого аккаунта ещё не подтверждён постоянный способ входа.';
  refreshPasswordAuthPanel(user);
 }catch(error){status.textContent='Не удалось проверить аккаунт. Повтори попытку при подключённом интернете.'}
}
$('accountSecuritySend')?.addEventListener('click',async()=>{
 const input=$('accountSecurityEmail'),button=$('accountSecuritySend'),feedback=$('accountSecurityFeedback');
 const email=String(input?.value||'').trim().toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){feedback.textContent='Введи корректный адрес электронной почты.';return}
 if(!cloudClient){feedback.textContent='Облачная авторизация пока недоступна.';return}
 button.disabled=true;button.textContent='Отправляем…';feedback.textContent='Запрашиваем подтверждение…';
 try{
  const {data:sessionData,error:sessionError}=await cloudClient.auth.getSession();if(sessionError)throw sessionError;
  if(!sessionData.session)throw new Error('Сессия не найдена. Перезагрузи приложение и повтори попытку.');
  const {error}=await cloudClient.auth.updateUser({email});if(error)throw error;
  feedback.textContent='Письмо отправлено на '+email+'. Открой его и подтверди адрес. После подтверждения вернись в приложение.';
  button.textContent='Письмо отправлено';
 }catch(error){console.warn('Account email linking failed:',error);feedback.textContent=error?.message||'Не удалось отправить письмо. Проверь адрес и попробуй снова.';button.disabled=false;button.textContent='Повторить отправку'}
});

$('accountLogout').hidden=!activeAccount;
$('accountLogout').addEventListener('click',async()=>{
 if(!activeAccount||leavingAccount)return;
 const status=$('accountPasswordStatus');
 if(!confirm('Выйти на этом устройстве? Несинхронизированные данные останутся в этом браузере до следующего входа в аккаунт. Без сети сессия завершится только на устройстве.'))return;
 if(!profileMatches(storedUser()))return;
 leavingAccount=true;
 clearTimeout(personalCloudTimer);
 personalCloudReady=false;
 cloudUser=null;
 document.body.inert=true;
 status.textContent='Выходим из аккаунта…';
 try{
  await Promise.race([detachAccountPush().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,3000))]);
  if(cloudClient&&navigator.onLine){
   await Promise.race([cloudClient.auth.signOut({scope:'local'}),new Promise(resolve=>setTimeout(resolve,4000))]);
  }
 }catch(_){ /* Local sign-out must also work without Auth. */ }
 finally{
  if(accountId(storedUser())===activeAccount){
   for(const suffix of ['','-code-verifier','-user'])localStorage.removeItem(authStorageKey+suffix);
  }
  reloadProfile();
 }
});
function refreshPasswordAuthPanel(user){
 $('accountLogout').hidden=!activeAccount;
 const login=$('accountPasswordLoginPanel'),setup=$('accountPasswordSetupPanel'),status=$('accountPasswordStatus');
 if(!login||!setup)return;
 const current=user||cloudUser;
 if(current&&!current.is_anonymous&&current.email){
  login.hidden=true;setup.hidden=false;
  $('profileAction').textContent='Аккаунт';
  $('mzpCabinetAccountType').textContent=current.email;
  $('accountLogout').hidden=false;
  const verified=!!(current.email_confirmed_at||current.confirmed_at);
  $('accountPasswordSetupHint').textContent=verified
   ?'Email подтверждён. Установи или измени пароль для входа с любого устройства.'
   :'Сначала подтверди email по ссылке из письма. После подтверждения вернись сюда, чтобы установить пароль.';
  $('accountNewPassword').disabled=!verified;
  $('accountSetPasswordButton').disabled=!verified;
 }else{
  login.hidden=false;setup.hidden=true;
 }
 if(status&&!status.textContent)status.textContent='';
}
