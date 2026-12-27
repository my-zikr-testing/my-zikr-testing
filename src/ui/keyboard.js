/* iOS keyboard-aware support form layout; independent from update lifecycle. */
(function(){
 const form=document.getElementById('supportForm');
 const message=document.getElementById('supportMessage');
 if(!form||!message)return;
 const viewport=window.visualViewport;
 let blurTimer=null;
 const updateHeight=()=>{
  const height=viewport?.height||window.innerHeight;
  document.documentElement.style.setProperty('--mzp-visual-height',height+'px');
 };
 const setKeyboardState=()=>{
  updateHeight();
  const active=document.activeElement;
  const editing=form.contains(active)&&/^(TEXTAREA|INPUT|SELECT)$/.test(active?.tagName||'');
  const keyboardVisible=!!(viewport&&window.innerHeight-viewport.height>120);
  document.body.classList.toggle('support-keyboard-open',editing&&keyboardVisible);
  if(editing&&keyboardVisible){
   requestAnimationFrame(()=>active.scrollIntoView({block:'nearest',behavior:preferredScroll()}));
  }
 };
 form.addEventListener('focusin',()=>{clearTimeout(blurTimer);setTimeout(setKeyboardState,80)});
 form.addEventListener('focusout',()=>{clearTimeout(blurTimer);blurTimer=setTimeout(setKeyboardState,180)});
 viewport?.addEventListener('resize',setKeyboardState);
 viewport?.addEventListener('scroll',setKeyboardState);
 window.addEventListener('orientationchange',()=>setTimeout(setKeyboardState,250));
})();
