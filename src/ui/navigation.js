const pageScrollPositions=new Map();
const navTabs=Array.from(document.querySelectorAll('.bottomTabs [data-page]'));
const navEntries=new Map(navTabs.map((tab,index)=>[tab.dataset.page,{tab,index,panel:$('page-'+tab.dataset.page)}]));
let navScrollFrame=0;

function schedulePageScroll(page,y){
 if(navScrollFrame)cancelAnimationFrame(navScrollFrame);
 navScrollFrame=requestAnimationFrame(()=>{
  navScrollFrame=0;
  if(currentPage===page)window.scrollTo({top:y,left:0,behavior:'auto'});
 });
}
function navigate(page){
 const next=navEntries.get(page);
 if(!next?.panel)return;
 if(window.__mzpRuntimeSettings?.sections?.[page]===false&&page!=='settings'){
  toast('Этот раздел временно отключён');return;
 }
 if(currentPage==='settings')settingsScreens.close();
 if(page===currentPage){schedulePageScroll(page,0);return;}
 const previous=navEntries.get(currentPage);
 document.documentElement.dataset.navDirection=previous&&next.index<previous.index?'back':'forward';
 if(page!=='adhkar'){
  $('page-adhkar').classList.remove('showTotals');
  const statsButton=$('statsExpandButton'),statsPanel=$('statsExpandPanel');
  if(statsButton&&statsPanel){
   statsButton.setAttribute('aria-expanded','false');
   statsButton.setAttribute('aria-label','Раскрыть статистику за всё время');
   statsPanel.classList.remove('open');
   statsPanel.setAttribute('aria-hidden','true');
  }
 }
 if(!navScrollFrame)pageScrollPositions.set(currentPage,window.scrollY||document.documentElement.scrollTop||0);
 currentPage=page;
 document.documentElement.dataset.currentPage=page;
 previous?.tab.classList.remove('active');
 previous?.tab.removeAttribute('aria-current');
 previous?.panel?.classList.remove('active');
 next.tab.classList.add('active');
 next.tab.setAttribute('aria-current','page');
 next.panel.classList.add('active');
 schedulePageScroll(page,['home','adhkar','settings'].includes(page)?0:pageScrollPositions.get(page)||0);
 if(page==='dashboard')dailyView.refresh();
 if(page==='settings'){settingsScreens.refresh();if(!PUSH_PROJECT_URL)refreshAdminPanelAccess()}
 if(appServices()&&navigator.onLine&&['adhkar','home','dashboard'].includes(page))loadPublicAdCampaigns();
 syncPrayerClock();
 if((page==='adhkar'||page==='dashboard')&&!document.hidden)loadCommunityStats();
}
navTabs.forEach(tab=>tab.addEventListener('click',()=>navigate(tab.dataset.page)));

// Горизонтальные свайпы для основных экранов и административной панели.
(function initSwipeNavigation(){
 let startX=0,startY=0,startTarget=null,startAt=0,multi=false;
 const threshold=64,ratio=1.35;
 const ignored='input,textarea,select,button,a,[role="button"],[contenteditable="true"],.tapCircle,.readingDeck,.bottom,.drawer,.appModal';
 function adminSwipe(direction){
  const card=$('adminPanelCard');
  if(!card?.classList.contains('adminFullscreen'))return false;
  const views=Array.from($('adminModuleNav')?.querySelectorAll('[data-admin-view]')||[]).filter(b=>!b.hidden);
  if(adminCurrentView==='home'){
   if(direction<0&&views.length){openAdminView(views[0].dataset.adminView);return true}
   if(direction>0){closeAdminFullscreen();return true}
   return false;
  }
  if(direction>0){openAdminView('home');return true}
  const index=views.findIndex(b=>b.dataset.adminView===adminCurrentView),next=views[index+1];
  if(next){openAdminView(next.dataset.adminView);return true}
  return false;
 }
 function pageSwipe(direction){
  const tabs=navTabs.filter(b=>!b.hidden&&getComputedStyle(b).display!=='none');
  const index=tabs.findIndex(b=>b.dataset.page===currentPage),next=tabs[index+(direction<0?1:-1)];
  if(next){navigate(next.dataset.page);return true}
  return false;
 }
 document.addEventListener('touchstart',event=>{
  if(event.touches.length!==1){multi=true;return}
  multi=false;const t=event.touches[0];startX=t.clientX;startY=t.clientY;startTarget=event.target;startAt=Date.now();
 },{passive:true});
 document.addEventListener('touchend',event=>{
  if(multi||!startTarget||event.changedTouches.length!==1){startTarget=null;return}
  const t=event.changedTouches[0],dx=t.clientX-startX,dy=t.clientY-startY,target=startTarget;startTarget=null;
  if(Math.abs(dx)<threshold||Math.abs(dx)<Math.abs(dy)*ratio||Date.now()-startAt>900)return;
  if(target.closest?.(ignored)||target.closest?.('.drawerBackdrop'))return;
  const direction=dx<0?-1:1;
  if(adminSwipe(direction))return;
  if(currentPage==='settings'&&$('page-settings').classList.contains('inSection')){if(direction>0)settingsScreens.close();return}
  pageSwipe(direction);
 },{passive:true});
 document.addEventListener('touchcancel',()=>{startTarget=null;multi=false},{passive:true});
})();
