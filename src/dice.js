// A single top-down face per die. Animation changes only the visual face;
// the game engine/server supplies the final values.
const PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
export function dicePips(value){
 const n=PIPS[value]?Number(value):1;
 return Array.from({length:9},(_,i)=>({on:PIPS[n].includes(i),red:n===1&&i===4}));
}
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
 }
 setLabel(n,i,rolling=false,previous=false){
  const {stage,face}=this.items[i];stage.classList.toggle('blank',!n&&!rolling);
  stage.setAttribute('aria-label',rolling?'Đang tung':n?'Mặt '+n+(previous?' (lượt trước)':''):'Chưa tung');
  dicePips(n).forEach((p,j)=>{face.children[j].classList.toggle('on',p.on);face.children[j].classList.toggle('red',p.red);});
 }
 show(values,count,previous=false){
  this.setup(count);if(this.animated)return;
  this.values=[...values];this.items.forEach(({stage},i)=>{stage.style.transform='';this.setLabel(values[i],i,false,previous);});
 }
 roll(values,force=.45){
  this.setup(values.length);this.cancel();this.animated=true;const serial=++this.serial;
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const duration=reduced?80:430+force*390,start=performance.now(),previous=[...this.values];
  return new Promise(resolve=>{
   this.finish=resolve;
   const next=now=>{
    if(serial!==this.serial)return;
    let done=true;
    this.items.forEach(({stage},i)=>{
     const t=Math.min(1,Math.max(0,(now-start)/(duration+i*36))),remaining=1-t,sign=i%2?-1:1;
     if(t<1)done=false;
     const frame=Math.floor((now-start)/75);
     const face=t===1?values[i]:1+((previous[i]||1)+frame+i*2)%6;
     this.setLabel(face,i,t!==1);
     const dx=reduced?0:sign*Math.sin(t*Math.PI*3)*9*remaining;
     const dy=reduced?0:-Math.abs(Math.sin(t*Math.PI*3))*12*remaining;
     const rot=reduced?0:sign*Math.sin(t*Math.PI*5)*27*remaining;
     stage.style.transform=t===1?'':`translate(${dx}px,${dy}px) rotate(${rot}deg)`;
    });
    if(done){this.values=[...values];this.animated=false;this.finish=null;resolve();}
    else this.frame=requestAnimationFrame(next);
   };
   this.frame=requestAnimationFrame(next);
  });
 }
 cancel(){
  this.serial++;this.animated=false;cancelAnimationFrame(this.frame);
  this.items.forEach(({stage})=>stage.style.transform='');
  if(this.finish){const done=this.finish;this.finish=null;done();}
 }
}
