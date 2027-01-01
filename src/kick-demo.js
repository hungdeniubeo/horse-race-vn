// A disposable board for trying the same legal moves and motion used in a game.
import {TRACK,SEGMENT_LENGTH} from './board.js';
import {newGame,legalMoves,applyMove,rollDice,MERCY_MISSES} from './engine.js';
import {localSeats} from './view.js';
import {describeMove} from './motion.js';

export function kickExample(double){
 const before=newGame(localSeats());
 before.phase='move';before.dice=[2,2];
 for(const [color,progress] of [[0,44],[2,18],[1,34]]){
  before.players[color].horses[0]={zone:'track',progress};
 }
 const move=legalMoves(before).find(m=>m.horse===0&&m.progress===(double?48:46));
 const after=applyMove(before,move);
 return {before,after,motion:describeMove(before,move,after)};
}

export function milestoneExample(home,kick=false){
 const before=newGame(localSeats());before.phase='move';before.dice=[6,6];
 if(kick&&!home)before.players[1].horses[0]={zone:'track',progress:TRACK.length-SEGMENT_LENGTH};
 if(home)before.players[0].horses[0]={zone:'home',step:5};
 const move=legalMoves(before).find(m=>m.horse===0&&m.kind===(home?'home':'release'));
 const after=applyMove(before,move);
 return {before,after,motion:describeMove(before,move,after)};
}

export function moveExample(kind,rank=1){
 const before=newGame(localSeats());before.phase='move';before.dice=[2,3];
 const p=before.players[0],gate=before.rules.gateProgress;
 p.horses[0]={zone:'track',progress:kind==='gate'?gate-5:kind==='entry'?gate-3:8};
 if(kind==='rank'){
  before.dice=[2,2];p.horses=[2,4,5,6].map(step=>({zone:'home',step}));
  for(let i=1;i<rank;i++){before.players[i].rank=i;before.players[i].horses=[3,4,5,6].map(step=>({zone:'home',step}));}
  if(rank>1)before.winner=1;
 }
 const move=legalMoves(before).find(m=>m.horse===0);
 if(!move)throw Error('Missing demo move');
 const after=applyMove(before,move);
 return {before,after,motion:describeMove(before,move,after)};
}

// An insured launch takes the occupied start, then the fresh dice move that horse.
export function insuranceExample(){
 const {before,motion:release}=milestoneExample(false,true);
 before.phase='roll';before.dice=[];
 Object.assign(before.players[0],{insuranceState:'active',releaseMisses:MERCY_MISSES});
 const faces=[2,3],rolled=rollDice(before,()=> (faces.shift()-1)/6);
 const [step]=legalMoves(rolled),after=applyMove(rolled,step);
 return {
  launch:{before,after:rolled,motion:release},
  dice:rolled.dice,
  move:{before:rolled,after,motion:describeMove(rolled,step,after)}
 };
}
