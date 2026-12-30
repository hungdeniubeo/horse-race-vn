import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,rollDice,legalMoves,applyMove,passTurn,botMove,upgradeBoardState} from '../src/engine.js';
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
