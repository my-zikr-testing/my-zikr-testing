// Do not display exception messages, URLs or rejection payloads on a shared screen.
(function(){
  function report(message){
    try{
      var panel=document.getElementById('startupDiagnosticError');
      if(!panel){
        panel=document.createElement('div');
        panel.id='startupDiagnosticError';
        panel.style.cssText='position:fixed;z-index:2147483647;inset:12px 12px auto;padding:14px;border:2px solid #b33;border-radius:12px;background:#fff;color:#711;font:14px/1.45 system-ui;overflow-wrap:anywhere;box-shadow:0 4px 24px #0004';
        document.body.appendChild(panel);
      }
      panel.textContent='AZKAR: '+message;
    }catch(_){}
  }
  window.addEventListener('error',function(event){
    // Optional network resources can fail while the offline UI stays usable.
    if(event.target!==window)return;
    const location=Number.isSafeInteger(event.lineno)?' · строка '+event.lineno:'';
    report('ошибка приложения'+location+'. Попробуй перезапустить приложение.');
  },true);
  window.addEventListener('unhandledrejection',function(){
    report('не удалось завершить действие. Попробуй ещё раз.');
  });
  function checkStartup(){setTimeout(function(){
    var loader=document.getElementById('startupLoader');
    if(loader&&!loader.classList.contains('is-hidden')){
      document.documentElement.removeAttribute('data-startup');
      loader.classList.add('is-hidden');
      setTimeout(function(){if(loader.parentNode)loader.remove()},500);
      report('основной интерфейс не завершил запуск за 5 секунд. Пришли этот экран.');
    }
  },5000)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',checkStartup,{once:true});
  else checkStartup();
})();
