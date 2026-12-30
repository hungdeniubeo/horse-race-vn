import { rulesFor,canRelease } from './rules.js';
import {globalSquare,GATE_PROGRESS} from './board.js';
export function newGame(seats, preset='vietnam', overrides={}) {
  const rules=rulesFor(preset,overrides);
  return {rules,players:seats.map((s,i)=>({...s, id:i,releaseMisses:0,horses:Array.from({length:rules.horses},()=>({zone:'yard'}))})), turn:0,dice:[],phase:'roll',winner:null,round:1,log:['Ván mới bắt đầu.']};
}
export function occupants(state,square) {
  return state.players.flatMap(p=>p.horses.flatMap((h,i)=>h.zone==='track'&&globalSquare(p.color,h.progress)===square?[{player:p.id,horse:i}]:[]));
}
function trackMove(state,p,h,index,to,release=false){
  const start=release?to:h.progress+1;
  for(let n=start;n<=to;n++){
    const occ=occupants(state,globalSquare(p.color,n)).filter(o=>o.player!==p.id||o.horse!==index);
    if(n===to){
      if(occ.some(o=>o.player===p.id)||(!state.rules.capture&&occ.length)) return null;
      return {horse:index,kind:release?'release':'track',progress:to,capture:occ};
    }
    if(state.rules.blockPassing&&occ.length) return null;
  }
  return null;
}
export function legalMoves(state) {
  if(state.phase!=='move')return [];
  const p=state.players[state.turn], dice=state.dice, r=state.rules, sum=dice.reduce((a,b)=>a+b,0);
  const moves=[];
  p.horses.forEach((h,i)=>{
    if(h.zone==='yard'){
      if(canRelease(dice,r)){const m=trackMove(state,p,h,i,0,true);if(m)moves.push(m);}
    } else if(h.zone==='track'&&h.progress<r.gateProgress){
      const target=h.progress+sum;
      if(target<=r.gateProgress||!r.exactGate){
        const m=trackMove(state,p,h,i,Math.min(target,r.gateProgress));if(m)moves.push(m);
      }
    } else {
      const current=h.zone==='home'?h.step:0;
      const candidates=r.homeMode==='sequential-face'?(dice.includes(current+1)?[current+1]:[]):[current+sum];
      for(const step of candidates){
        if(step>6)continue;
        if(p.horses.some((other,j)=>j!==i&&other.zone==='home'&&other.step>=current+1&&other.step<=step))continue;
        moves.push({horse:i,kind:'home',step,capture:[]});
      }
    }
  });
  return state.mercyRelease?moves.filter(m=>m.kind==='release'):moves;
}
// Old boards used the next square as progress zero. Preserve every horse's
// physical square, scores and turns when opening a game created before v0.5.
export function upgradeBoardState(state){
 if(!state||state.rules?.gateProgress!==50)return state;
 const s=structuredClone(state);s.rules.gateProgress=GATE_PROGRESS;
 for(const p of s.players)for(const h of p.horses)if(h.zone==='track')h.progress++;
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
function guaranteedRelease(dice,r){
  if(r.dice===1)return [dice[0]<=3?1:6];
  // Keep a natural qualifying result; otherwise make a fair double from the
  // first randomly drawn face. This is a declared house rule, never a client input.
  return canRelease(dice,r)?dice:[dice[0],dice[0]];
}
export function rollDice(state,rng=Math.random){
  if(state.phase!=='roll')return state;
  const s=structuredClone(state),p=s.players[s.turn],yard=hasYard(p),misses=missesOf(p);
  s.mercyRelease=false;
  s.dice=Array.from({length:s.rules.dice},()=>Math.min(6,Math.max(1,Math.floor(rng()*6)+1)));
  if(yard&&misses>=MERCY_MISSES&&releaseAvailable(s,p)){
    s.dice=guaranteedRelease(s.dice,s.rules);s.mercyRelease=true;
    // The entitlement is consumed only when a horse actually leaves the yard.
    p.releaseMisses=MERCY_MISSES;
  }else if(!yard)p.releaseMisses=0;
  else if(!canRelease(s.dice,s.rules))p.releaseMisses=Math.min(MERCY_MISSES,misses+1);
  else if(misses<MERCY_MISSES||releaseAvailable(s,p))p.releaseMisses=0;
  s.phase='move';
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
export function resolveRolls(state,rng=Math.random,force=.4,maxRolls=6){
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
export function applyMove(state,choice){
  const move=legalMoves(state).find(m=>m.horse===choice.horse&&m.kind===choice.kind&&m.progress===choice.progress&&m.step===choice.step);
  if(!move)return state;
  const s=structuredClone(state),p=s.players[s.turn];
  p.horses[move.horse]=move.kind==='home'?{zone:'home',step:move.step}:{zone:'track',progress:move.progress};
  if(move.kind==='release'||!hasYard(p))p.releaseMisses=0;
  for(const c of move.capture){s.players[c.player].horses[c.horse]={zone:'yard'};}
  addLog(s,p.name+' · Ngựa '+(move.horse+1)+(move.kind==='release'?' xuất chuồng':move.kind==='home'?' lên bậc '+move.step:' tiến '+s.dice.reduce((a,b)=>a+b,0)+' ô')+(move.capture.length?' và đá '+move.capture.length+' ngựa đối thủ':'')+'.');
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
