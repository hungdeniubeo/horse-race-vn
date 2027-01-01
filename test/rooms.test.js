import test from 'node:test';
import assert from 'node:assert/strict';
import {MemoryStore,RedisStore} from '../backend/store.js';
import {makeRoomService} from '../backend/rooms.js';
import {CAPTURE_LEAD_MS} from '../src/timing.js';
import {makeHandler} from '../backend/http.js';
const ctx=(rng=()=>0)=>{const store=new MemoryStore();const service=makeRoomService(store,{rng});return {store,service,call:(action,body={},code,token)=>service({method:'POST',code,token,body:{action,...body}}),get:(code,token)=>service({method:'GET',code,token})};};
async function pair(c){const a=await c.call('create',{name:'An',color:0});const b=await c.call('join',{name:'Bình',color:2},a.room.code);return {a,b,code:a.room.code};}
test('room membership, public lobby and private credentials',async()=>{const c=ctx(),{a,b,code}=await pair(c);
 assert.equal(a.room.players.length,1);assert.equal(b.room.players.length,2);assert.notEqual(a.token,b.token);
 assert.equal((await c.get(code)).room.me,null);assert.ok(!JSON.stringify((await c.get(code)).room).includes(a.token));
 assert.equal((await c.get(code,b.token)).room.me,b.room.me);
 await assert.rejects(c.get(code,'invalid'),{status:401});});
test('concurrent claims of one colour admit exactly one',async()=>{const c=ctx(),a=await c.call('create',{name:'A',color:0});
 const results=await Promise.allSettled([c.call('join',{name:'B',color:1},a.room.code),c.call('join',{name:'C',color:1},a.room.code)]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(results.find(x=>x.status==='rejected').reason.status,409);
 assert.equal((await c.get(a.room.code)).room.players.length,2);});
test('profile can rename and select only available colors before start',async()=>{const c=ctx(),{a,b,code}=await pair(c);
 await assert.rejects(c.call('profile',{name:'B',color:0},code,b.token),{status:409});
 const changed=await c.call('profile',{name:'Bé Bình',color:3},code,b.token);
 assert.equal(changed.room.players[1].name,'Bé Bình');assert.equal(changed.room.players[1].color,3);
 await assert.rejects(c.call('start',{},code,b.token),{status:403});
 const started=await c.call('start',{},code,a.token);assert.equal(started.room.game.players[1].color,3);
 await assert.rejects(c.call('profile',{name:'B',color:2},code,b.token),{status:409});
 await assert.rejects(c.call('join',{name:'C',color:1},code),{status:409});});
test('server-owned dice, turn authorization, version CAS, legal movement',async()=>{const c=ctx(),{a,b,code}=await pair(c);
 const start=(await c.call('start',{},code,a.token)).room;
 await assert.rejects(c.call('roll',{version:start.version},code,b.token),{status:403});
 const result=await Promise.allSettled([c.call('roll',{version:start.version,dice:[6,6],force:.8},code,a.token),c.call('roll',{version:start.version},code,a.token)]);
 assert.equal(result.filter(x=>x.status==='fulfilled').length,1);
 const r=(await c.get(code,a.token)).room;assert.deepEqual(r.game.dice,[1,1]);assert.equal(r.game.phase,'move');
 await assert.rejects(c.call('pass',{version:r.version},code,a.token),{status:409});
 const moved=(await c.call('move',{version:r.version,horse:0},code,a.token)).room;
 assert.equal(moved.game.players[0].horses[0].zone,'track');assert.equal(moved.game.turn,0);assert.equal(moved.game.phase,'roll');
 assert.deepEqual((await c.get(code,b.token)).room.game,moved.game);});
test('online server automatically rerolls qualifying no-move dice and advances, in one atomic request',async()=>{
 const faces=[1,1,1,6,2,3],c=ctx(()=>((faces.shift()||2)-1)/6+.01),{a,b,code}=await pair(c);
 await c.call('start',{},code,a.token);let raw=await c.store.get(code);
 raw.game.forcedHorse=0;
 raw.game.players[0].horses[0]={zone:'track',progress:0};
 raw.game.players[0].horses[1]={zone:'track',progress:1};
 const old=raw.version;raw.version++;assert.ok(await c.store.update(raw,old));
 const rolled=(await c.call('roll',{version:raw.version},code,a.token)).room;
 assert.equal(rolled.game.turn,1);assert.equal(rolled.game.phase,'roll');
 const events=rolled.events.filter(e=>e.type==='roll');
 assert.deepEqual(events.map(e=>e.outcome),['reroll','reroll','advance']);assert.ok(events.every(e=>e.actor===a.room.me));
 assert.deepEqual((await c.get(code,b.token)).room.game,rolled.game);
 await assert.rejects(c.call('roll',{version:rolled.version},code,a.token),{status:403});
});
test('one online roll commits launch, kick, fair dice and same-horse movement for all four seats',async()=>{
 const faces=[2,3],c=ctx(()=>{assert.ok(faces.length);return (faces.shift()-.5)/6;});
 const a=await c.call('create',{name:'A'}),code=a.room.code,clients=[a];
 for(const color of [1,2,3])clients.push(await c.call('join',{name:'P'+color,color},code));
 await c.call('start',{},code,a.token);
 const raw=await c.store.get(code),old=raw.version++;
 Object.assign(raw.game.players[0],{insuranceState:'active',releaseMisses:5});
 raw.game.players[1].horses[0]={zone:'track',progress:42};
 raw.game.players[2].horses[1]={zone:'track',progress:33};
 assert.ok(await c.store.update(raw,old));
 const send=()=>c.call('roll',{version:raw.version,dice:[6,6],mercyRelease:false,horse:3},code,a.token);
 const {room}=await send();
 const [launch,roll,move]=room.events.slice(-3);
 assert.equal(launch.motion.kind,'release');assert.equal(launch.captures[0].player,1);
 assert.equal(roll.type,'roll');assert.deepEqual(roll.dice,[2,3]);assert.equal(roll.mercy,true);
 assert.equal(move.motion.kind,'track');assert.equal(move.captures[0].player,2);
 assert.equal(launch.horse,0);assert.equal(move.horse,launch.horse);
 assert.deepEqual(launch.motion.to,move.motion.from);
 assert.equal(room.game.players[0].horses[0].progress,5);assert.equal(room.game.turn,1);
 assert.deepEqual(faces,[]);
 await assert.rejects(send(),{status:403});
 for(const {token} of clients){
  const r=(await c.get(code,token)).room;
  assert.deepEqual(r.game,room.game);assert.deepEqual(r.events,room.events);
 }
});
test('online insurance double rejects attempts to switch horses, including after reconnect',async()=>{
 const c=ctx(()=>.2),{a,b,code}=await pair(c);
 await c.call('start',{},code,a.token);const raw=await c.store.get(code),v=raw.version++;
 Object.assign(raw.game.players[0],{insuranceState:'active',releaseMisses:5});
 raw.game.players[0].horses[0]={zone:'home',step:2};
 assert.ok(await c.store.update(raw,v));
 const ready=(await c.call('roll',{version:raw.version},code,a.token)).room;
 assert.equal((await c.get(code,a.token)).room.game.forcedHorse,1);
 const play=(horse,progress)=>c.call('move',{version:ready.version,horse,kind:'track',progress},code,a.token);
 await assert.rejects(play(0,12),{status:409});
 await assert.rejects(c.call('roll',{version:ready.version},code,a.token),{status:409});
 const {room}=await play(1,4);
 assert.equal(room.game.phase,'roll');assert.equal(room.game.turn,0);
 assert.equal(room.game.players[0].horses[1].progress,4);
 assert.deepEqual((await c.get(code,b.token)).room.game,room.game);
});
test('player can rename during play but color stays locked',async()=>{
 const c=ctx(),{a,b,code}=await pair(c);await c.call('start',{},code,a.token);
 const changed=(await c.call('profile',{name:'Bình mới'},code,b.token)).room;
 assert.equal(changed.game.players[1].name,'Bình mới');assert.equal(changed.players[1].name,'Bình mới');
 await assert.rejects(c.call('profile',{name:'Bình',color:1},code,b.token),{status:409});
});
test('capture event has victim position and syncs to both members',async()=>{const c=ctx(),{a,b,code}=await pair(c);await c.call('start',{},code,a.token);
 const raw=await c.store.get(code);raw.game.phase='move';raw.game.dice=[2,3];
 raw.game.players[0].horses[0]={zone:'track',progress:26};raw.game.players[1].horses[0]={zone:'track',progress:3};
 const current=raw.version;raw.version++;await c.store.update(raw,current);
 const next=(await c.call('move',{version:raw.version,horse:0},code,a.token)).room;
 assert.equal(next.game.players[1].horses[0].zone,'yard');assert.equal(next.events.at(-1).captures[0].color,2);
 const motion=next.events.at(-1).motion;assert.equal(motion.path.length,6);assert.equal(motion.captures[0].to.zone,'yard');assert.deepEqual(motion.to.position,motion.captures[0].from.position);
 assert.deepEqual((await c.get(code,b.token)).room.events.at(-1),next.events.at(-1));});
test('lobby host transfer, room full, and minimum players',async()=>{const c=ctx(),a=await c.call('create',{name:'A',color:0}),code=a.room.code;
 await assert.rejects(c.call('start',{},code,a.token),{status:409});
 const b=await c.call('join',{name:'B',color:1},code);await c.call('join',{name:'C',color:2},code);await c.call('join',{name:'D',color:3},code);
 await assert.rejects(c.call('join',{name:'E',color:3},code),{status:409});
 await c.call('leave',{},code,a.token);assert.equal((await c.get(code,b.token)).room.hostId,b.room.me);
 await assert.rejects(c.get(code,a.token),{status:401});});
test('HTTP handler supports invite, auth, and invalid JSON',async()=>{const handler=makeHandler(new MemoryStore()),url='http://local/api/room';
 const create=await handler(new Request(url,{method:'POST',body:JSON.stringify({action:'create',name:'A',color:0})}));assert.equal(create.status,200);const a=await create.json();
 const publicGet=await handler(new Request(url+'?code='+a.room.code));assert.equal((await publicGet.json()).room.me,null);
 const authed=await handler(new Request(url+'?code='+a.room.code,{headers:{Authorization:'Bearer '+a.token}}));assert.equal((await authed.json()).room.me,a.room.me);
 const bad=await handler(new Request(url,{method:'POST',body:'broken'}));assert.equal(bad.status,400);});

test('online insurance is server-owned and natural release does not consume it',async()=>{
 const faces=[2,3,1,6,2,4,2,3],c=ctx(()=>((faces.shift()||2)-1)/6+.01),{a,b,code}=await pair(c);
 let r=(await c.call('start',{},code,a.token)).room;
 r=(await c.call('roll',{version:r.version},code,a.token)).room;
 assert.deepEqual(r.game.players.map(p=>[p.insuranceState,p.releaseMisses]),[['active',1],['pending',0]]);
 r=(await c.call('roll',{version:r.version,insuranceState:'active',releaseMisses:5},code,b.token)).room;
 assert.equal(r.game.players[1].insuranceState,'pending');assert.equal(r.game.lastRoll.mercy,false);
 r=(await c.call('move',{version:r.version,horse:0},code,b.token)).room;
 r=(await c.call('roll',{version:r.version},code,b.token)).room;
 r=(await c.call('move',{version:r.version,horse:0},code,b.token)).room;
 r=(await c.call('roll',{version:r.version},code,a.token)).room;
 assert.deepEqual(r.game.players.map(p=>[p.insuranceState,p.releaseMisses]),[['active',2],['pending',0]]);
 assert.deepEqual((await c.get(code,b.token)).room.game,r.game);
});

test('four online members keep independent views and receive exactly the same release, normal hop and capture path',async()=>{
 const {viewerColor,perspectiveTurns,viewYard,viewPosition}=await import('../src/view.js');
 const {hopTimeline}=await import('../src/hop-motion.js');
 const {TRACK,SEGMENT_LENGTH}=await import('../src/board.js');
 const faces=[1,6,2,3],c=ctx(()=>((faces.shift()||2)-1)/6+.01);
 const a=await c.call('create',{name:'Vàng',color:1}),code=a.room.code;
 const clients=[a];
 for(const color of [0,2,3])clients.push(await c.call('join',{name:'P'+color,color},code));
 let r=(await c.call('start',{},code,a.token)).room;
 const red=clients[1];
 r=(await c.call('roll',{version:r.version},code,red.token)).room;
 r=(await c.call('move',{version:r.version,horse:0},code,red.token)).room;
 // Force a later legal capture at a corner on the authoritative test room,
 // not on production. Exercise the exact server move/events code.
 let raw=await c.store.get(code);const version=raw.version;raw.version++;
 raw.game.players[0].horses[0]={zone:'track',progress:26};
 raw.game.players[2].horses[0]={zone:'track',progress:3};
 await c.store.update(raw,version);
 r=(await c.call('roll',{version:raw.version},code,red.token)).room;
 r=(await c.call('move',{version:r.version,horse:0},code,red.token)).room;
 const captureEvent=r.events.at(-1);assert.equal(captureEvent.presentationAt-captureEvent.at,CAPTURE_LEAD_MS);
 const motions=r.events.filter(e=>e.type==='move').map(e=>e.motion);
 assert.equal(motions.length,2);assert.equal(motions[0].kind,'release');assert.equal(motions[1].captures.length,1);
 for(const client of clients){
  const data=(await c.get(code,client.token)).room,color=viewerColor(data.game,data),turns=perspectiveTurns(color);
  assert.equal(data.me,client.room.me);assert.deepEqual(data.game,r.game);assert.deepEqual(data.events,r.events);
  assert.deepEqual(viewYard(color,turns),[9,9]);assert.deepEqual(viewPosition(TRACK[color*SEGMENT_LENGTH],turns),TRACK[SEGMENT_LENGTH]);
  for(const motion of motions){
   const timeline=hopTimeline(motion,44,turns);
   for(let i=0;i<motion.path.length;i++){
    const [row,col]=viewPosition(motion.path[i].position,turns),frame=timeline.frames.find(f=>f.offset===i/timeline.segments);
    assert.equal(frame.top,((row+.5)/15*100)+'%');assert.equal(frame.left,((col+.5)/15*100)+'%');
   }
  }
 }
});

test('four seats see the same double-one chain, with a red default host and explicit destination',async()=>{
 const c=ctx(),host=await c.call('create',{name:'Host'}),code=host.room.code;
 assert.equal(host.room.players[0].color,0);
 const clients=[host];
 for(const color of [1,2,3])clients.push(await c.call('join',{name:'P'+color,color},code));
 await c.call('start',{},code,host.token);
 const raw=await c.store.get(code),v=raw.version++;
 raw.game.turn=1;
 // Yellow on global 44, green on 45 and red on 46.
 for(const [id,progress] of [[1,30],[3,3],[0,46]])raw.game.players[id].horses[0]={zone:'track',progress};
 assert.ok(await c.store.update(raw,v));
 const yellow=clients[1].token,roll=(await c.call('roll',{version:raw.version},code,yellow)).room;
 assert.deepEqual(roll.game.dice,[1,1]);
 const play=details=>c.call('move',{version:roll.version,horse:0,...details},code,yellow);
 await assert.rejects(play({}),{status:409});
 await assert.rejects(play({kind:'track',progress:33}),{status:409});
 const next=(await play({kind:'track',progress:32,capture:[]})).room;
 const event=next.events.at(-1);
 assert.deepEqual(event.captures.map(piece=>piece.color),[3,0]);
 assert.deepEqual(event.motion.path.slice(1).map(f=>f.position),event.captures.map(c=>c.from.position));
 assert.equal(next.game.turn,1);assert.equal(next.game.phase,'roll');
 for(const {token} of clients){
  const {room}=await c.get(code,token);
  assert.deepEqual(room.events.at(-1),event);
  assert.deepEqual(room.game.players.map(p=>p.horses[0].zone),['yard','track','yard','yard']);
  assert.equal(room.game.players[1].horses[0].progress,32);
 }
});
test('the room honors exact stops, remainder entry and single-rank doubles, rejecting forged jumps',async()=>{
 for(const [position,dice,choice] of [
  [{zone:'track',progress:8},[3,3],{kind:'track',progress:11}],
  [{zone:'track',progress:51},[1,3],{kind:'track',progress:55}],
  [{zone:'track',progress:51},[4,3],{kind:'home',step:3}],
  [{zone:'track',progress:52},[2,3],{kind:'home',step:2}],
  [{zone:'track',progress:55},[1,5],{kind:'home',step:6}],
  [{zone:'home',step:3},[6,6],{kind:'home',step:4}]
 ]){
  const c=ctx(),{a,b,code}=await pair(c);
  await c.call('start',{},code,a.token);
  const raw=await c.store.get(code),v=raw.version++;
  raw.game.players[0].horses[0]=position;raw.game.phase='move';raw.game.dice=dice;
  assert.ok(await c.store.update(raw,v));
  const play=details=>c.call('move',{version:raw.version,horse:0,...details},code,a.token);
  await assert.rejects(play({kind:'home',step:choice.step===4?6:4}),{status:409});
  if(position.progress===51&&dice[0]===4)await assert.rejects(play({kind:'track',progress:55}),{status:409});
  const {room}=await play(choice);
  const target=choice.step?{zone:'home',step:choice.step}:{zone:'track',progress:choice.progress};
  assert.deepEqual(room.game.players[0].horses[0],target);
  assert.deepEqual((await c.get(code,b.token)).room.game,room.game);
 }
});

test('online double two cannot coast past a single kick, even with a forged capture list',async()=>{
 const c=ctx(()=>.2),{a,b,code}=await pair(c);
 await c.call('start',{},code,a.token);
 const raw=await c.store.get(code),v=raw.version++;
 raw.game.players[0].horses[0]={zone:'track',progress:28};
 raw.game.players[1].horses[0]={zone:'track',progress:2};
 assert.ok(await c.store.update(raw,v));
 const rolled=(await c.call('roll',{version:raw.version},code,a.token)).room;
 assert.deepEqual(rolled.game.dice,[2,2]);
 const move=progress=>c.call('move',{version:rolled.version,horse:0,kind:'track',progress,capture:[{player:1,horse:0},{player:1,horse:1}]},code,a.token);
 await assert.rejects(move(32),{status:409});
 const {room}=await move(30);
 assert.equal(room.game.players[0].horses[0].progress,30);
 assert.equal(room.events.at(-1).captures.length,1);
 assert.equal(room.events.at(-1).motion.path.length,3);
 assert.equal(room.game.turn,0);assert.equal(room.game.phase,'roll');
 assert.deepEqual((await c.get(code,b.token)).room.game,room.game);
});

test('authenticated polls omit unchanged games and deliver only unseen events',async()=>{
 const c=ctx(),{a,b,code}=await pair(c);
 const start=(await c.call('start',{},code,a.token)).room;
 const handle=makeHandler(c.store);
 const poll=token=>handle(new Request('http://local/api/room?code='+code+'&version='+start.version+'&after='+start.eventId,{headers:{Authorization:'Bearer '+token}}));
 assert.equal((await poll('invalid')).status,401);
 const idle=await (await poll(b.token)).json();
 assert.ok(idle.unchanged&&idle.serverNow&&!idle.room);
 const rolled=(await c.call('roll',{version:start.version},code,a.token)).room;
 const moved=(await c.call('move',{version:rolled.version,horse:0},code,a.token)).room;
 const {room}=await (await poll(b.token)).json();
 assert.equal(room.me,b.room.me);
 assert.deepEqual(room.game,moved.game);
 assert.deepEqual(room.events.map(e=>e.type),['roll','move']);
 assert.equal(room.eventId,moved.eventId);
 assert.equal((await c.get(code,b.token)).room.events.length,3);
});

test('round 19 red 4 + 5 has one visible, clickable entry after eight track hops',async()=>{
 const {homeShortcut,previewGroups,previewRoute,routeDots}=await import('../src/move-preview.js');
 const {matchMove}=await import('../src/engine.js');
 const {viewPosition,perspectiveTurns}=await import('../src/view.js');
 const faces=[4,5],c=ctx(()=>(faces.shift()-.5)/6);
 const red=await c.call('create',{name:'Red',color:0}),code=red.room.code,clients=[red];
 for(const color of [1,2,3])clients.push(await c.call('join',{name:'P'+color,color},code));
 await c.call('start',{},code,red.token);
 const raw=await c.store.get(code),v=raw.version++;
 raw.game.round=19;
 for(const [color,positions] of [[47],[13,0],[0,12,36],[37]].entries()){
  const player=raw.game.players[color];
  player.insuranceState='done';
  positions.forEach((progress,i)=>player.horses[i]={zone:'track',progress});
 }
 raw.game.players[1].horses[2]={zone:'home',step:6};
 assert.ok(await c.store.update(raw,v));
 const {room}=await c.call('roll',{version:raw.version},code,red.token);
 assert.equal(room.game.phase,'move');
 assert.deepEqual(room.moves,[{horse:0,kind:'home',step:1,capture:[]}]);
 const groups=previewGroups(room.game,room.moves),route=previewRoute(groups,null);
 const turns=perspectiveTurns(0);
 assert.deepEqual(route.path.map(f=>viewPosition(f.position,turns)),[
  [8,5],[8,6],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7],[13,7]
 ]);
 assert.equal(routeDots(route,groups,turns).length,8);
 const shortcut=homeShortcut(room.game,room.moves);
 assert.match(shortcut.hint,/8 ô.*1 điểm/);
 assert.equal(shortcut.label,'Vào chuồng · Bậc 1');
 assert.equal(matchMove(room.moves,shortcut.move),groups[0].options[0].move);
 assert.equal((await c.get(code)).room.moves,undefined);
 for(const {token} of clients)assert.deepEqual((await c.get(code,token)).room.moves,room.moves);
 const moved=await c.call('move',{version:room.version,...shortcut.move},code,red.token);
 assert.equal(moved.room.game.turn,1);
 assert.deepEqual(moved.room.moves,[]);
 assert.deepEqual(moved.room.events.at(-1).motion.path,route.path);
 for(const {token} of clients)assert.deepEqual((await c.get(code,token)).room.game.players[0].horses[0],{zone:'home',step:1});
});

test('at the gate only the sum enters, and a stranded move phase can resume without rerolling',async()=>{
 for(const [dice,step] of [[[1,1],2],[[2,4],6],[[3,4],null],[[4,5],null]]){
  const faces=[...dice],c=ctx(()=>(faces.shift()-.5)/6),{a,code}=await pair(c);
  await c.call('start',{},code,a.token);
  const raw=await c.store.get(code),v=raw.version++;
  raw.game.players[0].horses[0]={zone:'track',progress:55};
  assert.ok(await c.store.update(raw,v));
  const {room}=await c.call('roll',{version:raw.version},code,a.token);
  if(step){
   assert.deepEqual(room.moves.filter(m=>m.horse===0).map(m=>m.step),[step]);
   continue;
  }
  assert.equal(room.game.turn,1);assert.equal(room.game.phase,'roll');
  assert.deepEqual(room.moves,[]);
  // Recreate a stale server snapshot that still asks the player to choose.
  raw.game.phase='move';raw.game.dice=dice;raw.version=room.version+1;
  assert.ok(await c.store.update(raw,room.version));
  const restored=(await c.get(code,a.token)).room;
  assert.equal(restored.game.phase,'pass');
  assert.deepEqual(restored.moves,[]);
  const resumed=(await c.call('pass',{version:restored.version},code,a.token)).room;
  assert.equal(resumed.game.turn,1);assert.equal(resumed.game.phase,'roll');
  assert.equal(resumed.game.players[0].horses[0].progress,55);
 }
});

test('online 3/5 survives a natural launch, a capture and reconnect, then resumes on the next miss',async()=>{
 const faces=[1,6, 2,3, 3,4, 2,3, 2,3, 2,4, 2,3, 2,3];
 const c=ctx(()=>{assert.ok(faces.length);return (faces.shift()-.5)/6;}),{a,b,code}=await pair(c);
 await c.call('start',{},code,a.token);
 const raw=await c.store.get(code),v=raw.version++;
 Object.assign(raw.game.players[0],{insuranceState:'active',releaseMisses:3});
 raw.game.players[1].horses[0]={zone:'track',progress:26};
 assert.ok(await c.store.update(raw,v));
 let room=(await c.get(code,a.token)).room;
 const play=async(player,action='roll')=>{
  room=(await c.call(action,{version:room.version,horse:0},code,player.token)).room;
  return room.game.players[0].releaseMisses;
 };
 assert.equal(await play(a),3);
 assert.equal(await play(a,'move'),3);
 assert.equal(await play(a),3);
 assert.equal(await play(a,'move'),3);
 await play(b);
 assert.equal(await play(b,'move'),3);
 assert.equal(room.game.players[0].horses[0].zone,'yard');
 for(const client of [a,b])assert.equal((await c.get(code,client.token)).room.game.players[0].releaseMisses,3);
 const beforeMiss=room.version;
 assert.equal(await play(a),4);
 await assert.rejects(c.call('roll',{version:beforeMiss},code,a.token),{status:403});
 assert.equal((await c.get(code,b.token)).room.game.players[0].releaseMisses,4);
 await play(b);await play(b,'move');
 assert.equal(await play(a),5);
 assert.equal(room.game.lastRoll.mercy,false);
 await play(b);await play(b,'move');
 assert.equal(await play(a),0);
 assert.equal(room.game.lastRoll.mercy,true);
 assert.equal(room.game.players[0].insuranceState,'done');
 assert.equal(room.game.players[0].horses[0].progress,5);
 assert.deepEqual((await c.get(code,b.token)).room.game,room.game);
 assert.deepEqual(faces,[]);
});

test('move replies omit animations already viewed while a reconnect still reads the full board',async()=>{
 const c=ctx(),{a,b,code}=await pair(c);
 const start=(await c.call('start',{},code,a.token)).room;
 const rolled=(await c.call('roll',{version:start.version},code,a.token)).room;
 const send=()=>makeHandler(c.store)(new Request('http://local/api/room?code='+code+'&after='+rolled.eventId,{
  method:'POST',headers:{Authorization:'Bearer '+a.token},
  body:JSON.stringify({action:'move',version:rolled.version,horse:0})
 }));
 const {room}=await (await send()).json();
 assert.deepEqual(room.events.map(e=>e.type),['move']);
 assert.equal(room.eventId,rolled.eventId+1);
 assert.equal((await send()).status,409);
 for(const token of [a.token,b.token]){
  const restored=(await c.get(code,token)).room;
  assert.deepEqual(restored.game,room.game);
  assert.equal(restored.version,room.version);
  assert.deepEqual(restored.events.map(e=>e.type),['start','roll','move']);
 }
});
