const COMMUNITY_TIME_ZONE='Europe/Moscow';
const communityCalendar=new Intl.DateTimeFormat('en-CA',{timeZone:COMMUNITY_TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'});
function communityDateKey(){return communityCalendar.format(new Date())}
