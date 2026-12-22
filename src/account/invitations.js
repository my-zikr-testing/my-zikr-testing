// Персональные пригласительные ссылки. Код из URL сохраняется до создания новой анонимной учётной записи.
const REFERRAL_PENDING_KEY='mzp_pending_referral_v1';
(function captureReferralCode(){
 try{
  const url=new URL(location.href),code=(url.searchParams.get('ref')||'').trim().toLowerCase();
  if(/^[a-f0-9]{12}$/.test(code))profileStore.setItem(REFERRAL_PENDING_KEY,JSON.stringify({code,openedAt:new Date().toISOString()}));
  if(url.searchParams.has('ref')){url.searchParams.delete('ref');history.replaceState(history.state,'',url.pathname+(url.search||'')+url.hash);}
 }catch(error){console.warn('Referral link could not be parsed',error)}
})();
let referralInfo=null;
async function processIncomingReferral(){
 const raw=profileStore.getItem(REFERRAL_PENDING_KEY);
 if(!raw||!cloudClient||!cloudUser)return;
 try{
  let pending;
  try{pending=JSON.parse(raw)}catch(_){pending={code:raw,openedAt:new Date().toISOString()}}
  if(!pending||!/^[a-f0-9]{12}$/.test(String(pending.code||'')))throw new Error('Некорректный код приглашения');
  const openedAt=pending.openedAt||new Date().toISOString();
  const {data,error}=await cloudClient.rpc('register_referral',{p_code:pending.code,p_opened_at:openedAt});
  if(error)throw error;
  profileStore.removeItem(REFERRAL_PENDING_KEY);
  if(data)console.info('Referral successfully attributed');
 }catch(error){console.warn('Referral attribution failed',error)}
}
async function loadMyReferralInfo(){
 if(!PUSH_PROJECT_URL){
  const url=new URL(location.pathname,location.origin);
  url.searchParams.set('ref',stand.profile().invite);
  $('referralInviteTotal').textContent=stand.invites();
  $('referralLinkInput').value=url.href;
  $('shareInviteAction').disabled=$('copyReferralLink').disabled=false;
  return url.href;
 }
 if(!cloudClient||!cloudUser)throw new Error('Облачная синхронизация ещё не готова');
 const {data,error}=await cloudClient.rpc('get_my_referral_stats');
 if(error)throw error;
 if(!data||!data.code)throw new Error('Не удалось создать персональную ссылку');
 referralInfo=data;
 const url=new URL(location.pathname,location.origin);
 url.searchParams.set('ref',data.code);
 $('referralInviteTotal').textContent=Number(data.total||0).toLocaleString('ru-RU');
 $('referralLinkInput').value=url.toString();
 $('shareInviteAction').disabled=false;
 $('copyReferralLink').disabled=false;
 return url.toString();
}
function openShareInviteModal(){
 const modal=$('shareInviteModal');
 modal.classList.add('visible');modal.setAttribute('aria-hidden','false');
 $('referralInviteTotal').textContent='—';
 $('referralLinkInput').value='Создаём ссылку…';
 $('shareInviteAction').disabled=true;$('copyReferralLink').disabled=true;
 loadMyReferralInfo().catch(error=>{
  $('referralLinkInput').value='Ссылка появится при подключении к интернету';
  toast(error.message||'Не удалось загрузить приглашение');
 });
}
function closeShareInviteModal(){
 const modal=$('shareInviteModal');
 modal.classList.remove('visible');modal.setAttribute('aria-hidden','true');
}
$('openShareInvite')?.addEventListener('click',openShareInviteModal);
$('shareInviteBackdrop')?.addEventListener('click',closeShareInviteModal);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&$('shareInviteModal')?.classList.contains('visible'))closeShareInviteModal()});
$('copyReferralLink')?.addEventListener('click',async()=>{
 const link=$('referralLinkInput').value;
 if(!/^https?:\/\//.test(link))return;
 try{await navigator.clipboard.writeText(link);toast('Персональная ссылка скопирована')}
 catch(error){$('referralLinkInput').focus();$('referralLinkInput').select();try{document.execCommand('copy');toast('Персональная ссылка скопирована')}catch(_){toast('Не удалось скопировать ссылку')}}
});
$('shareInviteAction')?.addEventListener('click',async()=>{
 const link=$('referralLinkInput').value;
 if(!/^https?:\/\//.test(link))return;
 if(navigator.share){
  try{await navigator.share({url:link})}catch(error){if(error?.name!=='AbortError')toast('Не удалось открыть меню отправки')}
 }else{
  try{await navigator.clipboard.writeText(link);toast('Персональная ссылка скопирована')}
  catch(error){toast('Скопируй ссылку вручную')}
 }
});
