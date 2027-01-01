import {blankStats,recordRoll,recordMove} from './history.js';
import { rulesFor,canRelease,DEFAULT_RULES } from './rules.js';
import {globalSquare,GATE_PROGRESS} from './board.js';
import {describeMove} from './motion.js';
export function newGame(seats, preset='vietnam', overrides={}) {
  const rules=rulesFor(preset,overrides);
  return {rules,records:[],stats:seats.map(blankStats),players:seats.map((s,i)=>({...s, id:i,rank:null,insuranceState:'pending',releaseMisses:0,horses:Array.from({length:rules.horses},()=>({zone:'yard'}))})), turn:0,dice:[],phase:'roll',winner:null,round:1,log:['Ván mới bắt đầu.']};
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
  // mercyRelease is only for saves awaiting a manual launch in v0.17.1.
  const releaseAllowed=state.mercyRelease||canRelease(dice,r);
  const moves=[];
  const pair=dice.length===2&&dice[0]===dice[1];
  function homeMove(index,current,step){
    if(step<=current||step>6)return;
    if(p.horses.some(h=>h.zone==='home'&&h.step>current&&h.step<=step))return;
    moves.push({horse:index,kind:'home',step,capture:[]});
  }
  p.horses.forEach((h,i)=>{
    if(state.forcedHorse!=null&&state.forcedHorse!==i)return;
    if(h.zone==='yard'){
      if(releaseAllowed){const m=trackMove(state,p,h,i,0,true);if(m)moves.push(m);}
    } else if(h.zone==='track'&&h.progress<r.gateProgress){
      const remaining=r.gateProgress-h.progress,distances=new Set();
      if(sum<=remaining||!r.exactGate)distances.add(Math.min(sum,remaining));
      // A single face may be used for a double on the track, never to stop at the gate.
      if(pair&&dice[0]<remaining)distances.add(dice[0]);
      for(const distance of distances){
        const m=trackMove(state,p,h,i,h.progress+distance);if(m)moves.push(m);
      }
      // Crossing the gate is one continuous move. A kick on the track
      // must end there, so even the gate itself has to be clear.
      const entry=sum-remaining;
      if(r.dice===2&&entry>0&&entry<=6){
        const approach=trackMove(state,p,h,i,r.gateProgress);
        if(approach&&!approach.capture.length)homeMove(i,0,entry);
      }
    } else if(r.dice===1){
      homeMove(i,h.zone==='home'?h.step:0,dice[0]);
    } else if(h.zone==='track'){
      homeMove(i,0,sum);
    } else if(pair){
      homeMove(i,h.step,h.step+1);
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
 if(!oldBoard&&!oldInsurance&&!oldHome){
  // Recover a saved turn stuck on "choose a horse" with no legal target.
  if(state.phase==='move'&&!legalMoves(state).length)return {...state,phase:'pass'};
  return state;
 }
 const s=structuredClone(state);
 s.rules.homeMode=DEFAULT_RULES.homeMode;
 if(oldBoard){
  s.rules.gateProgress=GATE_PROGRESS;
  for(const p of s.players)for(const h of p.horses)if(h.zone==='track'){
   const n=h.progress+(oldGate===50?1:0);
   h.progress=n+Math.floor(n/13)+(n%13>=6?1:0);
  }
 }
 // Saves predating insurance cannot distinguish a past use from a natural
 // launch. Only grant a fresh use to seats that have not played yet.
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
// Pending = unused at zero, active = saved progress, done = spent this game.
// A horse in the home lane is off the track. Captures never change the count.
export function insuranceEligible(p){
  return p.insuranceState!=='done'&&p.horses.some(h=>h.zone==='yard')&&!p.horses.some(h=>h.zone==='track');
}
function firstRelease(s,p){
  const i=p.horses.findIndex(h=>h.zone==='yard');
  return i<0?null:trackMove(s,p,p.horses[i],i,0,true);
}
export function releaseAvailable(s,p){return !!firstRelease(s,p);}
function drawDice(count,rng){
  // The room supplies independent randomInt(6)/6 draws. Neither force nor
  // seat, difficulty, previous results or insurance enters the sampler.
  if(rng)return Array.from({length:count},()=>1+Math.floor(rng()*6));
  const bytes=new Uint8Array(count);
  globalThis.crypto.getRandomValues(bytes);
  for(let i=0;i<count;i++){
    // Reject only excess bytes, never a valid face. 252 = 42 * 6.
    while(bytes[i]>=252)globalThis.crypto.getRandomValues(bytes.subarray(i,i+1));
    bytes[i]=1+bytes[i]%6;
  }
  return Array.from(bytes);
}
function placeHorse(s,move,insured=false){
  const p=s.players[s.turn];
  recordMove(s,move,insured||!!s.mercyRelease);
  p.horses[move.horse]=move.kind==='home'?{zone:'home',step:move.step}:{zone:'track',progress:move.progress};
  if(move.kind==='release'&&(insured||s.mercyRelease)){
    p.releaseMisses=0;
    p.insuranceState='done';
  }
  for(const c of move.capture)s.players[c.player].horses[c.horse]={zone:'yard'};
}
function rollStep(state,rng){
  const s=structuredClone(state),p=s.players[s.turn];
  s.mercyRelease=false;
  // Resolve the launch and any kick BEFORE drawing either die. The same
  // horse stays locked through bonus rerolls until it moves or the turn ends.
  const eligible=insuranceEligible(p);
  const release=eligible&&missesOf(p)>=MERCY_MISSES?firstRelease(s,p):null;
  if(release){
    placeHorse(s,release,true);
    s.forcedHorse=release.horse;
    addLog(s,p.name+' tự động ra quân'+(release.capture.length?' và đá ngựa đối thủ':'')+'.');
  }
  s.dice=drawDice(s.rules.dice,rng);
  s.phase='move';
  const moves=legalMoves(s);
  recordRoll(s,!moves.length);
  if(eligible&&!release&&!moves.length){
    p.insuranceState='active';
    p.releaseMisses=Math.min(MERCY_MISSES,missesOf(p)+1);
  }
  s.lastRoll={player:s.turn,dice:[...s.dice],mercy:!!release};
  addLog(s,p.name+' tung '+s.dice.join(' + ')+'.');
  if(!moves.length){s.phase='pass';addLog(s,'Không có nước đi hợp lệ.');}
  return {state:s,release,moves};
}
export function rollDice(state,rng){
  return state.phase==='roll'?rollStep(state,rng).state:state;
}
function nextTurn(s,bonus){
  if(!bonus||s.phase!=='pass')delete s.forcedHorse;
  if(!bonus){
    // Preserve seat IDs for board positions, room membership and replay.
    do{
      s.turn=(s.turn+1)%s.players.length;
      if(s.turn===0)s.round++;
    }while(s.players[s.turn].rank);
  }
  s.phase='roll';s.dice=[];s.mercyRelease=false;
  return s;
}
export function passTurn(state){
  if(state.phase!=='pass')return state;
  const s=structuredClone(state),bonus=s.rules.bonusOnRelease&&canRelease(s.dice,s.rules);
  s.phase='move';
  if(legalMoves(s).length)return s;
  s.phase='pass';
  addLog(s,bonus?'Tự động tung tiếp.':'Tự động chuyển lượt.');
  return nextTurn(s,bonus);
}
// Server and offline use exactly the same resolution. A bounded batch protects
// requests from pathological RNG/blocked boards. If the entire batch qualifies
// without a move, leave a resumable pass; clients automatically continue it.
export function resolveRolls(state,rng,force=.4,maxRolls=6){
  let s=state;
  const rolls=[],events=[];
  const result=()=>({state:s,rolls,events});
  if(s.phase==='pass'){
    const actor=s.turn;
    s=passTurn(s);
    if(s.turn!==actor)return result();
  }
  for(let i=0;i<maxRolls&&s.phase==='roll';i++){
    const before=s,player=s.turn;
    const {state:rolled,release,moves}=rollStep(s,rng);
    s=rolled;
    if(release)events.push({type:'move',player,mercy:true,motion:describeMove(before,release,s)});
    const bonus=s.phase==='pass'&&s.rules.bonusOnRelease&&canRelease(s.dice,s.rules);
    const auto=s.forcedHorse!=null&&moves.length===1;
    const roll={player,dice:[...s.dice],force:i ? .36 : force,mercy:!!release,
      outcome:s.phase==='pass'?(bonus?'reroll':'advance'):auto?'auto':'move'};
    rolls.push(roll);
    events.push({type:'roll',...roll});
    if(auto){
      s=commitMove(rolled,moves[0]);
      events.push({type:'move',player,motion:describeMove(rolled,moves[0],s)});
      break;
    }
    if(s.phase!=='pass'||(bonus&&i===maxRolls-1))break;
    s=passTurn(s);
    if(!bonus)break;
  }
  return result();
}
// Older clients sent only the horse. Accept that only for a unique destination.
export function resolveMove(state,choice){
  return matchMove(legalMoves(state),choice);
}
export function matchMove(available,choice){
  const moves=available.filter(m=>m.horse===choice.horse);
  if(choice.kind===undefined&&choice.progress===undefined&&choice.step===undefined)
    return moves.length===1?moves[0]:null;
  return moves.find(m=>m.kind===choice.kind&&m.progress===choice.progress&&m.step===choice.step)??null;
}
export function applyMove(state,choice){
  const move=resolveMove(state,choice);
  return move?commitMove(state,move):state;
}
function commitMove(state,move){
  const s=structuredClone(state),p=s.players[s.turn];
  placeHorse(s,move);
  addLog(s,p.name+' · Ngựa'+(move.kind==='release'?' xuất chuồng':move.kind==='home'?' lên bậc '+move.step:' tiến '+(move.progress-state.players[state.turn].horses[move.horse].progress)+' ô')+(move.capture.length?' và đá '+move.capture.length+' ngựa đối thủ':'')+'.');
  const home=p.horses.filter(h=>h.zone==='home').map(h=>h.step).sort((a,b)=>a-b);
  if(home.length===s.rules.targetSteps.length&&home.every((step,i)=>step===s.rules.targetSteps[i])){
    p.rank=1+s.players.filter(player=>player.rank).length;
    s.records[0].rank=p.rank;
    if(p.rank===1)s.winner=p.id;
    addLog(s,p.name+' về hạng '+p.rank+'.');
    // Finishing takes precedence over bonus rolls, including doubles.
    if(p.rank<s.players.length-1)return nextTurn(s,false);
    const last=s.players.find(player=>!player.rank);
    if(last){
      last.rank=s.players.length;
      addLog(s,last.name+' xếp hạng '+last.rank+'.');
    }
    delete s.forcedHorse;
    s.phase='finished';
    return s;
  }
  return nextTurn(s,!!s.mercyRelease||(s.rules.bonusOnRelease&&canRelease(s.dice,s.rules))||(s.rules.bonusOnCapture&&move.capture.length>0));
}
export function botMove(state,level='medium',rng=Math.random){
  const moves=legalMoves(state);if(!moves.length)return null;
  if(level==='easy')return moves[Math.floor(rng()*moves.length)];
  const score=m=>m.kind==='home'?100+m.step:m.capture.length*40+(m.kind==='release'?22:(m.progress||0)*.4);
  return moves.map(m=>({m,score:score(m)+(level==='medium'?rng()*18:0)})).sort((a,b)=>b.score-a.score)[0].m;
}
