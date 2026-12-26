const refreshRamadanCountdown=(()=>{
 const root=document.getElementById('ramadanCountdown');
 const label=document.getElementById('ramadanCountdownLabel');
 const value=document.getElementById('ramadanCountdownValue');
 if(!root||!label||!value)return ()=>{};
 let hijriFormatter=null;
 try{hijriFormatter=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn',{day:'numeric',month:'numeric'});}catch(_){}
 function hijriParts(date){
  if(!hijriFormatter)return null;
  try{
   const parts=hijriFormatter.formatToParts(date);
   return {day:Number(parts.find(part=>part.type==='day')?.value),month:Number(parts.find(part=>part.type==='month')?.value)};
  }catch(_){return null;}
 }
 function nextRamadanStart(today){
  const base=new Date(today.getFullYear(),today.getMonth(),today.getDate(),12);
  if(hijriFormatter){
   for(let offset=0;offset<=370;offset++){
    const candidate=new Date(base.getFullYear(),base.getMonth(),base.getDate()+offset,12);
    const parts=hijriParts(candidate);
    if(parts&&parts.month===9&&parts.day===1)return new Date(candidate.getFullYear(),candidate.getMonth(),candidate.getDate());
   }
  }
  let fallback=new Date(2027,1,8);
  while(fallback<=today)fallback.setDate(fallback.getDate()+354);
  return fallback;
 }
 let dayStart,target,lastMinute;
 function render(force=false){
  if(document.hidden)return;
  const now=new Date();
  const minute=Math.floor(now.getTime()/60000);
  if(!force&&minute===lastMinute)return;
  const lang=document.documentElement.lang;
  const copy=({
   en:['Until Ramadan','d','h','m','Blessed month','Ramadan Mubarak','Approximate date, subject to moon sighting'],
   uz:['Ramazongacha','k','s','daq','Muborak oy','Ramazon muborak','Taxminiy sana oy koʻrinishiga bogʻliq'],
   uzc:['Рамазонгача','к','с','дақ','Муборак ой','Рамазон муборак','Тахминий сана ой кўринишига боғлиқ']
  })[lang]||['До Рамадана','д','ч','мин','Священный месяц','Рамадан Мубарак','Дата ориентировочная и зависит от наблюдения луны'];
  lastMinute=minute;
  const today=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
  if(today!==dayStart){
   dayStart=today;
   target=hijriParts(now)?.month===9?null:nextRamadanStart(now);
  }
  if(!target){
   label.textContent=copy[4];
   value.textContent=copy[5];
   root.removeAttribute('title');
   root.removeAttribute('aria-label');
   return;
  }
  const remaining=Math.max(0,target.getTime()-now.getTime());
  const days=Math.floor(remaining/86400000);
  const hours=Math.floor((remaining%86400000)/3600000);
  const minutes=Math.floor((remaining%3600000)/60000);
  label.textContent=copy[0];
  value.textContent=days+' '+copy[1]+' '+hours+' '+copy[2]+' '+minutes+' '+copy[3];
  root.title=target.toLocaleDateString(lang==='uzc'?'uz-Cyrl':lang,{day:'numeric',month:'long',year:'numeric'})+'. '+copy[6]+'.';
  root.setAttribute('aria-label',label.textContent+' '+value.textContent+'. '+root.title);
 }
 return render;
})();
