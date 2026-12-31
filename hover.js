// Cờ cá ngựa • Ngựa gọn hơn 13% và nhấp nhô khi rê chuột • v0.18.8
// Lưu toàn bộ nội dung vào file hover.cjs bên cạnh package.json rồi chạy node hover.cjs.
// Tương thích bản GitHub cad4cef, bản app.js đã dán và bản sửa 0.18.7.
// Chạy từ thư mục horse-race-vn. Chỉ sửa các đoạn liên quan đến hiệu ứng.
// Không tải thư viện, không gọi mạng và không chạy lệnh Git.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {spawnSync} = require('node:child_process');
const files = ['src/app.js','src/horse-art.js','src/marker.js','package.json'];
const read = file => fs.readFileSync(file,'utf8');
const check = (ok,msg) => { if (!ok) throw Error(msg); };
function one(text, pattern, replacement) {
  const matches = [...text.matchAll(new RegExp(pattern.source,pattern.flags+'g'))];
  check(matches.length===1,'Không xác định được đúng một vị trí sửa cho '+pattern);
  return text.replace(pattern,()=>replacement);
}
const _APP_INSERT = "  inspect(token,i);\n  // Only a mouse over this horse can start the cue. Keep the hit box still.\n  let hideHover=null;\n  function startHover(event){\n   if(event.pointerType!=='mouse'||event.buttons||hideHover||token.disabled||!canAct())return;\n   const angle=h.zone==='yard'?0:arrowPlacement(state,previewRoute(groups,i),turns).angle;\n   hideHover=showMarker(token,angle);\n  }\n  function stopHover(){\n   hideHover?.();\n   hideHover=null;\n  }\n  token.addEventListener('pointerenter',startHover,{signal});\n  token.addEventListener('pointermove',startHover,{signal});\n  for(const type of ['pointerleave','pointerdown','pointercancel']){\n   token.addEventListener(type,stopHover,{signal});\n  }\n  window.addEventListener('blur',stopHover,{signal});\n  signal.addEventListener('abort',stopHover,{once:true});";
const _OLD_INSERT = "  inspect(token,i);\n  // One marker per legal horse. Keep the click target and shadow stationary.\n  const angle=h.zone==='yard'?0:arrowPlacement(state,previewRoute(groups,i),turns).angle;\n  signal.addEventListener('abort',showMarker(token,angle),{once:true});";
const _ART_INSERT = "   if(!image)continue;\n   // While a move is available the marker owns the cached pose. Never\n   // paint the same horse twice or animate the button used for hit testing.\n   const surface=m.token.querySelector('canvas.marker-frame');\n   if(surface){\n    surface.width=image.width;\n    surface.height=image.height;\n    surface.getContext('2d').drawImage(image,0,0);\n   }else ctx.drawImage(image,m.footX-side/2,m.footY-m.base*m.size-side/2,side,side);";
const _MARKER_NEW = "// Mũi tên chỉ quân + ngựa nhấp nhô.\n// Cách dùng:  const hide = showMarker(horseElement);   // bật\n//             hide();                                  // tắt (gọi trước khi cho ngựa đi)\nconst PERIOD=900; // ms cho một nhịp nhún\nconst active=new WeakMap();\nlet uid=0;\n\nfunction arrowSvg(id){\n const shape='M25 5H39Q45 5 45 11V23H52Q60 23 55 30L37 49Q32 54 27 49L9 30Q4 23 12 23H19V11Q19 5 25 5Z';\n return `<svg viewBox=\"0 0 64 62\" width=\"100%\" style=\"display:block;overflow:visible;filter:drop-shadow(0 0 5px rgba(255,196,0,.75))\">\n  <defs><linearGradient id=\"${id}\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n   <stop offset=\"0\" stop-color=\"#fff27a\"/><stop offset=\".5\" stop-color=\"#ffc61a\"/><stop offset=\"1\" stop-color=\"#ff8a00\"/>\n  </linearGradient></defs>\n  <g stroke=\"#7a3300\" stroke-width=\"6\" stroke-linejoin=\"round\" fill=\"#7a3300\">\n   <path d=\"${shape}\"/><path d=\"${shape}\" transform=\"translate(0 5)\"/>\n  </g>\n  <path d=\"${shape}\" transform=\"translate(0 4)\" fill=\"#d96a00\"/>\n  <path d=\"${shape}\" fill=\"url(#${id})\" stroke=\"#fff4b8\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/>\n  <path d=\"M24 10Q24 9 26 9H32Q28 12 28 17V27H15Q11 27 14 26H24Z\" fill=\"#fff\" opacity=\".65\"/>\n </svg>`;\n}\n\nexport function showMarker(horse,angle=0){\n if(active.has(horse))return active.get(horse);\n const yard=horse.classList.contains('yardpiece');\n const layer=document.createElement('span');\n layer.className='horse-marker';\n layer.setAttribute('aria-hidden','true');\n layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:visible';\n const frame=document.createElement('canvas');\n frame.className='piece-frame marker-frame';\n const arrow=document.createElement('span');\n arrow.className='marker-arrow';\n arrow.innerHTML=arrowSvg('marker-gold-'+(++uid));\n // Track models extend above the hit box. Use a side cue near the top edge.\n Object.assign(arrow.style,{\n  position:'absolute',width:yard?'44%':'62%',\n  left:angle?(angle>0?'145%':'-45%'):'50%',\n  top:angle?(Math.abs(angle)>60?'15%':'-33%'):(yard?'-9%':'-80%'),\n  transform:angle?'translate(-50%,-50%) rotate('+angle+'deg)':'translate(-50%,-100%)'\n });\n layer.append(frame,arrow);\n horse.append(layer);\n const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;\n const hop=reduced?null:layer.animate?.([\n  {transform:'translateY(0)',offset:0,easing:'ease-out'},\n  {transform:yard?'translateY(-16%)':'translateY(-22%)',offset:.41,easing:'ease-in'},\n  {transform:'translateY(0)',offset:.82},\n  {transform:'translateY(0)',offset:1}\n ],{duration:PERIOD,iterations:Infinity});\n const hide=()=>{\n  if(!active.delete(horse))return;\n  hop?.cancel();\n  layer.remove();\n };\n active.set(horse,hide);\n return hide;\n}\n";
const _MARKER_OLD = "// Mũi tên chỉ quân + ngựa nhấp nhô.\n// Cách dùng:  const hide = showMarker(horseElement);   // bật\n//             hide();                                  // tắt (gọi trước khi cho ngựa đi)\nconst PERIOD=900; // ms cho một nhịp nhún\nconst active=new WeakMap();\nlet uid=0;\n\nfunction arrowSvg(id){\n const shape='M25 5H39Q45 5 45 11V23H52Q60 23 55 30L37 49Q32 54 27 49L9 30Q4 23 12 23H19V11Q19 5 25 5Z';\n return `<svg viewBox=\"0 0 64 62\" width=\"100%\" style=\"display:block;overflow:visible;filter:drop-shadow(0 0 5px rgba(255,196,0,.75))\">\n  <defs><linearGradient id=\"${id}\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n   <stop offset=\"0\" stop-color=\"#fff27a\"/><stop offset=\".5\" stop-color=\"#ffc61a\"/><stop offset=\"1\" stop-color=\"#ff8a00\"/>\n  </linearGradient></defs>\n  <g stroke=\"#7a3300\" stroke-width=\"6\" stroke-linejoin=\"round\" fill=\"#7a3300\">\n   <path d=\"${shape}\"/><path d=\"${shape}\" transform=\"translate(0 5)\"/>\n  </g>\n  <path d=\"${shape}\" transform=\"translate(0 4)\" fill=\"#d96a00\"/>\n  <path d=\"${shape}\" fill=\"url(#${id})\" stroke=\"#fff4b8\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/>\n  <path d=\"M24 10Q24 9 26 9H32Q28 12 28 17V27H15Q11 27 14 26H24Z\" fill=\"#fff\" opacity=\".65\"/>\n </svg>`;\n}\n\nexport function showMarker(horse){\n if(active.has(horse))return active.get(horse);\n\n const arrow=document.createElement('div');\n arrow.style.cssText='position:absolute;pointer-events:none;z-index:50;transform:translate(-50%,-100%)';\n arrow.innerHTML=arrowSvg('marker-gold-'+(++uid));\n horse.parentElement.appendChild(arrow);\n\n // Đặt mũi tên ngay trên đầu ngựa (không đổi layout của bàn cờ).\n const box=horse.getBoundingClientRect(),base=arrow.offsetParent;\n let x=box.left+box.width/2,y=box.top,w=box.width,h=box.height;\n if(base&&!(base===document.body&&getComputedStyle(base).position==='static')){\n  const b=base.getBoundingClientRect(),k=b.width/base.offsetWidth||1;\n  x=(x-b.left)/k-base.clientLeft+base.scrollLeft;\n  y=(y-b.top)/k-base.clientTop+base.scrollTop;\n  w/=k;h/=k;\n }else{x+=window.scrollX;y+=window.scrollY;}\n Object.assign(arrow.style,{left:x+'px',top:(y-h*.07)+'px',width:(w*.68)+'px'});\n\n const oldOrigin=horse.style.transformOrigin;\n horse.style.transformOrigin='50% 100%';\n const pose=(offset,up,sx,sy,easing='ease-in-out')=>({offset,easing,transform:`translateY(${-up*h}px) scale(${sx},${sy})`});\n // composite:'add' giữ nguyên transform sẵn có của quân cờ.\n const hop=horse.animate([\n  pose(0,0,1,1),\n  pose(.14,0,1.07,.92,'ease-out'),   // nhún lấy đà\n  pose(.46,.14,.97,1.04,'ease-in'),  // bật lên\n  pose(.72,0,.98,1.03,'ease-out'),   // đáp xuống\n  pose(.82,0,1.08,.91),              // lún nhẹ\n  pose(1,0,1,1)\n ],{duration:PERIOD,iterations:Infinity,composite:'add'});\n\n const move=(offset,up,easing='ease-in-out')=>({offset,easing,transform:`translateY(${-up*h}px)`});\n const float=arrow.firstElementChild.animate([\n  move(0,0),move(.14,-.03,'ease-out'),move(.48,.19,'ease-in'),move(.8,-.03),move(1,0)\n ],{duration:PERIOD,iterations:Infinity});\n\n const hide=()=>{\n  if(!active.delete(horse))return;\n  hop.cancel();float.cancel();arrow.remove();\n  horse.style.transformOrigin=oldOrigin;\n };\n active.set(horse,hide);\n return hide;\n}\n";
function fixApp(app){
  if (app.includes(_APP_INSERT)) return app;
  if (app.includes(_OLD_INSERT)) return app.replace(_OLD_INSERT,()=>_APP_INSERT);
  // Phiên bản trước đã có thể được dán từ public/src, mang theo mã phiên bản cũ.
  app=app.replace(/(from\s*['"]\.\/[\w.-]+\.js)\?v=0\.18\.6(?=['"])/g,'$1')
    .replace(/^\s*import\s*\{\s*showMarker\s*\}\s*from\s*['"]\.\/marker\.js['"];?[ \t]*\n/gm,'\n')
    .replace(/^[ \t]*let horseMarkers\s*=\s*\[\];\s*function clearHorseMarkers\(\)\s*\{\s*horseMarkers\.forEach\(hide\s*=>\s*hide\(\)\);\s*horseMarkers\s*=\s*\[\];\s*\}\s*/gm,'')
    .replace(/^[ \t]*clearHorseMarkers\(\);[ \t]*\n/gm,'')
    .replace(/^[ \t]*if\s*\(token\)\s*\{\s*horseMarkers\.push\(showMarker\(token\)\);\s*\}[ \t]*\n/gm,'')
    .replace(/^[ \t]*horseMarkers\.push\(showMarker\(token\)\);[ \t]*\n/gm,'');
  check(!/horseMarkers|clearHorseMarkers|\bshowMarker\b/.test(app),'Có mã marker tùy chỉnh trong app.js. Giữ nguyên để tránh ghi đè.');
  app=one(app,/\n+const params=new URL/,"\nimport {showMarker} from './marker.js';\nconst params=new URL");
  app=app.replace('routeDots,approachAngle','routeDots,arrowPlacement,approachAngle');
  check(app.includes('routeDots,arrowPlacement,approachAngle'),'Không tìm thấy import của move-preview.js.');
  app=one(app,/^[ \t]*if\(!move\)return;\s*selectedHorse=null;/m,' if(!move)return;\n previewEvents?.abort();\n selectedHorse=null;');
  app=app.replace('trail=null,arrow=null;','trail=null;').replace('trail?.remove();arrow?.remove();','trail?.remove();')
    .replace(/(?:  if\(horse==null\)return;\n)?  const \{row,col,angle\}=arrowPlacement\(state,route,turns\);\n  arrow=cue\('horse-arrow'\);\n  place\(arrow,.*\n  arrow\.style\.rotate=.*\n  arrow\.innerHTML=.*\n/,'');
  check(!app.includes("cue('horse-arrow')")&&/function renderPreviews\(valid\)\s*\{\s*previewEvents\?\.abort\(\);/.test(app),'Kiểm tra lại renderPreviews.');
  return one(app,/^  inspect\(token,i\);[ \t]*$/m,_APP_INSERT);
}
function main(){
  check(fs.existsSync('src/app.js')&&fs.existsSync('package.json'),'Hãy mở Terminal ở thư mục gốc horse-race-vn.');
  const raw=files.map(f=>f==='src/marker.js'&&!fs.existsSync(f)?null:read(f));
  const [app,art,marker,pkg]=raw.map(v=>v?.replace(/\r\n/g,'\n'));
  const meta=JSON.parse(pkg);
  check(meta.name==='horse-race-vn'&&['0.18.6','0.18.7','0.18.8'].includes(meta.version),'Dự án hoặc mã phiên bản đã đổi. Chưa ghi file nào.');
  let renderer=art;
  if(!art.includes("querySelector('canvas.marker-frame')")){
    renderer=one(art,/^   if\(image\)ctx\.drawImage\(image,m\.footX-side\/2,m\.footY-m\.base\*m\.size-side\/2,side,side\);$/m,_ART_INSERT);
    renderer=one(renderer,/node\.matches\?\.\('button\.horse'\)/,"node.matches?.('button.horse, .horse-marker')");
  }
  if(!renderer.includes('const HORSE_WIDTH=')){
    renderer=one(renderer,/const mesh=decodeHorse\(CLASSIC_MESH\),foot=meshFoot\(mesh\);/,"// Narrow the footprint of the horse in every orientation. Keep its height\n// and the center of its base fixed. This mesh is decoded once per module.\nconst HORSE_WIDTH=0.87;\nconst mesh=decodeHorse(CLASSIC_MESH),foot=meshFoot(mesh);\nconst vertices=mesh.vertices;\nfor(let i=0;i<vertices.length;i+=7){\n vertices[i]=foot[0]+(vertices[i]-foot[0])*HORSE_WIDTH;\n vertices[i+2]=foot[2]+(vertices[i+2]-foot[2])*HORSE_WIDTH;\n // Transform normals by the inverse transpose for correct lighting.\n const nx=vertices[i+3]/HORSE_WIDTH,ny=vertices[i+4],nz=vertices[i+5]/HORSE_WIDTH;\n const len=Math.hypot(nx,ny,nz)||1;\n vertices[i+3]=nx/len;\n vertices[i+4]=ny/len;\n vertices[i+5]=nz/len;\n}");
    renderer=one(renderer,/rx=m\.scale\*settings\.shadowWidth\*/,'rx=m.scale*settings.shadowWidth*HORSE_WIDTH*');
  }
  const fixed=_MARKER_NEW;
  check(!marker||marker.trim()===_MARKER_OLD.trim()||marker.trim()===fixed.trim(),'marker.js đã được chỉnh riêng. Dừng để giữ các thay đổi đó.');
  const next=[fixApp(app),renderer,fixed,pkg.replace(/("version"\s*:\s*")0\.18\.[67]"/,'$10.18.8"')];
  check(JSON.parse(next[3]).version==='0.18.8','Phiên bản không hợp lệ.');
  for(let i=0;i<3;i++){
    const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:next[i],encoding:'utf8'});
    check(result.status===0,files[i]+' '+result.stderr);
    if(raw[i]?.includes('\r\n'))next[i]=next[i].replace(/\n/g,'\r\n');
  }
  if(raw[3].includes('\r\n'))next[3]=next[3].replace(/\n/g,'\r\n');
  const changed=files.map((_,i)=>i).filter(i=>raw[i]!==next[i]);
  if(!changed.length){console.log('Bản sửa đã có sẵn.');return;}
  const backup=fs.mkdtempSync(path.join(os.homedir(),'horse-marker-backup-'));
  console.log('Bản sao lưu:',backup);
  fs.mkdirSync(path.join(backup,'src'));
  for(const i of changed)if(raw[i]!=null)fs.writeFileSync(path.join(backup,files[i]),raw[i]);
  const written=[];
  try{
    for(const i of changed){
      const file=files[i];
      check((fs.existsSync(file)?read(file):null)===raw[i],'File đã thay đổi khi đang sửa: '+file);
      written.push(i);fs.writeFileSync(file,next[i]);console.log('Đã sửa',file);
    }
  }catch(e){
    for(const i of written)if(raw[i]!==null)fs.writeFileSync(files[i],raw[i]);else if(fs.existsSync(files[i])&&read(files[i])===next[i])fs.unlinkSync(files[i]);
    throw e;
  }
  console.log('Đã thu gọn mô hình ngựa và bật hiệu ứng khi rê chuột. Chạy npm run build rồi npm run dev.');
}
try{main()}catch(e){console.error('Dừng:',e.message);process.exitCode=1;}
