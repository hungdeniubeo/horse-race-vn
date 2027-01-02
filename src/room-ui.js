import {reactions,watching,waitingPosition} from './audience.js';

const $=id=>document.getElementById(id);
export function notifyRoom(text,emoji=''){
 const target=$($('onlineDialog').open?'dialogNotices':'roomNotices');
 const item=document.createElement('div');
 if(emoji){
  const icon=document.createElement('span');icon.textContent=emoji;
  item.append(icon);
 }
 const label=document.createElement('b');label.textContent=text;item.append(label);
 if(target.children.length>=3)target.firstElementChild.remove();
 target.append(item);
 setTimeout(()=>item.remove(),emoji?2250:3200);
}
export function reportRoom(old,next){
 const before=[...old.players,...(old.viewers||[])];
 const after=[...next.players,...(next.viewers||[])];
 const mine=p=>p.id===next.me?'Bạn':p.name;
 for(const p of after){
  const prior=before.find(x=>x.id===p.id);
  const viewer=next.viewers?.some(x=>x.id===p.id);
  if(!prior)notifyRoom(p.name+(viewer?' vừa vào xem':' vừa vào phòng'));
  else if(p.ready&&!prior.ready)notifyRoom(mine(p)+' sẵn sàng chơi tiếp');
  else if(viewer!==!!old.viewers?.some(x=>x.id===p.id)){
   notifyRoom(mine(p)+(viewer?' đã chuyển sang xem':' đã có chỗ chơi'));
  }else if(next.queue?.includes(p.id)&&!old.queue?.includes(p.id)){
   notifyRoom(mine(p)+' đã đăng ký ván sau');
  }
 }
 for(const p of before)if(!after.some(x=>x.id===p.id))notifyRoom(p.name+' đã rời phòng');
 if(waitingPosition(old)&&watching(next)&&!waitingPosition(next))notifyRoom('Bạn đã hủy đăng ký.');
 if(old.status!==next.status&&next.status==='lobby'&&watching(next))
  notifyRoom(next.players.length<4?'Có chỗ trống. Chọn màu để vào chơi.':'Bàn đã đủ người. Bạn có thể tiếp tục xem.');
}
export function setupAudience(current,post,info){
 const picker=$('emojiPicker'),button=$('emojiButton');
 const toggle=open=>{
  picker.hidden=!open;button.setAttribute('aria-expanded',String(open));
 };
 const labels=['Yêu thích','Vỗ tay','Cười','Bất ngờ','Quá đỉnh','Tiếc quá'];
 reactions.forEach((emoji,i)=>{
  const icon=document.createElement('button');
  icon.type='button';icon.setAttribute('aria-label',labels[i]);icon.textContent=emoji;
  icon.onclick=()=>{
   if(!current()||button.disabled)return;

   post('react',{emoji});
  };
  picker.append(icon);
 });
 button.onclick=()=>toggle(picker.hidden);
 $('audienceCount').onclick=info;
 document.addEventListener('pointerdown',e=>{if(!picker.hidden&&!$('audienceBar').contains(e.target))toggle(false);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!picker.hidden){toggle(false);button.focus();}});
 let timer;
 return room=>{
  const visible=!!room?.game&&room.status!=='lobby';
  document.documentElement.classList.toggle('at-table',visible);
  $('audienceBar').hidden=!visible;
  $('audienceCount').hidden=!room;
  $('chatButton').hidden=!visible;
  $('openHistory').hidden=!!room&&!visible;
  document.documentElement.classList.toggle('online',!!room);
  if(!visible)toggle(false);
  const count=room?.viewers?.length||0;
  $('eyeCount').textContent=String(count);
  $('audienceCount').setAttribute('aria-label',count+' người xem · Thông tin phòng');
  if(watching(room)&&!timer){
   timer=setInterval(()=>{if(!document.hidden&&watching(current()))post('presence',{});},35000);
  }else if(!watching(room)&&timer){clearInterval(timer);timer=null;}
 };
}
