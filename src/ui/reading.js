function toast(s){$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1900)}
function scrollReadingItemIntoView(element){
 if(!element)return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(!element.isConnected||!element.getClientRects().length)return;
  const rect=element.getBoundingClientRect();
  const viewportHeight=window.visualViewport?.height||window.innerHeight||document.documentElement.clientHeight;
  const safeTop=18,safeBottom=96;
  const available=Math.max(160,viewportHeight-safeTop-safeBottom);
  const targetTop=rect.height>available
   ? (window.scrollY||document.documentElement.scrollTop)+rect.top-safeTop
   : (window.scrollY||document.documentElement.scrollTop)+rect.top-(available-rect.height)/2-safeTop;
  window.scrollTo({top:Math.max(0,targetTop),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }));
}
function scrollToNextZikr(){
 const next=document.querySelector('.zikrCard.is-current');
 if(next)scrollReadingItemIntoView(next);
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
