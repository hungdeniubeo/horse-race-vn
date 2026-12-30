import {GLScene,roundedCube,rx,ry,rz,mul} from './webgl.js';
// Only the final face is shown at rest. The rolling mesh uses the same numbering.
const PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
export function dicePips(value){
 const n=PIPS[value]?Number(value):1;
 return Array.from({length:9},(_,i)=>({on:PIPS[n].includes(i),red:n===1&&i===4}));
}
const half=Math.PI/2;
export function faceUp(n){
 return [null,rx(0),ry(-half),rx(half),rx(-half),ry(half),rx(Math.PI)][n];
}
export function tossPose(n,index,t,force){
 const side=index?1:-1,spin=1-(1-t)**2;
 const b=t<.61?t/.61:t<.87?(t-.61)/.26:(t-.87)/.13;
 const lift=4*b*(1-b)*(t<.61?1:t<.87?.28:.07);
 const arc=(.14+.075*force)*lift;
 const lean=side*.115+side*.44*Math.sin(spin*Math.PI);
 const roll=mul(rx(.10+side*Math.PI*2*(1-spin)),ry(Math.PI*2*(force>.68?2:1)*(1-spin)));
 return {rotation:mul(rz(lean),mul(roll,faceUp(n))),lift:arc,dx:.13*side*Math.sin(2*Math.PI*t)*(1-t)};
}
const cube=roundedCube(16,.36);
export class DiceDisplay {
 constructor(el){
  this.el=el;this.items=[];this.values=[];this.count=0;this.animated=false;this.serial=0;this.frame=0;
 }
 setup(count){
  if(this.count===count)return;
  this.cancel();this.el.replaceChildren();this.items=[];this.values=[];this.count=count;
  for(let i=0;i<count;i++){
   const stage=document.createElement('div');stage.className='die-stage';stage.setAttribute('role','img');
   const face=document.createElement('div');face.className='die-face';
   for(let j=0;j<9;j++){const pip=document.createElement('i');pip.className='die-pip';face.append(pip);}
   stage.append(face);this.el.append(stage);this.items.push({stage,face});
  }
  if(this.canvas)this.el.append(this.canvas);
 }
 setLabel(n,i,rolling=false,previous=false){
  const {stage,face}=this.items[i];stage.classList.toggle('blank',!n&&!rolling);
  stage.setAttribute('aria-label',rolling?'Đang tung':n?'Mặt '+n+(previous?' (lượt trước)':''):'Chưa tung');
  dicePips(n||(i?5:6)).forEach((p,j)=>{face.children[j].classList.toggle('on',p.on);face.children[j].classList.toggle('red',p.red);});
 }
 show(values,count,previous=false){
  this.setup(count);if(this.animated)return;
  this.values=[...values];this.items.forEach(({stage},i)=>{stage.style.transform='';this.setLabel(values[i],i,false,previous);});
 }
 prepare(){
  if(this.scene||!globalThis.document?.createElement)return;
  const canvas=document.createElement('canvas');
  if(!canvas.getContext)return;
  canvas.className='dice-flight';canvas.setAttribute('aria-hidden','true');
  this.el.append(canvas);this.canvas=canvas;this.scene=new GLScene(canvas);
 }
 roll(values,force=.45){
  this.setup(values.length);this.cancel();this.animated=true;const serial=this.serial;
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if(!reduced)this.prepare();
  const duration=reduced?70:565+force*270,start=performance.now();
  const sizes=this.items.map(({stage})=>stage.clientWidth||76);
  const gap=this.items.length===2?this.items[1].stage.offsetLeft-this.items[0].stage.offsetLeft:0;
  this.items.forEach(({stage})=>stage.setAttribute('aria-label','Đang tung'));
  return new Promise(resolve=>{
   this.finish=resolve;
   const next=now=>{
    if(serial!==this.serial)return;
    let done=true;
    const rect=!reduced&&this.scene?.ready?this.scene.begin():null;
    this.el.classList.toggle('rolling',!!rect);
    this.items.forEach(({stage},i)=>{
     const t=Math.min(1,Math.max(0,(now-start)/(duration+i*35)));
     if(t<1)done=false;
     if(reduced)return;
     const pose=tossPose(values[i],i,t,force),size=sizes[i];
     const x=pose.dx*size,y=pose.lift*size;
     if(rect){
      this.scene.draw('dice',cube,{kind:1,rotation:pose.rotation,
       x:rect.width/2+(i-(values.length-1)/2)*gap+x,
       y:rect.height/2-y-2,scale:size*.49});
      stage.style.transform='translateX('+x+'px) scale('+(1-pose.lift)+')';
     }else{
      stage.style.transform='translate('+x+'px,'+(-y)+'px) rotate('+t*360+'deg)';
     }
    });
    if(done){
     this.el.classList.toggle('rolling',false);
     this.animated=false;this.finish=null;this.show(values,values.length);resolve();
    }else this.frame=requestAnimationFrame(next);
   };
   this.frame=requestAnimationFrame(next);
  });
 }
 cancel(){
  this.serial++;this.animated=false;cancelAnimationFrame(this.frame);
  this.el.classList.toggle('rolling',false);
  this.items.forEach(({stage})=>stage.style.transform='');
  if(this.finish){const done=this.finish;this.finish=null;done();}
 }
}
