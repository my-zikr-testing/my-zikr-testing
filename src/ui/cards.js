// Compare the values used to draw each row, never translated DOM text or mutable profiles.
// Detached cards can be collected even after a catalog or account change.
const paintedCards=new WeakMap();
function renderCards(list,rows){
 if(list.children.length!==rows.length){
  list.innerHTML=rows.map(row=>row.draw(row)).join('');
  rows.forEach((row,i)=>paintedCards.set(list.children[i],row));
  return;
 }
 rows.forEach((row,i)=>{
  const card=list.children[i],prev=paintedCards.get(card);
  if(prev&&prev.draw===row.draw&&Object.keys(row).every(key=>row[key]===prev[key]))return;
  card.outerHTML=row.draw(row);
  paintedCards.set(list.children[i],row);
 });
}
