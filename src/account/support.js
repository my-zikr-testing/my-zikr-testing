// Store only rendered pixels, never original file names or camera metadata.
async function supportScreenshot(file){
 const invalid=()=>new Error('Выбери корректный скриншот JPG, PNG или WebP до 3 МБ.');
 const limit=3*1024*1024;
 if(!file.size||file.size>limit)throw invalid();
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const magic=String.fromCharCode(...bytes);
 const type=magic.startsWith('\xff\xd8\xff')?'image/jpeg':
  magic.startsWith('\x89PNG\r\n\x1a\n')?'image/png':
  magic.startsWith('RIFF')&&magic.slice(8)==='WEBP'?'image/webp':null;
 if(!type||file.type!==type)throw invalid();
 const bitmap=await createImageBitmap(file).catch(()=>{throw invalid()});
 try{
  const {width,height}=bitmap;
  if(width*height>16000000||Math.max(width,height)>8192)throw invalid();
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,2560/Math.max(width,height));
  canvas.width=Math.max(1,Math.round(width*scale));
  canvas.height=Math.max(1,Math.round(height*scale));
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const base64=canvas.toDataURL('image/jpeg',0.9).split(',')[1];
  if(!base64||base64.length>limit*4/3)throw invalid();
  return {name:'screenshot.jpg',mimeType:'image/jpeg',base64};
 }finally{bitmap.close()}
}
const supportForm=$('supportForm');
$('supportOpen')?.addEventListener('click',()=>{
 if(!supportForm)return;
 supportForm.hidden=false;supportForm.style.display='grid';
 $('supportOpen').hidden=true;
 centerExpansion($('supportCard'));
});
$('supportCancel')?.addEventListener('click',()=>{
 clearExpansionSpace($('supportCard'));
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
  const attachment=file?await supportScreenshot(file):null;
  if(supportForm.hidden||file!==($('supportAttachment').files?.[0]||null)){
   button.disabled=false;button.textContent=PUSH_PROJECT_URL?'Отправить обращение':'Сохранить обращение';
   return;
  }
  if(!PUSH_PROJECT_URL){
   const number=stand.saveTicket({category,message,contact,attachment});
   supportForm.reset();
   status.textContent='Обращение №'+number+' сохранено в тестовой панели на этом устройстве.';
   button.disabled=false;button.textContent='Сохранить обращение';
   return;
  }
  const response=await fetch(PUSH_PROJECT_URL+'/functions/v1/support-submit',{
   method:'POST',cache:'no-store',redirect:'error',credentials:'omit',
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
