import {flightPlan,flightFrames,flightRibbon,KICK_BOUNCE_MS,KICK_RECOIL_MS,KICK_SHAKE_MS} from './kick-motion.js';
import {makeHorseArt,wakeHorseBoard} from './horse-art.js';
import {hopTimeline,hopPose,restYaw,motionTransform,TRACK_WIDTH,YARD_WIDTH} from './hop-motion.js';
import {PIECE_LAYOUT} from './model-config.js';
import {COLORS,LANE} from './board.js';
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
 el.style.setProperty('--team',COLORS[piece.color].hex);el.style.setProperty('--soft',COLORS[piece.color].soft);el.append(makeHorseArt(piece.color,true));
 el.setAttribute('data-yaw',String(restYaw(piece.from,piece.color,turns)));setFrame(el,piece.from,turns);board.append(el);return el;
}
function applyFinal(el,frame){
 const {offset,easing,...styles}=frame;Object.assign(el.style,styles);
}
// A translate percentage is relative to the original ghost box. Unlike
// pixel offsets this also tracks orientation changes midway through a kick.
export function relativeFrames(frames){
 const start=frames[0],width=parseFloat(start.width);
 const delta=(v,origin)=>(parseFloat(v)-parseFloat(origin))*100/width;
 return frames.map(f=>({offset:f.offset,transform:'translate('+delta(f.left,start.left)+'%,'+delta(f.top,start.top)+'%) '+f.transform+' scale('+(parseFloat(f.width)/width)+')'}));
}
async function animate(el,frames,options,signal){
 if(signal.aborted||!frames.length)return;
 if(!el.animate||reduced()){applyFinal(el,frames.at(-1));return;}
 const keys=frames[0].left&&el.parentElement?relativeFrames(frames):frames;
 const anim=el.animate(keys,{...options,fill:'both'});el.motionAnimation=anim;wakeHorseBoard(el.parentElement);const cancel=()=>anim.cancel();signal.addEventListener('abort',cancel,{once:true});
 try{
  await anim.finished;
  // Commit the landed layout BEFORE removing the animation, so there is no
  // intervening frame at the original square.
  if(!signal.aborted)applyFinal(el,frames.at(-1));
 }catch{}finally{delete el.motionAnimation;wakeHorseBoard(el.parentElement);signal.removeEventListener('abort',cancel);anim.cancel();}
}
async function moveAlongPath(board,el,motion,signal,turns,late=0,strike=false){
 const cell=(board.clientWidth||660)/15,timeline=hopTimeline(motion,cell,turns,strike);
 if(!timeline.segments)return;
 // Late observers still visit every square, but shorten the approach so
 // contact and sound converge on the same shared presentation time.
 const duration=Math.max(timeline.duration*.88,timeline.duration-Math.max(0,late));
 const release=motion.kind==='release',home=motion.kind==='home';
 el.hopTimeline=timeline;
 if(release){
  releaseSound(duration);
  if(!reduced())launch(board,motion,timeline,duration,turns,signal);
 }
 const timers=[],played=new Set();
 const land=i=>{if(signal.aborted||played.has(i)||release||(strike&&i===timeline.segments))return;played.add(i);if(home){
   const [r,c]=motion.path[i].position;
   const lane=board.querySelector?.('[data-lane="'+r+'-'+c+'"]');
   if(lane){lane.classList.add('arrived');lane.onanimationend=e=>{if(e.animationName==='lane-glow')lane.classList.remove('arrived');};}
   homeSound(lane?.classList.contains('six'));
  }else stepSound(i);};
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
 el.dismissEffect=remove;const timer=setTimeout(remove,life);signal.addEventListener('abort',remove,{once:true});return el;
}
// Project the same arc as the piece, including the changing foot height.
function launch(board,motion,timeline,duration,turns,signal){
 const points=timeline.frames.map(f=>{
  const base=.09+(PIECE_LAYOUT.yardFoot-.09)*(1-f.offset);
  const y=parseFloat(f.top)+parseFloat(f.width)*base-hopPose(timeline,f.offset).lift/timeline.cell*100/15;
  return (parseFloat(f.left)*15).toFixed(2)+' '+(y*15).toFixed(2);
 });
 const stroke='<path d="M'+points.join(' L')+'" pathLength="100" />';
 const ribbon=effectAt(board,motion.from.position,'launch-trail','<svg viewBox="0 0 1500 1500">'+stroke+stroke+'</svg>',signal,turns,duration+110);
 ribbon.style.left=ribbon.style.top='0';
 ribbon.style.setProperty('--flight-ms',duration+'ms');
 ribbon.style.setProperty('--trail-team',COLORS[motion.color].hex);
 // Light column and dust at the socket the horse leaves.
 const pad=effectAt(board,motion.from.position,'launch-pad','<b></b>'+'<i></i>'.repeat(6),signal,turns,620);
 pad.style.setProperty('--trail-team',COLORS[motion.color].hex);
}
// The same ground marker telegraphs a possible capture and an incoming hit.
export const kickCue='<i aria-hidden="true"></i><b aria-hidden="true"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14"/><path d="M16 8V17 M16 23V23.2"/></svg></b>';
function incoming(board,piece,turns,signal){
 return effectAt(board,piece.from.position,'kick-warning',kickCue,signal,turns,5000);
}
function impact(board,at,signal,turns,color,combo,victim,launchHit){
 const [r,c]=viewPosition(at,turns),[yr,yc]=viewPosition(victim.to.position,turns);
 const stars=Array.from({length:launchHit?7:combo?6:4},(_,i)=>{
  const a=(i/(launchHit?7:combo?6:4)*2+.18)*Math.PI;
  return '<i class="capture-star" style="--sx:'+Math.cos(a).toFixed(3)+';--sy:'+Math.sin(a).toFixed(3)+';--spin:'+(i%2?85:-70)+'deg;--delay:'+i*16+'ms"></i>';
 }).join('');
 const burst='<svg viewBox="0 0 120 120" class="kick-burst"><path fill="#ff9336" stroke="#77320e" stroke-width="2" stroke-linejoin="round" d="M59 3 69 34 94 17 85 43 116 38 91 62 115 77 84 78 93 107 66 89 53 117 46 86 15 103 30 74 2 68 30 55 8 30 43 39Z"/><path fill="#fff197" d="M60 21 67 46 82 35 77 52 98 48 80 61 95 71 74 70 83 91 64 78 55 98 49 76 30 88 42 67 19 65 42 56 26 42 52 51Z"/></svg>';
 const label=launchHit?'ĐÁ NGAY!':combo?'ĐÁ ĐÔI!':'BỐP!';
 const el=effectAt(board,at,'motion-impact',burst+'<span class="motion-shock"></span>'+stars+'<strong class="capture-pop">'+label+'</strong>',signal,turns,CAPTURE_IMPACT_MS);
 el.classList.toggle('combo',combo);
 el.classList.toggle('launch-hit',launchHit);
 el.style.setProperty('--impact-team',COLORS[color].hex);
 // Put the lettering opposite the flight and clamp it inside the board.
 const x=Math.max(1.7,Math.min(12.3,c+(yc>c?-.88:.88)));
 const y=Math.max(.7,Math.min(13.3,r+(r<1.7||yr<r&&r<12?1.28:-1.48)));
 el.style.setProperty('--pop-x',(x-c)*100+'%');el.style.setProperty('--pop-y',(y-r)*100+'%');
 const strength=combo?3.1:2.1;
 const shake=[0,1,-.85,.43,-.2,0].map(k=>({transform:'translate('+k*strength+'px,'+(-.55*k*strength)+'px)'}));
 return animate(board,shake,{duration:KICK_SHAKE_MS,easing:'ease-out'},signal);
}
function landing(board,piece,signal,turns){
 const el=effectAt(board,piece.to.position,'capture-home','<i></i><i></i><i></i><span></span><b>✦</b><b>★</b><b>✦</b>',signal,turns,790);
 el.style.setProperty('--impact-team',COLORS[piece.color].hex);
}
async function recoil(mover,leg,turns,cell,combo,signal){
 const [,start]=viewPosition(leg.path.at(-2).position,turns),[,end]=viewPosition(leg.to.position,turns);
 const direction=end<start?-1:1,height=cell*(combo ? .29 : .21);
 mover.recoil={direction,height};
 try{
  await animate(mover,[{transform:transform()},{transform:transform(cell*.045,.87),offset:.18},
   {transform:transform(-height,1.13,cell*15*TRACK_WIDTH/100),offset:.54},{transform:transform(0,.98),offset:.88},
   {transform:transform()}],{duration:KICK_RECOIL_MS,easing:'linear'},signal);
 }finally{delete mover.recoil;}
}
async function retreat(board,el,piece,signal,turns,combo){
 const cell=(board.clientWidth||660)/15,plan=flightPlan(piece,turns,cell,combo);
 el.style.zIndex='53';el.flight=plan;
 el.classList.add('capture-spin');el.style.setProperty('--flight-ms',CAPTURE_RETREAT_MS+'ms');
 const trail=effectAt(board,piece.from.position,'kick-trail',flightRibbon(plan),signal,turns,CAPTURE_RETREAT_MS);
 trail.style.left=trail.style.top='0';
 trail.style.setProperty('--trail-team',COLORS[piece.color].hex);
 trail.style.setProperty('--flight-ms',CAPTURE_RETREAT_MS+'ms');
 try{
  await animate(el,flightFrames(plan),{duration:CAPTURE_RETREAT_MS,easing:'linear'},signal);
 }finally{delete el.flight;trail.dismissEffect();}
 if(signal.aborted)return;
 setFrame(el,piece.to,turns);el.setAttribute('data-yaw',String(plan.to));
 landing(board,piece,signal,turns);
}
async function settle(el,cell,signal){
 el.settling=cell*.19;
 await animate(el,[{transform:transform(0,.91)},{transform:transform(-cell*.19,1.03,cell*15*YARD_WIDTH/100),offset:.39},
  {transform:transform(0,.96),offset:.8},{transform:transform()}],{duration:KICK_BOUNCE_MS,easing:'ease-out'},signal);
 delete el.settling;el.style.zIndex='5';
}
export function arrival(board,motion,signal,turns){
 if(reduced()||signal.aborted||!['home','release'].includes(motion.kind))return;
 const [r,c]=motion.to.position;
 const six=motion.kind==='home'&&LANE[motion.color][5].join(',')===[r,c].join(',');
 const crown=six?'<svg class="crown" viewBox="0 0 42 30"><path stroke="#9c4f16" stroke-linejoin="round" stroke-width="2" fill="#ffd451" d="M6 25 2 6 13 13 21 2 29 13 40 6 36 25Z"/><path stroke="#fffaad" stroke-width="3" d="M8 21H34"/><path fill="#fff7d0" d="m21 8 4 6-4 5-4-5Z"/></svg>':'';
 const home=motion.kind==='home',count=six?10:6;
 // Outlined stars fly out in a ring, so the horse never hides them.
 const stars=Array.from({length:count},(_,i)=>'<svg class="spark" viewBox="0 0 24 24" style="--a:'+(i*360/count+18)+'deg;--r:'+(i%2?-250:-340)+'%;--s:'+(i%2?.7:1)+';--t:'+(i%3*45)+'ms"><path d="M12 2l3 6.300 6.900.9-5 4.800 1.200 6.900L12 17.600l-6.100 3.300L7.100 14l-5-4.800L9 8.300z"/></svg>').join('');
 const halo=effectAt(board,motion.to.position,'milestone',stars+(home?'':'<i></i>'.repeat(6))+crown,signal,turns,six?1150:850);
 halo.style.setProperty?.('--trail-team',COLORS[motion.color].hex);
 halo.classList.toggle('home-arrival',home);halo.classList.toggle('six',six);
 halo.classList.toggle('launch-arrival',motion.kind==='release');
}
export async function playMotion(board,motion,signal,turns=0,{id,startAt,now=Date.now}={}){
 if(signal.aborted)return;
 const mover=ghost(board,motion,turns),victims=motion.captures.map(c=>({piece:c,element:ghost(board,c,turns)}));
 try{
  // Use the room's existing presentation lead to telegraph the first hit.
  let warning=victims.length&&!reduced()?incoming(board,victims[0].piece,turns,signal):null;
  if(victims.length&&startAt)await waitUntil(startAt,now,signal);
  if(signal.aborted)return;
  // Split only at actual impacts. A full double can hit at either or both stops.
  const path=motion.path;
  let start=0,hits=0;
  for(let end=1;end<path.length&&!signal.aborted;end++){
   const to=path[end],[r,c]=to.position;
   const hit=victims.filter(({piece})=>piece.from.position[0]===r&&piece.from.position[1]===c);
   if(!hit.length&&end<path.length-1)continue;
   const leg={...motion,from:path[start],to,path:path.slice(start,end+1)};
   const late=start===0&&victims.length&&startAt?Math.max(0,now()-startAt):0;
   if(start)mover.classList.remove?.('motion-landing');
   if(hit.length&&!warning&&!reduced())warning=incoming(board,hit[0].piece,turns,signal);
   await moveAlongPath(board,mover,leg,signal,turns,late,hit.length>0);
   warning?.dismissEffect();warning=null;
   start=end;
   if(!hit.length||signal.aborted){
    if(end===path.length-1)arrival(board,motion,signal,turns);
    continue;
   }
   const combo=++hits>1;
   const sounded=captureSound(combo,signal),sound=sounded?'scheduled':soundStatus();
   if(board.dataset){board.dataset.lastCaptureId=String(id??'local');board.dataset.lastCaptureAt=String(Math.round(now()));board.dataset.lastCaptureSound=sound;}
   const cell=(board.clientWidth||660)/15;
   mover.classList.add('motion-landing');
   await Promise.all([
    impact(board,to.position,signal,turns,motion.color,combo,hit[0].piece,leg.kind==='release'),
    recoil(mover,leg,turns,cell,combo,signal),
    ...hit.map(({piece,element})=>retreat(board,element,piece,signal,turns,combo))
   ]);
   if(reduced())await waitUntil(Date.now()+215,Date.now,signal);
   if(!signal.aborted){
    const landed=captureLandingSound(combo,signal);
    await Promise.all(hit.map(({element})=>settle(element,cell,signal)));
    if(signal.aborted)return;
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