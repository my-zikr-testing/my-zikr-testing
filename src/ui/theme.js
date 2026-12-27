function syncThemeChoices(){document.querySelectorAll('input[name="mzpThemeChoice"]').forEach(input=>{input.checked=input.value===(db.theme||'system')})}document.querySelectorAll('input[name="mzpThemeChoice"]').forEach(input=>input.addEventListener('change',()=>{if(!input.checked)return;db.theme=input.value;applyTheme();syncThemeToggle();persist(false)}));function applyTheme(){let t=db.theme||'system',dark=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=dark?'dark':'light';let meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',dark?'#18263c':'#ffffff')}applyTheme();
function syncThemeToggle(){let dark=document.documentElement.dataset.theme==='dark';let input=$('themeQuickToggle');if(input){input.checked=dark;input.setAttribute('aria-label',dark?'Включить светлую тему':'Включить тёмную тему');input.title=dark?'Светлая тема':'Тёмная тема'}syncThemeChoices()}
$('themeQuickToggle').addEventListener('click',()=>{let dark=document.documentElement.dataset.theme==='dark';db.theme=dark?'light':'dark';applyTheme();syncThemeToggle();persist(false)});
syncThemeToggle();

(()=>{
 const colors=[
  ['Синий','#205ed7'],['Фиолетовый','#7845c7'],['Бирюзовый','#00796d'],
  ['Розовый','#b72862'],['Янтарный','#a65206'],['Индиго','#4646bd']
 ];
 const palette=$('palette'),root=document.documentElement;
 const key='azkar_accent';
 function apply(hex){
  root.style.setProperty('--primary',hex);
  root.dataset.accent=hex;
  for(const b of palette.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.value===hex));
 }
 for(const [name,hex] of colors){
  const b=document.createElement('button');
  b.type='button';b.value=hex;b.style.backgroundColor=hex;b.setAttribute('aria-label',name);
  b.onclick=()=>{apply(hex);profileStore.setItem(key,hex)};
  palette.append(b);
 }
 const saved=profileStore.getItem(key);
 apply(colors.some(c=>c[1]===saved)?saved:colors[0][1]);
})();

(()=>{
 const root=document.documentElement;
 const font=$('interfaceFont'),size=$('interfaceSize'),contrast=$('interfaceContrast');
 for(const select of [font,size]){
  const saved=profileStore.getItem(select.id);
  if([...select.options].some(option=>option.value===saved))select.value=saved;
 }
 contrast.checked=profileStore.getItem(contrast.id)==='true';
 function apply(){
  root.dataset.font=font.value;
  root.style.setProperty('--text-scale',String(Number(size.value)/100));
  root.toggleAttribute('data-high-contrast',contrast.checked);
 }
 $('textPreferences').addEventListener('change',({target})=>{
  apply();
  profileStore.setItem(target.id,target===contrast?String(contrast.checked):target.value);
 });
 apply();
})();
