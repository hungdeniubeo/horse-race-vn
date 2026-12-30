import {SoftwareScene} from './software3d.js';
// Shared hardware-accelerated renderer. No textures or imported image assets.
// Mesh geometry is indexed, with per-vertex normals and sculpt material IDs.
export const radians=n=>n*Math.PI/180;
export function mul(a,b){
 const c=new Float32Array(9);
 for(let j=0;j<3;j++)for(let i=0;i<3;i++)for(let k=0;k<3;k++)c[j*3+i]+=a[k*3+i]*b[j*3+k];
 return c;
}
export const rx=a=>new Float32Array([1,0,0,0,Math.cos(a),Math.sin(a),0,-Math.sin(a),Math.cos(a)]);
export const ry=a=>new Float32Array([Math.cos(a),0,-Math.sin(a),0,1,0,Math.sin(a),0,Math.cos(a)]);
export const rz=a=>new Float32Array([Math.cos(a),Math.sin(a),0,-Math.sin(a),Math.cos(a),0,0,0,1]);
export const rotations=(x=0,y=0,z=0)=>mul(mul(rx(x),ry(y)),rz(z));
export const transformVec=(m,v)=>[m[0]*v[0]+m[3]*v[1]+m[6]*v[2],m[1]*v[0]+m[4]*v[1]+m[7]*v[2],m[2]*v[0]+m[5]*v[1]+m[8]*v[2]];
const VERTEX=`
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute float aPart;
uniform mat3 uRotation;
uniform vec2 uSize;
uniform vec2 uOrigin;
uniform float uScale;
varying vec3 vNormal;
varying vec3 vLocal;
varying float vPart;
void main(){
 vec3 p=uRotation*aPosition;
 vec2 q=(uOrigin+p.xy*uScale)/uSize*2.0-1.0;
 gl_Position=vec4(q,-p.z*.30,1.0);
 vNormal=normalize(uRotation*aNormal);
 vLocal=aPosition;
 vPart=aPart;
}`;
const FRAGMENT=`
precision mediump float;
uniform vec3 uColor;
uniform float uKind;
uniform float uOpacity;
uniform float uHighlight;
varying vec3 vNormal;
varying vec3 vLocal;
varying float vPart;
float pip(vec2 p,vec2 center){return length(p-center);}
float pips(vec3 p){
 vec3 a=abs(p);vec2 q;float n=1.0;
 if(a.z>=a.x && a.z>=a.y){q=p.xy;n=p.z>0.0?1.0:6.0;}
 else if(a.x>=a.y){q=p.zy;n=p.x>0.0?2.0:5.0;}
 else {q=p.xz;n=p.y>0.0?3.0:4.0;}
 float d=4.0;
 if(n==1.0 || n==3.0 || n==5.0)d=pip(q,vec2(0.0));
 if(n>=2.0){d=min(d,pip(q,vec2(-.47,.47)));d=min(d,pip(q,vec2(.47,-.47)));}
 if(n>=4.0){d=min(d,pip(q,vec2(.47,.47)));d=min(d,pip(q,vec2(-.47,-.47)));}
 if(n==6.0){d=min(d,pip(q,vec2(-.47,0.0)));d=min(d,pip(q,vec2(.47,0.0)));}
 return d;
}
void main(){
 vec3 n=normalize(vNormal);
 vec3 color=uColor;
 float gloss=45.0;float shine=.36;
 if(uKind>.5){
   float d=pips(vLocal);
   bool ace=vLocal.z>0.88;
   float inPip=1.0-(ace?smoothstep(.208,.234,d):smoothstep(.145,.165,d));
   float lip=(1.0-smoothstep(.164,.19,d))*(1.0-inPip);
   color=mix(vec3(.985,.969,.925),vec3(.66,.62,.54),lip*.53);
   color=mix(color,ace?vec3(.80,.085,.10):vec3(.13,.08,.055),inPip);
   gloss=65.0;shine=mix(.28,.08,inPip);
 }else{
   if(vPart>.5 && vPart<1.5)color*=.80;
   if(vPart>1.5 && vPart<2.5){color*=.92;gloss=64.0;shine=.44;
    float edge=1.0-smoothstep(.012,.032,abs(vLocal.y+.89));
    color=mix(color,vec3(1.,.80,.42),.52*edge);}
   if(vPart>2.5){color=vec3(.16,.08,.055);shine=.56;}
 }
 vec3 L=normalize(vec3(-.57,.78,.70));vec3 L2=normalize(vec3(.83,.32,-.32));
 float lit=(uKind>.5 ? .66 : .52)+.54*max(dot(n,L),0.0)+.20*max(dot(n,L2),0.0);
 float spec=shine*pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.0),gloss);
 float spec2=.12*pow(max(dot(n,normalize(L2+vec3(0.,0.,1.))),0.0),24.0);
 float rim=pow(1.0-max(n.z,0.0),3.0)*.105;
 vec3 rgb=color*lit+vec3(1.0,.96,.89)*(spec+spec2+rim);
 if(uHighlight>.5)rgb+=vec3(.12,.09,.015)*pow(1.0-max(n.z,0.0),2.0);
 gl_FragColor=vec4(clamp(rgb,0.0,1.0),uOpacity);
}`;
function compile(gl,kind,src){
 const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
 return s;
}
function link(gl){
 const p=gl.createProgram();gl.attachShader(p,compile(gl,gl.VERTEX_SHADER,VERTEX));gl.attachShader(p,compile(gl,gl.FRAGMENT_SHADER,FRAGMENT));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
}
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
// Expand compact signed geometry into a position / normal / material float buffer.
export function decodeHorse(data){
 const raw=decode(data.vertices),idx=decode(data.indices),view=new DataView(raw.buffer);
 if(raw.length!==data.vertexCount*10||idx.length!==data.indexCount*2)throw Error('Invalid mesh');
 const vertices=new Float32Array(data.vertexCount*7);
 for(let i=0;i<data.vertexCount;i++){
  let b=i*10,j=i*7;
  for(let k=0;k<3;k++){vertices[j+k]=view.getInt16(b+k*2,true)/16000;vertices[j+3+k]=view.getInt8(b+6+k)/127;}
  vertices[j+6]=view.getUint8(b+9);
 }
 const indices=new Uint16Array(data.indexCount),iv=new DataView(idx.buffer);for(let i=0;i<indices.length;i++)indices[i]=iv.getUint16(i*2,true);
 return {vertices,indices};
}
// A watertight rounded cube. Each adjacent face coincides at its perimeter;
// vertices curve over the edges rather than creating six rounded rectangles.
export function roundedCube(segments=18,r=.19){
 const vertices=[],indices=[];
 const axes=[[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]];
 for(const [dim,sign] of axes){
  const a=(dim+1)%3,b=(dim+2)%3,start=vertices.length/7,side=segments+1;
  for(let y=0;y<=segments;y++)for(let x=0;x<=segments;x++){
   const p=[0,0,0];p[dim]=sign;p[a]=x/segments*2-1;p[b]=y/segments*2-1;
   const inner=p.map(n=>Math.max(-1+r,Math.min(1-r,n)));const d=p.map((n,i)=>n-inner[i]);const len=Math.hypot(...d);const n=d.map(v=>v/len);
   vertices.push(...inner.map((z,i)=>z+n[i]*r),...n,0);
  }
  for(let y=0;y<segments;y++)for(let x=0;x<segments;x++){
   const i=start+y*side+x;
   if(sign===1)indices.push(i,i+1,i+side+1,i,i+side+1,i+side);
   else indices.push(i,i+side+1,i+1,i,i+side,i+side+1);
  }
 }
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}
export class GLScene {
 constructor(canvas){
  this.canvas=canvas;this.meshes=new Map();this.ready=false;
  this.init();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.software();});
  canvas.addEventListener('webglcontextrestored',()=>this.init());
 }
 init(){
  try{
   const gl=this.canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:false,preserveDrawingBuffer:true});
   if(!gl)throw Error('WebGL unavailable');
   this.gl=gl;this.meshes=new Map();this.program=link(gl);gl.useProgram(this.program);
   this.attr=Object.fromEntries(['aPosition','aNormal','aPart'].map(k=>[k,gl.getAttribLocation(this.program,k)]));
   this.u=Object.fromEntries(['uRotation','uSize','uOrigin','uScale','uKind','uColor','uOpacity','uHighlight'].map(k=>[k,gl.getUniformLocation(this.program,k)]));
   gl.enable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   gl.clearColor(0,0,0,0);this.cpuCanvas?.remove();this.cpu=null;this.cpuCanvas=null;this.canvas.style.visibility='';this.ready=true;this.canvas.dataset.webgl='ready';this.generation=(this.generation||0)+1;
  }catch(e){console.warn('WebGL:',e.message);this.software();}
 }
 software(){
  let canvas=this.canvas,cpu=new SoftwareScene(canvas);
  if(!cpu.ready){canvas=document.createElement('canvas');canvas.className=this.canvas.className;canvas.setAttribute('aria-hidden','true');cpu=new SoftwareScene(canvas);this.cpuCanvas=canvas;this.canvas.style.visibility='hidden';}
  this.cpu=cpu;this.ready=cpu.ready;this.canvas.dataset.webgl=cpu.ready?'software-3d':'unavailable';this.generation=(this.generation||0)+1;
 }
 mesh(key,data){
  if(this.meshes.has(key))return this.meshes.get(key);
  const gl=this.gl,vbo=gl.createBuffer(),ibo=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
  const mesh={vbo,ibo,count:data.indices.length};this.meshes.set(key,mesh);return mesh;
 }
 begin(bounds){
  if(!this.ready)return null;
  if(this.cpu){if(this.cpuCanvas&&!this.cpuCanvas.isConnected)this.canvas.after(this.cpuCanvas);return this.cpu.begin(bounds);}
  const rect=bounds||this.canvas.getBoundingClientRect(),dpr=Math.min(globalThis.devicePixelRatio||1,2);
  if(rect.width<1||rect.height<1)return null;
  const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
  if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;
  const gl=this.gl;gl.viewport(0,0,w,h);gl.useProgram(this.program);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform2f(this.u.uSize,rect.width,rect.height);this.rect=rect;return rect;
 }
 draw(key,data,{x,y,scale,rotation,color=[1,1,1],kind=0,opacity=1,highlight=0}){
  if(this.cpu){this.cpu.draw(key,data,{x,y,scale,rotation,color,kind,opacity,highlight});return;}
  const gl=this.gl,mesh=this.mesh(key,data),a=this.attr,u=this.u;
  // Each independent object is painted in screen-depth order; clear depth
  // between objects, never color. All surfaces within each object depth-test.
  // Only reset depth under this mesh. Clearing the entire board for every
  // parked piece is costly on high-density mobile displays and software GL.
  const sx=this.canvas.width/this.rect.width,sy=this.canvas.height/this.rect.height;
  const radius=scale*2+2;
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(Math.floor((x-radius)*sx),Math.floor((this.rect.height-y-radius)*sy),
   Math.ceil(radius*2*sx)+1,Math.ceil(radius*2*sy)+1);
  gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST);
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vbo);
  for(const [location,size,offset] of [[a.aPosition,3,0],[a.aNormal,3,12],[a.aPart,1,24]]){
   gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,28,offset);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ibo);gl.uniformMatrix3fv(u.uRotation,false,rotation);
  gl.uniform2f(u.uOrigin,x,this.rect.height-y);gl.uniform1f(u.uScale,scale);gl.uniform3fv(u.uColor,color);gl.uniform1f(u.uKind,kind);gl.uniform1f(u.uOpacity,opacity);gl.uniform1f(u.uHighlight,highlight);
  gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
 }
}
