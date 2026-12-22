const COMMUNITY_DAILY_CACHE_KEY='mzp_community_daily_stats_v1';
let communityLastShownDay='',communityLastAttempt=0;
function applyCommunityDaily(data){
 const nums=[statsNum(data?.zikr_repeats),statsNum(data?.azkar_repeats??data?.azkar_completed),statsNum(data?.active_users)];
 if(nums.some(x=>x===null))return false;
 ['totalMetric','zikrMetric','streakMetric','azZikr','azRead','azPeople'].forEach((id,i)=>$(id).textContent=statsFmt(nums[i%3]));
 if($('statsExpandButton').getAttribute('aria-expanded')==='true')renderAllTime();
 return true;
}
async function loadCommunityStats(){
 if(!PUSH_PROJECT_URL){stand.refreshStats();return}
 const date=communityDateKey();
 let cachedForToday=false;
 try{
  const snapshot=JSON.parse(profileStore.getItem(COMMUNITY_DAILY_CACHE_KEY)||'null');
  if(snapshot?.date===date&&applyCommunityDaily(snapshot.data)){
   communityLastShownDay=date;
   cachedForToday=true;
   // Кэш нужен для мгновенного отображения, но не должен замораживать дневные цифры до полуночи.
   const age=Date.now()-Number(snapshot.fetchedAt);
   const fresh=age>=0&&age<15000;
   if(fresh)return;
  }
 }catch(error){console.warn('Community statistics cache unreadable:',error)}
 if(!cachedForToday&&communityLastShownDay!==date){
  communityLastShownDay=date;
  ['totalMetric','zikrMetric','streakMetric','azZikr','azRead','azPeople'].forEach(id=>$(id).textContent='—');
 }
 if(communityStatsLoading||!navigator.onLine||Date.now()-communityLastAttempt<15000)return;
 communityStatsLoading=true;communityLastAttempt=Date.now();
 try{
  const response=await fetch(COMMUNITY_STATS_URL+'get_community_stats',{method:'POST',headers:{'Content-Type':'application/json','apikey':PUSH_ANON_KEY},body:'{}',cache:'no-store'});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();
  if(date!==communityDateKey())return;
  if(!applyCommunityDaily(data))throw new Error('Invalid community statistics');
  try{profileStore.setItem(COMMUNITY_DAILY_CACHE_KEY,JSON.stringify({date,data,fetchedAt:Date.now()}))}catch(error){console.warn('Community statistics cache unavailable:',error)}
 }catch(error){console.warn('Daily community statistics unavailable:',error)}
 finally{communityStatsLoading=false}
}
const COMMUNITY_TIME_ZONE='Europe/Moscow';
const communityCalendar=new Intl.DateTimeFormat('en-CA',{timeZone:COMMUNITY_TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'});
function communityDateKey(){return communityCalendar.format(new Date())}
