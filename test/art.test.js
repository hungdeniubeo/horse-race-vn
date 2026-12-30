import test from 'node:test';
import assert from 'node:assert/strict';
import {HORSE_MESH} from '../src/horse-mesh.js';
import {decodeHorse,roundedCube,transformVec} from '../src/webgl.js';
import {makeHorseArt,yawForStep,YARD_YAW} from '../src/horse-art.js';
import {DICE_FACE_NORMALS,faceRotation} from '../src/dice.js';
test('horse is actual indexed mesh, has normals and four sculpt material parts',()=>{
 const mesh=decodeHorse(HORSE_MESH),v=mesh.vertices,i=mesh.indices;
 assert.equal(v.length,HORSE_MESH.vertexCount*7);assert.equal(i.length,HORSE_MESH.indexCount);
 assert.ok(v.length>5000);assert.ok(i.length>10000);
 assert.ok(i.every(x=>x<HORSE_MESH.vertexCount));
 const parts=new Set();for(let j=0;j<v.length;j+=7){parts.add(v[j+6]);assert.ok(Number.isFinite(v[j]));assert.ok(Math.abs(Math.hypot(v[j+3],v[j+4],v[j+5])-1)<.05);}
 assert.deepEqual([...parts].sort(),[0,1,2,3]);
});
test('horse hit target has color and no image data',()=>{
 const old=globalThis.document;
 try{
  globalThis.document={createElement(tag){return {tag,setAttribute(k,v){this[k]=v;}}}};
  const el=makeHorseArt(2);assert.equal(el.tag,'span');assert.equal(el['data-model-color'],'2');assert.equal(el['aria-hidden'],'true');assert.equal(el.src,undefined);
 }finally{globalThis.document=old;}
});
test('horse turns to actual track movement direction',()=>{
 assert.equal(yawForStep([8,0],[8,1]),0);assert.equal(yawForStep([7,2],[8,2]),-Math.PI/2);assert.equal(yawForStep([2,5],[2,5]),YARD_YAW);
});
test('every dice result rotates its actual face normal toward the camera',()=>{
 for(let n=1;n<=6;n++){const v=transformVec(faceRotation(n),DICE_FACE_NORMALS[n]);assert.ok(Math.abs(v[0])<1e-6&&Math.abs(v[1])<1e-6&&Math.abs(v[2]-1)<1e-6, String(n));}
});
test('rounded dice geometry is watertight across all six faces after welding',()=>{
 const {vertices,indices}=roundedCube(10),map=new Map(),weld=[];
 for(let i=0;i<vertices.length;i+=7){const key=Array.from(vertices.slice(i,i+3)).map(x=>Math.round(x*1e6)).join(',');if(!map.has(key))map.set(key,map.size);weld.push(map.get(key));}
 const edges=new Map();for(let i=0;i<indices.length;i+=3){const t=Array.from(indices.slice(i,i+3)).map(k=>weld[k]);for(const [a,b] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){const key=[a,b].sort((x,y)=>x-y).join(',');edges.set(key,(edges.get(key)||0)+1);}}
 assert.ok([...edges.values()].every(n=>n===2));
});
