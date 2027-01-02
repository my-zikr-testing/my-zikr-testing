// Standalone Scriptable source. No network, file access or code downloaded at runtime.
function scriptableCard(model) {
 const w = new ListWidget();
 const lock = String(config.widgetFamily || '').startsWith('accessory');
 const compact = config.widgetFamily === 'accessoryInline' || config.widgetFamily === 'accessoryCircular';
 const now = Date.now();
 const event = model.events.find(e => e.at > now);
 const count = model.count && (!lock || model.showLocked) && now < model.expires ? model.count : null;
 w.url = model.url;
 if (!lock) {
  w.backgroundColor = new Color(model.dark ? '#102649' : '#e5f4ff');
  if (model.image) w.backgroundImage = Image.fromData(Data.fromBase64String(model.image));
  w.setPadding(14,14,14,14);
 }
 function text(value,size,bold,lines=1) {
  const item=w.addText(value);
  item.font=bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  item.minimumScaleFactor=0.65;
  item.lineLimit=lines;
  if (!lock) item.textColor=new Color(model.dark?'#f4f9ff':'#102f55');
 }
 if (!lock) { text('☾ ✦  AZKAR',11,true); w.addSpacer(6); }
 if (!compact) text(model.title,lock?12:14,true,lock?1:2);
 if (!lock) w.addSpacer();
 if (event) {
  if (model.id==='timer' && !compact) {
   const timer=w.addDate(new Date(event.at));
   timer.applyTimerStyle();
   timer.font=Font.boldSystemFont(lock?19:28);
   timer.minimumScaleFactor=0.6;
   if(!lock)timer.textColor=new Color(model.dark?'#f4f9ff':'#102f55');
   text(event.label+' · '+event.time,12,false);
  } else {
   text(compact?event.label+' '+event.time:event.time,lock?17:30,true);
   if (!compact) text(event.label,13,false);
  }
  w.refreshAfterDate=new Date(event.at+1000);
 } else if (model.id==='verse') {
  if(!lock && config.widgetFamily!=='small') text(model.verse,14,false,5);
  text('Аль-Бакара · 152',lock?13:14,true,2);
 } else if (count) {
  text(count.value+' / '+count.max,lock?19:27,true);
  if (!lock) text(model.stamp,11,false);
  if(model.id!=='reading')w.refreshAfterDate=new Date(model.expires);
 } else {
  text(compact?'AZKAR':'Открыть AZKAR',lock?13:17,true,2);
  if(!lock && ['timer','prayer'].includes(model.id))text('Обнови расписание',12,false,2);
 }
 Script.setWidget(w);
 if(config.runsInApp) return model.locked ? w.presentAccessoryRectangular() : w.presentMedium();
}
