function syncThemeChoices(){document.querySelectorAll('input[name="mzpThemeChoice"]').forEach(input=>{input.checked=input.value===(db.theme||'system')})}document.querySelectorAll('input[name="mzpThemeChoice"]').forEach(input=>input.addEventListener('change',()=>{if(!input.checked)return;db.theme=input.value;applyTheme();persist(false)}));function applyTheme(){let t=db.theme||'system',dark=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=dark?'dark':'light';let meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',dark?'#18263c':'#ffffff');syncThemeToggle()}applyTheme();
function syncThemeToggle(){
 $('themeQuickToggle').setAttribute('aria-pressed',String(document.documentElement.dataset.theme==='light'));
 syncThemeChoices();
}
(()=>{
 const button=$('themeQuickToggle');
 let start,swipe;
 button.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  start=e.clientX;swipe=null;
  button.setPointerCapture(e.pointerId);
 };
 button.onpointerup=e=>{
  if(!e.isPrimary||start==null)return;
  const dx=e.clientX-start;
  if(Math.abs(dx)>8)swipe=dx>0?'light':'dark';
  start=null;
 };
 button.onpointercancel=()=>{start=null;swipe=null};
 button.onclick=e=>{
  db.theme=(e.detail&&swipe)||(document.documentElement.dataset.theme==='dark'?'light':'dark');
  swipe=null;
  applyTheme();persist(false);
 };
})();

function preferredScroll(){
 return document.documentElement.hasAttribute('data-static')||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
}
(()=>{
 const root=document.documentElement;
 const colors=[
  ['Синий','#205ed7','#2874f4'],['Бирюзовый','#00796d','#08b99e'],['Голубой','#08769c','#35bad6'],
  ['Жёлтый','#896100','#f5bd20'],['Оранжевый','#a65206','#fa892d'],['Розовый','#b72862','#f1437a'],
  ['Фиолетовый','#7845c7','#9954eb'],['Коралловый','#bd443d','#ff8773']
 ];
 const saved=profileStore.getItem('azkar_accent');
 if(saved==='#4646bd')colors.push(['Индиго',saved,saved]);
 function accent([name,hex]){
  root.style.setProperty('--primary',hex);
  root.dataset.accent=hex;
  $('accentName').textContent=name;
  for(const b of $('palette').children)b.setAttribute('aria-pressed',String(b.value===hex));
 }
 for(const color of colors){
  const [name,hex,paint]=color,b=document.createElement('button');
  b.type='button';b.value=hex;b.style.setProperty('--paint',paint);b.setAttribute('aria-label',name);
  b.onclick=()=>{accent(color);profileStore.setItem('azkar_accent',hex)};
  $('palette').append(b);
 }
 accent(colors.find(c=>c[1]===saved)||colors[0]);

 const font=$('interfaceFont'),list=$('fontList');
 const fonts={inter:'Inter',manrope:'Manrope',nunito:'Nunito',lora:'Lora',rubik:'Rubik',system:'Системный',serif:'С засечками'};
 function choose(id){
  root.dataset.font=id;
  font.firstElementChild.textContent=fonts[id];
  for(const row of list.children)row.setAttribute('aria-pressed',String(row.value===id));
 }
 for(const [id,title] of Object.entries(fonts)){
  const row=document.createElement('button');
  row.type='button';row.value=id;row.dataset.font=id;
  row.textContent=title;
  row.onclick=()=>{choose(id);expand(false);font.focus({preventScroll:true});profileStore.setItem(font.id,id)};
  list.append(row);
 }
 const stored=profileStore.getItem(font.id);
 choose(Object.hasOwn(fonts,stored)?stored:'inter');
 // The top layer keeps the menu above clipped settings cards without moving them.
 const popover=typeof list.showPopover==='function';
 if(popover)list.popover='manual';
 function position(){
  const anchor=font.getBoundingClientRect();
  const {top,bottom}=expansionViewport();
  const below=bottom-anchor.bottom,above=anchor.top-top;
  const up=below<196&&above>below;
  list.style.maxHeight=Math.min(196,innerHeight*.32,Math.max(up?above:below,96))+'px';
  list.style.left=Math.max(8,anchor.right-list.offsetWidth)+'px';
  list.style.top=(up?anchor.top-list.offsetHeight-6:anchor.bottom+6)+'px';
 }
 function expand(open){
  font.setAttribute('aria-expanded',String(open));
  if(!open)clearExpansionSpace(font);
  if(!open&&popover)list.hidePopover();
  list.hidden=!open;
  if(open){
   if(popover)list.showPopover();
   position();
   centerExpansion(font,list);
   const selected=list.querySelector('[aria-pressed=true]');
   list.scrollTop=selected.offsetTop-(list.clientHeight-selected.offsetHeight)/2;
  }
 }
 font.onclick=()=>expand(list.hidden);
 function dismiss(event){
  if(!list.hidden&&!font.contains(event.target)&&!list.contains(event.target))expand(false);
 }
 document.addEventListener('click',dismiss);
 document.addEventListener('focusin',dismiss);
 window.addEventListener('scroll',()=>{
  if(list.hidden)return;
  const {top,bottom}=expansionViewport(),anchor=font.getBoundingClientRect();
  if(anchor.bottom<top||anchor.top>bottom)expand(false);
  else position();
 },{passive:true});
 window.addEventListener('resize',()=>{if(!list.hidden)position()});
 font.closest('.lookCard').addEventListener('keydown',event=>{
  if(event.key!=='Escape'||list.hidden)return;
  event.stopPropagation();
  expand(false);
  font.focus({preventScroll:true});
 });
 $('appearanceSettings').addEventListener('toggle',event=>{
  if(!event.target.open)expand(false);
 });

 function update(input){
  if(input.type==='range'){
   const index=(input.value-input.min)/input.step;
   input.style.setProperty('--fill',100*(input.value-input.min)/(input.max-input.min)+'%');
   if(input.id==='interfaceSize'){
    root.style.setProperty('--text-scale',String(input.value/100));
    input.setAttribute('aria-valuetext',input.value+'%');
   }else{
    const ticks=input.nextElementSibling.children;
    for(const tick of ticks)tick.classList.toggle('chosen',tick===ticks[index]);
    if(input.id==='interfaceDensity'){
     root.dataset.density=input.value;
     input.setAttribute('aria-valuetext',ticks[index].textContent);
    }else root.style.setProperty('--corner',input.value+'px');
   }
  }else if(input.id==='interfaceMotion')root.toggleAttribute('data-static',!input.checked);
  else root.toggleAttribute('data-high-contrast',input.checked);
 }
 for(const input of $('appearanceBody').querySelectorAll('input[id]')){
  const stored=profileStore.getItem(input.id);
  if(stored!==null){
   if(input.type==='checkbox')input.checked=stored==='true';
   else input.value=stored;
  }
  update(input);
  input.oninput=()=>update(input);
  input.onchange=()=>profileStore.setItem(input.id,input.type==='checkbox'?String(input.checked):input.value);
 }
})();
