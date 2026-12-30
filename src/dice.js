// Original CSS 3D cubes. Rotation makes the server-selected pip face land forward.
const pips={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const angles={1:[0,0],2:[0,-90],3:[-90,0],4:[90,0],5:[0,90],6:[0,180]};
const names={1:'front',2:'right',3:'top',4:'bottom',5:'left',6:'back'};
export class DiceDisplay {
 constructor(el){this.el=el;this.count=0;this.items=[];this.animated=false;this.serial=0;this.values=[];}
 setup(count){
  if(this.count===count)return;
  this.cancel();this.el.replaceChildren();this.count=count;this.items=[];this.values=[];
  for(let i=0;i<count;i++){
   const stage=document.createElement('div');stage.className='die-stage';stage.setAttribute('role','img');
   const cube=document.createElement('div');cube.className='die-cube';
   for(let n=1;n<=6;n++){const face=document.createElement('div');face.className='cube-face '+names[n];for(let j=0;j<9;j++){const pip=document.createElement('i');if(pips[n].includes(j))pip.className='on';face.append(pip);}cube.append(face);}
   stage.append(cube);this.el.append(stage);this.items.push({stage,cube});
  }
 }
 pose(x,y,z=0,lift=0){return 'translateY('+lift+'px) rotateX(-13deg) rotateY(17deg) rotateX('+x+'deg) rotateY('+y+'deg) rotateZ('+z+'deg)';}
 transform(n){const [x,y]=angles[n||1];return this.pose(x,y);}
 show(values,count){
  this.setup(count);if(this.animated)return;
  this.items.forEach(({stage,cube},i)=>{const n=values[i];stage.classList.toggle('blank',!n);stage.setAttribute('aria-label',n?'Mặt '+n:'Chưa tung');cube.style.transform=this.transform(n);});
  this.values=[...values];
 }
 async roll(values,force=.45){
  this.setup(values.length);this.cancel();this.animated=true;const serial=++this.serial;
  const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const duration=reduce?80:650+force*850;
  const jobs=this.items.map(({stage,cube},i)=>{
   const n=values[i],from=this.transform(this.values[i]),to=this.transform(n);stage.classList.remove('blank');stage.setAttribute('aria-label','Đang tung');
   const [x,y]=angles[n],spin=360*(1+Math.floor(force*3)),sign=i%2===0?1:-1;
   const a=cube.animate([{transform:from},{transform:this.pose(sign*spin*.55,spin*.46,sign*75,-(18+force*25)),offset:.42},{transform:this.pose(x+sign*spin*.92,y+spin*.92,sign*12,-7),offset:.82},{transform:this.pose(x+sign*spin,y+spin,0,0),offset:1}],{duration:duration+i*70,easing:'cubic-bezier(.18,.65,.35,1)',fill:'forwards'});
   cube.style.transform=to;return a.finished.catch(()=>{});
  });
  await Promise.all(jobs);if(this.serial!==serial)return;
  this.items.forEach(({stage,cube},i)=>{cube.getAnimations().forEach(a=>a.cancel());stage.setAttribute('aria-label','Mặt '+values[i]);});this.values=[...values];this.animated=false;
 }
 cancel(){this.serial++;this.animated=false;this.items.forEach(({cube})=>cube.getAnimations().forEach(a=>a.cancel()));}
}
