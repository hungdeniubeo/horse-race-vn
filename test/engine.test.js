import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,rollDice,legalMoves,applyMove,passTurn,botMove,upgradeBoardState,resolveRolls} from '../src/engine.js';
import {TRACK,LANE,globalSquare,rotate,GATE_PROGRESS} from '../src/board.js';
const seats=[{name:'A',color:0},{name:'B',color:2}];
const rolled=(s,dice)=>{s.phase='move';s.dice=dice;return s;};
test('board has 52 unique track and 24 unique lane squares',()=>{assert.equal(new Set(TRACK.map(String)).size,52);assert.equal(new Set(LANE.flat().map(String)).size,24);assert.equal(LANE.flat().filter(p=>TRACK.some(q=>String(p)===String(q))).length,0);});
test('no release with 2 and 3, pass turn',()=>{let s=newGame(seats);let values=[.2,.4];s=rollDice(s,()=>values.shift());assert.equal(s.phase,'pass');assert.equal(passTurn(s).turn,1);});
test('double permits release and extra turn',()=>{let s=rolled(newGame(seats),[2,2]);assert.equal(legalMoves(s).length,4);s=applyMove(s,legalMoves(s)[0]);assert.deepEqual(s.players[0].horses[0],{zone:'track',progress:0});assert.equal(s.turn,0);});
test('block passing, allow capture exactly at destination',()=>{let s=rolled(newGame(seats),[2,3]);s.players[0].horses[0]={zone:'track',progress:24};s.players[1].horses[0]={zone:'track',progress:1};assert.equal(legalMoves(s).length,0);s.players[1].horses[0].progress=3;let m=legalMoves(s)[0];assert.equal(m.capture.length,1);s=applyMove(s,m);assert.equal(s.players[1].horses[0].zone,'yard');assert.equal(s.turn,1);});
test('must land at gate and climb sequentially',()=>{let s=rolled(newGame(seats),[2,3]);s.players[0].horses[0]={zone:'track',progress:47};assert.equal(legalMoves(s).length,0);s.players[0].horses[0].progress=46;assert.equal(legalMoves(s)[0].progress,51);s.players[0].horses[0].progress=51;s.dice=[1,4];assert.equal(legalMoves(s)[0].step,1);});
test('winning positions finish the game',()=>{let s=rolled(newGame(seats,'quick'),[5]);s.players[0].horses=[{zone:'home',step:6},{zone:'home',step:4}];s=applyMove(s,legalMoves(s)[0]);assert.equal(s.winner,0);assert.equal(s.phase,'finished');});
test('bots choose legal moves',()=>{let s=rolled(newGame(seats),[1,6]);for(const level of ['easy','medium','hard']){const chosen=botMove(s,level);assert.ok(legalMoves(s).some(m=>m.horse===chosen.horse));}});
test('no legal move on a double still grants extra roll',()=>{let s=newGame(seats);s.players[0].horses=[1,2,3,4].map(step=>({zone:'home',step}));s=rollDice(s,()=>.99);assert.equal(s.phase,'pass');assert.deepEqual(s.dice,[6,6]);s=passTurn(s);assert.equal(s.turn,0);assert.equal(s.phase,'roll');assert.deepEqual(s.dice,[]);});
test('no legal move on 1–6 still grants extra roll',()=>{let s=newGame(seats);s.players[0].horses=[2,3,4,6].map(step=>({zone:'home',step}));let values=[0,.99];s=rollDice(s,()=>values.shift());assert.equal(s.phase,'pass');assert.deepEqual(s.dice,[1,6]);s=passTurn(s);assert.equal(s.turn,0);assert.equal(s.phase,'roll');});
test('quick mode grants extra roll with no valid move on 1',()=>{let s=newGame(seats,'quick');s.players[0].horses=[4,5].map(step=>({zone:'home',step}));s=rollDice(s,()=>0);assert.equal(s.phase,'pass');assert.equal(passTurn(s).turn,0);});

test('outer corner starts and preceding entry gates are correctly rotated for all teams',()=>{
 for(let c=0;c<4;c++){
  assert.deepEqual(TRACK[globalSquare(c,0)],rotate([8,0],c));
  assert.deepEqual(TRACK[globalSquare(c,GATE_PROGRESS)],rotate([7,0],c));
  assert.deepEqual(LANE[c][0],rotate([7,1],c));
  assert.deepEqual(TRACK[globalSquare(c,1)],rotate([8,1],c));
 }
});
test('legacy progress upgrade retains the physical square and the entry gate',()=>{
 const old=newGame(seats);old.rules.gateProgress=50;
 old.players[0].horses[0]={zone:'track',progress:0};
 old.players[1].horses[0]={zone:'track',progress:50};
 const next=upgradeBoardState(old);
 assert.equal(next.rules.gateProgress,51);assert.equal(next.players[0].horses[0].progress,1);
 assert.equal(next.players[1].horses[0].progress,51);
 assert.equal(old.rules.gateProgress,50);assert.strictEqual(upgradeBoardState(next),next);
});

const diceRng=(...faces)=>{let i=0;return ()=>{assert.ok(i<faces.length,'Unexpected extra roll');return (faces[i++]-1)/6+.01;};};
test('no move on ordinary roll automatically advances without a pass command',()=>{
 const r=resolveRolls(newGame(seats),diceRng(2,3));
 assert.equal(r.state.turn,1);assert.equal(r.state.phase,'roll');
 assert.equal(r.rolls.length,1);assert.equal(r.rolls[0].outcome,'advance');assert.deepEqual(r.state.lastRoll.dice,[2,3]);
 assert.equal(r.state.players[0].releaseMisses,1);
});
test('no moves on qualifying results automatically rerolls until a normal no-move roll',()=>{
 const s=newGame(seats);s.players[0].horses=[1,2,3,4].map(step=>({zone:'home',step}));
 const r=resolveRolls(s,diceRng(1,1,1,6,2,4));
 assert.deepEqual(r.rolls.map(x=>x.outcome),['reroll','reroll','advance']);
 assert.ok(r.rolls.every(x=>x.player===0));
 assert.equal(r.state.turn,1);assert.equal(r.state.phase,'roll');
});
test('auto reroll stops immediately when a legal move is found',()=>{
 const s=newGame(seats);s.players[0].horses=[1,2,3,4].map(step=>({zone:'home',step}));
 const r=resolveRolls(s,diceRng(1,1,5,5));
 assert.deepEqual(r.rolls.map(x=>x.outcome),['reroll','move']);
 assert.equal(r.state.turn,0);assert.equal(r.state.phase,'move');assert.equal(legalMoves(r.state)[0].step,5);
});
test('sixth personal roll after five failed release conditions guarantees release and a fresh roll',()=>{
 let s=newGame(seats);
 for(let i=0;i<5;i++){
  s=resolveRolls(s,diceRng(2,3)).state;assert.equal(s.players[0].releaseMisses,i+1);
  s=resolveRolls(s,diceRng(2,4)).state;assert.equal(s.turn,0);
 }
 const result=resolveRolls(s,diceRng(2,5));s=result.state;
 assert.equal(result.rolls[0].mercy,true);assert.deepEqual(s.dice,[2,2]);assert.equal(s.mercyRelease,true);
 assert.ok(legalMoves(s).every(m=>m.kind==='release'));assert.equal(s.players[0].releaseMisses,5);
 s=applyMove(s,legalMoves(s)[1]);assert.equal(s.players[0].horses[1].zone,'track');assert.equal(s.players[0].releaseMisses,0);
 assert.equal(s.turn,0);assert.equal(s.phase,'roll');assert.equal(s.mercyRelease,false);
});
test('mercy prioritizes release even if an already deployed horse could move',()=>{
 const s=newGame(seats);s.players[0].releaseMisses=5;s.players[0].horses[0]={zone:'track',progress:10};
 const r=resolveRolls(s,diceRng(4,3));
 assert.ok(r.state.mercyRelease);assert.ok(legalMoves(r.state).every(m=>m.kind==='release'));
});
test('mercy never applies with empty yard, and resets when natural release condition occurs',()=>{
 const s=newGame(seats);s.players[0].releaseMisses=5;s.players[0].horses=[1,2,3,4].map(step=>({zone:'home',step}));
 const r=resolveRolls(s,diceRng(2,3));assert.equal(r.rolls[0].mercy,false);assert.equal(r.state.players[0].releaseMisses,0);
 const t=newGame(seats);t.players[0].releaseMisses=3;
 const q=resolveRolls(t,diceRng(1,6));assert.equal(q.state.players[0].releaseMisses,0);assert.equal(q.state.mercyRelease,false);
});
test('mercy entitlement waits if the starting cell is occupied by own horse',()=>{
 const s=newGame(seats);s.players[0].releaseMisses=5;s.players[0].horses[0]={zone:'track',progress:0};
 let r=resolveRolls(s,diceRng(2,3));assert.equal(r.state.mercyRelease,false);assert.equal(r.state.players[0].releaseMisses,5);
 r.state.players[0].horses[0].progress=10;r.state.phase='roll';r.state.dice=[];
 r=resolveRolls(r.state,diceRng(2,3));assert.equal(r.state.mercyRelease,true);
});
test('quick mode sixth failed roll is guaranteed one or six',()=>{
 const s=newGame(seats,'quick');s.players[0].releaseMisses=5;
 const r=resolveRolls(s,diceRng(3));assert.equal(r.state.dice[0],1);assert.equal(r.state.mercyRelease,true);
});
test('pathological reroll sequence is bounded and resumes automatically',()=>{
 const s=newGame(seats);s.players[0].horses=[1,2,3,4].map(step=>({zone:'home',step}));
 let r=resolveRolls(s,()=>0,.4,2);assert.equal(r.rolls.length,2);assert.equal(r.state.phase,'pass');
 r=resolveRolls(r.state,diceRng(2,3));assert.equal(r.state.turn,1);assert.equal(r.state.phase,'roll');
});
