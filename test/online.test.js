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

test('capture clock estimates server time from a low-latency request, shared timestamp never follows poll response times',async()=>{
 const {CAPTURE_LEAD_MS,captureStartAt,waitUntil}=await import('../src/timing.js');
 const clients=Array.from({length:4},()=>new OnlineClient()),offsets=[-1000,450,2700,-620];
 const server=20000;
 for(let i=0;i<clients.length;i++){
  const local=server-offsets[i];
  clients[i].syncClock(server,local-35,local+35);
  clients[i].syncClock(server+100,local+20,local+260); // slower sample cannot replace best
  assert.equal(clients[i].clockOffset,offsets[i]);
 }
 const event={at:server,presentationAt:server+CAPTURE_LEAD_MS};
 assert.equal(captureStartAt(event),server+CAPTURE_LEAD_MS);
 assert.equal(captureStartAt({at:server}),server+CAPTURE_LEAD_MS);
 const controller=new AbortController();
 const pending=waitUntil(Date.now()+500,Date.now,controller.signal);controller.abort();await pending;
});

test('active observers poll faster than idle tabs and see shorter online pauses',async()=>{
 const {pollDelay,CAPTURE_LEAD_MS}=await import('../src/timing.js');
 const watching=pollDelay('playing',false,false);
 assert.ok(watching<=350&&watching<CAPTURE_LEAD_MS&&CAPTURE_LEAD_MS<=600);
 assert.ok(pollDelay('playing',true,false)>watching);
 assert.ok(pollDelay('playing',false,true)>watching);
 for(const result of ['reroll','advance','auto']){
  assert.ok(revealDelay(result,true)>0&&revealDelay(result,true)<revealDelay(result));
 }
 assert.equal(revealDelay('move',true),0);
});
