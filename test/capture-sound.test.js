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
