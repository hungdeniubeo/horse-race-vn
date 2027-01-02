// Tokens, unlike image coordinates, persist in chat and local history.
// Keep existing pack names and the first four labels of packs 0–3 stable.
const catalog=[
 ['tiger','Hổ Mập','cop tiger',[
  'Cười xỉu','Hết hồn','Có âm mưu','Nóng máu',
  'Nâng cúp','Mê quá','Mưa trong lòng','Đeo kính ngầu',
  'Tặng hoa hồng','Núp kỹ','Ăn mì','Tung xúc xắc',
  'Ngủ say','Quyết đấu','Xin chào','Soi nước đi',
  'Khóc thác đổ','Quá đỉnh','Choáng váng','Xin tha']],
 ['cat','Mèo Kem','meo kitty cat',[
  'Tặng hoa','Khóc ròng','Thả tim','Quá đỉnh',
  'Cười lăn','Nổi lửa','Ăn cá','Lấp ló',
  'Năn nỉ','Ngủ ngon','Bó tay','Hoàng thượng',
  'Chui hộp','Hết hồn','Quá ngầu','Tung xúc xắc',
  'Liếc nhẹ','Chào nha','Nâng cúp','Cuộn len']],
 ['pony','Ngựa Đua','pony horse',[
  'Vô địch','Xin ra đôi','Choáng váng','Tăng tốc',
  'Cười xỉu','Khóc ròng','Dậm chân','Lên ngôi',
  'Hôn gió','Năn nỉ','Hoảng quá','Ăn cà rốt',
  'Lọt hố','Đá về bãi','Về đích','Ngủ ngon',
  'Quá ngầu','Tặng hoa','Vỗ tay','Ôm tim']],
 ['bunny','Thỏ Bông','bunny rabbit',[
  'Quá ngầu','Hôn gió','Cười lăn','Ngủ ngon',
  'Khóc ròng','Xin chào','Hết hồn','Cổ vũ',
  'Dỗi rồi','Bó tay','Ôm tim','Nâng cúp',
  'Tặng hoa','Tăng tốc','Mắt tim','Tung xúc xắc',
  'Trốn trong cà rốt','Cầu may','Choáng váng','Có âm mưu']],
 ['corgi','Corgi','cho cun dog gau gau',[
  'Xin chào','Cười lăn','Ôm tim','Vẫy đuôi',
  'Cụp tai','Tăng tốc','Ngủ ngon','Ăn bánh',
  'Quạt mát','Nâng cúp','Bó tay','Hết hồn',
  'Mưa trong lòng','Nổi nóng','Nghi lắm','Nhảy múa',
  'Ăn mừng','Quá đỉnh','Chui hộp','Tặng hoa']],
 ['capy','Capybara','capy chuot lang nuoc',[
  'Tắm khoáng','Trà sữa','Ôm tim','Cười xỉu',
  'Ngủ ngon','Tưới cây','Quá ngầu','Quạt mát',
  'Tung xúc xắc','Thèm khoai','Khóc ròng','Hết hồn',
  'Run bần bật','Lật bàn','Ôm gấu','Đầu hàng',
  'Vỗ tay','Nâng cúp','Phóng xe','Trùm chăn']],
 ['panda','Gấu Trúc','panda',[
  'Vui quá','Ăn tre','Cười khúc khích','Hôn gió',
  'Cổ vũ','Huy chương','Năn nỉ','Đánh trống',
  'Hoảng quá','Nổi lửa','Ngủ ngon','Chuồn lẹ',
  'Đầu hàng','Khóc ròng','Mắt tim','Tặng hoa',
  'Chụp ảnh','Quá ngầu','Ôm xúc xắc','Tặng quà']],
 ['duck','Vịt Mầm','vit con duck',[
  'Xin chào','Tự tin','Tăng tốc','Khoe cơ',
  'Ủa gì','Khóc ròng','Cười xỉu','Nổi nóng',
  'Đơ luôn','Hết hồn','Ăn mừng','Nghe nhạc',
  'Hôn gió','Ăn bánh mì','Ngủ ngon','Gọi loa',
  'Quyết đấu','Cổ vũ','Uống trà','Lên ngôi']],
 ['frog','Ếch Cốm','frog op ech',[
  'Cười tít mắt','Hoa sen','Thổi bong bóng','Núp lá',
  'Bắt ruồi','Nhảy múa','Cười lăn','Hết hồn',
  'Toát mồ hôi','Dỗi rồi','Vỡ tim','Thả tim',
  'Nâng cúp','Tung xúc xắc','Lên ngôi','Ngủ ngon',
  'Ăn dưa','Nhảy cao','Có âm mưu','Chào đội trưởng']],
 ['penguin','Cánh Cụt','chim penguin',[
  'Xin chào','Trượt bụng','Vo tuyết','Bắt cá',
  'Đóng băng','Khóc ròng','Cười lăn','Phun lửa',
  'Nổ não','Bó tay','Tặng hoa','Huy chương',
  'Đầu hàng','Mưa trong lòng','Tung xúc xắc','Trượt băng',
  'Vỗ tay','Ngủ ngon','Lâu quá','Tặng quà']],
 ['fox','Cáo Lém','fox cao do',[
  'Có âm mưu','Cười xỉu','Quá ngầu','Nghi lắm',
  'Lêu lêu','Cổ vũ','Cỏ may mắn','Hôn gió',
  'Mắt sáng','Xin lỗi','Tăng tốc','Bật bảo hiểm',
  'Nổi nóng','Khóc ròng','Hoảng quá','Lấp ló',
  'Hóng phim','Nâng cúp','Tung xúc xắc','Ngủ ngon']],
 ['pig','Heo Hồng','lon pig',[
  'Ăn bánh','Cười xỉu','Ngại ghê','Ăn mừng',
  'Ôm tim','Bỏ ống heo','Trà sữa','Đầu bếp',
  'Ăn mì','Năn nỉ','Nóng máu','Liếc nhẹ',
  'Hết hồn','Khóc ròng','Bó tay','Đầu hàng',
  'Chơi tới','Huy chương','Chào nha','Ngủ ngon']],
 ['dice','Xí Ngầu','xi ngau dice xuc xac',[
  'Quá đỉnh','Xin ra đôi','Đôi sáu','Lại ra một',
  'Cười xỉu','Khóc ròng','Hết hồn','Nghi lắm',
  'Chặn đường','Bị đá về bãi','Choáng váng','Đầu hàng',
  'Tăng tốc','Về đích','Nâng cúp','Lên ngôi',
  'Lêu lêu','Ôm tim','Chờ dài cổ','Ngủ ngon']],
 ['dragon','Rồng Lộc','rong con dragon than tai',[
  'Lì xì','Phun lửa','Soi xúc xắc','Cầu may',
  'Cười lăn','Khóc thác đổ','Hết hồn','Nổi nóng',
  'Khoe cơ','Cưỡi mây','Có âm mưu','Run bần bật',
  'Ăn dưa','Mê quá','Cỏ may mắn','Pháo mừng',
  'Đánh trống','Huy chương','Năn nỉ','Ngủ ngon']],
 ['ghost','Ma Nhí','ghost ma con',[
  'Hù nè','Núp sau xúc xắc','Quá ngầu','Run bần bật',
  'Cười xỉu','Khóc ròng','Hết hồn','Bay màu',
  'Xin tha','Núp trong hộp','Cười thầm','Thẻ đỏ',
  'Đội mồ sống dậy','Đóng băng','Nổi nóng','Yểm bùa',
  'Tặng hoa','Hôn gió','Đầu hàng','Ngủ ngon']],
 ['turtle','Rùa Tốc Độ','rua dua turtle rua con',[
  'Tăng tốc','Lật ngửa','Trượt ván','Về đích',
  'Cười lăn','Khóc ròng','Hết hồn','Dỗi rồi',
  'Ngủ giữa đường','Tới lượt rồi','Rụt cổ','Đuối quá',
  'Trà sữa','Thả tim','Năn nỉ','Soi nước đi',
  'Tung xúc xắc','Bật tên lửa','Nâng cúp','Quá ngầu']]
];
const aliases=[
 [/Cười/,'haha ha ha vui lol hihi khà khà'],
 [/Hết hồn|Nổ não|Đơ luôn|Ủa gì/,'sốc wow bất ngờ'],
 [/âm mưu|Lêu lêu|Liếc|Nghi/,'gian xảo cười đểu trêu cà khịa'],
 [/Nóng|Nổi|lửa|Dậm|Lật bàn|Dỗi/,'giận tức cáu lửa'],
 [/Tặng hoa|Tặng quà/,'hồng yêu cảm ơn'],
 [/Khóc|Mưa|Vỡ tim|Cụp tai/,'buồn hu hu huhu nước mắt'],
 [/Thả tim|Ôm tim|Mắt tim|Hôn|Mê quá/,'yêu thương thích love kiss'],
 [/Quá đỉnh|Vỗ tay/,'ok like thích tuyệt vời đồng ý hay'],
 [/Vô địch|Nâng cúp|Huy chương|Lên ngôi|Về đích|Ăn mừng/,'cúp thắng nhất top 1 chúc mừng'],
 [/Xin ra đôi|xúc xắc|Cầu may/,'xúc xắc cầu may lắc tung đổ gieo ra đôi'],
 [/Choáng|Lọt hố|Đá về/,'bị đá chóng mặt rớt nài xỉu kẹt nước'],
 [/Tăng tốc|Cổ vũ|Phóng xe/,'chạy nhanh lên phi cố lên'],
 [/ngầu|chào|Chào/,'kính chào hi yeah'],
 [/Ngủ/,'buồn ngủ mệt zzz'],
 [/Đầu hàng|Bó tay/,'chịu thua thôi'],
 [/Đôi sáu/,'66 đôi 6 ra đôi sáu xuất chuồng'],
 [/Lại ra một/,'xui đen 1 nhất'],
 [/Chặn đường/,'cản kẹt chặn ngựa chắn lối'],
 [/Bị đá|Đá về|Bay màu/,'đá về chuồng bị đá về bãi kick'],
 [/Chờ dài cổ|Tới lượt rồi|Lâu quá/,'chờ lâu quá đến tới lượt nhanh lên đi'],
 [/Thẻ đỏ|Yểm bùa|Hù nè/,'trêu cà khịa chơi xấu'],
 [/Lì xì|Pháo mừng|Cỏ may mắn/,'tết chúc may mắn lấy hên'],
 [/Hoảng|Run bần|mồ hôi/,'sợ lo hồi hộp']
];
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d').trim();
export const packs=catalog.map(([,pack])=>pack);
export const stickers=catalog.flatMap(([id,pack,keywords,names],cover)=>names.map((name,slot)=>{
 const label=pack+' · '+name,tags=aliases.filter(([re])=>re.test(name)).map(([,tag])=>tag);
 return {pack,id,slot,cover,label,token:'[Sticker '+label+']',search:fold([label,keywords,...tags].join(' '))};
}));
const byToken=new Map(stickers.map(s=>[s.token,s]));
export const stickerFor=text=>byToken.get(text);
export function findStickers(query){
 const words=fold(query).split(/\s+/);
 return stickers.filter(s=>words.every(word=>s.search.includes(word)));
}
// Only the small cover sheet is needed for browsing. The selected pack is
// fetched once, including when a sticker arrives in a bubble or old message.
export function drawSticker(el,s,cover=false){
 const slot=cover?s.cover:s.slot,rows=cover?Math.ceil(packs.length/4):5;
 el.className='chat-sticker';
 el.setAttribute('role','img');
 el.setAttribute('aria-label',s.label);
 el.title=s.label;
 const file=cover?'stickers-covers-v3.svg':'stickers-'+s.id+'-v2.svg';
 el.style.backgroundImage='url("'+new URL('./'+file,import.meta.url).href+'")';
 el.style.backgroundSize='400% '+rows*100+'%';
 el.style.backgroundPosition=(slot%4*100/3)+'% '+(Math.floor(slot/4)*100/(rows-1))+'%';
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
