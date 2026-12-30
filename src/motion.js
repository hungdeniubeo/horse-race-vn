import {position} from './board.js';
// Shared presentation metadata; the game engine remains the authority for legal moves.
function frame(player,horse,index){return {zone:horse.zone,position:position(player,horse,index)};}
export function describeMove(before,choice,after){
 const p=before.players[before.turn],i=choice.horse,h=p.horses[i],next=after.players[p.id].horses[i];
 const from=frame(p,h,i),to=frame(p,next,i);
 const path=[from];
 if(choice.kind==='track')for(let n=h.progress+1;n<=next.progress;n++)path.push(frame(p,{zone:'track',progress:n},i));
 else if(choice.kind==='home'){
  for(let n=(h.zone==='home'?h.step:0)+1;n<=next.step;n++)path.push(frame(p,{zone:'home',step:n},i));
 }else path.push(to);
 const captures=choice.capture.map(c=>{
  const victim=before.players[c.player],origin=frame(victim,victim.horses[c.horse],c.horse),dest=frame(victim,after.players[c.player].horses[c.horse],c.horse);
  return {player:c.player,horse:c.horse,color:victim.color,position:origin.position,from:origin,to:dest};
 });
 return {kind:choice.kind,player:p.id,horse:i,color:p.color,from,to,path,captures};
}
export const pieceKey=(p,h)=>p+'-'+h;
export function motionPieces(motion){return [motion,...motion.captures];}
export function motionOverrides(jobs){
 const overrides=new Map();
 for(const job of jobs)if(job.type==='move'&&job.motion)for(const piece of motionPieces(job.motion)){
  const key=pieceKey(piece.player,piece.horse);if(!overrides.has(key))overrides.set(key,piece.from);
 }
 return overrides;
}
