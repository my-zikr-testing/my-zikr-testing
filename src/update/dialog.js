function renderReleaseEntry(entry){
 const item=document.createElement('li');
 const head=document.createElement('div');
 head.className='releaseMeta';
 const version=document.createElement('span');
 version.textContent=entry.version;
 const date=document.createElement('time');
 if(entry.date){
  date.dateTime=entry.date;
  date.textContent=new Date(entry.date+'T00:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'});
 }
 head.append(version,date);
 const title=document.createElement('h4');
 title.textContent=entry.title||'Обновление';
 item.append(head,title);
 for(const change of Array.isArray(entry.changes)?entry.changes:[]){
  const text=document.createElement('p');
  text.textContent=typeof change==='string'?change:change?.description||change?.title||'';
  if(text.textContent)item.append(text);
 }
 return item;
}

function showReleaseList(entries,release){
 const modal=$('appUpdateModal'),list=$('appUpdateChanges');
 if(!modal.classList.contains('visible'))updateTrigger=document.activeElement;
 modal.classList.toggle('historyOnly',!release);
 $('appUpdateTitle').textContent=release?'Что нового':'История обновлений';
 $('appUpdateFrom').textContent=release?.fromVersion||APP_VERSION;
 $('appUpdateTo').textContent=release?.version||APP_VERSION;
 $('appUpdateLater').textContent=release?'Позже':'Закрыть';
 list.replaceChildren(...entries.map(renderReleaseEntry));
 modal.classList.add('visible');
 modal.setAttribute('aria-hidden','false');
 list.scrollTop=0;
 list.focus({preventScroll:true});
}

function openAppUpdateModal(release){
 if(!release||!verifiedWaitingWorker)return;
 pendingAppRelease=release;
 showReleaseList(release.releases?.length?release.releases:[release],release);
}

$('releaseHistory')?.addEventListener('click',async()=>{
 const status=$('manualAppUpdateStatus');
 try{
  // Use the installed release history even when an update is waiting offline.
  const cached=await window.caches?.match('./release-history.json').catch(()=>null);
  const history=cached?await cached.json():await fetchUpdateJson('./release-history.json');
  const entries=history.releases.filter(r=>r.visibility!=='internal'&&r.showChanges!==false&&
   compareAppVersions(r.version,APP_VERSION)<=0);
  if(!entries.length)throw Error();
  if(!pendingAppRelease&&$('releaseHistory').getClientRects().length)showReleaseList(entries,null);
 }catch{status.textContent='Не удалось открыть историю обновлений. Попробуй ещё раз.'}
});

document.addEventListener('keydown',event=>{
 const modal=$('appUpdateModal');
 if(!modal.classList.contains('visible'))return;
 if(event.key==='Escape'){
  event.stopPropagation();
  $('appUpdateLater').click();
 }
 if(event.key!=='Tab')return;
 const first=$('appUpdateChanges'),last=$('appUpdateNow').offsetWidth&&!$('appUpdateNow').disabled?$('appUpdateNow'):$('appUpdateLater');
 if(!modal.contains(event.target)||(event.shiftKey?event.target===first:event.target===last)){
  event.preventDefault();
  (event.shiftKey?last:first).focus();
 }
},true);
initInstalledAppTracking();
try{const expected=sessionStorage.getItem('mzp_expected_version');if(expected){sessionStorage.removeItem('mzp_expected_version');const status=$('manualAppUpdateStatus');if(status)status.textContent=compareAppVersions(APP_VERSION,expected)>=0?'Обновление установлено: '+APP_VERSION:'Версия не подтверждена. Повтори проверку обновлений.';}}catch(_){}
