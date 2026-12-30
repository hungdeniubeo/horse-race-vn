import test from 'node:test';
import assert from 'node:assert/strict';
import {presentationPlan,isCapture} from '../src/presentation.js';
const roll={type:'roll'},hop={type:'move',motion:{captures:[]}},kick=id=>({id,type:'move',motion:{captures:[{}]}});
test('active observers complete their current motion and every queued hop before a new kick',()=>{
 const a=kick(8),plan=presentationPlan(roll,[roll,hop],[roll,hop,a,roll]);
 assert.equal(plan.interrupt,false);assert.deepEqual(plan.jobs,[roll,hop,roll,hop,a,roll]);assert.ok(isCapture(a));
});
test('a hidden client or overflowing queue never loses a capture event',()=>{
 const a=kick(8),b=kick(9),c=kick(10);
 for(const hidden of [true,false]){
  const plan=presentationPlan(hop,[a,...Array(25).fill(roll)],[roll,b],hidden);
  assert.equal(plan.interrupt,true);assert.deepEqual(plan.jobs,[a,b]);
  const next=presentationPlan(b,[c,hop],Array(25).fill(roll),hidden);
  assert.equal(next.interrupt,false);assert.equal(next.keepCurrent,true);assert.deepEqual(next.jobs,[c]);
 }
});
test('normal moves stay queued, no capture feedback is duplicated',()=>{
 const a=kick(8);
 assert.deepEqual(presentationPlan(a,[hop],[roll]).jobs,[hop,roll]);
 assert.deepEqual(presentationPlan(null,[],[roll,hop],true).jobs,[]);
});

test('a new capture cannot cancel a visible horse halfway through a step',()=>{
 const incoming=kick(21),plan=presentationPlan(hop,[roll],[incoming]);
 assert.equal(plan.interrupt,false);
 assert.equal(plan.keepCurrent,true);
 assert.deepEqual(plan.jobs,[roll,incoming]);
});
