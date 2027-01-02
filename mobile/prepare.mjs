import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read = file=>readFileSync(file,'utf8');
const site=process.argv.includes('--site');
let html=read('../index.html');
function patch(before,after){
 if(html.split(before).length!==2)throw Error('Missing or ambiguous integration point: '+before);
 html=html.replace(before,()=>after);
}
const oldScripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
const hash = source=>"'sha256-"+createHash('sha256').update(source).digest('base64')+"'";
const marker='<details class="card mzpSettingsItem" id="appearanceSettings">';
let settings=read('settings.html');
if(site && process.env.AZKAR_ARTIFACT){
 const ids=process.env.AZKAR_ARTIFACT;
 if(!/^\d+\/artifacts\/\d+$/.test(ids))throw Error('Expected run/artifacts/id');
 settings=settings.replace('https://github.com/my-zikr-testing/my-zikr-testing/actions/workflows/native-widgets.yml?query=branch%3Afeature%2Fnative-widgets',
   'https://github.com/my-zikr-testing/my-zikr-testing/actions/runs/'+ids)
  .replace('Сборки Android на GitHub ↗','Скачать AZKAR-test для Android ↗');
}
patch(marker,settings+marker);
patch("'appearanceSettings','daySettings'","'appearanceSettings','widgetSettings','daySettings'");
patch("const APP_VERSION='1.2.187'","const APP_VERSION='1.2.190'");
if(!site) patch("if('serviceWorker' in navigator&&location.protocol.startsWith('http')){","if(false){");
for(const hook of ['function progress(key=periodKey()){','function renderPrayer(){','profileStore.setItem(prayerCacheKey,JSON.stringify({key,days}));']){
 patch(hook,hook+"\n window.dispatchEvent(new Event('azkar-data'));");
}
const css=read('settings.css');
const glass=read('glass.css');
html=html.replace('<style>',()=>'<style id="azkar-glass">'+glass+'</style>\n<style>');
const js=read('widgets.js').replace('/*SCRIPTABLE*/',()=>read('scriptable.js')).replace('/*CATALOG*/{}',()=>read('catalog.json').trim());
patch("style-src-elem ","style-src-elem "+hash(glass)+" "+hash(css)+" ");
patch("</head>","<style>"+css+"</style></head>");
patch("script-src ","script-src "+hash(js)+" ");
patch("</body></html>","<script>"+js+"</script></body></html>");
const scripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
oldScripts.forEach((s,i)=>{if(s!==scripts[i])patch(hash(s),hash(scripts[i]))});
for(const s of scripts)if(!html.includes(hash(s)))throw Error('CSP mismatch');
mkdirSync('build/web',{recursive:true});
writeFileSync('build/web/index.html',html);
if(site) {
 const version=read('release.json');
 const previous=JSON.parse(read('../release-history.json'));
 const release=JSON.parse(version);
 const history=[release,...JSON.parse(read('previous.json')), ...previous.releases];
 if(history[1].version!==release.previousVersion||history[2].previousVersion!==history[3].version)throw Error('Release chain');
 const digest=createHash('sha256').update(html).digest('hex');
 const worker=read('../sw.js').replace("const APP_VERSION='1.2.187'", "const APP_VERSION='"+release.version+"'")
  .replace(/const SHELL_SHA256='[a-f0-9]{64}'/,"const SHELL_SHA256='"+digest+"'")
  .replace('moy-zikr-pro-v338','moy-zikr-pro-v341');
 if(!worker.includes(digest)||!worker.includes('pro-v341'))throw Error('Unexpected base worker');
 writeFileSync('build/web/sw.js',worker);
 writeFileSync('build/web/release.json',version);
 writeFileSync('build/web/release-history.json',JSON.stringify({releases:history},null,2)+'\n');
 cpSync('../manifest.webmanifest','build/web/manifest.webmanifest');
}
cpSync('../assets/immutable','build/web/assets/immutable',{recursive:true});
cpSync('../icons','build/web/icons',{recursive:true});
const names=Object.entries(JSON.parse(read('catalog.json'))).map(([k,v])=>JSON.stringify(k)+': '+JSON.stringify(v));
writeFileSync('build/Catalog.swift','enum Catalog { static let names = ['+names.join(', ')+'] }\n');
// The app and widgets use the same local illustrations, including offline.
mkdirSync('build/Scenes',{recursive:true});
for(const key of ['day','sunset']){
 const path=html.match(new RegExp('--'+key+':url\\(\\./(assets/immutable/[a-f0-9]{64}\\.webp)\\)'))?.[1];
 if(!path)throw Error('Missing art: '+key);
 cpSync('../'+path,'build/Scenes/'+key+'.webp');
}
if(!site)cpSync('build/Scenes','build/web/scenes',{recursive:true});
await import('./ios/project.mjs');
mkdirSync('build/res/drawable-xxxhdpi',{recursive:true});
cpSync('../icons/azkar-v1-180.png','build/res/drawable-xxxhdpi/azkar.png');

// Per-kind catalog thumbnails. The lock screen and real instances use live RemoteViews.
const resources='android/app/src/main/res/';
for(const dir of ['xml','layout','drawable-nodpi'])mkdirSync('build/res/'+dir,{recursive:true});
cpSync('build/Scenes/sunset.webp','build/res/drawable-nodpi/azkar_sunset.webp');
const examples={prayer:['13:10','Зухр'],timer:['01:24','Аср · 15:34'],morning:['5 / 12','прочитано'],
 evening:['3 / 12','прочитано'],zikr:['19 / 33','повторений'],verse:['Аль-Бакара','Аят 152'],reading:['32 / 604','страниц']};
for(const [kind,title] of Object.entries(JSON.parse(read('catalog.json')))){
 const [value,detail]=examples[kind];
 const template=read(resources+'xml/'+(kind==='verse'?'wide':'widget')+'.xml');
 writeFileSync('build/res/xml/azkar_'+kind+'.xml',template.replace('android:previewLayout="@layout/widget"',
  'android:previewImage="@drawable/azkar" android:previewLayout="@layout/preview_'+kind+'"'));
 const layout=read(resources+'layout/widget.xml')
  .replace('@drawable/sky','@drawable/azkar_sunset').replace('android:scaleType="fitXY"','android:scaleType="centerCrop"')
  .replace('<LinearLayout ','<LinearLayout android:background="@drawable/preview_tint" ')
  .replace('Следующий намаз',title).replace('android:text="AZKAR"','android:text="'+value+'"')
  .replace('android:text="Открыть"','android:text="'+detail+'"');
 writeFileSync('build/res/layout/preview_'+kind+'.xml',layout);
}
