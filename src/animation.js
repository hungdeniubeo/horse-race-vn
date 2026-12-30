import {makeHorseArt} from './horse-art.js';
import {hopTimeline,restYaw,motionTransform,TRACK_WIDTH,YARD_WIDTH} from './hop-motion.js';
import {COLORS} from './board.js';
import {viewPosition} from './view.js';
import {stepSound,releaseSound,captureSound,captureLandingSound,soundStatus,homeSound} from './effects.js';
import {CAPTURE_RETREAT_MS,CAPTURE_IMPACT_MS,waitUntil} from './timing.js';
const pct=n=>((n+.5)/15*100)+'%';
const styleFrame=(frame,turns)=>{const [r,c]=viewPosition(frame.position,turns);return {left:pct(c),top:pct(r),width:(frame.zone==='yard'?YARD_WIDTH:TRACK_WIDTH)+'%'};};
const transform=motionTransform;
const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function setFrame(el,frame,turns){Object.assign(el.style,styleFrame(frame,turns));el.classList.toggle('yardpiece',frame.zone==='yard');}
function ghost(board,piece,turns){
 const el=document.createElement('div');el.className='horse motion-ghost';el.setAttribute('aria-hidden','true');
 el.style.setProperty('--team',COLORS[piece.color].hex);el.style.setProperty('--soft',COLORS[piece.color].soft);el.append(makeHorseArt(piece.color));
 el.setAttribute('data-yaw',String(restYaw(piece.from,piece.color,turns)));setFrame(el,piece.from,turns);board.append(el);return el;
}
function applyFinal(el,frame){
 const {offset,easing,...styles}=frame;Object.assign(el.style,styles);
}
async function animate(el,frames,options,signal){
 if(signal.aborted||!frames.length)return;
 if(!el.animate||reduced()){applyFinal(el,frames.at(-1));return;}
 const anim=el.animate(frames,{...options,fill:'both'});const cancel=()=>anim.cancel();signal.addEventListener('abort',cancel,{once:true});
 try{
  await anim.finished;
  // Commit the landed layout BEFORE removing the animation, so there is no
  // intervening frame at the original square.
  if(!signal.aborted)applyFinal(el,frames.at(-1));
 }catch{}finally{signal.removeEventListener('abort',cancel);anim.cancel();}
}
async function moveAlongPath(board,el,motion,signal,turns,late=0){
 const cell=(board.clientWidth||660)/15,timeline=hopTimeline(motion,cell,turns);
 if(!timeline.segments)return;
 // Late observers still visit every square, but shorten the approach so
 // contact and sound converge on the same shared presentation time.
 const duration=Math.max(timeline.duration*.45,timeline.duration-Math.max(0,late));
 const release=motion.kind==='release',home=motion.kind==='home';
 el.hopTimeline=timeline;
 if(release)releaseSound();
 const timers=[],played=new Set();
 const land=i=>{if(signal.aborted||played.has(i)||release)return;played.add(i);if(home)homeSound();else stepSound(i);};
 if(!release&&!reduced())for(let i=1;i<=timeline.segments;i++)timers.push(setTimeout(()=>land(i),Math.max(0,i*duration/timeline.segments-4)));
 try{
  await animate(el,timeline.frames,{duration,easing:'linear'},signal);
  if(!signal.aborted){land(timeline.segments);setFrame(el,motion.to,turns);el.setAttribute('data-yaw',String(timeline.final));}
 }finally{
  timers.forEach(clearTimeout);delete el.hopTimeline;
 }
}
function effectAt(board,at,className,html,signal,turns,life){
 const [r,c]=viewPosition(at,turns),el=document.createElement('div');
 el.className=className;el.style.left=pct(c);el.style.top=pct(r);el.innerHTML=html;el.setAttribute('aria-hidden','true');board.append(el);
 const remove=()=>{clearTimeout(timer);el.remove();signal.removeEventListener('abort',remove);};
 const timer=setTimeout(remove,life);signal.addEventListener('abort',remove,{once:true});return el;
}
function impact(board,at,signal,turns,color){
 const stars=Array.from({length:6},(_,i)=>{
  const angle=(i*60-90)*Math.PI/180,icon=i%2?'✦':'★';
  return '<span class="capture-star" style="--sx:'+Math.cos(angle).toFixed(3)+';--sy:'+Math.sin(angle).toFixed(3)+';--spin:'+(i%2?75:-75)+'deg;--star-delay:'+i*14+'ms">'+icon+'</span>';
 }).join('');
 const el=effectAt(board,at,'motion-impact','<span class="motion-shock"></span><span class="capture-flash"></span>'+stars+'<span class="capture-pop">BỐP!</span>',signal,turns,CAPTURE_IMPACT_MS);
 el.style.setProperty('--impact-team',COLORS[color].hex);
 // A tiny localized impact plus subtle whole-board recoil, no layout change.
 return animate(board,[{transform:'translate(0,0)'},{transform:'translate(-2px,1px)'},{transform:'translate(2px,-1px)'},{transform:'translate(-1px,0)'},{transform:'translate(0,0)'}],{duration:220,easing:'ease-out'},signal);
}
function landing(board,piece,signal,turns){
 const el=effectAt(board,piece.to.position,'capture-home','<i></i><i></i><i></i><span></span>',signal,turns,500);
 el.style.setProperty('--impact-team',COLORS[piece.color].hex);
}
async function retreat(board,el,piece,signal,turns){
 el.setAttribute('data-spin','1');el.classList.add('capture-victim');
 el.captureYaw={from:restYaw(piece.from,piece.color,turns),to:restYaw(piece.to,piece.color,turns)};
 const a=styleFrame(piece.from,turns),b=styleFrame(piece.to,turns);
 const from=viewPosition(piece.from.position,turns),to=viewPosition(piece.to.position,turns),dr=to[0]-from[0],dc=to[1]-from[1],length=Math.hypot(dr,dc)||1;
 const cell=(board.clientWidth||660)/15,high=Math.min(42,cell*.78),mid={left:pct(from[1]+dc*.58),top:pct(from[0]+dr*.58),width:'7.1%'};
 const nudge={...a,left:pct(from[1]+dc/length*.32),top:pct(from[0]+dr/length*.32)};
 await animate(el,[{...a,transform:transform()},{...nudge,transform:transform(-cell*.18,1.07),offset:.14},{...mid,transform:transform(-high,.88),offset:.53},{...b,transform:transform(-cell*.10,1.03),offset:.90},{...b,transform:transform(0,1)}],{duration:CAPTURE_RETREAT_MS,easing:'cubic-bezier(.23,.65,.3,1)'},signal);
 if(!signal.aborted){setFrame(el,piece.to,turns);el.setAttribute('data-yaw',String(el.captureYaw.to));landing(board,piece,signal,turns);}delete el.captureYaw;
}
export async function playMotion(board,motion,signal,turns=0,{id,startAt,now=Date.now}={}){
 if(signal.aborted)return;
 const mover=ghost(board,motion,turns),victims=motion.captures.map(c=>({piece:c,element:ghost(board,c,turns)}));
 try{
  // Ghosts already cover the original pieces, so waiting for the common
  // timeline never makes a horse disappear from the board.
  if(victims.length&&startAt)await waitUntil(startAt,now,signal);
  if(signal.aborted)return;
  // Split only at actual impacts. A full double can hit at either or both stops.
  const path=motion.path;
  let start=0;
  for(let end=1;end<path.length&&!signal.aborted;end++){
   const to=path[end],[r,c]=to.position;
   const hit=victims.filter(({piece})=>piece.from.position[0]===r&&piece.from.position[1]===c);
   if(!hit.length&&end<path.length-1)continue;
   const leg={...motion,from:path[start],to,path:path.slice(start,end+1)};
   const late=start===0&&victims.length&&startAt?Math.max(0,now()-startAt):0;
   if(start)mover.classList.remove?.('motion-landing');
   await moveAlongPath(board,mover,leg,signal,turns,late);
   start=end;
   if(!hit.length||signal.aborted)continue;
   const sounded=captureSound(),sound=sounded?'scheduled':soundStatus();
   if(board.dataset){board.dataset.lastCaptureId=String(id??'local');board.dataset.lastCaptureAt=String(Math.round(now()));board.dataset.lastCaptureSound=sound;}
   impact(board,to.position,signal,turns,motion.color);
   mover.classList.add('motion-landing');
   const bounce=animate(mover,[{transform:transform()},{transform:transform(-3,1.07),offset:.43},{transform:transform(0,1)}],{duration:240,easing:'ease-out'},signal);
   await Promise.all([bounce,...hit.map(({piece,element})=>retreat(board,element,piece,signal,turns))]);
   if(!signal.aborted){
    const landed=captureLandingSound();
    if(board.dataset){board.dataset.lastCaptureLanded=String(id??'local');board.dataset.lastCaptureLandingSound=landed?'scheduled':soundStatus();}
   }
  }
 }finally{mover.remove();victims.forEach(v=>v.element.remove());}
}
export function turnEffect(card){if(reduced()||!card.animate)return;card.animate([{boxShadow:'0 0 0 0 #e5bc5e80'},{boxShadow:'0 0 0 7px #e5bc5e20'},{boxShadow:'0 0 0 0 #e5bc5e00'}],{duration:500});}
export function winEffect(board){
 if(reduced())return;
 const wrap=document.createElement('div');wrap.className='motion-confetti';wrap.setAttribute('aria-hidden','true');
 for(let i=0;i<24;i++){const p=document.createElement('i');p.style.left=(10+(i*37)%80)+'%';p.style.background=COLORS[i%4].hex;p.style.setProperty('--dx',((i*31)%180-90)+'px');p.style.animationDelay=(i%6*50)+'ms';wrap.append(p);}
 board.append(wrap);setTimeout(()=>wrap.remove(),1800);
}
