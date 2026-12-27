const supportForm=$('supportForm');
$('supportOpen')?.addEventListener('click',()=>{
 if(!supportForm)return;
 supportForm.hidden=false;supportForm.style.display='grid';
 $('supportOpen').hidden=true;
 document.getElementById('supportCard')?.scrollIntoView({behavior:preferredScroll(),block:'start'});
});
$('supportCancel')?.addEventListener('click',()=>{
 supportForm.reset();supportForm.hidden=true;supportForm.style.display='none';
 $('supportOpen').hidden=false;$('supportFormStatus').textContent='Не указывай пароли, коды подтверждения и другие секретные данные.';
});
let supportRequestId=null;
supportForm?.addEventListener('input',()=>{supportRequestId=null});
supportForm?.addEventListener('reset',()=>{supportRequestId=null});
supportForm?.addEventListener('submit',async event=>{
 event.preventDefault();
 const button=$('supportSubmit'),status=$('supportFormStatus');
 const category=supportForm.elements.supportCategory.value,message=$('supportMessage').value.trim(),contact=$('supportContact').value.trim();
 if(button.disabled)return;
 const file=$('supportAttachment').files?.[0]||null;
 if(message.length<10){status.textContent='Добавь немного больше подробностей (минимум 10 символов).';return}
 if(file&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3*1024*1024)){status.textContent='Можно прикрепить JPG, PNG или WebP размером до 3 МБ.';return}
 button.disabled=true;button.textContent='Отправляем…';status.textContent='Передаём обращение в службу поддержки…';
 try{
  let attachment=null;
  if(file){
   const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Не удалось прочитать файл'));reader.readAsDataURL(file)});
   attachment={name:file.name,mimeType:file.type,base64:String(dataUrl).split(',')[1]};
  }
  if(!PUSH_PROJECT_URL){
   const number=stand.saveTicket({category,message,contact,attachment});
   supportForm.reset();
   status.textContent='Обращение №'+number+' сохранено в тестовой панели на этом устройстве.';
   button.disabled=false;button.textContent='Сохранить обращение';
   return;
  }
  const response=await fetch(PUSH_PROJECT_URL+'/functions/v1/support-submit',{
   method:'POST',
   headers:{'Content-Type':'application/json','apikey':PUSH_ANON_KEY},
   body:JSON.stringify({requestId:supportRequestId??=crypto.randomUUID(),category,message,contact:contact||null,appVersion:APP_VERSION,deviceInfo:{platform:navigator.platform||'',userAgent:navigator.userAgent||'',language:navigator.language||'',screen:screen?screen.width+'x'+screen.height:''},attachment})
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok){
   const messages={409:'Запрос уже зарегистрирован. Повторная отправка заблокирована.',429:'Слишком много обращений с этого подключения. Попробуй позже.',413:'Файл слишком большой.',400:'Проверь тему, текст и прикреплённый файл.'};
   throw new Error(messages[response.status]||'Не удалось отправить обращение. Проверь интернет и попробуй ещё раз.');
  }
  supportRequestId=null;
  status.textContent='Обращение №'+result.ticketNumber+' отправлено. Спасибо!';
  $('supportMessage').value='';$('supportContact').value='';$('supportAttachment').value='';
  button.textContent='Отправлено';
  setTimeout(()=>{button.textContent='Отправить обращение';button.disabled=false},1800);
 }catch(error){
  status.textContent=error?.message||'Ошибка отправки. Попробуй ещё раз.';
  button.disabled=false;button.textContent=PUSH_PROJECT_URL?'Повторить отправку':'Сохранить обращение';
 }
});
