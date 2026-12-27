function emptyZikrList(){return '<div class="empty small">Здесь пока пусто. Добавь свой первый зикр.</div>'}
function renderZikrList(key){
 const round=currentZikrRound(key),active=currentZikr(round,key),filter=$('filter').value;
 const rows=[];
 for(const item of db.items){
  const {id,name,target,arabic,translation}=item;
  const total=getCount(item,key),count=getRoundCount(item,round,total);
  if(filter==='active'&&count>=target||filter==='done'&&count<target)continue;
  rows.push({draw:zikrCard,id,name,target,arabic,translation,round,total,count,current:active?.id===id});
 }
 readingDeck.render($('zikrList'),rows,key+':'+filter+':'+round);
}
function zikrCard(x){
 const {round,current}=x,percent=pct(x,round,x.count),done=x.count>=x.target;
 const state=done?'is-done':current?'is-current':'is-waiting',sameLabel=x.translation&&normalizeZikrLabel(x.name)===normalizeZikrLabel(x.translation);
 return `<article class="zikrCard ${state}"><div class="row"><b class="name">${esc(x.name)}</b><span class="pill">${percent}%</span></div>${x.arabic?`<div class="arabic" dir="rtl" lang="ar">${esc(x.arabic)}</div>`:''}${x.translation&&!sameLabel?`<div class="desc">${esc(x.translation)}</div>`:''}<div class="row" style="margin-top:8px"><b class="count">${x.count}</b><span class="small">цель: ${esc(x.target)}</span></div><div class="row" style="margin:2px 0 7px"><span class="pill zikrRoundPill" title="Текущий круг за сегодня">◉ Круг ${round}</span><span class="tiny">За день: ${x.total}</span></div><div class="bar"><i style="width:${percent}%"></i></div><div class="zikrControls">${!current&&!done?'<button class="btn primary resumeDeck">К текущему зикру</button>':''}<button class="btn zikrPlus" ${current?`data-repeat="${esc(x.id)}"`:'disabled title="Сначала заверши предыдущий зикр"'} aria-label="Добавить одно повторение"><span>Нажми</span></button><button class="btn outline zikrSettings" aria-label="Настроить зикр" data-edit="${esc(x.id)}">⋯</button></div></article>`;
}
