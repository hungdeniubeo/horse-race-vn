import test from 'node:test';
import assert from 'node:assert/strict';
import {OnlineClient} from '../src/online.js';
import {PACE,revealDelay} from '../src/timing.js';
function storage(){
 const m=new Map();return {getItem:key=>m.get(key)??null,setItem:(key,value)=>m.set(key,String(value)),removeItem:key=>m.delete(key)};
}
test('two tabs can keep independent player identity without overwriting the original reconnect token',()=>{
 const shared=storage(),tabA=storage(),tabB=storage();
 globalThis.localStorage=shared;globalThis.sessionStorage=tabA;
 const a=new OnlineClient();a.use('ROOMAB',null);a.remember('seat-a');
 assert.equal(OnlineClient.tokenFor('ROOMAB'),'seat-a');
 globalThis.sessionStorage=tabB;
 assert.equal(OnlineClient.tokenFor('ROOMAB'),'seat-a');
 const b=new OnlineClient();b.use('ROOMAB',null);b.remember('seat-b');
 assert.equal(OnlineClient.tokenFor('ROOMAB'),'seat-b');
 assert.equal(shared.getItem('horse-room:ROOMAB'),'seat-a');
 globalThis.sessionStorage=tabA;assert.equal(OnlineClient.tokenFor('ROOMAB'),'seat-a');
 globalThis.sessionStorage=tabB;b.forget();assert.equal(OnlineClient.tokenFor('ROOMAB'),'seat-a');
 delete globalThis.localStorage;delete globalThis.sessionStorage;
});
test('blocked rolls reveal the actual result before continuing or advancing',()=>{
 assert.ok(revealDelay('reroll')>=800);assert.ok(revealDelay('advance')>=1000);
 assert.equal(revealDelay('move'),0);assert.ok(PACE.botThink>=500);assert.ok(PACE.resumePass>=400);
});
