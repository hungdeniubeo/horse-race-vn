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

export function showMarker(horse){
 if(active.has(horse))return active.get(horse);

 const arrow=document.createElement('div');
 arrow.style.cssText='position:absolute;pointer-events:none;z-index:50;transform:translate(-50%,-100%)';
 arrow.innerHTML=arrowSvg('marker-gold-'+(++uid));
 horse.parentElement.appendChild(arrow);

 // Đặt mũi tên ngay trên đầu ngựa (không đổi layout của bàn cờ).
 const box=horse.getBoundingClientRect(),base=arrow.offsetParent;
 let x=box.left+box.width/2,y=box.top,w=box.width,h=box.height;
 if(base&&!(base===document.body&&getComputedStyle(base).position==='static')){
  const b=base.getBoundingClientRect(),k=b.width/base.offsetWidth||1;
  x=(x-b.left)/k-base.clientLeft+base.scrollLeft;
  y=(y-b.top)/k-base.clientTop+base.scrollTop;
  w/=k;h/=k;
 }else{x+=window.scrollX;y+=window.scrollY;}
 Object.assign(arrow.style,{left:x+'px',top:(y-h*.07)+'px',width:(w*.68)+'px'});

 const oldOrigin=horse.style.transformOrigin;
 horse.style.transformOrigin='50% 100%';
 const pose=(offset,up,sx,sy,easing='ease-in-out')=>({offset,easing,transform:`translateY(${-up*h}px) scale(${sx},${sy})`});
 // composite:'add' giữ nguyên transform sẵn có của quân cờ.
 const hop=horse.animate([
  pose(0,0,1,1),
  pose(.14,0,1.07,.92,'ease-out'),   // nhún lấy đà
  pose(.46,.14,.97,1.04,'ease-in'),  // bật lên
  pose(.72,0,.98,1.03,'ease-out'),   // đáp xuống
  pose(.82,0,1.08,.91),              // lún nhẹ
  pose(1,0,1,1)
 ],{duration:PERIOD,iterations:Infinity,composite:'add'});

 const move=(offset,up,easing='ease-in-out')=>({offset,easing,transform:`translateY(${-up*h}px)`});
 const float=arrow.firstElementChild.animate([
  move(0,0),move(.14,-.03,'ease-out'),move(.48,.19,'ease-in'),move(.8,-.03),move(1,0)
 ],{duration:PERIOD,iterations:Infinity});

 const hide=()=>{
  if(!active.delete(horse))return;
  hop.cancel();float.cancel();arrow.remove();
  horse.style.transformOrigin=oldOrigin;
 };
 active.set(horse,hide);
 return hide;
}
