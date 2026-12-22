function renderReleaseChange(change){
 const description=String(typeof change==='object'&&change!==null?change.description||change.title||'':change);
 const categories=[
 [/уведомлен|push|подписк/i,'Уведомления','<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>'],
 [/зикр|азкар|тасбих/i,'Зикры и азкары','<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 2v2m0 16v2"/>'],
 [/намаз|расписани|таймер/i,'Расписание и время','<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
 [/шрифт|типограф|текст|описани/i,'Типографика','<path d="M4 5h16M12 5v14M8 19h8M4 5v3M20 5v3"/>'],
 [/адаптац|экран|устройств|iphone|android/i,'Адаптация интерфейса','<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 17h2"/>'],
 [/иконк|значк/i,'Иконки','<rect x="3" y="3" width="7" height="7" rx="1.5"/><circle cx="17.5" cy="6.5" r="3.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><path d="m6.5 14 3.5 7H3z"/>'],
 [/список|строк|списк/i,'Оформление списка','<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h.01M7 12h.01M7 16h.01M11 8h6M11 12h6M11 16h6"/>'],
 [/оформлен|дизайн|цвет|интерфейс|карточк|отступ/i,'Оформление интерфейса','<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 9v12"/>'],
 [/ошиб|стабиль|защит|безопас|надёж/i,'Надёжность и исправления','<path d="M12 3 20 6v6c0 4-3 7-8 9-5-2-8-5-8-9V6z"/><path d="m9 12 2 2 4-4"/>'],
 [/обновлен|верси|кэш|service worker|релиз|установк/i,'Система обновлений','<path d="M12 3v11m-4-4 4 4 4-4"/><path d="M5 17v3h14v-3"/>'],
 [/поддержк|обращен/i,'Поддержка','<path d="M4 14v-3a8 8 0 0 1 16 0v3M4 12h3v6H4zM17 12h3v6h-3zM20 18c0 3-3 3-6 3"/>']
 ];
 const category=categories.find(x=>x[0].test(description))||[null,'Улучшение приложения','<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>'];
 const detail=document.createElement('li');detail.className='releaseChangeRow';
 const icon=document.createElement('span');icon.className='releaseChangeIcon';icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+category[2]+'</svg>';
 const copy=document.createElement('div');copy.className='releaseChangeText';
 const title=document.createElement('strong');title.className='releaseChangeTitle';title.textContent=typeof change==='object'&&change?.title?String(change.title):category[1];
 const body=document.createElement('span');body.className='releaseChangeDescription';body.textContent=description;
 copy.append(title,body);detail.append(icon,copy);return detail;
}
function openAppUpdateModal(release){
 if(!release||!verifiedWaitingWorker)return;
 pendingAppRelease=release;
 $('appUpdateFrom').textContent=release.fromVersion||release.previousVersion||'Предыдущая';
 $('appUpdateTo').textContent=release.version||'Новая';
 const releases=Array.isArray(release.releases)?release.releases:[];
 $('appUpdateTitle').textContent=releases.length>1?'Накопились обновления':(release.title||'Доступно новое обновление');
 $('appUpdateDescription').textContent=releases.length>1?'С момента последней установки вышло обновлений: '+releases.length+'. Просмотри список изменений ниже.':'В новой версии:';
 const list=$('appUpdateChanges');list.replaceChildren();
 if(releases.length){
  releases.forEach(entry=>{
   const item=document.createElement('li');item.className='updateReleaseEntry';
   const head=document.createElement('div');head.className='updateReleaseEntryHead';
   const version=document.createElement('span');version.className='releaseVersion';version.textContent='Версия '+entry.version;const date=document.createElement('span');date.className='releaseDate';date.textContent=entry.date?new Date(entry.date+'T00:00:00').toLocaleDateString('ru-RU'):'';const title=document.createElement('span');title.className='releaseTitle';title.textContent=String(entry.title||'Обновление');head.append(version,date,title);
   item.appendChild(head);
   const details=document.createElement('ul');details.className='updateReleaseEntryChanges';
   (Array.isArray(entry.changes)?entry.changes:[]).forEach(change=>details.appendChild(renderReleaseChange(change)));
   item.appendChild(details);list.appendChild(item);
  });
 }else{
  (release.showChanges===false?[]:(Array.isArray(release.changes)?release.changes:[])).forEach(change=>list.appendChild(renderReleaseChange(change)));
 }
 if(!list.children.length){const item=document.createElement('li');item.textContent='Улучшения стабильности и работы приложения';list.appendChild(item)}
 const modal=$('appUpdateModal');modal.classList.add('visible');modal.setAttribute('aria-hidden','false');list.scrollTop=0;$('appUpdateNow').focus({preventScroll:true});
}
initInstalledAppTracking();
try{const expected=sessionStorage.getItem('mzp_expected_version');if(expected){sessionStorage.removeItem('mzp_expected_version');const status=$('manualAppUpdateStatus');if(status)status.textContent=compareAppVersions(APP_VERSION,expected)>=0?'Обновление установлено: '+APP_VERSION:'Версия не подтверждена. Повтори проверку обновлений.';}}catch(_){}
