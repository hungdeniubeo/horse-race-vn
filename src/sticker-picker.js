import {packs,stickers,drawSticker,findStickers,recentStickers,stickerFor} from './stickers.js';

const $=id=>document.getElementById(id);
const svg=path=>'<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24">'+path+'</svg>';
export function iconButton(parent,emoji,label,action){
 const b=document.createElement('button');
 b.type='button';b.textContent=emoji;b.setAttribute('aria-label',label);b.title=label;
 b.onpointerdown=e=>e.preventDefault();
 b.onclick=action;parent.append(b);return b;
}
export function setupStickerPicker(panel,send,close){
 const search=$('stickerSearch'),grid=$('stickerGrid'),bar=$('stickerPacks');
 const stickerTab=$('stickerTab'),emojiTab=$('emojiTab'),nav=$('stickerNav');
 const demo=panel.classList.contains('sticker-demo');
 let selected='all';
 function tile(s){
  const b=iconButton(grid,'',(demo?'Xem ':'Gửi ')+s.label,()=>{
   if(!demo)close();
   send(s.token);
  });
  const icon=document.createElement('span');
  drawSticker(icon,s);b.append(icon);
 }
 function choose(id){
  search.blur();search.value='';selected=id;render();
  if(demo&&packs.includes(id))send(stickers.find(s=>s.pack===id).token);
 }
 const home=iconButton(nav,'','Bộ sticker',()=>choose('all'));
 home.innerHTML=svg('<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>');
 const recent=iconButton(nav,'','Gần đây',()=>choose('recent'));
 recent.innerHTML=svg('<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>');
 const title=document.createElement('span');
 title.setAttribute('aria-live','polite');nav.append(title);
 function step(n){
  const i=packs.indexOf(selected);
  choose(packs[i===-1?(n>0?0:packs.length-1):(i+n+packs.length)%packs.length]);
 }
 for(const n of [-1,1]){
  const b=iconButton(nav,'',n<0?'Bộ trước':'Bộ sau',()=>step(n));
  b.innerHTML=svg(n<0?'<path d="m15 5-7 7 7 7"/>':'<path d="m9 5 7 7-7 7"/>');
 }
 for(const name of packs){
  const s=stickers.find(item=>item.pack===name);
  const b=iconButton(bar,'',name,()=>choose(name));
  const icon=document.createElement('span'),text=document.createElement('span');
  drawSticker(icon,s,true);icon.setAttribute('aria-hidden','true');icon.title='';
  text.textContent=name;b.append(icon,text);
 }
 function render(){
  grid.replaceChildren();
  const query=search.value.trim(),directory=!query&&selected==='all';
  bar.hidden=!directory;grid.hidden=directory;nav.hidden=!!query;
  home.setAttribute('aria-pressed',String(selected==='all'));
  recent.setAttribute('aria-pressed',String(selected==='recent'));
  title.textContent=directory?packs.length+' bộ sticker':selected==='recent'?'Gần đây':selected;
  const status=$('stickerStatus');status.textContent='';
  if(directory){bar.scrollTop=0;return;}
  const matches=query?findStickers(query):selected==='recent'?recentStickers():
   stickers.filter(s=>s.pack===selected);
  if(!matches.length)status.textContent=query?'Không tìm thấy sticker':'Chưa có sticker gần đây';
  for(const s of matches)tile(s);
  grid.scrollTop=0;
 }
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
 if(demo){
  recent.hidden=true;
  const id=new URLSearchParams(location.search).get('pack');
  const first=stickers.find(s=>s.id===id);
  if(first)choose(first.pack);
  else{render();send(stickers[0].token);}
  return;
 }
 // Keep the picker attached to the composer as the keyboard opens and closes.
 function position(){
  if(panel.hidden)return;
  const vp=window.visualViewport,top=(vp?.offsetTop||0)+6;
  const bottom=top+(vp?.height||window.innerHeight)-12;
  const rect=$('chatForm').getBoundingClientRect();
  const width=Math.min(348,window.innerWidth-16,Math.max(288,rect.width));
  const above=rect.top-top-4,below=bottom-rect.bottom-4;
  const down=below>above||below>=360;
  const available=Math.max(above,below);
  const over=available<250;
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
  search.value='';if(selected==='recent')selected='all';
  panel.hidden=false;
  panel.showPopover?.();
  tab(false);position();
  requestAnimationFrame(position);
 };
}

// The gallery is local. It never joins a room or changes recent sends.
export function setupStickerGallery(){
 const main=document.querySelector('main'),panel=$('chatIcons');
 $('new').hidden=true;$('sound').hidden=true;
 $('onlineButton').textContent='Vào chơi';$('onlineButton').onclick=()=>location.assign('./');
 document.body.classList.add('gallery-mode');
 panel.removeAttribute('popover');panel.hidden=false;panel.classList.add('sticker-demo');
 panel.querySelector('.picker-tabs').hidden=true;
 const hero=document.createElement('div'),image=document.createElement('span');
 const copy=document.createElement('div'),heading=document.createElement('h1'),name=document.createElement('p');
 hero.className='sticker-hero';name.setAttribute('role','status');
 heading.textContent=packs.length+' bộ · '+stickers.length+' sticker';
 copy.append(heading,name);hero.append(image,copy);
 const link=document.createElement('a');link.href='?demo=kick';link.textContent='‹ Demo hiệu ứng';
 main.replaceChildren(hero,panel,link);
 const preview=token=>{
  const s=stickerFor(token);
  drawSticker(image,s);name.textContent=s.label;
 };
 setupStickerPicker(panel,preview,()=>{});
}
