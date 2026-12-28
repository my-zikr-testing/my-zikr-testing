function openAdd(){navigate('home');$('addForm').classList.remove('hidden');$('fName').focus()}
$('addBtn').onclick=()=>openAdd();$('cancelZikr').onclick=()=>$('addForm').classList.add('hidden');
$('saveZikr').onclick=()=>{let name=$('fName').value.trim(),target=Number($('fTarget').value);if(!name||!Number.isSafeInteger(target)||target<1){toast('Укажи название и цель больше нуля');return}db.items.push({id:db.nextId++,name,arabic:$('fArabic').value.trim(),translation:$('fTrans').value.trim(),target,group:$('fGroup').value,counts:{}});['fName','fArabic','fTrans'].forEach(id=>$(id).value='');$('fTarget').value=99;$('addForm').classList.add('hidden');if($('filter').value!=='all')document.querySelector('[data-filter="all"]').click();
persist();scrollReadingItemIntoView($('zikrList').lastElementChild);toast('Зикр добавлен')};
function closeZikrFilter(){
 clearExpansionSpace($('filterTrigger'));
 const control=$('filterControl');control.classList.remove('open');$('filterTrigger').setAttribute('aria-expanded','false');
}
$('filterTrigger').onclick=()=>{
 const control=$('filterControl'),open=!control.classList.contains('open');
 control.classList.toggle('open',open);$('filterTrigger').setAttribute('aria-expanded',String(open));
 if(open)centerExpansion($('filterTrigger'),$('filterMenu'));
};
document.querySelectorAll('.filterOption').forEach(option=>option.addEventListener('click',()=>{
 const value=option.dataset.filter,select=$('filter');select.value=value;$('filterCurrent').textContent=option.textContent.trim();
 document.querySelectorAll('.filterOption').forEach(button=>button.setAttribute('aria-selected',String(button===option)));
 closeZikrFilter();render();
}));
document.addEventListener('click',event=>{if(!$('filterControl').contains(event.target))closeZikrFilter()});
$('filter').onchange=render;
let editingZikrId=null;
function openZikrEdit(id){
 const item=db.items.find(z=>z.id===id);if(!item)return;
 editingZikrId=id;
 $('editZikrName').value=item.name||'';
 $('editZikrTarget').value=String(item.target||99);
 const modal=$('editZikrModal');modal.classList.add('visible');modal.setAttribute('aria-hidden','false');
 setTimeout(()=>$('editZikrName').focus(),80);
}
function closeZikrEdit(){
 const modal=$('editZikrModal');modal.classList.remove('visible');modal.setAttribute('aria-hidden','true');editingZikrId=null;
}
function editZikr(id){openZikrEdit(id)}
$('cancelEditZikr').onclick=closeZikrEdit;
$('editZikrBackdrop').onclick=closeZikrEdit;
$('saveEditZikr').onclick=()=>{
 const item=db.items.find(z=>z.id===editingZikrId);if(!item){closeZikrEdit();return}
 const name=$('editZikrName').value.trim(),target=Number($('editZikrTarget').value);
 if(!name||!Number.isSafeInteger(target)||target<1){toast('Проверь название и цель повторений');return}
 item.name=name;item.target=target;persist();closeZikrEdit();toast('Зикр обновлён');
};
$('editZikrModal').addEventListener('click',event=>{if(event.target===$('editZikrModal'))closeZikrEdit()});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'){
  if($('editZikrModal').classList.contains('visible'))closeZikrEdit();
  if($('filterControl').classList.contains('open'))closeZikrFilter();
 }
});
