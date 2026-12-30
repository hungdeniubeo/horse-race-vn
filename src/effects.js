// Procedural original sound effects; no downloaded music or samples.
let context,enabled=true;
try{enabled=localStorage.getItem('horse-sound')!=='off';}catch{}
export const soundEnabled=()=>enabled;
export const soundStatus=()=>!enabled?'muted':context?.state==='running'?'ready':'locked';
export function toggleSound(){enabled=!enabled;try{localStorage.setItem('horse-sound',enabled?'on':'off');}catch{};if(enabled)unlockSound();return enabled;}
export function unlockSound(){if(!enabled)return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;context||=new Audio();if(context.state!=='running'&&context.state!=='closed')context.resume().catch(()=>{});}catch{}}
function tone(f0,f1,start,duration,volume,type='sine'){
 if(soundStatus()!=='ready')return false;
 const osc=context.createOscillator(),gain=context.createGain();osc.type=type;osc.frequency.setValueAtTime(f0,start);osc.frequency.exponentialRampToValueAtTime(f1,start+duration);gain.gain.setValueAtTime(.001,start);gain.gain.linearRampToValueAtTime(volume,start+.006);gain.gain.exponentialRampToValueAtTime(.001,start+duration);osc.connect(gain);gain.connect(context.destination);osc.start(start);osc.stop(start+duration);
 osc.onended=()=>{osc.disconnect();gain.disconnect();};return true;
}
export function diceSound(){if(soundStatus()!=='ready')return;const t=context.currentTime;[0,.09,.19].forEach((d,i)=>tone(155+i*45,70,t+d,.07,.09,'triangle'));}
// A short, playful wooden BONK, followed by a springy falling whoosh.
// The impact and the return-to-yard plop are triggered by their own visual
// contact frames, never by the arrival of a network polling response.
export function captureSound(){
 if(soundStatus()!=='ready')return false;
 const t=context.currentTime+.005;
 const hit=tone(260,82,t,.115,.20,'triangle');
 tone(480,145,t+.008,.075,.075,'sine');
 tone(780,310,t+.065,.21,.065,'triangle');
 tone(1080,540,t+.105,.12,.040,'sine');
 return hit;
}
export function captureLandingSound(){
 if(soundStatus()!=='ready')return false;
 const t=context.currentTime+.005;
 const hit=tone(180,86,t,.11,.105,'triangle');tone(530,330,t+.018,.085,.045,'sine');return hit;
}
export function stepSound(step=1){if(soundStatus()!=='ready')return;const t=context.currentTime;tone(210+(step%3)*28,95,t,.055,.07,'triangle');tone(510,220,t+.012,.045,.025,'sine');}
export function releaseSound(){if(soundStatus()!=='ready')return;const t=context.currentTime;tone(200,490,t,.14,.09,'triangle');tone(130,70,t+.24,.12,.11,'triangle');}
export function homeSound(){if(soundStatus()!=='ready')return;const t=context.currentTime;tone(390,580,t,.10,.065,'sine');tone(580,780,t+.095,.09,.048,'sine');}
