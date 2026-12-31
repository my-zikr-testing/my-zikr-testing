const COMMUNITY_TIME_ZONE='Europe/Moscow';
const communityCalendar=new Intl.DateTimeFormat('en-CA',{timeZone:COMMUNITY_TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'});
function communityDateKey(){return communityCalendar.format(new Date())}
const COMMUNITY_DAILY_CACHE_KEY='mzp_community_daily_stats_v1';
// Shared totals may be up to a minute old; this never delays local or cloud writes.
const COMMUNITY_DAILY_TTL_MS=60*1000,COMMUNITY_DAILY_RETRY_MS=30*1000;
let communityLastShownDay='',communityLastAttempt=null,communityStatsLoading=false;
function applyCommunityDaily(data){
 const nums=[statsNum(data?.zikr_repeats),statsNum(data?.azkar_repeats??data?.azkar_completed),statsNum(data?.active_users)];
 if(nums.some(x=>x===null))return false;
 ['azZikr','azRead','azPeople'].forEach((id,i)=>showStatValue(id,nums[i]));
 return true;
}
async function loadDailyCommunityStats(){
 const date=communityDateKey();
 let cachedForToday=false;
 try{
  const snapshot=JSON.parse(profileStore.getItem(COMMUNITY_DAILY_CACHE_KEY)||'null');
  if(snapshot?.date===date&&applyCommunityDaily(snapshot.data)){
   communityLastShownDay=date;
   cachedForToday=true;
   // Кэш нужен для мгновенного отображения, но не должен замораживать дневные цифры до полуночи.
   const age=Date.now()-Number(snapshot.fetchedAt);
   const fresh=age>=0&&age<COMMUNITY_DAILY_TTL_MS;
   if(fresh)return;
  }
 }catch(error){console.warn('Community statistics cache unreadable:',error)}
 if(!cachedForToday&&communityLastShownDay!==date){
  communityLastShownDay=date;
  ['azZikr','azRead','azPeople'].forEach(id=>showStatValue(id,null));
 }
 if(document.hidden||communityStatsLoading||!navigator.onLine)return;
 const now=Date.now(),attemptAge=now-(communityLastAttempt?.at??0);
 // Day-specific throttling must not suppress the first read after Moscow midnight.
 if(communityLastAttempt?.date===date&&attemptAge>=0&&attemptAge<communityLastAttempt.delay)return;
 communityStatsLoading=true;
 communityLastAttempt={date,at:now,delay:COMMUNITY_DAILY_RETRY_MS};
 try{
  const response=await fetch(COMMUNITY_STATS_URL+'get_community_stats',{method:'POST',headers:{'Content-Type':'application/json','apikey':PUSH_ANON_KEY},body:'{}',cache:'no-store'});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();
  if(date!==communityDateKey())return;
  if(!applyCommunityDaily(data))throw new Error('Invalid community statistics');
  const fetchedAt=Date.now();
  communityLastShownDay=date;
  // Throttle successful reads even when browser storage is unavailable or full.
  communityLastAttempt={date,at:fetchedAt,delay:COMMUNITY_DAILY_TTL_MS};
  try{profileStore.setItem(COMMUNITY_DAILY_CACHE_KEY,JSON.stringify({date,data,fetchedAt}))}catch(error){console.warn('Community statistics cache unavailable:',error)}
 }catch(error){console.warn('Daily community statistics unavailable:',error)}
 finally{
  communityStatsLoading=false;
  // If a slow response crosses a day while the stats are visible, refresh the
  // new date now instead of waiting for the next 15-second UI tick.
  if(date!==communityDateKey()&&!document.hidden&&navigator.onLine&&
     (currentPage==='dashboard'||currentPage==='adhkar'))void loadDailyCommunityStats();
 }
}
