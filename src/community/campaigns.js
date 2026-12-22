let adVisitorFallbackId='';
function getAdVisitorId(){
 try{
  let id=profileStore.getItem('mzp_ad_visitor_id');
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id||'')){
   id=window.crypto?.randomUUID?window.crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,ch=>{const r=Math.random()*16|0;return(ch==='x'?r:(r&3|8)).toString(16)});
   profileStore.setItem('mzp_ad_visitor_id',id);
  }
  return id;
 }catch(_){
  if(!adVisitorFallbackId)adVisitorFallbackId=window.crypto?.randomUUID?window.crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,ch=>{const r=Math.random()*16|0;return(ch==='x'?r:(r&3|8)).toString(16)});
  return adVisitorFallbackId;
 }
}
function trackAdCampaignEvent(campaignId,eventType){
 if(!appServices()||!navigator.onLine)return;
 appServices().rpc('log_ad_campaign_event',{p_campaign_id:campaignId,p_event_type:eventType,p_visitor_id:getAdVisitorId()})
  .then(({error})=>{if(error)console.warn('Ad event tracking failed:',error)})
  .catch(error=>console.warn('Ad event tracking failed:',error));
}
function publicCampaignUrl(value){
 try{
  const url=new URL(value);
  return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url.href:'';
 }catch(_){return ''}
}
let campaignRequest=null;
const campaignObservers=new Set();
async function loadPublicAdCampaigns(){
 if(!appServices()||!navigator.onLine||leavingAccount)return;
 if(!campaignRequest)campaignRequest=refreshCampaigns().finally(()=>{campaignRequest=null});
 return campaignRequest;
}
async function refreshCampaigns(){
 try{
  const {data,error}=await appServices().rpc('get_active_ad_campaigns');
  if(error)throw error;
  if(leavingAccount)return;
  for(const stop of campaignObservers)stop();
  campaignObservers.clear();
  const campaigns=Array.isArray(data)?data:[];
  const slots={home:$('publicAdsHome'),zikr:$('publicAdsZikr'),azkar:$('publicAdsAzkar')};
  Object.values(slots).forEach(node=>{if(node)node.replaceChildren()});
  campaigns.forEach(c=>{
   if(!c||!Object.hasOwn(slots,c.placement))return;
   const slot=slots[c.placement],target=publicCampaignUrl(c.target_url),image=publicCampaignUrl(c.image_url);
   if(!slot||!c.title||!target)return;
   const card=document.createElement('a');card.className='publicAdCard';card.href=target;card.target='_blank';card.rel='noopener noreferrer sponsored';card.setAttribute('aria-label','Реклама: '+c.title);
   card.addEventListener('click',()=>trackAdCampaignEvent(c.id,'click'));
   let content='';
   if(image)content+='<img class="publicAdImage" src="'+esc(image)+'" alt="'+esc(c.title)+'" loading="lazy" referrerpolicy="no-referrer">';
   content+='<div class="publicAdContent"><span class="publicAdLabel">РЕКЛАМА</span><strong class="publicAdTitle">'+esc(c.title)+'</strong>'+(c.body?'<p class="publicAdBody">'+esc(c.body)+'</p>':'')+'<span class="publicAdOpen">Подробнее ↗</span></div>';
   card.innerHTML=content;slot.appendChild(card);
   if('IntersectionObserver' in window){
    let timer=null,recorded=false;
    const observer=new IntersectionObserver(entries=>{
     if(!card.isConnected)return;
     const entry=entries[0];
     if(entry.isIntersecting&&entry.intersectionRatio>=0.5&&!recorded&&!timer){
      timer=setTimeout(()=>{
       recorded=true;
       stop();
       campaignObservers.delete(stop);
       if(card.isConnected)trackAdCampaignEvent(c.id,'impression');
      },1000);
     }else if((!entry.isIntersecting||entry.intersectionRatio<0.5)&&timer){clearTimeout(timer);timer=null}
    },{threshold:[0.5]});
    const stop=()=>{clearTimeout(timer);observer.disconnect()};
    campaignObservers.add(stop);
    observer.observe(card);
   }else{
    trackAdCampaignEvent(c.id,'impression');
   }
  });
 }catch(error){console.warn('Public ad feed unavailable:',error)}
}
