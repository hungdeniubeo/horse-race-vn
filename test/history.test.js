import test from 'node:test';
import assert from 'node:assert/strict';
import {historyLines} from '../src/history.js';
import {localSeats} from '../src/view.js';
import {newGame,resolveRolls,applyMove} from '../src/engine.js';
import {kickExample,moveExample} from '../src/kick-demo.js';
test('each horse kicked home counts as one rớt nài for its owner',()=>{
 const {after,before}=kickExample(true);
 assert.equal(before.stats[0].kicks,0);
 assert.equal(after.stats[0].kicks,2);
 assert.equal(after.stats[1].hit,1);assert.equal(after.stats[2].hit,1);
 assert.equal(after.stats[2].low,0);
 assert.match(historyLines(after)[0],/Đá ngựa 1 của .*Đá ngựa 1 của/);
});
test('low entry and advancing out of the pit are distinct from getting kicked',()=>{
 const {after}=moveExample('entry');
 assert.equal(after.stats[0].low,1);assert.equal(after.stats[0].hit,0);
 after.phase='move';after.turn=0;after.dice=[1,1];
 assert.equal(applyMove(after,{horse:0,kind:'home',step:3}).stats[0].low,1);
});
test('insurance records release, kick, dice and move in sequence even in an older game',()=>{
 const s=newGame(localSeats(2));
 delete s.stats;delete s.records;
 Object.assign(s.players[0],{releaseMisses:5,insuranceState:'active'});
 s.players[1].horses[0]={zone:'track',progress:28};
 const {state}=resolveRolls(s,()=>.2);
 assert.equal(state.stats[0].insurance,1);
 assert.equal(state.stats[1].hit,1);
 assert.equal(state.stats[0].rolls,1);
 const moved=applyMove(state,{horse:0,kind:'track',progress:4});
 assert.match(historyLines(moved)[1],/Bảo hiểm.*Đá ngựa/);
 assert.match(historyLines(moved)[0],/2 \+ 2.*tiến 4 ô/);
});
test('trimming recent turns keeps the complete totals',()=>{
 let s=newGame(localSeats(2));
 for(let i=0;i<105;i++){
  s.players[s.turn].insuranceState='done';
  let n=0;s=resolveRolls(s,()=>n++?.4:.2).state;
 }
 assert.equal(s.records.length,100);assert.equal(s.stats[0].blocked+s.stats[1].blocked,105);
});
