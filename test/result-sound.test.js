import test from 'node:test';
import assert from 'node:assert/strict';
import {captureSound,rollCue,rollResultSound,unlockSound,toggleSound} from '../src/effects.js';
import {resolveRolls,newGame} from '../src/engine.js';

test('roll results respect both dice orders, the quick preset and blocked outcomes',()=>{
 for(let a=1;a<=6;a++){
  assert.equal(rollCue([a],'move'),a===1||a===6?'bonus':null);
  for(let b=1;b<=6;b++){
   const dice=[a,b];
   const cue=a===b?(a===6?'sixes':'pair'):(a*b===6&&a+b===7?'bonus':null);
   assert.equal(rollCue(dice,'move'),cue);
   assert.equal(rollCue(dice,'auto'),cue);
   assert.equal(rollCue(dice,'reroll'),'retry');
   assert.equal(rollCue(dice,'advance'),'blocked');
  }
 }
 const game=newGame([{name:'Đỏ',color:0},{name:'Vàng',color:1}]);
 const draw=[2,3];
 const {events}=resolveRolls(game,()=> (draw.shift()-1)/6,.5);
 assert.deepEqual(events.map(e=>rollCue(e.dice,e.outcome)),['blocked']);
});

test('short distinct results are cached, peak safe, muted and cancellable',t=>{
 const old=globalThis.window,starts=[];
 t.after(()=>{globalThis.window=old;});
 const param={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
 const node=()=>({connect(){},disconnect(){},start(){starts.push(this);},stop(at){this.end=at;}});
 globalThis.window={AudioContext:class{
  state='running'; currentTime=2; sampleRate=48000;
  createBuffer(n,len,rate){
   const data=new Float32Array(len);
   return {duration:len/rate,getChannelData(){return data;}};
  }
  createBufferSource(){return node();}
  createGain(){return {...node(),gain:param};}
  createOscillator(){return {...node(),frequency:param};}
 }};
 assert.equal(rollResultSound([3,3]),false);
 unlockSound();
 assert.equal(rollResultSound([2,3]),false);
 const ctrl=new AbortController();
 for(const [dice,outcome] of [[[3,3]],[[6,6]],[[6,1]],[[3,2],'advance'],[[6,6],'reroll']]){
  assert.equal(rollResultSound(dice,outcome,ctrl.signal),true);
 }
 assert.equal(starts.length,5);
 assert.ok(captureSound(true,ctrl.signal));
 const buffers=starts.filter(x=>x.buffer).map(x=>x.buffer);
 assert.equal(new Set(buffers).size,6);
 for(const b of buffers){
  const peak=Math.max(...b.getChannelData(0).map(Math.abs));
  assert.ok(peak>.1&&peak<.75);
  assert.ok(b.duration<=.5);
 }
 ctrl.abort();
 assert.ok(starts.every(x=>x.end===undefined));
 assert.equal(rollResultSound([2,2],'move',ctrl.signal),false);
 rollResultSound([1,1]);
 assert.equal(starts.at(-1).buffer,buffers[0]);
 toggleSound();
 assert.equal(starts.at(-1).end,undefined);
 assert.equal(rollResultSound([6,6]),false);
});
