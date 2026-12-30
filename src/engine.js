import { rulesFor,canRelease,DEFAULT_RULES } from './rules.js';
import {globalSquare,GATE_PROGRESS} from './board.js';
export function newGame(seats, preset='vietnam', overrides={}) {
  const rules=rulesFor(preset,overrides);
  return {rules,players:seats.map((s,i)=>({...s, id:i,insuranceState:'pending',releaseMisses:0,horses:Array.from({length:rules.horses},()=>({zone:'yard'}))})), turn:0,dice:[],phase:'roll',winner:null,round:1,log:['Ván mới bắt đầu.']};
}
export function occupants(state,square) {
  return state.players.flatMap(p=>p.horses.flatMap((h,i)=>h.zone==='track'&&globalSquare(p.color,h.progress)===square?[{player:p.id,horse:i}]:[]));
}
function trackMove(state,p,h,index,to,release=false){
  const start=release?to:h.progress+1,capture=[];
  // A full double is one choice with two landings by the same horse.
  const [a,b]=state.dice;
  const halfway=!release&&a===b&&to-h.progress===2*a?h.progress+a:null;
  for(let n=start;n<=to;n++){
    const occ=occupants(state,globalSquare(p.color,n)).filter(o=>o.player!==p.id||o.horse!==index);
    if(n===halfway||n===to){
      if(occ.some(o=>o.player===p.id)||(!state.rules.capture&&occ.length))return null;
      // A kick ends the move unless the same horse can kick again at the second landing.
      if(n===to&&capture.length&&!occ.length)return null;
      capture.push(...occ);
      if(n===to)return {horse:index,kind:release?'release':'track',progress:to,capture};
    }else if(state.rules.blockPassing&&occ.length)return null;
  }
  return null;
}
export function legalMoves(state) {
  if(state.phase!=='move')return [];
  const p=state.players[state.turn], dice=state.dice, r=state.rules, sum=dice.reduce((a,b)=>a+b,0);
  const moves=[];
  p.horses.forEach((h,i)=>{
    if(h.zone==='yard'){
      if(state.mercyRelease||canRelease(dice,r)){const m=trackMove(state,p,h,i,0,true);if(m)moves.push(m);}
    } else if(h.zone==='track'&&h.progress<r.gateProgress){
      const remaining=r.gateProgress-h.progress,distances=new Set();
      if(sum<=remaining||!r.exactGate)distances.add(Math.min(sum,remaining));
      if(dice.length===2&&dice[0]===dice[1]&&dice[0]<=remaining)distances.add(dice[0]);
      if(dice.includes(remaining))distances.add(remaining);
      for(const distance of distances){
        const m=trackMove(state,p,h,i,h.progress+distance);if(m)moves.push(m);
      }
    } else {
      const current=h.zone==='home'?h.step:0;
      for(const step of new Set(dice)){
        if(step<=current||step>6)continue;
        if(p.horses.some((other,j)=>j!==i&&other.zone==='home'&&other.step>=current+1&&other.step<=step))continue;
        moves.push({horse:i,kind:'home',step,capture:[]});
      }
    }
  });
  return state.mercyRelease?moves.filter(m=>m.kind==='release'):moves;
}
// Preserve physical squares from both legacy track layouts. The new route has
// one additional, playable corner in each segment.
export function upgradeBoardState(state){
 if(!state)return state;
 const oldGate=state.rules?.gateProgress;
 const oldBoard=oldGate===50||oldGate===51;
 const oldInsurance=state.players.some(p=>!p.insuranceState);
 const oldHome=state.rules.homeMode!==DEFAULT_RULES.homeMode;
 if(!oldBoard&&!oldInsurance&&!oldHome)return state;
 const s=structuredClone(state);
 s.rules.homeMode=DEFAULT_RULES.homeMode;
 if(oldBoard){
  s.rules.gateProgress=GATE_PROGRESS;
  for(const p of s.players)for(const h of p.horses)if(h.zone==='track'){
   const n=h.progress+(oldGate===50?1:0);
   h.progress=n+Math.floor(n/13)+(n%13>=6?1:0);
  }
 }
 // Old saves never tracked first-roll eligibility. Only grant pending status
 // to seats that demonstrably haven't rolled; don't re-enable used insurance.
 for(const p of s.players)if(!p.insuranceState){
  const unplayed=s.round===1&&(p.id>s.turn||(p.id===s.turn&&s.phase==='roll'&&!s.lastRoll&&s.log.length===1));
  p.insuranceState=unplayed?'pending':'done';p.releaseMisses=0;
 }
 if(oldInsurance)s.mercyRelease=false;
 if(s.phase==='move'||s.phase==='pass'){s.phase='move';if(!legalMoves(s).length)s.phase='pass';}
 return s;
}
function addLog(s,message){s.log.unshift(message);s.log=s.log.slice(0,35);}
export const MERCY_MISSES=5;
const missesOf=p=>Math.min(MERCY_MISSES,Math.max(0,Number(p.releaseMisses)||0));
const hasYard=p=>p.horses.some(h=>h.zone==='yard');
export function releaseAvailable(s,p){
  return p.horses.some((h,i)=>h.zone==='yard'&&trackMove(s,p,h,i,0,true));
}
function rollFace(rng){
  // Online rooms supply a uniform draw from Node's randomInt. Offline, discard
  // the last four byte values so each face has exactly 42 possible inputs.
  if(rng)return Math.min(6,Math.max(1,Math.floor(rng()*6)+1));
  const byte=new Uint8Array(1);
  do{globalThis.crypto.getRandomValues(byte);}while(byte[0]>=252);
  return 1+byte[0]%6;
}
export function rollDice(state,rng){
  if(state.phase!=='roll')return state;
  const s=structuredClone(state),p=s.players[s.turn],yard=hasYard(p);
  s.mercyRelease=false;
  s.dice=Array.from({length:s.rules.dice},()=>rollFace(rng));
  s.phase='move';
  // Eligibility is decided exactly once, on this player's first roll.
  if(p.insuranceState==='pending'){
    p.insuranceState=yard&&!legalMoves(s).length?'active':'done';
    p.releaseMisses=0;
  }
  if(!yard){p.insuranceState='done';p.releaseMisses=0;}
  else if(p.insuranceState==='active'){
    if(missesOf(p)>=MERCY_MISSES&&releaseAvailable(s,p)){
      s.mercyRelease=true;
      p.releaseMisses=MERCY_MISSES;
    }else if(!legalMoves(s).length){
      p.releaseMisses=Math.min(MERCY_MISSES,missesOf(p)+1);
    }
  }else p.releaseMisses=0;
  s.lastRoll={player:s.turn,dice:[...s.dice],mercy:s.mercyRelease};
  addLog(s,p.name+' tung '+s.dice.join(' + ')+(s.mercyRelease?' · Bảo hiểm ra quân!':'.'));
  if(!legalMoves(s).length){s.phase='pass';addLog(s,'Không có nước đi hợp lệ.');}
  return s;
}
function nextTurn(s,bonus){
  if(!bonus){s.turn=(s.turn+1)%s.players.length;if(s.turn===0)s.round++;}
  s.phase='roll';s.dice=[];s.mercyRelease=false;
  return s;
}
export function passTurn(state){
  if(state.phase!=='pass')return state;
  const s=structuredClone(state),bonus=s.rules.bonusOnRelease&&canRelease(s.dice,s.rules);
  addLog(s,bonus?'Tự động tung tiếp.':'Tự động chuyển lượt.');
  return nextTurn(s,bonus);
}
// Server and offline use exactly the same resolution. A bounded batch protects
// requests from pathological RNG/blocked boards. If the entire batch qualifies
// without a move, leave a resumable pass; clients automatically continue it.
export function resolveRolls(state,rng,force=.4,maxRolls=6){
  let s=state,rolls=[];
  if(s.phase==='pass'){
    const bonus=s.rules.bonusOnRelease&&canRelease(s.dice,s.rules);
    s=passTurn(s);
    if(!bonus)return {state:s,rolls};
  }
  for(let i=0;i<maxRolls&&s.phase==='roll';i++){
    const actor=s.turn;
    s=rollDice(s,rng);
    const bonus=s.phase==='pass'&&s.rules.bonusOnRelease&&canRelease(s.dice,s.rules);
    rolls.push({player:actor,dice:[...s.dice],force:i? .36:force,mercy:!!s.mercyRelease,
      outcome:s.phase==='pass'?(bonus?'reroll':'advance'):'move'});
    if(s.phase!=='pass')break;
    if(bonus&&i===maxRolls-1)break;
    s=passTurn(s);
    if(!bonus)break;
  }
  return {state:s,rolls};
}
// Older clients sent only the horse. Accept that only for a unique destination.
export function resolveMove(state,choice){
  const moves=legalMoves(state).filter(m=>m.horse===choice.horse);
  if(choice.kind===undefined&&choice.progress===undefined&&choice.step===undefined)
    return moves.length===1?moves[0]:null;
  return moves.find(m=>m.kind===choice.kind&&m.progress===choice.progress&&m.step===choice.step)??null;
}
export function applyMove(state,choice){
  const move=resolveMove(state,choice);
  if(!move)return state;
  const s=structuredClone(state),p=s.players[s.turn];
  p.horses[move.horse]=move.kind==='home'?{zone:'home',step:move.step}:{zone:'track',progress:move.progress};
  if(move.kind==='release'||!hasYard(p)){p.releaseMisses=0;p.insuranceState='done';}
  for(const c of move.capture){s.players[c.player].horses[c.horse]={zone:'yard'};}
  addLog(s,p.name+' · Ngựa'+(move.kind==='release'?' xuất chuồng':move.kind==='home'?' lên bậc '+move.step:' tiến '+(move.progress-state.players[state.turn].horses[move.horse].progress)+' ô')+(move.capture.length?' và đá '+move.capture.length+' ngựa đối thủ':'')+'.');
  const home=p.horses.filter(h=>h.zone==='home').map(h=>h.step).sort((a,b)=>a-b);
  if(home.length===s.rules.targetSteps.length&&home.every((step,i)=>step===s.rules.targetSteps[i])){
    s.phase='finished';s.winner=p.id;addLog(s,p.name+' chiến thắng!');return s;
  }
  return nextTurn(s,!!s.mercyRelease||(s.rules.bonusOnRelease&&canRelease(s.dice,s.rules))||(s.rules.bonusOnCapture&&move.capture.length>0));
}
export function botMove(state,level='medium',rng=Math.random){
  const moves=legalMoves(state);if(!moves.length)return null;
  if(level==='easy')return moves[Math.floor(rng()*moves.length)];
  const score=m=>m.kind==='home'?100+m.step:m.capture.length*40+(m.kind==='release'?22:(m.progress||0)*.4);
  return moves.map(m=>({m,score:score(m)+(level==='medium'?rng()*18:0)})).sort((a,b)=>b.score-a.score)[0].m;
}
