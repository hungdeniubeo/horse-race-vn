// Shared by the WebGL renderer, the SVG fallback and the comet trail.
// Coordinates are in board cells until the very last projection.
import {angleDelta,restYaw,TRACK_WIDTH,YARD_WIDTH,motionTransform} from './hop-motion.js';
import {viewPosition} from './view.js';
const HOLD=.065;
const clamp=n=>Math.min(1,Math.max(0,n));
const smooth=n=>n*n*(3-2*n);
const pct=n=>((n+.5)/15*100)+'%';
export const KICK_BOUNCE_MS=195;
export const KICK_RECOIL_MS=310;
export const KICK_SHAKE_MS=185;

export function flightPlan(piece,turns,cell,combo){
 const [r,c]=viewPosition(piece.from.position,turns),[y,x]=viewPosition(piece.to.position,turns);
 const dr=y-r,dc=x-c,d=Math.hypot(dr,dc)||1;
 // Bend toward the interior, so edge hits don't swing outside the board.
 const side=((7-c)*dr-(7-r)*dc>=0?1:-1);
 const bend=side*Math.min(1.1,d*.18);
 const from=restYaw(piece.from,piece.color,turns),to=restYaw(piece.to,piece.color,turns);
 return {cell,r,c,y,x,dr,dc,bowX:bend*dr/d,bowY:-bend*dc/d,
   height:Math.min(2.35,1.05+d*.079+(combo ? .36 : 0)),
   from,to,turn:angleDelta(from,to)+side*Math.PI*2*(combo?2:1)};
}
export function flightPose(plan,progress){
 const {cell,r,c,dr,dc,bowX,bowY,height,from,to,turn}=plan;
 // A brief contact hold, ballistic rise, then a fast descent into the stall.
 const t=clamp((progress-HOLD)/(1-HOLD)),arc=4*t*(1-t);
 const x=c+dc*t+bowX*arc,ground=r+dr*t+bowY*arc;
 // Soft ceiling at the top rail avoids a flat spot in the flight.
 const clearance=Math.max(.06,ground+.06),rise=height*arc;
 const h=rise/Math.pow(1+(rise/clearance)**4,.25);
 const scale=1-.10*Math.sin(Math.min(1,progress/.13)*Math.PI)+.12*arc;
 return {x,y:ground-h,lift:h*cell,yaw:t===1?to:from+turn*smooth(t),
  tilt:Math.sign(turn)*arc*(.48+.3*Math.sin(2*Math.PI*t)),yardWeight:t,
  width:TRACK_WIDTH+(YARD_WIDTH-TRACK_WIDTH)*t,scale};
}
export function flightFrames(plan){
 // Sample the exact instant the horse leaves the impact hold. Otherwise a
 // linear keyframe can start the retreat while the model is still recoiling.
 const samples=[0,HOLD/2,HOLD,...Array.from({length:56},(_,i)=>HOLD+(1-HOLD)*(i+1)/56)];
 return samples.map(offset=>{
  const p=flightPose(plan,offset);
  return {left:pct(p.x),top:pct(p.y+p.lift/plan.cell),width:p.width+'%',
   transform:motionTransform(-p.lift,p.scale,plan.cell*15*TRACK_WIDTH/100),offset};
 });
}
export function flightRibbon(plan){
 // One short, tapered trail, drawn behind the model and erased as it flies.
 const coords=Array.from({length:29},(_,i)=>{
  const {x,y}=flightPose(plan,HOLD+(1-HOLD)*i/28);
  return ((x+.5)*100).toFixed(1)+' '+((y+.5)*100).toFixed(1);
 });
 const d='M'+coords.join(' L');
 return '<svg viewBox="0 0 1500 1500" fill="none"><path d="'+d+'" pathLength="100"/><path d="'+d+'" pathLength="100"/></svg>';
}
