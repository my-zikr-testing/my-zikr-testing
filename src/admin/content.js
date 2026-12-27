let adminContentRows=[];
let activeAdminContentType='adhkar';
function setAdminContentType(type){
 if(!['adhkar','zikr'].includes(type))return;
 activeAdminContentType=type;
 const adhkarTab=$('adminAdhkarContentTab'),zikrTab=$('adminZikrContentTab');
 if(adhkarTab){adhkarTab.classList.toggle('active',type==='adhkar');adhkarTab.setAttribute('aria-selected',String(type==='adhkar'))}
 if(zikrTab){zikrTab.classList.toggle('active',type==='zikr');zikrTab.setAttribute('aria-selected',String(type==='zikr'))}
 $('adminContentEditor').hidden=true;
 renderAdminContentList();
}
function renderAdminContentList(){
 const rows=adminContentRows.filter(x=>(x.content_type||'adhkar')===activeAdminContentType);
 const groups=activeAdminContentType==='adhkar'
  ?[{key:'morning',title:'Утренние азкары',icon:'☀️'},{key:'evening',title:'Вечерние азкары',icon:'🌙'}]
  :[{key:'zikr',title:'Зикры',icon:'📿'}];
 $('adminContentStatus').textContent=activeAdminContentType==='adhkar'
  ?'Азкаров в каталоге: '+rows.length
  :'Зикров в каталоге: '+rows.length;
 $('adminContentList').innerHTML=groups.map(g=>{
  const items=rows.filter(x=>(x.collection||'morning')===g.key);
  if(!items.length)return '';
  return '<details class="adminContentGroup" open><summary><span class="adminContentGroupIcon" aria-hidden="true">'+g.icon+'</span><span class="adminContentGroupCopy"><strong>'+esc(g.title)+'</strong><small>'+items.length+' '+(items.length===1?'запись':(activeAdminContentType==='zikr'?'записей':'азкаров'))+'</small></span><span class="adminContentGroupChevron" aria-hidden="true">⌄</span></summary><div class="adminContentGroupRows">'+items.map(x=>'<div class="adminContentRow"><div class="adminContentRowCopy"><strong>'+esc(x.title)+'</strong><small>'+Number(x.target||1)+' повторений · '+(x.is_published?'Опубликован':'Черновик')+'</small></div><button class="btn" type="button" data-edit-content="'+esc(x.slug)+'">Изменить</button></div>').join('')+'</div></details>'
 }).join('')||'<div class="small">'+(activeAdminContentType==='zikr'?'Зикры пока не добавлены':'Азкары пока не добавлены')+'</div>';
}
async function loadAdminContent(){
 const section=$('adminContentSection');if(!section||!adminDashboardData)return;
 if(!['owner','co_owner','chief_admin','editor'].includes(adminDashboardData.role)){section.hidden=true;return}
 $('adminContentStatus').textContent='Загружаем каталог…';
 try{
  const {data,error}=await appServices().rpc('admin_get_content');if(error)throw error;
  adminContentRows=Array.isArray(data)?data:[];
  renderAdminContentList();
 }catch(error){$('adminContentStatus').textContent=error?.message||'Не удалось загрузить каталог';$('adminContentList').innerHTML=''}
}
function openAdminContentEditor(x){
 if(x)setAdminContentType(x.content_type==='zikr'?'zikr':'adhkar');
 const defaultCollection=activeAdminContentType==='zikr'?'zikr':'morning';
 const item=x||{slug:'',collection:defaultCollection,title:'',arabic:'',translation:'',transliteration:'',source:'',target:1,sort_order:adminContentRows.filter(y=>(y.content_type||'adhkar')===activeAdminContentType&&y.collection===defaultCollection).length,is_published:true};
 $('adminContentEditorTitle').textContent=x?'Редактирование':'Новая запись';$('adminContentSlug').value=item.slug||'';
 $('adminContentCollection').value=item.collection||defaultCollection;$('adminContentName').value=item.title||'';
 $('adminContentArabic').value=item.arabic||'';$('adminContentTranslation').value=item.translation||'';
 $('adminContentTranslit').value=item.transliteration||'';$('adminContentSource').value=item.source||'';
 $('adminContentTarget').value=String(item.target||1);$('adminContentOrder').value=String(item.sort_order??0);
 $('adminContentPublished').checked=item.is_published!==false;$('adminArchiveContentButton').hidden=!x||!x.is_published;
 $('adminContentEditor').hidden=false;$('adminContentEditor').scrollIntoView({behavior:preferredScroll(),block:'nearest'});
}
async function saveAdminContent(){
 const button=$('adminSaveContentButton');if(!appServices()||!adminDashboardData)return;
 const slug=$('adminContentSlug').value||('a'+Date.now().toString(36));
 const selectedCollection=$('adminContentCollection').value;const p={slug,content_type:selectedCollection==='zikr'?'zikr':'adhkar',collection:selectedCollection,title:$('adminContentName').value.trim(),arabic:$('adminContentArabic').value.trim(),translation:$('adminContentTranslation').value.trim(),transliteration:$('adminContentTranslit').value.trim(),source:$('adminContentSource').value.trim(),target:Number($('adminContentTarget').value)||1,sort_order:Number($('adminContentOrder').value)||0,is_published:$('adminContentPublished').checked};
 if(!p.title||!p.arabic||!p.translation){toast('Заполни название, арабский текст и перевод');return}
 button.disabled=true;button.textContent='Сохраняем…';
 try{const {error}=await appServices().rpc('admin_save_content',{p_content:p});if(error)throw error;$('adminContentEditor').hidden=true;toast('Азкар сохранён');await Promise.all([loadAdminContent(),loadPublishedAdhkar()])}
 catch(error){console.warn('Admin content save failed:',error);toast(error?.message||'Не удалось сохранить азкар')}
 finally{button.disabled=false;button.textContent='Сохранить'}
}
async function archiveAdminContent(){
 const slug=$('adminContentSlug').value;if(!slug||!appServices())return;
 if(!confirm('Снять этот азкар с публикации? История чтения пользователей останется сохранённой.'))return;
 const button=$('adminArchiveContentButton');button.disabled=true;
 try{const {error}=await appServices().rpc('admin_archive_content',{p_slug:slug});if(error)throw error;$('adminContentEditor').hidden=true;toast('Азкар снят с публикации');await Promise.all([loadAdminContent(),loadPublishedAdhkar()])}
 catch(error){console.warn('Admin content archive failed:',error);toast(error?.message||'Не удалось снять с публикации')}
 finally{button.disabled=false}
}
$('adminContentList')?.addEventListener('click',event=>{const b=event.target.closest('[data-edit-content]');if(b){const x=adminContentRows.find(y=>y.slug===b.getAttribute('data-edit-content'));if(x)openAdminContentEditor(x)}});
$('adminNewContentButton')?.addEventListener('click',()=>openAdminContentEditor(null));
$('adminAdhkarContentTab')?.addEventListener('click',()=>setAdminContentType('adhkar'));
$('adminZikrContentTab')?.addEventListener('click',()=>setAdminContentType('zikr'));
$('adminCancelContentButton')?.addEventListener('click',()=>$('adminContentEditor').hidden=true);
$('adminSaveContentButton')?.addEventListener('click',saveAdminContent);
$('adminArchiveContentButton')?.addEventListener('click',archiveAdminContent);
