import test from 'node:test';
import assert from 'node:assert/strict';
import {turnEffect} from '../src/animation.js';

test('turn cue runs with either system motion preference',t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'matchMedia');
 t.after(()=>{
  if(old)Object.defineProperty(globalThis,'matchMedia',old);
  else delete globalThis.matchMedia;
 });
 for(const matches of [false,true]){
  globalThis.matchMedia=()=>({matches});
  const card={animate:t.mock.fn()};
  turnEffect(card);
  assert.equal(card.animate.mock.callCount(),1);
  const [frames,options]=card.animate.mock.calls[0].arguments;
  assert.ok(frames.length>1&&options.duration>0);
 }
});
