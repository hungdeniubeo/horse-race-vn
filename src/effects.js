import {cueRate,samples} from './cue-samples.js';
import {diceRate,makeDiceKit,unpack} from './dice-foley.js';
let context,enabled=true;
const voices=new Set();
try{enabled=localStorage.getItem('horse-sound')!=='off';}catch{}
export const soundEnabled=()=>enabled;
export const soundStatus=()=>!enabled?'muted':context?.state==='running'?'ready':'locked';
export function toggleSound(){enabled=!enabled;try{localStorage.setItem('horse-sound',enabled?'on':'off');}catch{};if(enabled)unlockSound();else for(const stop of voices)stop();return enabled;}
export function unlockSound(){if(!enabled)return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;context||=new Audio();if(context.state!=='running'&&context.state!=='closed')context.resume().catch(()=>{});}catch{}}

// ---- Building blocks ----
function play(source,chain,start,duration,signal){
 const stop=()=>{try{source.stop();}catch{}};
 voices.add(stop);signal?.addEventListener('abort',stop,{once:true});
 let end=source;
 for(const node of chain){end.connect(node);end=node;}
 end.connect(context.destination);
 source.onended=()=>{voices.delete(stop);signal?.removeEventListener('abort',stop);source.disconnect();for(const node of chain)node.disconnect();};
 source.start(start);source.stop(start+duration);
 return stop;
}
function envelope(start,duration,volume,attack=.004){
 const gain=context.createGain();
 gain.gain.setValueAtTime(.001,start);
 gain.gain.linearRampToValueAtTime(volume,start+attack);
 gain.gain.exponentialRampToValueAtTime(.001,start+duration);
 return gain;
}
function tone(f0,f1,start,duration,volume,type='sine',signal,attack){
 if(soundStatus()!=='ready'||signal?.aborted)return;
 const osc=context.createOscillator();
 osc.type=type;osc.frequency.setValueAtTime(f0,start);
 if(f1!==f0)osc.frequency.exponentialRampToValueAtTime(f1,start+duration);
 play(osc,[envelope(start,duration,volume,attack)],start,duration,signal);
}
// Filtered noise: clicks, hoof grit, dust and whooshes.
let hiss,hissOwner;
function noise(start,duration,volume,f0,f1=f0,q=1,signal,attack){
 if(soundStatus()!=='ready'||signal?.aborted)return;
 if(!context.createBuffer||!context.createBufferSource||!context.createBiquadFilter)return;
 if(hissOwner!==context){
  hissOwner=context;
  hiss=context.createBuffer(1,Math.ceil(context.sampleRate*2),context.sampleRate);
  const data=hiss.getChannelData(0);
  let seed=137;
  for(let i=0;i<data.length;i++){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   data[i]=seed/2147483648-1;
  }
 }
 const source=context.createBufferSource(),filter=context.createBiquadFilter();
 source.buffer=hiss;filter.type='bandpass';filter.Q.value=q;
 filter.frequency.setValueAtTime(f0,start);
 if(f1!==f0)filter.frequency.exponentialRampToValueAtTime(f1,start+duration);
 play(source,[filter,envelope(start,duration,volume,attack)],start,duration,signal);
}
// Hollow wooden knock: the "clack" of a game piece on the board.
function knock(t,pitch,volume,signal){
 tone(pitch,pitch*.82,t,.07,volume,'sine',signal,.002);
 tone(pitch*2.76,pitch*2.5,t,.028,volume*.35,'sine',signal,.001);
 noise(t,.016,volume*1.1,pitch*4.5,pitch*3,1.4,signal,.001);
}
// Marimba / glockenspiel note: warm fundamental with fast-fading overtones.
function bell(t,freq,length,volume,signal){
 tone(freq,freq,t,length,volume,'sine',signal,.006);
 tone(freq*2,freq*2,t,length*.55,volume*.28,'sine',signal,.004);
 tone(freq*3.01,freq*3.01,t,length*.28,volume*.12,'sine',signal,.002);
}

// ---- Game sounds ----
// Keep natural contact transients intact even when a remote roll is shortened.
let diceKit,seed=57231;
function variation(){
 seed=(Math.imul(1664525,seed)+1013904223)>>>0;
 return seed/4294967296;
}
function prepareDiceKit(){return diceKit??=makeDiceKit();}
if(enabled)globalThis.requestIdleCallback?.(prepareDiceKit);

export function diceSound(duration=830,force=.45,count=2){
 if(soundStatus()!=='ready'||!context.createBufferSource||!context.createBuffer)return;
 const fx=prepareDiceKit(),frames=Math.ceil(diceRate*duration/1000);
 const buffer=context.createBuffer(2,frames,diceRate);
 const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
 const strength=.82+.36*force,pitch=.94+.1*variation(),pan=count===1?0:.14;
 function mix(data,phase,level,rate,side=0){
  const start=Math.round(phase*frames),gain=level*strength;
  const speed=rate*pitch*(.95+.1*variation());
  for(let i=start,p=0;i<frames&&p<data.length-1;i++,p+=speed){
   const j=Math.floor(p),v=(data[j]+(data[j+1]-data[j])*(p-j))*gain;
   left[i]+=v*(1-pan*side);right[i]+=v*(1+pan*side);
  }
 }
 // Loose dice in the hand, then a very short gap before they touch down.
 mix(fx.flick,0,.22,.85,-1);
 if(count===2)mix(fx.shake,.057+variation()*.035,.185,.94,1);
 mix(fx.rattle,.14+variation()*.035,.20,.88,-1);
 if(count===2)mix(fx.tap,.24+variation()*.04,.13,.98,1);
 mix(fx.roll,.313+variation()*.035,.119,.99);
 // Match the first two bounces in tossPose and the second die's later flight.
 mix(fx.tray,.575,.36,1.16,-1);
 if(count===2)mix(fx.knock,.609,.35,1.07,1);
 mix(fx.roll,.65+variation()*.02,.232,.98,-1);
 if(count===2)mix(fx.settle,.702,.125,1.15,1);
 mix(fx.knock,.805,.158,1.12,-1);
 if(count===2)mix(fx.tap,.83,.115,.86,1);
 mix(fx.settle,.912,.092,1.25);
 const fade=Math.ceil(diceRate*.008);
 for(let i=0;i<fade;i++){
  left[frames-1-i]*=i/fade;right[frames-1-i]*=i/fade;
 }
 const source=context.createBufferSource();
 source.buffer=buffer;
 return play(source,[],context.currentTime,frames/diceRate);
}

// A blocked bonus roll has a different ending from a lost turn. Play only
// one cue, after the actual dice have settled, including for online observers.
export function rollCue(dice,outcome){
 if(outcome==='advance')return 'blocked';
 if(outcome==='reroll')return 'retry';
 const [a,b]=dice;
 if(dice.length===1)return a===1||a===6?'bonus':null;
 if(dice.length!==2)return null;
 if(a===b)return a===6?'sixes':'pair';
 return a===1&&b===6||a===6&&b===1?'bonus':null;
}

// Each row is [sample, offset in seconds, playback speed, peak gain].
// Reuse the short clips across results, with one cached voice per effect.
const cues={
 pair:   [['coin',0,.84,.22],['chime',.085,1.15,.32]],
 sixes:  [['pop',0,1.12,.17],['coin',.032,.81,.23],['chime',.104,1.19,.33],['chime',.203,1.49,.215]],
 bonus:  [['drop',0,1.26,.17],['chime',.088,.91,.265]],
 blocked:[['pop',0,.91,.145],['drop',.128,.92,.18]],
 retry:  [['drop',0,1,.16],['pop',.105,1.12,.16],['coin',.186,.87,.15]],
 combo:  [['strike',0,.81,.51],['strike',.067,1.12,.28],['coin',.102,.74,.23],['chime',.165,1.18,.27]]
};
const cueBuffers=new Map(),decoded=new Map();
function cueBuffer(key){
 if(cueBuffers.has(key))return cueBuffers.get(key);
 const layers=cues[key].map(([name,delay,rate,gain])=>{
  if(!decoded.has(name))decoded.set(name,unpack(samples[name]));
  return {data:decoded.get(name),start:Math.round(delay*cueRate),rate,gain};
 });
 const size=Math.max(...layers.map(l=>l.start+Math.ceil(l.data.length/l.rate)));
 const buffer=context.createBuffer(1,size,cueRate),out=buffer.getChannelData(0);
 for(const {data,start,rate,gain} of layers){
  for(let i=start,p=0;p<data.length-1&&i<size;i++,p+=rate){
   const j=Math.floor(p);
   out[i]+=gain*(data[j]+(data[j+1]-data[j])*(p-j));
  }
 }
 cueBuffers.set(key,buffer);
 return buffer;
}
function playCue(key,signal){
 if(!key||soundStatus()!=='ready'||signal?.aborted||globalThis.document?.hidden||
    !context.createBufferSource||!context.createBuffer)return false;
 const source=context.createBufferSource();
 source.buffer=cueBuffer(key);
 play(source,[],context.currentTime,source.buffer.duration,signal);
 return true;
}
export function rollResultSound(dice,outcome,signal){
 return playCue(rollCue(dice,outcome),signal);
}

export function captureSound(combo=false,signal){
 if(soundStatus()!=='ready'||signal?.aborted)return false;
 const t=context.currentTime+.004;

 // Replace the second impact, never layer two full-volume hits.
 if(combo&&playCue('combo',signal)){
  tone(176,56,t,.16,.19,'sine',signal,.006);
  noise(t+.02,.21,.138,800,4400,.72,signal,.054);
  return true;
 }

 // Punch, crack, then a springy "boing" as the piece is knocked away.
 tone(190,48,t,.17,.34,'sine',signal,.003);
 noise(t,.06,.44,2600,700,.8,signal,.001);
 knock(t,390,.20,signal);
 tone(260,940,t+.035,.14,.13,'triangle',signal,.012);

 if(combo){
  knock(t+.075,520,.22,signal);
  tone(150,55,t+.075,.12,.24,'sine',signal);
  bell(t+.12,1567.98,.20,.09,signal);
 }
 return true;
}

export function captureLandingSound(combo=false,signal){
 if(soundStatus()!=='ready'||signal?.aborted)return false;
 const t=context.currentTime+.004;

 // Soft hollow "pop" plus a little puff of dust.
 tone(460,170,t,.085,.20,'sine',signal,.002);
 tone(130,62,t,.11,.20,'sine',signal);
 noise(t+.006,.12,.16,1100,320,.7,signal,.008);
 knock(t,300,.11,signal);

 if(combo)knock(t+.085,410,.10,signal);
 return true;
}

// Hoof "clop" that climbs a pentatonic scale, so counting steps sounds musical.
export function stepSound(step=1){
 if(soundStatus()!=='ready')return;
 const t=context.currentTime+.002;
 const scale=[523.25,587.33,659.25,783.99,880,1046.5];
 const note=scale[(((Math.trunc(step)||1)-1)%6+6)%6];
 knock(t,note*.75,.14);
 tone(note,note,t+.004,.085,.07,'sine');
 tone(150,80,t,.05,.10,'sine');
}

// Horse leaving the stable: gate latch, rising whoosh, fanfare, hoof landing.
// The timing follows the animation length (milliseconds).
export function releaseSound(duration=525){
 if(soundStatus()!=='ready')return;
 const t=context.currentTime+.004;
 const d=Math.min(1.5,Math.max(.35,(Number(duration)||525)/1000));

 knock(t,330,.18);
 noise(t+.02,d*.78,.20,350,3800,1.3,undefined,d*.5);
 tone(196,392,t,d*.7,.07,'triangle',undefined,d*.3);

 // C - E - G, then a ringing C major chord.
 bell(t+.03,523.25,.22,.15);
 bell(t+d*.20,659.25,.22,.15);
 bell(t+d*.39,783.99,.24,.16);
 bell(t+d*.60,1046.5,.55,.19);
 bell(t+d*.60,1318.51,.45,.08);
 bell(t+d*.60,783.99,.45,.07);

 // Hooves touch down as the animation ends.
 knock(t+d*.92,500,.12);
 knock(t+d,390,.17);
 tone(150,70,t+d,.09,.15,'sine');
}

// Only the landing step earns a bell. The two pits have a low, falling bounce.
export function homeSound(step){
 if(soundStatus()!=='ready'||!Number.isInteger(step)||step<1||step>6)return;
 const t=context.currentTime+.004;
 const gain=[0,.12,.155,.21,.24,.275,.32][step];
 if(step<=2){
  const start=step===1?355:505;
  knock(t,start,.085);
  tone(start,start*.32,t+.025,.25,gain);
  tone(start*.58,start*.29,t+.21,.17,gain*.65);
  return;
 }
 const pitch=[0,0,0,620,730,850,980][step];
 knock(t,pitch*.62,gain*.6);
 bell(t+.035,pitch,.35,gain);
 bell(t+.145,pitch*1.5,.45,gain*.77);
 if(step>=5)bell(t+.24,pitch*2,.42,gain*.48);
 if(step===6){
  bell(t+.33,pitch,.62,.18);
  noise(t+.2,.5,.085,5400,9200,1.6,undefined,.08);
 }
}
export function podiumSound(rank){
 if(soundStatus()!=='ready'||rank<1||rank>3)return;
 const t=context.currentTime+.36,f=[0,1050,890,740][rank];
 noise(t,.52,.12,500,5600,.7,undefined,.19);
 bell(t+.13,f,.74,.21);
 bell(t+.18,f*1.5,.56,.135);
 for(let i=0;i<5-rank;i++)bell(t+.29+i*.082,f*(2+i*.18),.3,.067);
}
