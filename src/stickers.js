// Only exact, known chat shortcuts become artwork. Older clients still show
// readable labels and the live channel never transfers images or remote URLs.
export const packs=['Hổ Mập','Mèo Kem','Ngựa Đua','Thỏ Bông'];
const entries=[
 ['Cười xỉu','haha ha ha vui lol cười ra nước mắt'],
 ['Hết hồn','sốc wow bất ngờ'],
 ['Có âm mưu','gian xảo cười đểu trêu'],
 ['Nóng máu','giận tức cáu lửa'],
 ['Tặng hoa','hồng yêu cảm ơn'],
 ['Khóc ròng','buồn hu hu huhu nước mắt'],
 ['Thả tim','yêu thương thích love'],
 ['Quá đỉnh','ok like thích tuyệt vời đồng ý'],
 ['Vô địch','cúp thắng nhất top 1 chúc mừng'],
 ['Xin ra đôi','xúc xắc cầu may lắc tung đổ gieo'],
 ['Choáng váng','bị đá chóng mặt rớt nài xỉu'],
 ['Tăng tốc','chạy nhanh lên phi cố lên'],
 ['Quá ngầu','kính chào hi yeah'],
 ['Hôn gió','yêu tim kiss'],
 ['Cười lăn','haha ha ha vui lol'],
 ['Ngủ ngon','buồn ngủ mệt zzz']
];
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d').trim();
export const stickers=entries.map(([name,tags],index)=>{
 const pack=packs[Math.floor(index/4)],label=pack+' · '+name;
 return {index,pack,label,token:'[Sticker '+label+']',search:fold(label+' '+tags)};
});
const byToken=new Map(stickers.map(s=>[s.token,s]));
export const stickerFor=text=>byToken.get(text);
export function findStickers(query){
 const words=fold(query).split(/\s+/);
 return stickers.filter(s=>words.every(word=>s.search.includes(word)));
}
export function drawSticker(el,s){
 el.className='chat-sticker';
 el.setAttribute('role','img');
 el.setAttribute('aria-label',s.label);
 el.title=s.label;
 el.style.backgroundPosition=(s.index%4*100/3)+'% '+(Math.floor(s.index/4)*100/3)+'%';
}
const key='horse-stickers-recent-v1';
export function recentStickers(){
 try{
  const tokens=JSON.parse(localStorage.getItem(key));
  return Array.isArray(tokens)?[...new Set(tokens)].map(stickerFor).filter(Boolean).slice(0,8):[];
 }catch{return [];}
}
export function rememberSticker(s){
 const latest=[s,...recentStickers().filter(item=>item!==s)].slice(0,8);
 try{localStorage.setItem(key,JSON.stringify(latest.map(item=>item.token)));}catch{}
}
