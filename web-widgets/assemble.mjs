// The static site never packages the native bridge or requires an app build.
export function assemble(read,sha){
 const releases=JSON.parse(read('web-widgets/releases.json'));
 const release=releases[0];
 const history=JSON.parse(read('release-history.json'));
 const all=[...releases,...history.releases];
 releases.forEach((v,i)=>{if(v.previousVersion!==all[i+1].version)throw Error('Release chain')});
 let html=read('index.html');
 const patch=(a,b)=>{
  if(html.split(a).length!==2)throw Error('Unexpected base document: '+a);
  html=html.replace(a,()=>b);
 };
 const scripts=()=>Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
 const before=scripts();
 const signature=text=>"'sha256-"+sha(text,true)+"'";
 const at='<details class="card mzpSettingsItem" id="appearanceSettings">';
 patch(at,read('web-widgets/settings.html')+at);
 const schedule='<section id="schedule" class="surface"';
 patch(schedule,read('web-widgets/dashboard.html')+schedule);
 patch("'appearanceSettings','daySettings'","'appearanceSettings','widgetSettings','daySettings'");
 patch("const APP_VERSION='1.2.187'","const APP_VERSION='"+release.version+"'");
 for(const hook of ['function progress(key=periodKey()){','function renderPrayer(){','profileStore.setItem(prayerCacheKey,JSON.stringify({key,days}));']){
  patch(hook,hook+"\n window.dispatchEvent(new Event('azkar-data'));");
 }
 const css=read('web-widgets/cards.css');
 const glass=read('mobile/glass.css').split('html:not([data-high-contrast]) #wStage')[0]+'}\n}';
 // Declare the scoped controls before the generic settings rules in the cascade.
 html=html.replace('<style>',()=>'<style id="azkar-glass">'+glass+'</style>\n<style id="azkar-cards">'+css+'</style>\n<style>');
 const js=read('web-widgets/cards.js').replace('/*SCRIPTABLE*/',()=>read('mobile/scriptable.js'))
  .replace('/*CATALOG*/{}',()=>read('mobile/catalog.json').trim());
 patch('style-src-elem ','style-src-elem '+signature(glass)+' '+signature(css)+' ');
 patch('script-src ','script-src '+signature(js)+' ');
 patch('</body></html>','<script>'+js+'</script></body></html>');
 const after=scripts();
 before.forEach((source,i)=>{if(source!==after[i])patch(signature(source),signature(after[i]))});
 for(const m of html.matchAll(/<(style|script)(?: [^>]*)?>([\s\S]*?)<\/\1>/g)){
  if(!html.slice(0,7000).includes(signature(m[2])))throw Error('CSP mismatch');
 }
 const digest=sha(html,false);
 const worker=read('sw.js').replace("const APP_VERSION='1.2.187'","const APP_VERSION='"+release.version+"'")
  .replace(/const SHELL_SHA256='[a-f0-9]{64}'/,"const SHELL_SHA256='"+digest+"'")
  .replace('moy-zikr-pro-v338','moy-zikr-pro-v342');
 if(!worker.includes(digest)||!worker.includes('pro-v342'))throw Error('Unexpected base worker');
 return {'index.html':html,'sw.js':worker,'release.json':JSON.stringify(release,null,2)+'\n',
  'release-history.json':JSON.stringify({releases:all},null,2)+'\n',
  'manifest.webmanifest':read('web-widgets/manifest.webmanifest')};
}
