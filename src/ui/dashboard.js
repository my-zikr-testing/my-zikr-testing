const dailyView=(()=>{
const paths = {
  person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0',
  people:'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 21v-1a7 7 0 0 1 14 0v1M16 3a4 4 0 0 1 0 8m2 3a6 6 0 0 1 4 6v1',
  plus:'M12 5v14M5 12h14',left:'m15 6-6 6 6 6',
  grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  share:'M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2',
  pen:'m15 5 4 4M4 20l5-1L21 7l-4-4L5 15z',
  home:'M3 10q0-1 1-2l6-5q2-1.6 4 0l6 5q1 1 1 2v8q0 3-3 3h-4v-6a2 2 0 0 0-4 0v6H6q-3 0-3-3Z',
  book:'M12 6C9 4 6 3.5 2 4v15c4-.5 7 0 10 2 3-2 6-2.5 10-2V4c-4-.5-7 0-10 2v15',
  mosque:'M2 21V7l1.5-3L5 7v14m14 0V7l1.5-3L22 7v14H2m3-8h14M7 13c-2-5 3-6 5-9 2 3 7 4 5 9m-7 8v-3a2 2 0 1 1 4 0v3M12 4V2',
  moon:'M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z',
  gear:'M10 2h4l.7 2.4 2 .9 2.3-1.1 2.5 3.5L20 9.6v2.6l2 1.6-1.7 4-2.6-.3-2 1.5-.4 2.6H9l-.6-2.5-2-1.5-2.6.2-1.7-4L4 12V9.6L2.5 7.7 5 4.2l2.4 1 2-.8Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  calendar:'M7 2v4m10-4v4M3 10h18M6 4h12q3 0 3 3v11q0 3-3 3H6q-3 0-3-3V7q0-3 3-3ZM8 14h.1m3.9 0h.1m3.9 0h.1M8 17.5h.1m3.9 0h.1',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',close:'M6 6l12 12M6 18 18 6',
  clock:'M12 7v5l3 2M21.5 12a9.5 9.5 0 1 0-19 0 9.5 9.5 0 0 0 19 0',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1.5V4m0 16v2.5M1.5 12H4m16 0h2.5M4.6 4.6l1.7 1.7m11.4 11.4 1.7 1.7M4.6 19.4l1.7-1.7M17.7 6.3l1.7-1.7',
  dawn:'M3 18h18M7 21h10M6 18a6 6 0 0 1 12 0M12 9V2m-3 3 3-3 3 3M5.5 11 4 9.5m14.5 1.5L20 9.5M2 15h1m18 0h1',
  dusk:'M3 18h18M7 21h10M6 18a6 6 0 0 1 12 0M12 2v7M9 6l3 3 3-3M5.5 11 4 9.5m14.5 1.5L20 9.5M2 15h1m18 0h1',
  afternoon:'M17 11a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v1M3 11h1m16 0h1M5 4l1 1m12 0 1-1M3 19h18m-13 3h8',
  stats:'M5 20v-7m7 7V4m7 16V9',copy:'M11 8h8q2 0 2 2v10q0 2-2 2h-8q-2 0-2-2V10q0-2 2-2ZM15 5V4q0-2-2-2H5Q3 2 3 4v10q0 2 2 2h1',
  check:'m4 12 5 5L20 6'
};
paths.stars = paths.moon+'M16.5 2v5M14 4.5h5M20 8v3m-1.5-1.5h3';
paths.beads = 'M15 16l2.4 2.4m-1.1 1.1 2.3-2.3m-.8 1.6 2 3m-1-4 3 2';
function icon(name) {
  const beads = name === 'beads' ? Array.from({length:10}, (_,i) =>
    '<circle cx="10" cy="3" r="1.46" transform="rotate('+(i*36)+' 10 10)"/>').join('') : '';
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+beads+'<path d="'+paths[name]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(i => i.outerHTML=icon(i.dataset.icon));
const presets=[
 ['Грозный',43.318,45.698],['Москва',55.753,37.621],['Махачкала',42.984,47.505],
 ['Казань',55.788,49.122],['Санкт-Петербург',59.934,30.335],['Назрань',43.225,44.764]
];
const tiles=[...document.querySelectorAll('#dashboard [data-collection]')];
const places=$('azPlaces');
const symbols=['moon','dawn','sun','afternoon','dusk','stars'];
let lastDate='',scheduleKey='';
function refreshDate(){
 const today=new Date();
 const language=document.documentElement.lang;
 const date=localPrayerDate(today)+'/'+language;
 if(date===lastDate)return;
 lastDate=date;
 const locale=({en:'en-GB',uz:'uz-Latn',uzc:'uz-Cyrl'})[language]||'ru-RU';
 const day=today.toLocaleDateString(locale,{weekday:'long',day:'numeric',month:'long'});
 $('azDay').textContent=day.charAt(0).toUpperCase()+day.slice(1);
 const hijri=$('azHijri');
 try{
  const format=new Intl.DateTimeFormat(locale,{calendar:'islamic-umalqura',day:'numeric',month:'long',year:'numeric'});
  hijri.hidden=!format.resolvedOptions().calendar.startsWith('islamic');
  hijri.textContent=format.formatToParts(today).filter(p=>['day','month','year'].includes(p.type)).map(p=>p.value).join(' ');
 }catch{hijri.hidden=true}
 if(currentPage==='dashboard'&&db.prayerDate!==localPrayerDate(today))schedule();
}
function progress(key=periodKey()){
 const round=currentZikrRound(key),active=currentZikr(round,key);
 for(const tile of tiles){
  const group=tile.dataset.collection;
  const items=(BUILTIN_ADHKAR[group]||[]).concat(db.items.filter(x=>x.group===group).map(x=>({...x,custom:true})));
  const zikr=group==='zikr';
  const max=zikr?Number(active?.target||0):items.length;
  const value=zikr?(active?getRoundCount(active,round,getCount(active,key)):0):items.filter(item=>(item.custom?getCount(item,key):getAdhkarCount(item,key))>=item.target).length;
  const bar=tile.querySelector('progress'),label=tile.querySelector('span');
  bar.max=max||1;
  bar.value=value;
  bar.hidden=!max;
  bar.setAttribute('aria-label',tile.querySelector('strong').textContent);
  label.textContent=max?value+' из '+max+(zikr?' повторений':' прочитано'):(zikr?'Добавить зикр':'Пока нет текстов');
 }
}
function schedule(names,next,nextTime){
 const p=db.prayerTimes;
 const valid=!!names&&db.prayerDate===localPrayerDate();
 const city=presets.find(([,lat,lon])=>lat===db.coords?.lat&&lon===db.coords?.lon);
 $('azCityName').textContent=city?.[0]||(db.coords?'Моё место':'Мой город');
 $('azScheduled').hidden=!valid;
 $('azSetup').hidden=valid;
 $('times').hidden=!valid;
 if(!valid){
  $('azIntro').textContent=db.coords?'Обнови расписание':'Расписание на сегодня';
  scheduleKey='';
  return;
 }
 const signature=[next,nextTime,...prayerKeys.map(k=>p[k])].join('/');
 if(scheduleKey===signature)return;
 scheduleKey=signature;
 $('azNext').textContent=names.find(([id])=>id===next)[1];
 $('azTime').textContent=nextTime||p[next];
 $('times').innerHTML=names.map(([id,label],i)=>
  `<div class="slot ${next===id?'selected':''}"><span>${icon(symbols[i])}${label}</span><b>${esc(p[id])}</b></div>`).join('');
}
function sections(allowed){
 $('schedule').hidden=$('azCity').hidden=allowed.namaz===false;
 for(const tile of tiles)tile.hidden=allowed[tile.dataset.collection==='zikr'?'home':'adhkar']===false;
 $('dashboard').querySelector('.heading').hidden=tiles.every(tile=>tile.hidden);
}
function prayerSettings(){
 navigate('settings');
 const details=$('locatePrayer').closest('details.mzpSettingsItem');
 if(details){settingsScreens.open(details)}
}
$('azMethods').onclick=()=>{places.close();prayerSettings()};
$('azCity').onclick=$('azChoose').onclick=()=>places.showModal();
$('azGPS').onclick=()=>{places.close();$('locatePrayer').click()};
for(const [city,lat,lon] of presets){
 const option=document.createElement('button');
 option.textContent=city;
 option.onclick=()=>{
  places.close();
  toast('Загружаем расписание…');
  loadPrayer(lat,lon);
 };
 $('azCities').appendChild(option);
}
$('azOpenPrayer').onclick=()=>navigate('namaz');
$('azBrand').onclick=()=>navigate('dashboard');
$('azSettings').onclick=()=>navigate('settings');
function revealTotals(){
 const card=$('azCommunity'),tabs=document.querySelector('.bottomTabs');
 const edge=getComputedStyle(tabs).position==='fixed'?tabs.getBoundingClientRect().top:innerHeight;
 const overlap=card.getBoundingClientRect().bottom+12-edge;
 if(overlap>0)window.scrollBy({top:overlap,behavior:preferredScroll()});
}
$('statsExpandPanel').addEventListener('transitionend',event=>{
 if(event.propertyName==='grid-template-rows'&&event.target.getAttribute('aria-hidden')==='false')revealTotals();
});
function showStatsTotals(open){
 $('statsExpandPanel').setAttribute('aria-hidden',String(!open));
 $('statsExpandButton').setAttribute('aria-expanded',String(open));
 if(open){
  loadCommunityStats();
  if(preferredScroll()==='instant')revealTotals();
 }
}
$('statsExpandButton').onclick=()=>showStatsTotals($('statsExpandButton').getAttribute('aria-expanded')!=='true');
$('azStats').onclick=()=>{
 $('statsExpandButton').focus({preventScroll:true});
 showStatsTotals(true);
 $('azCommunity').scrollIntoView({block:'center',behavior:preferredScroll()});
};
for(const tile of tiles)tile.onclick=()=>{
 const group=tile.dataset.collection;
 if(group==='zikr'){
  navigate('home');
  if(currentPage!=='home')return;
  if(!db.items.length){openAdd();return}
  if($('filter').value!=='all')document.querySelector('[data-filter="all"]').click();
  schedulePageScroll('home',0);
  const card=document.querySelector('#zikrList .is-current');
  if(card?.previousElementSibling)scrollReadingItemIntoView(card);
 }else{
  navigate('adhkar');
  if(currentPage!=='adhkar')return;
  setAdhkarTab(group);
  schedulePageScroll('adhkar',0);
  const card=document.querySelector('#adhkarItems .is-current');
  if(card?.previousElementSibling)scrollReadingItemIntoView(card);
 }
};
function refresh(){refreshDate();progress()}
return {showStatsTotals,icon,refresh,refreshDate,progress,sections,schedule,prayerSettings};
})();
