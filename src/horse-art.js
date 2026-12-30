// DOM hit targets are independent of the graphics layer; the board paints
// the actual indexed equine mesh using one transparent WebGL canvas.
import {GLScene,decodeHorse,mul,rx,ry,rz,radians,transformVec} from './webgl.js';
import {flightPose} from './kick-motion.js';
import {HORSE_MESH} from './horse-mesh.js';
import {CLASSIC_MESH} from './classic-mesh.js';
import {SOURCE_MESH} from './source-mesh.js';
import {COLORS} from './board.js';
import {PIECE_LAYOUT,MODEL_STYLES,HORSE_COLORS} from './model-config.js';
import {YARD_YAW,hopPose} from './hop-motion.js';
export {YARD_YAW,yawForStep,restYaw} from './hop-motion.js';
export {HORSE_COLORS} from './model-config.js';
// The supplied Board.tsx silhouette also serves as an accessible 2D fallback
// and consistent color-picker icon. The playing pieces use the solid mesh.
export const SOURCE_HORSE_PATH='M31 86 C30 72 37 64 41 53 C35 55 28 62 21 58 C15 54 17 46 22 43 C31 36 36 25 45 20 L42 6 L54 16 C71 17 82 32 81 52 C80 66 73 74 73 86 Z';
const iconMarkup='<svg viewBox="8 1 85 101" xmlns="http://www.w3.org/2000/svg"><path d="'+SOURCE_HORSE_PATH+'" fill="currentColor" stroke="var(--piece-edge)" stroke-width="3.5" stroke-linejoin="round"/><path d="M58 20 C70 26 75 40 72 56" fill="none" stroke="var(--piece-edge)" stroke-width="4.5" stroke-linecap="round"/><rect x="20" y="84" width="62" height="12" rx="6" fill="currentColor" stroke="var(--piece-edge)" stroke-width="3.5"/><circle cx="44" cy="31" r="3.2" fill="#fff9e9"/></svg>';

export function makeHorseArt(color){
 const el=document.createElement('span');
 el.className='horse-art';el.innerHTML=iconMarkup;el.style?.setProperty('--team',COLORS[color]?.hex||COLORS[0].hex);el.setAttribute('data-model-color',String(color));el.setAttribute('aria-hidden','true');
 return el;
}
// Keep the profile legible when moving directly up/down the board. This is
// a visual-only camera bias, not a change to the movement direction.
export function profileYaw(yaw,bias=MODEL_STYLES.source.profileBias){return yaw+bias*Math.sin(yaw);}
const meshes=new Map();const controllers=new WeakMap();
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
function modelFor(style){
 if(!meshes.has(style)){
  const mesh=decodeHorse(style==='source'?SOURCE_MESH:style==='classic'?CLASSIC_MESH:HORSE_MESH);
  meshes.set(style,{mesh,foot:meshFoot(mesh)});
 }
 return meshes.get(style);
}
function canvas(cls){
 const el=document.createElement('canvas');el.className=cls;el.setAttribute('aria-hidden','true');return el;
}
function drawShadows(layer,r,models,settings){
 const ctx=layer.getContext('2d');if(!ctx)return;
 const dpr=Math.min(globalThis.devicePixelRatio||1,1.75),w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
 if(layer.width!==w)layer.width=w;if(layer.height!==h)layer.height=h;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,r.width,r.height);
 for(const m of models){
  const flight=Math.min(1,m.lift/(m.scale*.95)),rx=m.scale*settings.shadowWidth*(1-.20*flight),ry=rx*.27;
  const x=m.footX+1,y=m.footY+m.lift+2;
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(20,34,25,'+(.27-.13*flight)+')');g.addColorStop(.58,'rgba(20,34,25,.12)');g.addColorStop(1,'rgba(20,34,25,0)');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
}
export function attachHorseBoard(board){
// Keep stationary hit areas and animated widths in sync with one setting.
 for(const [key,value] of Object.entries({'--track-piece-width':PIECE_LAYOUT.trackWidth,'--yard-piece-width':PIECE_LAYOUT.yardWidth,'--track-art-width':PIECE_LAYOUT.trackArtWidth,'--track-art-height':PIECE_LAYOUT.trackArtHeight,'--yard-art-width':PIECE_LAYOUT.yardArtWidth,'--yard-art-height':PIECE_LAYOUT.yardArtHeight}))board.style.setProperty(key,value+'%');
 let ctl=controllers.get(board);
 if(ctl){board.append(ctl.shadow,ctl.canvas);ctl.signature='';return ctl;}
 const shadow=canvas('board-shadow'),layer=canvas('board-mesh');board.append(shadow,layer);const scene=new GLScene(layer);
 ctl={canvas:layer,shadow,scene,signature:''};controllers.set(board,ctl);
 function paint(){
  if(document.hidden||!board.isConnected){ctl.signature='';requestAnimationFrame(paint);return;}
  const svgMode=board.dataset.pieceStyle==='svg';
  board.classList.toggle('webgl-ready',scene.ready&&!svgMode);
  if(svgMode){ctl.signature='';requestAnimationFrame(paint);return;}
  if(!scene.ready){requestAnimationFrame(paint);return;}
  const r=layer.getBoundingClientRect(),models=[],style=['full','classic'].includes(board.dataset.pieceStyle)?board.dataset.pieceStyle:'source';const settings=MODEL_STYLES[style],{mesh,foot}=modelFor(style);
  for(const node of board.querySelectorAll('.horse > .horse-art')){
   const token=node.parentElement;
   if(token.classList.contains('motion-hidden'))continue;
   const box=token.getBoundingClientRect(),c=Number(node.getAttribute('data-model-color'))||0;
   if(!box.width||!box.height)continue;
   let yaw=Number(token.getAttribute('data-yaw')??YARD_YAW),tilt=0,lift=0,yardWeight=token.classList.contains('yardpiece')?1:0;
   if(token.classList.contains('motion-ghost')){
    const a=token.getAnimations?.()[0];
    const p=a?.effect?.getComputedTiming()?.progress??0;
    if(token.flight){({yaw,tilt,lift,yardWeight}=flightPose(token.flight,p));}
    else if(token.recoil){
     tilt=token.recoil.direction*.34*Math.sin(2*Math.PI*p)*(1-p);
     lift=token.recoil.height*Math.sin(Math.PI*Math.max(0,(p-.18)/.82));
    }
    else if(token.hopTimeline){({yaw,tilt,lift}=hopPose(token.hopTimeline,p));if(token.hopTimeline.release)yardWeight=1-p;}
   }
   const size=Math.min(box.width,box.height),scale=size*(settings.scale+(settings.yardScale-settings.scale)*yardWeight);
   const footX=box.left-r.left+box.width/2,footY=box.top-r.top+box.height/2+size*(.09+.22*yardWeight);
   const rotation=mul(mul(rx(radians(PIECE_LAYOUT.cameraPitch)),ry(profileYaw(yaw,settings.profileBias))),rz(tilt));
   const origin=groundedOrigin(footX,footY,scale,rotation,foot);
   models.push({...origin,footX,footY,scale,c,rotation,lift,glow:token.classList.contains('valid')?1:0,z:+(token.style.zIndex||0)|| (token.classList.contains('motion-ghost')?50:5)});
  }
  models.sort((a,b)=>a.z-b.z||a.y-b.y);
  const sig=JSON.stringify([scene.generation,r.width,r.height,style,models]);
  if(sig!==ctl.signature){
   ctl.signature=sig;
   if(scene.begin()){
    drawShadows(shadow,r,models,settings);
    for(const m of models)scene.draw('horse-'+style,mesh,{...m,color:HORSE_COLORS[m.c]||HORSE_COLORS[0],highlight:m.glow});
   }
  }
  requestAnimationFrame(paint);
 }
 requestAnimationFrame(paint);return ctl;
}
