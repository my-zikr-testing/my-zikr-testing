let activeAdhkarTab='morning';
db.adhkarCounts=db.adhkarCounts||{};
function getAdhkarCount(item,key=communityDateKey()){return Number(db.adhkarCounts[key]?.[item.id]||0)}
function setAdhkarCount(id,value){let k=communityDateKey(),items=BUILTIN_ADHKAR[activeAdhkarTab],wasComplete=items.every(x=>getAdhkarCount(x,k)>=x.target);db.adhkarCounts[k]=db.adhkarCounts[k]||{};let item=items.find(x=>x.id===id);if(!item)return;let old=Number(db.adhkarCounts[k][id]||0),next=Math.max(0,Number(value)||0),added=Math.max(0,next-old);db.adhkarCounts[k][id]=next;if(added>0)recordCommunityActivity('azkar_repeat',added);if(old<item.target&&next>=item.target)recordCommunityActivity('azkar_complete',1);let isComplete=items.every(x=>getAdhkarCount(x,k)>=x.target);if(!wasComplete&&isComplete){playAppSound('azkarComplete');playAppVibration('azkarComplete')};persist()}
function changeAdhkar(id,delta){
 const item=BUILTIN_ADHKAR[activeAdhkarTab]?.find(x=>x.id===id);
 if(!item||Number(delta)<=0)return;
 setAdhkarCount(id,Math.min(item.target,getAdhkarCount(item)+Number(delta)));
}
function setAdhkarTab(tab){
 activeAdhkarTab=tab;
 renderAdhkar();
}
function renderAdhkar(key=communityDateKey()){
 const rows=BUILTIN_ADHKAR[activeAdhkarTab].map(item=>({...item,count:getAdhkarCount(item,key)}));
 for(const item of db.items.filter(x=>x.group===activeAdhkarTab)){
  rows.push({...item,title:item.name,count:getCount(item,key),custom:true});
 }
 const done=rows.filter(x=>x.count>=x.target).length;
 for(const tab of ['morning','evening']){
  const active=tab===activeAdhkarTab;
  $(tab+'Tab').classList.toggle('active',active);
  $(tab+'Tab').setAttribute('aria-pressed',String(active));
 }
 $('adhkarHeading').textContent=activeAdhkarTab==='morning'?'Утренние азкары':'Вечерние азкары';
 $('adhkarProgress').textContent=done+' / '+rows.length+' прочитано';
 readingDeck.render($('adhkarItems'),rows,activeAdhkarTab,key);
}
