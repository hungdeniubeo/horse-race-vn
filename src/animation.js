import {makeHorseArt,yawForStep,YARD_YAW} from './horse-art.js';
import {COLORS} from './board.js';
import {stepSound,releaseSound,captureSound,homeSound} from './effects.js';
const pct=n=>((n+.5)/15*100)+'%';
const styleFrame=(frame)=>({left:pct(frame.position[1]),top:pct(frame.position[0]),width:frame.zone==='yard'?'9.5%':'5.5%'});
const transform=(lift=0,scale=1,rotation=0)=>'translate(-50%, -50%) translateY('+lift+'px) scale('+scale+') rotate('+rotation+'deg)';
const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function setFrame(el,frame){Object.assign(el.style,styleFrame(frame));el.classList.toggle('yardpiece',frame.zone==='yard');}
function ghost(board,piece){
 const el=document.createElement('div');el.className='horse motion-ghost';el.setAttribute('aria-hidden','true');
 el.style.setProperty('--team',COLORS[piece.color].hex);el.style.setProperty('--soft',COLORS[piece.color].soft);el.append(makeHorseArt(piece.color));
 const number=document.createElement('span');number.className='horse-num';number.textContent=piece.horse+1;el.append(number);
 el.setAttribute('data-yaw',String(YARD_YAW));setFrame(el,piece.from);board.append(el);return el;
}
async function animate(el,frames,options,signal){
 if(signal.aborted)return;
 if(!el.animate||reduced()){Object.assign(el.style,frames.at(-1));return;}
 const anim=el.animate(frames,options);const cancel=()=>anim.cancel();signal.addEventListener('abort',cancel,{once:true});
 try{await anim.finished;}catch{}finally{signal.removeEventListener('abort',cancel);anim.cancel();}
}
async function hop(el,a,b,duration,high,signal){
 el.setAttribute('data-yaw',String(yawForStep(a.position,b.position)));
 const start=styleFrame(a),end=styleFrame(b),mid={left:pct((a.position[1]+b.position[1])/2),top:pct((a.position[0]+b.position[0])/2),width:a.zone===b.zone?start.width:'7%'};
 await animate(el,[{...start,transform:transform()},{...mid,transform:transform(-high,1.14,-4),offset:.47},{...end,transform:transform(0,.94,0),offset:.88},{...end,transform:transform()}],{duration,easing:'linear',fill:'none'},signal);
 if(!signal.aborted)setFrame(el,b);
}
function impact(board,at,signal){
 const el=document.createElement('div');el.className='motion-impact';el.style.left=pct(at[1]);el.style.top=pct(at[0]);
 el.innerHTML='<span class="motion-shock"></span><span class="motion-spark">✦</span><span class="motion-hit-label">BỊ ĐÁ!</span>';
 board.append(el);
 // Small board shake only at contact, no layout shift.
 const shake=animate(board,[{transform:'translate(0,0)'},{transform:'translate(-3px,1px)'},{transform:'translate(3px,-2px)'},{transform:'translate(-2px,1px)'},{transform:'translate(0,0)'}],{duration:220,easing:'ease-out'},signal);
 const remove=()=>el.remove();signal.addEventListener('abort',remove,{once:true});
 setTimeout(()=>{remove();signal.removeEventListener('abort',remove);},700);
 return shake;
}
async function retreat(el,piece,signal){
 el.setAttribute('data-spin','1');
 const a=styleFrame(piece.from),b=styleFrame(piece.to);
 const mid={left:pct(piece.from.position[1]*.46+piece.to.position[1]*.54),top:pct(piece.from.position[0]*.46+piece.to.position[0]*.54),width:'7.5%'};
 await animate(el,[{...a,transform:transform()},{...a,transform:transform(-8,1.2,0),offset:.12},{...mid,transform:transform(-35,.85,0),offset:.52},{...b,transform:transform(-6,1.08,0),offset:.88},{...b,transform:transform(0,1,0)}],{duration:520,easing:'cubic-bezier(.23,.65,.3,1)',fill:'none'},signal);
 if(!signal.aborted)setFrame(el,piece.to);
}
export async function playMotion(board,motion,signal){
 if(signal.aborted)return;
 const mover=ghost(board,motion),victims=motion.captures.map(c=>({piece:c,element:ghost(board,c)}));
 try{
  for(let i=1;i<motion.path.length&&!signal.aborted;i++){
   const release=motion.kind==='release',home=motion.kind==='home';
   // The last hop always ends at the real square; play the contact sound on landing.
   if(release)releaseSound();
   await hop(mover,motion.path[i-1],motion.path[i],release?400:home?245:125,release?29:home?16:11,signal);
   if(!signal.aborted&&!release){if(home)homeSound();else stepSound(i);}
  }
  if(victims.length&&!signal.aborted){
   captureSound();impact(board,motion.to.position,signal);
   mover.classList.add('motion-landing');
   await Promise.all(victims.map(({piece,element})=>retreat(element,piece,signal)));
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
