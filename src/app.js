import {crest,drawPodium} from './podium.js';
import {drawResults,updateResults} from './results.js';
import {fitName,nickname} from './names.js';
import {setupStickerGallery} from './sticker-picker.js';
import {setupChat} from './chat.js';
import {watching,waitingPosition} from './audience.js';
import {setupAudience,notifyRoom,reportRoom} from './room-ui.js';
import {COLORS,TRACK,LANE,position,SEGMENT_LENGTH} from './board.js';
import {standings,turnTitle,DEFAULT_COLOR,perspectiveTurns,viewerColor,viewPosition,viewYard,localSeats,availableColor,upgradeLocalDefault} from './view.js';
import {newGame,legalMoves,matchMove,resolveMove,resolveRolls,applyMove,botMove,upgradeBoardState,MERCY_MISSES,insuranceEligible,releaseAvailable} from './engine.js';
import {canRelease} from './rules.js';
import {DiceDisplay} from './dice.js';
import {PACE,revealDelay,captureStartAt,pollDelay,waitUntil} from './timing.js';
import {isCapture,presentationPlan} from './presentation.js';
import {phoneQuery,setupPhone,bindRollPress} from './phone.js';
import {RoomFeed} from './live.js';
import {OnlineClient,roomUpdate} from './online.js';
import {unlockSound,soundEnabled,toggleSound,podiumSound,homeSound,rollResultSound,captureSound} from './effects.js';
import {describeMove,motionOverrides,motionPieces,pieceKey} from './motion.js';
import {homeShortcut,previewGroups,previewRoute,routeDots,arrowPlacement,approachAngle,destinationArt} from './move-preview.js';
import {playMotion,turnEffect,kickCue} from './animation.js';
import {makeHorseArt,attachHorseBoard,restYaw} from './horse-art.js';
import {kickExample,milestoneExample,moveExample,insuranceExample} from './kick-demo.js';
import {showMarker} from './marker.js';
const $=id=>document.getElementById(id);
const celebratedRanks=new Set();
const RANK_DURATION=1800;
let resultTimer,rankTimer;
function clearRank(){
 clearTimeout(rankTimer);rankTimer=null;
 document.querySelectorAll('.rank-celebration').forEach(el=>el.remove());
}
function showResults(){
 if(rankTimer||state.phase!=='finished'||busy||room?.status==='lobby')return;
 $('showResult').hidden=false;
 if($('playersDialog').open)$('playersDialog').close();
 drawResults(state,room);
}
$('showResult').onclick=showResults;
$('resultClose').onclick=()=>$('resultDialog').close();
$('resultExit').onclick=()=>{
 $('resultDialog').close();
 if(demo)return;
 if(room)leave();else openSetup();
};
$('resultAgain').onclick=()=>{
 if(demo){location.assign('./');return;}
 if(room){
  if(watching(room))changeQueue();
  else send(room.me===room.hostId?'rematch':'ready');
  return;
 }
 const seats=state.players.map(({name,color,bot,level})=>({name,color,bot,level}));
 stopAnimations();state=newGame(seats,preset);buildBoard();render();
};
function celebrateRank(player,onDismiss){
 const rank=player.rank;if(![1,2,3].includes(rank))return;
 clearRank();
 podiumSound(rank);
 // A board decoration, never a dialog. The next player can already roll.
 const wrap=make('div','rank-celebration podium',$('board'));
 wrap.dataset.rank=rank;
 wrap.setAttribute('role','status');
 wrap.style.animationDuration=RANK_DURATION+'ms';
 const card=make('div','rank-card',wrap);
 drawPodium(card,rank,fitName(player.name));
 rankTimer=setTimeout(()=>{
  clearRank();
  if(demo)onDismiss?.();
  else if(lastWin)showResults();
 },RANK_DURATION);
}
const params=new URL(location.href).searchParams;
const demo=params.get('demo')==='kick'&&!params.has('room');
const stickerDemo=demo&&params.get('preview')==='stickers';
const phone=window.matchMedia(phoneQuery);
const onPhone=()=>!demo&&phone.matches;
$('brandArt').append(makeHorseArt(1));
$('roomCrest').append(makeHorseArt(1));
function localGame(){try{const saved=JSON.parse(localStorage.getItem('horse-race-vn-v1')||'null');if(saved?.state?.players?.length)return {...saved,state:upgradeLocalDefault(upgradeBoardState(saved.state))};}catch{}return {state:newGame(localSeats(),'vietnam'),preset:'vietnam'};}
let {state,preset}=localGame(),timer=null,busy=false,pending=false;
let recentRoom=null,frontPoll=null,restoreTimer=null,activePoll=null,refreshNeeded=false;
let playError='',room=null,frontRoom=null,frontColor=DEFAULT_COLOR,frontPicked=false,lobbyColor=DEFAULT_COLOR,lobbyIdentity='',pollTimer=null,epoch=0,frontRequest=0,boardSignature='';
const client=new OnlineClient(),diceDisplay=new DiceDisplay($('dice'));
let animationId=0,animationQueue=[],currentJob=null,animationAbort=null,lastTurn=null,lastWin=false;
const save=()=>{if(room||demo)return;try{localStorage.setItem('horse-race-vn-v1',JSON.stringify({state,preset}));}catch{}};
const css=(el,c)=>{el.style.setProperty('--team',c.hex);el.style.setProperty('--soft',c.soft);};
function place(el,r,c){el.style.top=(r/15*100)+'%';el.style.left=(c/15*100)+'%';}
const turnsForView=()=>perspectiveTurns(viewerColor(state,room));
const signature=()=>state.players.map(p=>p.color).join(',')+':'+turnsForView();
function placeAtCenter(el,pos,turns){const [r,c]=viewPosition(pos,turns);place(el,r+.5,c+.5);}
function make(tag,cls,parent,text){const el=document.createElement(tag);el.className=cls||'';if(text!==undefined)el.textContent=text;parent?.append(el);return el;}
function buildBoard(){
 const board=$('board'),turns=turnsForView();board.replaceChildren();
 board.dataset.viewerColor=String(viewerColor(state,room));
 ['red','yellow','blue','green'].forEach((name,i)=>board.style.setProperty('--team-'+name,COLORS[(i-turns+4)%4].hex));
 boardSignature=signature();
 COLORS.forEach((c,i)=>{
  const yard=make('div','yard'+(state.players.some(p=>p.color===i)?'':' inactive'),board);css(yard,c);place(yard,...viewYard(i,turns));
  yard.dataset.color=String(i);make('div','yard-inset',yard);make('div','yard-name',yard,c.name);
  const dots=make('div','yard-circles',yard);for(let j=0;j<4;j++)make('span','',dots);
 });
 TRACK.forEach((pos,i)=>{
   const team=Math.floor(i/SEGMENT_LENGTH),start=i%SEGMENT_LENGTH===0,gate=i%SEGMENT_LENGTH===SEGMENT_LENGTH-1;
   const cell=make('div','tile'+(start?' start':gate?' gate':''),board);place(cell,...viewPosition(pos,turns));css(cell,COLORS[team]);
   if(start)cell.title='Ô xuất chuồng '+COLORS[team].name;
   if(gate)cell.title='Cửa chuồng '+COLORS[(team+1)%COLORS.length].name;
 });
 const center=make('div','center',board);center.setAttribute('aria-hidden','true');place(center,7,7);
 LANE.forEach((lane,i)=>lane.forEach((pos,j)=>{const cell=make('div','tile lane'+(j===5?' six':''),board,String(j+1));cell.dataset.color=String(i);cell.dataset.lane=pos.join('-');place(cell,...viewPosition(pos,turns));css(cell,COLORS[i]);}));
 attachHorseBoard(board);
}
function myTurn(){return room?room.status==='playing'&&state.players[state.turn].memberId===room.me:!state.players[state.turn].bot;}
function canAct(){return !demo&&myTurn()&&!busy&&!pending&&!refreshNeeded;}
// Show every legal destination, and the full path for a focused/hovered
// horse (or the only possible path). Uses the same validated move as execution.
let selectedHorse=null,previewEvents=null;
// Use one snapshot for highlights, destination buttons and clicks. Older
// servers and local games do not supply a list of legal moves.
const movesForTurn=()=>room?.moves??legalMoves(state);
function moveLabel(move){
 const p=state.players[state.turn],distance=move.progress-p.horses[move.horse].progress;
 const label=move.kind==='home'?'Lên bậc '+move.step:move.kind==='release'?'Ra quân':
   move.progress===state.rules.gateProgress?'Vào cửa · '+distance+' ô':'Đi '+distance+' ô';
 return label+(move.capture.length?' · Đá '+move.capture.length:'');
}
function chooseMove(choice){
 if(!canAct()&&!(demo&&!busy))return;
 const move=matchMove(movesForTurn(),choice);
 if(!move)return;
 previewEvents?.abort();
 selectedHorse=null;
 const {horse,kind,progress,step}=move;
 if(demo){demoPlayChoice(move);return;}
 unlockSound();if(room)send('move',{horse,kind,progress,step});else localMove(move);
}
function selectHorse(index){
 selectedHorse=index;
 const panel=$('moveChoices');panel.replaceChildren();panel.hidden=index===null;
 if(index!==null){
  const options=movesForTurn().filter(m=>m.horse===index);
  options.sort((a,b)=>(a.step??a.progress)-(b.step??b.progress));
  for(const move of options){
   const button=make('button','choice',panel,moveLabel(move));
   button.type='button';button.dataset.landing=move.step??move.progress;button.onclick=()=>chooseMove(move);
  }
  const cancel=make('button','text-button',panel,'Hủy');
  cancel.type='button';cancel.onclick=()=>selectHorse(null);
 }
 renderPreviews();
}
function renderPreviews(valid){
 previewEvents?.abort();
 const board=$('board');
 board.querySelectorAll('.move-preview').forEach(el=>el.remove());
 if((!canAct()&&!(demo&&!busy))||state.phase!=='move'){
  selectedHorse=null;$('moveChoices').hidden=true;return;
 }
 previewEvents=new AbortController();
 const {signal}=previewEvents;
 const moves=(valid??movesForTurn()).filter(m=>selectedHorse===null||m.horse===selectedHorse);
 const groups=previewGroups(state,moves),turns=turnsForView(),p=state.players[state.turn];
 const sources=new Map(),markers=new Map();
 const targets=new Set(groups.map(({to})=>viewPosition(to.position,turns).join(',')));
 const targetAbove=(r,c)=>targets.has((r-1)+','+c);
 function cue(cls,pos){
  const el=make('span','move-preview '+cls,board);
  if(pos)placeAtCenter(el,pos,turns);
  el.setAttribute('aria-hidden','true');return el;
 }
 // Update only the decorative layer on hover. Replacing the buttons here
 // would lose keyboard focus and cancel clicks on a bobbing destination.
 let hovered=null,focused=null,trail=null;
 function update(){
  const active=hovered??focused,horse=active?.horse??selectedHorse,landing=active?.landing;
  const route=previewRoute(groups,horse,landing);
  for(const [i,halo] of sources)halo.classList.toggle('focused',i===horse);
  for(const [group,marker] of markers){
   const match=group.options.some(({move})=>move.horse===horse&&(landing==null||(move.step??move.progress)===landing));
   if(match&&group.options.length>1&&route)marker.style.setProperty('--approach',approachAngle(route,turns)+'deg');
   marker.classList.toggle('focused',match);
   marker.classList.toggle('dimmed',horse!=null&&!match);
  }
  trail?.remove();
  if(!route)return;
  const dots=routeDots(route,groups,turns,landing);
  if(dots.length){
   trail=cue('move-route',[7,7]);
   trail.innerHTML='<svg viewBox="0 0 1500 1500">'+
    dots.map(({x,y,radius,zone})=>'<circle class="path-dot '+zone+'" cx="'+x+'" cy="'+y+'" r="'+radius+'"/>').join('')+'</svg>';
  }
 }
 function inspect(el,horse,landing){
  const choice={horse,landing};
  el.addEventListener('pointerenter',()=>{hovered=choice;update();},{signal});
  el.addEventListener('pointerleave',()=>{if(hovered===choice){hovered=null;update();}},{signal});
  el.addEventListener('focus',()=>{if(el.matches(':focus-visible')){focused=choice;hovered=null;update();}},{signal});
  el.addEventListener('blur',()=>{if(focused===choice){focused=null;update();}},{signal});
  if(el.matches(':hover'))hovered=choice;
  if(el.matches(':focus-visible'))focused=choice;
 }
 for(const i of new Set(moves.map(m=>m.horse))){
  const token=board.querySelector('[data-horse="'+pieceKey(p.id,i)+'"]'),h=p.horses[i];
  const pos=position(p,h,i),[r,c]=viewPosition(pos,turns);
  token.toggleAttribute('data-target-above',targetAbove(r,c));
  const halo=cue('horse-halo'+(h.zone==='yard'?' yardpiece':''),pos);
  sources.set(i,halo);
  inspect(token,i);
  // Only a mouse over this horse can start the cue. Keep the hit box still.
  let hideHover=null;
  function startHover(event){
   if(event.pointerType!=='mouse'||event.buttons||hideHover||token.disabled||!canAct())return;
   const angle=h.zone==='yard'?0:arrowPlacement(state,previewRoute(groups,i),turns).angle;
   hideHover=showMarker(token,angle);
  }
  function stopHover(){
   hideHover?.();
   hideHover=null;
  }
  token.addEventListener('pointerenter',startHover,{signal});
  token.addEventListener('pointermove',startHover,{signal});
  for(const type of ['pointerleave','pointerdown','pointercancel']){
   token.addEventListener(type,stopHover,{signal});
  }
  window.addEventListener('blur',stopHover,{signal});
  signal.addEventListener('abort',stopHover,{once:true});
 }
 for(const group of groups){
  const {options,to}=group,single=options.length===1;
  const marker=make(single?'button':'span','move-preview move-target',board);
  markers.set(group,marker);placeAtCenter(marker,to.position,turns);
  if(options.some(({move})=>move.capture.length)){
   marker.classList.add('capture-target');
   marker.innerHTML=kickCue;
  }else{
   if(to.zone==='home')marker.classList.add('home-target');
   marker.innerHTML=destinationArt;
   const [r,c]=viewPosition(to.position,turns);
   const angle=approachAngle(options[0].preview,turns);
   marker.style.setProperty('--approach',angle+'deg');
   if(r===0||angle===90||targetAbove(r,c)){
    const right=angle===0||(angle!==180&&c>=7&&c<14);
    marker.style.setProperty('--pointer',right?'90deg':'-90deg');
   }
  }
  if(single){
   const {move}=options[0];
   marker.type='button';marker.setAttribute('aria-label','Ngựa '+(move.horse+1)+' · '+moveLabel(move));
   marker.onclick=()=>chooseMove(move);inspect(marker,move.horse,move.step??move.progress);
  }else marker.setAttribute('aria-hidden','true');
 }
 if(selectedHorse!==null)for(const button of $('moveChoices').querySelectorAll('.choice')){
  inspect(button,selectedHorse,Number(button.dataset.landing));
 }
 update();
}
function renderHorses(){
 const board=$('board'),turns=turnsForView();const valid=movesForTurn(),human=canAct()||(demo&&!busy);
 const activeKeys=new Set(),overrides=motionOverrides(currentJob?[currentJob,...animationQueue]:animationQueue);
 const hidden=new Set(currentJob?.type==='move'&&!currentJob.intro?motionPieces(currentJob.motion).map(p=>pieceKey(p.player,p.horse)):[]);
 state.players.forEach(p=>p.horses.forEach((h,i)=>{
   const key=pieceKey(p.id,i);activeKeys.add(key);let token=board.querySelector('[data-horse="'+key+'"]');
   if(!token){token=make('button','horse',board);token.append(makeHorseArt(p.color,true));token.dataset.horse=key;token.type='button';css(token,COLORS[p.color]);}
   const visual=overrides.get(key);
   const options=p.id===state.turn?valid.filter(m=>m.horse===i):[],move=options[0];
   const classes='horse'+((visual?.zone||h.zone)==='yard'?' yardpiece':'')+(visual?' motion-wait':'')+(hidden.has(key)?' motion-hidden':'')+(move&&human?' valid':'');
   if(token.className!==classes)token.className=classes;
   token.disabled=!(move&&human);token.setAttribute('aria-label',p.name+' - Ngựa '+(i+1)+(move?' (nước đi hợp lệ)':''));
   const pos=visual?.position||position(p,h,i),[r,c]=viewPosition(pos,turns);place(token,r+.5,c+.5);
   const yaw=String(restYaw({zone:visual?.zone||h.zone,position:pos},p.color,turns));
   if(token.dataset.yaw!==yaw)token.dataset.yaw=yaw;
   token.style.zIndex=String(move&&human?35:5+Math.floor(r));
   token.onclick=()=>{
    if(!move||!canAct())return;
    if(options.length===1)chooseMove(move);
    else selectHorse(selectedHorse===i?null:i);
   };
 }));
 board.querySelectorAll('[data-horse]').forEach(el=>{if(!activeKeys.has(el.dataset.horse))el.remove();});
 renderPreviews(valid);
 return valid;
}
function localMove(move){
 const before=state,after=applyMove(before,move);
 if(after===before)return;
 const motion=describeMove(before,move,after);state=after;enqueue([{type:'move',motion}]);
}
function moveMessage(motion){
 if(!motion.captures.length)return motion.kind==='release'?'Ngựa xuất phát!':motion.kind==='home'?'Ngựa đang lên chuồng…':`Đang đi ${motion.path.length-1} ô…`;
 const player=id=>state.players[id];
 const isMe=id=>room?player(id).memberId===room.me:!player(id).bot&&player(id).name==='Bạn';
 const actor=isMe(motion.player)?'Bạn':player(motion.player).name;
 const names=motion.captures.map(c=>isMe(c.player)?'bạn':player(c.player).name);
 return (names.length>1?'Đá đôi! ':'')+actor+' đá ngựa của '+names.join(' và ')+' về chuồng!';
}
function render(){
 if(!busy&&room?.status!=='lobby')chat.history(state);
 clearTimeout(timer);save();
 if(boardSignature!==signature())buildBoard();
 const valid=renderHorses();
 if(!busy)diceDisplay.show(state.dice.length?state.dice:state.lastRoll?.dice||[],state.rules.dice,!state.dice.length&&!!state.lastRoll);
 const visualPlayer=currentJob?.type==='move'?currentJob.motion.player:currentJob?.player;
 const p=state.players[visualPlayer??state.turn]||state.players[state.turn],over=state.phase==='finished'&&!busy,mine=busy?(room?p.memberId===room.me:!p.bot):myTurn(),bonus=state.phase==='pass'&&state.rules.bonusOnRelease&&canRelease(state.dice,state.rules);
 $('round').textContent='Vòng '+state.round;
 const rows=standings(state,over);
 // Show each place only after the finishing horse has landed on this device.
 const pendingFinishes=new Set([currentJob,...animationQueue].filter(job=>job?.motion?.kind==='home').map(job=>job.motion.player));
 const rankVisible=pl=>pl.rank&&(over||pl.rank<rows.length&&!pendingFinishes.has(pl.id));
 const placed=rows.filter(rankVisible).length;
 const leader=over?state.players[state.winner]:p;
 const humans=rows.filter(pl=>!pl.bot);
 const viewer=room?rows.find(pl=>pl.memberId===room.me):humans.length===1?humans[0]:null;
 const result=viewer?.rank?'Bạn xếp hạng '+viewer.rank+'/'+rows.length+'.':'Ván đấu đã kết thúc.';
 $('playersTitle').textContent=over?'Bảng xếp hạng':'Người chơi';
 const label=$('turnLabel'),name=$('turnName');
 const launching=currentJob?.mercy&&currentJob.type==='move';
 label.classList.toggle('launching',!!launching);
 const caption=over?'Hạng 1':launching?'Bảo hiểm ra quân':'Đến lượt';
 if(label.textContent!==caption)label.textContent=caption;
 if(name.textContent!==leader.name)name.textContent=leader.name;
 name.title=leader.name;
 name.dataset.color=String(leader.color);
 name.dataset.size=turnTitle(leader.name,over).size;
 $('turnCard').classList.toggle('is-winner',over);
 for(const yard of $('board').querySelectorAll('.yard')){
  yard.classList.toggle('on-turn',!over&&Number(yard.dataset.color)===p.color);
  yard.classList.toggle('winner',over&&Number(yard.dataset.color)===state.players[state.winner].color);
 }
 const mode=(room?'Online · ':'')+state.rules.dice+' xúc xắc · '+state.rules.horses+' ngựa';
 $('modeLabel').textContent=!over&&placed&&room?.status!=='lobby'?'Đang tranh hạng '+(placed+1):mode;
 const moving=busy&&currentJob?.type==='move';
 const resolving=currentJob?.type==='roll'&&currentJob.revealed;
 const rollMessage=resolving?(currentJob.outcome==='reroll'?'Kẹt nước · Gieo lại…':currentJob.outcome==='advance'?'Không có nước đi · tự động chuyển lượt…':currentJob.outcome==='auto'?'Ngựa vừa ra sẽ tự đi theo kết quả.':''):'';
 $('hint').textContent=playError||(over?result:busy?(moving?moveMessage(currentJob.motion):rollMessage||'Xúc xắc đang lăn…'):$('dice').classList.contains('awaiting')?'Xúc xắc đang lăn…':pending?'Đang đồng bộ…':room&&room.status==='lobby'?'Đang chờ mọi người vào phòng.':state.phase==='roll'?(mine?'':p.bot?'Máy chuẩn bị tung xúc xắc…':'Chờ '+fitName(p.name,15)+' tung xúc xắc.'):state.phase==='pass'?(bonus?'Tự động tung tiếp…':'Tự động chuyển lượt…'):mine?(state.forcedHorse!=null?'Chọn ô đích cho ngựa vừa ra quân.':state.mercyRelease?'Chọn ngựa ra quân rồi tung tiếp.':'Chọn ngựa hoặc ô đích đang phát sáng.'):p.bot?'Máy đang chọn nước đi…':'Chờ '+fitName(p.name,15)+' chọn ngựa.');
 if(currentJob?.intro&&!playError)$('hint').textContent=launching?'Tự động ra quân':'Đã ra quân · Chuẩn bị gieo';
 const action=$('action');
 const trayOnly=onPhone()&&!over&&(busy||state.phase==='roll'||state.phase==='pass');
 action.hidden=moving||trayOnly;
 action.textContent=trayOnly?'':room?.status==='lobby'?'Đang ở phòng chờ':over?(room&&room.hostId!==room.me?'Chờ chủ phòng':'Chơi ván mới'):busy?(resolving&&currentJob.outcome==='advance'?'Đang chuyển lượt…':resolving&&currentJob.outcome==='reroll'?'Sắp tung tiếp…':resolving&&currentJob.outcome==='auto'?'Sắp di chuyển…':'Đang tung…'):$('dice').classList.contains('awaiting')?'Đang tung…':state.phase==='roll'?'Giữ để tung':state.phase==='pass'?'Đang xử lý lượt…':state.forcedHorse!=null?'Chọn ô đích':'Chọn ngựa trên bàn';
 action.disabled=busy||refreshNeeded||room?.status==='lobby'?true:over?(!!room&&room.hostId!==room.me)||pending:!canAct()||state.phase!=='roll';
 if(charging)chargeStyle(true);
 if(!over&&!busy&&viewer?.rank&&room?.status!=='lobby')action.textContent='Bạn đã về hạng '+viewer.rank;
 const shortcut=canAct()&&homeShortcut(state,valid);
 if(shortcut){
  if(!playError)$('hint').textContent=shortcut.hint;
  action.textContent=shortcut.label;
  action.disabled=false;
 }
 if(watching(room)&&room.status!=='lobby'){
  action.hidden=false;
  action.disabled=pending||refreshNeeded;
  action.textContent=waitingPosition(room)?'Hủy đăng ký':'Chơi ván sau';
  if(!busy&&!playError&&!refreshNeeded)$('hint').textContent=waitingPosition(room)?'Đang xem · Chờ chỗ #'+waitingPosition(room):over?'Ván đã kết thúc.':'Đang xem · Lượt '+fitName(p.name,15);
 }
 $('powerArea').hidden=onPhone() ? !canCharge() : !(state.phase==='roll'&&mine&&!busy);
 $('rollTray').disabled=!onPhone()||!canCharge();
 const mercy=$('mercyStatus');
 const insured=p.insuranceState==='active'&&insuranceEligible(p);
 let message='';
 if(launching)message='';
 else if(currentJob?.mercy||state.forcedHorse!=null)message='Bảo hiểm · Chỉ đi ngựa vừa ra quân';
 else if(!over&&insured){
   if(state.mercyRelease)message='Bảo hiểm ra quân';
   else if(p.releaseMisses>=MERCY_MISSES)message=releaseAvailable(state,p)?'Bảo hiểm '+MERCY_MISSES+'/'+MERCY_MISSES+' · Tự ra quân trước lần tung tới.':'Ô xuất phát đang bị chặn · giữ bảo hiểm';
   else message='Bảo hiểm ra quân '+(p.releaseMisses||0)+'/'+MERCY_MISSES;
 }
 if(onPhone()&&insured&&state.phase==='roll'&&!busy&&p.releaseMisses>=MERCY_MISSES){
  message=releaseAvailable(state,p)?'Bảo hiểm '+MERCY_MISSES+'/'+MERCY_MISSES+' · Tự ra quân':'Ô bị chặn · Giữ bảo hiểm';
 }
 mercy.hidden=!message;
 mercy.textContent=message;
 const meter=!onPhone()&&insured&&!busy&&!over&&state.phase==='roll'&&p.releaseMisses<MERCY_MISSES;
 mercy.classList.toggle('meter',meter);
 if(meter){
  mercy.textContent='';
  make('span','',mercy,'Bảo hiểm ra quân');
  const pips=make('span','insurance-pips',mercy);
  pips.setAttribute('aria-hidden','true');
  for(let i=0;i<MERCY_MISSES;i++)make('i',i<p.releaseMisses?'lit':'',pips);
  make('b','',mercy,p.releaseMisses+'/'+MERCY_MISSES);
 }
 $('players').replaceChildren();
 rows.forEach(pl=>{
   const current=over?pl.id===state.winner:room?.status!=='lobby'&&pl.id===p.id;
   const row=make('div','player-card'+(current?' active':''),$('players'));
   css(row,COLORS[pl.color]);
   row.dataset.color=String(pl.color);
   make('div','avatar',row).append(makeHorseArt(pl.color));
   const info=make('div','player-info',row);
   const name=make('div','player-heading',info);
   const isMe=room&&pl.memberId===room.me;
   const bot=pl.bot&&!/^Máy(?:\s|$)/i.test(pl.name)?' (Máy)':'';
   make('strong','',name,pl.name+(isMe?' (Bạn)':bot)).title=pl.name;
   if(current&&!over)make('span','turn-tag',name,'Đến lượt');
   else if(rankVisible(pl)){
    row.dataset.rank=String(pl.rank);
    make('span','rank-tag',name,'Hạng '+pl.rank);
   }
   const steps=pl.horses.filter(h=>h.zone==='home').map(h=>h.step).sort((a,b)=>a-b);
   const count=steps.length+'/'+state.rules.horses;
   const homeCount=make('small','home-count',info,count);
   make('span','count-label',homeCount,' trong chuồng');
   homeCount.title=count+' trong chuồng';
   if(!over&&!pl.rank&&pl.insuranceState!=='done'){
    const paused=!insuranceEligible(pl);
    const insurance=make('small','player-insurance',info);
    make('span','insurance-label',insurance,'Bảo hiểm ');
    make('span','',insurance,pl.releaseMisses+'/'+MERCY_MISSES);
    if(paused)make('span','insurance-paused',insurance,' · Tạm dừng');
    insurance.title=insurance.textContent;
   }
   const lane=make('div','player-lane',row);
   lane.setAttribute('role','img');
   lane.title=steps.length?'Ngựa ở bậc '+steps.join(', '):'Chưa có ngựa trong chuồng';
   lane.setAttribute('aria-label',lane.title);
   for(let step=1;step<=LANE[pl.color].length;step++){
     make('span',steps.includes(step)?'occupied':'',lane,String(step));
   }
 });
 chat.restoreBubbles();

 if(!busy&&room?.status!=='lobby'){
   const turnKey=(room?.code||'local')+':'+state.turn;
   if(lastTurn!==null&&turnKey!==lastTurn)turnEffect($('turnCard'));lastTurn=turnKey;
   $('showResult').hidden=!over||!!rankTimer;
   if(over&&!lastWin&&!demo){
    clearTimeout(resultTimer);
    if(!rankTimer)resultTimer=setTimeout(showResults,100);
   }
   if(over&&$('resultDialog').open){
    updateResults(room);
    if(playError)$('resultStatus').textContent=playError;
    $('resultExit').disabled=pending||refreshNeeded;
    $('resultAgain').disabled||=pending||refreshNeeded;
   }
   lastWin=over;
 }
 const noDialog=!$('setup').open&&!$('rulesDialog').open&&!$('onlineDialog').open;
 if(!demo&&!over&&!busy&&!pending&&!refreshNeeded&&state.phase==='pass'&&noDialog&&(!room||myTurn())){
   // Only a legacy in-progress turn or a very long automatic reroll chain
   // reaches this state. Continue without requiring user input.
   timer=setTimeout(()=>{if(room)send('pass',{force:.36});else resolveLocal(.36);},PACE.resumePass);
 }else if(!room&&p.bot&&!over&&!busy&&!pending&&noDialog){
   timer=setTimeout(()=>{if(state.phase==='roll')startRoll(.5);else{const move=botMove(state,p.level);if(move)localMove(move);}},PACE.botThink);
 }
}
// Serialize dice and horse motion. Server state is authoritative; visual state
// stays at each event's origin until that event is presented.
function stopAnimations(){
 clearTimeout(resultTimer);clearRank();
 if($('resultDialog').open)$('resultDialog').close();
 celebratedRanks.clear();
 animationId++;animationAbort?.abort();diceDisplay.cancel();animationQueue=[];currentJob=null;animationAbort=null;busy=false;lastTurn=null;lastWin=false;
}
function enqueue(jobs){
 if(!jobs.length){render();return;}
 const capture=jobs.find(isCapture);
 if(capture)$('board').dataset.lastCaptureReceived=String(capture.id??'local');
 const plan=presentationPlan(currentJob,animationQueue,jobs,document.hidden);
 if(plan.interrupt)stopAnimations();
 animationQueue=plan.jobs;
 if(!currentJob&&!animationQueue.length){busy=false;render();return;}
 busy=true;
 if(!currentJob)runAnimation();else render();
}
async function runAnimation(){
 if(currentJob||!animationQueue.length)return;
 const generation=animationId;const job=animationQueue.shift();currentJob=job;busy=true;animationAbort=new AbortController();
 try{
   if(job.mercy){
     job.intro=true;render();
     const moving=job.type==='move',delay=moving?PACE.insuranceIntro:PACE.insuranceLanded;
     const now=()=>client.serverNow();
     const start=moving&&job.startAt?job.startAt+delay:now()+delay;
     await waitUntil(start,now,animationAbort.signal);
     if(generation!==animationId)return;
     job.intro=false;
     if(moving)job.startAt=start;
   }
   if(job.type==='roll'){
     const playback=diceDisplay.roll(job.dice,job.force,job.at?client.serverNow()-job.at:0);render();await playback;
     if(generation!==animationId)return;
     rollResultSound(job.dice,job.outcome,animationAbort.signal);
     if(job.outcome&&job.outcome!=='move'){job.revealed=true;render();await new Promise(resolve=>setTimeout(resolve,revealDelay(job.outcome,!!room)));}
   }else{render();await playMotion($('board'),job.motion,animationAbort.signal,turnsForView(),{id:job.id,startAt:job.startAt,now:()=>client.serverNow()});}
 }catch(e){console.warn('Không thể hiển thị hiệu ứng:',e);}
 finally{
   if(generation===animationId){
     if(job.motion?.kind==='home'){
      const finisher=state.players[job.motion.player];
      if(finisher?.rank&&finisher.rank<state.players.length&&!celebratedRanks.has(finisher.id)
       &&!animationQueue.some(e=>e.motion?.player===finisher.id&&e.motion.kind==='home')){
       celebratedRanks.add(finisher.id);celebrateRank(finisher);
      }
     }
     currentJob=null;animationAbort=null;
     if(animationQueue.length)runAnimation();else{busy=false;render();}
   }
 }
}
function resolveLocal(force){
 const result=resolveRolls(state,undefined,force);state=result.state;
 enqueue(result.events);
}
function startRoll(force=.35){
 if(busy||pending||refreshNeeded||state.phase!=='roll'||(room&&!myTurn()))return;
 if(room){send('roll',{force});return;}
 resolveLocal(force);
}
let charging=false,chargeStart=0,chargeFrame=0,power=0;
function paintPower(value){
 power=value;
 const percent=Math.round(value*100),bar=$('powerBar');
 bar.style.setProperty('--level',(value*100)+'%');
 if(bar.getAttribute('aria-valuenow')!==String(percent)){
  bar.setAttribute('aria-valuenow',String(percent));
  $('powerPercent').textContent=percent+'%';
 }
}
function tick(now){
 if(!charging)return;
 const phase=((now-chargeStart)/800)%2;
 paintPower(Math.max(.08,phase<=1?phase:2-phase));
 chargeFrame=requestAnimationFrame(tick);
}
function chargeStyle(active){
 $('powerArea').classList.toggle('charging',active);
 $('action').classList.toggle('charging',active&&!onPhone());
 if(!onPhone())$('action').textContent=active?'Thả để tung':'Giữ để tung';
}
function canCharge(){
 return canAct()&&state.phase==='roll';
}
const finishCharge=bindRollPress(
 [$('action'),$('rollTray')],onPhone,
 button=>canCharge()&&button===$(onPhone()?'rollTray':'action'),
 ()=>{
  unlockSound();charging=true;chargeStart=performance.now();
  paintPower(.1);chargeStyle(true);
  chargeFrame=requestAnimationFrame(tick);
 },
 launch=>{
  charging=false;cancelAnimationFrame(chargeFrame);chargeStyle(false);
  const force=power;paintPower(0);
  if(launch&&canCharge())startRoll(force);
 }
);
$('rollTray').onclick=()=>{
 if(!onPhone()||charging||!canCharge())return;
 unlockSound();startRoll(.5);
};
window.addEventListener('blur',()=>finishCharge(false));
$('action').onclick=()=>{
 if(charging||refreshNeeded)return;
 unlockSound();
 if(watching(room)){changeQueue();return;}
 if(state.phase==='finished'){if(room)send('rematch');else openSetup();return;}
 if(!canAct())return;
 if(state.phase==='roll'){if(!onPhone())startRoll(.35);return;}
 const shortcut=homeShortcut(state,movesForTurn());
 if(shortcut)chooseMove(shortcut.move);
};
// Each gesture is an opportunity to unlock/resume audio (including keyboard joins
// and mobile browsers returning from the background).
document.addEventListener('pointerdown',unlockSound,{capture:true});
document.addEventListener('keydown',unlockSound,{capture:true});
function showSound(enabled){
 $('sound').setAttribute('aria-pressed',String(enabled));
 $('sound').title=enabled?'Tắt âm thanh':'Bật âm thanh';
}
showSound(soundEnabled());
$('sound').onclick=()=>showSound(toggleSound());
function seats(){
 const count=Number($('count').value),area=$('seatSettings');area.replaceChildren();
 localSeats(count).forEach(({color,name:defaultName,bot},i)=>{
   const row=make('div','seat',area);row.dataset.color=color;
   const dot=make('i','',row);dot.style.background=COLORS[color].hex;
   const name=make('input','',row);name.value=defaultName;name.maxLength=512;name.setAttribute('aria-label','Tên người chơi '+(i+1));
   const type=make('select','',row);type.setAttribute('aria-label','Loại người chơi '+(i+1));type.add(new Option('Người','human'));type.add(new Option('Máy','bot'));type.value=bot?'bot':'human';
   type.onchange=()=>{if(name.value.startsWith('Máy')||name.value==='Bạn')name.value=type.value==='bot'?'Máy '+COLORS[color].name:COLORS[color].name;};
 });
}
function openSetup(){clearTimeout(timer);$('setup').showModal();$('preset').value=preset;$('count').value=String(state.players.length);seats();}
$('count').onchange=seats;$('new').onclick=()=>{if(room){askLeave('Rời chế độ online','Bạn có muốn trở về chơi trên máy không?');}else openSetup();};$('closeSetup').onclick=()=>$('setup').close();
$('setup').addEventListener('close',render);
$('setupForm').onsubmit=e=>{e.preventDefault();clearTimeout(timer);stopAnimations();preset=$('preset').value;const config=[...$('seatSettings').children].map(row=>({color:Number(row.dataset.color),name:fitName(row.querySelector('input').value)||nickname(),bot:row.querySelector('select').value==='bot',level:$('difficulty').value}));state=newGame(config,preset);buildBoard();$('setup').close();render();};
$('rulesButton').onclick=()=>{
 clearTimeout(timer);
 const r=state.rules,two=r.dice===2,root=$('ruleText');
 root.replaceChildren();
 function section(title,...lines){
  make('h3','',root,title);
  const list=make('ul','',root);
  for(const text of lines)if(text)make('li','',list,text);
 }
 const release=two?'đôi hoặc 1 + 6':'1 hoặc 6';
 section('Ra quân',
  'Mỗi người có '+r.horses+' ngựa, tung '+r.dice+' xúc xắc. Lực tung chỉ đổi hiệu ứng, không đổi kết quả.',
  'Tung ra '+release+' thì được ra quân'+(r.bonusOnRelease?' và được tung thêm, dù bạn chọn đi con nào.':'.'),
  r.capture?'Ô xuất phát đang có ngựa của bạn thì chưa ra thêm được. Nếu là ngựa đối thủ, bạn đá nó về bãi.':'Chỉ được ra quân khi ô xuất phát trống.');
 section('Đi quân',
  two?'Mỗi lượt đi một con, bằng tổng hai viên.':'Mỗi lượt đi một con theo số chấm vừa tung.',
  two&&'Ra đôi thì có thể đi một hoặc hai chặng bằng số trên một viên. Ví dụ đôi 3, đi 3 ô hoặc 6 ô.',
  r.blockPassing?'Không được vượt qua ngựa khác hay dừng chung ô với ngựa của mình.':'Không được dừng chung ô với ngựa của mình.',
  'Có nước đi thì bắt buộc phải đi. Không đi được thì tự mất lượt'+(r.bonusOnRelease?', trừ khi được tung thêm.':'.'));
 if(r.capture)section('Đá ngựa',
  'Dừng đúng ô có ngựa đối thủ thì đá nó về bãi.'+(r.bonusOnCapture?' Đá ngựa được thêm lượt.':' Đá ngựa không được thêm lượt.'),
  two&&'Ra đôi, đá được ở chặng đầu thì dừng tại đó, trừ khi chặng hai cũng đá được. Ví dụ đôi 2, nếu đối thủ ở cả ô thứ 2 và thứ 4 thì được chọn đá một hoặc cả hai.');
 const track='Đường chạy dài '+TRACK.length+' ô, cuối đường là cửa chuồng. ';
 if(two)section('Lên chuồng',
  track+'Tổng hai viên vừa đủ thì dừng ở cửa, không được tính riêng một viên.',
  'Tổng lớn hơn thì đi thẳng vào chuồng, số dư là bậc được lên (tối đa 6), miễn là đường tới cửa và ô cửa đang trống. Ví dụ còn 3 ô, tung 2 + 3 thì lên bậc 2.',
  'Đang đứng ở cửa thì lên bậc bằng tổng hai viên. Tổng lớn hơn 6 thì chưa lên được.',
  'Đã ở trong chuồng thì ra đôi mới được leo thêm 1 bậc, nếu bậc đó đang trống. Cặp 1 + 6 không tính là đôi.');
 else section('Lên chuồng',
  track+'Bạn phải dừng đúng cửa trước khi vào chuồng.',
  'Đang đứng ở cửa thì tung được số nào, lên bậc đó nếu đường trống.',
  'Đã ở trong chuồng thì chỉ được lên bậc cao hơn theo số vừa tung. Không được vượt qua ngựa khác.');
 section('Về đích',
  'Đưa ngựa vào đủ các bậc '+r.targetSteps.join(', ')+' là về đích.',
  'Về trước xếp hạng trên và ngừng tung, những người còn lại chơi tiếp. Người cuối cùng nhận hạng chót.');
 section('Bảo hiểm ra quân',
  'Mỗi người được dùng một lần trong một ván.',
  'Khi còn ngựa trong bãi mà không có con nào trên đường chạy, mỗi lần tung không đi được cộng 1 điểm. Điểm không mất khi bạn tự ra quân hoặc bị đá.',
  'Đủ '+MERCY_MISSES+' điểm, lần tung kế tiếp game tự cho một con ra trước khi gieo. Lượt đó chỉ được đi con vừa ra.');
 $('rulesDialog').showModal();
 $('rulesDialog').scrollTop=0;
};
$('closeRules').onclick=()=>$('rulesDialog').close();$('rulesDialog').addEventListener('close',render);

// Online rooms
function error(message=''){ $('onlineError').textContent=message; }
function notice(message){if($('onlineDialog').open)error(message);else{playError=message;$('hint').textContent=message;}}
function showDialog(){clearTimeout(timer);if(!$('onlineDialog').open)$('onlineDialog').showModal();}
function shareURL(){const url=new URL(location.href);url.searchParams.set('room',room.code);return url.href;}
function setURL(code){const url=new URL(location.href);if(code)url.searchParams.set('room',code);else url.searchParams.delete('room');history.replaceState(null,'',url);}
function nameCache(name){try{localStorage.setItem('horse-player-name',name);}catch{}}
function cachedName(){try{return localStorage.getItem('horse-player-name')||'';}catch{return '';}}
function colorPicker(target,selected,taken,onPick){
 const el=$(target);el.replaceChildren();
 COLORS.forEach((c,i)=>{const button=make('button','color-option'+(selected===i?' selected':''),el);button.type='button';button.disabled=taken.includes(i);button.setAttribute('aria-pressed',String(selected===i));css(button,c);make('span','',button).append(makeHorseArt(i));make('span','',button,c.name);button.onclick=()=>onPick(i);});
}
let checking=false,invite=false,seatColor=-1;
const validCode=code=>/^[A-HJ-NP-Z2-9]{6}$/.test(code);
function renderFront(){
 const found=frontRoom,taken=found?.players.map(p=>p.color)||[];
 const resume=$('resumeRoom'),code=$('joinCode').value.trim().toUpperCase();
 const saved=validCode(code)&&OnlineClient.tokenFor(code);
 const rejoin=saved&&!$('joinOther').checked;
 const closed=found?.status==='closed',full=taken.length===4;
 const watchOnly=found&&!closed&&!rejoin&&(full||found.status!=='lobby');
 const live=found?.status==='playing',done=found?.status==='finished';
 resume.hidden=!recentRoom||!!code||!OnlineClient.tokenFor(recentRoom);
 resume.disabled=pending;
 if(!resume.hidden)resume.textContent='Vào lại phòng '+recentRoom;
 $('onlineTitle').textContent=found?'Phòng '+found.code:invite?'Vào phòng':'Chơi cùng bạn bè';
 $('joinOtherLabel').hidden=!saved;
 if(!saved)$('joinOther').checked=false;
 $('joinCode').disabled=pending;$('onlineName').disabled=pending||!!rejoin;
 $('frontStatus').textContent=checking?'Đang tìm…':closed?'Đã đóng':live?'Đang chơi':done?'Đã kết thúc':full?'Đủ người':found?'Đang chờ':'6 ký tự';
 $('roomEntry').dataset.state=live?'live':closed?'closed':found?'open':'empty';
 const roster=$('frontRoster');roster.hidden=!found;roster.replaceChildren();
 if(found){
  const summary=make('div','roster-summary',roster);
  make('strong','',summary,taken.length+'/4 người chơi');
  make('span','',summary,(found.viewerCount||0)+' người xem');
  const list=make('div','roster-grid',roster);
  for(const p of found.players){
   const cell=make('div','roster-chip',list);css(cell,COLORS[p.color]);
   make('i','',cell);make('span','',cell,p.name);cell.title=p.name+' · '+COLORS[p.color].name;
  }
 }
 $('frontHorse').hidden=!!(watchOnly||rejoin||closed);
 $('freeColors').textContent=found?(4-taken.length)+' màu trống':'';
 $('entryHint').textContent=closed?'Phòng này đã đóng. Hãy nhập mã khác.':rejoin?'Bạn có thể quay lại bằng tên đã lưu.':
  watchOnly?(live?'Ván đang diễn ra. Vào xem, thả cảm xúc và đăng ký chơi ván sau.':done?'Xem kết quả và đăng ký chơi khi chủ phòng mở lại bàn.':'Bàn đã đủ 4 người. Vào xem để chờ chỗ trống.'):
  found?'Chọn màu còn trống để chơi hoặc vào xem cùng bạn bè.':'Nhập mã để tham gia hoặc tạo phòng mới và mời bạn bè.';
 $('joinRoom').textContent=pending?'Đang kết nối…':rejoin?'Vào lại phòng':watchOnly?(done?'Xem kết quả':'Vào xem'):'Vào phòng';
 $('joinRoom').hidden=!code&&!invite;
 $('joinRoom').disabled=pending||checking||closed||!validCode(code)||(!found&&!rejoin);
 $('watchRoom').hidden=!found||closed||!!watchOnly||!!rejoin;
 $('watchRoom').disabled=pending;
 $('createRoom').hidden=!!code||invite;
 $('createRoom').className='primary';
 $('createRoom').disabled=pending;
 if(!frontPicked||taken.includes(frontColor)){frontPicked=false;frontColor=availableColor(taken);}
 colorPicker('onlineColors',frontColor,taken,i=>{frontPicked=true;frontColor=i;renderFront();});
}
async function inspectCode(code){
 const id=++frontRequest;frontRoom=null;checking=validCode(code);renderFront();
 if(!checking)return;
 try{
  const summaryClient=new OnlineClient();summaryClient.use(code);
  const found=await summaryClient.request();
  if(id!==frontRequest||room)return;
  frontRoom=found;error();
 }catch(e){if(id===frontRequest&&!room)error(e.message);}
 finally{if(id===frontRequest&&!room){checking=false;renderFront();}}
}
function watchFront(){
 clearTimeout(frontPoll);if(room||!$('onlineDialog').open)return;
 frontPoll=setTimeout(async()=>{const code=$('joinCode').value.trim().toUpperCase();if(!room&&$('onlineDialog').open&&!pending&&/^[A-HJ-NP-Z2-9]{6}$/.test(code)){
  try{const summaryClient=new OnlineClient();summaryClient.use(code);const found=await summaryClient.request();if(!room&&$('joinCode').value===code&&(!frontRoom||frontRoom.version<found.version)){frontRoom=found;renderFront();}}catch{}
 }watchFront();},1800);
}
function showFront(code=''){
 invite=!!code;checking=false;frontRequest++;frontRoom=null;frontPicked=false;frontColor=DEFAULT_COLOR;$('joinOther').checked=false;$('createRoom').hidden=!!code;$('onlineFront').hidden=false;$('lobby').hidden=true;$('onlineTitle').textContent=code?'Vào phòng '+code:'Chơi cùng bạn bè';$('joinCode').value=code;$('onlineName').value=cachedName();error();renderFront();showDialog();if(code)inspectCode(code);watchFront();
}
function drawLobby(){
 if(!room)return;
 const viewer=watching(room),waiting=waitingPosition(room);
 const me=[...room.players,...(room.viewers||[])].find(p=>p.id===room.me);
 const isHost=room.hostId===room.me,lobby=room.status==='lobby',space=lobby&&room.players.length<4;
 const taken=room.players.filter(p=>p.id!==room.me).map(p=>p.color);
 $('onlineFront').hidden=true;$('lobby').hidden=false;
 $('onlineTitle').textContent=lobby?'Phòng chờ':viewer?'Đang xem':'Thông tin phòng';$('roomCode').textContent=room.code;
 const status=lobby?(isHost?'Bạn là chủ phòng.':'Chờ chủ phòng bắt đầu.'):room.status==='finished'?'Ván đã kết thúc.':'Ván đang diễn ra.';
 const note=space?'Chọn màu để vào chơi.':waiting?'Bạn đang chờ ở vị trí '+waiting+'.':lobby?'Bàn đã đủ người. Đăng ký để chờ chỗ trống.':'Đăng ký để vào chơi khi chủ phòng mở lại bàn.';
 $('lobbyInfo').textContent=room.players.length+'/4 người chơi · '+(viewer?note:status);
 const rows=$('lobbyPlayers');rows.replaceChildren();
 room.players.forEach(p=>{
  const row=make('div','lobby-player',rows);css(row,COLORS[p.color]);
  make('div','avatar',row).append(makeHorseArt(p.color));
  make('strong','',row,p.name+(p.id===room.me?' (Bạn)':''));
  make('small','',row,p.id===room.hostId?'Chủ phòng':p.ready?'Sẵn sàng':COLORS[p.color].name);
  if(lobby&&isHost&&p.id!==room.me){
   const stand=make('button','seat-release',row,'Cho xem');
   stand.disabled=pending;
   stand.onclick=()=>{askLeave('Nhường chỗ trên bàn','Chuyển '+p.name+' sang người xem?',()=>send('stand',{id:p.id}),'Chuyển sang xem');};
  }
 });
 const views=$('viewerList');views.replaceChildren();views.hidden=!room.viewers?.length;
 if(!views.hidden){
  make('strong','',views,'Người xem · '+room.viewers.length);
  const list=make('div','viewer-tags',views);
  for(const v of room.viewers){
   const n=room.queue.indexOf(v.id)+1;
   make('span',n?'queued':'',list,v.name+(v.id===room.me?' (Bạn)':'')+(n?' · Chờ #'+n:''));
  }
 }
 $('viewerTools').hidden=!viewer;$('seatPicker').hidden=!space;
 if(viewer&&space){
  if(seatColor<0||taken.includes(seatColor))seatColor=availableColor(taken);
  colorPicker('seatColors',seatColor,taken,i=>{seatColor=i;drawLobby();});
 }
 $('viewerJoin').textContent=space?'Vào chơi':waiting?'Hủy đăng ký':lobby?'Đăng ký chờ chỗ':'Chơi ván sau';
 $('viewerJoin').disabled=pending||refreshNeeded;
 $('lobbyProfile').hidden=!me;$('lobbyColorControls').hidden=!lobby||viewer;
 if(me){
  const identity=me.id+':'+me.name+':'+me.color+':'+viewer;
  if(lobbyIdentity!==identity){$('lobbyName').value=me.name;lobbyColor=me.color;lobbyIdentity=identity;}
  if(!viewer&&lobby){
   if(taken.includes(lobbyColor))lobbyColor=availableColor(taken);
   colorPicker('lobbyColors',lobbyColor,taken,i=>{lobbyColor=i;drawLobby();});
  }
  $('saveProfile').textContent=lobby&&!viewer?'Lưu tên và màu':'Lưu tên';
 }
 $('lobbyPresetLabel').hidden=!lobby||!isHost;
 if($('lobbyPreset').dataset.room!==room.code||!lobby){$('lobbyPreset').value=room.preset;$('lobbyPreset').dataset.room=room.code;}
 $('startRoom').hidden=!lobby||!isHost;$('startRoom').disabled=pending||refreshNeeded||room.players.length<2;
 $('standRoom').hidden=!lobby||isHost||viewer;$('standRoom').disabled=pending;
 $('backToTable').hidden=lobby;
 $('saveProfile').disabled=pending||refreshNeeded;$('leaveRoom').disabled=pending;
 $('onlineButton').textContent=onPhone()?room.code:'Phòng '+room.code;$('onlineButton').title='Phòng '+room.code;$('new').textContent='Rời phòng';
}
function openInfo(){if(room){drawLobby();showDialog();}}
async function postAudience(action,body){
 if(!room||refreshNeeded)return;
 if(action==='react'){chat.send(body.emoji,true);return;}
 const id=epoch;
 try{
  const next=await client.request(action,{...body,eventId:room.eventId});
  if(id===epoch&&!refreshNeeded)accept(next);
 }catch(e){if(id===epoch&&action!=='presence')notifyRoom(e.message);}
}
const chat=stickerDemo?null:setupChat(()=>room?.game?room:null,client,()=>onPhone(),()=>feed.connected);
const updateAudience=setupAudience(()=>room,postAudience,openInfo);
function changeQueue(){
 if(!watching(room)||pending||refreshNeeded)return;
 if(room.status==='lobby'&&room.players.length<4)send('takeSeat',{color:seatColor});
 else send('queue',{join:!waitingPosition(room)});
}
$('viewerJoin').onclick=changeQueue;
$('standRoom').onclick=()=>send('stand');
$('backToTable').onclick=()=>$('onlineDialog').close();
function accept(next,refresh=false){
 const update=roomUpdate(room,next,{refresh,hidden:document.hidden,backlog:animationQueue.length});
 if(!update)return;
 const {initial,reset,snap,events}=update;
 const old=room,previous=state;
 room=next;
 updateAudience(room);chat.sync(initial||refresh);
 if(room.status==='closed'){resetOnline(true);notifyRoom('Chủ phòng đã đóng phòng.');return;}
 if(old&&!refresh&&!document.hidden)reportRoom(old,room);
 if(!initial&&!refresh&&old.eventId===room.eventId&&old.status===room.status&&room.status!=='lobby'&&
    JSON.stringify(old.players)===JSON.stringify(room.players)){
  // Reactions must not reset a pressed tray, selection or an animation.
  if($('onlineDialog').open)drawLobby();
  if(watching(room)&&waitingPosition(old)!==waitingPosition(room))render();
  return;
 }
 playError='';
 if(initial){setURL(room.code);error();}
 if(snap||old?.eventId!==room.eventId){
  finishCharge(false);selectedHorse=null;$('moveChoices').hidden=true;
 }
 if(initial||room.status==='lobby'||$('onlineDialog').open)drawLobby();
 if(room.status==='lobby'){
  if(initial||old.status!=='lobby'){stopAnimations();showDialog();}
  render();return;
 }
 if(!room.game)return;
 state=room.game;preset=room.preset;
 if(reset){
  $('onlineDialog').close();boardSignature='';
  if(watching(room))notifyRoom('Bạn đang xem · Có thể đăng ký chơi ván sau.');
 }
 if(snap){if(busy||reset)stopAnimations();render();return;}
 const jobs=[];
 for(const e of events){
   if(e.type==='roll')jobs.push({type:'roll',at:jobs.length?0:e.at,dice:e.dice,force:e.force,outcome:e.outcome,mercy:e.mercy,player:state.players.find(p=>p.memberId===e.actor)?.id});
   else if(e.type==='move'){
     // Old rooms may contain events sent by the prior deployment.
     let motion=e.motion;
     if(!motion&&events.length===1&&previous.phase==='move'){
       const move=resolveMove(previous,e);
       if(move&&previous.players[previous.turn].memberId===e.actor)motion=describeMove(previous,move,state);
     }
     if(motion)jobs.push({type:'move',motion,mercy:e.mercy,id:e.id,startAt:motion.captures?.length?captureStartAt(e):jobs.length?0:e.at});
   }
 }
 enqueue(jobs);
}
// Push, POST replies and fallback GETs all pass through roomUpdate. It
// rejects delayed versions and deduplicates the actor's own roll by event id.
const feed=new RoomFeed(next=>{
 if(!room||refreshNeeded||document.hidden||next.version<=room.version)return;
 if(next.eventId!==room.eventId)$('dice').classList.remove('awaiting');
 cancelPoll();
 accept(next);
 schedulePoll();
},connected=>{
 if(!refreshNeeded)schedulePoll(connected?undefined:0);
 if(connected)chat.read();
},entry=>chat.receive([entry]));
function cancelPoll(){
 clearTimeout(pollTimer);
 activePoll?.abort();activePoll=null;
}
function schedulePoll(delay){
 clearTimeout(pollTimer);
 if(!room||activePoll||pending||document.hidden)return;
 if(!refreshNeeded)feed.start(client,()=>room);
 // Keep an occasional consistency check for missed publications.
 const interval=feed.connected&&!refreshNeeded?4000:pollDelay(room.status,myTurn(),false);
 pollTimer=setTimeout(poll,delay??interval);
}
function resync(){
 feed.stop();
 finishCharge(false);
 if(!room){
  if(restoreTimer&&!pending&&!document.hidden){clearTimeout(restoreTimer);restore();}
  return;
 }
 cancelPoll();clearTimeout(timer);
 refreshNeeded=true;
 if(busy)stopAnimations();
 if($('onlineDialog').open)drawLobby();
 playError='Đang đồng bộ lại bàn cờ…';
 render();
 if(!pending&&!document.hidden)poll();
}
async function poll(){
 clearTimeout(pollTimer);
 if(!room||activePoll||pending||document.hidden)return;
 const controller=activePoll=new AbortController();
 const started=performance.now(),full=refreshNeeded;
 let retry;
 try{
  const cursor=full?{}:{version:room.version,eventId:room.eventId};
  const next=await client.request(null,cursor,controller.signal);
  if(activePoll!==controller)return;
  if(full&&(next?.me!==room.me||next.code!==room.code||next.version<room.version))throw new Error('Đang đồng bộ lại bàn cờ…');
  refreshNeeded=false;
  if(full)error();
  // A newer version found only by GET indicates a buffering proxy or a
  // missed publication. Reopen the stream while fast polling takes over.
  if(next&&next.version>room.version&&feed.connected)feed.stop();
  accept(next,full);
 }catch(e){
  if(activePoll!==controller)return;
  if(e.status===401||e.status===404){const code=room.code;resetOnline(true);showFront(code);error(e.message);return;}
  if(feed.connected&&!full)return;
  refreshNeeded=true;finishCharge(false);
  playError='Đang kết nối lại với phòng…';
  if($('onlineDialog').open){drawLobby();error(playError);}
  render();
  retry=900;
 }finally{
  if(activePoll===controller){
   activePoll=null;
   // Count the request time toward the interval instead of adding it again.
   schedulePoll(retry??(feed.connected?undefined:Math.max(80,pollDelay(room.status,myTurn(),false)-(performance.now()-started))));
  }
 }
}
document.addEventListener('visibilitychange',resync);
window.addEventListener('online',resync);
window.addEventListener('pagehide',()=>{feed.stop();cancelPoll();});
window.addEventListener('pageshow',event=>{if(event.persisted)resync();});
async function send(action,body={}){
 if(!room||pending||refreshNeeded)return;
 cancelPoll();
 const current=epoch;pending=true;playError='';
 // Dispatch before rebuilding the board, especially on slower phones.
 const request=client.request(action,{...body,version:room.version,eventId:room.eventId});
 $('dice').classList.toggle('awaiting',action==='roll');
 error();render();
 if($('onlineDialog').open)drawLobby();
 try{
  const next=await request;
  if(current!==epoch)return;
  $('dice').classList.remove('awaiting');
  if(action==='leave'){resetOnline(true);notifyRoom('Bạn đã rời phòng.');return;}
  if(action==='profile')notifyRoom('Đã lưu thông tin.');
  accept(next,refreshNeeded);
 }catch(e){
  if(current!==epoch)return;
  $('dice').classList.remove('awaiting');
  // The server may have committed a move before the response was lost.
  // Read back its state; never resend a roll or a move automatically.
  if(['roll','move','pass','start','rematch'].includes(action)||!e.status||e.status>=500)refreshNeeded=true;
  notice(e.message);
 }finally{
  if(current===epoch){
   pending=false;
   if(refreshNeeded)resync();
   else{render();schedulePoll();}
   if($('onlineDialog').open)drawLobby();
  }
 }
}
function resetOnline(forget){
 feed.stop();$('dice').classList.remove('awaiting');
 if(!forget&&room?.game)recentRoom=room.code;
 else if(recentRoom===room?.code)recentRoom=null;
 epoch++;cancelPoll();clearTimeout(restoreTimer);restoreTimer=null;refreshNeeded=false;stopAnimations();pending=false;finishCharge(false);
 playError='';if(forget)client.forget();client.use(null,null);room=null;updateAudience(null);chat.sync(true);seatColor=-1;lobbyIdentity='';setURL(null);
 const local=localGame();state=local.state;preset=local.preset;boardSignature='';$('onlineButton').textContent='Chơi online';$('new').textContent='Ván mới';
 if($('onlineDialog').open)$('onlineDialog').close();render();
}
function leave(){if((room?.status==='lobby'||room?.status==='finished'||watching(room))&&!refreshNeeded)send('leave');else resetOnline(false);}
async function connect(action){
 if(pending)return;const name=fitName($('onlineName').value);
 const code=$('joinCode').value.trim().toUpperCase();if(action!=='create'&&!validCode(code)){error('Nhập mã phòng gồm 6 ký tự.');return;}
 const token=action==='join'&&!$('joinOther').checked?OnlineClient.tokenFor(code):null;

 if(action!=='watch'&&frontColor<0&&!token){error('Không còn màu ngựa trống.');return;}
 epoch++;clearTimeout(restoreTimer);restoreTimer=null;pending=true;renderFront();error();clearTimeout(timer);if(name)nameCache(name);
 try{
  client.use(action==='create'?null:code,token);
  let next;
  if(action==='join'&&client.token){
   try{next=await client.request();}
   catch(e){
    if(e.status===401||e.status===404)client.forget();
    if(e.status!==401)throw e;
   }
  }
  next||=await client.request(action,{name,color:frontColor,preset:'vietnam'});
  const identity=[...next.players,...(next.viewers||[])].find(p=>p.id===next.me);
  if(identity){nameCache(identity.name);if(!name&&!token)notifyRoom('Tên của bạn là '+identity.name);}
  accept(next);
 }catch(e){error(e.message);if(action!=='create')inspectCode(code).then(()=>{if(!room)error(e.message);});}
 finally{pending=false;renderFront();render();drawLobby();schedulePoll();}
}
$('onlineButton').onclick=()=>{if(room){drawLobby();showDialog();}else showFront(new URL(location.href).searchParams.get('room')||'');};$('onlineClose').onclick=()=>$('onlineDialog').close();
$('onlineDialog').addEventListener('close',()=>{
 clearTimeout(frontPoll);
 if(!room&&restoreTimer){
  clearTimeout(restoreTimer);restoreTimer=null;epoch++;client.use(null,null);pending=false;playError='';
 }
 render();
});
$('resumeRoom').onclick=()=>{$('joinCode').value=recentRoom;$('joinOther').checked=false;connect('join');};
$('createRoom').onclick=()=>connect('create');$('joinRoom').onclick=()=>{
 const code=$('joinCode').value.trim().toUpperCase();
 const rejoin=!$('joinOther').checked&&OnlineClient.tokenFor(code);
 connect(!rejoin&&frontRoom&&(frontRoom.status!=='lobby'||frontRoom.players.length===4)?'watch':'join');
};
$('watchRoom').onclick=()=>connect('watch');
$('joinOther').onchange=renderFront;
$('joinCode').oninput=()=>{$('joinOther').checked=false;invite=false;const code=$('joinCode').value.toUpperCase();$('joinCode').value=code;error();inspectCode(code);};
$('saveProfile').onclick=()=>{const name=$('lobbyName').value.trim();if(!name){error('Nhập tên người chơi.');return;}nameCache(name);send('profile',room?.status==='lobby'?{name,color:lobbyColor}:{name});};
$('startRoom').onclick=()=>send('start',{preset:$('lobbyPreset').value});
$('leaveRoom').onclick=()=>{if(room?.status==='lobby'||room?.status==='finished')leave();else askLeave('Rời bàn chơi','Bạn có thể mở lại link để tiếp tục với phiên cũ.');};
$('copyRoom').onclick=async()=>{try{await navigator.clipboard.writeText(shareURL());$('copyRoom').textContent='Đã sao chép';setTimeout(()=>$('copyRoom').textContent='Sao chép link',1500);}catch{prompt('Sao chép link phòng:',shareURL());}};
async function restore(){
 const code=new URL(location.href).searchParams.get('room')?.toUpperCase();
 if(!code||room||pending)return;
 const token=OnlineClient.tokenFor(code);
 if(!token){showFront(code);return;}
 const current=++epoch;
 client.use(code,token);
 pending=true;clearTimeout(timer);render();
 try{
  const next=await client.request();
  if(current===epoch){restoreTimer=null;accept(next);}
 }catch(e){
  if(current!==epoch)return;
  if(e.status===401||e.status===404){
   restoreTimer=null;client.forget();showFront(code);error(e.message);
  }else{
   // Keep the saved seat during transient failures, including a page reload.
   if(!$('onlineDialog').open)showFront(code);
   error('Đang kết nối lại với phòng…');
   restoreTimer=setTimeout(restore,1200);
  }
 }finally{
  if(current===epoch){
   pending=false;render();schedulePoll();
   if($('onlineDialog').open){if(room)drawLobby();else renderFront();}
  }
 }
}
let demoPlayChoice=()=>{};
function setupKickDemo(){
 document.body.classList.add('kick-demo');
 document.querySelector('.board-head').append($('round'));
 document.querySelector('h1').textContent='Demo hiệu ứng';
 $('new').hidden=true;$('onlineButton').textContent='Vào chơi';$('onlineButton').onclick=()=>location.assign('./');
 const main=document.querySelector('main'),controls=$('boardFoot');
 const prizes=make('section','demo-prizes');
 main.prepend(prizes);
 const head=make('div','demo-heading',prizes);
 make('h2','',head,'Vinh danh');
 const label=make('label','',head,'Tên hiển thị');
 const demoName=make('input','demo-player-name',label);
 demoName.value='Hùng';demoName.maxLength=512;demoName.placeholder='Tên người chơi';demoName.setAttribute('aria-label','Tên người chơi demo');
 const medals=make('div','demo-medals',prizes);
 const actions=make('div','demo-actions',prizes);
 controls.replaceChildren();main.append(controls);
 const tabs=make('div','demo-tabs',controls);
 const caption=make('p','demo-caption',controls,'Chọn một hiệu ứng để chạy thử.');caption.setAttribute('role','status');
 const buttons=[];
 const rankEffect=(rank,name=demoName.value.trim()||'Hùng')=>{
  celebrateRank({name,rank},rank===3?()=>previewResults(name):undefined);
 };
 const load=before=>{state=before;selectedHorse=null;buildBoard();renderHorses();diceDisplay.show(state.dice,state.rules.dice);$('round').textContent=state.dice.join(' + ')||'Demo';};
 const run=async(label,fn)=>{
  if(busy)return;clearRank();unlockSound();busy=true;buttons.forEach(b=>b.disabled=true);caption.textContent=label;
  try{await fn();}catch(e){caption.textContent='Không thể chạy demo: '+e.message;}
  finally{busy=false;buttons.forEach(b=>b.disabled=false);renderHorses();}
 };
 const showStage=()=>{
  const stage=document.querySelector('.play-area'),box=stage.getBoundingClientRect();
  if(box.top<0||box.bottom>innerHeight)stage.scrollIntoView({block:'start'});
 };
 // The gallery is above the board on phones. Keep the medal in sight on rotation.
 window.addEventListener('resize',()=>{
  if($('board').querySelector('.podium'))showStage();
 });
 const motion=async(example,rank)=>{
  showStage();
  load(example.before);currentJob={type:'move',motion:example.motion};renderHorses();
  try{await playMotion($('board'),example.motion,new AbortController().signal,turnsForView(),{startAt:Date.now()+420});}
  finally{state=example.after;currentJob=null;renderHorses();}
  if(rank)rankEffect(rank);
 };
 demoPlayChoice=move=>run(moveLabel(move),()=>{const before=state,after=applyMove(before,move);return motion({before,after,motion:describeMove(before,move,after)});});
 const action=(parent,text,fn,style='outline')=>{
  const b=make('button',style,parent,text);b.type='button';buttons.push(b);
  b.onclick=()=>{
   controls.querySelector('.selected')?.classList.remove('selected');
   if(controls.contains(b))b.classList.add('selected');
   run(text,fn);
  };
  return b;
 };
 const groups=[];
 const group=(title,items)=>{
  const tab=make('button','',tabs,title);
  const panel=make('div','demo-group',controls);
  groups.push({tab,panel});buttons.push(tab);
  tab.onclick=()=>{
   clearRank();
   for(const item of groups){
    item.panel.hidden=item.tab!==tab;
    item.tab.setAttribute('aria-pressed',String(item.tab===tab));
   }
   controls.querySelector('.selected')?.classList.remove('selected');
   caption.textContent=title==='Âm thanh'?'Chọn tình huống để nghe thử.':'Chọn một hiệu ứng để chạy thử.';
  };
  for(const [text,fn] of items)action(panel,text,fn);
  return panel;
 };
 group('Nước đi',[
 ['Chọn ngựa / ô đích',()=>{load(moveExample('track').before);showStage();}],
 ['Đi 5 ô',()=>motion(moveExample('track'))],['Đến cửa chuồng',()=>motion(moveExample('gate'))],['Vào chuồng',()=>motion(moveExample('entry'))],['Lên bậc 6',()=>motion(milestoneExample(true))]]);
 group('Đá ngựa',[
 ['Ra quân',()=>motion(milestoneExample(false))],['Ra quân đá ngay',()=>motion(milestoneExample(false,true))],['Đá một quân',()=>motion(kickExample(false))],['Đá đôi',()=>motion(kickExample(true))]]);
 const roll=async(dice,outcome='move')=>{
  load(moveExample('track').before);
  $('dice').scrollIntoView({block:'nearest'});
  await diceDisplay.roll(dice,.5,0);
  $('round').textContent=dice.join(' + ');
  rollResultSound(dice,outcome);
 };
 const rolls=group('Xúc xắc',[
  ['Tung thường',()=>roll([2,3])],['Tung đôi',()=>roll([3,3])],
  ['Đôi 6',()=>roll([6,6])],['Tung 1–6',()=>roll([1,6])],
  ['Không có nước đi',async()=>{await roll([2,3],'advance');caption.textContent='Không có nước đi · chuyển lượt';}],
  ['Tung tiếp',async()=>{await roll([1,6],'reroll');caption.textContent='Kẹt nước · Gieo lại…';await pause(revealDelay('reroll',true));await roll([3,4]);}],
  ['Chuyển lượt',async()=>{turnEffect(controls);caption.textContent='Đến lượt người chơi tiếp theo';}]]);
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 action(rolls,'Bảo hiểm ra quân',async()=>{
  const example=insuranceExample();
  showStage();load(example.launch.before);
  caption.textContent='Bảo hiểm 5/5 · Ra quân và đá ngựa';
  await pause(PACE.insuranceIntro);
  await motion(example.launch);
  await pause(PACE.insuranceLanded);
  caption.textContent='Gieo xúc xắc';
  $('dice').scrollIntoView({block:'nearest'});
  await diceDisplay.roll(example.dice,.5,0);
  await pause(revealDelay('auto',true));
  caption.textContent='2 + 3 · Ngựa vừa ra tiến 5 ô';
  await motion(example.move);
 });
 rolls.prepend($('dice'));
 const sounds=group('Âm thanh',[
  ['Ra đôi',()=>rollResultSound([3,3])],['Ra đôi 6',()=>rollResultSound([6,6])],
  ['Ra 1–6',()=>rollResultSound([1,6])],['Đá đôi · Cú thứ hai',()=>captureSound(true)],
  ['Kẹt · Mất lượt',()=>rollResultSound([2,3],'advance')],['Kẹt · Tung lại',()=>rollResultSound([1,6],'reroll')],
  ...Array.from({length:6},(_,i)=>['Bậc '+(i+1),()=>homeSound(i+1)])
 ]);
 const previewResults=thirdName=>{
  const match=moveExample('rank',3).after;
  if(thirdName)match.players[0].name=fitName(thirdName);
  else match.players[1].name=fitName(demoName.value)||'Hùng';
  match.round=42;
  match.stats=match.players.map((p,i)=>({rolls:53-i*3,kicks:[3,7,5,2][i],hit:[5,2,4,6][i],low:i%3,blocked:6+i,insurance:i%2}));
  match.records=[{round:42,id:0,dice:[2,2],kind:'home',step:3,horse:0,rank:3},{round:41,id:3,horse:2,kind:'track',distance:4,dice:[1,3],victims:[[0,0]]}];
  drawResults(match,null,true);
 };
 for(const rank of [1,2,3]){
  const button=action(medals,'Top '+rank,()=>motion(moveExample('rank',rank),rank),'demo-medal');
  button.dataset.rank=rank;
  button.insertAdjacentHTML('afterbegin',crest(rank,'sample-'+rank));
 }
 action(actions,'Bảng xếp hạng',previewResults,'primary').setAttribute('aria-haspopup','dialog');
 const gallery=make('a','demo-sticker-link',controls,'Xem bộ sticker ↗');
 gallery.href='?demo=kick&preview=stickers';
 const preview=params.get('preview');
 const panel=preview==='sound'?sounds:preview==='dice'?rolls:null;
 (groups.find(g=>g.panel===panel)||groups[0]).tab.click();
 load(moveExample('track').before);
 if(panel)controls.scrollIntoView({block:'nearest'});
 if(preview==='results')previewResults();
 else if(/^top[123]$/.test(preview)){
  showStage();
  rankEffect(Number(preview.at(-1)),'Bạn');
 }
}
if(stickerDemo)setupStickerGallery();
else if(demo)setupKickDemo();
else{
 setupPhone($,phone,()=>{finishCharge(false);chat.layout();if(room)drawLobby();render();});
 buildBoard();render();restore();
}

function askLeave(title,message,confirmAction=leave,label='Rời bàn'){
 const dialog=$('leaveConfirm');
 if(dialog.open)return;
 const currentRoom=room?.code;
 $('leaveConfirmTitle').textContent=title;
 $('leaveConfirmMessage').textContent=message;
 dialog.querySelector('[value=leave]').textContent=label;
 dialog.returnValue='cancel';
 dialog.addEventListener('close',()=>{if(dialog.returnValue==='leave'&&room?.code===currentRoom)confirmAction();},{once:true});
 dialog.showModal();
}
