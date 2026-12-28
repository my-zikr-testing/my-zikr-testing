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
function stopExpansionScroll(){
 cancelAnimationFrame(expansionFrame);
}
for(const type of ['pointerdown','wheel','touchstart','keydown']){
 document.addEventListener(type,stopExpansionScroll,{capture:true,passive:true});
}

function clearExpansionSpace(block){
 if(block&&(!expandedBlock||!block.contains(expandedBlock)))return;
 stopExpansionScroll();
 expandedBlock=null;
 // Ease the page boundary back with the closing list, even at maximum scroll.
 if(block&&expansionSpace.isConnected&&preferredScroll()==='smooth'){
  expansionSpace.style.transition='height 240ms ease-in-out';
  expansionSpace.style.height='0px';
 }else expansionSpace.remove();
}
expansionSpace.addEventListener('transitionend',()=>{
 if(!expandedBlock)expansionSpace.remove();
});
document.addEventListener('toggle',event=>{
 if(event.target.matches('details:not([open])'))clearExpansionSpace(event.target);
},true);

function centerExpansion(element,end=element){
 stopExpansionScroll();
 let started,origin;
 const admin=element.closest('.adminFullscreen > .mzpSettingsBody');
 const root=admin||document.scrollingElement;
 function frame(now){
  if(!element.getClientRects().length||!end.getClientRects().length)return;
  if(element.matches('details:not([open]),[aria-expanded=false]'))return;
  const {top,bottom}=admin?admin.getBoundingClientRect():expansionViewport();
  const start=element.getBoundingClientRect();
  const finish=end.getBoundingClientRect();
  const first=Math.min(start.top,finish.top);
  const height=Math.max(start.bottom,finish.bottom)-first;
  const available=bottom-top;
  if(available<=0)return;
  // Recalculate while details unfolds. Keep the beginning of tall lists visible.
  const inset=Math.max(admin?12:0,(available-height)/2);
  const target=Math.max(0,root.scrollTop+first-top-inset);
  if(started===undefined){
   started=now;
   origin=root.scrollTop;
   expandedBlock=element;
   expansionSpace.style.transition='none';
  }
  const progress=preferredScroll()==='instant'?1:Math.min(1,(now-started)/300);
  const position=origin+(target-origin)*(1-Math.cos(Math.PI*progress))/2;
  if(!admin){
   // Keep enough room for the current frame when moving away from the page end.
   const naturalEnd=root.scrollHeight-expansionSpace.offsetHeight-root.clientHeight;
   const missing=Math.ceil(position-naturalEnd);
   if(missing>0){
    expansionSpace.style.height=missing+'px';
    if(!expansionSpace.isConnected)document.body.append(expansionSpace);
   }else if(expansionSpace.isConnected)expansionSpace.remove();
  }
  root.scrollTop=position;
  if(progress<1)expansionFrame=requestAnimationFrame(frame);
 }
 expansionFrame=requestAnimationFrame(frame);
}

// Summary activation includes keyboard input. Ignore groups rendered open by
// default (e.g. admin catalog refresh) and the separate full-screen admin view.
document.addEventListener('click',event=>{
 const details=event.target.closest('summary')?.parentElement;
 if(details?.matches('details:not([open]):not(#adminPanelCard)'))centerExpansion(details);
},true);
