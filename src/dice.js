import {diceSound} from './effects.js';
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
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const orientations=[null,[0,0,0],[0,-half,half],[half,0,half],[-half,0,0],[0,half,0],[Math.PI,0,0]];
// Start on the previously displayed face. Align both diagonal pip patterns
// and the direction of the CSS rotation before handing the final pose back.
export function tossPose(n,index,t,force,previous=n){
 const side=index?1:-1,u=Math.min(1,t/.88);
 const spin=(1-u)**3*(1+3*u),blend=smooth((t-.055)/.48);
 const [x,y,z]=orientations[n].map((v,i)=>orientations[previous][i]*(1-blend)+v*blend);
 const b=t<.58?t/.58:t<.81?(t-.58)/.23:(t-.81)/.19;
 const height=t<.58?1:t<.81?.26:.048*(1-b);
 const lift=(.14+.075*force)*4*b*(1-b)*height;
 const rock=t<.58?0:Math.sin((t-.58)*Math.PI*8)*.105*(1-smooth((t-.58)/.42));
 const lean=side*(-6.5*Math.PI/180+.44*Math.sin(spin*Math.PI)+rock);
 const roll=mul(rx(x+rock+side*2*Math.PI*spin),ry(y+2*Math.PI*(force>.68?2:1)*spin));
 return {rotation:mul(rz(z+lean),roll),lift,dx:.13*side*Math.sin(2*Math.PI*t)*(1-t)};
}
export function meshOpacity(t){return smooth(t/.074)*(1-smooth((t-.835)/.165));}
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
 roll(values,force=.45,late=0){
  this.setup(values.length);this.cancel();this.animated=true;const serial=this.serial;
  this.prepare();
  // Absorb up to one observer poll of network delay while keeping the roll readable.
  const duration=Math.max(420,710+force*270-Math.min(320,Math.max(0,late)));
  this.stopSound=diceSound(duration,force,values.length);
  const start=performance.now();
  const previous=this.items.map((_,i)=>this.values[i]||(i?5:6));
  let facesReady=false;
  this.items.forEach(({stage})=>stage.setAttribute('aria-label','Đang tung'));
  return new Promise(resolve=>{
   this.finish=resolve;
   const next=now=>{
    if(serial!==this.serial)return;
    let done=true;
    const rect=this.scene?.ready?this.scene.begin():null;
    this.el.classList.toggle('rolling',!!rect);
    const elapsed=now-start;
    const phase=Math.min(1,Math.max(0,elapsed/duration));
    if(!facesReady&&phase>.45){
     this.items.forEach((_,i)=>this.setLabel(values[i],i,true));
     facesReady=true;
    }
    const size=this.items[0].stage.clientWidth||76;
    const gap=this.items.length===2?this.items[1].stage.offsetLeft-this.items[0].stage.offsetLeft:0;
    const opacity=rect?meshOpacity(phase):0;
    const surface=this.scene?.cpuCanvas||this.canvas;
    if(surface)surface.style.opacity=String(opacity);
    this.items.forEach(({stage,face},i)=>{
     const t=Math.min(1,Math.max(0,phase-(i*.038*Math.sin(Math.PI*phase))));
     if(phase<1)done=false;
     const pose=tossPose(values[i],i,t,force,previous[i]);
     const x=pose.dx*size,y=pose.lift*size;
     if(rect){
      face.style.opacity=String(1-smooth((opacity-.42)/.56));
      this.scene.draw('dice',cube,{kind:1,rotation:pose.rotation,
       x:rect.width/2+(i-(values.length-1)/2)*gap+x,
       y:rect.height/2-y-3,scale:size*.5});
      stage.style.transform='translateX('+x+'px) scale('+(1-pose.lift)+')';
     }else{
      stage.style.transform='translate('+x+'px,'+(-y)+'px) rotate('+smooth(t)*360+'deg)';
     }
    });
    if(done){
     this.el.classList.toggle('rolling',false);
     this.clearFlight();this.stopSound=null;this.animated=false;this.finish=null;this.show(values,values.length);resolve();
    }else this.frame=requestAnimationFrame(next);
   };
   this.frame=requestAnimationFrame(next);
  });
 }
 clearFlight(){
  if(this.canvas)this.canvas.style.opacity='';
  if(this.scene?.cpuCanvas)this.scene.cpuCanvas.style.opacity='';
  for(const {face} of this.items)if(face.style)face.style.opacity='';
 }
 cancel(){
  this.stopSound?.();this.stopSound=null;
  this.clearFlight();
  this.serial++;this.animated=false;cancelAnimationFrame(this.frame);
  this.el.classList.toggle('rolling',false);
  this.items.forEach(({stage})=>stage.style.transform='');
  if(this.finish){const done=this.finish;this.finish=null;done();}
 }
}
