/* Мягкие синтезированные звуковые эффекты и тактильная обратная связь. */
db.soundEnabled=typeof db.soundEnabled==='boolean'?db.soundEnabled:true;
db.vibrationEnabled=typeof db.vibrationEnabled==='boolean'?db.vibrationEnabled:true;
db.soundVolume=Number.isFinite(Number(db.soundVolume))?Math.max(0,Math.min(1,Number(db.soundVolume))):0.35;
let mzpAudioContext=null;
$('soundEnabled').checked=db.soundEnabled!==false;$('vibrationEnabled').checked=db.vibrationEnabled!==false;$('soundVolume').value=Math.round(db.soundVolume*100);
function vibrationSupported(){return typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'}
function playAppVibration(kind='tap'){
 if(db.vibrationEnabled===false||!vibrationSupported())return false;
 const patterns={tap:10,milestone33:[14,28,14],milestone66:[18,35,18],zikrComplete:[28,45,28,45,55],azkarComplete:[22,35,22,35,22,35,65]};
 try{return navigator.vibrate(patterns[kind]||patterns.tap)!==false}catch(_){return false}
}
function playAppSound(kind){
 if(db.soundEnabled===false||db.soundVolume<=0)return;
 try{
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(!AudioContextClass)return;
  const ctx=mzpAudioContext||(mzpAudioContext=new AudioContextClass());
  if(ctx.state==='suspended')ctx.resume();
  const patterns={tap:[[520,0.045,0.11]],milestone33:[[660,0.10,0.18]],milestone66:[[740,0.10,0.18],[880,0.12,0.20]],zikrComplete:[[660,0.13,0.18],[830,0.13,0.20],[1046,0.24,0.24]],azkarComplete:[[587,0.13,0.18],[740,0.13,0.20],[880,0.16,0.20],[1046,0.28,0.24]]};
  const notes=patterns[kind]||patterns.tap;let start=ctx.currentTime+0.012;
  notes.forEach(([frequency,duration,level])=>{const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(frequency,start);const peak=Math.max(0.0001,db.soundVolume*level);gain.gain.setValueAtTime(0.0001,start);gain.gain.exponentialRampToValueAtTime(peak,start+0.012);gain.gain.exponentialRampToValueAtTime(0.0001,start+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start(start);osc.stop(start+duration+0.015);start+=duration*0.72;});
  if(kind!=='tap')window.__mzpSpecialSoundClick=true;
 }catch(error){console.warn('Sound playback unavailable',error)}
}
document.addEventListener('click',event=>{const button=event.target&&event.target.closest?event.target.closest('button'):null;if(!button||button.disabled)return;if(window.__mzpSpecialSoundClick){window.__mzpSpecialSoundClick=false;return}playAppSound('tap');playAppVibration('tap')});
function syncSoundVolumeVisual(){
 const slider=$('soundVolume'),value=slider.valueAsNumber;
 slider.parentElement.style.setProperty('--level',value+'%');
 slider.setAttribute('aria-valuetext',value+'%');
 $('soundVolumeLabel').textContent=value+'%';
 $('volumeDrop').textContent=value;
 slider.parentElement.querySelectorAll('.volumeTicks span').forEach((mark,i)=>mark.classList.toggle('lit',i*5<=value));
}
const volumeScale=document.querySelector('.volumeTicks');
for(let v=0;v<=100;v+=5){
 const mark=document.createElement('span');
 if(v%25===0)mark.textContent=v;
 volumeScale.append(mark);
}
syncSoundVolumeVisual();
(()=>{
 const slider=$('soundVolume'),rail=slider.parentElement;
 let lastX,settle;
 function rest(){
  rail.style.removeProperty('--lean');
  rail.style.removeProperty('--stretch');
 }
 slider.addEventListener('pointerdown',e=>{lastX=e.clientX});
 slider.addEventListener('pointermove',e=>{
  if(!e.buttons||preferredScroll()==='instant')return;
  const dx=e.clientX-(lastX??e.clientX);
  lastX=e.clientX;
  rail.style.setProperty('--lean',Math.max(-7,Math.min(7,-dx))+'px');
  rail.style.setProperty('--stretch',1.08+Math.min(.3,Math.abs(dx)/40));
  clearTimeout(settle);settle=setTimeout(rest,90);
 });
 slider.addEventListener('pointercancel',rest);
 slider.addEventListener('pointerup',rest);
})();
$('soundEnabled').onchange=event=>{db.soundEnabled=!!event.target.checked;persist(false);$('soundStatus').textContent=db.soundEnabled?'Звук включён.':'Звук выключен.';if(db.soundEnabled)playAppSound('tap')};
$('vibrationEnabled').onchange=event=>{db.vibrationEnabled=!!event.target.checked;persist(false);if(db.vibrationEnabled&&!vibrationSupported()){$('soundStatus').textContent='Это устройство или браузер не поддерживает вибрацию в веб-приложениях. На iPhone в Safari/PWA эта функция обычно недоступна.';return}$('soundStatus').textContent=db.vibrationEnabled?'Вибрация включена.':'Вибрация выключена.';if(db.vibrationEnabled)playAppVibration('tap')};
$('soundVolume').oninput=event=>{db.soundVolume=Math.max(0,Math.min(1,Number(event.target.value)/100));syncSoundVolumeVisual();persist(false)};
$('soundTest').onclick=()=>{if(!db.soundEnabled&&!db.vibrationEnabled){toast('Включи звук или вибрацию');return}playAppSound('zikrComplete');const vibrated=playAppVibration('zikrComplete');if(db.vibrationEnabled&&!vibrated)$('soundStatus').textContent='Звук проверен. Вибрация не поддерживается этим браузером или устройством.'};
