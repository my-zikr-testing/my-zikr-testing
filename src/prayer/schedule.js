function noPrayerSchedule(){
 if(db.coords)return '<div class="small">Расписания на сегодня пока нет. Для загрузки нужен интернет.</div>';
 return '<div class="small">Включи геолокацию в настройках, чтобы получить расписание.</div>'}
function prayerCard({key,label,time,next}){
 return '<div class="prayer '+(next?'next':'')+'"><span class="prayerCardIcon" aria-hidden="true">'+prayerCardIcon(key)+'</span><div class="prayerCardCopy"><span class="prayerCardLabel">'+label+'</span><b class="prayerCardTime">'+esc(time)+'</b></div></div>';
}
function prayerSky(times,now){
 const minute=now.getHours()*60+now.getMinutes();
 const at=key=>{
  const [h,m]=times[key].split(':').map(Number);
  return h*60+m;
 };
 if(minute<at('Fajr')||minute>=at('Isha'))return 'night';
 if(minute<at('Sunrise'))return 'dawn';
 if(minute<at('Maghrib'))return 'day';
 return 'evening';
}
function syncPrayerSky(){
 const panel=$('page-namaz'),now=new Date();
 const sky=db.prayerDate===localPrayerDate(now)&&validPrayerTimes(db.prayerTimes)?prayerSky(db.prayerTimes,now):
  ['night','dawn','day','evening','night'][[5,8,18,21].filter(hour=>now.getHours()>=hour).length];
 if(panel.dataset.sky!==sky)panel.dataset.sky=sky;
}
function renderPrayer(){
 const p=db.prayerTimes;
 const available=db.prayerDate===localPrayerDate()&&validPrayerTimes(p);
 $('scheduleTimer').hidden=$('prayerDateLabel').hidden=!available;
 $('prayerLocationHint').hidden=available;
 if(!available){
  syncPrayerSky();
  delete $('azRemaining').dataset.target;
  dailyView.schedule();
  const grid=$('prayerGrid');
  if(paintedCards.get(grid.firstElementChild)?.draw===noPrayerSchedule)return;
  renderCards(grid,[{draw:noPrayerSchedule}]);
  $('prayerDateLabel').textContent='';
  return;
 }
 const names=[['Fajr','Фаджр'],['Sunrise','Восход'],['Dhuhr','Зухр'],['Asr','Аср'],['Maghrib','Магриб'],['Isha','Иша']],prayerNames=names.filter(([key])=>key!=='Sunrise'),now=new Date();let nextEntry=null,nextDate=null;
 for(const [key,label] of prayerNames){const [hh,mm]=p[key].split(':').map(Number),candidate=new Date(now);candidate.setHours(hh,mm,0,0);if(candidate>now){nextEntry=[key,label];nextDate=candidate;break}}
 let nextTime;
 if(!nextEntry){
  nextEntry=['Fajr','Фаджр'];
  nextDate=new Date(now);
  nextDate.setDate(nextDate.getDate()+1);
  const tomorrow=db.coords&&savedCalendar(String(prayerParams(db.coords.lat,db.coords.lon)))[localPrayerDate(nextDate)];
  nextTime=validPrayerTimes(tomorrow)?tomorrow.Fajr:p.Fajr;
  const [hh,mm]=nextTime.split(':').map(Number);
  nextDate.setHours(hh,mm,0,0);
 }
 dailyView.schedule(names,nextEntry[0],nextTime);
 $('scheduleNext').textContent=nextEntry[1];
 $('azRemaining').dataset.target=String(nextDate.getTime());
 renderCards($('prayerGrid'),names.map(([key,label])=>({draw:prayerCard,key,label,time:p[key],next:key===nextEntry[0]})));
 $('prayerDateLabel').textContent=db.prayerDate||'Сегодня';updatePrayerCountdown();
}
function updatePrayerCountdown(){
 syncPrayerSky();
 const target=Number($('azRemaining').dataset.target);
 if(!Number.isFinite(target))return;
 const seconds=Math.ceil((target-Date.now())/1000);
 if(seconds<=0||db.prayerDate!==localPrayerDate()){
  renderPrayer();
  return;
 }
 const parts=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60];
 const remaining=parts.map(value=>String(value).padStart(2,'0')).join(':');
 $('azRemaining').textContent=$('scheduleRemaining').textContent=remaining;
}
