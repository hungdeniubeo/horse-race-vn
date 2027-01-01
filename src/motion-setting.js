// CSS and the dice, horses and turn card all use the same local choice.
// Follow the OS until the player explicitly switches effects in this browser.
const key='horse-motion';
const query='(prefers-reduced-motion: reduce)';
export function reducedMotion(){
 const value=globalThis.document?.documentElement?.dataset?.effects;
 return value ? value==='off' : !!globalThis.matchMedia?.(query)?.matches;
}
export function setupMotion(buttons){
 const media=window.matchMedia(query);
 let choice;
 try{choice=localStorage.getItem(key);}catch{}
 function apply(){
  const enabled=choice==='on'||(choice!=='off'&&!media.matches);
  document.documentElement.dataset.effects=enabled?'on':'off';
  for(const button of buttons){
   button.setAttribute('aria-pressed',String(enabled));
   button.title=(enabled?'Tắt':'Bật')+' hiệu ứng đổi lượt, lăn xúc xắc và di chuyển ngựa';
  }
 }
 for(const button of buttons)button.onclick=()=>{
  choice=reducedMotion()?'on':'off';
  try{localStorage.setItem(key,choice);}catch{}
  apply();
 };
 media.addEventListener('change',apply);
 window.addEventListener('storage',event=>{
  if(event.key===key||event.key===null){choice=event.newValue;apply();}
 });
 apply();
}
