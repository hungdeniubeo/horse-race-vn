// A disposable board for trying the same legal moves and motion used in a game.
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
