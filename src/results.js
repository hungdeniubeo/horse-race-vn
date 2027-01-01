import {crest} from './podium.js';
import {makeHorseArt} from './horse-art.js';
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
const statIcons={
 rolls:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1M12 12h.1M16 16h.1" stroke-width="3.5"/>',
 blocked:'<path d="M5 3h14M5 21h14M7 3v4c0 2 3 4 5 5-2 1-5 3-5 5v4M17 3v4c0 2-3 4-5 5 2 1 5 3 5 5v4M8 7h8M8 18h8"/>',
 insurance:'<path d="M12 2 3.8 5v6q0 7 8.2 11 8.2-4 8.2-11V5ZM8.5 12l2 2 5-5"/>'
};
function activity(parent,stats){
 const list=add(parent,'div','');list.className='score-activity';
 if(!stats){list.textContent='Ván cũ chưa có thống kê';return;}
 for(const [key,label] of [['rolls','Lắc'],['blocked','Kẹt'],['insurance','Bảo hiểm']]){
  const item=add(list,'span','');
  item.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+statIcons[key]+'</svg>';
  item.append(label+' ');
  add(item,'b',stats[key]);
 }
}
export function drawResults(state,room,preview=false){
 const rows=standings(state,true),winner=rows[0];
 $('resultCrest').innerHTML=crest(1,'cup');
 $('champion').textContent=winner.name;
 $('resultRound').textContent=(preview?'Bản xem thử · ':'')+state.round+' vòng · '+rows.length+' người chơi';
 const table=$('resultTable');
 table.replaceChildren();
 for(const p of rows){
  const row=add(table,'div',''),s=state.stats?.[p.id];
  row.className='score-row';
  row.dataset.rank=p.rank||'';
  row.style.setProperty('--team',COLORS[p.color].hex);
  const badge=add(row,'strong',p.rank||'–');badge.className='place-number';
  badge.setAttribute('aria-label',p.rank?'Hạng '+p.rank:'Chưa xếp hạng');
  const details=add(row,'div','');details.className='score-player';
  details.append(makeHorseArt(p.color));
  const name=add(details,'b',p.name);
  name.dir='auto';name.title=p.name;
  if(room?.me&&p.memberId===room.me)add(details,'small','Bạn').className='my-score';
  activity(row,s);
  const stats=add(row,'div','');stats.className='score-stats';
  for(const [key,label] of [['kicks','Đá'],['hit','Rớt nài'],['low','Lọt hố']]){
   const stat=add(stats,'span','');add(stat,'small',label);add(stat,'b',s?.[key]??'–');
  }
 }
 $('resultLog').replaceChildren();
 for(const line of historyLines(state))add($('resultLog'),'div',line);
 $('resultDetails').open=false;
 $('resultExit').textContent=preview?'Đóng':room?'Thoát phòng':'Đổi người chơi';
 $('resultAgain').textContent=preview?'Vào chơi':'Chơi tiếp';
 updateResults(room);
 if(!$('resultDialog').open)$('resultDialog').showModal();
 $('resultDialog').scrollTop=0;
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
