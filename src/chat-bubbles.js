import {COLORS} from './board.js';
import {drawSticker,stickerFor} from './stickers.js';

const life=3000;
const $=id=>document.getElementById(id);

// The desktop roster is rebuilt on every move. Keep bubbles outside the
// match model, and reattach the same nodes without restarting their timers.
export function chatBubbles(phone){
 const live=new Map();
 function clear(){
  for(const item of live.values()){
   clearTimeout(item.timer);
   item.node.remove();
  }
  live.clear();
 }
 function place(item){
  const card=item.color!=null&&!phone()&&$('players').querySelector('.player-card[data-color="'+item.color+'"]');
  if(card)card.append(item.node);
  else $('boardFoot').append(item.node);
 }
 function restore(){
  for(const item of live.values())if(!item.node.isConnected){
   item.node.style.animationDelay=(item.start-performance.now())+'ms';
   place(item);
  }
 }
 function show(message,me,now){
  const {actor,color,at,text,name}=message;
  if(document.hidden||now-at>life||message.revision||message.reaction)return;
  const compact=phone();
  if(compact&&$('chatDock').classList.contains('expanded'))return;
  // Phones have one free line under the board. Viewers share that line
  // on desktop too, while each seated player has their own name card.
  const key=compact||color==null?'foot':color;
  const previous=live.get(key);
  if(previous?.at>at)return;
  if(previous){
   clearTimeout(previous.timer);
   previous.node.remove();
  }
  const node=document.createElement('div'),sender=document.createElement('b'),body=document.createElement('span');
  node.className='chat-bubble';
  node.setAttribute('aria-hidden','true'); // The chat log already announces messages.
  node.style.setProperty('--sender',COLORS[color]?.hex||'#8652a0');
  sender.textContent=actor===me?'Bạn':name;
  if(color==null)node.classList.add('viewer-bubble');
  sender.dir='auto';
  const sticker=stickerFor(text);
  if(sticker)drawSticker(body,sticker);
  else{body.className='bubble-text';body.dir='auto';body.textContent=text;}
  node.append(sender,body);
  const item={at,color,node,start:performance.now(),timer:setTimeout(()=>{
   node.remove();
   live.delete(key);
  },life)};
  live.set(key,item);
  place(item);
 }
 return {show,restore,clear};
}
