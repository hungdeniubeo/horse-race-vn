// Procedural original sound effects; no downloaded music or samples.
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
// Short, non-harmonic resonances of resin edges and the felt-lined tray.
// Cache only the individual hits. A roll uses one source, including both dice.
// The highest mode is below 5 kHz. Web Audio resamples to the output device.
const diceRate=24000;
let diceKit,seed=57231;
function variation(){
 seed=(Math.imul(1664525,seed)+1013904223)>>>0;
 return seed/4294967296;
}
function makeDiceKit(rate){
 function sample(seconds,modes,grain){
  const data=new Float32Array(Math.ceil(rate*seconds));
  const fast=1-Math.exp(-2*Math.PI*5600/rate),slow=1-Math.exp(-2*Math.PI*800/rate);
  const decay=Math.exp(-1/(rate*.005));
  let low=0,high=0,peak=0;
  for(let i=0;i<data.length;i++){
   high+=(variation()*2-1-high)*fast;
   low+=(high-low)*slow;
   data[i]=(high-low)*grain;
   grain*=decay;
  }
  // Damped resonators. Keep expensive operations outside the sample loop.
  for(const [hz,level,seconds] of modes){
   const w=2*Math.PI*hz/rate,r=Math.exp(-1/(seconds*rate)),a=2*r*Math.cos(w);
   let x=0,y=-level*Math.sin(w)/r;
   for(let i=0;i<data.length;i++){
    data[i]+=x;
    const next=a*x-r*r*y;
    y=x;x=next;
   }
  }
  for(let i=0;i<data.length;i++){
   data[i]*=Math.min(1,i/(rate*.00028));
   peak=Math.max(peak,Math.abs(data[i]));
  }
  for(let i=0;i<data.length;i++)data[i]/=peak;
  return data;
 }
 return {
  tray:sample(.1,[[202,.48,.016],[337,.45,.011],[544,.33,.009],[808,.23,.007],[1250,.25,.005]],1.3),
  edge:sample(.052,[[1020,.34,.005],[1830,.42,.005],[2930,.38,.004],[4210,.24,.003]],1.65),
  corner:sample(.045,[[783,.33,.006],[1451,.46,.005],[2410,.39,.004],[3650,.32,.004]],1.55)
 };
}
function prepareDiceKit(){diceKit??=makeDiceKit(diceRate);}
if(enabled)globalThis.requestIdleCallback?.(prepareDiceKit);

export function diceSound(duration=830,force=.45,count=2){
 if(soundStatus()!=='ready'||!context.createBufferSource||!context.createBuffer)return;
 prepareDiceKit();
 const rate=diceRate;
 const frames=Math.ceil(rate*duration/1000),buffer=context.createBuffer(2,frames,rate);
 const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
 const strength=.85+.36*force;
 function mix(data,phase,level,speed,pan){
  const start=Math.round(phase*frames),gain=level*strength;
  for(let i=start,p=0;i<frames&&p<data.length-1;i++,p+=speed){
   const j=Math.floor(p),v=(data[j]+(data[j+1]-data[j])*(p-j))*gain;
   left[i]+=v*(1-pan);right[i]+=v*(1+pan);
  }
 }
 // A short brush as the dice leave the hand, then the clatter of hard edges.
 let air=0;
 const length=Math.round(frames*.54);
 for(let i=0;i<length;i++){
  air+=(variation()*2-1-air)*.21;
  left[i]=right[i]=air*.047*strength*Math.sin(Math.PI*i/length);
 }
 for(let die=0;die<count;die++){
  const pan=count===1?0:(die ? .16 : -.16);
  const pitch=(die?1.06:.94)+.08*(variation()-.5);
  function hit(phase,body,click){
   const speed=pitch*(.92+.16*variation());
   const edge=variation()<.5?diceKit.edge:diceKit.corner;
   mix(diceKit.tray,phase,body,speed,pan);
   mix(edge,phase,click,speed,pan);
   mix(edge,phase+.009+variation()*.012,click*.32,speed*.81,pan);
  }
  hit(.006+die*.034,.08,.18);
  hit(.087+die*.052+variation()*.041,.04,.13);
  hit(.21+die*.058+variation()*.045,.02,.1);
  if(die===0)hit(.357+variation()*.063,.02,.074);
  // Match tossPose's landings and the second die's slightly later flight.
  hit(.58+die*.035,.32,.27);
  hit(.645+die*.047+variation()*.027,.075,.145);
  if(die===0)hit(.74+variation()*.02,.041,.072);
  hit(.81+die*.02,.18,.18);
  hit(.92+die*.027+variation()*.012,.083,.088);
 }
 // Taper the last contact even on a shortened observer animation.
 const fade=Math.ceil(rate*.008);
 for(let i=0;i<fade;i++){
  left[frames-1-i]*=i/fade;right[frames-1-i]*=i/fade;
 }
 const source=context.createBufferSource();
 source.buffer=buffer;
 return play(source,[],context.currentTime,frames/rate);
}

export function captureSound(combo=false,signal){
 if(soundStatus()!=='ready'||signal?.aborted)return false;
 const t=context.currentTime+.004;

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
