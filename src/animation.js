import {makeHorseArt} from './horse-art.js';
import {hopTimeline,restYaw,motionTransform,TRACK_WIDTH,YARD_WIDTH} from './hop-motion.js';
import {COLORS} from './board.js';
import {viewPosition} from './view.js';
import {stepSound,releaseSound,captureSound,homeSound} from './effects.js';
const pct=n=>((n+.5)/15*100)+'%';
const styleFrame=(frame,turns)=>{const [r,c]=viewPosition(frame.position,turns);return {left:pct(c),top:pct(r),width:(frame.zone==='yard'?YARD_WIDTH:TRACK_WIDTH)+'%'};};
const transform=motionTransform;
const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function setFrame(el,frame,turns){Object.assign(el.style,styleFrame(frame,turns));el.classList.toggle('yardpiece',frame.zone==='yard');}
function ghost(board,piece,turns){
 const el=document.createElement('div');el.className='horse motion-ghost';el.setAttribute('aria-hidden','true');
 el.style.setProperty('--team',COLORS[piece.color].hex);el.style.setProperty('--soft',COLORS[piece.color].soft);el.append(makeHorseArt(piece.color));
 const number=document.createElement('span');number.className='horse-num';number.textContent=piece.horse+1;el.append(number);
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
async function moveAlongPath(board,el,motion,signal,turns){
 const cell=(board.clientWidth||660)/15,timeline=hopTimeline(motion,cell,turns);
 if(!timeline.segments)return;
 const release=motion.kind==='release',home=motion.kind==='home';
 el.hopTimeline=timeline;
 if(release)releaseSound();
 const timers=[],played=new Set();
 const land=i=>{if(signal.aborted||played.has(i)||release)return;played.add(i);if(home)homeSound();else stepSound(i);};
 if(!release&&!reduced())for(let i=1;i<=timeline.segments;i++)timers.push(setTimeout(()=>land(i),Math.max(0,i*timeline.stepMs-4)));
 try{
  await animate(el,timeline.frames,{duration:timeline.duration,easing:'linear'},signal);
  if(!signal.aborted){land(timeline.segments);setFrame(el,motion.to,turns);el.setAttribute('data-yaw',String(timeline.final));}
 }finally{
  timers.forEach(clearTimeout);delete el.hopTimeline;
 }
}
function impact(board,at,signal,turns){
 at=viewPosition(at,turns);
 const el=document.createElement('div');el.className='motion-impact';el.style.left=pct(at[1]);el.style.top=pct(at[0]);
 el.innerHTML='<span class="motion-shock"></span>'+Array.from({length:5},(_,i)=>{
  const angle=(i*72-90)*Math.PI/180;
  return '<span class="capture-star" style="--sx:'+Math.cos(angle).toFixed(3)+';--sy:'+Math.sin(angle).toFixed(3)+';--spin:'+(i%2?75:-75)+'deg;--star-delay:'+i*18+'ms">✦</span>';
 }).join('');
 el.setAttribute('aria-hidden','true');
 board.append(el);
 // Small board shake only at contact, no layout shift.
 const shake=animate(board,[{transform:'translate(0,0)'},{transform:'translate(-3px,1px)'},{transform:'translate(3px,-2px)'},{transform:'translate(-2px,1px)'},{transform:'translate(0,0)'}],{duration:220,easing:'ease-out'},signal);
 const remove=()=>el.remove();signal.addEventListener('abort',remove,{once:true});
 setTimeout(()=>{remove();signal.removeEventListener('abort',remove);},700);
 return shake;
}
async function retreat(el,piece,signal,turns){
 el.setAttribute('data-spin','1');
 el.captureYaw={from:restYaw(piece.from,piece.color,turns),to:restYaw(piece.to,piece.color,turns)};
 const a=styleFrame(piece.from,turns),b=styleFrame(piece.to,turns);
 const midpoint=viewPosition(piece.from.position.map((n,i)=>n*.46+piece.to.position[i]*.54),turns);
 const mid={left:pct(midpoint[1]),top:pct(midpoint[0]),width:'7.5%'};
 await animate(el,[{...a,transform:transform()},{...a,transform:transform(-8,1.2,0),offset:.12},{...mid,transform:transform(-35,.85,0),offset:.52},{...b,transform:transform(-6,1.08,0),offset:.88},{...b,transform:transform(0,1,0)}],{duration:520,easing:'cubic-bezier(.23,.65,.3,1)',fill:'none'},signal);
 if(!signal.aborted){setFrame(el,piece.to,turns);el.setAttribute('data-yaw',String(el.captureYaw.to));}delete el.captureYaw;
}
export async function playMotion(board,motion,signal,turns=0){
 if(signal.aborted)return;
 const mover=ghost(board,motion,turns),victims=motion.captures.map(c=>({piece:c,element:ghost(board,c,turns)}));
 try{
  await moveAlongPath(board,mover,motion,signal,turns);
  if(victims.length&&!signal.aborted){
   captureSound();impact(board,motion.to.position,signal,turns);
   mover.classList.add('motion-landing');
   await Promise.all(victims.map(({piece,element})=>retreat(element,piece,signal,turns)));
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
