// The engine and rooms always use the original board coordinates/colors.
// Rotate only the presentation, so every device sees its own yard at bottom right.
import {COLORS,rotate} from './board.js';
export const DEFAULT_COLOR=1; // Vàng
const modulo=n=>((n%4)+4)%4;
export const perspectiveTurns=color=>modulo(DEFAULT_COLOR-color);
export const viewQuadrant=(color,turns)=>modulo(color+turns);
export const viewPosition=(pos,turns=0)=>rotate(pos,modulo(turns));
export const viewYard=(color,turns)=>COLORS[viewQuadrant(color,turns)].home;
export const viewArrow=(color,turns)=>['➜','⬆','⬅','⬇'][viewQuadrant(color,turns)];
export function viewerColor(state,room){
 if(room)return room.players?.find(p=>p.id===room.me)?.color??DEFAULT_COLOR;
 // One shared screen stays in the first human's perspective throughout a game.
 return state.players.find(p=>!p.bot)?.color??DEFAULT_COLOR;
}
export function localSeats(count=4){
 const colors=count===2?[DEFAULT_COLOR,3]:Array.from({length:count},(_,i)=>modulo(DEFAULT_COLOR+i));
 return colors.map((color,i)=>({color,name:i===0?'Bạn':'Máy '+COLORS[color].name,bot:i!==0,level:'medium'}));
}
export const availableColor=taken=>[1,2,3,0].find(color=>!taken.includes(color))??-1;
// Old untouched local games were initialized with red. Move the default to
// yellow without discarding names or modifying a game that has already begun.
export function upgradeLocalDefault(state){
 if(state.players[0]?.color!==0||state.players[0]?.bot||state.round!==1||state.turn!==0||state.phase!=='roll'||state.lastRoll||state.dice.length||state.log.length!==1||!state.players.every(p=>p.horses.every(h=>h.zone==='yard')))return state;
 return {...state,players:state.players.map(p=>{
  const color=modulo(p.color+1),automaticName=p.name==='Máy '+COLORS[p.color].name;
  return {...p,color,name:automaticName?'Máy '+COLORS[color].name:p.name};
 })};
}
