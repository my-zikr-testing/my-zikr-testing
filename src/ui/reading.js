function toast(s){$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1900)}
function scrollReadingItemIntoView(element){
 if(!element)return;
 readingDeck.reveal(element);
}
function scrollToNextZikr(){
 const next=document.querySelector('.zikrCard.is-current');
 if(next)scrollReadingItemIntoView(next);
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
