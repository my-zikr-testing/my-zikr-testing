function syncDailyHistory(k=periodKey(),added=0){
 db.history=db.history||{};
 const total=db.items.reduce((sum,item)=>sum+(Number(item.counts?.[k])||0),0);
 db.history[k]=Math.max((Number(db.history[k])||0)+added,total);
}
function previousPeriodKey(k=periodKey()){let [year,month,day]=k.split('-').map(Number);return new Date(Date.UTC(year,month-1,day-1)).toISOString().slice(0,10)}
function addToHistory(n,k){syncDailyHistory(k,n);if(n>0&&db.lastActive!==k){let yesterday=previousPeriodKey(k);db.streak=db.lastActive===yesterday?(db.streak||0)+1:1;db.lastActive=k}}
function currentZikr(round=currentZikrRound(),key=periodKey()){return db.items.find(z=>getCount(z,key)<round*Math.max(1,Number(z.target)||1))||null}
function changeCount(id,n,fromCollection=false){let x=db.items.find(z=>String(z.id)===String(id));if(!x)return;let amount=Number(n)||0;if(amount<=0)return;let round=currentZikrRound(),limit=round*Math.max(1,Number(x.target)||1);if(fromCollection){
 if(x.group!==activeAdhkarTab||!['morning','evening'].includes(x.group))return;
 round=1;
 limit=Number(x.target);
 if(getCount(x)>=limit)return;
}else if(currentZikr(round)?.id!==x.id){toast("Сначала заверши предыдущий зикр");return}let k=periodKey();x.counts=x.counts||{};let old=Number(x.counts[k])||0,next=Math.max(0,Math.min(limit,old+amount)),actual=next-old;x.counts[k]=next;if(actual>0){addToHistory(actual,k);recordCommunityActivity('zikr_repeat',actual);let before=getRoundCount({...x,counts:{[k]:old}},round),after=getRoundCount(x,round);if(before<33&&after>=33){playAppSound('milestone33');playAppVibration('milestone33')}if(before<66&&after>=66){playAppSound('milestone66');playAppVibration('milestone66')}if(after>=Number(x.target)||old<Number(x.target)&&next>=Number(x.target)){playAppSound('zikrComplete');playAppVibration('zikrComplete')}}let completedCurrent=next>=limit;persist();if(completedCurrent&&!fromCollection)scrollToNextZikr()}
function deleteZikr(id){if(!confirm('Удалить этот зикр и его счётчики?'))return;db.items=db.items.filter(x=>x.id!==id);persist()}
function normalizeZikrLabel(value){return String(value||'').toLocaleLowerCase('ru').replace(/[ъьʻʼ'’`]/g,'').replace(/[\s\u200b\u200c\u200d\uFEFF\-‐‑‒–—.,:;!?()\[\]{}]/g,'')}
$('zikrList').addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button||button.disabled)return;
 if(button.classList.contains('resumeDeck'))return scrollToNextZikr();
 if(button.hasAttribute('data-repeat'))changeCount(button.dataset.repeat,1);
 if(button.hasAttribute('data-edit')){
  const item=db.items.find(x=>String(x.id)===button.dataset.edit);
  if(item)editZikr(item.id);
 }
});
$('adhkarItems').addEventListener('click',event=>{
 const custom=event.target.closest('button[data-custom]');
 if(custom&&!custom.disabled)return changeCount(custom.dataset.custom,1,true);
 const button=event.target.closest('button[data-adhkar]');
 if(button&&!button.disabled)changeAdhkar(button.dataset.adhkar,1);
});
