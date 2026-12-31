import test from 'node:test';
import assert from 'node:assert/strict';
import {OnlineClient,roomUpdate} from '../src/online.js';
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

const prev={code:'ABCDEF',me:'A',status:'playing',version:5,eventId:3,events:[]};
const latest={...prev,version:6,eventId:4,serverNow:1200,events:[{id:4,type:'move',at:1000}]};
test('a stale poll cannot change seats, rewind a room or replay the same move',()=>{
 for(const changed of [{code:'ABCXYZ'},{me:'B'},{me:null},{version:4}]){
  assert.equal(roomUpdate(prev,{...latest,...changed},{refresh:true}),null);
 }
 assert.equal(roomUpdate(latest,latest),null);
 assert.equal(roomUpdate(latest,latest,{refresh:true}).snap,true);
 const live=roomUpdate(prev,latest);
 assert.equal(live.snap,false);
 assert.deepEqual(live.events,latest.events);
});
test('restore, hidden tab, event gaps and obsolete queues show the current board immediately',()=>{
 for(const update of [
  roomUpdate(null,latest),roomUpdate(prev,latest,{refresh:true}),
  roomUpdate(prev,latest,{hidden:true}),roomUpdate(prev,latest,{backlog:8}),
  roomUpdate(prev,{...latest,eventId:30}),roomUpdate(prev,{...latest,serverNow:4000})
 ]){
  assert.ok(update.snap);
  assert.deepEqual(update.events,[]);
 }
 const replay=roomUpdate(prev,{...latest,eventId:5,events:[{id:4,type:'lobby'},{id:5,type:'start'}]});
 assert.ok(replay.reset&&replay.snap);
});

test('a delayed join response from a previous session cannot replace the new room token',async t=>{
 globalThis.location={origin:'https://example.test'};
 t.after(()=>delete globalThis.location);
 let release;
 t.mock.method(globalThis,'fetch',()=>new Promise(resolve=>{release=resolve;}));
 const client=new OnlineClient();client.use('ABCDEF');
 const old=client.request('join',{name:'A'});
 client.use('ABCXYZ','new-token');
 release(Response.json({room:prev,token:'old-token'}));
 await assert.rejects(old,/Mất kết nối/);
 assert.equal(client.code,'ABCXYZ');assert.equal(client.token,'new-token');
 assert.equal(client.requests.size,0);
});

test('stalled reads time out, cancelled requests clear and the next full read succeeds',async t=>{
 globalThis.location={origin:'https://example.test'};
 t.after(()=>delete globalThis.location);
 const client=new OnlineClient();client.use(prev.code,'seat');
 const times=[];
 t.mock.method(globalThis,'setTimeout',(callback,ms)=>{times.push({callback,ms});return 1;});
 t.mock.method(globalThis,'fetch',(url,{signal})=>new Promise((resolve,reject)=>{
  if(times.length<3)signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
  else{
   assert.equal(url.searchParams.has('version'),false);
   resolve(Response.json({room:latest}));
  }
 }));
 const poll=client.request(null,prev);
 assert.equal(times[0].ms,4000);
 times[0].callback();await assert.rejects(poll,/Mất kết nối/);
 const controller=new AbortController(),cancelled=client.request(null,prev,controller.signal);
 controller.abort();await assert.rejects(cancelled,/Mất kết nối/);
 assert.deepEqual(await client.request(),latest);
 assert.equal(client.requests.size,0);
});
