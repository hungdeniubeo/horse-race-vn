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
