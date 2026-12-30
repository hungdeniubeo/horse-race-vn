// DOM hit targets are independent of the graphics layer; the board paints
// the actual indexed equine mesh using one transparent WebGL canvas.
import {GLScene,decodeHorse,mul,rx,ry,rz,radians} from './webgl.js';
import {HORSE_MESH} from './horse-mesh.js';
import {CLASSIC_MESH} from './classic-mesh.js';
import {YARD_YAW,hopPose,angleDelta} from './hop-motion.js';
export {YARD_YAW,yawForStep,restYaw} from './hop-motion.js';
export const HORSE_COLORS=[[.91,.13,.18],[1,.65,.10],[.15,.43,.94],[.11,.69,.33]];
export function makeHorseArt(color){
 const el=document.createElement('span');
 el.className='horse-art';el.setAttribute('data-model-color',String(color));el.setAttribute('aria-hidden','true');
 return el;
}
const meshes=new Map();const controllers=new WeakMap();
function canvas(cls){
 const el=document.createElement('canvas');el.className=cls;el.setAttribute('aria-hidden','true');return el;
}
function drawShadows(layer,r,models,classic){
 const ctx=layer.getContext('2d');if(!ctx)return;
 const dpr=Math.min(globalThis.devicePixelRatio||1,1.75),w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
 if(layer.width!==w)layer.width=w;if(layer.height!==h)layer.height=h;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,r.width,r.height);
 for(const m of models){
  const flight=Math.min(1,m.lift/(m.scale*.95)),rx=m.scale*(classic?.78:1.02)*(1-.20*flight),ry=rx*.27;
  const x=m.x+1,y=m.y+m.scale*.87+m.lift+2;
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(20,34,25,'+(.27-.13*flight)+')');g.addColorStop(.58,'rgba(20,34,25,.12)');g.addColorStop(1,'rgba(20,34,25,0)');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
}
export function attachHorseBoard(board){
 let ctl=controllers.get(board);
 if(ctl){board.append(ctl.shadow,ctl.canvas);ctl.signature='';return ctl;}
 const shadow=canvas('board-shadow'),layer=canvas('board-mesh');board.append(shadow,layer);const scene=new GLScene(layer);
 ctl={canvas:layer,shadow,scene,signature:''};controllers.set(board,ctl);
 function paint(){
  if(document.hidden||!board.isConnected){ctl.signature='';requestAnimationFrame(paint);return;}
  board.classList.toggle('webgl-ready',scene.ready);
  if(!scene.ready){requestAnimationFrame(paint);return;}
  const r=layer.getBoundingClientRect(),models=[],style=board.dataset.pieceStyle==='full'?'full':'classic';const classic=style==='classic';
  for(const node of board.querySelectorAll('.horse > .horse-art')){
   const token=node.parentElement;
   if(token.classList.contains('motion-hidden'))continue;
   const box=node.getBoundingClientRect(),c=Number(node.getAttribute('data-model-color'))||0;
   if(!box.width||!box.height)continue;
   let yaw=Number(token.getAttribute('data-yaw')??YARD_YAW),tilt=0,lift=0;
   if(token.classList.contains('motion-ghost')){
    const a=token.getAnimations?.()[0];
    const p=a?.effect?.getComputedTiming()?.progress??0;
    if(token.captureYaw){const {from,to}=token.captureYaw;const ease=p*p*(3-2*p);yaw=from+angleDelta(from,to)*ease+p*Math.PI*2;tilt=Math.sin(p*Math.PI)*.48;lift=Math.sin(p*Math.PI)*35;}
    else if(token.hopTimeline){({yaw,tilt,lift}=hopPose(token.hopTimeline,p));}
   }
   models.push({x:box.left-r.left+box.width/2,y:box.top-r.top+box.height/2,scale:Math.min(box.width,box.height)*(classic?.56:.51),c,yaw,tilt,lift,glow:token.classList.contains('valid')?1:0,z:+(token.style.zIndex||0)|| (token.classList.contains('motion-ghost')?50:5)});
  }
  models.sort((a,b)=>a.z-b.z||a.y-b.y);
  const sig=JSON.stringify([scene.generation,r.width,r.height,style,models]);
  if(sig!==ctl.signature){
   ctl.signature=sig;
   if(scene.begin()){
    if(!meshes.has(style))meshes.set(style,decodeHorse(classic?CLASSIC_MESH:HORSE_MESH));
    drawShadows(shadow,r,models,classic);
    for(const m of models)scene.draw('horse-'+style,meshes.get(style),{...m,rotation:mul(mul(rx(radians(22)),ry(m.yaw)),rz(m.tilt)),color:HORSE_COLORS[m.c]||HORSE_COLORS[0],highlight:m.glow});
   }
  }
  requestAnimationFrame(paint);
 }
 requestAnimationFrame(paint);return ctl;
}
