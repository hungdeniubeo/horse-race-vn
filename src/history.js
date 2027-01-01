// Keep the live payload small. A roll and its chosen move share one record.
// Totals cover the whole match, even when old entries have rolled off.
export function blankStats(){
 return {rolls:0,kicks:0,hit:0,low:0,blocked:0,insurance:0};
}
function totals(s){
 return s.stats??=s.players.map(blankStats);
}
function add(s,item){
 s.records??=[];
 s.records.unshift(item);
 if(s.records.length>100)s.records.pop();
}
export function recordRoll(s,blocked){
 const stats=totals(s)[s.turn];
 stats.rolls++;
 if(blocked)stats.blocked++;
 add(s,{round:s.round,id:s.turn,dice:[...s.dice],...(blocked?{blocked:true}:{})});
}
export function recordMove(s,move,insured){
 const all=totals(s),player=all[s.turn],horse=s.players[s.turn].horses[move.horse];
 const last=s.records?.[0];
 const entry={horse:move.horse,kind:move.kind};
 if(move.kind==='home'){
  entry.step=move.step;
  if(horse.zone==='track'&&move.step<=2){player.low++;entry.low=true;}
 }else if(move.kind==='track')entry.distance=move.progress-horse.progress;
 if(insured){entry.insured=true;player.insurance++;}
 if(move.capture.length){
  player.kicks+=move.capture.length;
  entry.victims=move.capture.map(c=>{all[c.player].hit++;return [c.player,c.horse];});
 }
 if(!insured&&last?.dice&&last.id===s.turn&&!last.kind&&!last.blocked)Object.assign(last,entry);
 else add(s,{round:s.round,id:s.turn,...entry});
}
export function historyLines(s){
 if(!s.records?.length)return s.log||[];
 return s.records.map(m=>{
  const parts=['Vòng '+m.round,s.players[m.id].name];
  if(m.insured)parts.push('Bảo hiểm');
  if(m.dice)parts.push(m.dice.join(' + '));
  if(m.blocked)parts.push('Kẹt nước');
  if(m.kind)parts.push('Ngựa '+(m.horse+1)+(m.kind==='release'?' ra quân':m.kind==='home'?' lên bậc '+m.step:' tiến '+m.distance+' ô'));
  if(m.low)parts.push('Lọt hố');
  for(const [id,h] of m.victims||[])parts.push('Đá ngựa '+(h+1)+' của '+s.players[id].name);
  if(m.rank)parts.push('Về hạng '+m.rank);
  return parts.join(' · ');
 });
}
