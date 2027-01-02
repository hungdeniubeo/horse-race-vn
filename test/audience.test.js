import test from 'node:test';
import assert from 'node:assert/strict';
import {MemoryStore} from '../backend/store.js';
import {makeRoomService} from '../backend/rooms.js';
import {makeLiveHandler} from '../backend/live.js';
import {dataLines} from '../src/stream.js';
import {watching,waitingPosition,viewerLimit} from '../src/audience.js';

async function setup(count=2){
 const db=new MemoryStore(),service=makeRoomService(db,{rng:()=>0});
 let code;
 const post=async(action,token,body={})=>service({method:'POST',code,token,body:{action,...body}});
 const get=async token=>(await service({code,token})).room;
 const host=await post('create',null,{name:'Đỏ',color:0});
 code=host.room.code;
 const players=[host];
 for(let color=1;color<count;color++)players.push(await post('join',null,{name:'P'+color,color}));
 const watch=name=>post('watch',null,{name});
 const start=async()=> (await post('start',host.token)).room;
 async function finish(){
  const room=await db.get(code),old=room.version++;
  for(const p of room.game.players)p.horses=[2,4,5,6].map(step=>({zone:'home',step}));
  assert.ok(await db.update(room,old));
  for(const p of players.slice(0,-1)){
   const roll=await post('roll',p.token,{version:(await get(p.token)).version});
   await post('move',p.token,{horse:0,version:roll.room.version});
  }
  assert.equal((await get(host.token)).status,'finished');
 }
 return {db,code,host,players,post,get,watch,start,finish};
}
test('viewer sees live dice, cannot control a player or host and never receives credentials',async t=>{
 const {db,code,host,post,watch,start,get}=await setup();
 const played=await start(),spectator=await watch('Người xem');
 assert.ok(watching(spectator.room));
 assert.equal(spectator.room.players.length,2);
 const summary=await get();
 assert.equal(summary.viewerCount,1);assert.equal(summary.game,undefined);
 for(const action of ['start','join','move','roll','pass','stand','rematch','takeSeat'])
  await assert.rejects(post(action,spectator.token,{version:spectator.room.version,color:3}),{status:action==='takeSeat'?409:403});
 const stream=dataLines(await makeLiveHandler(db)(new Request('http://local/api/live?code='+code,{headers:{Authorization:'Bearer '+spectator.token}})));
 t.after(()=>stream.return());
 const read=async()=>JSON.parse((await stream.next()).value);
 assert.ok(watching(await read()));
 const roll=await post('roll',host.token,{version:played.version});
 const message=await read();
 assert.equal(message.me,spectator.room.me);
 assert.deepEqual(message.game,roll.room.game);
 assert.equal(message.events[0].type,'roll');
 for(const token of [host.token,spectator.token])assert.ok(!JSON.stringify(message).includes(token));
 await post('leave',spectator.token);
 assert.equal((await stream.next()).done,true);
 await assert.rejects(get(spectator.token),{status:401});
});
test('reactions broadcast in both directions, never invalidate a concurrent roll or authorize a duplicate',async()=>{
 const {host,watch,start,get,post}=await setup();
 const state=await start(),v=await watch('An');
 await assert.rejects(post('react',null,{emoji:'🔥'}),{status:401});
 await assert.rejects(post('react',v.token,{emoji:''}),{status:400});
 await post('react',v.token,{emoji:'👏',name:'spoof'});
 const r=await get(host.token);
 assert.equal((await post('messages',host.token)).messages[0].name,'An');
 assert.equal(r.eventId,state.eventId);
 await post('react',v.token,{emoji:'😂'});
 await Promise.all([post('react',host.token,{emoji:'❤️'}),post('roll',host.token,{version:state.version})]);
 const next=await get(v.token);
 assert.equal((await post('messages',v.token)).messages.length,3);
 assert.equal(next.eventId,state.eventId+1);
 await assert.rejects(post('roll',host.token,{version:state.version}),{status:409});
 await assert.rejects(post('move',host.token,{version:state.version,horse:0}),{status:409});
});
test('queued spectator keeps identity and joins the next round with a free color and valid turn',async()=>{
 const {host,watch,start,get,post,finish}=await setup();
 await start();
 const v=await watch('Linh');
 await post('queue',v.token,{join:true});
 await post('queue',v.token,{join:true});
 assert.equal(waitingPosition(await get(v.token)),1);
 await finish();
 assert.ok(watching(await get(v.token)));
 await post('rematch',host.token);
 const lobby=await get(v.token);
 assert.equal(watching(lobby),false);
 assert.equal(lobby.players.length,3);
 assert.equal(lobby.players[2].id,v.room.me);
 await post('profile',v.token,{color:3,name:'Linh'});
 const game=await start();
 assert.equal(game.game.players[2].memberId,v.room.me);
 assert.equal(game.game.players[2].color,3);
});
test('full table keeps a fair queue, releases a seat and allows the host to move players to viewing',async()=>{
 const {host,players,watch,start,get,post,finish}=await setup(4);
 await start();const a=await watch('A'),b=await watch('B');
 await post('queue',a.token,{join:true});await post('queue',b.token,{join:true});
 await finish();await post('rematch',host.token);
 assert.equal(waitingPosition(await get(b.token)),2);
 await assert.rejects(post('stand',players[1].token,{id:players[2].room.me}),{status:403});
 await post('stand',players[1].token);
 assert.ok(watching(await get(players[1].token)));
 assert.equal(watching(await get(a.token)),false);
 assert.equal(waitingPosition(await get(b.token)),1);
 await post('stand',host.token,{id:players[2].room.me});
 const next=await get(b.token);
 assert.equal(watching(next),false);assert.equal(next.players.length,4);
 assert.equal(new Set(next.players.map(x=>x.color)).size,4);
});
test('cancel, reclaim a free seat in the lobby, handle color races and expire abandoned viewers',async t=>{
 const {watch,post,get,start}=await setup();
 let now=Date.now();t.mock.method(Date,'now',()=>now);
 const a=await watch('A'),b=await watch('B');
 const claims=await Promise.allSettled([a,b].map(v=>post('takeSeat',v.token,{color:3})));
 assert.equal(claims.filter(x=>x.status==='fulfilled').length,1);
 await start();
 const v=await watch('C');
 await post('queue',v.token,{join:true});await post('queue',v.token,{join:false});
 assert.equal(waitingPosition(await get(v.token)),0);
 now+=90000;await post('presence',v.token);
 now+=40000;assert.equal((await get(v.token)).viewerCount,1);
 now+=90000;await assert.rejects(get(v.token),{status:401});
 for(let i=0;i<viewerLimit;i++)await watch('V'+i);
 await assert.rejects(watch('extra'),{status:409});
});

test('chat streams text and arbitrary emoji to a watcher, with bounded history independent of the game',async t=>{
 const {db,code,watch,get,start,post,host}=await setup();
 await start();
 const v=await watch('A');
 const before=await get(v.token);
 const stream=dataLines(await makeLiveHandler(db)(new Request('http://local/api/live?code='+code,{headers:{Authorization:'Bearer '+v.token}})));
 t.after(()=>stream.return());
 await stream.next();
 await post('chat',host.token,{text:'<b>👩‍💻</b>',name:'fake'});
 const packet=JSON.parse((await stream.next()).value);
 assert.equal(packet.kind,'message');
 assert.equal(packet.entry.name,'Đỏ');
 assert.equal(packet.entry.text,'<b>👩‍💻</b>');
 assert.ok(!JSON.stringify(packet).includes(host.token));
 await assert.rejects(post('messages',null),{status:401});
 await assert.rejects(post('chat','bad',{text:'test'}),{status:401});
 for(let i=0;i<105;i++){
  await post('chat',v.token,{text:'🐻 '+i});
  await stream.next();
 }
 const {messages}=await post('messages',host.token);
 assert.equal(messages.length,100);assert.equal(messages.at(-1).text,'🐻 104');
 assert.equal((await get(v.token)).version,before.version);
});

test('empty names are generated and long names stop after 40 visible characters',async()=>{
 const {post,get,watch}=await setup();
 const blank=await post('join',null,{color:2,name:'   '});
 const viewer=await watch('');
 assert.match((await get(blank.token)).players[2].name,/\S+ \S+/u);
 assert.notEqual(viewer.room.viewers[0].name,blank.room.players[2].name);
 const long='👩‍💻'.repeat(40);
 const p=await post('profile',blank.token,{name:long+'x',color:2});
 assert.equal(p.room.players[2].name,long+'…');
});

test('finished seats can ready up or leave, host transfers, and the next game resets stats',async()=>{
 const {host,players,start,post,watch,get,finish}=await setup(3);
 await start();const v=await watch('Sóc');
 await post('queue',v.token,{join:true});
 await finish();
 await post('ready',players[1].token);
 const done=await get(host.token);
 assert.equal(done.players.find(p=>p.id===players[1].room.me).ready,true);
 assert.deepEqual(done.game.players.map(p=>p.rank),[1,2,3]);
 await post('leave',host.token);
 const next=await get(players[1].token);
 assert.equal(next.hostId,players[1].room.me);
 assert.deepEqual(next.game,done.game);
 await post('rematch',players[1].token);
 const lobby=await get(v.token);
 assert.equal(watching(lobby),false);
 assert.equal(lobby.players.length,3);assert.ok(!lobby.players.some(p=>p.ready));
 const restarted=await post('start',players[1].token);
 assert.deepEqual(restarted.room.game.records,[]);
 assert.equal(restarted.room.game.stats[0].rolls,0);
});

test('abandoned viewers disappear from an idle table without invalidating a roll',async t=>{
 const {code,db,watch,host,start,post}=await setup();
 let now=Date.now();t.mock.method(Date,'now',()=>now);
 await start();const {room}=await watch('Bạn');
 now+=121000;
 const fresh=await makeRoomService(db)({code,token:host.token,version:room.version});
 assert.equal(fresh.room.viewerCount,0);
 assert.ok(fresh.room.version>room.version);
 await post('roll',host.token,{version:room.version});
});

test('members can change or remove a chat reaction without adding a message or advancing play',async t=>{
 const {db,code,watch,host,start,post,get}=await setup();
 await start();
 const v=await watch('Gấu'),before=await get(v.token);
 const {messages:[msg]}=await post('chat',host.token,{text:'Hay quá 🐴'});
 const react=(token,emoji,id=msg.id)=>post('messageReaction',token,{id,emoji,actor:host.room.me});
 await assert.rejects(react(null,'😂'),{status:401});
 await assert.rejects(react(v.token,'<b>'),{status:400});
 await assert.rejects(react(v.token,'😂','0'.repeat(24)),{status:404});
 const stream=dataLines(await makeLiveHandler(db)(new Request('http://local/api/live?code='+code,{headers:{Authorization:'Bearer '+host.token}})));
 t.after(()=>stream.return());await stream.next();
 await Promise.all([react(v.token,'😂'),react(host.token,'❤️')]);
 await stream.next();
 const {entry}=JSON.parse((await stream.next()).value);
 assert.equal(entry.id,msg.id);assert.equal(entry.revision,2);
 assert.deepEqual(entry.votes,{[v.room.me]:'😂',[host.room.me]:'❤️'});
 await react(v.token,'👍');await react(host.token,'');
 const {messages}=await post('messages',v.token);
 assert.equal(messages.length,1);assert.equal(messages[0].text,msg.text);
 assert.deepEqual(messages[0].votes,{[v.room.me]:'👍'});
 assert.equal((await get(host.token)).version,before.version);
});
