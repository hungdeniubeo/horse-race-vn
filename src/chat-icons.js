import {setupStickerPicker} from './sticker-picker.js';
import {messageReactions} from './audience.js';
import {notifyRoom} from './room-ui.js';

const choices='😂 🤣 🥰 😍 🥹 😭 😅 😘 😎 🤪 🤭 😏 😆 🤔 😮 🫣 😱 🥲 😤 😡 🤯 👍 👎 👏 🙌 🤝 🙏 💪 ❤️ 💔 💯 🔥 ✨ 🎉 🏆 🐴 🏇 🎲 🥇 🥈 🥉 🍀'.split(' ');
const heart='<svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17"><path d="M12 21 3.6 12.4C-1 7.2 5.6.1 11 5.4l1 1 1-1c5.4-5.3 12 1.8 7.4 7Z"/></svg>';
const $=id=>document.getElementById(id);
export function setupIcons(input,phone,react,send){
 const smile=$('chatSmile'),icons=$('chatIcons'),menu=$('messageReactions');
 let target=null;
 function close(){
  target?.setAttribute('aria-expanded','false');target=null;
  smile.setAttribute('aria-expanded','false');
  if(icons.hidden===false){
   $('stickerSearch').blur();
   icons.hidePopover?.();
  }
  icons.hidden=menu.hidden=true;
 }
 function button(parent,emoji,label,action){
  const b=document.createElement('button');
  b.type='button';b.textContent=emoji;b.setAttribute('aria-label',label);b.title=label;
  b.onpointerdown=e=>e.preventDefault();
  b.onclick=action;parent.append(b);return b;
 }
 const show=setupStickerPicker(icons,button,send,close);
 for(const emoji of choices)button($('emojiGrid'),emoji,emoji,()=>{
  const start=input.selectionStart,end=input.selectionEnd;
  if(input.value.length+emoji.length-(end-start)>input.maxLength){
   notifyRoom('Tin nhắn đã đủ dài.');return;
  }
  input.setRangeText(emoji,start,end,'end');
  if(!phone())input.focus({preventScroll:true});
  input.dispatchEvent(new Event('input',{bubbles:true}));
  if(input.selectionEnd===input.value.length)input.scrollLeft=input.scrollWidth;
 });
 smile.onpointerdown=e=>e.preventDefault();
 smile.onclick=()=>{
  const open=icons.hidden;close();
  if(open){input.blur();show();smile.setAttribute('aria-expanded','true');}
 };
 const buttons=messageReactions.map(([emoji,label])=>{
  const b=button(menu,emoji,label,()=>{
   const id=target?.dataset.message;
   const remove=b.getAttribute('aria-pressed')==='true';
   close();if(id)react(id,remove?'':emoji);
  });
  const small=document.createElement('small');small.textContent=label;b.append(small);
  return b;
 });
 function highlight(){
  buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(messageReactions[i][0]===target.dataset.mine)));
 }
 function update(row,message,me){
  const btn=row.querySelector('.message-like'),votes=Object.values(message.votes||{});
  const mine=message.votes?.[me]||'';
  btn.dataset.mine=mine;
  const counts=messageReactions.map(([symbol,label])=>({symbol,label,n:votes.filter(v=>v===symbol).length}))
   .filter(x=>x.n).sort((a,b)=>b.n-a.n);
  if(counts.length)btn.textContent=counts.slice(0,2).map(c=>c.symbol).join('')+' '+votes.length;
  else btn.innerHTML=heart;
  btn.title=counts.map(c=>c.label+' '+c.n).join(' · ')||'Thả cảm xúc';
  btn.setAttribute('aria-label','Thả cảm xúc cho '+message.name+(votes.length?' · '+btn.title:''));
  if(target===btn)highlight();
 }
 function attach(row,message,me){
  const b=button(row,'','Thả cảm xúc',()=>{
   const open=target!==b;close();
   if(open){
    target=b;highlight();menu.hidden=false;
    b.setAttribute('aria-expanded','true');
   }
  });
  b.className='message-like';b.dataset.message=message.id;
  b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','messageReactions');
  update(row,message,me);
 }
 document.addEventListener('pointerdown',e=>{
  if(!icons.hidden&&!icons.contains(e.target)&&!smile.contains(e.target))close();
  if(target&&!menu.contains(e.target)&&!target.contains(e.target))close();
 });
 return {attach,update,close,isOpen:()=>!icons.hidden||!menu.hidden};
}
