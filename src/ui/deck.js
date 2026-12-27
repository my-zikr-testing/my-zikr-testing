// Swipe Deck adapted from DesignBookmark. Only the original buttons record progress.
const readingDeck=(()=>{
 const decks=new WeakMap();
 function bind(root){
  const nav=document.createElement('div');
  nav.className='deckNav';
  nav.innerHTML='<button aria-label="Предыдущая карточка">'+dailyView.icon('left')+'</button>'+
   '<label>'+dailyView.icon('grid')+'<span aria-live="polite"></span><select aria-label="Выбрать карточку"></select></label>'+
   '<button aria-label="Следующая карточка">'+dailyView.icon('right')+'</button>';
  if(root.id==='adhkarItems')root.previousElementSibling.append(nav);
  else root.before(nav);
  const position=nav.querySelector('span'),picker=nav.querySelector('select');
  const state={cards:[],index:0,show,refresh};
  let drag,flight;
  function show(index,direction=0){
   const {cards}=state;
   if(!cards.length)return;
   index=(index+cards.length)%cards.length;
   const old=cards[state.index],next=cards[index];
   const motion=preferredScroll()==='smooth';
   const shift=direction>0?-1:1;
   const transform=old?.style.transform;
   const moveFocus=old?.contains(document.activeElement);
   flight?.cancel();
   drag=null;
   root.style.removeProperty('--lift');
   for(const el of cards){
    el.style.removeProperty('transform');
    el.classList.remove('peeking','leaving');
    el.hidden=el!==next;
    el.inert=el!==next;
   }
   state.index=index;
   picker.selectedIndex=index;
   const label=(index+1)+' / '+cards.length;
   if(position.textContent!==label)position.textContent=label;
   if(!direction||old===next)return;
   if(moveFocus)picker.focus({preventScroll:true});
   if(motion&&old.isConnected&&root.offsetWidth){
    old.hidden=false;old.classList.add('leaving');
    flight=old.animate([{transform:transform||'none'},{transform:'translateX('+shift*125+'%) rotate('+shift*14+'deg)',opacity:0}],
     {duration:280,easing:'cubic-bezier(.27,.63,.36,1)'});
    flight.onfinish=()=>{old.hidden=true;old.classList.remove('leaving');flight=null};
    next.animate([{transform:'translateY(10px) scale(.96)'},{transform:'none'}],{duration:280,easing:'cubic-bezier(.2,.8,.25,1.14)'});
   }
   // Start the next passage at its heading even after reading a very long card.
   const top=nav.getBoundingClientRect().top-8;
   const tabs=document.querySelector('.bottomTabs');
   const edge=getComputedStyle(tabs).position==='fixed'?tabs.getBoundingClientRect().top:innerHeight;
   const overflow=root.getBoundingClientRect().bottom+12-edge;
   if(top<0||overflow>0)window.scrollBy({top:Math.min(top,Math.max(0,overflow)),behavior:'instant'});
  }
  function refresh(rows,group){
   const prev=state.rows?.[state.index];
   const selected=state.group===group&&prev?rows.findIndex(x=>x.id===prev.id&&x.custom===prev.custom):-1;
   state.group=group;state.rows=rows;
   state.cards=Array.from(root.children).filter(el=>el.matches('article'));
   nav.hidden=rows.length<2;
   root.classList.toggle('stacked',rows.length>1);
   if(!rows.length){state.index=0;drag=null;flight?.cancel();return}
   const names=rows.map((row,i)=>(i+1)+'. '+(row.title||row.name)+(row.count>=row.target?' ✓':''));
   if(!state.names||names.length!==state.names.length||names.some((name,i)=>name!==state.names[i])){
    picker.replaceChildren(...names.map((name,i)=>new Option(name,String(i))));
    state.names=names;
   }
   const first=rows.findIndex(x=>x.current||x.count<x.target);
   show(selected>=0?selected:Math.max(0,first));
  }
  const turn=dir=>show(state.index+dir,dir);
  nav.firstElementChild.onclick=()=>turn(-1);
  nav.lastElementChild.onclick=()=>turn(1);
  picker.onchange=()=>show(picker.selectedIndex,Math.sign(picker.selectedIndex-state.index));
  function keyboard(e){
   if(e.target===picker||e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();turn(e.key==='ArrowRight'?1:-1);
  }
  nav.onkeydown=root.onkeydown=keyboard;
  root.onpointerdown=e=>{
   const card=e.target.closest('article');
   if(!e.isPrimary||e.button!==0||!card||card!==state.cards[state.index]||state.cards.length<2||e.target.closest('button,a,input'))return;
   const r=card.getBoundingClientRect();
   drag={card,id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,time:e.timeStamp,speed:0,tilt:e.clientY<r.top+r.height/2?1:-1};
  };
  root.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!drag.active){
    if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
    if(Math.abs(dx)<Math.abs(dy)*1.25){drag=null;return}
    drag.active=true;root.setPointerCapture(e.pointerId);
   }
   drag.speed=.5*drag.speed+.5*(e.clientX-drag.last)/Math.max(1,e.timeStamp-drag.time);
   drag.last=e.clientX;drag.time=e.timeStamp;
   if(preferredScroll()==='instant')return;
   const {index,cards}=state;
   const peek=cards[(index+(dx<0?1:-1)+cards.length)%cards.length];
   if(peek!==drag.peek){
    if(drag.peek){drag.peek.hidden=true;drag.peek.classList.remove('peeking')}
    drag.peek=peek;peek.classList.add('peeking');peek.hidden=false;
   }
   root.style.setProperty('--lift',Math.min(1,Math.abs(dx)/110));
   drag.card.style.transform='translate('+dx+'px,'+Math.max(-24,Math.min(24,dy*.4))+'px) rotate('+dx*.045*drag.tilt+'deg)';
  };
  function release(e){
   if(drag?.id!==e.pointerId)return;
   const {card,x,speed,time,active}=drag,dx=e.clientX-x;
   drag=null;
   if(!active)return;
   const fast=Math.abs(dx)>30&&e.timeStamp-time<85&&speed*Math.sign(dx)>.7;
   if(e.type==='pointerup'&&(Math.abs(dx)>Math.min(110,root.clientWidth*.23)||fast))return turn(dx<0?1:-1);
   const from=card.style.transform;
   show(state.index);
   if(from)card.animate([{transform:from},{transform:'none'}],{duration:340,easing:'cubic-bezier(.22,1.5,.4,1)'});
  }
  root.onpointerup=root.onpointercancel=release;
  // Touch starts with implicit capture on the text. Its loss bubbles when the deck takes over.
  root.onlostpointercapture=e=>{if(e.target===root)release(e)};
  decks.set(root,state);
  return state;
 }
 function render(root,rows,group){
  const deck=decks.get(root)||bind(root);
  renderCards(root,rows.length?rows:[{draw:emptyZikrList}]);
  deck.refresh(rows,group);
 }
 function reveal(card){
  const deck=decks.get(card.parentElement);
  if(!deck)return;
  const index=deck.cards.indexOf(card);
  if(index>=0)deck.show(index,Math.sign(index-deck.index));
 }
 return {render,reveal};
})();
