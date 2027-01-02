import test from 'node:test';
import assert from 'node:assert/strict';
import {diceSound,toggleSound,unlockSound} from '../src/effects.js';

const sources=[];
class Audio {
 state='running';
 currentTime=3;
 sampleRate=48000;
 createBuffer(count,length,rate){
  const channels=Array.from({length:count},()=>new Float32Array(length));
  return {duration:length/rate,getChannelData:i=>channels[i]};
 }
 createBufferSource(){
  const source={
   connect(){},disconnect(){},
   start(time){this.startTime=time;sources.push(this);},
   stop(time){this.stopTime=time;}
  };
  return source;
 }
}
function peak(samples,start=0,end=1){
 let max=0;
 for(let i=Math.floor(start*samples.length);i<end*samples.length;i++)max=Math.max(max,Math.abs(samples[i]));
 return max;
}

test('dice contacts track the tray bounces, including shortened online rolls',t=>{
 const old=globalThis.window;
 globalThis.window={AudioContext:Audio};
 t.after(()=>{globalThis.window=old;});
 diceSound();
 assert.equal(sources.length,0);
 unlockSound();
 for(const ms of [420,845,980]){
  for(const count of [1,2]){
   const stop=diceSound(ms,1,count),source=sources.at(-1);
   const {buffer,startTime,stopTime}=source;
   assert.equal(buffer.duration,ms/1000);
   assert.ok(Math.abs(stopTime-startTime-ms/1000)<1e-6);
   const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
   if(count===1)assert.deepEqual(left,right);
   else assert.notDeepEqual(left,right);
   for(const data of [left,right]){
    assert.ok(peak(data)<1);
    assert.ok(peak(data,0,.1)>.06);
    assert.ok(peak(data,.58,.63)>peak(data,.46,.57)+.13);
    assert.ok(peak(data,.81,.86)>.07);
    assert.ok(peak(data,.92,.99)>.03);
    assert.ok(data.at(-1)===0);
   }
   stop();
   assert.equal(source.stopTime,undefined);
   source.onended();
  }
 }
});

test('force changes impact strength, repeated rolls vary and mute stops the entire roll',async t=>{
 const old=globalThis.window;
 globalThis.window={AudioContext:Audio};
 t.after(()=>{globalThis.window=old;});
 const sound=await import('../src/effects.js?roll');
 sound.unlockSound();
 const roll=force=>{
  sound.diceSound(845,force,2);
  return sources.at(-1).buffer.getChannelData(0);
 };
 const soft=roll(0),hard=roll(1);
 const energy=data=>data.reduce((sum,v)=>sum+v*v,0);
 assert.ok(energy(hard)>energy(soft));
 assert.notDeepEqual(hard,roll(1));
 const n=sources.length;
 assert.equal(sound.toggleSound(),false);
 assert.equal(sources.at(-1).stopTime,undefined);
 sound.diceSound();
 assert.equal(sources.length,n);
});
