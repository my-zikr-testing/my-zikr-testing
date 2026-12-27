let adminAdCampaignRows=[];
let adminAdAnalyticsData=null;
function adminAdDateInput(value){
 if(!value)return '';
 const d=new Date(value);if(Number.isNaN(d.getTime()))return '';
 return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function resetAdminAdForm(){
 ['adminAdId','adminAdTitle','adminAdBody','adminAdImage','adminAdTarget','adminAdStarts','adminAdEnds'].forEach(id=>$(id).value='');
 $('adminAdPlacement').value='home';$('adminAdPriority').value='0';$('adminAdActive').checked=false;
 $('adminAdFormTitle').textContent='Новая кампания';$('adminAdSave').textContent='Сохранить кампанию';
}
function adminAdCtr(clicks,impressions){
 return impressions>0?(clicks/impressions*100):0;
}
async function loadAdminAdAnalytics(){
 const status=$('adminAdsAnalyticsStatus');
 try{
  const {data,error}=await appServices().rpc('admin_get_ad_analytics');if(error)throw error;
  adminAdAnalyticsData=data||{};
  const totals=adminAdAnalyticsData.totals||{},impressions=Number(totals.impressions||0),clicks=Number(totals.clicks||0);
  const ctr=adminAdCtr(clicks,impressions);
  $('adminAdsSummary').innerHTML=[
   ['Уникальные показы',impressions],['Уникальные переходы',clicks],['CTR',ctr.toLocaleString('ru-RU',{maximumFractionDigits:2})+'%']
  ].map(([label,value])=>'<div class="adminAdKpi"><span>'+label+'</span><strong>'+ (typeof value==='number'?adminFormatCount(value):esc(value))+'</strong></div>').join('');
  const daily=(Array.isArray(adminAdAnalyticsData.daily)?adminAdAnalyticsData.daily:[]).slice(-14);
  const max=Math.max(1,...daily.map(x=>Number(x.impressions||0)));
  $('adminAdsDailyChart').innerHTML=daily.map(x=>{
   const value=Number(x.impressions||0),height=value?Math.max(4,Math.round(value/max*100)):2;
   const date=new Date(x.day+'T12:00:00').toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'});
   return '<div class="adminAdChartCol" title="'+esc(date+': '+adminFormatCount(value)+' показов, '+adminFormatCount(x.clicks||0)+' переходов')+'"><i class="adminAdChartBar" style="height:'+height+'%"></i><small>'+esc(date)+'</small></div>';
  }).join('');
  status.textContent='Учитываются уникальные действия одного посетителя по каждой кампании за сутки. Всего кампаний: '+adminFormatCount(totals.campaigns||0)+' · активных сейчас: '+adminFormatCount(totals.active_campaigns||0);
 }catch(error){
  adminAdAnalyticsData=null;status.textContent='Не удалось загрузить статистику: '+(error?.message||'ошибка');
  $('adminAdsSummary').innerHTML='<div class="adminAdKpi"><span>Показы</span><strong>—</strong></div><div class="adminAdKpi"><span>Переходы</span><strong>—</strong></div><div class="adminAdKpi"><span>CTR</span><strong>—</strong></div>';
  $('adminAdsDailyChart').replaceChildren();
 }
}
async function loadAdminAdCampaigns(){
 const list=$('adminAdsList'),status=$('adminAdsListStatus');if(!list||!appServices())return;
 status.textContent='Загружаем кампании…';list.innerHTML='';
 try{
  const {data,error}=await appServices().rpc('admin_get_ad_campaigns');if(error)throw error;
  adminAdCampaignRows=Array.isArray(data)?data:[];
  await loadAdminAdAnalytics();
  $('adminAdsTotal').textContent=adminFormatCount(adminAdCampaignRows.length);
  status.textContent=adminAdCampaignRows.length?'Кампаний в истории: '+adminFormatCount(adminAdCampaignRows.length):'История пока пуста';
  const placements={home:'Главная',zikr:'Зикры',azkar:'Азкары'};
  const analyticsRows=Array.isArray(adminAdAnalyticsData?.campaigns)?adminAdAnalyticsData.campaigns:[];
  const metrics=new Map(analyticsRows.map(x=>[x.id,x]));
  list.innerHTML=adminAdCampaignRows.map(c=>{
   const stat=metrics.get(c.id)||{},impressions=Number(stat.impressions||0),clicks=Number(stat.clicks||0);
   const archived=!!(c.archived_at),expired=!!(c.ends_at&&new Date(c.ends_at).getTime()<=Date.now());
   const active=!!c.is_active&&!archived&&!expired;
   const state=archived?'В архиве':active?'Активна':expired?'Завершена':'Выключена';
   const period=[c.starts_at?'с '+new Date(c.starts_at).toLocaleString('ru-RU'):'без даты начала',c.ends_at?'до '+new Date(c.ends_at).toLocaleString('ru-RU'):'без даты окончания'].join(' · ');
   const ctr=adminAdCtr(clicks,impressions).toLocaleString('ru-RU',{maximumFractionDigits:2})+'%';
   return '<article class="adminAdCard"><div class="adminAdCardHead"><strong>'+esc(c.title)+'</strong><span class="adminSupportStatus '+(active?'resolved':'new')+'">'+state+'</span></div><div class="adminAdMeta">'+esc(placements[c.placement]||c.placement)+' · Приоритет '+esc(c.priority)+' · '+esc(period)+'</div>'+(c.body?'<p>'+esc(c.body)+'</p>':'')+'<div class="adminAdCampaignStats"><span>Показы<b>'+adminFormatCount(impressions)+'</b></span><span>Переходы<b>'+adminFormatCount(clicks)+'</b></span><span>CTR<b>'+ctr+'</b></span></div><div class="adminAdActions"><button class="btn" type="button" data-ad-edit="'+esc(c.id)+'">Изменить</button>'+(archived?'':'<button class="btn danger" type="button" data-ad-delete="'+esc(c.id)+'">В архив</button>')+'</div></article>';
  }).join('');
 }catch(error){status.textContent=error?.message||'Не удалось загрузить кампании';console.warn('Admin ads load failed:',error)}
}
function editAdminAdCampaign(id){
 const c=adminAdCampaignRows.find(x=>x.id===id);if(!c)return;
 $('adminAdId').value=c.id;$('adminAdTitle').value=c.title||'';$('adminAdBody').value=c.body||'';
 $('adminAdImage').value=c.image_url||'';$('adminAdTarget').value=c.target_url||'';
 $('adminAdPlacement').value=c.placement||'home';$('adminAdPriority').value=String(c.priority??0);
 $('adminAdStarts').value=adminAdDateInput(c.starts_at);$('adminAdEnds').value=adminAdDateInput(c.ends_at);
 $('adminAdActive').checked=!!c.is_active&&!c.archived_at;$('adminAdFormTitle').textContent=c.archived_at?'Восстановление кампании':'Редактирование кампании';
 $('adminAdSave').textContent=c.archived_at?'Восстановить кампанию':'Сохранить изменения';$('adminAdEditor').scrollIntoView({behavior:preferredScroll(),block:'start'});
}
async function saveAdminAdCampaign(){
 const status=$('adminAdStatus');status.textContent='Сохраняем…';
 const title=$('adminAdTitle').value.trim();
 const normalizeAdUrl=value=>{
  const raw=String(value||'').trim();if(!raw)return '';
  const candidate=/^https?:\/\//i.test(raw)?raw:'https://'+raw;
  const parsed=new URL(candidate);
  if(!['http:','https:'].includes(parsed.protocol)||!parsed.hostname||parsed.username||parsed.password)throw new Error('Укажите корректную ссылку, начинающуюся с http:// или https://');
  return parsed.href;
 };
 let target='',imageUrl='';
 try{target=normalizeAdUrl($('adminAdTarget').value);imageUrl=normalizeAdUrl($('adminAdImage').value)}catch(urlError){status.textContent=urlError.message;return}
 if(!title||!target){status.textContent='Укажите название и ссылку перехода';return}
 try{
  const campaign={id:$('adminAdId').value||null,title,body:$('adminAdBody').value.trim(),image_url:imageUrl,target_url:target,placement:$('adminAdPlacement').value,priority:Number($('adminAdPriority').value||0),starts_at:$('adminAdStarts').value?new Date($('adminAdStarts').value).toISOString():null,ends_at:$('adminAdEnds').value?new Date($('adminAdEnds').value).toISOString():null,is_active:$('adminAdActive').checked};
  const {error}=await appServices().rpc('admin_save_ad_campaign',{p_campaign:campaign});if(error)throw error;
  status.textContent='Кампания сохранена';resetAdminAdForm();await loadAdminAdCampaigns();
 }catch(error){status.textContent=error?.message||'Не удалось сохранить кампанию'}
}
async function deleteAdminAdCampaign(id){
 const campaign=adminAdCampaignRows.find(x=>x.id===id);if(!campaign||!confirm('Переместить кампанию «'+campaign.title+'» в архив? Статистика сохранится.'))return;
 try{const {error}=await appServices().rpc('admin_delete_ad_campaign',{p_campaign_id:id});if(error)throw error;await loadAdminAdCampaigns();}
 catch(error){$('adminAdsListStatus').textContent=error?.message||'Не удалось архивировать кампанию'}
}
$('adminAdSave')?.addEventListener('click',saveAdminAdCampaign);
$('adminAdReset')?.addEventListener('click',()=>{resetAdminAdForm();$('adminAdStatus').textContent=''});
$('adminAdsList')?.addEventListener('click',event=>{
 const edit=event.target.closest('[data-ad-edit]'),del=event.target.closest('[data-ad-delete]');
 if(edit)editAdminAdCampaign(edit.getAttribute('data-ad-edit'));
 if(del)deleteAdminAdCampaign(del.getAttribute('data-ad-delete'));
});
