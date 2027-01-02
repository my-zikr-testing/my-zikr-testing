(() => {
 'use strict';
 const catalog=/*CATALOG*/{};
 const key='widgetStudio.v1';
 const panel=$('widgetSettings');
 const kind=()=>$('wKind').value;
 const valid=id=>Object.prototype.hasOwnProperty.call(catalog,id);
 const prayer=id=>id==='prayer'||id==='timer';
 const privateKind=id=>['morning','evening','zikr','reading'].includes(id);
 const defaults={prayer:'mosque',timer:'moon',morning:'dawn',evening:'moon',zikr:'beads',reading:'dawn',verse:'mosque'};
 const art={},themes={};
 const picture=id=>art[id]||defaults[id];
 const dark=id=>themes[id]?themes[id]==='dark':document.documentElement.dataset.theme==='dark';
 let prefs={};
 try{prefs=JSON.parse(profileStore.getItem(key))||{}}catch{}
 const pins=new Set(Array.isArray(prefs.pins)?prefs.pins.filter(valid):[]);
 let page=Number.isInteger(prefs.page)&&prefs.page>=0&&prefs.page<=604?prefs.page:0;
 let apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 let phone=false, locked=false, pending;
 const choices=Array.from($('wArt').options,o=>o.value).slice(1);
 for(const [id,title] of Object.entries(catalog)){
  $('wKind').add(new Option(title,id));
  if(choices.includes(prefs.art?.[id]))art[id]=prefs.art[id];
  if(['light','dark'].includes(prefs.themes?.[id]))themes[id]=prefs.themes[id];
 }
 const rootOption=new Option('Главная AZKAR','dashboard');
 $('wKind').add(rootOption,0);
 $('wKind').value=valid(prefs.last)?prefs.last:pins.values().next().value||'morning';
 $('wPage').value=page;
 $('wReveal').checked=prefs.reveal===true;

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

 function save(message=''){
  try{
   const last=valid(kind())?kind():pins.values().next().value||'morning';
   profileStore.setItem(key,JSON.stringify({page,art,themes,pins:[...pins],last,reveal:$('wReveal').checked}));
   $('wStatus').textContent=message;
   return true;
  }catch{
   $('wStatus').textContent='Не удалось сохранить изменения. Проверь доступ к памяти браузера.';
   return false;
  }
 }

 const faces=new Map();
 function makeFace(id,interactive){
  const node=document.createElement(interactive?'button':'div');
  node.className='wFace';
  node.dataset.kind=id;
  node.innerHTML='<span class="wTitle"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 12A9 9 0 0 1 12 2Z"/><path d="m18 2 1.3 3.7L23 7l-3.7 1.3L18 12l-1.3-3.7L13 7l3.7-1.3Z"/></svg></span><span class="wValue"></span><span class="wDetail"></span><span aria-hidden="true" class="wTrack" hidden><span></span></span>';
  node.firstChild.append(catalog[id]);
  if(interactive){
   node.type='button';
   node.onclick=()=>openSection(id);
  }
  return node;
 }
 function paint(node,data){
  const id=node.dataset.kind,event=data.events[0],count=data.counts[id];
  const empty=prayer(id)&&!event;
  let value='',detail='';
  if(empty)value=db.coords?'Обнови расписание':'Выбери город для расписания';
  else if(prayer(id)){
   const mins=Math.max(0,Math.ceil((event.at-Date.now())/60000));
   value=id==='prayer'?event.time:Math.floor(mins/60)+':'+String(mins%60).padStart(2,'0');
   detail=event.label+(id==='timer'?' · '+event.time:'');
  }else if(id==='verse'){
   value=data.verse;
   detail=data.source;
  }else if(count?.max){
   value=count.value+' из '+count.max;
   detail=id==='reading'?'страниц':id==='zikr'?'повторений':'прочитано';
  }else value='Открыть зикры';
  node.dataset.art=picture(id);
  node.classList.toggle('night',dark(id));
  node.classList.toggle('quote',id==='verse');
  node.classList.toggle('empty',empty);
  for(const [cls,text] of [['.wValue',value],['.wDetail',detail]]){
   const el=node.querySelector(cls);
   if(el.textContent!==text)el.textContent=text;
  }
  const track=node.querySelector('.wTrack');
  track.hidden=!count?.max;
  if(count?.max)track.firstChild.style.width=(100*count.value/count.max)+'%';
 }
 function render(){
  const data=snapshot(),id=kind();
  $('wHint').hidden=!pins.size;
  $('wHint').textContent=pins.size?'На главной · '+pins.size:'';
  $('wShelf').hidden=!pins.size;
  for(const [name,node] of faces){
   if(!pins.has(name)){node.remove();faces.delete(name)}
  }
  for(const name of pins){
   if(!faces.has(name)){
    const face=makeFace(name,true);
    faces.set(name,face);
    $('wList').append(face);
   }
   paint(faces.get(name),data);
  }
  if(phone){showGuide(data);return}
  if(!valid(id))return;
  const sample=$('wSample');
  if(sample.firstChild?.dataset.kind!==id)sample.replaceChildren(makeFace(id,false));
  paint(sample.firstChild,data);
  $('wBookmark').hidden=id!=='reading';
  $('wArt').value=art[id]||'auto';
  $('wTheme').value=themes[id]||'auto';
  $('wLook').textContent=$('wArt').querySelector('[value="'+picture(id)+'"]').textContent;
  const needsCity=prayer(id)&&!data.events.length;
  $('wPin').textContent=needsCity?(db.coords?'Обновить расписание':'Выбрать город'):
    pins.has(id)?'Показать на главной AZKAR':'Добавить на главную AZKAR';
  $('wRemove').hidden=!pins.has(id);
 }
 function city(){
  if(!db.coords)$('azCity').click();
  else $('refreshPrayer').click();
 }
 function bookmark(){
  if(!$('wPage').reportValidity())return false;
  const old=page;
  page=$('wPage').valueAsNumber;
  if(!save('Закладка сохранена')){page=old;return false}
  render();
  return true;
 }
 $('wSave').onclick=bookmark;
 $('wPin').onclick=()=>{
  const id=kind();
  if(prayer(id)&&!schedule(Date.now()).length){city();return}
  if(id==='reading'&&!bookmark())return;
  if(!pins.has(id)){
   pins.add(id);
   if(!save()){pins.delete(id);return}
  }
  render();
  navigate('dashboard');
  requestAnimationFrame(()=>{
   const card=faces.get(id);
   card?.focus({preventScroll:true});
   card?.scrollIntoView({block:'center'});
  });
 };
 $('wRemove').onclick=()=>{
  const previous=[...pins];
  pins.delete(kind());
  if(!save('Виджет убран с главной AZKAR'))for(const id of previous)pins.add(id);
  render();
  $('wPin').focus({preventScroll:true});
 };
 function setDisclosure(button,area,show){
  $(button).setAttribute('aria-expanded',String(show));
  $(area).hidden=!show;
 }
 $('wStyle').onclick=()=>{
  setDisclosure('wStyle','wLooks',$('wLooks').hidden);
  centerExpansion($('wStyle'),$('wPin'));
 };
 function setMode(toPhone){
  phone=toPhone;
  rootOption.hidden=rootOption.disabled=!phone;
  if(!phone&&!valid(kind()))$('wKind').value=pins.values().next().value||'morning';
  $('wInside').setAttribute('aria-pressed',String(!phone));
  $('wPhone').setAttribute('aria-pressed',String(phone));
  $('wLabel').textContent=phone?'Что открыть по ярлыку':'Что показать на главной AZKAR';
  $('wLinks').hidden=!phone;
  $('wCards').hidden=phone;
  setDisclosure('wStyle','wLooks',false);
  setDisclosure('wMore','wExtra',false);
  resetCopy();
  render();
 }
 $('wPhone').onclick=()=>setMode(true);
 $('wInside').onclick=()=>setMode(false);
 $('wKind').onchange=()=>{
  setMode(phone);
  centerExpansion(panel);
 };
 for(const [control,values] of [['wArt',art],['wTheme',themes]]){
  $(control).onchange=()=>{
   const value=$(control).value;
   if(value==='auto')delete values[kind()];else values[kind()]=value;
   save();render();
  };
 }
 function studio(id,place){
  navigate('settings');
  if(valid(id)||id==='dashboard')$('wKind').value=id;
  settingsScreens.open(panel);
  const lock=place==='lock';
  setMode(lock||place==='phone');
  if(lock && apple && valid(kind())){
   $('wPlace').value='lock';locked=true;
   setDisclosure('wMore','wExtra',true);render();
  }
 }
 $('wEdit').onclick=()=>studio(pins.has(kind())?kind():pins.values().next().value);
 function openSection(id){
  if(!valid(id))return;
  if(id==='reading'){
   studio(id);
   requestAnimationFrame(()=>$('wPage').scrollIntoView({block:'center'}));
  }else if(id==='morning'||id==='evening'){
   navigate('adhkar');setAdhkarTab(id);
  }else if(id==='verse'||id==='zikr'){
   navigate('home');
   requestAnimationFrame(()=>document.querySelector(id==='verse'?'#page-home .dailyAyah':'#zikrList')?.scrollIntoView({block:'start'}));
  }else navigate('namaz');
 }
 window.openAzkarWidget=openSection;
 function sectionLink(id){
  // Never copy the current page's referral tokens, profile, location or counters.
  const link=new URL('.',location.href);
  if(valid(id))link.searchParams.set('openWidget',id);
  return link.href;
 }
 function standalone(){
  return window.__azkarInstallCompleted||navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
 }
 // A browser bookmark must capture the section URL, not this setup screen.
 // The original address is restored as soon as the user leaves this step.
 let prepared=null,copyOnly=false;
 const appleTitle=document.querySelector('meta[name="apple-mobile-web-app-title"]');
 function restore(){
  if(!prepared)return;
  if(location.href===prepared.to)history.replaceState(history.state,'',prepared.from);
  document.title=prepared.title;
  if(appleTitle)appleTitle.content=prepared.apple;
  prepared=null;
 }
 $('wPrepare').onclick=()=>{
  resetCopy();
  const to=sectionLink(kind());
  const title=valid(kind())?catalog[kind()]:'AZKAR';
  const original={from:location.href,to,title:document.title,apple:appleTitle?.content};
  try{
   history.replaceState(history.state,'',to);
   prepared=original;
   document.title=title;
   if(appleTitle)appleTitle.content=title;
  }catch{copyOnly=true}
  render();
  $('wOS').focus({preventScroll:true});
  centerExpansion($('wGuide'));
 };
 function resetCopy(){
  restore();
  for(const id of ['wHow','wAddress','wCode'])$(id).hidden=true;
  $('wCode').value=$('wAddress').value=$('wFeedback').textContent=$('wStatus').textContent='';
 }
 function showGuide(data){
  const id=kind(),home=id==='dashboard';
  const manual=standalone()||copyOnly||!/Android|iPhone|iPad|iPod/.test(navigator.userAgent)&&navigator.maxTouchPoints<2;
  const canInstall=home&&!apple&&!manual&&!prepared&&!!window.__azkarEarlyInstallPrompt;
  $('wInstall').hidden=!canInstall;

  $('wLinkNote').textContent=home?'Ярлык откроет главную AZKAR с твоими виджетами.':'Ярлык откроет раздел. Время и счётчики видны внутри AZKAR.';
  $('wOS').textContent=apple?'На iPhone':'На Android';
  $('wOS').tabIndex=-1;
  $('wChangeOS').textContent=apple?'У меня Android':'У меня iPhone';
  const steps=canInstall?['Подтверди добавление в окне Chrome.']:apple?[
   ...(manual?['Открой скопированную ссылку в Safari.']:[]),
   'Нажми «Поделиться», затем «На экран Домой».',
   home?'Нажми «Добавить».':'Если есть переключатель «Открывать как веб-приложение», выключи его. Нажми «Добавить».'
  ]:[
   ...(manual?['Открой скопированную ссылку в Chrome.']:[]),
   'В меню ⋮ выбери «Добавить на главный экран».',
   home?'Нажми «Установить» или «Создать ярлык».':'Выбери «Создать ярлык» и нажми «Добавить».'
  ];
  if($('wSteps').textContent!==steps.join('')){
   $('wSteps').replaceChildren(...steps.map(step=>{const li=document.createElement('li');li.textContent=step;return li}));
  }
  $('wMore').hidden=!apple||home;
  if($('wMore').hidden)setDisclosure('wMore','wExtra',false);
  $('wPrepare').hidden=canInstall||manual||!!prepared||!$('wExtra').hidden;
  $('wGuide').hidden=(!manual&&!prepared)||!$('wExtra').hidden;
  $('wGuide').classList.toggle('manual',manual);
  $('wLink').classList.toggle('wPrimary',manual);
  if($('wExtra').hidden)return;
  $('wPrivacy').hidden=!locked||!privateKind(id);
  $('wName').textContent='AZKAR · '+catalog[id];
  $('wStep').textContent=locked?'Удерживай экран блокировки. Нажми «Настроить», выбери область под часами и добавь прямоугольный виджет Scriptable.':'Удерживай пустое место на экране «Домой». Нажми «Изменить», затем «Добавить виджет» и выбери средний виджет Scriptable.';
  const last=data.events[data.events.length-1];
  const missing=prayer(id)&&!last;
  $('wCopy').textContent=missing?(db.coords?'Обновить расписание':'Выбрать город'):'Скопировать код';
  const note=prayer(id)?last?'Расписание до '+new Date(last.at).toLocaleDateString('ru')+'. Затем скопируй код заново.':'Для времени намаза нужно расписание города.':
   privateKind(id)?locked&&!data.reveal?'На заблокированном экране счётчик будет скрыт.':'Для обновления счётчика заменяй код в Scriptable.':'Виджет откроет аят в AZKAR.';
  $('wNote').textContent=note+(missing?'':' Код попадёт в буфер обмена и может сохраниться в iCloud.');
 }
 $('wInstall').onclick=()=>{
  const prompt=window.__azkarEarlyInstallPrompt;
  if(!prompt){render();return}
  $('azkarInstallAction').click();
  Promise.resolve(prompt.userChoice).then(render,render);
 };
 for(const event of ['beforeinstallprompt','appinstalled'])window.addEventListener(event,()=>{if(phone)render()});
 $('wLink').onclick=async()=>{
  const link=sectionLink(kind());
  try{
   await navigator.clipboard.writeText(link);
   $('wFeedback').textContent='Ссылка скопирована';
  }catch{
   const field=$('wAddress');
   field.value=link;field.hidden=false;field.focus();field.select();
   $('wFeedback').textContent='Скопируй выделенную ссылку';
  }
 };
 $('wChangeOS').onclick=()=>{apple=!apple;render()};
 $('wMore').onclick=()=>{
  const show=$('wExtra').hidden;
  resetCopy();setDisclosure('wMore','wExtra',show);
  render();
  if(show)centerExpansion($('wMore'),$('wCopy'));
 };
 $('wPlace').onchange=()=>{locked=$('wPlace').value==='lock';resetCopy();render()};
 $('wReveal').onchange=()=>{resetCopy();save();render()};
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
  const data=snapshot(),id=kind(),night=dark(id);
  const active=!locked||data.reveal;
  const model={
   id,title:catalog[id],dark:night,locked,
   events:prayer(id)?data.events:[],verse:id==='verse'?data.verse:'',
   showLocked:data.reveal,count:active?data.counts[id]:null,
   expires:id==='reading'?Number.MAX_SAFE_INTEGER:data.dayEnd,
   stamp:'На '+new Date().toLocaleString('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),
   url:sectionLink(id),
   image:locked?'':await exportImage(picture(id),night)
  };
  return '// AZKAR · '+catalog[id]+'\n'+scriptableCard.toString()+'\nawait scriptableCard('+JSON.stringify(model)+');\nScript.complete();\n';
 }
 $('wCopy').onclick=async()=>{
  resetCopy();
  if(prayer(kind())&&!schedule(Date.now()).length){city();return}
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
    $('wStatus').textContent='Код скопирован';
   }catch{
    $('wCode').value=await pending;$('wCode').hidden=false;$('wCode').select();
    $('wStatus').textContent='Выдели и скопируй весь код из поля.';
   }
   $('wHow').hidden=false;
   centerExpansion($('wCopy'),$('wStatus'));
  }catch{$('wStatus').textContent='Иллюстрация недоступна. Выбери «Без рисунка» или повтори позже.'}
 };

 function refresh(){
  if(!document.hidden && (panel.open||pins.size)){
   clearTimeout(pending);
   pending=setTimeout(render,80);
  }
 }
 panel.addEventListener('toggle',()=>{
  if(panel.open)render();
  else resetCopy();
 });
 window.addEventListener('azkar-data',refresh);
 document.addEventListener('visibilitychange',refresh);
 new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 setInterval(refresh,15000);
 setMode(false);
 const query=new URLSearchParams(location.search);
 if(query.has('openWidget'))openSection(query.get('openWidget'));
 else if(query.has('widgets'))studio(query.get('widgets'),query.get('place'));
})();
