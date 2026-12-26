// Browse independently of repetitions. Only the original counter handlers write progress.
const readingDeck=(()=>{
 const states=new Map();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const icon=name=>dailyView.icon(name);
 const keyOf=row=>(row.custom?'personal:':'')+row.id;
 const done=row=>row.count>=row.target;
 const firstOpen=rows=>Math.max(0,rows.findIndex(x=>!done(x)));
 const picker=document.createElement('dialog');
 picker.className='cardPicker';
 picker.setAttribute('aria-labelledby','cardPickerTitle');
 document.body.append(picker);
 function pick(state){
  picker.innerHTML='<header><b id="cardPickerTitle">'+(state.kind==='zikr'?'Мои зикры':esc($('adhkarHeading').textContent))+'</b><button aria-label="Закрыть">'+icon('close')+'</button></header><div class="pickGrid"></div>';
  picker.querySelector('header button').onclick=()=>picker.close();
  const grid=picker.lastElementChild;
  for(const [i,row] of state.rows.entries()){
   const button=document.createElement('button');
   button.textContent=state.kind==='zikr'?row.name:i+1;
   button.setAttribute('aria-label',(row.name||row.title)+(done(row)?' ✓':''));
   button.classList.toggle('picked',i===state.i);
   if(done(row))button.insertAdjacentHTML('beforeend',icon('check'));
   button.onclick=()=>{picker.close();go(state,i)};
   grid.append(button);
  }
  grid.classList.toggle('byName',state.kind==='zikr');
  picker.showModal();
 }
 function markup(x,kind){
  const zikr=kind==='zikr',complete=done(x);
  const sacred=zikr||x.custom?null:azkarThreeSuraText(x);
  const arabic=sacred??x.arabic;
  const showTranslation=x.translation&&(!zikr||normalizeZikrLabel(x.name)!==normalizeZikrLabel(x.translation));
  const pct=Math.min(100,x.count*100/x.target);
  const action=zikr?'data-repeat':x.custom?'data-custom':'data-adhkar';
  const edit=zikr?'<button class="editInDeck" data-edit="'+esc(x.id)+'" aria-label="Настроить зикр">'+icon('pen')+'</button>':'';
  const label=complete?'Прочитано':zikr?'Нажать':x.target>1?'Прочитано +1':'Прочитано';
  const button=zikr&&!complete&&!x.current
   ? '<button class="readButton resumeDeck">К текущему зикру</button>'
   : '<button class="readButton" '+(complete?'disabled':action+'="'+esc(x.id)+'"')+'>'+(zikr&&!complete?'':icon('check'))+'<span>'+label+'</span></button>';
  return `<article class="paper ${zikr?'zikrCard':'adhkarItem'} ${complete?'done':!zikr||x.current?'is-current':''}">
   <div class="paperTop"><span class="paperEmblem">${icon(zikr?'beads':kind==='morning'?'sun':'stars')}</span>
    <b class="name">${esc(x.title||x.name)}</b>${edit}</div>
   <div class="paperText" tabindex="0">
    ${arabic?'<div dir="rtl" lang="ar" class="arabic'+(sacred!==null?' quran-three-suras':'')+'">'+esc(arabic)+'</div>':''}
    ${showTranslation?'<div class="adhkarTranslation">'+esc(x.translation)+'</div>':''}
    ${x.translit?'<div class="adhkarTranslit">'+esc(x.translit)+'</div>':''}
    ${x.source?'<div class="adhkarSource">Источник: '+esc(x.source)+'</div>':''}
   </div>
   ${zikr?`<div class="countRing" role="progressbar" aria-label="${esc(x.name)}" aria-valuemin="0" aria-valuenow="${x.count}" aria-valuemax="${x.target}" style="--filled:${pct}%"><strong class="count">${x.count}</strong><small>из ${x.target}</small></div>
    <div class="roundTotal">За день: ${x.total}</div>`:''}
   <div class="textPager" hidden><button class="previousText" aria-label="Назад по тексту">${icon('left')}</button><span aria-live="polite"></span><button class="moreText" aria-label="Читать дальше">${icon('right')}</button></div>
   <div class="paperFoot">${zikr?'<span class="compactCount">'+x.count+' / '+x.target+'</span>':''}${!zikr&&x.target>1?`<div class="stepCount"><b class="count">${x.count}</b> / ${x.target}</div>`:''}${button}</div>
  </article>`;
 }
 function paint(s,direction=0){
  const {root,rows,i,kind}=s;
  const old=root.querySelector('article');
  if(!rows.length){
   s.observer?.disconnect();
   root.innerHTML='<div class="empty small">'+(db.items.length?'Нет зикров с таким фильтром':'Здесь пока пусто. Добавь свой первый зикр.')+'</div>';
   return;
  }
  const row=rows[i],backCount=Math.min(2,rows.length-1);
  const scroll=old?.querySelector('.paperText').scrollTop||0;
  const focus=old?.querySelector('.readButton:focus');
  const card=markup(row,kind);
  if(!direction&&s.html===card&&s.size===rows.length&&s.position===i&&root.dataset.kind===kind&&old)return;
  s.html=card;s.size=rows.length;s.position=i;
  root.dataset.kind=kind;
  root.innerHTML=`<div class="fan" data-backs="${backCount}">${card}</div>
   <span class="deckTrack" aria-hidden="true">${rows.map((r,j)=>'<i class="'+(j===i?'here':'')+'" style="--pct:'+Math.min(100,r.count*100/r.target)+'%"></i>').join('')}</span>
   <div class="turns">
    <button aria-label="Предыдущая карточка" data-turn="-1">${icon('left')}</button>
    <button aria-label="Выбрать карточку" class="pageNumber">${icon('grid')}<span aria-live="polite">${i+1} / ${rows.length}</span></button>
    <button aria-label="Следующая карточка" data-turn="1">${icon('right')}</button>
   </div>`;
  const current=root.querySelector('article');
  const track=root.querySelector('.deckTrack');
  root.querySelector('.pageNumber').append(track);

  if(rows.length===1)root.querySelectorAll('[data-turn]').forEach(b=>b.disabled=true);
  if(!direction&&old&&s.last===keyOf(row))current.querySelector('.paperText').scrollTop=scroll;
  s.last=keyOf(row);
  if(focus)(current.querySelector('.readButton:not(:disabled)')||current.querySelector('.paperText')).focus({preventScroll:true});
  const body=current.querySelector('.paperText'),more=current.querySelector('.moreText');
  const pager=current.querySelector('.textPager'),prev=pager.firstElementChild;
  let page=0;
  function paginate(){
   if(!body.clientWidth)return;
   pager.hidden=true;
   body.classList.remove('paged');
   if(body.scrollHeight<=body.clientHeight+1)return;
   body.classList.add('paged');
   pager.hidden=false;
   const width=body.clientWidth;
   const pages=Math.max(1,Math.round((body.scrollWidth+16)/(width+16)));
   if(pages===1){pager.hidden=true;return}
   page=Math.min(pages-1,Math.max(0,page));
   body.scrollLeft=page*(width+16);
   prev.disabled=!page;
   more.disabled=page===pages-1;
   pager.querySelector('span').textContent=(page+1)+' / '+pages;
  }
  more.onclick=()=>{page++;paginate()};
  prev.onclick=()=>{page--;paginate()};
  s.observer?.disconnect();
  s.observer=new ResizeObserver(paginate);
  s.observer.observe(current);
  s.observer.observe(root.closest(".readerPage"));
  paginate();
  const ring=current.querySelector('.countRing');
  if(ring&&old&&!direction&&!reduced.matches){
   const before=old.querySelector('.countRing')?.style.getPropertyValue('--filled');
   if(before&&before!==ring.style.getPropertyValue('--filled'))ring.animate([{'--filled':before},{'--filled':ring.style.getPropertyValue('--filled')}],{duration:280,easing:'ease-out'});
  }
  if(!direction||!old||reduced.matches||!root.offsetWidth||!old.animate)return;
  // Keep the outgoing element's actual scroll position and drag offset.
  old.classList.add('departing');old.inert=true;old.setAttribute('aria-hidden','true');
  old.querySelectorAll('button').forEach(b=>b.disabled=true);
  current.after(old);
  old.querySelector('.paperText').scrollTop=scroll;
  const side=direction>0?-1:1;
  const flight=old.animate([
   {transform:old.style.transform||'translate(0,0)',opacity:1},
   {transform:`translate(${side*72}%,10%) rotate(${side*14}deg)`,opacity:.88,offset:.55},
   {transform:`translate(${side*104}%,44%) rotate(${side*23}deg)`,opacity:0}
  ],{duration:365,easing:'cubic-bezier(.22,.62,.34,1)',fill:'forwards'});
  flight.onfinish=flight.oncancel=()=>old.remove();
  current.animate([{transform:'translateY(17px) scale(.96) rotate(2deg)'},{transform:'none'}],{duration:310,easing:'ease-out'});
 }
 function go(s,index,direction){
  if(!s.rows.length)return;
  const next=(index+s.rows.length)%s.rows.length;
  if(next===s.i)return;
  const sign=direction||Math.sign(next-s.i);
  const active=s.root.querySelector('.turns button:focus');
  s.i=next;paint(s,sign);
  if(active)s.root.querySelectorAll('.turns button')[Array.from(active.parentElement.children).indexOf(active)]?.focus({preventScroll:true});
 }
 function bind(root){
  const s={root,rows:[],i:0};
  states.set(root,s);
  const turn=d=>go(s,s.i+d,d);
  root.addEventListener('click',e=>{
   const b=e.target.closest('button');
   if(!b||b.disabled)return;
   if(b.dataset.turn)turn(Number(b.dataset.turn));
   if(b.matches('.pageNumber'))pick(s);
   if(b.classList.contains('resumeDeck'))resume(root);
  });
  root.addEventListener('keydown',e=>{
   if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();turn(e.key==='ArrowRight'?1:-1)}
  });
  let drag;
  function cancel(){
   if(drag)drag.card.style.transform='';
   drag=null;
  }
  root.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||e.target.closest('button'))return;
   const card=e.target.closest('article');
   if(card&&s.rows.length>1)drag={card,x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  root.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!drag.horizontal){
    if(Math.max(Math.abs(dx),Math.abs(dy))<9)return;
    if(Math.abs(dx)<Math.abs(dy)*1.3)return cancel();
    drag.horizontal=true;root.setPointerCapture(e.pointerId);
   }
   if(!reduced.matches)drag.card.style.transform=`translate(${dx}px,${Math.abs(dx)*.08}px) rotate(${dx*.035}deg)`;
  });
  root.addEventListener('pointerup',e=>{
   if(drag?.id!==e.pointerId)return;
   const dx=e.clientX-drag.x;
   if(!drag.horizontal||Math.abs(dx)<Math.min(68,root.clientWidth*.17))return cancel();
   drag=null;turn(dx<0?1:-1);
  });
  root.addEventListener('pointercancel',cancel);
  root.addEventListener('lostpointercapture',e=>{if(e.target===root&&e.pointerId===drag?.id)cancel()});
  return s;
 }
 function render(root,rows,kind,key,round=1){
  const s=states.get(root)||bind(root);
  const prev=s.rows[s.i],same=s.kind===kind&&s.key===key;
  const at=same&&prev?rows.findIndex(r=>keyOf(r)===keyOf(prev)):-1;
  const completed=same&&prev&&!done(prev)&&(round!==s.round||at<0||done(rows[at]));
  let i=at<0?firstOpen(rows):at;
  if(completed){
   i=firstOpen(rows);
   if(kind!=='zikr'){
    const next=rows.findIndex((r,n)=>n>at&&!done(r));
    if(next>=0)i=next;
    if(rows.every(done)){i=Math.max(0,at);toast('Все азкары прочитаны')}
   }
  }
  Object.assign(s,{rows,kind,key,i,round});
  paint(s,completed?(s.i%2?1:-1):0);
 }
 function resume(root){const s=states.get(root);if(s)go(s,firstOpen(s.rows))}
 function selectLast(root){const s=states.get(root);if(s)go(s,s.rows.length-1)}
 function showStats(){
  $('page-adhkar').classList.add('showTotals');
  if($('statsExpandButton').getAttribute('aria-expanded')!=='true')$('statsExpandButton').click();
 }
 $('readStats').onclick=()=>{
  if($('page-adhkar').classList.contains('showTotals'))$('statsExpandButton').click();
  else showStats();
 };
 return {render,resume,selectLast,showStats};
})();
