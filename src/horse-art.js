// DOM hit targets are independent of the graphics layer; the board paints
// the actual indexed equine mesh using one transparent WebGL canvas.
import {GLScene,decodeHorse,mul,rx,ry,rz,radians,transformVec} from './webgl.js';
import {flightPose} from './kick-motion.js';
import {CLASSIC_MESH} from './classic-mesh.js';
import {COLORS} from './board.js';
import {PIECE_LAYOUT,CLASSIC_STYLE,HORSE_COLORS} from './model-config.js';
import {YARD_YAW,hopPose} from './hop-motion.js';
export {YARD_YAW,yawForStep,restYaw} from './hop-motion.js';
export {HORSE_COLORS} from './model-config.js';
// Flat emblem for the navigation and profile controls only.
const iconMarkup='<svg viewBox="0 0 48 52" aria-hidden="true"><path fill="currentColor" stroke="var(--piece-edge)" stroke-width="2" stroke-linejoin="round" d="M11 43Q10 32 21 23L12 27Q8 29 5 24L17 9L15 3L24 8C38 10 43 26 38 43Z"/><path stroke="var(--piece-edge)" fill="none" stroke-width="2.4" stroke-linecap="round" d="M27 12Q36 18 35 30"/><rect x="8" y="41" width="33" height="7" rx="3" fill="currentColor" stroke="var(--piece-edge)" stroke-width="2"/><circle cx="18" cy="15" r="1.6" fill="#fff6e2"/></svg>';
export function makeHorseArt(color,boardPiece=false){
 const el=document.createElement('span');
 el.className='horse-art';if(!boardPiece)el.innerHTML=iconMarkup;el.style?.setProperty('--team',COLORS[color]?.hex||COLORS[0].hex);el.setAttribute('data-model-color',String(color));el.setAttribute('aria-hidden','true');
 return el;
}
// Keep the profile legible when moving directly up/down the board. This is
// a visual-only camera bias, not a change to the movement direction.
export function profileYaw(yaw,bias=CLASSIC_STYLE.profileBias){return yaw+bias*Math.sin(yaw);}
const controllers=new WeakMap();
export function wakeHorseBoard(board){controllers.get(board)?.schedule();}
// The base of each sculpt, not its bounding box, is the physical contact
// point. Center that point on the square at every angle and during hops.
export function meshFoot(mesh){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<mesh.vertices.length;i+=7)if(mesh.vertices[i+6]===2)
  for(let j=0;j<3;j++){min[j]=Math.min(min[j],mesh.vertices[i+j]);max[j]=Math.max(max[j],mesh.vertices[i+j]);}
 return [(min[0]+max[0])/2,min[1],(min[2]+max[2])/2];
}
export function groundedOrigin(footX,footY,scale,rotation,foot){
 const [x,y]=transformVec(rotation,foot);
 return {x:footX-x*scale,y:footY+y*scale};
}
// Narrow the footprint of the horse in every orientation. Keep its height
// and the center of its base fixed. This mesh is decoded once per module.
const HORSE_WIDTH=0.87;
const mesh=decodeHorse(CLASSIC_MESH),foot=meshFoot(mesh);
const vertices=mesh.vertices;
for(let i=0;i<vertices.length;i+=7){
 vertices[i]=foot[0]+(vertices[i]-foot[0])*HORSE_WIDTH;
 vertices[i+2]=foot[2]+(vertices[i+2]-foot[2])*HORSE_WIDTH;
 // Transform normals by the inverse transpose for correct lighting.
 const nx=vertices[i+3]/HORSE_WIDTH,ny=vertices[i+4],nz=vertices[i+5]/HORSE_WIDTH;
 const len=Math.hypot(nx,ny,nz)||1;
 vertices[i+3]=nx/len;
 vertices[i+4]=ny/len;
 vertices[i+5]=nz/len;
}
const camera=rx(radians(PIECE_LAYOUT.cameraPitch));
function canvas(cls){
 const el=document.createElement('canvas');el.className=cls;el.setAttribute('aria-hidden','true');return el;
}
function drawShadows(layer,r,models,settings){
 const ctx=layer.getContext('2d');if(!ctx)return;
 const dpr=Math.min(globalThis.devicePixelRatio||1,1.75),w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
 if(layer.width!==w)layer.width=w;if(layer.height!==h)layer.height=h;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,r.width,r.height);
 for(const m of models){
  const flight=Math.min(1,m.lift/(m.scale*.95)),rx=m.scale*settings.shadowWidth*HORSE_WIDTH*(1-.20*flight),ry=rx*.27;
  const x=m.footX+1,y=m.footY+m.lift+2;
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(20,34,25,'+(.27-.13*flight)+')');g.addColorStop(.58,'rgba(20,34,25,.12)');g.addColorStop(1,'rgba(20,34,25,0)');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
}
function poses(tokens,r){
 const models=[],settings=CLASSIC_STYLE;
  for(const token of tokens){
   const node=token.firstElementChild;
   if(token.classList.contains('motion-hidden'))continue;
   const box=token.getBoundingClientRect(),c=Number(node.getAttribute('data-model-color'))||0;
   if(!box.width||!box.height)continue;
   let yaw=Number(token.getAttribute('data-yaw')??YARD_YAW),tilt=0,lift=0,yardWeight=token.classList.contains('yardpiece')?1:0;
   if(token.classList.contains('motion-ghost')){
    const a=token.motionAnimation;
    const p=a?.effect?.getComputedTiming()?.progress??0;
    if(token.settling){lift=token.settling*Math.sin(Math.PI*p);}
    else if(token.flight){({yaw,tilt,lift,yardWeight}=flightPose(token.flight,p));}
    else if(token.recoil){
     tilt=token.recoil.direction*.34*Math.sin(2*Math.PI*p)*(1-p);
     lift=token.recoil.height*Math.sin(Math.PI*Math.max(0,(p-.18)/.82));
    }
    else if(token.hopTimeline){({yaw,tilt,lift}=hopPose(token.hopTimeline,p));if(token.hopTimeline.release)yardWeight=1-p;}
   }
   const cell=token.flight?.cell||token.hopTimeline?.cell;
   if(cell)lift*=r.width/(1.16*15*cell);
   const size=Math.min(box.width,box.height);
   // Uniform model scale: preserve the sculpture proportions in every zone.
   const scale=r.width/1.16*PIECE_LAYOUT.trackWidth/100*settings.scale;
   const base=.09+(PIECE_LAYOUT.yardFoot-.09)*yardWeight;
   const footX=box.left-r.left+box.width/2,footY=box.top-r.top+box.height/2+size*base;
   const rotation=mul(mul(camera,ry(profileYaw(yaw,settings.profileBias))),rz(tilt));
   models.push({token,base,size,footX,footY,scale,c,rotation,yaw,lift,glow:token.classList.contains('valid')?1:0,z:+(token.style.zIndex||0)|| (token.classList.contains('motion-ghost')?50:5)});
  }
  models.sort((a,b)=>a.z-b.z||a.y-b.y);
 return models;
}
export function attachHorseBoard(board){
 for(const [key,value] of Object.entries({'--track-piece-width':PIECE_LAYOUT.trackWidth,'--yard-piece-width':PIECE_LAYOUT.yardWidth}))board.style.setProperty(key,value+'%');
 // The socket grid spans four of the fifteen board cells.
 board.style.setProperty('--socket-y',PIECE_LAYOUT.yardFoot*PIECE_LAYOUT.yardWidth*15/4+'%');
 board.style.setProperty('--yard-foot',PIECE_LAYOUT.yardFoot*100+'%');
 const previous=controllers.get(board);
 if(previous){board.append(...previous.layers);previous.refresh();return previous;}
 // One GPU context. Snapshot stationary geometry only when its layout changes.
 const shadow=canvas('board-shadow'),parked=canvas('board-mesh parked'),layer=canvas('board-mesh moving');
 const layers=[shadow,parked,layer];board.append(...layers);
 const scene=new GLScene(layer),ctx=parked.getContext('2d');
 let dirty=true,frame=0;
 function schedule(){
  if(!frame&&!document.hidden)frame=requestAnimationFrame(paint);
 }
 function refresh(){dirty=true;schedule();}
 // The browser compositor moves each piece even between JS frames. Render
 // only its current 3D pose into a small local canvas. All moving pieces
 // share one WebGL context and a single row of equally sized viewports.
 function renderPoses(models,r,moving){
  if(!models.length)return;
  // Parked poses are reused. Supersample once to keep the edges sharp
  // after downscaling to the individual yard or track footprint.
  const size=r.width/1.16*PIECE_LAYOUT.yardWidth/100*(moving?1:1.5);
  const side=size*3;
  if(!scene.begin({width:side*models.length,height:side}))return;
  for(const [i,m] of models.entries()){
   const scale=size*m.scale/m.size;
   const origin=groundedOrigin(side*(i+.5),side/2+size*m.base,scale,m.rotation,foot);
   scene.draw('classic',mesh,{...origin,rotation:m.rotation,scale,color:HORSE_COLORS[m.c],moving,highlight:m.glow});
  }
  const image=scene.cpuCanvas||layer;
  for(const [i,m] of models.entries()){
   const token=m.token;
   let target;
   if(moving){
    if(!token.surface){token.surface=canvas('piece-frame');token.append(token.surface);}
    target=token.surface;
   }else{
    target=canvas('');restCache.set(m.key,target);
   }
   const n=image.height;
   if(target.width!==n||target.height!==n)target.width=target.height=n;
   const context=target.getContext('2d');
   context.clearRect(0,0,n,n);
   context.drawImage(image,i*image.width/models.length,0,image.width/models.length,n,0,0,n,n);
   if(!moving)continue;
   token.style.setProperty('--shadow-y',(m.base+m.lift/m.size)*100+'%');
   token.style.setProperty('--shadow-opacity',String(.27-.14*Math.min(1,m.lift/m.scale)));
  }
 }
 // Each color has only a handful of resting orientations. Cache the
 // rendered pose, never a board position. A move only invalidates its
 // destination pose if that orientation hasn't been drawn before.
 const restCache=new Map();
 let cacheKey='';
 function drawParked(models,r){
  const dpr=Math.min(globalThis.devicePixelRatio||1,2);
  const key=[r.width,dpr,scene.generation].join('/');
  if(cacheKey!==key){restCache.clear();cacheKey=key;}
  const missing=new Map();
  for(const m of models){
   m.key=[m.c,m.yaw,m.base,m.glow].join('/');
   if(!restCache.has(m.key))missing.set(m.key,m);
  }
  const batch=[...missing.values()];
  for(let i=0;i<batch.length;i+=4)renderPoses(batch.slice(i,i+4),r,false);
  const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
  if(parked.width!==w)parked.width=w;
  if(parked.height!==h)parked.height=h;
  ctx.setTransform(w/r.width,0,0,h/r.height,0,0);
  ctx.imageSmoothingQuality='high';
  ctx.clearRect(0,0,r.width,r.height);
  for(const m of models){
   const image=restCache.get(m.key),side=3*m.size;
   if(!image)continue;
   // While a move is available the marker owns the cached pose. Never
   // paint the same horse twice or animate the button used for hit testing.
   const surface=m.token.querySelector('canvas.marker-frame');
   if(surface){
    surface.width=image.width;
    surface.height=image.height;
    surface.getContext('2d').drawImage(image,0,0);
   }else ctx.drawImage(image,m.footX-side/2,m.footY-m.base*m.size-side/2,side,side);
  }
 }
 function paint(){
  frame=0;
  if(document.hidden||!board.isConnected||!scene.ready)return;
  const r=layer.getBoundingClientRect();
  if(!r.width||!r.height)return;
  const ghosts=board.querySelectorAll('.motion-ghost');
  if(dirty){
   const still=poses(board.querySelectorAll('button.horse:not(.motion-hidden)'),r);
   drawShadows(shadow,r,still,CLASSIC_STYLE);
   drawParked(still,r);
   dirty=false;
  }
  renderPoses(poses(ghosts,r),r,true);
  // During the shared kick warning nothing moves yet. Let the actual
  // animation wake this layer rather than repainting identical frames.
  for(const ghost of ghosts)if(ghost.motionAnimation){schedule();break;}
 }
 // Ignore preview markers, particles and CSS animations on the surrounding UI.
 new MutationObserver(changes=>{
  for(const change of changes){
   if(change.type==='childList'){
    for(const node of [...change.addedNodes,...change.removedNodes]){
     if(node.matches?.('button.horse, .horse-marker')){refresh();return;}
     if(node.matches?.('.motion-ghost'))schedule();
    }
   }else if(change.target.matches('button.horse')){refresh();return;}
  }
 }).observe(board,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','data-yaw']});
 new ResizeObserver(refresh).observe(board);
 document.addEventListener('visibilitychange',refresh);
 layer.addEventListener('webglcontextrestored',refresh);
 layer.addEventListener('webglcontextlost',refresh);
 const ctl={layers,refresh,schedule};controllers.set(board,ctl);refresh();return ctl;
}
