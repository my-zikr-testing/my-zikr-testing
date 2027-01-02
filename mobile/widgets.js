(() => {
 'use strict';
 const catalog = /*CATALOG*/{};
 const android = window.AzkarWidgets;
 const ios = window.webkit?.messageHandlers?.widgets;
 const native = !!(android || ios);
 if (native) document.documentElement.dataset.nativeAzkar='';
 const live = window.webkit?.messageHandlers?.azkarControl;
 let apple = !!ios || (!android && (/iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));
 const panel = $('widgetSettings');
 const storageKey = 'widgetStudio.v1';
 let prefs = {};
 try { prefs = JSON.parse(profileStore.getItem(storageKey)) || {}; } catch {}
 const themes = {}, art = {};
 const defaults={prayer:'mosque',timer:'moon',morning:'dawn',evening:'moon',zikr:'beads',reading:'dawn',verse:'mosque'};
 const choices=['mosque','dawn','moon','beads','glass'];
 let small=false, liveAvailable=false, running=false;
 let installed=[], statusKnown=false;
 const isPrayer=id=>id==='timer'||id==='prayer';
 const picture=id=>art[id]||defaults[id];
 const supported=()=>android?.lockTimer || live;
 const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
 for(const id of Object.keys(catalog)) {
  if(choices.includes(prefs?.art?.[id]))art[id]=prefs.art[id];
  const theme=prefs?.themes?.[id];
  if(['light','dark'].includes(theme)) themes[id]=theme;
 }
 let page = Number.isInteger(prefs.page) && prefs.page >= 0 && prefs.page <= 604 ? prefs.page : 0;
 let locked = false;
 let last = '', debounce;
 const night = matchMedia('(prefers-color-scheme: dark)');
 const kind = () => $('wKind').value;
 for (const [id,title] of Object.entries(catalog)) $('wKind').add(new Option(title,id));
 $('wPage').value = page;
 $('wReveal').checked = prefs.reveal === true;
 const privateKind = id => ['morning','evening','zikr','reading'].includes(id);

 function schedule(now) {
  if (!db.coords) return [];
  const days = savedCalendar(String(prayerParams(db.coords.lat,db.coords.lon)));
  const names = {Fajr:'Фаджр',Dhuhr:'Зухр',Asr:'Аср',Maghrib:'Магриб',Isha:'Иша'};
  const events = [];
  for (let i=0;i<8;i++) {
   const d = new Date(now);
   d.setDate(d.getDate()+i);
   const date = localPrayerDate(d);
   const times = date === db.prayerDate && validPrayerTimes(db.prayerTimes) ? db.prayerTimes : days[date];
   if (!validPrayerTimes(times)) break;
   for (const [key,label] of Object.entries(names)) {
    const [h,m] = times[key].split(':').map(Number);
    const at = d.setHours(h,m,0,0);
    if (at > now) events.push({at,label,time:times[key]});
   }
  }
  return events.sort((a,b)=>a.at-b.at);
 }

 function snapshot() {
  const now = Date.now();
  // Same Moscow day boundary as communityDateKey in AZKAR.
  const dayEnd = Math.floor((now+10800000)/86400000+1)*86400000-10800000;
  const counts = {reading:{value:page,max:604}};
  for (const el of document.querySelectorAll('#dashboard [data-collection]')) {
   const id = el.dataset.collection, bar = el.querySelector('progress');
   if (bar && ['morning','evening','zikr'].includes(id))
    counts[id] = {value:bar.value,max:bar.hidden ? 0 : bar.max};
  }
  return {dayEnd,counts,events:schedule(now),themes,art,reveal:$('wReveal').checked,
   verse:document.querySelector('.dailyAyahText').textContent,
   source:document.querySelector('.dailyAyahSource').textContent};
 }

 function draw(data) {
  const id = kind(), count = data.counts[id], event = data.events[0];
  const hide = locked && privateKind(id) && !data.reveal;
  const theme = themes[id] || 'auto';
  $('wTheme').value = theme;
  $('wArt').value = art[id] || 'auto';
  $('wPreview').dataset.art=picture(id);
  $('wPreview').classList.toggle('square',small && !locked && id!=='verse');
  $('wSizes').hidden=id==='verse';
  $('wDeviceTime').hidden=!locked;
  pressed('wSmall',small);pressed('wWide',!small);
  $('wStage').classList.toggle('lock',locked);
  $('wPreview').classList.toggle('night',theme==='dark'||(theme==='auto'&&night.matches));
  $('wPreview').classList.toggle('quote',id==='verse'&&!locked);
  $('wAppearance').hidden = locked;
  $('wPrivacy').hidden = !locked || !privateKind(id);
  $('wBookmark').hidden = id!=='reading';
  $('wPin').hidden = locked || !android || !android.canPin();
  $('wTitle').textContent = catalog[id];
  let value='Открой AZKAR', detail='';
  if (hide) value='Открыть';
  else if (count && count.max) {
   value=count.value+' / '+count.max;
   detail=id==='reading'?'страниц':id==='zikr'?'повторений':'прочитано';
  } else if (id==='verse') {
   value=locked?'Аль-Бакара · 152':data.verse;
   detail=locked?'':data.source;
  } else if (id==='timer'||id==='prayer') {
   if (event) {
    const mins=Math.ceil((event.at-Date.now())/60000);
    value=id==='timer'?Math.floor(mins/60)+':'+String(mins%60).padStart(2,'0'):event.time;
    detail=event.label+(id==='timer'?' · '+event.time:'');
   } else detail='Проверь город и расписание';
  }
  $('wValue').textContent=value;
  $('wDetail').textContent=detail;
  $('wBar').hidden=hide||!count?.max||locked;
  if(count?.max){$('wBar').max=count.max;$('wBar').value=count.value}
  instructions(data,id,event);
 }

 function instructions(data,id,event){
  const name='«'+catalog[id]+'»';
  $('wPlatforms').hidden=native;
  $('wBrowser').hidden=native;
  $('wInstall').hidden=apple;
  $('wScriptable').hidden=!apple;
  if(apple && !native && $('wBrowser').firstElementChild!==$('wScriptable'))$('wBrowser').prepend($('wScriptable'));
  pressed('wAndroid',!apple);pressed('wApple',apple);
  const target=locked?'lock':'home';
  $('wNative').href='azkartest://studio/'+id+'?place='+target+'&art='+(art[id]||'auto')+'&theme='+(themes[id]||'auto');
  $('wNative').textContent=apple?'Открыть в установленном AZKAR Тест':'Настроить в AZKAR Тест';
  $('wCity').hidden=!isPrayer(id)||!!event||$('azCity').hidden;
  $('wCaption').textContent=locked
   ? apple?'iOS задаёт цвет и фон на экране блокировки.':'Вид и доступность зависят от редактора экрана блокировки телефона.'
   : 'Предпросмотр. Размер задаётся при размещении. Оформление общее для этого типа виджета.';
  const path=apple
   ? locked?'Удерживай экран блокировки → Настроить → Экран блокировки → область под часами':'Удерживай главный экран → Изменить → Добавить виджет или «+»'
   : locked?'Открой редактор экрана блокировки → Виджеты':'Удерживай главный экран → Виджеты';
  $('wHelp').textContent=apple&&!native?'Выбери Scriptable или открой уже установленное приложение AZKAR Тест. iOS просит подтвердить размещение в редакторе экрана.':(native?'':'С установленным AZKAR Тест. ')+path+' → AZKAR Тест → '+name+'.'+
    (!apple&&locked?' Если такого раздела нет, для намаза доступен таймер в уведомлении приложения.':'');
  $('wExportName').textContent='AZKAR · '+catalog[id];
  $('wScriptStep').textContent=path+' → Scriptable → '+(locked?'прямоугольный виджет':'виджет среднего размера')+'. Нажми на него в редакторе и выбери сохранённый скрипт.';
  const expires=data.events[data.events.length-1];
  $('wExportNote').textContent=isPrayer(id)
   ? expires?'В код войдёт расписание по '+new Date(expires.at).toLocaleDateString('ru')+'. После этого и при смене города скопируй код заново. iOS может задержать смену намаза.':'Сначала выбери город в разделе «Намаз» и загрузи расписание.'
   : privateKind(id)? locked&&!data.reveal?'Цифры скрыты. На блокировке останется переход в AZKAR.':'В код войдёт текущий счётчик. Для обновления скопируй код заново.':'Аят и иллюстрация сохраняются в самом скрипте.';
  $('wCopy').disabled=isPrayer(id)&&!event;
  const counts=installed.filter(item=>item===id+':'+target).length;
  $('wInstalled').hidden=!statusKnown;
  $('wInstalled').textContent=counts?'Размещено на этом экране: '+counts:'Система пока не сообщила о размещении этого виджета.';
  $('wLive').hidden=!locked||!isPrayer(id)||!supported();
  const far=event&&event.at-Date.now()>8*3600000;
  $('wStart').disabled=!event || (apple && (!liveAvailable || far));
  $('wStart').textContent=running?'Обновить таймер':'Запустить таймер';
  $('wStop').hidden=!running;
  $('wLiveInfo').textContent=!event?'Выбери город и загрузи расписание намаза.':
   apple ? !liveAvailable?'Для запуска нужны iOS 16.2 или новее и разрешённые Live Activities.':
    far?'До намаза больше 8 часов. Запусти Live Activity позже.':'До ближайшего намаза на экране блокировки появится Live Activity.':
    'Телефон покажет время ближайшего намаза в тихом уведомлении до начала молитвы. Разреши уведомления на экране блокировки.';
 }

 function sync() {
  clearTimeout(debounce);
  const data=snapshot(), json=JSON.stringify(data);
  if(panel.open) draw(data);
  if(json===last) return;
  if(android) android.sync(json);
  else if(ios) ios.postMessage(json);
  last=json;
 }
 function save() {
  clearExport();
  $('wApply').hidden=true;
  try {
   profileStore.setItem(storageKey,JSON.stringify({page,themes,art,reveal:$('wReveal').checked}));
   sync();
   $('wStatus').textContent='Сохранено. Система может обновить виджет с задержкой.';
  } catch { $('wStatus').textContent='Не удалось сохранить настройки.' }
 }
 function select(lock) {
  locked=lock;
  $('wApply').hidden=true;
  clearExport();
  if(panel.open)checkNative();
  $('wHome').setAttribute('aria-pressed',String(!lock));
  $('wLock').setAttribute('aria-pressed',String(lock));
  $('wStatus').textContent='';
  sync();
 }
 $('wCity').onclick=()=>$('azCity').click();
 $('wAndroid').onclick=()=>{apple=false;select(locked)};
 $('wApple').onclick=()=>{apple=true;select(locked)};
 $('wSmall').onclick=()=>{small=true;sync()};
 $('wWide').onclick=()=>{small=false;sync()};
 $('wArt').onchange=()=>{
  if(choices.includes($('wArt').value))art[kind()]=$('wArt').value;
  else delete art[kind()];
  save();
 };
 $('wHome').onclick=()=>select(false);
 $('wLock').onclick=()=>select(true);
 $('wKind').onchange=()=>select(locked);
 $('wTheme').onchange=()=>{themes[kind()]=$('wTheme').value;save()};
 $('wReveal').onchange=save;
 $('wSave').onclick=()=>{
  if(!$('wPage').reportValidity())return;
  page=$('wPage').valueAsNumber;
  save();
 };
 $('wPin').onclick=()=>{
  sync();
  const requested=android.pin(kind());
  if(requested)setTimeout(checkNative,1800);
  $('wStatus').textContent=requested?'Подтверди добавление в системном окне.':'Добавь виджет через меню главного экрана.';
 };
 panel.addEventListener('toggle',()=>{if(panel.open){checkNative();sync()}else clearExport()});
 night.addEventListener('change',sync);
 window.addEventListener('azkar-data',()=>{clearTimeout(debounce);debounce=setTimeout(sync,350)});
 document.addEventListener('visibilitychange',()=>{
  if(panel.open&&!document.hidden)checkNative();
  sync();
 });
 window.addEventListener('pagehide',sync);
 setInterval(()=>{if(!document.hidden && panel.open)sync()},15000);
 window.openAzkarWidget = id => {
  if(!Object.prototype.hasOwnProperty.call(catalog,id))return;
  if(id==='reading'){
   navigate('settings');$('wKind').value=id;settingsScreens.open(panel);select(false);
   $('wPage').scrollIntoView({block:'center'});
  } else if(id==='morning'||id==='evening'){navigate('adhkar');setAdhkarTab(id)}
  else if(id==='verse'||id==='zikr') navigate('home');
  else navigate('namaz');
 };
 function clearExport(){
  $('wCode').hidden=true;
  $('wCode').value='';
 }
 window.azkarWidgetStatus = state=>{
  if(Array.isArray(state.installed)){installed=state.installed;statusKnown=true}
  liveAvailable=!!state.available;
  running=!!state.running;
  if(state.message)$('wStatus').textContent=state.message;
  if(panel.open)sync();
 };
 function checkNative(){
  if(android?.widgetStatus)window.azkarWidgetStatus(JSON.parse(android.widgetStatus()));
  else if(live)live.postMessage('status');
 }
 function timer(start){
  sync();
  if(android?.lockTimer)android.lockTimer(start);
  else if(live)live.postMessage(start?'start':'stop');
 }
 $('wStart').onclick=()=>timer(true);
 $('wStop').onclick=()=>timer(false);
 window.openWidgetStudio=(id,place,background,theme)=>{
  if(!Object.prototype.hasOwnProperty.call(catalog,id))return;
  navigate('settings');
  $('wKind').value=id;
  settingsScreens.open(panel);
  select(place==='lock');
  if (native && [...choices,'auto'].includes(background) && ['auto','light','dark'].includes(theme)) {
   $('wApply').hidden=false;
   $('wApply').onclick=()=>{
    if(background==='auto')delete art[id];else art[id]=background;
    themes[id]=theme;
    save();
   };
  }
 };

 // A self-contained copy for Scriptable. Only the current kind leaves this profile.
 /*SCRIPTABLE*/
 async function exportImage(scene,dark){
  if(scene==='glass')return '';
  const src=getComputedStyle(document.documentElement).getPropertyValue(scene==='mosque'?'--sunset':'--day');
  const match=src.match(/url\(["']?([^"')]+)["']?\)/);
  if(!match)throw Error('Missing local illustration');
  const img=new Image();
  img.src=match[1];
  await img.decode();
  const canvas=document.createElement('canvas');
  canvas.width=680;canvas.height=320;
  const g=canvas.getContext('2d');
  const row=['dawn','moon','beads'].indexOf(scene);
  const height=row<0?img.height:Math.floor(img.height/3)-3;
  const top=row<0?0:Math.round(row*img.height/3)+1;
  const width=height*680/320;
  g.drawImage(img,img.width-width,top,width,height,0,0,680,320);
  const tint=g.createLinearGradient(0,320,680,0);
  tint.addColorStop(0,dark?'#071935fa':'#eef7fffa');
  tint.addColorStop(.58,dark?'#0c2145d6':'#eef7ffd6');
  tint.addColorStop(1,dark?'#0c214536':'#eef7ff42');
  g.fillStyle=tint;g.fillRect(0,0,680,320);
  return canvas.toDataURL('image/jpeg',.84).split(',')[1];
 }
 async function exportCode(){
  const data=snapshot(),id=kind(),dark=$('wPreview').classList.contains('night');
  const active=!locked||data.reveal;
  const model={
   id,title:catalog[id],dark,locked,
   events:isPrayer(id)?data.events:[],verse:id==='verse'?data.verse:'',
   showLocked:data.reveal,count:active?data.counts[id]:null,
   expires:id==='reading'?Number.MAX_SAFE_INTEGER:data.dayEnd,
   stamp:'На '+new Date().toLocaleString('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),
   url:'https://my-zikr-testing.github.io/my-zikr-testing/?openWidget='+id,
   image:locked?'':await exportImage(picture(id),dark)
  };
  return '// AZKAR · '+catalog[id]+'\n'+scriptableCard.toString()+'\nawait scriptableCard('+JSON.stringify(model)+');\nScript.complete();\n';
 }
 $('wCopy').onclick=async()=>{
  clearExport();
  try{
   const pending=exportCode();
   try{
    // Safari requires starting the write synchronously in the tap handler.
    if(window.ClipboardItem && navigator.clipboard?.write) {
     await navigator.clipboard.write([new ClipboardItem({'text/plain':pending.then(code=>new Blob([code],{type:'text/plain'}))})]);
    } else {
     const code=await pending;
     await navigator.clipboard.writeText(code);
    }
    $('wStatus').textContent='Код скопирован. Вставь его в новый скрипт Scriptable.';
   }catch{
    $('wCode').value=await pending;$('wCode').hidden=false;$('wCode').select();
    $('wStatus').textContent='Выдели и скопируй весь код из поля.';
   }
  }catch{$('wStatus').textContent='Иллюстрация недоступна. Выбери «Чистое стекло» или повтори позже.'}
 };
 if(!native){
  const q=new URLSearchParams(location.search);
  if(q.has('openWidget'))window.openAzkarWidget(q.get('openWidget'));
  else if(q.has('widgets'))window.openWidgetStudio(Object.prototype.hasOwnProperty.call(catalog,q.get('widgets'))?q.get('widgets'):'prayer',q.get('place'));
 }
 sync();
})();
