function toast(s){$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1900)}
function scrollReadingItemIntoView(element){
 if(!element)return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(!element.isConnected||!element.getClientRects().length)return;
  const rect=element.getBoundingClientRect();
  const targetTop=window.scrollY+rect.top-12;
  window.scrollTo({top:Math.max(0,targetTop),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }));
}
function scrollToNextZikr(){
 const next=document.querySelector('.zikrCard.is-current');
 if(next)scrollReadingItemIntoView(next);
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
