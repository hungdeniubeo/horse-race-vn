import test from 'node:test';
import assert from 'node:assert/strict';
import {HORSE_MESH} from '../src/horse-mesh.js';
import {CLASSIC_MESH} from '../src/classic-mesh.js';
import {SOURCE_MESH} from '../src/source-mesh.js';
import {decodeHorse,roundedCube} from '../src/webgl.js';
import {makeHorseArt,yawForStep,YARD_YAW,SOURCE_HORSE_PATH,profileYaw} from '../src/horse-art.js';
import {dicePips} from '../src/dice.js';
test('horse is actual indexed mesh, has normals and four sculpt material parts',()=>{
 const mesh=decodeHorse(HORSE_MESH),v=mesh.vertices,i=mesh.indices;
 assert.equal(v.length,HORSE_MESH.vertexCount*7);assert.equal(i.length,HORSE_MESH.indexCount);
 assert.ok(v.length>5000);assert.ok(i.length>10000);
 assert.ok(i.every(x=>x<HORSE_MESH.vertexCount));
 const parts=new Set();for(let j=0;j<v.length;j+=7){parts.add(v[j+6]);assert.ok(Number.isFinite(v[j]));assert.ok(Math.abs(Math.hypot(v[j+3],v[j+4],v[j+5])-1)<.05);}
 assert.deepEqual([...parts].sort(),[0,1,2,3]);
});
test('traditional head-and-neck token is a distinct solid indexed mesh',()=>{
 const classic=decodeHorse(CLASSIC_MESH);assert.notEqual(CLASSIC_MESH.vertices,HORSE_MESH.vertices);
 assert.ok(CLASSIC_MESH.vertexCount>1000);assert.ok(classic.indices.every(i=>i<CLASSIC_MESH.vertexCount));
 const parts=new Set();for(let j=6;j<classic.vertices.length;j+=7)parts.add(classic.vertices[j]);
 assert.deepEqual([...parts].sort(),[0,1,2,3]);
});
test('horse hit target has color and no image data',()=>{
 const old=globalThis.document;
 try{
  globalThis.document={createElement(tag){return {tag,setAttribute(k,v){this[k]=v;}}}};
  const el=makeHorseArt(2);assert.equal(el.tag,'span');assert.equal(el['data-model-color'],'2');assert.equal(el['aria-hidden'],'true');assert.equal(el.src,undefined);assert.ok(el.innerHTML.includes(SOURCE_HORSE_PATH));
 }finally{globalThis.document=old;}
});
test('horse turns to actual track movement direction',()=>{
 assert.equal(yawForStep([8,0],[8,1]),0);assert.equal(yawForStep([7,2],[8,2]),-Math.PI/2);assert.equal(yawForStep([2,5],[2,5]),YARD_YAW);
});
test('each 2D face has exactly its number of pips and only the single pip is red',()=>{
 for(let n=1;n<=6;n++){
  const pips=dicePips(n);assert.equal(pips.length,9);
  assert.equal(pips.filter(p=>p.on).length,n);
  assert.equal(pips.filter(p=>p.on&&p.red).length,n===1?1:0);
 }
 assert.equal(dicePips(1)[4].red,true);
});
test('rounded dice geometry is watertight across all six faces after welding',()=>{
 const {vertices,indices}=roundedCube(10),map=new Map(),weld=[];
 for(let i=0;i<vertices.length;i+=7){const key=Array.from(vertices.slice(i,i+3)).map(x=>Math.round(x*1e6)).join(',');if(!map.has(key))map.set(key,map.size);weld.push(map.get(key));}
 const edges=new Map();for(let i=0;i<indices.length;i+=3){const t=Array.from(indices.slice(i,i+3)).map(k=>weld[k]);for(const [a,b] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){const key=[a,b].sort((x,y)=>x-y).join(',');edges.set(key,(edges.get(key)||0)+1);}}
 assert.ok([...edges.values()].every(n=>n===2));
});

test('software 3D fallback rasterizes the real horse and solid dice, including light and dark pips', async()=>{
 const {SoftwareScene}=await import('../src/software3d.js');
 const {rotations}=await import('../src/webgl.js');
 const old=globalThis.document,rendered=[];
 function mockCanvas(){const c={width:0,height:0,getBoundingClientRect:()=>({width:100,height:100}),getContext:()=>ctx};const ctx={setTransform(){},clearRect(){},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},putImageData(img){c.image=img;},drawImage(img){rendered.push(img.image);}};return c;}
 try{
  globalThis.document={createElement:()=>mockCanvas()};
  const scene=new SoftwareScene(mockCanvas());scene.begin();
  scene.draw('horse',decodeHorse(HORSE_MESH),{x:50,y:50,scale:25,rotation:rotations(.24,-.62),color:[.8,.1,.15]});
  scene.draw('dice',roundedCube(10),{x:50,y:50,scale:23,rotation:rotations(.2,-.3),kind:1});
  assert.equal(rendered.length,2);
  for(const img of rendered){let opaque=0,dark=0,light=0;for(let p=0;p<img.data.length;p+=4){if(img.data[p+3]){opaque++;if(img.data[p]<70)dark++;if(img.data[p]>180)light++;}}assert.ok(opaque>100);if(img===rendered[1]){assert.ok(dark>5);assert.ok(light>100);}}
 }finally{globalThis.document=old;}
});

test('user source silhouette is a solid beveled 3D mesh with round foot and both side details',()=>{
 const {vertices:v,indices:i}=decodeHorse(SOURCE_MESH);
 assert.ok(SOURCE_MESH.vertexCount>1500);assert.ok(i.length>5000);
 assert.ok(i.every(x=>x<SOURCE_MESH.vertexCount));
 let minZ=Infinity,maxZ=-Infinity;
 const parts=new Set();
 for(let j=0;j<v.length;j+=7){assert.ok(Number.isFinite(v[j]));assert.ok(Math.abs(Math.hypot(v[j+3],v[j+4],v[j+5])-1)<.05);minZ=Math.min(minZ,v[j+2]);maxZ=Math.max(maxZ,v[j+2]);parts.add(v[j+6]);}
 assert.ok(maxZ-minZ>1);assert.deepEqual([...parts].sort(),[0,1,2,3]);
 assert.ok(Math.abs(profileYaw(Math.PI/2)-Math.PI/2)>.35);
});

test('artist layout configuration drives resting and animated piece sizing',async()=>{
 const {PIECE_LAYOUT,MODEL_STYLES,HORSE_COLORS}=await import('../src/model-config.js');
 const {TRACK_WIDTH,YARD_WIDTH,YARD_YAW,hopTimeline}=await import('../src/hop-motion.js');
 assert.equal(TRACK_WIDTH,PIECE_LAYOUT.trackWidth);
 assert.equal(YARD_WIDTH,PIECE_LAYOUT.yardWidth);
 assert.equal(YARD_YAW,PIECE_LAYOUT.yardYaw);
 assert.equal(HORSE_COLORS.length,4);
 for(const color of HORSE_COLORS)assert.ok(color.length===3&&color.every(c=>c>=0&&c<=1));
 for(const style of Object.values(MODEL_STYLES))assert.ok(style.scale>0&&style.shadowWidth>0);
 const timeline=hopTimeline({kind:'release',color:0,path:[{zone:'yard',position:[10.5,1.5]},{zone:'track',position:[8,0]}]});
 assert.equal(timeline.frames[0].width,YARD_WIDTH+'%');
 assert.equal(timeline.frames.at(-1).width,TRACK_WIDTH+'%');
});

test('every model is grounded on its actual base through turns and hops, not the silhouette center',async()=>{
 const {meshFoot,groundedOrigin}=await import('../src/horse-art.js');
 const {rotations,transformVec,radians}=await import('../src/webgl.js');
 const {MODEL_STYLES,PIECE_LAYOUT}=await import('../src/model-config.js');
 for(const [name,data] of [['source',SOURCE_MESH],['classic',CLASSIC_MESH],['full',HORSE_MESH]]){
  const mesh=decodeHorse(data),foot=meshFoot(mesh),settings=MODEL_STYLES[name];
  assert.ok(foot.every(Number.isFinite));assert.ok(foot[1]<-.8);
  for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5,.63])for(const tilt of [0,.065,-.065,.48]){
   const rotation=rotations(radians(PIECE_LAYOUT.cameraPitch),profileYaw(yaw,settings.profileBias),tilt);
   const scale=42*settings.scale,{x,y}=groundedOrigin(120,163,scale,rotation,foot),p=transformVec(rotation,foot);
   assert.ok(Math.abs(x+p[0]*scale-120)<1e-5);
   assert.ok(Math.abs(y-p[1]*scale-163)<1e-5);
  }
 }
});
