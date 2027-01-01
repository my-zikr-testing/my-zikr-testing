import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read = file=>readFileSync(file,'utf8');
let html=read('../index.html');
function patch(before,after){
 if(html.split(before).length!==2)throw Error('Missing or ambiguous integration point: '+before);
 html=html.replace(before,()=>after);
}
const oldScripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
const hash = source=>"'sha256-"+createHash('sha256').update(source).digest('base64')+"'";
const marker='<details class="card mzpSettingsItem" id="appearanceSettings">';
patch(marker,read('settings.html')+marker);
patch("'appearanceSettings','daySettings'","'appearanceSettings','widgetSettings','daySettings'");
patch("if('serviceWorker' in navigator&&location.protocol.startsWith('http')){","if(false){");
for(const hook of ['function progress(key=periodKey()){','function renderPrayer(){','profileStore.setItem(prayerCacheKey,JSON.stringify({key,days}));']){
 patch(hook,hook+"\n window.dispatchEvent(new Event('azkar-data'));");
}
const css=read('settings.css');
const js=read('widgets.js').replace('/*CATALOG*/{}',()=>read('catalog.json').trim());
patch("style-src-elem ","style-src-elem "+hash(css)+" ");
patch("</head>","<style>"+css+"</style></head>");
patch("script-src ","script-src "+hash(js)+" ");
patch("</body></html>","<script>"+js+"</script></body></html>");
const scripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
oldScripts.forEach((s,i)=>{if(s!==scripts[i])patch(hash(s),hash(scripts[i]))});
for(const s of scripts)if(!html.includes(hash(s)))throw Error('CSP mismatch');
mkdirSync('build/web',{recursive:true});
writeFileSync('build/web/index.html',html);
cpSync('../assets/immutable','build/web/assets/immutable',{recursive:true});
cpSync('../icons','build/web/icons',{recursive:true});
const names=Object.entries(JSON.parse(read('catalog.json'))).map(([k,v])=>JSON.stringify(k)+': '+JSON.stringify(v));
writeFileSync('build/Catalog.swift','enum Catalog { static let names = ['+names.join(', ')+'] }\n');
await import('./ios/project.mjs');
mkdirSync('build/res/drawable-xxxhdpi',{recursive:true});
cpSync('../icons/azkar-v1-180.png','build/res/drawable-xxxhdpi/azkar.png');
