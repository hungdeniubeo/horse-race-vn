// Real-time CPU rasterizer for devices that do not expose WebGL.
// It projects the SAME indexed meshes, depth-tests every triangle, shades
// surface normals, and implements the actual dice face markings. No sprites.
const clamp=x=>Math.max(0,Math.min(1,x));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);};
const L=unit([-.57,.78,.70]),L2=unit([.83,.32,-.32]),H=unit([L[0],L[1],L[2]+1]),H2=unit([L2[0],L2[1],L2[2]+1]);
const marks={1:[[0,0]],2:[[-.47,.47],[.47,-.47]],3:[[-.47,.47],[0,0],[.47,-.47]],4:[[-.47,.47],[.47,-.47],[.47,.47],[-.47,-.47]],5:[[-.47,.47],[.47,-.47],[.47,.47],[-.47,-.47],[0,0]],6:[[-.47,.47],[.47,-.47],[.47,.47],[-.47,-.47],[-.47,0],[.47,0]]};
function diceColor(x,y,z){
 const a=Math.abs(x),b=Math.abs(y),c=Math.abs(z);let n,q,r;
 if(c>=a&&c>=b){n=z>0?1:6;q=x;r=y;}
 else if(a>=b){n=x>0?2:5;q=z;r=y;}
 else{n=y>0?3:4;q=x;r=z;}
 let d=10;for(const [u,v] of marks[n])d=Math.min(d,(q-u)**2+(r-v)**2);
 const pip=clamp(((n===1?.234:.165)-Math.sqrt(d))/.021),lip=clamp((.19-Math.sqrt(d))/.026)*(1-pip);
 const color=[.985,.969,.925];
 for(let i=0;i<3;i++){const edge=[.66,.62,.54][i],ink=(n===1?[.8,.085,.10]:[.13,.08,.055])[i];color[i]=(color[i]+(edge-color[i])*lip*.53)*(1-pip)+ink*pip;}
 return color;
}
function raster(data,rotation,scale,color,kind,highlight,pixels,scratch){
 const n=data.vertices.length/7,v=data.vertices,idx=data.indices,half=pixels/2,m=rotation;
 // Intermediate projection and depth buffers never escape a draw. The
 // cached image owns its pixels, so subsequent frames can reuse the buffers.
 if(!scratch.x||scratch.x.length<n){
  scratch.x=new Float32Array(n);scratch.y=new Float32Array(n);
  scratch.z=new Float32Array(n);scratch.shade=new Float32Array(n*3);
 }
 if(!scratch.depth||scratch.depth.length<pixels*pixels)scratch.depth=new Float32Array(256*256);
 const {x,y,z,shade,depth}=scratch;depth.fill(-100,0,pixels*pixels);
 const bmp=document.createElement('canvas');bmp.width=bmp.height=pixels;const ctx=bmp.getContext('2d'),image=ctx.createImageData(pixels,pixels),dst=image.data;
 for(let i=0;i<n;i++){
  const j=i*7,k=i*3,px=v[j],py=v[j+1],pz=v[j+2],nx=v[j+3],ny=v[j+4],nz=v[j+5],part=v[j+6];
  x[i]=half+(m[0]*px+m[3]*py+m[6]*pz)*scale;y[i]=half-(m[1]*px+m[4]*py+m[7]*pz)*scale;z[i]=m[2]*px+m[5]*py+m[8]*pz;
  let u=m[0]*nx+m[3]*ny+m[6]*nz,w=m[1]*nx+m[4]*ny+m[7]*nz,q=m[2]*nx+m[5]*ny+m[8]*nz;
  const inv=1/Math.sqrt(u*u+w*w+q*q);u*=inv;w*=inv;q*=inv;
  const nl=Math.max(0,u*L[0]+w*L[1]+q*L[2]),nl2=Math.max(0,u*L2[0]+w*L2[1]+q*L2[2]);
  const nh=Math.max(0,u*H[0]+w*H[1]+q*H[2]),nh2=Math.max(0,u*H2[0]+w*H2[1]+q*H2[2]),rim=1-Math.max(q,0);
  const lum=(kind?.66:.52)+.54*nl+.20*nl2;
  const spec=(kind?.28:part===2?.40:part===3?.09:.36)*Math.pow(nh,kind?65:part===2?60:45)+.12*Math.pow(nh2,24)+.08*rim*rim*rim+(highlight?.1*rim*rim:0);
  if(kind){shade[k]=lum;shade[k+1]=spec;shade[k+2]=0;}
  else{
   const tint=part===1?.80:part===2?.92:part===3?.21:1;
   shade[k]=clamp(color[0]*tint*lum+spec);shade[k+1]=clamp(color[1]*tint*lum+spec*.96);shade[k+2]=clamp(color[2]*tint*lum+spec*.89);
   if(part===2&&Math.abs(py+.89)<.025){
    shade[k]=shade[k]*.6+.38;shade[k+1]=shade[k+1]*.6+.30;shade[k+2]=shade[k+2]*.6+.16;
   }
  }
 }
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i],b=idx[i+1],c=idx[i+2],ax=x[a],ay=y[a],bx=x[b],by=y[b],cx=x[c],cy=y[c];
  const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);// Both closed meshes are wound CCW. Screen-space Y points down.
  if(det>=-1e-5)continue;
  const minX=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),maxX=Math.min(pixels-1,Math.floor(Math.max(ax,bx,cx)-.5));
  const minY=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),maxY=Math.min(pixels-1,Math.floor(Math.max(ay,by,cy)-.5));
  const ai=a*3,bi=b*3,ci=c*3,aj=a*7,bj=b*7,cj=c*7;
  for(let yy=minY;yy<=maxY;yy++)for(let xx=minX;xx<=maxX;xx++){
   const dx=xx+.5-cx,dy=yy+.5-cy,w=((by-cy)*dx+(cx-bx)*dy)/det,u=((cy-ay)*dx+(ax-cx)*dy)/det,t=1-w-u;
   if(w<-.00001||u<-.00001||t<-.00001)continue;
   const zz=z[a]*w+z[b]*u+z[c]*t,k=yy*pixels+xx;
   if(zz<depth[k])continue;depth[k]=zz;const j=k*4;
   if(kind){
    const localX=v[aj]*w+v[bj]*u+v[cj]*t,localY=v[aj+1]*w+v[bj+1]*u+v[cj+1]*t,localZ=v[aj+2]*w+v[bj+2]*u+v[cj+2]*t;
    const base=diceColor(localX,localY,localZ),lum=shade[ai]*w+shade[bi]*u+shade[ci]*t,spec=shade[ai+1]*w+shade[bi+1]*u+shade[ci+1]*t;
    dst[j]=255*clamp(base[0]*lum+spec);dst[j+1]=255*clamp(base[1]*lum+spec*.96);dst[j+2]=255*clamp(base[2]*lum+spec*.89);
   }else{
    dst[j]=255*(shade[ai]*w+shade[bi]*u+shade[ci]*t);dst[j+1]=255*(shade[ai+1]*w+shade[bi+1]*u+shade[ci+1]*t);dst[j+2]=255*(shade[ai+2]*w+shade[bi+2]*u+shade[ci+2]*t);
   }
   dst[j+3]=255;
  }
 }
 ctx.putImageData(image,0,0);return bmp;
}
export class SoftwareScene {
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.cache=new Map();this.scratch={};this.ready=!!this.ctx;}
 begin(bounds){
  const r=bounds||this.canvas.getBoundingClientRect(),dpr=Math.min(globalThis.devicePixelRatio||1,1.75);
  if(r.width<1||r.height<1||!this.ready)return null;
  const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
  if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;
  const ctx=this.ctx;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,r.width,r.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';this.dpr=dpr;return r;
 }
 draw(key,data,{x,y,scale,rotation,color=[1,1,1],kind=0,opacity=1,highlight=0,moving=false}){
  // Supersampling gives clean, antialiased contours at playing-piece scale.
  const size=Math.max(16,Math.ceil(scale*3.6)),px=Math.max(32,Math.min(256,Math.ceil(size*this.dpr*(moving||kind?1:1.35))));
  const sig=[key,px,Math.round(scale*4),rotation.map(v=>Math.round(v*110)).join(','),color.join(','),highlight].join('|');
  let bmp=this.cache.get(sig);
  if(!bmp){
   bmp=raster(data,rotation,scale*px/size,color,kind,highlight,px,this.scratch);
   if(this.cache.size>=56)this.cache.delete(this.cache.keys().next().value);
   this.cache.set(sig,bmp);
  }
  this.ctx.globalAlpha=opacity;this.ctx.drawImage(bmp,x-size/2,y-size/2,size,size);this.ctx.globalAlpha=1;
 }
}
