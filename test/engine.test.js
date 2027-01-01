import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,rollDice,legalMoves,applyMove,passTurn,botMove,upgradeBoardState,resolveRolls} from '../src/engine.js';
import {TRACK,LANE,globalSquare,rotate,GATE_PROGRESS,SEGMENT_LENGTH} from '../src/board.js';
const seats=[{name:'A',color:0},{name:'B',color:2}];
const rolled=(s,dice)=>{s.phase='move';s.dice=dice;return s;};
test('board has 56 unique track and 24 unique lane squares',()=>{assert.equal(new Set(TRACK.map(String)).size,56);assert.equal(new Set(LANE.flat().map(String)).size,24);assert.equal(LANE.flat().filter(p=>TRACK.some(q=>String(p)===String(q))).length,0);});
test('no release with 2 and 3, pass turn',()=>{let s=newGame(seats);let values=[.2,.4];s=rollDice(s,()=>values.shift());assert.equal(s.phase,'pass');assert.equal(passTurn(s).turn,1);});
test('double permits release and extra turn',()=>{let s=rolled(newGame(seats),[2,2]);assert.equal(legalMoves(s).length,4);s=applyMove(s,legalMoves(s)[0]);assert.deepEqual(s.players[0].horses[0],{zone:'track',progress:0});assert.equal(s.turn,0);});
test('block passing, allow capture exactly at destination',()=>{let s=rolled(newGame(seats),[2,3]);s.players[0].horses[0]={zone:'track',progress:26};s.players[1].horses[0]={zone:'track',progress:1};assert.equal(legalMoves(s).length,0);s.players[1].horses[0].progress=3;let m=legalMoves(s)[0];assert.equal(m.capture.length,1);s=applyMove(s,m);assert.equal(s.players[1].horses[0].zone,'yard');assert.equal(s.turn,1);});
test('three squares before the gate, a five must enter step two',()=>{
 const s=rolled(newGame(seats),[2,3]);
 s.players[0].horses[0]={zone:'track',progress:GATE_PROGRESS-3};
 assert.deepEqual(legalMoves(s).map(m=>m.progress??m.step),[2]);
 assert.equal(applyMove(s,{horse:0,kind:'track',progress:GATE_PROGRESS}),s);
 assert.deepEqual(applyMove(s,{horse:0,kind:'home',step:2}).players[0].horses[0],{zone:'home',step:2});
 assert.equal(applyMove(s,{horse:0,kind:'home',step:3}),s);
});
test('quick mode still stops at the gate and uses the single higher face',()=>{
 const s=rolled(newGame(seats,'quick'),[4]),horses=s.players[0].horses;
 horses[0]={zone:'track',progress:GATE_PROGRESS-3};
 assert.deepEqual(legalMoves(s),[]);
 horses[0].progress=GATE_PROGRESS;
 assert.equal(legalMoves(s)[0].step,4);
 horses[0]={zone:'home',step:2};
 assert.equal(legalMoves(s)[0].step,4);
});
test('winning positions finish the game',()=>{let s=rolled(newGame(seats,'quick'),[5]);s.players[0].horses=[{zone:'home',step:6},{zone:'home',step:4}];s=applyMove(s,legalMoves(s)[0]);assert.equal(s.winner,0);assert.equal(s.phase,'finished');});
test('bots choose legal moves',()=>{let s=rolled(newGame(seats),[1,6]);for(const level of ['easy','medium','hard']){const chosen=botMove(s,level);assert.ok(legalMoves(s).some(m=>m.horse===chosen.horse));}});
// A forced horse blocked by its teammate cannot move, even on doubles.
function blockedGame(){
 const s=newGame(seats);
 s.forcedHorse=0;
 s.players[0].horses[0]={zone:'track',progress:0};
 s.players[0].horses[1]={zone:'track',progress:1};
 return s;
}
test('no legal move on a double still grants extra roll',()=>{let s=blockedGame();s=rollDice(s,()=>.99);assert.equal(s.phase,'pass');assert.deepEqual(s.dice,[6,6]);s=passTurn(s);assert.equal(s.turn,0);assert.equal(s.phase,'roll');assert.deepEqual(s.dice,[]);});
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
 assert.equal(next.rules.gateProgress,55);assert.equal(next.players[0].horses[0].progress,1);
 assert.equal(next.players[1].horses[0].progress,55);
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
 const s=blockedGame();
 const r=resolveRolls(s,diceRng(1,1,1,6,2,3));
 assert.deepEqual(r.rolls.map(x=>x.outcome),['reroll','reroll','advance']);
 assert.ok(r.rolls.every(x=>x.player===0));
 assert.equal(r.state.turn,1);assert.equal(r.state.phase,'roll');
});
test('auto reroll stops immediately when a legal move is found',()=>{
 const s=newGame(seats);s.players[0].horses=[1,2,3,4].map(step=>({zone:'home',step}));
 const r=resolveRolls(s,diceRng(1,6,5,5));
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
 assert.deepEqual(result.events.map(e=>e.motion?.kind||e.type),['release','roll','track']);
 assert.deepEqual(result.rolls.map(r=>r.dice),[[2,5]]);
 assert.equal(s.players[0].horses[0].progress,7);
 assert.equal(s.players[0].releaseMisses,0);assert.equal(s.players[0].insuranceState,'done');
 assert.equal(s.players[1].releaseMisses,5);
 assert.equal(s.turn,1);assert.equal(s.phase,'roll');assert.equal(s.forcedHorse,undefined);
});
function insuredGame(){
 const s=newGame(seats);
 Object.assign(s.players[0],{insuranceState:'active',releaseMisses:5});
 return s;
}
test('insurance moves only the new horse and locks the choice until one double destination is selected',()=>{
 const s=insuredGame();s.players[0].horses[0]={zone:'home',step:2};
 const r=resolveRolls(s,diceRng(2,2));
 assert.equal(r.state.forcedHorse,1);
 assert.deepEqual(legalMoves(r.state).map(m=>[m.horse,m.progress]),[[1,4],[1,2]]);
 assert.equal(applyMove(r.state,{horse:0,kind:'home',step:3}),r.state);
 assert.equal(applyMove(r.state,{horse:2,kind:'release',progress:0}),r.state);
 for(const m of legalMoves(r.state)){
  const next=applyMove(r.state,m);assert.equal(next.turn,0);assert.equal(next.forcedHorse,undefined);
  assert.equal(next.players[0].horses[1].progress,m.progress);
 }
});
test('kick on launch survives a blocked move and does not grant an unearned reroll',()=>{
 const s=insuredGame();
 s.players[1].horses[0]={zone:'track',progress:28};
 s.players[1].horses[1]={zone:'track',progress:29};
 const original=structuredClone(s);
 const r=resolveRolls(s,diceRng(2,3));
 assert.deepEqual(s,original);
 assert.deepEqual(r.events.map(e=>e.type),['move','roll']);
 assert.equal(r.events[0].motion.captures[0].horse,0);
 assert.equal(r.state.players[1].horses[0].zone,'yard');
 assert.equal(r.state.players[0].horses[0].progress,0);
 assert.equal(r.state.turn,1);assert.equal(r.state.forcedHorse,undefined);
 assert.equal(r.state.players[0].insuranceState,'done');
});
test('a blocked bonus repeats the dice only, even across a bounded batch',()=>{
 const s=insuredGame();s.players[1].horses[0]={zone:'track',progress:29};
 const first=resolveRolls(s,diceRng(1,6),.5,1);
 assert.equal(first.state.phase,'pass');assert.equal(first.state.forcedHorse,0);
 const r=resolveRolls(first.state,diceRng(2,2,1,1));
 assert.deepEqual(r.events.map(e=>e.type),['roll','roll','move']);
 assert.equal(r.state.players[0].horses[0].progress,1);
 assert.equal(r.state.players[1].horses[0].zone,'yard');
 assert.equal(r.state.turn,0);assert.equal(r.state.forcedHorse,undefined);
});
test('1 and 6 moves the insured horse seven squares then allows a normal new roll',()=>{
 const r=resolveRolls(insuredGame(),diceRng(1,6));
 assert.equal(r.state.turn,0);assert.equal(r.state.forcedHorse,undefined);
 assert.equal(r.state.players[0].horses[0].progress,7);
 const q=resolveRolls(r.state,diceRng(2,2));
 assert.ok(legalMoves(q.state).some(m=>m.kind==='release'));
});
test('natural launches preserve saved progress even when the yard becomes empty',()=>{
 let s=newGame(seats);
 Object.assign(s.players[0],{insuranceState:'active',releaseMisses:3});
 s.players[0].horses=[{zone:'yard'},...[4,5,6].map(step=>({zone:'home',step}))];
 s=resolveRolls(s,diceRng(1,6)).state;
 s=applyMove(s,{horse:0});
 assert.equal(s.players[0].releaseMisses,3);
 assert.equal(s.players[0].insuranceState,'active');
 s=resolveRolls(s,diceRng(2,3)).state;
 assert.equal(s.players[0].releaseMisses,3);
 assert.equal(s.lastRoll.mercy,false);
});
test('insurance waits for both an empty track and a horse in the yard',()=>{
 const s=insuredGame(),p=s.players[0];
 for(const progress of [0,10,GATE_PROGRESS]){
  p.horses[0]={zone:'track',progress};
  const r=resolveRolls(s,diceRng(2,3));
  assert.equal(r.rolls[0].mercy,false);assert.equal(r.state.players[0].releaseMisses,5);
 }
 p.horses=[1,2,3,4].map(step=>({zone:'home',step}));
 const allHome=resolveRolls(s,diceRng(2,3));
 assert.equal(allHome.rolls[0].mercy,false);
 assert.equal(allHome.state.players[0].releaseMisses,5);
 p.horses[0]={zone:'yard'};
 const ready=resolveRolls(s,diceRng(2,3));
 assert.equal(ready.rolls[0].mercy,true);
 assert.equal(ready.state.players[0].horses[0].progress,5);
});
test('blocked horses freeze insurance, and moving the last horse home does not add a miss',()=>{
 let s=newGame(seats);
 Object.assign(s.players[0],{insuranceState:'active',releaseMisses:3});
 s.players[0].horses[0]={zone:'track',progress:10};
 s.players[1].horses[0]={zone:'track',progress:39};
 const stuck=resolveRolls(s,diceRng(2,3));
 assert.equal(stuck.state.turn,1);
 assert.equal(stuck.state.players[0].releaseMisses,3);
 s.players[0].horses[0].progress=GATE_PROGRESS;
 s=applyMove(resolveRolls(s,diceRng(2,3)).state,{horse:0});
 assert.equal(s.players[0].horses[0].step,5);
 assert.equal(s.players[0].releaseMisses,3);
 s=resolveRolls(s,diceRng(2,3)).state;
 s=applyMove(s,{horse:0});
 s=resolveRolls(s,diceRng(2,3)).state;
 assert.equal(s.players[0].releaseMisses,4);
});
test('a blocked launch keeps 5/5 until the automatic launch succeeds',()=>{
 const s=newGame(seats,'vietnam',{capture:false});
 Object.assign(s.players[0],{insuranceState:'active',releaseMisses:5});
 s.players[1].horses[0]={zone:'track',progress:28};
 const blocked=resolveRolls(s,diceRng(2,3)).state;
 assert.equal(blocked.lastRoll.mercy,false);
 assert.equal(blocked.players[0].releaseMisses,5);
 assert.equal(blocked.players[0].insuranceState,'active');
 const clear=applyMove(resolveRolls(blocked,diceRng(3,4)).state,{horse:0});
 const released=resolveRolls(clear,diceRng(2,3)).state;
 assert.equal(released.lastRoll.mercy,true);
 assert.equal(released.players[0].insuranceState,'done');
});
test('quick mode insurance lets a horse out without changing a three',()=>{
 const s=newGame(seats,'quick');s.players[0].insuranceState='active';s.players[0].releaseMisses=5;
 const r=resolveRolls(s,diceRng(3));assert.deepEqual(r.state.lastRoll.dice,[3]);
 assert.equal(r.state.players[0].horses[0].progress,3);
 assert.equal(r.state.turn,1);
});
test('pathological reroll sequence is bounded and resumes automatically',()=>{
 const s=blockedGame();
 let r=resolveRolls(s,()=>0,.4,2);assert.equal(r.rolls.length,2);assert.equal(r.state.phase,'pass');
 r=resolveRolls(r.state,diceRng(2,3));assert.equal(r.state.turn,1);assert.equal(r.state.phase,'roll');
});

test('all 56 steps, including corner squares and wrap-around, are orthogonally adjacent',()=>{
 assert.equal(SEGMENT_LENGTH,14);
 for(let i=0;i<TRACK.length;i++){
  const a=TRACK[i],b=TRACK[(i+1)%TRACK.length];
  assert.equal(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]),1,'step '+i);
 }
 for(let c=0;c<4;c++)assert.deepEqual(TRACK[globalSquare(c,6)],rotate([8,6],c));
});
test('corner is a legal landing, blocks passing and allows exact capture',()=>{
 const s=rolled(newGame([{name:'A',color:0},{name:'B',color:3}]),[1,1]);
 s.players[0].horses[0]={zone:'track',progress:4};
 s.players[1].horses[0]={zone:'track',progress:20}; // global square 6: inner corner
 const landing=legalMoves(s).find(m=>m.horse===0);
 assert.equal(landing.progress,6);assert.equal(landing.capture.length,1);
 s.dice=[1,2];assert.ok(!legalMoves(s).some(m=>m.horse===0));
 s.players[1].horses[0]={zone:'yard'};s.dice=[1,1];
 assert.deepEqual(TRACK[globalSquare(0,legalMoves(s).find(m=>m.horse===0).progress)],[8,6]);
});
test('all v0.8 positions migrate to the identical physical square',()=>{
 const oldSegment=[[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7]];
 const oldTrack=Array.from({length:4},(_,i)=>oldSegment.map(p=>rotate(p,i))).flat();
 for(let color=0;color<4;color++)for(let n=0;n<52;n++){
  const s=newGame([{name:'A',color}]);s.rules.gateProgress=51;s.players[0].horses[0]={zone:'track',progress:n};
  const upgraded=upgradeBoardState(s),h=upgraded.players[0].horses[0];
  assert.deepEqual(TRACK[globalSquare(color,h.progress)],oldTrack[(color*13+n)%52]);
 }
});
test('a successful opening roll preserves insurance for later misses, independently for each seat',()=>{
 let s=newGame(seats);
 s=resolveRolls(s,diceRng(2,3)).state;
 s=applyMove(resolveRolls(s,diceRng(1,6)).state,{horse:0});
 assert.deepEqual(s.players.map(p=>[p.insuranceState,p.releaseMisses]),[['active',1],['pending',0]]);
 s=applyMove(resolveRolls(s,diceRng(2,3)).state,{horse:0});
 s.players[0].horses[0]={zone:'track',progress:26};
 s=applyMove(resolveRolls(s,diceRng(3,4)).state,{horse:0});
 assert.equal(s.players[1].horses[0].zone,'yard');
 assert.deepEqual(s.players.map(p=>p.releaseMisses),[1,0]);
 s=resolveRolls(s,diceRng(2,4)).state;
 assert.deepEqual(s.players.map(p=>p.releaseMisses),[1,1]);
});
test('insurance is spent once, even if the automatically launched horse is kicked back',()=>{
 let s=insuredGame();
 s.players[1].horses[0]={zone:'track',progress:26};
 s=resolveRolls(s,diceRng(2,3)).state;
 assert.equal(s.lastRoll.mercy,true);
 s=applyMove(resolveRolls(s,diceRng(3,4)).state,{horse:0});
 assert.equal(s.players[0].horses[0].zone,'yard');
 for(let i=0;i<7;i++){
  s=resolveRolls(s,diceRng(2,3)).state;
  assert.equal(s.lastRoll.mercy,false);
  assert.equal(s.players[0].releaseMisses,0);
  assert.equal(s.players[0].insuranceState,'done');
  s=applyMove(resolveRolls(s,diceRng(1,2)).state,{horse:0});
 }
 assert.equal(newGame(seats).players[0].insuranceState,'pending');
});
test('old saves never fabricate first-roll entitlement for people who have already played',()=>{
 const s=newGame(seats);s.rules.gateProgress=51;delete s.players[0].insuranceState;delete s.players[1].insuranceState;
 s.round=2;s.players[0].releaseMisses=5;s.players[1].releaseMisses=3;
 const upgraded=upgradeBoardState(s);
 assert.deepEqual(upgraded.players.map(p=>p.insuranceState),['done','done']);
 assert.deepEqual(upgraded.players.map(p=>p.releaseMisses),[0,0]);
});

test('one horse can use either one leg or both legs of each double',()=>{
 for(let face=1;face<=6;face++){
  const s=rolled(newGame(seats),[face,face]);
  s.players[0].horses[0]={zone:'track',progress:8};
  const options=legalMoves(s).filter(m=>m.horse===0);
  assert.deepEqual(options.map(m=>m.progress),[8+2*face,8+face]);
  assert.equal(applyMove(s,{horse:0}),s);
  const after=applyMove(s,options[1]);
  assert.match(after.log[0],new RegExp('tiến '+face+' ô'));
  assert.equal(after.turn,0);assert.equal(after.phase,'roll');
  assert.deepEqual(after.dice,[]);
  s.dice=[3,4];assert.deepEqual(legalMoves(s).map(m=>m.progress),[15]);
 }
});
test('doubles capture only at landings, with no partial capture for a blocked full move',()=>{
 const s=rolled(newGame(seats),[2,2]),mine=s.players[0].horses,theirs=s.players[1].horses;
 mine[0]={zone:'track',progress:27};
 theirs[0]={zone:'track',progress:1};theirs[1]={zone:'track',progress:3};
 const options=()=>legalMoves(s).filter(m=>m.horse===0);
 assert.deepEqual(options().map(m=>m.capture.length),[2,1]);
 const short=applyMove(s,options()[1]);
 assert.equal(short.players[1].horses[0].zone,'yard');assert.equal(short.players[1].horses[1].zone,'track');
 theirs[1].progress=2;assert.deepEqual(options().map(m=>m.progress),[29]);
 assert.equal(applyMove(s,{horse:0,kind:'track',progress:31}),s);
 assert.equal(theirs[0].zone,'track');
 theirs[1].progress=0;assert.deepEqual(options(),[]);
 theirs[1].progress=3;s.rules.capture=false;assert.deepEqual(options(),[]);
 s.rules.capture=true;theirs[0]={zone:'yard'};mine[1]={zone:'track',progress:29};
 assert.deepEqual(options(),[]);
});
test('entry uses only the remainder, from the gate or any approach, for all rolls',()=>{
 const s=newGame(seats);
 for(let distance=0;distance<=12;distance++){
  s.players[0].horses[0]={zone:'track',progress:GATE_PROGRESS-distance};
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){
   const moves=legalMoves(rolled(s,[a,b])).filter(m=>m.horse===0);
   const step=a+b-distance;
   assert.deepEqual(moves.filter(m=>m.kind==='home').map(m=>m.step),step>0&&step<=6?[step]:[]);
   assert.equal(moves.some(m=>m.progress===GATE_PROGRESS),a+b===distance);
  }
 }
});
test('entry never crosses a blocker on the track, at the gate or in the lane',()=>{
 const s=rolled(newGame(seats),[2,3]),mine=s.players[0].horses,theirs=s.players[1].horses;
 mine[0]={zone:'track',progress:GATE_PROGRESS-3};
 const choices=()=>legalMoves(s).filter(m=>m.horse===0);
 for(let step=1;step<=2;step++){
  mine[1]={zone:'home',step};
  assert.deepEqual(choices(),[]);
 }
 mine[1]={zone:'yard'};
 theirs[0]={zone:'track',progress:26};
 assert.deepEqual(choices(),[]);
 theirs[0].progress=27;
 assert.deepEqual(choices(),[]);
 s.dice=[2,2];theirs[0].progress=26;
 assert.deepEqual(choices().map(m=>[m.progress,m.capture.length]),[[54,1]]);
});
test('only doubles climb one open step at a time at all six ranks',()=>{
 const s=newGame(seats),horses=s.players[0].horses;
 for(let step=1;step<=6;step++){
  horses[0]={zone:'home',step};
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){
   const moves=legalMoves(rolled(s,[a,b])).filter(m=>m.horse===0);
   assert.deepEqual(moves.map(m=>m.step),a===b&&step<6?[step+1]:[]);
  }
 }
 horses[0]={zone:'home',step:2};horses[1]={zone:'home',step:3};
 assert.equal(applyMove(rolled(s,[6,6]),{horse:0,kind:'home',step:4}),s);
 assert.ok(!legalMoves(s).some(m=>m.horse===0));
 horses.splice(0,4,...[2,4,5,6].map(step=>({zone:'home',step})));
 assert.equal(applyMove(rolled(s,[1,1]),{horse:0,kind:'home',step:3}).winner,0);
});
test('old saves recalculate both newly available entries and forbidden jumps',()=>{
 const s=newGame(seats);s.phase='pass';s.dice=[1,4];s.rules.homeMode='higher-face';
 s.players[0].horses[0]={zone:'track',progress:GATE_PROGRESS-3};
 const next=upgradeBoardState(s);assert.equal(next.phase,'move');
 assert.deepEqual(legalMoves(next).map(m=>m.step),[2]);assert.equal(s.phase,'pass');
 assert.equal(upgradeBoardState(next),next);
 s.phase='move';s.players[0].horses[0]={zone:'home',step:1};
 assert.equal(upgradeBoardState(s).phase,'pass');
});
test('all 36 results are preserved regardless of force, bot or insurance',()=>{
 for(const insured of [false,true])for(const bot of [false,true]){
  let qualifying=0;
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){
   const s=newGame(seats);
   Object.assign(s.players[0],{bot,insuranceState:insured?'active':'pending',releaseMisses:insured?5:0});
   const {state,rolls}=resolveRolls(s,diceRng(a,b),bot?1:0);
   assert.deepEqual(rolls[0].dice,[a,b]);
   assert.deepEqual(state.lastRoll.dice,[a,b]);
   assert.equal(rolls[0].mercy,insured);
   const natural=a===b||a+b===7&&Math.min(a,b)===1;
   if(insured){
    if(a===b)assert.deepEqual(legalMoves(state).map(m=>m.progress),[a+b,a]);
    else assert.equal(state.players[0].horses[0].progress,a+b);
    assert.equal(state.turn,a===b||natural?0:1);
   }else assert.equal(legalMoves(state).length,natural?4:0);
   if(rolls[0].outcome!=='advance')qualifying++;
  }
  assert.equal(qualifying,insured?36:8);
 }
});
test('all doubles stop at the first capture unless the next landing is also a capture',()=>{
 for(let n=1;n<=6;n++){
  const s=rolled(newGame(seats),[n,n]);
  s.players[0].horses[0]={zone:'track',progress:28};
  const theirs=s.players[1].horses;
  const choices=()=>legalMoves(s).filter(m=>m.horse===0).map(m=>[m.progress-28,m.capture.length]);
  theirs[0]={zone:'track',progress:n};
  assert.deepEqual(choices(),[[n,1]]);
  assert.equal(applyMove(s,{horse:0,kind:'track',progress:28+2*n}),s);
  const after=applyMove(s,{horse:0});
  assert.equal(after.players[1].horses[0].zone,'yard');
  assert.equal(after.players[0].horses[0].progress,28+n);
  assert.deepEqual(after.dice,[]);assert.equal(after.turn,0);assert.equal(after.phase,'roll');
  theirs[1]={zone:'track',progress:2*n};
  assert.deepEqual(choices(),[[2*n,2],[n,1]]);
  theirs[0]={zone:'yard'};
  assert.deepEqual(choices(),[[2*n,1],[n,0]]);
 }
});
test('offline dice discard excess byte values and distribute accepted bytes evenly',t=>{
 const source=[252,253,254,255,...Array.from({length:252},(_,i)=>i)];
 t.mock.method(globalThis.crypto,'getRandomValues',arr=>{
  assert.ok(source.length>=arr.length);arr.set(source.splice(0,arr.length));return arr;
 });
 const counts=[0,0,0,0,0,0],s=newGame(seats);
 for(let i=0;i<126;i++)for(const face of rollDice(s).dice)counts[face-1]++;
 assert.deepEqual(counts,[42,42,42,42,42,42]);assert.equal(source.length,0);
});

test('double cannot stop at gate on one die and must play the sole home move',()=>{
 const s=newGame(seats);s.players[0].horses=[{zone:'track',progress:GATE_PROGRESS-2},...[4,5,6].map(step=>({zone:'home',step}))];
 const r=resolveRolls(s,diceRng(2,2));
 assert.equal(r.state.phase,'move');
 assert.deepEqual(legalMoves(r.state),[{horse:0,kind:'home',step:2,capture:[]}]);
 assert.equal(passTurn(r.state),r.state);
 assert.deepEqual(applyMove(r.state,{horse:0}).players[0].horses[0],{zone:'home',step:2});
 const legacy={...r.state,phase:'pass'};
 assert.equal(passTurn(legacy).phase,'move');
});
