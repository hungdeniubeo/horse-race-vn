import {drawSticker,stickerFor,rememberSticker} from './stickers.js';
import {setupIcons} from './chat-icons.js';
import {historyLines} from './history.js';
import {notifyRoom} from './room-ui.js';
import {COLORS} from './board.js';
const $=id=>document.getElementById(id);

export function setupChat(current,client,phone,connected,openInfo){
 const dock=$('chatDock'),input=$('chatInput'),list=$('messages'),log=$('turnHistory');
 let identity='',items=[],unread=0,interval,reading=false,previousLog='',outbox=Promise.resolve();
 const picker=setupIcons(input,phone,reactTo,send);
 const bottom=()=>{list.scrollTop=list.scrollHeight;};
 function toggleLabel(){
  const expanded=dock.classList.contains('expanded');
  $('chatButton').setAttribute('aria-expanded',String(expanded));
  $('lobbyChatButton').setAttribute('aria-expanded',String(expanded));
  $('lobbyChatButton').textContent=expanded?'Thu gọn trò chuyện':'Trò chuyện'+(unread?' ('+unread+')':'');
 }
 function counter(n){
  unread=n;toggleLabel();$('unread').hidden=!n;$('unread').textContent=n>99?'99+':String(n);
 }
 function tab(history){
  picker.close();
  if(history)input.blur();
  log.hidden=!history;list.hidden=history;
  $('chatForm').hidden=history||!current();
  $('talkTab').setAttribute('aria-pressed',String(!history));
  $('logTab').setAttribute('aria-pressed',String(history));
  if(!history){counter(0);bottom();}
 }
 function layout(){
  const lobby=current()?.status==='lobby';
  // Keep the phone sheet outside the board's touch-action:none container.
  const target=lobby?$('lobbyChat'):phone()?document.body:$('side');
  if(dock.parentElement!==target){picker.close();target.append(dock);}
  dock.classList.toggle('lobby-chat',lobby);
  dock.classList.toggle('quick-chat',!lobby&&phone());
  dock.hidden=!current();
  $('lobbyChatButton').hidden=!lobby||!phone();
  $('logTab').hidden=lobby;
  if(lobby&&!log.hidden)tab(false);
  toggleLabel();
  fitKeyboard();
  if(!dock.hidden)requestAnimationFrame(bottom);
 }
 function expand(history){
  if(!current())layout();
  $('talkTab').hidden=!current();$('chatForm').hidden=!current();
  dock.hidden=false;dock.classList.add('expanded');
  tab(history);toggleLabel();fitKeyboard();
  if(!phone()||dock.classList.contains('lobby-chat'))dock.scrollIntoView({block:'nearest'});
 }
 function collapse(){
  input.blur();dock.classList.remove('expanded');
  if(!current())dock.hidden=true;
  tab(false);
 }
 $('lobbyChatButton').onclick=$('chatButton').onclick=()=>{
  if(current()?.status==='lobby'&&!$('onlineDialog').open){openInfo();expand(false);return;}
  if(phone()&&dock.classList.contains('expanded'))collapse();
  else expand(false);
 };
 $('talkTab').onclick=()=>tab(false);
 $('logTab').onclick=()=>tab(true);
 $('chatClose').onclick=collapse;
 $('openHistory').onclick=()=>{
  if($('playersDialog').open)$('playersDialog').close();
  expand(true);
 };
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(picker.isOpen()){e.preventDefault();picker.close();}
  else if(dock.classList.contains('expanded'))collapse();
 });
 document.addEventListener('pointerdown',e=>{
  if(dock.classList.contains('quick-chat')&&dock.classList.contains('expanded')&&
     !dock.contains(e.target)&&!$('chatButton').contains(e.target))collapse();
 });
 function receive(entries,history=false){
  const r=current();
  if(!r||!entries?.length)return;
  const atEnd=list.scrollHeight-list.scrollTop-list.clientHeight<30;
  const visible=!list.hidden&&list.clientHeight>0&&!document.hidden;
  const known=new Map(items.map(x=>[x.id,x]));
  const existing=new Map(Array.from(list.children,x=>[x.dataset.id,x]));
  const fresh=[];
  for(const m of entries){
   const prior=known.get(m.id);
   if(!prior)fresh.push(m);
   else if((m.revision||0)>(prior.revision||0)){
    const row=existing.get(m.id);
    if(row)picker.update(row,m,r.me);
   }else continue;
   known.set(m.id,m);
  }
  if(!fresh.length){items=[...known.values()];if(atEnd)bottom();return;}
  items=[...known.values()].sort((a,b)=>a.at-b.at).slice(-100);
  for(const [id,node] of existing)if(!items.some(m=>m.id===id))node.remove();
  for(const [index,m] of items.entries()){
   if(existing.has(m.id))continue;
   const row=document.createElement('div');row.dataset.id=m.id;
   const author=document.createElement('b'),text=document.createElement('span');
   author.textContent=m.actor===r.me?'Bạn':m.name;
   author.title=m.name;author.style.setProperty('--sender',COLORS[m.color]?.hex||'#8558a3');
   if(m.color===null)author.className='watcher';
   const sticker=stickerFor(m.text);
   if(sticker)drawSticker(text,sticker);
   else{text.textContent=m.text;text.dir='auto';}
   const body=document.createElement('div');body.className='message-body';
   body.append(author,text);row.append(body);picker.attach(row,m,r.me);
   list.insertBefore(row,list.children[index]||null);
  }
  if(atEnd||fresh.some(m=>m.actor===r.me)&&!history)bottom();
  if(history)return;
  for(const m of fresh){
   if(m.revision)continue;
   if(m.reaction)notifyRoom(m.actor===r.me?'Bạn':m.name,m.text);
   else if(m.actor!==r.me&&(!visible||!atEnd)){
    counter(unread+1);
    if(!document.hidden)notifyRoom(m.name+' · '+(stickerFor(m.text)?.label||m.text));
   }
  }
 }
 list.onscroll=()=>{if(list.scrollHeight-list.scrollTop-list.clientHeight<16)counter(0);};
 async function read(){
  if(!current()||reading||document.hidden)return;
  const id=identity;reading=true;
  try{
   const data=await client.request('messages');
   if(identity===id)receive(data,!items.length&&!synced);
   if(identity===id)synced=true;
  }catch{}finally{if(identity===id)reading=false;}
 }
 let synced=false;
 function sync(room,reset=false){
  const id=room?room.code+':'+room.me:'';
  if(id!==identity){
   identity=id;items=[];reading=false;synced=false;outbox=Promise.resolve();
   list.replaceChildren();input.value='';counter(0);tab(false);
   dock.classList.remove('expanded');
   clearInterval(interval);
   if(id)interval=setInterval(()=>{if(!connected()||!synced)read();},2200);
  }
  $('chatForm').hidden=!room||!log.hidden;$('talkTab').hidden=!room;
  if(reset||dock.classList.contains('lobby-chat')!==(room?.status==='lobby')){
   if(dock.classList.contains('lobby-chat')!==(room?.status==='lobby')){picker.close();dock.classList.remove('expanded');input.blur();}
   layout();
  }
  if(reset&&room)read();
 }
 function reactTo(messageId,emoji){
  const id=identity;
  if(!id)return;
  outbox=outbox.then(async()=>{
   if(id!==identity)return;
   try{
    const changed=await client.request('messageReaction',{id:messageId,emoji});
    if(id===identity)receive(changed);
   }catch(e){if(id===identity)notifyRoom('Chưa thả được cảm xúc. '+e.message);}
  });
 }
 function send(text,reaction=false){
  const id=identity;
  if(!id||!text.trim())return;
  // Serialize this tab's messages without holding up dice and movement.
  outbox=outbox.then(async()=>{
   if(id!==identity)return;
   try{
    const messages=await client.request(reaction?'react':'chat',reaction?{emoji:text}:{text});
    if(id===identity){
     const sticker=stickerFor(text);
     if(sticker)rememberSticker(sticker);
     receive(messages);
    }
   }catch(e){
    if(id!==identity)return;
    if(!reaction&&!stickerFor(text)&&!input.value)input.value=text;
    notifyRoom('Chưa gửi được tin. '+e.message);
   }
  });
 }
 $('chatForm').onsubmit=e=>{
  e.preventDefault();
  if(!input.value.trim())return;
  picker.close();
  send(input.value);input.value='';
  if(!phone()||document.activeElement===input)input.focus({preventScroll:true});
  bottom();
 };
 $('chatSend').onpointerdown=e=>e.preventDefault();
 function fitKeyboard(){
  const vp=window.visualViewport;
  const active=phone()&&document.activeElement===input;
  const atEnd=list.scrollHeight-list.scrollTop-list.clientHeight<30;
  const height=vp?.height||window.innerHeight;
  const typing=active&&height<window.innerHeight-70;
  dock.classList.toggle('typing',typing);
  dock.classList.toggle('compact',typing&&height<175);
  dock.style.setProperty('--visible-height',height+'px');
  dock.style.setProperty('--keyboard',Math.max(0,window.innerHeight-height-(vp?.offsetTop||0))+'px');
  if(active&&dock.classList.contains('lobby-chat'))input.scrollIntoView({block:'nearest'});
  if(atEnd&&active)requestAnimationFrame(bottom);
 }
 window.visualViewport?.addEventListener('resize',fitKeyboard);
 window.visualViewport?.addEventListener('scroll',fitKeyboard);
 window.addEventListener('resize',fitKeyboard);
 input.onfocus=fitKeyboard;input.onblur=()=>dock.classList.remove('typing','compact');
 function history(state){
  if(previousLog===state)return;
  previousLog=state;
  log.replaceChildren();
  for(const line of historyLines(state)){
   const row=document.createElement('div');row.textContent=line;log.append(row);
  }
 }
 return {sync,layout,send,receive,read,history};
}
