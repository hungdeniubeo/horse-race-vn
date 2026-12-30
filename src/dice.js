// True WebGL dice: the entire rounded shape is one continuous indexed mesh.
// The selected pips are engraved in the fragment shader on actual 3D faces.
import {GLScene,roundedCube,rotations,mul,rx,ry,radians} from './webgl.js';
const PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
export const DICE_FACE_NORMALS={1:[0,0,1],2:[1,0,0],3:[0,1,0],4:[0,-1,0],5:[-1,0,0],6:[0,0,-1]};
export const DICE_ANGLES={1:[0,0],2:[0,-90],3:[90,0],4:[-90,0],5:[0,90],6:[0,180]};
export const faceRotation=n=>rotations(...DICE_ANGLES[n||1].map(radians));
const VIEW=mul(rx(radians(20)),ry(radians(-24)));
const cube=roundedCube(16,.235);
const easing=t=>1-Math.pow(1-t,3);
export class DiceDisplay {
 constructor(el){
  this.el=el;this.items=[];this.values=[];this.count=0;this.animated=false;this.serial=0;this.frame=0;
  this.canvas=document.createElement('canvas');this.canvas.className='dice-mesh';this.canvas.setAttribute('aria-hidden','true');
  this.scene=new GLScene(this.canvas);
  this.canvas.addEventListener('webglcontextlost',()=>this.paint());this.canvas.addEventListener('webglcontextrestored',()=>this.paint());
  if(globalThis.ResizeObserver){this.resize=new ResizeObserver(()=>this.paint(this.poses));this.resize.observe(el);}
 }
 setup(count){
  if(this.count===count)return;
  this.cancel();this.el.replaceChildren(this.canvas);this.items=[];this.values=[];this.count=count;
  for(let i=0;i<count;i++){
   const stage=document.createElement('div');stage.className='die-stage';stage.setAttribute('role','img');
   const fallback=document.createElement('div');fallback.className='die-fallback';
   for(let j=0;j<9;j++)fallback.append(document.createElement('i'));
   stage.append(fallback);this.el.append(stage);this.items.push({stage,fallback});
  }
 }
 setLabel(n,i,rolling=false,previous=false){
  const {stage,fallback}=this.items[i];stage.classList.toggle('blank',!n&&!rolling);stage.setAttribute('aria-label',rolling?'Đang tung':n?'Mặt '+n+(previous?' (lượt trước)':''):'Chưa tung');
  Array.from(fallback.children).forEach((p,j)=>p.classList.toggle('on',PIPS[n||1].includes(j)));
 }
 paint(poses){
  const ready=this.scene.ready;
  this.el.classList.toggle('webgl-ready',ready);
  if(!ready)return;
  const r=this.scene.begin();if(!r)return;
  this.items.forEach(({stage},i)=>{
   const rect=stage.getBoundingClientRect(),pose=poses?.[i];
   this.scene.draw('dice',cube,{
     x:rect.left-r.left+rect.width/2+(pose?.dx||0),
     y:rect.top-r.top+rect.height/2+(pose?.dy||0),
     scale:Math.min(rect.width,rect.height)*.37,
     rotation:pose?.rotation||mul(VIEW,faceRotation(this.values[i])),
     opacity:1,kind:1
   });
  });
 }
 show(values,count,previous=false){
  this.setup(count);if(this.animated)return;
  this.values=[...values];this.poses=null;
  this.items.forEach((_,i)=>this.setLabel(values[i],i,false,previous));this.paint();
 }
 roll(values,force=.45){
  this.setup(values.length);this.cancel();this.animated=true;const serial=++this.serial;
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const duration=reduced?80:540+force*610, start=performance.now(),previous=[...this.values];
  this.items.forEach((_,i)=>this.setLabel(previous[i],i,true));
  return new Promise(resolve=>{
   this.finish=resolve;
   const next=(now)=>{
    if(serial!==this.serial)return;
    let done=true;
    this.poses=this.items.map((_,i)=>{
      const t=Math.min(1,(now-start)/(duration+i*50)),ease=easing(t);if(t<1)done=false;
      const [ax,ay]=DICE_ANGLES[previous[i]||1],[bx,by]=DICE_ANGLES[values[i]],sign=i%2?-1:1;
      const spins=reduced?0:Math.PI*2*(1+Math.floor(force*2));
      const x=radians(ax+(bx-ax)*ease)+sign*spins*ease,y=radians(ay+(by-ay)*ease)+spins*ease;
      const z=Math.sin(t*Math.PI*2)*.6*(1-t);
      if(!this.scene.ready){const n=t===1?values[i]:1+Math.floor((now/90+i*2)%6);this.setLabel(n,i,t!==1);}
      return {rotation:mul(VIEW,rotations(x,y,z)),dy:reduced?0:-Math.abs(Math.sin(t*Math.PI*2.4))*23*(1-t),dx:reduced?0:sign*Math.sin(t*Math.PI)*10*(1-t)};
    });
    if(done){
      this.values=[...values];this.animated=false;this.poses=null;
      this.items.forEach((_,i)=>this.setLabel(values[i],i));this.paint();this.finish=null;resolve();
    }else{this.paint(this.poses);this.frame=requestAnimationFrame(next);}
   };
   this.frame=requestAnimationFrame(next);
  });
 }
 cancel(){
  this.serial++;this.animated=false;cancelAnimationFrame(this.frame);this.poses=null;
  if(this.finish){const done=this.finish;this.finish=null;done();}
 }
}
