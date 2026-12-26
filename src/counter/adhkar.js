let activeAdhkarTab='morning';
db.adhkarCounts=db.adhkarCounts||{};
function getAdhkarCount(item,key=communityDateKey()){return Number(db.adhkarCounts[key]?.[item.id]||0)}
function setAdhkarCount(id,value){let k=communityDateKey(),items=BUILTIN_ADHKAR[activeAdhkarTab],wasComplete=items.every(x=>getAdhkarCount(x,k)>=x.target);db.adhkarCounts[k]=db.adhkarCounts[k]||{};let item=items.find(x=>x.id===id);if(!item)return;let old=Number(db.adhkarCounts[k][id]||0),next=Math.max(0,Number(value)||0),added=Math.max(0,next-old);db.adhkarCounts[k][id]=next;if(added>0)recordCommunityActivity('azkar_repeat',added);if(old<item.target&&next>=item.target)recordCommunityActivity('azkar_complete',1);let isComplete=items.every(x=>getAdhkarCount(x,k)>=x.target);if(!wasComplete&&isComplete){playAppSound('azkarComplete');playAppVibration('azkarComplete')};persist()}
function changeAdhkar(id,delta){let items=BUILTIN_ADHKAR[activeAdhkarTab]||[],item=items.find(x=>x.id===id);if(!item||Number(delta)<=0)return;let wasComplete=getAdhkarCount(item)>=item.target;setAdhkarCount(id,Math.min(item.target,getAdhkarCount(item)+Number(delta)));if(!wasComplete&&getAdhkarCount(item)>=item.target){let next=items.find(x=>getAdhkarCount(x)<x.target);if(next)scrollReadingItemIntoView(document.getElementById('adhkar-'+next.id))}}
function markAdhkar(id,checked){let items=BUILTIN_ADHKAR[activeAdhkarTab]||[],item=items.find(x=>x.id===id);if(!item)return;setAdhkarCount(id,checked?item.target:0);if(checked){let next=items.find(x=>x.id!==id&&getAdhkarCount(x)<x.target);if(next)scrollReadingItemIntoView(document.getElementById('adhkar-'+next.id))}}
function setAdhkarTab(tab){
 if(tab!=='morning'&&tab!=='evening')return;
 const changed=activeAdhkarTab!==tab;
 activeAdhkarTab=tab;renderAdhkar();
 if(changed&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const list=$('adhkarItems');
  list.getAnimations?.().forEach(animation=>animation.cancel());
  list.animate?.([{opacity:.55,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'ease-out'});
 }
}
function customAdhkarHeading(){return '<h3 style="margin:18px 0 8px">Добавленные тобой азкары</h3>'}
function adhkarCard(x){
 const {custom,target,count,current}=x,complete=count>=target;
 const quranText=custom?null:azkarThreeSuraText(x);
 const pill=custom||target>1?count+' / '+target:'Не прочитано';
 const action=complete?'disabled aria-disabled="true"':(custom?'data-custom':'data-adhkar')+'="'+esc(x.id)+'"';
 const article=custom?'<article class="adhkarItem">':`<article id="adhkar-${esc(x.id)}" class="adhkarItem ${complete?'done':''} ${current?'is-current':''}">`;
 return article+`<div class="row"><b class="name">${esc(x.title)}</b>${!custom&&complete?'':`<span class="pill">${pill}</span>`}</div>`+
  (custom&&!x.arabic?'':`<div class="arabic${quranText!==null?' quran-three-suras':''}" dir="rtl" lang="ar">${esc(quranText??x.arabic)}</div>`)+
  (custom&&!x.translation?'':`<div class="adhkarTranslation">${esc(x.translation)}</div>`)+
  (custom?'':`<div class="adhkarTranslit">${esc(x.translit)}</div><div class="adhkarSource">Источник: ${esc(x.source)}</div>`)+
  `<div class="adhkarControls">${(custom||target>1)&&!complete?`<b class="count grow" style="font-size:24px">${count} / ${target}</b>`:''}<button class="btn ${complete?'adhkarDone':'adhkarRepeat'}" ${action} aria-label="${complete?'Прочитано':'Отметить прочтение'}">Прочитано</button></div></article>`;
}
let renderingAdhkar=false;
function renderAdhkar(key=communityDateKey()){
 if(renderingAdhkar)return;
 renderingAdhkar=true;
 try{
  const items=BUILTIN_ADHKAR[activeAdhkarTab]||[];
  let done=0,hasCurrent=false;
  const rows=items.map(item=>{
   const {id,title,arabic,translation,translit,source,target}=item;
   const count=getAdhkarCount(item,key),current=!hasCurrent&&count<target;
   if(count>=target)done++;
   if(current)hasCurrent=true;
   return {draw:adhkarCard,id,title,arabic,translation,translit,source,target,count,current,custom:false};
  });
  $('morningTab').classList.toggle('active',activeAdhkarTab==='morning');$('eveningTab').classList.toggle('active',activeAdhkarTab==='evening');
  $('page-adhkar').dataset.period=activeAdhkarTab;
  for(const tab of ['morning','evening']){
   $(tab+'Tab').setAttribute('aria-pressed',String(tab===activeAdhkarTab));
   const collection=BUILTIN_ADHKAR[tab]||[];
   const progress=$(tab+'ReadingProgress');
   progress.max=Math.max(1,collection.length);
   progress.value=collection.filter(item=>getAdhkarCount(item,key)>=item.target).length;
  }
  $('adhkarHeading').textContent=activeAdhkarTab==='morning'?'Утренние азкары':'Вечерние азкары';
  $('adhkarProgress').textContent=`${done} / ${items.length} прочитано`;$('adhkarBar').style.width=(items.length?done/items.length*100:0)+'%';
  const custom=Array.isArray(db.items)?db.items.filter(x=>x&&x.group===activeAdhkarTab):[];
  if(custom.length)rows.push({draw:customAdhkarHeading});
  for(const item of custom){
   const {id,name,arabic,translation,target}=item;
   rows.push({draw:adhkarCard,id,title:name,arabic,translation,target:Number(target)||99,count:getCount(item,key),custom:true});
  }
  renderCards($('adhkarItems'),rows);
 }catch(error){
  console.error('Azkar rendering failed:',error);
  const target=$('adhkarItems');
  if(target)target.textContent='Не удалось отобразить азкары. Перезапусти приложение.';
 }finally{
  renderingAdhkar=false;
 }
}
