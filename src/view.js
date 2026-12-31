// The engine and rooms always use the original board coordinates/colors.
// Rotate only the presentation, so every device sees its own yard at bottom right.
import {COLORS,rotate} from './board.js';
export const DEFAULT_COLOR=0; // Đỏ
const BOTTOM_RIGHT=1; // Physical quadrant, independent of the preferred color.
const modulo=n=>((n%4)+4)%4;
export const perspectiveTurns=color=>modulo(BOTTOM_RIGHT-color);
export const viewQuadrant=(color,turns)=>modulo(color+turns);
export const viewPosition=(pos,turns=0)=>rotate(pos,modulo(turns));
export const viewYard=(color,turns)=>COLORS[viewQuadrant(color,turns)].home;
export function viewerColor(state,room){
 if(room)return room.players?.find(p=>p.id===room.me)?.color??DEFAULT_COLOR;
 // One shared screen stays in the first human's perspective throughout a game.
 return state.players.find(p=>!p.bot)?.color??DEFAULT_COLOR;
}
export function localSeats(count=4){
 const colors=count===2?[DEFAULT_COLOR,2]:Array.from({length:count},(_,i)=>modulo(DEFAULT_COLOR+i));
 return colors.map((color,i)=>({color,name:i===0?'Bạn':'Máy '+COLORS[color].name,bot:i!==0,level:'medium'}));
}
export const availableColor=taken=>taken.length===1?modulo(taken[0]+2):[0,1,2,3].find(color=>!taken.includes(color))??-1;
// Old untouched local games were initialized with yellow. Move the default to
// red without discarding names or modifying a game that has already begun.
export function upgradeLocalDefault(state){
 if(state.players[0]?.color!==1||state.players[0]?.bot||state.round!==1||state.turn!==0||state.phase!=='roll'||state.lastRoll||state.dice.length||state.log.length!==1||!state.players.every(p=>p.horses.every(h=>h.zone==='yard')))return state;
 return {...state,players:state.players.map(p=>{
  const color=modulo(p.color-1),automaticName=p.name==='Máy '+COLORS[p.color].name;
  return {...p,color,name:automaticName?'Máy '+COLORS[color].name:p.name};
 })};
}

export function turnTitle(name,over=false){
 const title=over?name+' thắng!':'Đến lượt '+(name==='Bạn'?'bạn':name);
 const length=Array.from(title).length;
 return {title,size:length>24?'long':length>16?'medium':'short'};
}

// Keep the live list in seat order. Only the final table is sorted by rank.
// Older games ended at the first finish, so only two-seat results can be inferred.
export function standings(state,over){
 if(!over)return state.players;
 return state.players.map(p=>{
  if(p.rank)return p;
  if(p.id===state.winner)return {...p,rank:1};
  return state.players.length===2?{...p,rank:2}:p;
 }).sort((a,b)=>(a.rank??Infinity)-(b.rank??Infinity));
}
