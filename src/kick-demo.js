// A disposable board for trying the same legal moves and motion used in a game.
import {TRACK,SEGMENT_LENGTH} from './board.js';
import {newGame,legalMoves,applyMove} from './engine.js';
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
 if(home)before.players[0].horses[0]={zone:'track',progress:before.rules.gateProgress};
 const move=legalMoves(before).find(m=>m.horse===0&&m.kind===(home?'home':'release'));
 const after=applyMove(before,move);
 return {before,after,motion:describeMove(before,move,after)};
}
