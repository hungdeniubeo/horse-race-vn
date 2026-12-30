// Procedural, original sound effects; no downloaded assets or music.
let context,enabled=true;
try{enabled=localStorage.getItem('horse-sound')!=='off';}catch{}
export const soundEnabled=()=>enabled;
export function toggleSound(){enabled=!enabled;try{localStorage.setItem('horse-sound',enabled?'on':'off');}catch{};if(enabled)unlockSound();return enabled;}
export function unlockSound(){if(!enabled)return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;context||=new Audio();if(context.state==='suspended')context.resume().catch(()=>{});}catch{}}
function tone(f0,f1,start,duration,volume,type='sine'){
 if(!context||!enabled||context.state!=='running')return;
 const osc=context.createOscillator(),gain=context.createGain();osc.type=type;osc.frequency.setValueAtTime(f0,start);osc.frequency.exponentialRampToValueAtTime(f1,start+duration);gain.gain.setValueAtTime(volume,start);gain.gain.exponentialRampToValueAtTime(.001,start+duration);osc.connect(gain);gain.connect(context.destination);osc.start(start);osc.stop(start+duration);
}
export function diceSound(){if(!context||!enabled)return;const t=context.currentTime;[0,.09,.19].forEach((d,i)=>tone(155+i*45,70,t+d,.07,.09,'triangle'));}
export function captureSound(){if(!context||!enabled)return;const t=context.currentTime;tone(190,55,t,.21,.20,'triangle');tone(580,230,t+.065,.19,.07,'square');tone(360,700,t+.14,.125,.06,'sine');}
export function captureEffect(board,captures,colors){
 if(!captures?.length)return;
 captureSound();
 for(const capture of captures){
  const [r,c]=capture.position;const effect=document.createElement('div');effect.className='capture-burst';effect.style.left=((c+.5)/15*100)+'%';effect.style.top=((r+.5)/15*100)+'%';effect.style.setProperty('--victim',colors[capture.color].hex);
  const ring=document.createElement('span');ring.className='capture-ring';const horse=document.createElement('span');horse.className='capture-fly';horse.textContent='♞';const caption=document.createElement('span');caption.className='capture-text';caption.textContent='BỊ ĐÁ!';effect.append(ring,horse,caption);
  board.append(effect);setTimeout(()=>effect.remove(),950);
 }
}
// Short original percussion-style UI sounds: soft hoof taps, launch and home landing.
export function stepSound(step=1){if(!context||!enabled)return;const t=context.currentTime;tone(210+(step%3)*28,95,t,.055,.07,'triangle');tone(510,220,t+.012,.045,.025,'sine');}
export function releaseSound(){if(!context||!enabled)return;const t=context.currentTime;tone(200,490,t,.14,.09,'triangle');tone(130,70,t+.24,.12,.11,'triangle');}
export function homeSound(){if(!context||!enabled)return;const t=context.currentTime;tone(390,580,t,.10,.065,'sine');tone(580,780,t+.095,.09,.048,'sine');}
