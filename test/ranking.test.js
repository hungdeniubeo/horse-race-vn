import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyMove,resolveRolls,passTurn,legalMoves,botMove,upgradeBoardState} from '../src/engine.js';
import {standings,localSeats} from '../src/view.js';
import {makeRoomService} from '../backend/rooms.js';
import {MemoryStore} from '../backend/store.js';

const ranks=s=>s.players.map(p=>p.rank);
function nearFinish(s){
 const steps=s.rules.dice===1?[4,6]:[2,4,5,6];
 for(const p of s.players)p.horses=steps.map(step=>({zone:'home',step}));
}
function finishNext(s){
 const rolled=resolveRolls(s,()=>s.rules.dice===1 ? .7 : 0).state;
 const choice=botMove(rolled,'hard');
 assert.equal(choice.step,s.rules.dice===1?5:3);
 return applyMove(rolled,choice);
}

for(const preset of ['quick','vietnam'])for(const count of [2,3,4]){
 test(preset+' ranks '+count+' players in finish order without rearranging seats',()=>{
  let s=newGame(localSeats(count),preset);
  nearFinish(s);
  s.turn=count-1;
  const order=[count-1,...Array.from({length:count-1},(_,i)=>i)];
  for(let i=0;i<count-1;i++){
   assert.equal(s.turn,order[i]);
   const previous=structuredClone(s);
   const next=finishNext(s);
   assert.deepEqual(s,previous);
   s=upgradeBoardState(JSON.parse(JSON.stringify(next)));
   assert.equal(s.winner,count-1);
   assert.equal(s.players[order[i]].rank,i+1);
   if(i<count-2){
    assert.equal(s.phase,'roll');
    assert.equal(s.round,2);
    assert.equal(s.turn,order[i+1]);
    assert.equal(s.players[s.turn].rank,null);
    assert.deepEqual(s.dice,[]);
   }
  }
  assert.equal(s.phase,'finished');
  assert.deepEqual(standings(s,true).map(p=>p.id),order);
  assert.deepEqual(standings(s,true).map(p=>p.rank),order.map((_,i)=>i+1));
  assert.deepEqual(s.players.map(p=>p.id),order.map((_,i)=>i));
  assert.equal(s.players[order.at(-1)].horses[0].step,preset==='quick'?4:2);
  assert.deepEqual(legalMoves(s),[]);
  assert.equal(resolveRolls(s).state,s);
  assert.equal(applyMove(s,{horse:0}),s);
  assert.ok(newGame(s.players,preset).players.every(p=>p.rank===null));
 });
}

test('passes skip ranked players across the end of a round, but keep earned bonus turns',()=>{
 let s=newGame(localSeats(4));nearFinish(s);
 s=finishNext(s);
 s=finishNext(s);
 assert.deepEqual(ranks(s),[1,2,null,null]);
 assert.equal(s.turn,2);
 const values=[.2,.4];
 s=resolveRolls(s,()=>values.shift()).state;
 assert.equal(s.turn,3);
 const bonus=passTurn({...s,phase:'pass',dice:[1,6]});
 assert.equal(bonus.turn,3);assert.equal(bonus.round,1);
 s=passTurn({...s,phase:'pass',dice:[2,3]});
 assert.equal(s.turn,2);assert.equal(s.round,2);
 assert.deepEqual(ranks(finishNext(s)),[1,2,3,4]);
});

test('old finished games show the known winner without inventing missing places',()=>{
 for(const count of [2,4]){
  const s=newGame(localSeats(count));
  s.phase='finished';s.winner=1;
  for(const p of s.players)delete p.rank;
  const rows=standings(s,true);
  assert.equal(rows[0].id,1);
  assert.deepEqual(rows.map(p=>p.rank),count===2?[1,2]:[1,undefined,undefined,undefined]);
  assert.ok(s.players.every(p=>p.rank===undefined));
 }
});

test('online racers retain places on reconnect, cannot roll after finishing and start a clean rematch',async()=>{
 const store=new MemoryStore(),service=makeRoomService(store,{rng:()=>0});
 const post=(action,token,body={})=>service({method:'POST',code,token,body:{action,...body}});
 let code;
 const host=await post('create',null,{name:'Red',color:0});
 code=host.room.code;
 const clients=[host];
 for(const color of [1,2,3])clients.push(await post('join',null,{name:'P'+color,color}));
 await post('start',host.token);
 const raw=await store.get(code),old=raw.version++;
 raw.game.turn=2;nearFinish(raw.game);
 assert.ok(await store.update(raw,old));
 let room=raw;
 for(const id of [2,3,0]){
  const token=clients[id].token;
  const roll=await post('roll',token,{version:room.version});
  room=(await post('move',token,{version:roll.room.version,horse:0,rank:4})).room;
  assert.equal(room.game.winner,2);
  assert.equal(room.status,id===0?'finished':'playing');
  for(const client of clients){
   const copy=(await service({code,token:client.token})).room;
   assert.deepEqual(copy.game,room.game);
  }
  if(room.status==='playing'){
   await assert.rejects(post('roll',token,{version:room.version}),{status:403});
   await assert.rejects(post('rematch',host.token),{status:403});
  }
 }
 assert.deepEqual(ranks(room.game),[3,4,1,2]);
 assert.equal(room.game.phase,'finished');
 await assert.rejects(post('roll',host.token,{version:room.version}),{status:409});
 await assert.rejects(post('rematch',clients[2].token),{status:403});
 await post('rematch',host.token);
 const next=(await post('start',host.token)).room;
 assert.equal(next.status,'playing');
 assert.equal(next.game.winner,null);
 assert.equal(next.game.turn,0);
 assert.deepEqual(ranks(next.game),[null,null,null,null]);
});
