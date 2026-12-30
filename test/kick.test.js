import test from 'node:test';
import assert from 'node:assert/strict';
import {kickExample} from '../src/kick-demo.js';
import {flightFrames,flightPlan,flightPose,flightRibbon} from '../src/kick-motion.js';
import {TRACK,position} from '../src/board.js';
import {hopTimeline,hopPose,restYaw} from '../src/hop-motion.js';
import {viewPosition} from '../src/view.js';

test('repeatable demo uses real short and long double choices on a disposable game',()=>{
 const a=kickExample(false),b=kickExample(true);
 assert.deepEqual(a.before,b.before);
 assert.deepEqual(a.motion.captures.map(p=>p.player),[2]);
 assert.deepEqual(b.motion.captures.map(p=>p.player),[2,1]);
 assert.equal(a.after.players[1].horses[0].zone,'track');
 assert.equal(b.after.players[1].horses[0].zone,'yard');
 assert.equal(b.after.players[0].horses[0].progress,48);
 assert.equal(b.after.turn,0);
});
test('contact hold, spin and height distinguish the second kick from the first',()=>{
 const {motion}=kickExample(true),piece=motion.captures[0];
 const normal=flightPlan(piece,1,44,false),combo=flightPlan(piece,1,44,true);
 const held=flightPose(normal,.04);assert.ok(held.scale<1);
 assert.deepEqual({...held,scale:1},flightPose(normal,0));
 assert.ok(combo.height>normal.height);
 assert.ok(Math.abs(combo.turn)>Math.abs(normal.turn)+6);
 assert.ok(flightPose(combo,.51).lift>44);
 assert.ok(!/NaN|undefined/.test(flightRibbon(combo)));
 const path=motion.path.slice(0,3);
 const walk=hopTimeline({...motion,path},44,1),strike=hopTimeline({...motion,path},44,1,true);
 assert.deepEqual(hopPose(walk,.25),hopPose(strike,.25));
 assert.ok(hopPose(strike,.75).lift>hopPose(walk,.75).lift);
 assert.deepEqual(hopPose(walk,1),hopPose(strike,1));
});
test('all board edges, slots and views stay in bounds and finish at the exact yard yaw',()=>{
 for(let turns=0;turns<4;turns++)for(let i=0;i<TRACK.length;i++)for(let color=0;color<4;color++){
  const piece={color,from:{zone:'track',position:TRACK[i]},to:{zone:'yard',position:position({color},{zone:'yard'},i%4)}};
  const plan=flightPlan(piece,turns,22,i%2===0),frames=flightFrames(plan);
  const [r,c]=viewPosition(piece.to.position,turns);
  assert.equal(frames.at(-1).left,((c+.5)/15*100)+'%');
  assert.equal(frames.at(-1).top,((r+.5)/15*100)+'%');
  assert.equal(flightPose(plan,1).yaw,restYaw(piece.to,color,turns));
  for(const {offset} of frames){
   const p=flightPose(plan,offset);
   assert.ok(p.x>=0&&p.x<=14&&p.y>=-.061&&p.y<=14);
   assert.ok(Number.isFinite(p.tilt)&&p.lift>=0);
  }
 }
});

test('the last stationary frame of a kick matches the exact end of its contact hold',()=>{
 const {motion}=kickExample(false);
 for(let turns=0;turns<4;turns++){
  const plan=flightPlan(motion.captures[0],turns,44,false);
  const frames=flightFrames(plan),hold=frames.find(f=>f.offset===.065);
  assert.equal(hold.left,frames[0].left);
  assert.equal(hold.top,frames[0].top);
  assert.ok(frames.some(f=>f.offset>.065&&f.left!==hold.left));
 }
});
