// Procedural original sound effects; no downloaded music or samples.
let context,enabled=true;
const voices=new Set();
function connectVoice(source,gain,start,duration,signal){
 const stop=()=>{try{source.stop();}catch{}};
 voices.add(stop);signal?.addEventListener('abort',stop,{once:true});
 source.connect(gain);gain.connect(context.destination);
 source.onended=()=>{voices.delete(stop);signal?.removeEventListener('abort',stop);source.disconnect();gain.disconnect();};
 source.start(start);source.stop(start+duration);
}
try{enabled=localStorage.getItem('horse-sound')!=='off';}catch{}
export const soundEnabled=()=>enabled;
export const soundStatus=()=>!enabled?'muted':context?.state==='running'?'ready':'locked';
export function toggleSound(){enabled=!enabled;try{localStorage.setItem('horse-sound',enabled?'on':'off');}catch{};if(enabled)unlockSound();else for(const stop of voices)stop();return enabled;}
export function unlockSound(){if(!enabled)return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;context||=new Audio();if(context.state!=='running'&&context.state!=='closed')context.resume().catch(()=>{});}catch{}}
function tone(f0,f1,start,duration,volume,type='sine',signal,peak){
 if(soundStatus()!=='ready'||signal?.aborted)return false;
 const osc=context.createOscillator(),gain=context.createGain();
 osc.type=type;osc.frequency.setValueAtTime(f0,start);
 if(peak)osc.frequency.exponentialRampToValueAtTime(peak,start+duration*.28);
 osc.frequency.exponentialRampToValueAtTime(f1,start+duration);
 gain.gain.setValueAtTime(.001,start);
 gain.gain.linearRampToValueAtTime(volume,start+(peak ? .035 : .005));
 gain.gain.exponentialRampToValueAtTime(.001,start+duration);
 connectVoice(osc,gain,start,duration,signal);return true;
}
// Short, damped broadband attack gives a plastic clack even on phone speakers.
let clack;
function plasticAttack(t,combo,signal){
 if(!context.createBufferSource||!context.createBuffer)return;
 if(!clack){
  clack=context.createBuffer(1,Math.ceil(context.sampleRate*.05),context.sampleRate);
  const data=clack.getChannelData(0);
  let seed=137,low=0;
  for(let i=0;i<data.length;i++){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   const noise=seed/2147483648-1;low+=.38*(noise-low);
   data[i]=(noise-low)*Math.exp(-i*125/context.sampleRate);
  }
 }
 const source=context.createBufferSource(),gain=context.createGain();
 source.buffer=clack;gain.gain.setValueAtTime(combo ? .22 : .155,t);
 connectVoice(source,gain,t,.05,signal);
}
export function diceSound(){if(soundStatus()!=='ready')return;const t=context.currentTime;[0,.09,.19].forEach((d,i)=>tone(155+i*45,70,t+d,.07,.09,'triangle'));}
// Two synchronized physical events: a knock with an elastic pitch sweep,
// then a smaller hollow pop at the first contact with the yard.
export function captureSound(combo=false,signal){
 if(soundStatus()!=='ready'||signal?.aborted)return false;
 const t=context.currentTime+.004;
 plasticAttack(t,combo,signal);
 tone(260,combo?57:82,t,.155,combo ? .26 : .22,'triangle',signal);
 tone(combo?790:610,175,t+.006,.086,.115,'sine',signal);
 tone(combo?490:380,combo?200:152,t+.045,.47,.095,'sine',signal,combo?1280:925);
 tone(combo?980:760,295,t+.048,.32,.026,'triangle',signal,combo?2560:1850);
 if(combo)tone(175,64,t+.058,.125,.115,'triangle',signal);
 return true;
}
export function captureLandingSound(combo=false,signal){
 if(soundStatus()!=='ready'||signal?.aborted)return false;
 const t=context.currentTime+.004;
 tone(180,88,t,.095,.105,'triangle',signal);
 tone(combo?415:330,250,t+.006,.132,.079,'sine',signal,combo?860:645);
 return true;
}
export function stepSound(step=1){if(soundStatus()!=='ready')return;const t=context.currentTime;tone(210+(step%3)*28,95,t,.055,.07,'triangle');tone(510,220,t+.012,.045,.025,'sine');}
export function releaseSound(duration=525){if(soundStatus()!=='ready')return;const t=context.currentTime;tone(200,490,t,.14,.09,'triangle');tone(130,70,t+Math.max(0,duration/1000-.018),.12,.11,'triangle');}
export function homeSound(six=false){if(soundStatus()!=='ready')return;const t=context.currentTime;tone(390,580,t,.10,.065,'sine');tone(580,780,t+.095,.09,.048,'sine');if(six)tone(720,1460,t+.13,.25,.057,'sine');}
