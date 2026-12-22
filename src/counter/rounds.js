function periodKey(){return communityDateKey()}
function getCount(x,key=periodKey()){return Number(x.counts?.[key]||0)}
// Номер текущего круга определяется по минимальному числу полностью завершённых наборов среди всех зикров.
function completedZikrRounds(key=periodKey()){
 if(!Array.isArray(db.items)||!db.items.length)return 0;
 let minimum=Infinity;
 for(const x of db.items){
  const rounds=Math.floor(getCount(x,key)/Math.max(1,Number(x.target)||1));
  minimum=Math.min(minimum,rounds);
 }
 return minimum;
}
function currentZikrRound(key=periodKey()){return completedZikrRounds(key)+1}
function getRoundCount(x,round=currentZikrRound(),total=getCount(x)){
 const target=Math.max(1,Number(x.target)||1);
 return Math.max(0,Math.min(target,total-(round-1)*target));
}
function pct(x,round,count=getRoundCount(x,round)){
 return count>=x.target?100:Math.min(99,Math.round(count/Math.max(1,x.target)*100));
}
