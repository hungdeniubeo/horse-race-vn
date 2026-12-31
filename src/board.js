// Release is on the outer corner directly beneath the entry gate.
const segment = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,6],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7]];
export const SEGMENT_LENGTH=segment.length;
export const GATE_PROGRESS=SEGMENT_LENGTH*4-1;
export const COLORS = [
  {name:'Đỏ',hex:'#d83e49',soft:'#ffe3de',home:[9,0]},
  {name:'Vàng',hex:'#e4a829',soft:'#ffedb9',home:[9,9]},
  {name:'Xanh dương',hex:'#3777c6',soft:'#dfedff',home:[0,9]},
  {name:'Xanh lá',hex:'#259f61',soft:'#ddf4e5',home:[0,0]}
];
export function rotate([r,c], times) {
  for(let i=0;i<times;i++) [r,c]=[14-c,r];
  return [r,c];
}
export const TRACK = COLORS.flatMap((_,i)=>segment.map(p=>rotate(p,i)));
export const LANE = COLORS.map((_,i)=>Array.from({length:6},(_,j)=>rotate([7,j+1],i)));
export function globalSquare(color, progress){ return (color*SEGMENT_LENGTH+progress)%TRACK.length; }
export function position(player,horse,index) {
  if(horse.zone==='track') return TRACK[globalSquare(player.color,horse.progress)];
  if(horse.zone==='home') return LANE[player.color][horse.step-1];
  const [r,c]=COLORS[player.color].home;
  return [r+1.5+Math.floor(index/2)*2,c+1.5+(index%2)*2];
}
