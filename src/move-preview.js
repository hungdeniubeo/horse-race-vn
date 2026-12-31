import {position} from './board.js';
import {PIECE_LAYOUT} from './model-config.js';
import {previewMove} from './motion.js';
import {viewPosition} from './view.js';

// A single legal home move can also be played from the turn panel.
export function homeShortcut(state,moves){
 if(state.phase!=='move'||state.rules.dice!==2||moves.length!==1||moves[0].kind!=='home')return null;
 const move=moves[0],horse=state.players[state.turn].horses[move.horse];
 const [a,b]=state.dice;
 if(horse.zone==='home')return {move,label:'Lên bậc '+move.step,hint:'Đôi '+a+' · Từ bậc '+horse.step+' lên bậc '+move.step+'.'};
 const distance=state.rules.gateProgress-horse.progress;
 const hint=distance?'Đi '+distance+' ô tới cửa, còn '+move.step+' điểm vào chuồng.':'Tổng hai viên là '+(a+b)+' điểm.';
 return {move,label:'Vào chuồng · Bậc '+move.step,hint};
}

// A launch square can belong to several horses. Keep it a shared indicator
// until the player chooses a horse, never silently pick a yard slot.
export function previewGroups(state,moves){
 const groups=new Map();
 for(const move of moves){
  const preview=previewMove(state,move),key=preview.to.position.join(',');
  if(!groups.has(key))groups.set(key,{to:preview.to,options:[]});
  groups.get(key).options.push({move,preview});
 }
 return [...groups.values()];
}

// Short and long rolls for a horse share a prefix. Show it once and keep
// both destinations visible until a specific landing is inspected.
export function previewRoute(groups,horse,landing){
 const options=groups.flatMap(g=>g.options);
 if(horse==null)return options.length===1?options[0].preview:null;
 const choices=options.filter(({move})=>move.horse===horse&&(landing==null||(move.step??move.progress)===landing));
 let route=null;
 for(const {preview} of choices)if(!route||preview.path.length>route.path.length)route=preview;
 return route;
}

// Each intermediate square gets one dot, unless a destination or its
// approach chevrons already mark that square. SVG uses 100 units per cell.

export function routeDots(route,groups,turns,landing){
 const targets=new Map(groups.map(g=>[g.to.position.join(','),g]));
 const dots=[];
 for(let i=1;i<route.path.length-1;i++){
  const {zone,position}=route.path[i];
  if(targets.has(position.join(',')))continue;
  const [r,c]=viewPosition(position,turns);
  dots.push({x:(c+.5)*100,y:(r+.5)*100,radius:zone==='home'?25:13,zone});
 }
 return dots;
}


// Prefer a downward chevron. Avoid the first step and the horse directly
// above, particularly in a full yard or on the top edge of a rotated board.
export function arrowPlacement(state,route,turns){
 const [r,c]=viewPosition(route.from.position,turns);
 const [nextRow,nextCol]=viewPosition(route.path[1].position,turns);
 const occupied=state.players.flatMap(p=>p.horses.map((h,i)=>viewPosition(position(p,h,i),turns)));
 const side=c===8||c<6?1:-1;
 const above={row:r-1.38,col:c,angle:0};
 const beside=sign=>({row:Math.max(r-.77,0),col:c+sign*.87,angle:sign*(r===0?85:48)});
 const candidates=[above,beside(side),beside(-side)];
 return candidates.find(({row,col})=>
  row>=-.1&&col>=0&&col<=14&&
  !(Math.abs(row-nextRow)<.65&&Math.abs(col-nextCol)<.65)&&
  !occupied.some(([y,x])=>Math.abs(col-x)<.77&&row>y-1.27&&row<y+.89)
 )??beside(side);
}

// Orient the three approach chevrons from the actual last hop. In SVG
// coordinates, right is zero degrees and positive angles run clockwise.
export function approachAngle(route,turns){
 const [r,c]=viewPosition(route.to.position,turns);
 const from=route.path.at(-2),[y,x]=viewPosition(from.position,turns);
 const offset=from.zone==='yard'?PIECE_LAYOUT.yardFoot*PIECE_LAYOUT.yardWidth*15/100:0;
 return Math.atan2(r-y-offset,c-x)*180/Math.PI;
}


export const destinationArt=`<span class="target-glow" aria-hidden="true"></span>
 <svg class="target-art" viewBox="0 0 200 200" aria-hidden="true">
  <circle class="target-ripple" cx="100" cy="100" r="56"/>
  <circle class="target-ripple" cx="100" cy="100" r="56"/>
  <circle class="target-ring" cx="100" cy="100" r="44" stroke-dasharray="22 24.1"/>
  <circle class="target-center" cx="100" cy="100" r="18"/>
 
  <g class="target-pointer">
   <g><path transform="translate(66 -83) scale(2)" d="M10 3h14v17h8L17 37 2 20h8z"/></g>
  </g>
 </svg>`;
