(() => {
 'use strict';
 const catalog = /*CATALOG*/{};
 const android = window.AzkarWidgets;
 const ios = window.webkit?.messageHandlers?.widgets;
 const panel = $('widgetSettings');
 const storageKey = 'widgetStudio.v1';
 let prefs = {};
 try { prefs = JSON.parse(profileStore.getItem(storageKey)) || {}; } catch {}
 const themes = {};
 for(const id of Object.keys(catalog)) {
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
  return {dayEnd,counts,events:schedule(now),themes,reveal:$('wReveal').checked,
   verse:document.querySelector('.dailyAyahText').textContent,
   source:document.querySelector('.dailyAyahSource').textContent};
 }

 function draw(data) {
  const id = kind(), count = data.counts[id], event = data.events[0];
  const hide = locked && privateKind(id) && !data.reveal;
  const theme = themes[id] || 'auto';
  $('wTheme').value = theme;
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
  const name='«'+catalog[id]+'»';
  $('wHelp').textContent=locked
   ? android ? 'Если телефон поддерживает виджеты блокировки, открой редактор экрана блокировки и выбери AZKAR → '+name+'. Оформление зависит от телефона.'
    : 'Удерживай экран блокировки → Настроить → Экран блокировки. Под часами выбери «Добавить виджеты» → AZKAR → '+name+'.'
   : android ? 'Удерживай свободное место на главном экране → Виджеты → AZKAR → '+name+'.'
    : 'Удерживай главный экран → Изменить → Добавить виджет (или «+»). Найди AZKAR и выбери '+name+'.';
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
  try {
   profileStore.setItem(storageKey,JSON.stringify({page,themes,reveal:$('wReveal').checked}));
   sync();
   $('wStatus').textContent='Сохранено. Система может обновить виджет с задержкой.';
  } catch { $('wStatus').textContent='Не удалось сохранить настройки.' }
 }
 function select(lock) {
  locked=lock;
  $('wHome').setAttribute('aria-pressed',String(!lock));
  $('wLock').setAttribute('aria-pressed',String(lock));
  $('wStatus').textContent='';
  sync();
 }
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
  $('wStatus').textContent=android.pin(kind())?'Подтверди добавление в системном окне.':'Добавь виджет через меню главного экрана.';
 };
 panel.addEventListener('toggle',()=>{if(panel.open) sync()});
 night.addEventListener('change',sync);
 window.addEventListener('azkar-data',()=>{clearTimeout(debounce);debounce=setTimeout(sync,350)});
 document.addEventListener('visibilitychange',sync);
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
 sync();
})();
