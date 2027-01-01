const animals=['Gấu','Cáo','Thỏ','Sóc','Mèo','Rái cá','Cún','Hươu','Vịt','Cánh cụt','Cú','Nhím'];
const traits=['dễ thương','nhí nhảnh','đáng yêu','tinh nghịch','lém lỉnh','may mắn','má hồng','mộng mơ','hạt tiêu','tí hon','ham vui','mũm mĩm'];
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('vi',{granularity:'grapheme'}):null;
export function fitName(value,limit=40){
 const name=String(value??'').normalize('NFC').trim().replace(/\s+/gu,' ');
 const letters=segmenter?Array.from(segmenter.segment(name),part=>part.segment):Array.from(name);
 return letters.length>limit?letters.slice(0,limit).join('')+'…':name;
}
export function nickname(existing=[],rand=Math.random){
 const used=new Set(existing);
 const start=Math.floor(rand()*animals.length*traits.length);
 for(let i=0;i<animals.length*traits.length;i++){
  const n=start+i;
  const name=animals[n%animals.length]+' '+traits[Math.floor(n/animals.length)%traits.length];
  if(!used.has(name))return name;
 }
 return 'Bạn mới';
}
