import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,legalMoves} from '../src/engine.js';
import {localSeats,viewPosition} from '../src/view.js';
import {kickExample,milestoneExample} from '../src/kick-demo.js';
import {previewGroups,previewRoute,routeGeometry,arrowPlacement,approachAngle} from '../src/move-preview.js';

test('hovering a double shows both stops, inspecting the short kick ends at the first victim',()=>{
 const {before,motion}=kickExample(true),groups=previewGroups(before,legalMoves(before));
 const full=previewRoute(groups,0),short=previewRoute(groups,0,46);
 assert.deepEqual(full.path,motion.path);
 assert.deepEqual(short.path,motion.path.slice(0,3));
 assert.equal(previewRoute(groups,null),null);
 assert.equal(previewRoute(groups,0,47),null);
 for(let turns=0;turns<4;turns++){
  const {line,dots}=routeGeometry(full,groups,turns);
  assert.equal(line.split('M').length-1,4);
  assert.deepEqual(dots.map(d=>[d.y/100-.5,d.x/100-.5]),[1,3].map(i=>viewPosition(motion.path[i].position,turns)));
  assert.equal(routeGeometry(short,groups,turns).dots.length,1);
 }
});

test('the longer lane route is shown even if the shorter die came first',()=>{
 const {before}=milestoneExample(true);
 before.dice=[2,5];
 const groups=previewGroups(before,legalMoves(before));
 const full=previewRoute(groups,0);
 assert.equal(full.path.length,6);
 assert.equal(previewRoute(groups,0,2).path.length,3);
 const {dots}=routeGeometry(full,groups,1);
 assert.equal(dots.length,3);
 assert.ok(dots.every(d=>d.zone==='home'));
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
  assert.equal(routeGeometry(route,groups,1).dots.length,0);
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
   assert.doesNotMatch(routeGeometry(route,groups,turns).line,/NaN|Infinity/);
  }
 }
});

test('the three chevrons follow the last hop past a corner in every perspective',()=>{
 const state=newGame(localSeats());
 state.phase='move';state.dice=[1,2];state.players[0].horses[0]={zone:'track',progress:5};
 const groups=previewGroups(state,legalMoves(state)),route=previewRoute(groups,0);
 assert.deepEqual([0,1,2,3].map(turns=>approachAngle(route,turns)),[90,0,-90,180]);
 for(let turns=0;turns<4;turns++){
  const {dots}=routeGeometry(route,groups,turns);
  assert.equal(dots.length,1);
  assert.deepEqual([dots[0].y/100-.5,dots[0].x/100-.5],viewPosition(route.path[1].position,turns));
 }
});

test('a focused long roll keeps the trail intact when the short target is dimmed',()=>{
 const state=newGame(localSeats());
 state.phase='move';state.dice=[3,3];state.players[0].horses[0]={zone:'track',progress:1};
 const groups=previewGroups(state,legalMoves(state)),route=previewRoute(groups,0,7);
 const both=routeGeometry(route,groups,1),long=routeGeometry(route,groups,1,7);
 assert.equal(long.dots.length,both.dots.length+1);
 assert.equal(long.line.split('M').length,both.line.split('M').length+1);
});
