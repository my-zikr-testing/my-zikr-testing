// Measure the visible screen on mobile, excluding the fixed tab bar and keyboard.
function expansionViewport(){
 const viewport=window.visualViewport;
 const top=viewport?.offsetTop||0;
 let bottom=top+(viewport?.height||innerHeight);
 const tabs=document.querySelector('.bottomTabs');
 if(tabs?.getClientRects().length&&getComputedStyle(tabs).position==='fixed'){
  bottom=Math.min(bottom,tabs.getBoundingClientRect().top);
 }
 return {top:top+12,bottom:bottom-12};
}

// Wait for native details layout (including another group closing) before measuring.
let expansionFrame,expandedBlock;
const expansionSpace=document.createElement('div');
expansionSpace.setAttribute('aria-hidden','true');
function clearExpansionSpace(block){
 if(block&&(!expandedBlock||!block.contains(expandedBlock)))return;
 expansionSpace.remove();
 expandedBlock=null;
}
document.addEventListener('toggle',event=>{
 if(event.target.matches('details:not([open])'))clearExpansionSpace(event.target);
},true);

function centerExpansion(element,end=element){
 cancelAnimationFrame(expansionFrame);
 expansionFrame=requestAnimationFrame(()=>{
  if(!element.getClientRects().length||!end.getClientRects().length)return;
  if(element.matches('details:not([open]),[aria-expanded=false]'))return;
  clearExpansionSpace();
  const admin=element.closest('.adminFullscreen > .mzpSettingsBody');
  const {top,bottom}=admin?admin.getBoundingClientRect():expansionViewport();
  const start=element.getBoundingClientRect();
  const finish=end.getBoundingClientRect();
  const first=Math.min(start.top,finish.top);
  const height=Math.max(start.bottom,finish.bottom)-first;
  const available=bottom-top;
  if(available<=0)return;
  // Long lists start at the top so the title and first items remain reachable.
  const inset=Math.max(admin?12:0,(available-height)/2);
  const delta=first-top-inset;
  // Only extend the page when its natural end prevents centering the last list.
  if(!admin&&delta>0){
   const root=document.scrollingElement;
   const missing=Math.ceil(root.scrollTop+delta+root.clientHeight-root.scrollHeight);
   if(missing>0){
    expandedBlock=element;
    expansionSpace.style.height=missing+'px';
    document.body.append(expansionSpace);
   }
  }
  if(Math.abs(delta)>1)(admin||window).scrollBy({top:delta,behavior:preferredScroll()});
 });
}

// Summary activation includes keyboard input. Ignore groups rendered open by
// default (e.g. admin catalog refresh) and the separate full-screen admin view.
document.addEventListener('click',event=>{
 const details=event.target.closest('summary')?.parentElement;
 if(details?.matches('details:not([open]):not(#adminPanelCard)'))centerExpansion(details);
},true);
