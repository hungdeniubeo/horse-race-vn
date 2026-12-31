// Mũi tên chỉ quân + ngựa nhấp nhô.
// Cách dùng:  const hide = showMarker(horseElement);   // bật
//             hide();                                  // tắt (gọi trước khi cho ngựa đi)
const PERIOD=900; // ms cho một nhịp nhún
const active=new WeakMap();
let uid=0;

function arrowSvg(id){
 const shape='M25 5H39Q45 5 45 11V23H52Q60 23 55 30L37 49Q32 54 27 49L9 30Q4 23 12 23H19V11Q19 5 25 5Z';
 return `<svg viewBox="0 0 64 62" width="100%" style="display:block;overflow:visible;filter:drop-shadow(0 0 5px rgba(255,196,0,.75))">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
   <stop offset="0" stop-color="#fff27a"/><stop offset=".5" stop-color="#ffc61a"/><stop offset="1" stop-color="#ff8a00"/>
  </linearGradient></defs>
  <g stroke="#7a3300" stroke-width="6" stroke-linejoin="round" fill="#7a3300">
   <path d="${shape}"/><path d="${shape}" transform="translate(0 5)"/>
  </g>
  <path d="${shape}" transform="translate(0 4)" fill="#d96a00"/>
  <path d="${shape}" fill="url(#${id})" stroke="#fff4b8" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M24 10Q24 9 26 9H32Q28 12 28 17V27H15Q11 27 14 26H24Z" fill="#fff" opacity=".65"/>
 </svg>`;
}

export function showMarker(horse,angle=0){
 if(active.has(horse))return active.get(horse);
 const yard=horse.classList.contains('yardpiece');
 const layer=document.createElement('span');
 layer.className='horse-marker';
 layer.setAttribute('aria-hidden','true');
 layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:visible';
 const frame=document.createElement('canvas');
 frame.className='piece-frame marker-frame';
 const arrow=document.createElement('span');
 arrow.className='marker-arrow';
 arrow.innerHTML=arrowSvg('marker-gold-'+(++uid));
 // Track models extend above the hit box. Use a side cue near the top edge.
 Object.assign(arrow.style,{
  position:'absolute',width:yard?'44%':'62%',
  left:angle?(angle>0?'145%':'-45%'):'50%',
  top:angle?(Math.abs(angle)>60?'15%':'-33%'):(yard?'-9%':'-80%'),
  transform:angle?'translate(-50%,-50%) rotate('+angle+'deg)':'translate(-50%,-100%)'
 });
 layer.append(frame,arrow);
 horse.append(layer);
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const hop=reduced?null:layer.animate?.([
  {transform:'translateY(0)',offset:0,easing:'ease-out'},
  {transform:yard?'translateY(-16%)':'translateY(-22%)',offset:.41,easing:'ease-in'},
  {transform:'translateY(0)',offset:.82},
  {transform:'translateY(0)',offset:1}
 ],{duration:PERIOD,iterations:Infinity});
 const hide=()=>{
  if(!active.delete(horse))return;
  hop?.cancel();
  layer.remove();
 };
 active.set(horse,hide);
 return hide;
}
