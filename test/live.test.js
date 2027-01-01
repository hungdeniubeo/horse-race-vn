import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {makeLiveHandler} from '../backend/live.js';
import {makeRoomService} from '../backend/rooms.js';
import {MemoryStore,RedisStore} from '../backend/store.js';
import {RoomFeed} from '../src/live.js';
import {dataLines} from '../src/stream.js';
import {roomUpdate} from '../src/online.js';

async function setup(count=2){
 const store=new MemoryStore(),service=makeRoomService(store,{rng:()=>0});
 const post=(action,body={},code,token)=>service({method:'POST',code,token,body:{action,...body}});
 const host=await post('create',{name:'Đỏ',color:0});
 const {code}=host.room,seats=[host];
 for(let i=1;i<count;i++)seats.push(await post('join',{name:'Bạn, '+i,color:i},code));
 const live=makeLiveHandler(store);
 const open=(token,after=0,signal)=>live(new Request('https://game.test/api/live?code='+code+'&after='+after,{
  signal,headers:token?{Authorization:'Bearer '+token}:{}
 }));
 const act=async(action,body={},seat=host)=>(await post(action,body,code,seat.token)).room;
 return {store,code,seats,open,act};
}
const read=async iter=>JSON.parse((await iter.next()).value);

test('live stream requires a valid seat and cleans up when cancelled',async()=>{
 const {open,store,code,seats}=await setup();
 assert.equal((await open()).status,401);
 assert.equal((await open('no-such-seat')).status,401);
 assert.equal(store.listeners.size,0);
 const r=await open(seats[0].token);
 assert.match(r.headers.get('content-type'),/^text\/event-stream/);
 assert.match(r.headers.get('cache-control'),/no-store/);
 assert.equal(store.listeners.get(code).size,1);
 await r.body.cancel();
 await wait(0);
 assert.equal(store.listeners.size,0);
});

test('four seats get one committed roll and move each, even with concurrent POST and stale replies',async t=>{
 const {seats,open,act}=await setup(4);
 const abort=new AbortController();
 t.after(()=>abort.abort());
 const streams=await Promise.all(seats.map(async s=>dataLines(await open(s.token,0,abort.signal))));
 const next=()=>Promise.all(streams.map(read));
 const lobby=await next();
 assert.ok(lobby.every(r=>r.players.length===4));
 const start=await act('start');
 const playing=await next();
 await assert.rejects(act('roll',{version:start.version},seats[2]),{status:403});
 const requests=await Promise.allSettled([act('roll',{version:start.version}),act('roll',{version:start.version})]);
 assert.equal(requests.filter(x=>x.status==='fulfilled').length,1);
 const reply=requests.find(x=>x.status==='fulfilled').value;
 const rolls=await next();
 const moved=await act('move',{horse:0,version:reply.version});
 const moves=await next();
 for(const [i,seat] of seats.entries()){
  for(const snap of [lobby[i],playing[i],rolls[i],moves[i]]){
   assert.equal(snap.me,seat.room.me);
   for(const other of seats)assert.equal(JSON.stringify(snap).includes(other.token),false);
  }
  assert.deepEqual(rolls[i].game,reply.game);
  assert.deepEqual(rolls[i].events,reply.events.filter(e=>e.id>start.eventId));
  assert.deepEqual(rolls[i].moves,reply.moves);
  assert.deepEqual(moves[i].game,moved.game);
  assert.equal(roomUpdate(playing[i],rolls[i]).events[0].type,'roll');
  assert.equal(roomUpdate(rolls[i],moves[i]).events[0].type,'move');
  assert.equal(roomUpdate(moves[i],rolls[i]),null);
 }
 assert.equal(roomUpdate(rolls[0],reply),null);
 assert.equal(roomUpdate(reply,rolls[0]),null);
});

test('seat leaving a lobby is disconnected and cannot receive later events',async()=>{
 const {seats,open,act}=await setup();
 const stream=dataLines(await open(seats[1].token));
 await read(stream);
 await act('leave',{},seats[1]);
 assert.ok((await stream.next()).done);
 assert.equal((await open(seats[1].token)).status,401);
});

test('reconnect covers a turn committed between authentication and subscribing',async t=>{
 const {store,open,act,seats}=await setup();
 const start=await act('start');
 const listen=store.listen.bind(store);
 store.listen=async(...args)=>{
  await act('roll',{version:start.version});
  return listen(...args);
 };
 const stream=dataLines(await open(seats[1].token,start.eventId));
 t.after(()=>stream.return());
 const r=await read(stream);
 assert.equal(r.version,start.version+1);
 assert.equal(r.events.length,1);
 assert.equal(r.events[0].type,'roll');
 assert.equal(roomUpdate({...start,me:r.me},r,{refresh:true}).snap,true);
});

test('split UTF-8, CRLF, comments and batched frames survive phone network chunking',async()=>{
 const bytes=new TextEncoder().encode(':keepalive\r\ndata: Đến lượt\r\n\r\ndata:null\n\ndata: 3\n\n');
 const lines=[];
 const body=new ReadableStream({start(c){
  for(let i=0;i<21;i++)c.enqueue(bytes.slice(i,i+1));
  c.enqueue(bytes.slice(21));c.close();
 }});
 for await(const line of dataLines(new Response(body)))lines.push(line);
 assert.deepEqual(lines,['Đến lượt','null','3']);
});

test('Upstash REST subscription decodes the published payload with the same channel as CAS',async t=>{
 const db=new RedisStore('https://redis.test','secret');
 const view={code:'ABCDEF',version:4,players:[{id:'A',name:'Lê, An'}]};
 let payload,topic,ready=false,observed;
 db.command=async(...args)=>{
  assert.equal(args[0],'EVAL');
  assert.ok(args[1].indexOf("'SET'")<args[1].indexOf("'PUBLISH'"));
  [topic,payload]=args.slice(-2);
  return 1;
 };
 assert.equal(await db.update({...view,token:'private'},3,view),true);
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  assert.equal(url,'https://redis.test/subscribe/'+topic);
  assert.equal(init.headers.Authorization,'Bearer secret');
  return new Response('data: subscribe,'+topic+',1\n\ndata: message,other,skip\n\ndata: message,'+topic+','+payload+'\n\n');
 });
 await db.listen(view.code,new AbortController().signal,()=>{ready=true;},r=>{assert.ok(ready);observed=r;});
 assert.deepEqual(observed,view);
});
test('CAS conflict never falls back to a separate publish. A disabled Lua publish still delivers once',async()=>{
 const db=new RedisStore('https://redis.test','secret');
 const view={code:'ABCDEF',version:2};
 for(const result of [0,1,2]){
  const calls=[];
  db.command=async command=>{calls.push(command);return result;};
  assert.equal(await db.update(view,1,view),result>0);
  assert.deepEqual(calls,result===2?['EVAL','PUBLISH']:['EVAL']);
 }
});

test('feed reconnects with latest cursor, does not leak token, drops old seats and stops on page hide',async t=>{
 globalThis.location={origin:'https://game.test'};
 t.after(()=>delete globalThis.location);
 const client={code:'ABCDEF',token:'my-secret'};
 let current={code:client.code,me:'A',version:5,eventId:3},attempts=0;
 const states=[],events=[];
 const feed=new RoomFeed(next=>{current=next;events.push(next.version);},online=>states.push(online));
 t.after(()=>feed.stop());
 const errors=[];
 t.mock.method(globalThis,'fetch',async(url,{headers,signal})=>{
  ++attempts;
  if(url.href.includes(client.token)||headers.Authorization!=='Bearer '+client.token)errors.push('auth');
  if(Number(url.searchParams.get('after'))!==current.eventId)errors.push('cursor');
  const r={...current,version:current.version+1,eventId:current.eventId+1};
  return new Response(new ReadableStream({start(c){
   const send=data=>c.enqueue(new TextEncoder().encode('data: '+JSON.stringify(data)+'\n\n'));
   send(r);
   if(attempts===1){send({...r,me:'other',version:10});c.close();}
   else signal.addEventListener('abort',()=>c.close());
  }}));
 });
 feed.start(client,()=>current);
 feed.start(client,()=>current);
 for(let i=0;i<100&&events.length<2;i++)await wait(10);
 assert.equal(attempts,2);
 assert.deepEqual(events,[6,7]);
 assert.deepEqual(states,[true,false,true]);
 assert.deepEqual(errors,[]);
 feed.stop();await wait(0);
 assert.equal(feed.connected,false);assert.equal(feed.retry,null);
});

test('warm turns need one Redis trip, read fresh on conflict and never share mutable game state',async()=>{
 const store=new RedisStore('https://redis.test','secret');
 let saved;
 const calls=[];
 store.command=async(op,...args)=>{
  calls.push(op);
  if(op==='SET'){saved=args[1];return 'OK';}
  if(op==='GET')return saved;
  assert.equal(op,'EVAL');
  const [lua,,,expected,data,,host]=args;
  assert.match(lua,/current\.hostId ~= ARGV\[4\]/);
  const prior=JSON.parse(saved);
  if(prior.version!==expected||host&&host!==prior.hostId)return 0;
  saved=data;return 1;
 };
 const service=makeRoomService(store,{rng:()=>0});
 const post=(action,body={},code,token)=>service({method:'POST',code,token,body:{action,...body}});
 const a=await post('create',{name:'A',color:0});
 const {code}=a.room;
 const b=await post('join',{name:'B',color:1},code);
 const {room}=await post('start',{},code,a.token);
 calls.length=0;
 await assert.rejects(post('roll',{version:room.version},code,b.token),{status:403});
 const rolled=await post('roll',{version:room.version},code,a.token);
 assert.deepEqual(calls,['EVAL']);
 calls.length=0;
 const copy=await store.get(code,rolled.room.version);
 copy.game.turn=1;
 assert.equal((await store.get(code,rolled.room.version)).game.turn,0);
 // A second function instance has just committed a profile change.
 const newer=JSON.parse(saved);
 newer.version++;newer.players[1].name='Updated';
 saved=JSON.stringify(newer);
 await assert.rejects(post('move',{version:rolled.room.version,horse:0},code,a.token),{status:409});
 assert.deepEqual(calls,['EVAL','GET']);
 assert.deepEqual(JSON.parse(saved),newer);
 calls.length=0;
 const moved=await post('move',{version:newer.version,horse:0},code,a.token);
 assert.deepEqual(calls,['EVAL']);
 assert.equal(moved.room.players[1].name,'Updated');
 calls.length=0;
 await service({code,token:a.token});
 assert.deepEqual(calls,['GET']);
});

test('Redis snapshots expire, miss other versions, and cannot replace a new room with the same code',async t=>{
 const db=new RedisStore('https://redis.test','secret');
 const old={code:'ABCDEF',status:'playing',hostId:'old',version:5};
 let now=1,reads=0,current=old;
 t.mock.method(Date,'now',()=>now);
 db.command=async(op,...args)=>{
  if(op==='GET'){reads++;return JSON.stringify(current);}
  assert.equal(op,'EVAL');
  assert.equal(args[6],'old');
  return args[6]===current.hostId?1:0;
 };
 await db.get(old.code);
 await db.get(old.code,5);
 assert.equal(reads,1);
 await db.get(old.code,4);
 now+=16000;
 await db.get(old.code,5);
 assert.equal(reads,3);
 current={...old,hostId:'new'};
 assert.equal(await db.update({...old,version:6},5),false);
 assert.equal((await db.get(old.code,5)).hostId,'new');
});
