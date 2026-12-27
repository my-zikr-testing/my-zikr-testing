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
let communityStatsLoading=false;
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

function showStatValue(id,value){
 const el=$(id),n=statsNum(value);
 el.classList.toggle('longStat',n>=100000);
 // Allow long numbers to wrap only between groups of thousands.
 el.textContent=n===null?'—':statsFmt(n).replace(/\s/g,' ');
}
function statsGauge(id,day,total){
 const a=statsNum(day),b=statsNum(total);
 $(id).style.width=a!==null&&b!==null&&b>0?Math.min(100,Math.max(0,100*a/b))+'%':'0%';
}
function parseCommunityTotals(result){
 const root=Array.isArray(result)?result[0]:result;
 if(!root||typeof root!=='object')return null;
 const obj=root.all_time||root.lifetime||root.totals||root;
 const pick=(...fields)=>{for(const key of fields){const n=statsNum(obj[key]);if(n!==null)return n}return null};
 const o={zikr:pick('zikr_repeats','total_zikr_repeats'),azkar:pick('azkar_repeats','total_azkar_repeats','azkar_completed','total_azkar_completed'),users:pick('unique_users','total_users','active_users')};
 return [o.zikr,o.azkar,o.users].every(n=>n===null)?null:o;
}
function personalAllTime(dbSource=db,knownIds){
 const db=dbSource;
 const dayKey=k=>/^\d{4}-\d{2}-\d{2}$/.test(k);
 const items=Array.isArray(db.items)?db.items:[];
 const keys=[...new Set([...Object.keys(db.history||{}),...items.flatMap(x=>Object.keys(x.counts||{}))])].filter(dayKey);
 const zikrs={};
 for(const date of keys){const n=statsNum(db.history?.[date]);zikrs[date]=n===null?items.reduce((sum,x)=>sum+Math.max(0,Number(x.counts?.[date])||0),0):n}
 const azkars={};
 const goals=knownIds||new Set(stand.catalog().filter(x=>x.content_type==='adhkar').map(x=>x.slug));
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
 const today=['azZikr','azRead','azPeople'].map(id=>statsNum($(id).textContent.replace(/\s/g,''))),all=allTimeCommunity||{};
 for(const [index,name,total] of [[0,'Zikr',all.zikr],[1,'Azkar',all.azkar],[2,'Users',all.users]]){
  showStatValue('global'+name+'Total',total);
  $('global'+name+'Today').textContent='Сегодня: '+(today[index]===null?'—':statsFmt(today[index]));
  statsGauge('global'+name+'Gauge',today[index],total);
 }
 const p=personalAllTime();
 if(recoveredPersonalStats&&recoveredPersonalUser===cloudUser?.id){for(const key of ['zikr','azkar','days'])p[key]=Math.max(p[key],statsNum(recoveredPersonalStats[key])||0)}
 for(const [id,n] of [['myZikrTotal',p.zikr],['myAzkarTotal',p.azkar],['myDaysTotal',p.days]])showStatValue(id,n);
 $('myZikrToday').textContent='Сегодня: '+statsFmt(p.todayZikr);
 $('myAzkarToday').textContent='Сегодня: '+statsFmt(p.todayAzkar);
 statsGauge('myZikrGauge',p.todayZikr,p.zikr);statsGauge('myAzkarGauge',p.todayAzkar,p.azkar);
}
