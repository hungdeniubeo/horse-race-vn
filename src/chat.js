import {historyLines} from './history.js';
import {notifyRoom} from './room-ui.js';
import {COLORS} from './board.js';
const $=id=>document.getElementById(id);

export function setupChat(current,client,phone,connected,openInfo){
 const dock=$('chatDock'),input=$('chatInput'),list=$('messages'),log=$('turnHistory');
 let identity='',items=[],unread=0,interval,reading=false,previousLog='',outbox=Promise.resolve();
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
  log.hidden=!history;list.hidden=history;
  $('talkTab').setAttribute('aria-pressed',String(!history));
  $('logTab').setAttribute('aria-pressed',String(history));
  if(!history){counter(0);bottom();}
 }
 function layout(){
  const lobby=current()?.status==='lobby';
  const target=lobby?$('lobbyChat'):phone()?$('boardFoot'):$('side');
  if(dock.parentElement!==target){
   if(lobby)target.append(dock);
   else if(phone())target.insertBefore(dock,$('rulesButton'));
   else target.insertBefore(dock,$('playersPanel').parentElement===target?$('playersPanel'):null);
  }
  dock.classList.toggle('lobby-chat',lobby);
  dock.classList.toggle('quick-chat',!lobby&&phone());
  dock.hidden=!current();
  $('lobbyChatButton').hidden=!lobby||!phone();
  $('logTab').hidden=lobby;
  if(lobby&&!log.hidden)tab(false);
  toggleLabel();
  if(!dock.hidden)requestAnimationFrame(bottom);
 }
 function expand(history){
  if(!current())layout();
  $('talkTab').hidden=!current();$('chatForm').hidden=!current();
  dock.hidden=false;dock.classList.add('expanded');
  tab(history);toggleLabel();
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
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dock.classList.contains('expanded'))collapse();});
 function receive(entries,history=false){
  const r=current();
  if(!r||!entries?.length)return;
  const atEnd=list.scrollHeight-list.scrollTop-list.clientHeight<30;
  const visible=!list.hidden&&list.clientHeight>0&&!document.hidden;
  const known=new Set(items.map(x=>x.id));
  const fresh=entries.filter(x=>!known.has(x.id));
  if(!fresh.length)return;
  items=[...items,...fresh].sort((a,b)=>a.at-b.at).slice(-100);
  const existing=new Map(Array.from(list.children,x=>[x.dataset.id,x]));
  for(const [id,node] of existing)if(!items.some(m=>m.id===id))node.remove();
  for(const [index,m] of items.entries()){
   if(existing.has(m.id))continue;
   const row=document.createElement('div');row.dataset.id=m.id;
   const author=document.createElement('b'),text=document.createElement('span');
   author.textContent=m.actor===r.me?'Bạn':m.name;
   author.title=m.name;author.style.setProperty('--sender',COLORS[m.color]?.hex||'#8558a3');
   if(m.color===null)author.className='watcher';
   text.textContent=m.text;text.dir='auto';
   row.append(author,text);list.insertBefore(row,list.children[index]||null);
  }
  if(atEnd||fresh.some(m=>m.actor===r.me)&&!history)bottom();
  if(history)return;
  for(const m of fresh){
   if(m.reaction)notifyRoom(m.actor===r.me?'Bạn':m.name,m.text);
   else if(m.actor!==r.me&&(!visible||!atEnd)){
    counter(unread+1);
    if(!document.hidden)notifyRoom(m.name+' · '+m.text);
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
  $('chatForm').hidden=!room;$('talkTab').hidden=!room;
  if(reset||dock.classList.contains('lobby-chat')!==(room?.status==='lobby')){
   if(dock.classList.contains('lobby-chat')!==(room?.status==='lobby')){dock.classList.remove('expanded');input.blur();}
   layout();
  }
  if(reset&&room)read();
 }
 function send(text,reaction=false){
  const id=identity;
  if(!id||!text.trim())return;
  // Serialize this tab's messages without holding up dice and movement.
  outbox=outbox.then(async()=>{
   if(id!==identity)return;
   try{
    const messages=await client.request(reaction?'react':'chat',reaction?{emoji:text}:{text});
    if(id===identity)receive(messages);
   }catch(e){
    if(id!==identity)return;
    if(!reaction&&!input.value)input.value=text;
    notifyRoom('Chưa gửi được tin. '+e.message);
   }
  });
 }
 $('chatForm').onsubmit=e=>{
  e.preventDefault();
  if(!input.value.trim())return;
  send(input.value);input.value='';input.focus({preventScroll:true});
 };
 $('chatSend').onpointerdown=e=>e.preventDefault();
 function fitKeyboard(){
  const vp=window.visualViewport;
  if(!vp||!phone()||document.activeElement!==input||current()?.status==='lobby'){
   dock.classList.remove('typing');return;
  }
  dock.classList.toggle('typing',vp.height<innerHeight-80);
  dock.style.setProperty('--keyboard',Math.max(0,innerHeight-vp.height-vp.offsetTop)+'px');
 }
 window.visualViewport?.addEventListener('resize',fitKeyboard);
 window.visualViewport?.addEventListener('scroll',fitKeyboard);
 input.onfocus=fitKeyboard;input.onblur=()=>dock.classList.remove('typing');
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
