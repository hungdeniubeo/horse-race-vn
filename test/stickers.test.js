import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {packs,drawSticker,findStickers,stickerFor,stickers,recentStickers,rememberSticker} from '../src/stickers.js';

test('sixteen packs of 20 unique local stickers have artwork at every position',()=>{
 assert.equal(packs.length,16);
 assert.equal(stickers.length,packs.length*20);
 const sheets=new Set(),covers=new Set();
 for(const name of packs){
  const items=stickers.filter(item=>item.pack===name);
  assert.equal(items.length,20);
  const coords=new Set();
  for(const item of items){
   assert.equal(stickerFor(item.token),item);
   const el={setAttribute(){},style:{}};
   drawSticker(el,item);coords.add(el.style.backgroundPosition);
   assert.ok(el.style.backgroundImage.endsWith('stickers-'+item.id+'-v2.svg")'));
   assert.equal(el.style.backgroundSize,'400% 500%');
   drawSticker(el,item,true);
   assert.ok(el.style.backgroundImage.endsWith('stickers-covers-v3.svg")'));
   assert.equal(el.style.backgroundSize,'400% 400%');
   covers.add(el.style.backgroundPosition);
  }
  assert.equal(coords.size,20);
  sheets.add(items[0].id);
 }
 assert.equal(sheets.size,packs.length);
 assert.equal(covers.size,packs.length);
 for(const id of [...sheets,'covers']){
  const svg=readFileSync(new URL('../src/stickers-'+id+(id==='covers'?'-v3.svg':'-v2.svg'),import.meta.url),'utf8');
  const webp=Buffer.from(svg.match(/base64,([A-Za-z0-9+/=]+)"/)[1],'base64');
  assert.equal(webp.toString('ascii',8,16),'WEBPVP8X');
  assert.equal(webp.readUIntLE(24,3)+1,id==='covers'?448:576);
  assert.equal(webp.readUIntLE(27,3)+1,id==='covers'?448:720);
 }
 for(const text of ['[Sticker https://example.com]','hey '+stickers[0].token,'😂','<img>'])assert.equal(stickerFor(text),undefined);
});
test('previous message tokens still resolve to the original four stickers in each pack',()=>{
 const old=['Cười xỉu','Hết hồn','Có âm mưu','Nóng máu','Tặng hoa','Khóc ròng','Thả tim','Quá đỉnh',
  'Vô địch','Xin ra đôi','Choáng váng','Tăng tốc','Quá ngầu','Hôn gió','Cười lăn','Ngủ ngon'];
 old.forEach((label,i)=>{
  const name=['Hổ Mập','Mèo Kem','Ngựa Đua','Thỏ Bông'][Math.floor(i/4)];
  assert.equal(stickerFor('[Sticker '+name+' · '+label+']').slot,i%4);
 });
});
test('sticker search understands Vietnamese without diacritics and common reactions',()=>{
 const laughs=findStickers(' Haha ');
 assert.equal(laughs[0].label,'Hổ Mập · Cười xỉu');
 assert.equal(new Set(laughs.map(s=>s.pack)).size,packs.length);
 assert.deepEqual(findStickers('ngua xuc xac'),findStickers('XÚC XẮC ngựa'));
 assert.equal(findStickers('ngua xuc xac')[0].label,'Ngựa Đua · Xin ra đôi');
 assert.equal(findStickers('Vo dich')[0].label,'Ngựa Đua · Vô địch');
 assert.equal(findStickers('lot ho')[0].label,'Ngựa Đua · Lọt hố');
 assert.equal(findStickers('capy lat ban')[0].label,'Capybara · Lật bàn');
 assert.equal(findStickers('cho corgi').length,20);
 assert.equal(findStickers('xi ngau doi 6')[0].label,'Xí Ngầu · Đôi sáu');
 assert.equal(findStickers('rong li xi')[0].label,'Rồng Lộc · Lì xì');
 assert.equal(findStickers('ma nhi the do')[0].label,'Ma Nhí · Thẻ đỏ');
 assert.equal(findStickers('rua toi luot')[0].label,'Rùa Tốc Độ · Tới lượt rồi');
 assert.ok(findStickers('da ve chuong').some(s=>s.label==='Xí Ngầu · Bị đá về bãi'));
 assert.deepEqual(findStickers('zzz hoa'),[]);
});
test('recent stickers are bounded, unique, newest first and tolerate invalid storage',t=>{
 let value='{';
 const storage={getItem:()=>value,setItem:(_,data)=>{value=data;}};
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage;});
 assert.deepEqual(recentStickers(),[]);
 stickers.forEach(rememberSticker);rememberSticker(stickers.at(-2));
 assert.deepEqual(recentStickers(),[2,1,3,4,5,6,7,8].map(i=>stickers.at(-i)));
 storage.getItem=()=>{throw new Error('Storage unavailable');};
 assert.deepEqual(recentStickers(),[]);
});
