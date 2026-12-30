import test from 'node:test';
import assert from 'node:assert/strict';
import {DiceDisplay} from '../src/dice.js';
test('dice builds exactly one visible face per value, rolls to authoritative face and cancels',async()=>{
 const old={document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame,matchMedia:globalThis.matchMedia};
 class Element{
  constructor(){this.children=[];this.style={};this.attributes={};this.classes=new Set();this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};}
  setAttribute(k,v){this.attributes[k]=v;}
  append(item){this.children.push(item);}
  replaceChildren(){this.children=[];}
 }
 let next;
 try{
  globalThis.document={createElement:()=>new Element()};
  globalThis.requestAnimationFrame=f=>{next=f;return 1;};
  globalThis.cancelAnimationFrame=()=>{next=null;};
  globalThis.matchMedia=()=>({matches:false});
  const root=new Element(),dice=new DiceDisplay(root);
  dice.show([1,6],2);
  assert.equal(root.children.length,2);
  for(const stage of root.children)assert.equal(stage.children.length,1);
  const pips=stage=>stage.children[0].children.filter(p=>p.classes.has('on'));
  assert.equal(pips(root.children[0]).length,1);
  assert.ok(pips(root.children[0])[0].classes.has('red'));
  assert.equal(pips(root.children[1]).length,6);
  const roll=dice.roll([5,1],.5);next(performance.now()+2000);await roll;
  assert.equal(pips(root.children[0]).length,5);assert.equal(pips(root.children[1]).length,1);
  assert.ok(pips(root.children[1])[0].classes.has('red'));
  assert.equal(root.children[1].attributes['aria-label'],'Mặt 1');
  const cancel=dice.roll([2,3]);dice.cancel();await cancel;
  dice.show([4],1);assert.equal(root.children.length,1);assert.equal(pips(root.children[0]).length,4);
 }finally{Object.assign(globalThis,old);}
});

test('every numbered surface settles facing the viewer on either side of the tray',async()=>{
 const {tossPose}=await import('../src/dice.js');
 const {transformVec}=await import('../src/webgl.js');
 const normals=[[0,0,1],[1,0,0],[0,1,0],[0,-1,0],[-1,0,0],[0,0,-1]];
 for(const index of [0,1])for(const force of [0,.5,1]){
  for(let n=1;n<=6;n++){
   const pose=tossPose(n,index,1,force);
   assert.ok(transformVec(pose.rotation,normals[n-1])[2]>.99);
   assert.ok(Math.abs(pose.lift)<1e-6);
   assert.ok(tossPose(n,index,.3,force).lift>.12);
  }
 }
});

test('3D handoff matches the resting tilt, the previous result and both diagonal pip patterns',async()=>{
 const {tossPose,meshOpacity}=await import('../src/dice.js');
 const {transformVec}=await import('../src/webgl.js');
 assert.equal(meshOpacity(0),0);assert.equal(meshOpacity(.5),1);assert.equal(meshOpacity(1),0);
 assert.ok(meshOpacity(.88)>meshOpacity(.96));
 for(const i of [0,1])for(let n=1;n<=6;n++){
  const final=tossPose(n,i,1,.75);
  const next=tossPose(7-n,i,0,.2,n);
  for(let k=0;k<9;k++)assert.ok(Math.abs(final.rotation[k]-next.rotation[k])<1e-6);
  const near=tossPose(n,i,.999,.75);
  assert.ok(Math.abs(near.lift)<.00001);
  for(let k=0;k<9;k++)assert.ok(Math.abs(final.rotation[k]-near.rotation[k])<.0001);
  if(n===2||n===3){
   const corner=n===2?[1,.47,-.47]:[-.47,1,.47];
   const [x,y]=transformVec(final.rotation,corner);
   assert.ok(x*y<0);
   const angle=(i?1:-1)*6.5*Math.PI/180;
   const a=x*Math.cos(angle)-y*Math.sin(angle),b=y*Math.cos(angle)+x*Math.sin(angle);
   assert.ok(Math.abs(a+b)<1e-5);
  }
 }
});
