/* ============ level / streak ============ */
const lvlNeed=l=>100+ (l-1)*60;
function levelInfo(){let xp=D.xp,l=1;while(xp>=lvlNeed(l)){xp-=lvlNeed(l);l++;}return{level:l,cur:xp,need:lvlNeed(l)};}
function streak(){
  const days=new Set(D.logs.map(g=>g.date));let s=0;const d=new Date();
  if(!days.has(today()))d.setDate(d.getDate()-1);
  while(days.has(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`)){s++;d.setDate(d.getDate()-1);}
  return s;
}
