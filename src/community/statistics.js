const COMMUNITY_STATS_URL=PUSH_PROJECT_URL+'/rest/v1/rpc/';
function getCommunityInstallationId(){let id=profileStore.getItem('mzp_community_installation');if(!id){id=crypto.randomUUID();profileStore.setItem('mzp_community_installation',id)}return id}
function recordCommunityActivity(eventType,amount=1){
 if(!PUSH_PROJECT_URL)return;
 if(!Number.isFinite(Number(amount))||Number(amount)<=0)return;
 if(eventType==='zikr_repeat'||eventType==='azkar_repeat'){
  scheduleCommunitySnapshotSync();
  return;
 }
 if(eventType==='azkar_complete'){
  try{
   fetch(COMMUNITY_STATS_URL+'record_community_activity',{
    method:'POST',
    headers:{'Content-Type':'application/json','apikey':PUSH_ANON_KEY,'Prefer':'return=minimal'},
    body:JSON.stringify({p_installation_id:getCommunityInstallationId(),p_event_type:eventType,p_amount:Math.trunc(Number(amount))})
   }).catch(error=>console.warn('Community completion event will retry on next activity:',error));
  }catch(error){console.warn('Community completion event unavailable:',error)}
 }
}
const statsNum=n=>n!==null&&n!==undefined&&n!==''&&Number.isFinite(Number(n))&&Number(n)>=0?Number(n):null;
const statsFmt=n=>Number(n).toLocaleString('ru-RU');
const COMMUNITY_LIFETIME_CACHE_KEY='mzp_community_lifetime_stats_v1';
const COMMUNITY_LIFETIME_CHECK_KEY='mzp_community_lifetime_checked_v2';
let allTimeCommunity=null,allTimeLoading=false,allTimeFetchedAt=0;
try{
 const stored=JSON.parse(profileStore.getItem(COMMUNITY_LIFETIME_CACHE_KEY)||'null');
 if(stored?.data&&typeof stored.data==='object')allTimeCommunity=stored.data;
 allTimeFetchedAt=Number(stored?.fetchedAt)||0;
}catch(error){console.warn('Lifetime community cache unavailable:',error)}

const statFrames=new WeakMap();
function showStatValue(id,value){
 const el=$(id),n=statsNum(value),target=n===null?'—':statsFmt(n).replace(/\s/g,' ');
 if(el.textContent===target)return;
 cancelAnimationFrame(statFrames.get(el));
 const from=statsNum(el.textContent.replace(/\s/g,''));
 el.textContent=target;
 el.style.setProperty('--digits',target.length);
 el.removeAttribute('data-frame');
 if(n===null||from===null||n<=from||!el.offsetWidth||el.closest('[aria-hidden=true]')||preferredScroll()==='instant')return;
 // The accessible value stays final while the visual counter catches up.
 const start=performance.now();
 function tick(now){
  const t=Math.min(1,Math.max(0,(now-start)/300));
  if(t===1){el.removeAttribute('data-frame');return}
  el.dataset.frame=statsFmt(Math.round(from+(n-from)*(1-(1-t)**3))).replace(/\s/g,' ');
  statFrames.set(el,requestAnimationFrame(tick));
 }
 tick(start);
}
function parseCommunityTotals(result){
 const root=Array.isArray(result)?result[0]:result;
 if(!root||typeof root!=='object')return null;
 const obj=root.all_time||root.lifetime||root.totals||root;
 const pick=(...fields)=>{for(const key of fields){const n=statsNum(obj[key]);if(n!==null)return n}return null};
 const o={zikr:pick('zikr_repeats','total_zikr_repeats'),azkar:pick('azkar_repeats','total_azkar_repeats','azkar_completed','total_azkar_completed'),users:pick('unique_users','total_users','active_users')};
 return [o.zikr,o.azkar,o.users].some(n=>n===null)?null:o;
}
function countedAdhkarIds(){
 if(!PUSH_PROJECT_URL)return new Set(stand.catalog().filter(x=>x.content_type==='adhkar').map(x=>x.slug));
 return new Set([...BUILTIN_ADHKAR.morning,...BUILTIN_ADHKAR.evening].map(x=>x.id));
}
function personalAllTime(dbSource=db,knownIds){
 const db=dbSource;
 const dayKey=k=>/^\d{4}-\d{2}-\d{2}$/.test(k);
 const items=Array.isArray(db.items)?db.items:[];
 const keys=[...new Set([...Object.keys(db.history||{}),...items.flatMap(x=>Object.keys(x.counts||{}))])].filter(dayKey);
 const zikrs={};
 for(const date of keys){const n=statsNum(db.history?.[date]);zikrs[date]=n===null?items.reduce((sum,x)=>sum+Math.max(0,Number(x.counts?.[date])||0),0):n}
 const azkars={};
 const goals=knownIds||countedAdhkarIds();
 for(const [date,values] of Object.entries(db.adhkarCounts||{}))if(dayKey(date)&&values&&typeof values==='object')azkars[date]=Object.entries(values).filter(([id,n])=>goals.has(id)).reduce((sum,[id,n])=>sum+Math.max(0,Number(n)||0),0);
 for(const x of items.filter(x=>x.group==='morning'||x.group==='evening'))for(const [date,n] of Object.entries(x.counts||{}))if(dayKey(date))azkars[date]=(azkars[date]||0)+Math.max(0,Number(n)||0);
 const active=new Set([...Object.entries(zikrs).filter(([,n])=>n>0).map(([k])=>k),...Object.entries(azkars).filter(([,n])=>n>0).map(([k])=>k)]);
 const today=communityDateKey();
 return {zikrs,azkars,zikr:Object.values(zikrs).reduce((a,b)=>a+b,0),azkar:Object.values(azkars).reduce((a,b)=>a+b,0),days:active.size,todayZikr:zikrs[today]||0,todayAzkar:azkars[today]||0};
}
let recoveredPersonalStats=null,recoveredPersonalUser=null,recoveredPersonalRequest=0;
async function loadRecoveredPersonalStats(){
 const request=++recoveredPersonalRequest;
 recoveredPersonalStats=null;recoveredPersonalUser=null;renderAllTime();
 try{
  if(!cloudClient||!navigator.onLine)return;
  const {data:sessionData}=await cloudClient.auth.getSession();
  const uid=sessionData?.session?.user?.id;
  if(!uid)return;
  const {data,error}=await cloudClient.rpc('get_my_recovered_stats');
  const {data:current}=await cloudClient.auth.getSession();
  if(error||request!==recoveredPersonalRequest||current?.session?.user?.id!==uid)return;
  recoveredPersonalStats=data;recoveredPersonalUser=uid;renderAllTime();window.dispatchEvent(new Event('mzp-personal-stats-ready'));
 }catch(error){console.warn('Recovered personal stats unavailable',error)}
}
function renderAllTime(){
 const all=allTimeCommunity||{};
 showStatValue('globalZikrTotal',all.zikr);
 showStatValue('globalAzkarTotal',all.azkar);
 showStatValue('globalUsersTotal',all.users);
}
