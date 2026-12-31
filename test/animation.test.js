import test from 'node:test';
import assert from 'node:assert/strict';
import {PACE} from '../src/timing.js';
import {hopTimeline,hopPose,angleDelta} from '../src/hop-motion.js';
import {playMotion} from '../src/animation.js';
import {describeMove} from '../src/motion.js';
import {newGame,legalMoves,applyMove} from '../src/engine.js';
function mockBoard(){
 const calls=[];
 class Element{
  constructor(){this.dataset={};this.style={setProperty(){}};this.className='';this.children=[];this.parent=null;this.classList={toggle:()=>{},add:()=>{}};}
  setAttribute(){}
  append(...items){for(const item of items){item.parent=this;this.children.push(item);}}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}
  animate(frames,options){calls.push({element:this,frames,duration:options.duration});return {finished:Promise.resolve(),cancel(){}};}
 }
 const board=new Element();globalThis.document={createElement:()=>new Element()};return {board,calls};
}
const frame=(p)=>({zone:'track',position:p});
test('animation presents one distinct hop per square and removes the moving ghost',async()=>{
 const {board,calls}=mockBoard(),path=[[8,1],[8,2],[8,3],[8,4],[8,5]].map(frame);
 await playMotion(board,{kind:'track',player:0,horse:0,color:0,from:path[0],to:path.at(-1),path,captures:[]},new AbortController().signal);
 assert.equal(calls.length,1);assert.equal(calls[0].duration,4*PACE.step);
 for(let i=0;i<path.length;i++){const land=calls[0].frames.find(f=>f.offset===i/4);assert.equal(land.left,((path[i].position[1]+.5)/15*100)+'%');assert.equal(land.top,((path[i].position[0]+.5)/15*100)+'%');assert.match(land.transform,/translateY\(0px\)/);}assert.equal(board.children.length,0);
});
test('capture animation performs all hops before impact and returns victim afterward',async()=>{
 const {board,calls}=mockBoard(),s=newGame([{name:'A',color:0},{name:'B',color:2}]);s.phase='move';s.dice=[2,3];s.players[0].horses[0]={zone:'track',progress:26};s.players[1].horses[0]={zone:'track',progress:3};
 const move=legalMoves(s)[0],motion=describeMove(s,move,applyMove(s,move)),controller=new AbortController();
 await playMotion(board,motion,controller.signal);
 assert.deepEqual(calls.map(c=>c.duration),[5*PACE.step,185,310,790,195]);assert.equal(calls[1].element,board);
 assert.equal(calls[3].frames.at(-1).left,((motion.captures[0].to.position[1]+.5)/15*100)+'%');
 assert.equal(board.dataset.lastCaptureId,'local');assert.equal(board.dataset.lastCaptureLanded,'local');assert.equal(board.dataset.lastCaptureSound,'locked');assert.ok(board.children.some(e=>e.className==='capture-home'));
 controller.abort();assert.equal(board.children.length,0);
});

test('continuous hop timeline lands at each real square and arcs up between them',()=>{
 const path=[[8,4],[8,5],[8,6],[9,6],[10,6]].map(frame),timeline=hopTimeline({kind:'track',color:0,path},42);
 assert.equal(timeline.duration,4*PACE.step);assert.equal(timeline.frames.length,65);
 for(let i=0;i<=4;i++){const pose=hopPose(timeline,i/4);assert.ok(Math.abs(pose.lift)<1e-8);assert.ok(Math.abs(pose.tilt)<1e-8);}
 for(let i=0;i<4;i++)assert.ok(hopPose(timeline,(i+.5)/4).lift>12);
});
test('3D facing blends across a corner and settles at the resting yaw',()=>{
 const path=[[8,5],[8,6],[9,6],[10,6]].map(frame),timeline=hopTimeline({kind:'track',color:0,path},45);
 for(const contact of [1/3,2/3]){
  const a=hopPose(timeline,contact-.0001),b=hopPose(timeline,contact+.0001);
  assert.ok(Math.abs(angleDelta(a.yaw,b.yaw))<.01);
 }
 assert.ok(Math.abs(angleDelta(hopPose(timeline,1).yaw,timeline.final))<1e-8);
});

test('rotated clients see the capture impact and retreat at the same transformed square and yard',async()=>{
 const {board,calls}=mockBoard(),s=newGame([{name:'A',color:0},{name:'B',color:2}]);s.phase='move';s.dice=[2,3];s.players[0].horses[0]={zone:'track',progress:26};s.players[1].horses[0]={zone:'track',progress:3};
 const move=legalMoves(s)[0],motion=describeMove(s,move,applyMove(s,move)),controller=new AbortController();
 const pct=n=>((n+.5)/15*100)+'%';
 await playMotion(board,motion,controller.signal,1);
 const [r,c]=motion.to.position,[vr,vc]=motion.captures[0].to.position;
 const impact=board.children.find(el=>el.className==='motion-impact');
 assert.equal(impact.style.left,pct(r));assert.equal(impact.style.top,pct(14-c));
 assert.equal(calls[0].frames.at(-1).left,impact.style.left);assert.equal(calls[0].frames.at(-1).top,impact.style.top);
 assert.equal(calls[3].frames.at(-1).left,pct(vr));assert.equal(calls[3].frames.at(-1).top,pct(14-vc));
 controller.abort();assert.equal(board.children.length,0);
});

test('double capture contacts, audio and returns follow each landing in every perspective',async()=>{
 const {perspectiveTurns,viewPosition}=await import('../src/view.js');
 const {unlockSound}=await import('../src/effects.js');
 const tones=[],param={setValueAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){}};
 globalThis.window={AudioContext:class{
  state='running';currentTime=1;destination={};
  createGain(){return {gain:param,connect(){}};}
  createOscillator(){return {connect(){},start(){},stop(){},frequency:{...param,setValueAtTime(f){tones.push(f);}}};}
 }};
 unlockSound();
 try{
  const s=newGame([0,1,2,3].map(color=>({name:'P'+color,color})));
  s.turn=1;s.phase='move';s.dice=[1,1];
  for(const [id,progress] of [[1,30],[3,3],[0,46]])s.players[id].horses[0]={zone:'track',progress};
  const move=legalMoves(s).find(m=>m.progress===32),motion=describeMove(s,move,applyMove(s,move));
  const pct=n=>((n+.5)/15*100)+'%';
  for(let color=0;color<4;color++){
   const turns=perspectiveTurns(color),{board,calls}=mockBoard(),controller=new AbortController();
   tones.length=0;
   await playMotion(board,motion,controller.signal,turns,{id:42});
   assert.deepEqual(calls.map(c=>c.duration),[PACE.step,185,310,790,195,PACE.step,185,310,790,195]);
   const impacts=board.children.filter(e=>e.className==='motion-impact');
   assert.equal(impacts.length,2);
   for(const [i,victim] of motion.captures.entries()){
    const [r,c]=viewPosition(victim.from.position,turns),[yr,yc]=viewPosition(victim.to.position,turns);
    const hop=calls[5*i].frames.at(-1),retreat=calls[5*i+3].frames.at(-1);
    assert.deepEqual([impacts[i].style.top,impacts[i].style.left],[pct(r),pct(c)]);
    assert.deepEqual([hop.top,hop.left],[pct(r),pct(c)]);
    assert.deepEqual([retreat.top,retreat.left],[pct(yr),pct(yc)]);
   }
   // One hit and one return per leg, in order, with no duplicate playback.
   assert.deepEqual(tones.filter(f=>f===260||f===460),[260,460,260,460]);
   controller.abort();assert.equal(board.children.length,0);
  }
 }finally{delete globalThis.window;}
});

test('aborting a scheduled online kick removes its warning and all pieces without an impact',async()=>{
 const {kickExample}=await import('../src/kick-demo.js');
 const {board,calls}=mockBoard(),controller=new AbortController();
 const job=playMotion(board,kickExample(true).motion,controller.signal,2,{startAt:Date.now()+1100});
 assert.ok(board.children.some(el=>el.className==='kick-warning'));
 controller.abort();await job;
 assert.equal(calls.length,0);assert.equal(board.children.length,0);
 assert.equal(board.dataset.lastCaptureId,undefined);
});

test('release and top-rank animations arrive at their rotated tile and clear on abort',async()=>{
 const {milestoneExample}=await import('../src/kick-demo.js');
 const {viewPosition}=await import('../src/view.js');
 for(const home of [false,true])for(let turns=0;turns<4;turns++){
  const {motion}=milestoneExample(home),{board}=mockBoard(),controller=new AbortController();
  await playMotion(board,motion,controller.signal,turns);
  const effect=board.children.find(e=>e.className==='milestone'),[r,c]=viewPosition(motion.to.position,turns);
  assert.equal(effect.style.left,((c+.5)/15*100)+'%');
  assert.equal(effect.style.top,((r+.5)/15*100)+'%');
  assert.equal(effect.innerHTML.includes('crown'),home);
  controller.abort();assert.equal(board.children.length,0);
 }
});

test('relative paths scale with the current board even after rotation or resizing mid-move',async()=>{
 const {relativeFrames}=await import('../src/animation.js');
 const {flightFrames,flightPlan}=await import('../src/kick-motion.js');
 const {kickExample,milestoneExample}=await import('../src/kick-demo.js');
 const {motion}=kickExample(true);
 for(let turns=0;turns<4;turns++){
  const paths=[motion,milestoneExample(false).motion,milestoneExample(true).motion].map(m=>hopTimeline(m,23,turns).frames);
  for(const victim of motion.captures)paths.push(flightFrames(flightPlan(victim,turns,23,false)));
  for(const frames of paths){
   const keys=relativeFrames(frames),origin=frames[0];
   for(const [i,key] of keys.entries()){
    const [,x,y]=key.transform.match(/^translate\(([^%]+)%,([^%]+)%\)/);
    assert.doesNotMatch(key.transform, /translateY\(-?[1-9][^)]*px\)/);
    for(const [axis,delta] of [['left',x],['top',y]]){
     const size=i<keys.length/2?345:622;
     const px=(parseFloat(origin[axis])+Number(delta)*parseFloat(origin.width)/100)*size/100;
     assert.ok(Math.abs(px-parseFloat(frames[i][axis])*size/100)<1e-6);
    }
   }
  }
 }
});

test('a delayed observer never rushes a capture at double speed',async()=>{
 const {kickExample}=await import('../src/kick-demo.js');
 const {board,calls}=mockBoard(),controller=new AbortController();
 const {motion}=kickExample(false);
 await playMotion(board,motion,controller.signal,0,{startAt:1,now:()=>5000});
 const ideal=hopTimeline(motion).duration;
 assert.ok(calls[0].duration>=ideal*.88&&calls[0].duration<=ideal);
 controller.abort();
});

test('launching onto an occupied start plays the takeoff and capture together from each seat',async()=>{
 const {milestoneExample}=await import('../src/kick-demo.js');
 const {motion,after}=milestoneExample(false,true);
 assert.equal(motion.kind,'release');assert.equal(motion.captures.length,1);
 assert.equal(after.players[1].horses[0].zone,'yard');
 for(let turns=0;turns<4;turns++){
  const {board}=mockBoard(),ctrl=new AbortController();
  await playMotion(board,motion,ctrl.signal,turns);
  const find=cls=>board.children.find(el=>el.className===cls);
  assert.ok(find('launch-pad'));assert.doesNotMatch(find('launch-trail').innerHTML,/NaN|undefined/);
  assert.match(find('motion-impact').innerHTML,/ĐÁ NGAY!/);
  assert.ok(find('capture-home'));ctrl.abort();assert.equal(board.children.length,0);
 }
});
