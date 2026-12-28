// Qibla compass: geographic bearing to the Kaaba + device heading when available.
(function(){
 const KAABA={lat:21.4225,lon:39.8262};
 let qiblaBearingValue=null,deviceHeading=null,orientationListening=false,lastCoords=null;
 const el=id=>document.getElementById(id);
 const norm=value=>(value%360+360)%360;
 function bearingBetween(lat,lon){
  const toRad=v=>v*Math.PI/180, p1=toRad(lat),p2=toRad(KAABA.lat),dl=toRad(KAABA.lon-lon);
  const y=Math.sin(dl)*Math.cos(p2),x=Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl);
  return norm(Math.atan2(y,x)*180/Math.PI);
 }
 function distanceBetween(lat,lon){
  const rad=v=>v*Math.PI/180,R=6371,dLat=rad(KAABA.lat-lat),dLon=rad(KAABA.lon-lon),a=Math.sin(dLat/2)**2+Math.cos(rad(lat))*Math.cos(rad(KAABA.lat))*Math.sin(dLon/2)**2;
  return 2*R*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
 }
 function render(){
  if(qiblaBearingValue===null)return;
  el('qiblaBearing').textContent=Math.round(qiblaBearingValue)+'° от севера';
  if(lastCoords)el('qiblaDistance').textContent='Расстояние до Каабы · '+Math.round(distanceBetween(lastCoords.lat,lastCoords.lon)).toLocaleString('ru-RU')+' км';
  const relative=qiblaBearingValue-(deviceHeading===null?0:deviceHeading);
  el('qiblaNeedle').style.transform='rotate('+relative+'deg)';
  el('qiblaCompassRing').style.transform='rotate('+(deviceHeading===null?0:-deviceHeading)+'deg)';
  if(deviceHeading===null)el('qiblaStatus').textContent='Угол рассчитан. Для поворота стрелки вместе с телефоном включи датчик компаса.';
  else el('qiblaStatus').textContent='Компас активен. Поверни телефон так, чтобы стрелка указывала вверх.';
 }
 function onOrientation(event){
  let heading=null;
  if(Number.isFinite(event.webkitCompassHeading))heading=event.webkitCompassHeading;
  else if(Number.isFinite(event.alpha)){
   const screenAngle=(screen.orientation&&Number.isFinite(screen.orientation.angle)?screen.orientation.angle:(window.orientation||0));
   heading=360-event.alpha+screenAngle;
  }
  if(heading!==null){deviceHeading=norm(heading);render()}
 }
 async function startOrientation(){
  try{
   if(typeof DeviceOrientationEvent==='undefined'){el('qiblaStatus').textContent='Датчик компаса не поддерживается этим браузером. Используй угол относительно севера.';return}
   if(typeof DeviceOrientationEvent.requestPermission==='function'){
    const permission=await DeviceOrientationEvent.requestPermission();
    if(permission!=='granted')throw new Error('Доступ к датчикам не разрешён.');
   }
   if(!orientationListening){
    window.addEventListener('deviceorientation',onOrientation,true);
    window.addEventListener('deviceorientationabsolute',onOrientation,true);
    orientationListening=true;
   }
   el('qiblaStatus').textContent='Ожидаем данные компаса… Держи телефон горизонтально.';
  }catch(error){el('qiblaStatus').textContent=error.message||'Не удалось включить компас. Проверь разрешения браузера.'}
 }
 function locate(){
  if(!navigator.geolocation){el('qiblaStatus').textContent='Геолокация не поддерживается этим браузером.';return}
  el('qiblaStatus').textContent='Определяем местоположение…';
  navigator.geolocation.getCurrentPosition(position=>{
   const {latitude:lat,longitude:lon}=position.coords;
   lastCoords={lat,lon};qiblaBearingValue=bearingBetween(lat,lon);
   // A compass fix must not relabel the saved timetable for a manually selected city.
   render();
  },error=>{
   const messages={1:'Нет доступа к геолокации. Разреши её в настройках браузера.',2:'Не удалось определить местоположение. Проверь GPS и попробуй снова.',3:'Истекло время ожидания геолокации. Попробуй ещё раз.'};
   el('qiblaStatus').textContent=messages[error.code]||'Не удалось определить местоположение.';
   if(typeof db!=='undefined'&&db.coords&&Number.isFinite(db.coords.lat)&&Number.isFinite(db.coords.lon)){
    lastCoords={lat:db.coords.lat,lon:db.coords.lon};qiblaBearingValue=bearingBetween(lastCoords.lat,lastCoords.lon);render();
   }
  },{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
 }
 el('qiblaOpenButton')?.addEventListener('click',()=>{
  const panel=el('qiblaPanel'),opening=panel.hidden;panel.hidden=!opening;
  el('qiblaOpenButton').setAttribute('aria-expanded',String(opening));
  if(opening){locate();startOrientation();centerExpansion(el('qiblaOpenButton'),panel)}
  else clearExpansionSpace(el('qiblaOpenButton'));
 });
 el('qiblaCalibrate')?.addEventListener('click',startOrientation);
 el('qiblaRetry')?.addEventListener('click',locate);
 if(typeof db!=='undefined'&&db.coords&&Number.isFinite(db.coords.lat)&&Number.isFinite(db.coords.lon)){
  lastCoords={lat:db.coords.lat,lon:db.coords.lon};qiblaBearingValue=bearingBetween(lastCoords.lat,lastCoords.lon);
 }
})();
