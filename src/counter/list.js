function renderZikrList(key){
 const round=currentZikrRound(key),active=currentZikr(round,key),filter=$('filter').value;
 const rows=[];
 for(const item of db.items){
  const {id,name,target,arabic,translation}=item;
  const total=getCount(item,key),count=getRoundCount(item,round,total);
  if(filter==='active'&&count>=target||filter==='done'&&count<target)continue;
  rows.push({id,name,target,arabic,translation,round,total,count,current:active?.id===id});
 }
 $('zikrRound').textContent='◉ Круг '+round;
 readingDeck.render($('zikrList'),rows,'zikr',key+'/'+filter,round);
}
