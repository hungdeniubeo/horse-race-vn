import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyMove,legalMoves} from '../src/engine.js';
import {position,TRACK,globalSquare} from '../src/board.js';
import {previewMove,describeMove,motionOverrides,pieceKey} from '../src/motion.js';
const players=[{name:'A',color:3},{name:'B',color:0}];
function moving(preset='vietnam'){const s=newGame(players,preset);s.phase='move';return s;}
test('each track hop follows consecutive real board squares including wraparound',()=>{
 const s=moving();s.dice=[2,4];s.players[0].horses[0]={zone:'track',progress:11};
 const move=legalMoves(s).find(m=>m.horse===0);const after=applyMove(s,move),m=describeMove(s,move,after);
 assert.equal(m.path.length,7);
 assert.deepEqual(m.path.map(f=>f.position),Array.from({length:7},(_,i)=>TRACK[globalSquare(3,11+i)]));
 assert.deepEqual(m.to.position,position(after.players[0],after.players[0].horses[0],0));
});
test('release is one launch directly from actual yard slot to its start square',()=>{
 const s=moving();s.dice=[1,6];const move=legalMoves(s).find(m=>m.horse===2),after=applyMove(s,move),m=describeMove(s,move,after);
 assert.equal(m.kind,'release');assert.equal(m.path.length,2);assert.equal(m.from.zone,'yard');assert.equal(m.to.zone,'track');
 assert.deepEqual(m.from.position,position(s.players[0],s.players[0].horses[2],2));assert.deepEqual(m.to.position,TRACK[globalSquare(3,0)]);
});
test('entry crosses every remaining square, the gate and both ranks in order',()=>{
 const s=moving();s.dice=[2,3];const gate=s.rules.gateProgress;
 s.players[0].horses[0]={zone:'track',progress:gate-3};
 const move=legalMoves(s).find(m=>m.kind==='home'),after=applyMove(s,move),m=describeMove(s,move,after);
 assert.deepEqual(m.path.map(f=>f.zone),['track','track','track','track','home','home']);
 assert.deepEqual(m.path.slice(0,4).map(f=>f.position),[3,2,1,0].map(n=>TRACK[globalSquare(3,gate-n)]));
 assert.deepEqual(m.path[4].position,position(s.players[0],{zone:'home',step:1},0));
 assert.deepEqual(m.to.position,position(after.players[0],after.players[0].horses[0],0));
 assert.deepEqual(previewMove(s,move).path,m.path);
});
test('capture returns victim to their own correct yard slot; queue preserves first origin',()=>{
 const s=moving();s.turn=1;s.dice=[2,3];s.players[1].horses[0]={zone:'track',progress:37};s.players[0].horses[2]={zone:'track',progress:0};
 const move=legalMoves(s).find(m=>m.horse===0),after=applyMove(s,move),m=describeMove(s,move,after);
 assert.equal(m.captures.length,1);const victim=m.captures[0];assert.deepEqual(victim.from.position,m.to.position);assert.deepEqual(victim.to.position,position(after.players[0],after.players[0].horses[2],2));assert.equal(victim.to.zone,'yard');
 const q=motionOverrides([{type:'move',motion:m},{type:'move',motion:{...m,from:m.to,captures:[]}}]);
 assert.deepEqual(q.get(pieceKey(m.player,m.horse)),m.from);assert.deepEqual(q.get(pieceKey(victim.player,victim.horse)),victim.from);
});

test('destination preview matches actual movement, including captures, without changing state',()=>{
 const s=newGame([{name:'A',color:0},{name:'B',color:2}]);
 s.phase='move';s.dice=[2,3];s.players[0].horses[0]={zone:'track',progress:26};s.players[1].horses[0]={zone:'track',progress:3};
 const move=legalMoves(s)[0],snapshot=structuredClone(s),preview=previewMove(s,move);
 assert.deepEqual(s,snapshot);const actual=describeMove(s,move,applyMove(s,move));
 assert.deepEqual(preview.path,actual.path);assert.deepEqual(preview.to,actual.to);assert.equal(preview.path.length,6);
});

test('preview and actual hop must land on the inner corner instead of cutting diagonally',()=>{
 const s=newGame([{name:'A',color:0},{name:'B',color:2}]);s.phase='move';s.dice=[1,2];s.players[0].horses[0]={zone:'track',progress:5};
 const move=legalMoves(s)[0],preview=previewMove(s,move);
 assert.deepEqual(preview.path.map(f=>f.position),[[8,5],[8,6],[9,6],[10,6]]);
 assert.deepEqual(describeMove(s,move,applyMove(s,move)).path,preview.path);
});
