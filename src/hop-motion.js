// One continuous presentation timeline for a game move. Each integer step
// lands exactly at its real square, then the next arc continues seamlessly.
import {TRACK,LANE,globalSquare,GATE_PROGRESS} from './board.js';
import {viewPosition} from './view.js';
import {PACE} from './timing.js';
import {PIECE_LAYOUT} from './model-config.js';
export const YARD_YAW=PIECE_LAYOUT.yardYaw;
export function yawForStep(from,to){
 const dr=to[0]-from[0],dc=to[1]-from[1];return dr||dc?(-Math.atan2(dr,dc)||0):YARD_YAW;
}
const equal=(a,b)=>a[0]===b[0]&&a[1]===b[1];
export function restYaw(frame,color,turns=0){
 const facing=(from,to)=>yawForStep(viewPosition(from,turns),viewPosition(to,turns));
 if(frame.zone==='yard')return YARD_YAW;
 const p=frame.position;
 if(frame.zone==='home'){
  const lane=LANE[color],index=lane.findIndex(q=>equal(p,q));
  if(index<0)return YARD_YAW;
  return index===5?facing(lane[4],lane[5]):facing(p,lane[index+1]);
 }
 const track=TRACK.findIndex(q=>equal(p,q));
 if(track<0)return YARD_YAW;
 return facing(p,track===globalSquare(color,GATE_PROGRESS)?LANE[color][0]:TRACK[(track+1)%TRACK.length]);
}
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const turn=(a,b,t)=>a+angleDelta(a,b)*smooth(t);
const pct=n=>((n+.5)/15*100)+'%';
export const TRACK_WIDTH=PIECE_LAYOUT.trackWidth,YARD_WIDTH=PIECE_LAYOUT.yardWidth;
const widthOf=frame=>frame.zone==='yard'?YARD_WIDTH:TRACK_WIDTH;
// During a move the ghost has a fixed percentage width. Express lift in
// units of that same box so resizing the board also scales the whole arc.
export const motionTransform=(lift=0,scale=1,box=0)=>{
 const height=box&&lift?lift*100/box+'%':lift+'px';
 return 'translate(-50%, -50%) translateY('+height+') scale('+scale+')';
};
export function hopTimeline(motion,cell=44,turns=0,strike=false){
 const path=motion.path.map(frame=>({...frame,position:viewPosition(frame.position,turns)})),segments=Math.max(0,path.length-1);
 const duration=motion.kind==='release'?PACE.release:motion.kind==='home'?PACE.home:PACE.step;
 const box=cell*15*widthOf(path[0])/100;
 const height=cell*(motion.kind==='release' ? 1.02 : motion.kind==='home' ? .41 : .34);
 const directions=Array.from({length:segments},(_,i)=>yawForStep(path[i].position,path[i+1].position));
 const initial=restYaw(motion.path[0],motion.color,turns),final=restYaw(motion.path.at(-1),motion.color,turns);
 const finalHeight=strike?Math.max(height,Math.min(cell*.69,(path.at(-1).position[0]+.22)*cell)):height;
 const frames=[];
 // These samples approximate a smooth sine arc without enlarging/squashing
 // the physical figurine. Horizontal velocity stays almost constant.
 const samples=Array.from({length:17},(_,i)=>i/16);
 for(let i=0;i<segments;i++)for(const t of samples){
  if(i&&t===0)continue;
  const a=path[i],b=path[i+1],s=motion.kind==='release'?smooth(t):t;
  // Keep forward velocity between contacts and ease through the corners.
  const coordinate=axis=>{
   const u=a.position[axis],v=b.position[axis];
   if(motion.kind==='release')return u+(v-u)*s;
   const prev=path[i-1]?.position[axis]??(2*u-v),next=path[i+2]?.position[axis]??(2*v-u);
   return u+(v-u)*smooth(t)+.5*t*(1-t)*((v-prev)*(1-t)-(next-u)*t);
  };
  const r=coordinate(0),c=coordinate(1);
  const lift=t===0||t===1?0:-(i===segments-1?finalHeight:height)*Math.pow(Math.sin(Math.PI*t),1.28);
  const width=widthOf(a)+(widthOf(b)-widthOf(a))*s;
  frames.push({left:pct(c),top:pct(r),width:width+'%',transform:motionTransform(lift,1,box),offset:(i+t)/segments});
 }
 return {frames,cell,directions,initial,final,segments,height,finalHeight,strike,release:motion.kind==='release',stepMs:duration,duration:duration*segments};
}
export function hopPose(timeline,progress){
 const {directions,initial,final,segments}=timeline;
 if(!segments)return {yaw:final,tilt:0,lift:0};
 const p=clamp(progress);if(p===1)return {yaw:final,tilt:0,lift:0};
 const phase=p*segments,i=Math.min(segments-1,Math.floor(phase)),t=phase-i;
 const dir=directions[i];let yaw=dir;
 // Give a right-angle turn time on both sides of the contact.
 const blend=.35;
 if(timeline.release)yaw=turn(initial,final,t);
 else if(t<blend)yaw=i===0?turn(initial,dir,t/blend):turn(directions[i-1],dir,(t+blend)/(2*blend));
 else if(t>1-blend)yaw=i===segments-1?turn(dir,final,(t-1+blend)/blend):turn(dir,directions[i+1],(t-1+blend)/(2*blend));
 const last=i===segments-1;
 return {yaw,tilt:-Math.sin(2*Math.PI*t)*(last&&timeline.strike ? .26 : .065),lift:(last?timeline.finalHeight:timeline.height)*Math.pow(Math.sin(Math.PI*t),1.28)};
}
