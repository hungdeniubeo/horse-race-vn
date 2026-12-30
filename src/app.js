import {COLORS,TRACK,LANE,position} from './board.js';
import {newGame,legalMoves,rollDice,applyMove,passTurn,botMove} from './engine.js';
const $=id=>document.getElementById(id);
const defaultSeats=()=>COLORS.map((c,i)=>({color:i,name:i===0?'Bạn':'Máy '+c.name,bot:i!==0,level:'medium'}));
let preset='vietnam',state=newGame(defaultSeats(),preset),timer=null,busy=false;
try{const saved=JSON.parse(localStorage.getItem('horse-race-vn-v1')||'null');if(saved?.state?.players?.length){state=saved.state;preset=saved.preset;}}catch{}
const save=()=>{try{localStorage.setItem('horse-race-vn-v1',JSON.stringify({state,preset}));}catch{}};
const css=(el,c)=>{el.style.setProperty('--team',c.hex);el.style.setProperty('--soft',c.soft);};
function place(el,r,c){el.style.top=(r/15*100)+'%';el.style.left=(c/15*100)+'%';}
function make(tag,cls,parent,text){const el=document.createElement(tag);el.className=cls||'';if(text!==undefined)el.textContent=text;parent?.append(el);return el;}
function buildBoard(){
 const board=$('board');board.replaceChildren();
 COLORS.forEach((c,i)=>{
  const yard=make('div','yard'+(state.players.some(p=>p.color===i)?'':' inactive'),board);css(yard,c);place(yard,...c.home);
  make('div','yard-name',yard,c.name);
  const dots=make('div','yard-circles',yard);for(let j=0;j<4;j++)make('span','',dots);
 });
 TRACK.forEach((pos,i)=>{
   const gate=i%13===11;
   const cell=make('div','tile'+(i%13===0?' start':gate?' gate':''),board,i%13===0?'➜':gate?'◆':'');place(cell,...pos);css(cell,COLORS[Math.floor(i/13)]);
   if(i%13===0)cell.title='Ô xuất chuồng '+COLORS[Math.floor(i/13)].name;
 });
 const center=make('div','center',board);make('div','center-inner',center,'♛');
 LANE.forEach((lane,i)=>lane.forEach((pos,j)=>{const cell=make('div','tile lane',board,String(j+1));place(cell,...pos);css(cell,COLORS[i]);}));
}
function renderHorses(){
 const board=$('board');const valid=legalMoves(state),human=!state.players[state.turn].bot&&!busy;
 const activeKeys=new Set();
 state.players.forEach(p=>p.horses.forEach((h,i)=>{
   const key=p.id+'-'+i;activeKeys.add(key);let token=board.querySelector('[data-horse="'+key+'"]');
   if(!token){token=make('button','horse',board,'♞');token.dataset.horse=key;token.type='button';make('span','horse-num',token,String(i+1));}
   token.className='horse'+(h.zone==='yard'?' yardpiece':'');css(token,COLORS[p.color]);
   const move=p.id===state.turn&&valid.find(m=>m.horse===i);
   if(move&&human)token.classList.add('valid');
   token.disabled=!(move&&human);token.setAttribute('aria-label',p.name+' - Ngựa '+(i+1)+(move?' (nước đi hợp lệ)':''));
   const [r,c]=position(p,h,i);place(token,r+.5,c+.5);
   token.onclick=()=>{if(move&&human){state=applyMove(state,move);render();}};
 }));
 board.querySelectorAll('.horse').forEach(el=>{if(!activeKeys.has(el.dataset.horse))el.remove();});
}
const pips={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
function drawDice(){
 const area=$('dice');area.replaceChildren();area.classList.toggle('rolling',busy);
 for(let n=0;n<state.rules.dice;n++){const v=state.dice[n],die=make('div','die'+(!v?' blank':''),area);die.setAttribute('aria-label',v?'Mặt '+v:'Chưa tung');for(let i=0;i<9;i++)make('i',pips[v||1].includes(i)?'on':'',die);}
}
function render(){
 clearTimeout(timer);save();renderHorses();drawDice();
 const p=state.players[state.turn],over=state.phase==='finished';
 $('round').textContent='Vòng '+state.round;
 $('turnLabel').textContent=over?'CHIẾN THẮNG':'ĐẾN LƯỢT';
 $('turnName').textContent=over?state.players[state.winner].name+' thắng!':p.name;
 $('turnName').style.color=COLORS[p.color].soft;
 $('modeLabel').textContent=state.rules.dice+' xúc xắc · '+state.rules.horses+' ngựa';
 $('hint').textContent=over?'Ván đấu đã kết thúc.':busy?'Đang tung xúc xắc…':state.phase==='roll'?(p.bot?'Máy chuẩn bị tung xúc xắc…':'Tung xúc xắc để bắt đầu lượt.'):state.phase==='pass'?'Không có nước đi hợp lệ.':(p.bot?'Máy đang chọn nước đi…':'Chọn một quân ngựa có viền vàng để di chuyển.');
 const action=$('action');action.textContent=over?'Chơi ván mới':state.phase==='roll'?'Tung xúc xắc':state.phase==='pass'?'Tiếp tục':'Chọn ngựa trên bàn';action.disabled=!over&&(p.bot||busy||state.phase==='move');
 $('players').replaceChildren();
 state.players.forEach((pl)=>{
   const row=make('div','player-card'+(pl.id===state.turn?' active':''),$('players'));css(row,COLORS[pl.color]);
   make('div','avatar',row,'♞');const info=make('div','player-info',row);make('strong','',info,pl.name);
   const home=pl.horses.filter(h=>h.zone==='home').length;make('small','',info,(pl.bot?'Máy':'Người chơi')+' · '+home+'/'+state.rules.horses+' về chuồng');
   const prog=make('div','progress',row);for(let i=0;i<state.rules.horses;i++)make('span',i<home?'done':'',prog);
 });
 $('log').replaceChildren();state.log.forEach(s=>make('p','',$('log'),s));
 if(p.bot&&!over&&!busy&&!$('setup').open&&!$('rulesDialog').open){
   timer=setTimeout(()=>{if(state.phase==='roll')startRoll();else if(state.phase==='pass'){state=passTurn(state);render();}else{const move=botMove(state,p.level);if(move){state=applyMove(state,move);render();}}},750);
 }
}
function startRoll(){if(busy||state.phase!=='roll')return;busy=true;render();timer=setTimeout(()=>{state=rollDice(state);busy=false;render();},350);}
$('action').onclick=()=>{if(state.phase==='finished')openSetup();else if(state.phase==='roll')startRoll();else if(state.phase==='pass'){state=passTurn(state);render();}};
function seats(){
 const count=Number($('count').value),area=$('seatSettings');area.replaceChildren();
 const colors=count===2?[0,2]:Array.from({length:count},(_,i)=>i);
 colors.forEach((color,i)=>{
   const row=make('div','seat',area);row.dataset.color=color;
   const dot=make('i','',row);dot.style.background=COLORS[color].hex;
   const name=make('input','',row);name.value=i===0?'Bạn':'Máy '+COLORS[color].name;name.maxLength=25;name.setAttribute('aria-label','Tên người chơi '+(i+1));
   const type=make('select','',row);type.setAttribute('aria-label','Loại người chơi '+(i+1));type.add(new Option('Người','human'));type.add(new Option('Máy','bot'));type.value=i===0?'human':'bot';
   type.onchange=()=>{if(name.value.startsWith('Máy')||name.value==='Bạn')name.value=type.value==='bot'?'Máy '+COLORS[color].name:COLORS[color].name;};
 });
}
function openSetup(){clearTimeout(timer);busy=false;$('setup').showModal();$('preset').value=preset;$('count').value=String(state.players.length);seats();}
$('count').onchange=seats;$('new').onclick=openSetup;$('closeSetup').onclick=()=>$('setup').close();
$('setup').addEventListener('close',render);
$('setupForm').onsubmit=e=>{e.preventDefault();clearTimeout(timer);busy=false;preset=$('preset').value;const config=[...$('seatSettings').children].map(row=>({color:Number(row.dataset.color),name:row.querySelector('input').value.trim()||COLORS[Number(row.dataset.color)].name,bot:row.querySelector('select').value==='bot',level:$('difficulty').value}));state=newGame(config,preset);buildBoard();$('setup').close();render();};
$('rulesButton').onclick=()=>{clearTimeout(timer);busy=false;const r=state.rules;const rules=[r.dice+' xúc xắc, '+r.horses+' ngựa mỗi người.',r.dice===2?'Ra quân khi tung đôi hoặc cặp 1 và 6.':'Ra quân khi tung 1 hoặc 6.',r.bonusOnRelease?'Khi tung được mặt ra quân, được thêm lượt.':'Không có lượt thêm.','Đi theo tổng số nút, ngược chiều kim đồng hồ.',r.blockPassing?'Không được vượt quân khác.':'Được vượt quân khác.',r.capture?'Dừng ở ô của đối thủ để đá ngựa về bãi.':'Không đá ngựa.','Phải dừng đúng cửa chuồng. Lên các bậc theo thứ tự, cần mặt xúc xắc tương ứng.','Thắng khi các ngựa đứng ở bậc '+r.targetSteps.join(', ')+'.'];$('ruleText').replaceChildren();const ul=make('ul','',$('ruleText'));rules.forEach(s=>make('li','',ul,s));$('rulesDialog').showModal();};
$('closeRules').onclick=()=>$('rulesDialog').close();$('rulesDialog').addEventListener('close',render);
buildBoard();render();
