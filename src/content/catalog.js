// Also clean source labels from previously cached catalogs and saved edits.
function adhkarSource(value){
 return String(value||'').split('·').map(part=>part.trim())
  .filter(part=>part&&!/^(?:https?:\/\/)?(?:www\.)?azkar\.ru(?:[/?#].*)?$/i.test(part)).join(' · ');
}
const AZKAR_CONTENT_CACHE_KEY='azkar_public_content_v1';
function mapAzkarContent(rows){
 const next={morning:[],evening:[]};
 (Array.isArray(rows)?rows:[]).filter(x=>x&&x.is_published!==false&&x.content_type==='adhkar'&&['morning','evening'].includes(x.collection)).sort((a,b)=>a.collection.localeCompare(b.collection)||Number(a.sort_order)-Number(b.sort_order)).forEach(x=>next[x.collection].push({id:String(x.slug),title:String(x.title||''),arabic:String(x.arabic||''),translation:String(x.translation||''),translit:String(x.transliteration||''),source:adhkarSource(x.source),target:Math.max(1,Number(x.target)||1)}));
 return next;
}
async function loadPublishedAdhkar(){
 if(!appServices())return;
 try{
  const {data,error}=PUSH_PROJECT_URL?await appServices().from('azkar_content').select('slug,content_type,collection,title,arabic,translation,transliteration,source,target,sort_order,is_published').eq('is_published',true).eq('content_type','adhkar').order('collection').order('sort_order'):{data:stand.catalog()};
  if(error)throw error;
  const mapped=mapAzkarContent(data);
  if(!mapped.morning.length||!mapped.evening.length)throw new Error('Публичный каталог азкаров неполный');
  BUILTIN_ADHKAR=mapped;try{profileStore.setItem(AZKAR_CONTENT_CACHE_KEY,JSON.stringify(data))}catch(_){}
  renderAdhkar();dailyView.progress();renderAllTime();
 }catch(error){
  console.warn('Published adhkar loading failed:',error);
  try{const cached=JSON.parse(profileStore.getItem(AZKAR_CONTENT_CACHE_KEY)||'null'),mapped=mapAzkarContent(cached);if(mapped.morning.length&&mapped.evening.length){BUILTIN_ADHKAR=mapped;renderAdhkar();dailyView.progress();renderAllTime()}}catch(_){}
 }
}
