import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,legalMoves} from '../src/engine.js';
import {localSeats,viewPosition} from '../src/view.js';
import {kickExample,milestoneExample} from '../src/kick-demo.js';
import {previewGroups,previewRoute,routeDots,arrowPlacement,approachAngle} from '../src/move-preview.js';

test('hovering a double shows both stops, inspecting the short kick ends at the first victim',()=>{
 const {before,motion}=kickExample(true),groups=previewGroups(before,legalMoves(before));
 const full=previewRoute(groups,0),short=previewRoute(groups,0,46);
 assert.deepEqual(full.path,motion.path);
 assert.deepEqual(short.path,motion.path.slice(0,3));
 assert.equal(previewRoute(groups,null),null);
 assert.equal(previewRoute(groups,0,47),null);
 for(let turns=0;turns<4;turns++){
  const dots=routeDots(full,groups,turns);
  assert.deepEqual(dots.map(d=>[d.y/100-.5,d.x/100-.5]),[1,3].map(i=>viewPosition(motion.path[i].position,turns)));
  assert.equal(routeDots(short,groups,turns).length,1);
 }
});

test('the longer entry preview includes the approach and shares its gate with the short stop',()=>{
 const {before}=milestoneExample(true);
 before.players[0].horses[0]={zone:'track',progress:before.rules.gateProgress-3};
 before.dice=[2,3];
 const groups=previewGroups(before,legalMoves(before));
 const full=previewRoute(groups,0);
 assert.equal(full.path.length,6);
 assert.deepEqual(previewRoute(groups,0,2),full);
 assert.deepEqual(previewRoute(groups,0,before.rules.gateProgress).path,full.path.slice(0,4));
 assert.deepEqual(routeDots(full,groups,1).map(d=>d.zone),['track','track','home']);
});
test('one shared launch marker retains all four possible origins without guessing',()=>{
 const {before}=milestoneExample(false,true),groups=previewGroups(before,legalMoves(before));
 assert.equal(groups.length,1);
 assert.equal(groups[0].options.length,4);
 assert.equal(previewRoute(groups,null),null);
 for(let i=0;i<4;i++){
  const route=previewRoute(groups,i,0);
  assert.equal(route.horse,i);
  assert.equal(route.kind,'release');
  assert.equal(routeDots(route,groups,1).length,0);
  const [r,c]=viewPosition(route.from.position,1);
  const arrow=arrowPlacement(before,route,1);
  if(r>11)assert.notEqual(arrow.col,c);
 }
});

test('single legal path is automatic and chevrons stay on the board in every view',()=>{
 const state=newGame(localSeats(),'quick');
 state.dice=[2];state.phase='move';
 for(let progress=0;progress<=53;progress++){
  state.players[0].horses[0]={zone:'track',progress};
  const groups=previewGroups(state,legalMoves(state)),route=previewRoute(groups,null);
  assert.equal(route.path.length,3);
  for(let turns=0;turns<4;turns++){
   const {row,col}=arrowPlacement(state,route,turns);
   assert.ok(row>=-.1&&row<=14&&col>=0&&col<=14);
   const [r,c]=viewPosition(route.path[1].position,turns);
   assert.deepEqual(routeDots(route,groups,turns),[{x:(c+.5)*100,y:(r+.5)*100,radius:13,zone:'track'}]);
  }
 }
});

test('the target follows the last hop and both intermediate squares have dots',()=>{
 const state=newGame(localSeats());
 state.phase='move';state.dice=[1,2];state.players[0].horses[0]={zone:'track',progress:5};
 const groups=previewGroups(state,legalMoves(state)),route=previewRoute(groups,0);
 assert.deepEqual([0,1,2,3].map(turns=>approachAngle(route,turns)),[90,0,-90,180]);
 for(let turns=0;turns<4;turns++){
  const dots=routeDots(route,groups,turns);
  assert.deepEqual(dots.map(d=>[d.y/100-.5,d.x/100-.5]),route.path.slice(1,-1).map(f=>viewPosition(f.position,turns)));
 }
});

test('a focused long roll keeps the trail intact when the short target is dimmed',()=>{
 const state=newGame(localSeats());
 state.phase='move';state.dice=[3,3];state.players[0].horses[0]={zone:'track',progress:1};
 const groups=previewGroups(state,legalMoves(state)),route=previewRoute(groups,0,7);
 const both=routeDots(route,groups,1),long=routeDots(route,groups,1,7);
 assert.deepEqual(long,both);
 assert.deepEqual(long.map(d=>[d.y/100-.5,d.x/100-.5]),[1,2,4,5].map(i=>viewPosition(route.path[i].position,1)));
});

test('turn panel never picks between multiple moves or allows a non-double climb',async()=>{
 const {homeShortcut}=await import('../src/move-preview.js');
 const s=newGame(localSeats());s.phase='move';
 s.players[0].horses=[2,4,5,6].map(step=>({zone:'home',step}));
 s.dice=[1,6];assert.equal(homeShortcut(s,legalMoves(s)),null);
 s.dice=[6,6];assert.equal(homeShortcut(s,legalMoves(s)).label,'Lên bậc 3');
 s.players[0].horses[1]={zone:'yard'};
 assert.ok(legalMoves(s).length>1);
 assert.equal(homeShortcut(s,legalMoves(s)),null);
});
