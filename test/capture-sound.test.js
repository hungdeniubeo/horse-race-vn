import test from 'node:test';
import assert from 'node:assert/strict';
import {captureSound,captureLandingSound,soundStatus,unlockSound,toggleSound} from '../src/effects.js';
const starts=[],stops=[];
function parameter(){return {setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};}
class MockAudioContext{
 constructor(){this.state='suspended';this.currentTime=4;this.destination={};}
 async resume(){this.state='running';}
 createOscillator(){return {frequency:parameter(),connect(){},disconnect(){},start(t){starts.push(t);},stop(t){stops.push(t);}};}
 createGain(){return {gain:parameter(),connect(){},disconnect(){}};}
}
test('sound unlock, four contact events, four landing sounds, and mute preference',()=>{
 assert.equal(soundStatus(),'locked');assert.equal(captureSound(),false);assert.equal(starts.length,0);
 globalThis.window={AudioContext:MockAudioContext};
 unlockSound();assert.equal(soundStatus(),'ready');
 for(let i=0;i<4;i++){assert.equal(captureSound(),true);assert.equal(captureLandingSound(),true);}
 // Each contact and each return play four oscillators in the no-noise fallback.
 assert.equal(starts.length,4*(4+4));assert.equal(stops.length,starts.length);
 assert.ok(stops.every((stop,i)=>stop>starts[i]));
 assert.equal(toggleSound(),false);assert.equal(soundStatus(),'muted');assert.equal(captureSound(),false);assert.equal(captureLandingSound(),false);assert.equal(starts.length,4*(4+4));
 assert.equal(toggleSound(),true);delete globalThis.window;
});

test('double hit has a distinct accent and muting or aborting stops scheduled sounds',()=>{
 const controller=new AbortController(),before=starts.length;
 captureSound(true,controller.signal);
 const count=starts.length-before;assert.equal(count,10);
 const scheduled=stops.length;
 controller.abort();assert.equal(stops.length-scheduled,count);
 assert.equal(captureSound(true,controller.signal),false);
 captureLandingSound(true);
 const landing=stops.length;
 toggleSound();assert.ok(stops.length>=landing+2);
 toggleSound();
});

test('home landings gain in strength from 1 to 6, podium effects respect mute',()=>{
 const gains=[];
 class RecordingAudio extends MockAudioContext {
  createGain(){
   const node=super.createGain();
   node.gain.linearRampToValueAtTime=v=>gains.push(v);
   return node;
  }
 }
 return import('../src/effects.js?steps').then(sound=>{
  globalThis.window={AudioContext:RecordingAudio};
  sound.unlockSound();
  let last=0;
  for(let i=1;i<=6;i++){
   gains.length=0;sound.homeSound(i);
   assert.ok(Math.max(...gains)>last);last=Math.max(...gains);
  }
  gains.length=0;
  for(let rank=1;rank<=3;rank++)sound.podiumSound(rank);
  assert.ok(gains.length>0);sound.toggleSound();gains.length=0;
  sound.podiumSound(1);sound.homeSound(6);
  assert.deepEqual(gains,[]);delete globalThis.window;
 });
});
