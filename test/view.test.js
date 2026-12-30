import test from 'node:test';
import assert from 'node:assert/strict';
import {COLORS,TRACK,LANE,SEGMENT_LENGTH,position} from '../src/board.js';
import {DEFAULT_COLOR,perspectiveTurns,viewerColor,viewPosition,viewYard,viewArrow,localSeats,availableColor,upgradeLocalDefault} from '../src/view.js';
import {newGame,rollDice,legalMoves,applyMove} from '../src/engine.js';
import {describeMove,previewMove} from '../src/motion.js';
import {hopTimeline,restYaw,yawForStep,angleDelta} from '../src/hop-motion.js';

test('red is the default for every local player count and online color picker',()=>{
 for(const count of [2,3,4]){
  const seats=localSeats(count),game=newGame(seats);
  assert.equal(seats.length,count);
  assert.equal(seats[0].color,DEFAULT_COLOR);
  assert.equal(seats[0].name,'Bạn');
  assert.equal(seats[0].bot,false);
  assert.equal(game.players[game.turn].color,0);
  assert.equal(new Set(seats.map(p=>p.color)).size,count);
 }
 assert.deepEqual(localSeats(2).map(p=>p.color),[0,2]);
 assert.deepEqual(localSeats(4).map(p=>p.color),[0,1,2,3]);
 assert.equal(availableColor([]),0);
 for(let i=0;i<4;i++)assert.equal(availableColor([i]),(i+2)%4);
 assert.equal(availableColor([0,1,2,3]),-1);
});

test('only untouched old local saves change from yellow to red; in-progress and online colors stay authentic',()=>{
 const old=newGame([1,2,3,0].map((color,i)=>({color,name:i?'Máy '+COLORS[color].name:'Bạn',bot:i!==0})));
 const migrated=upgradeLocalDefault(old);
 assert.deepEqual(migrated.players.map(p=>p.color),[0,1,2,3]);
 assert.equal(migrated.players[3].name,'Máy Xanh lá');
 assert.equal(old.players[0].color,1);
 assert.equal(upgradeLocalDefault(migrated),migrated);
 const started=rollDice(old,()=>0);
 assert.equal(upgradeLocalDefault(started),started);
 assert.equal(viewerColor(started,null),1);
});

test('each client sees their real color bottom right, same launch, lane and upright arrow',()=>{
 const room={players:COLORS.map((_,color)=>({id:'member-'+color,color}))};
 const game=newGame(COLORS.map((_,color)=>({color,name:'P'+color,memberId:'member-'+color,bot:false})));
 for(let color=0;color<4;color++){
  const me={...room,me:'member-'+color};
  const turns=perspectiveTurns(viewerColor(game,me));
  assert.deepEqual(viewYard(color,turns),[9,9]);
  assert.deepEqual(viewPosition(TRACK[color*SEGMENT_LENGTH],turns),TRACK[SEGMENT_LENGTH]);
  assert.deepEqual(LANE[color].map(p=>viewPosition(p,turns)),LANE[1]);
  assert.equal(viewArrow(color,turns),'⬆');
  // Every transformed yard horse still sits on one of its four physical slots.
  for(let i=0;i<4;i++){
   const [r,c]=viewPosition(position(game.players[color],game.players[color].horses[i],i),turns);
   assert.ok([10.5,12.5].includes(r));assert.ok([10.5,12.5].includes(c));
  }
  assert.equal(new Set(TRACK.map(p=>viewPosition(p,turns).join(','))).size,56);
  game.turn=(game.turn+1)%4;
  assert.equal(viewerColor(game,me),color);
 }
 assert.deepEqual(game.players.map(p=>p.color),[0,1,2,3]);
});

test('the destination and all animated hop contacts agree for all client perspectives',()=>{
 const s=newGame([{name:'A',color:0},{name:'B',color:2}]);
 s.phase='move';s.dice=[2,3];s.players[0].horses[0]={zone:'track',progress:26};s.players[1].horses[0]={zone:'track',progress:3};
 const move=legalMoves(s)[0],preview=previewMove(s,move),motion=describeMove(s,move,applyMove(s,move));
 const original=structuredClone(motion);
 for(let color=0;color<4;color++){
  const turns=perspectiveTurns(color),timeline=hopTimeline(motion,44,turns);
  const pct=n=>((n+.5)/15*100)+'%';
  for(let i=0;i<motion.path.length;i++){
   const [r,c]=viewPosition(motion.path[i].position,turns),land=timeline.frames.find(f=>f.offset===i/timeline.segments);
   assert.equal(land.left,pct(c));assert.equal(land.top,pct(r));
  }
  const [r,c]=viewPosition(preview.to.position,turns);
  assert.equal(timeline.frames.at(-1).left,pct(c));assert.equal(timeline.frames.at(-1).top,pct(r));
  const direction=yawForStep(viewPosition(motion.path[0].position,turns),viewPosition(motion.path[1].position,turns));
  assert.ok(Math.abs(angleDelta(timeline.directions[0],direction))<1e-9);
  assert.equal(timeline.final,restYaw(motion.to,motion.color,turns));
 }
 assert.deepEqual(motion,original);
});

test('turn card uses the full player name and compact style for lengthy names',async()=>{
 const {turnTitle}=await import('../src/view.js');
 assert.equal(turnTitle('Bạn').title,'Tới lượt bạn');
 assert.equal(turnTitle('Nguyen Van A').title,'Tới lượt Nguyen Van A');
 const name='Nguyễn Thị Minh Anh Phương';
 assert.deepEqual(turnTitle(name),{title:'Tới lượt '+name,size:'long'});
 assert.equal(turnTitle(name,true).title,name+' thắng!');
});
