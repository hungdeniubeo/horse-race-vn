// DOM hit targets are independent of the graphics layer; the board paints
// the actual indexed equine mesh using one transparent WebGL canvas.
import {GLScene,decodeHorse,mul,rx,ry,rz,radians} from './webgl.js';
import {HORSE_MESH} from './horse-mesh.js';
export const HORSE_COLORS=[[.81,.105,.15],[.91,.55,.095],[.12,.37,.83],[.095,.57,.32]];
export const YARD_YAW=-.62;
export function yawForStep(from,to){
 const dr=to[0]-from[0],dc=to[1]-from[1];return dr||dc?(-Math.atan2(dr,dc)||0):YARD_YAW;
}
export function makeHorseArt(color){
 const el=document.createElement('span');
 el.className='horse-art';el.setAttribute('data-model-color',String(color));el.setAttribute('aria-hidden','true');
 return el;
}
let mesh;const controllers=new WeakMap();
function canvas(){
 const el=document.createElement('canvas');el.className='board-mesh';el.setAttribute('aria-hidden','true');return el;
}
export function attachHorseBoard(board){
 let ctl=controllers.get(board);
 if(ctl){board.append(ctl.canvas);ctl.signature='';return ctl;}
 const layer=canvas();board.append(layer);const scene=new GLScene(layer);
 ctl={canvas:layer,scene,signature:''};controllers.set(board,ctl);
 function paint(){
  if(document.hidden||!board.isConnected){ctl.signature='';requestAnimationFrame(paint);return;}
  board.classList.toggle('webgl-ready',scene.ready);
  if(!scene.ready){requestAnimationFrame(paint);return;}
  const r=layer.getBoundingClientRect(),models=[];
  for(const node of board.querySelectorAll('.horse > .horse-art')){
   const token=node.parentElement;
   if(token.classList.contains('motion-hidden'))continue;
   const box=node.getBoundingClientRect(),c=Number(node.getAttribute('data-model-color'))||0;
   if(!box.width||!box.height)continue;
   let yaw=Number(token.getAttribute('data-yaw')??YARD_YAW),tilt=0;
   if(token.classList.contains('motion-ghost')){
    const a=token.getAnimations?.()[0];
    const p=a?.effect?.getComputedTiming()?.progress??0;
    if(token.getAttribute('data-spin')==='1'){yaw+=p*Math.PI*2;tilt=Math.sin(p*Math.PI)*.48;}
    else tilt=-Math.sin(Math.PI*p)*.12;
   }
   models.push({x:box.left-r.left+box.width/2,y:box.top-r.top+box.height/2,scale:Math.min(box.width,box.height)*.48,c,yaw,tilt,glow:token.classList.contains('valid')?1:0,z:+(token.style.zIndex||0)|| (token.classList.contains('motion-ghost')?50:5)});
  }
  models.sort((a,b)=>a.z-b.z||a.y-b.y);
  const sig=JSON.stringify([scene.generation,r.width,r.height,models]);
  if(sig!==ctl.signature){
   ctl.signature=sig;
   if(scene.begin()){
    mesh||=decodeHorse(HORSE_MESH);
    for(const m of models)scene.draw('horse',mesh,{...m,rotation:mul(mul(rx(radians(17)),ry(m.yaw)),rz(m.tilt)),color:HORSE_COLORS[m.c]||HORSE_COLORS[0],highlight:m.glow});
   }
  }
  requestAnimationFrame(paint);
 }
 requestAnimationFrame(paint);return ctl;
}
