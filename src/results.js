import {historyLines} from './history.js';
import {standings} from './view.js';
import {COLORS} from './board.js';
import {watching,waitingPosition} from './audience.js';

const $=id=>document.getElementById(id);
function add(parent,tag,text){
 const el=document.createElement(tag);
 el.textContent=text;
 parent.append(el);return el;
}
export function drawResults(state,room,preview=false){
 const rows=standings(state,true),winner=rows[0];
 $('champion').textContent=winner.name;
 $('resultRound').textContent=(preview?'Bản xem thử · ':'')+state.round+' vòng · '+rows.length+' người chơi';
 const table=$('resultTable');
 table.replaceChildren();
 for(const p of rows){
  const row=add(table,'div',''),s=state.stats?.[p.id];
  row.className='score-row';
  row.dataset.rank=p.rank||'';
  row.style.setProperty('--team',COLORS[p.color].hex);
  add(row,'strong',p.rank?'#'+p.rank:'–');
  const details=add(row,'div','');
  const name=add(details,'b',p.name);
  name.dir='auto';name.title=p.name;
  if(room?.me&&p.memberId===room.me)name.className='my-score';
  add(details,'small',s?s.rolls+' lần lắc · '+s.blocked+' lần kẹt · '+s.insurance+' bảo hiểm':'Ván cũ chưa có thống kê');
  for(const [key,label] of [['kicks','Đá'],['hit','Rớt nài'],['low','Lọt hố']]){
   const stat=add(row,'span','');add(stat,'small',label);add(stat,'b',s?.[key]??'–');
  }
 }
 $('resultLog').replaceChildren();
 for(const line of historyLines(state))add($('resultLog'),'div',line);
 $('resultDetails').open=false;
 $('resultExit').textContent=preview?'Đóng':room?'Thoát phòng':'Đổi người chơi';
 $('resultAgain').textContent=preview?'Vào chơi':'Chơi tiếp';
 updateResults(room);
 if(!$('resultDialog').open)$('resultDialog').showModal();
}
export function updateResults(room){
 const viewer=watching(room),host=room?.hostId===room?.me;
 const waiting=waitingPosition(room),ready=room?.players.filter(p=>p.ready&&p.id!==room.hostId)||[];
 const signed=viewer?!!waiting:!host&&ready.some(p=>p.id===room.me);
 const again=$('resultAgain');
 again.disabled=signed;
 if(room)again.textContent=signed?'Đã đăng ký':viewer?'Chơi ván sau':'Chơi tiếp';
 $('resultStatus').textContent=!room?'':viewer?(waiting?'Bạn đang chờ chỗ số '+waiting+'.':'Đăng ký để vào chơi khi có chỗ trống.'):
  host?'Chơi tiếp để mở phòng chờ'+(ready.length?' · '+ready.length+' người đã sẵn sàng':'')+(room.queue?.length?' · '+room.queue.length+' chờ chỗ':''):
  signed?'Đã sẵn sàng. Chờ chủ phòng mở lại bàn.':'Chọn Chơi tiếp để báo sẵn sàng cho chủ phòng.';
}
