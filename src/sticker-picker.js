import {packs,stickers,drawSticker,findStickers,recentStickers} from './stickers.js';

const $=id=>document.getElementById(id);
export function setupStickerPicker(panel,button,send,close){
 const search=$('stickerSearch'),grid=$('stickerGrid'),bar=$('stickerPacks');
 const stickerTab=$('stickerTab'),emojiTab=$('emojiTab');
 let selected='all';
 function tile(parent,s){
  const b=button(parent,'','Gửi '+s.label,()=>{
   close();send(s.token);
  });
  const icon=document.createElement('span');
  drawSticker(icon,s);b.append(icon);
 }
 function render(){
  grid.replaceChildren();
  const query=search.value.trim();
  const recent=recentStickers();
  const matches=query?findStickers(query):selected==='recent'?recent:
   stickers.filter(s=>selected==='all'||s.pack===selected);
  bar.hidden=!!query;
  for(const b of bar.children)b.setAttribute('aria-pressed',String(b.dataset.pack===selected));
  $('stickerStatus').textContent=matches.length?'':query?'Không tìm thấy sticker':'Chưa có sticker gần đây';
  for(const s of matches)tile(grid,s);
  grid.scrollTop=0;
 }
 function packButton(id,title,s){
  const b=button(bar,'',title,()=>{selected=id;render();});
  b.dataset.pack=id;
  if(s){
   const icon=document.createElement('span');drawSticker(icon,s);b.append(icon);
  }else{
   b.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">'+
    (id==='all'?'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>':
     '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>')+'</svg>';
  }
 }
 packButton('all','Tất cả sticker');
 packButton('recent','Gần đây');
 packs.forEach((name,i)=>packButton(name,name,stickers[4*i]));
 function tab(emoji){
  search.blur();
  $('stickerPanel').hidden=emoji;$('emojiGrid').hidden=!emoji;
  stickerTab.setAttribute('aria-pressed',String(!emoji));
  emojiTab.setAttribute('aria-pressed',String(emoji));
  if(!emoji)render();
 }
 stickerTab.onclick=()=>tab(false);
 emojiTab.onclick=()=>tab(true);
 $('pickerClose').onclick=()=>{close();$('chatSmile').focus({preventScroll:true});};
 search.oninput=render;
 search.onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();search.blur();}
 };
 // Anchor to the composer, including inside the scrolling lobby dialog.
 // Prefer the free space below the mobile sheet when there's enough room.
 function position(){
  if(panel.hidden)return;
  const vp=window.visualViewport,top=(vp?.offsetTop||0)+6;
  const bottom=top+(vp?.height||window.innerHeight)-12;
  const rect=$('chatForm').getBoundingClientRect();
  const width=Math.min(348,window.innerWidth-16,Math.max(288,rect.width));
  const above=rect.top-top-4,below=bottom-rect.bottom-4;
  const down=below>above||below>=360;
  const available=Math.max(above,below);
  const over=available<200;
  const h=Math.min(380,over?bottom-top:down?below:above);
  panel.style.width=width+'px';
  panel.style.height=h+'px';
  panel.style.left=Math.max(8,Math.min(window.innerWidth-width-8,rect.left))+'px';
  const y=over?top:down?rect.bottom+4:rect.top-4-h;
  panel.style.top=Math.max(top,Math.min(bottom-h,y))+'px';
  panel.classList.toggle('short',h<280);
 }
 window.addEventListener('resize',position);
 window.visualViewport?.addEventListener('resize',position);
 window.visualViewport?.addEventListener('scroll',position);
 window.addEventListener('scroll',e=>{
  if(!panel.hidden&&!panel.contains(e.target))position();
 },true);
 return ()=>{
  search.value='';selected='all';
  panel.hidden=false;
  panel.showPopover?.();
  tab(false);position();
  requestAnimationFrame(position);
 };
}
