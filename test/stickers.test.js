import test from 'node:test';
import assert from 'node:assert/strict';
import {findStickers,stickerFor,stickers,recentStickers,rememberSticker} from '../src/stickers.js';

test('sticker lookup is exact and only resolves the local catalog',()=>{
 assert.equal(stickers.length,16);
 for(const item of stickers)assert.equal(stickerFor(item.token),item);
 for(const text of ['[Sticker https://example.com]','hey '+stickers[0].token,'😂','<img>'])assert.equal(stickerFor(text),undefined);
});
test('sticker search understands Vietnamese without diacritics and common reactions',()=>{
 assert.deepEqual(findStickers(' Haha ').map(s=>s.index),[0,14]);
 assert.deepEqual(findStickers('ngua xuc xac'),findStickers('XÚC XẮC ngựa'));
 assert.equal(findStickers('xuc xac')[0].index,9);
 assert.equal(findStickers('Vo dich')[0].index,8);
 assert.deepEqual(findStickers('zzz hoa'),[]);
});
test('recent stickers are bounded, unique, newest first and tolerate invalid storage',t=>{
 let value='{';
 const storage={getItem:()=>value,setItem:(_,data)=>{value=data;}};
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage;});
 assert.deepEqual(recentStickers(),[]);
 stickers.forEach(rememberSticker);rememberSticker(stickers[12]);
 assert.deepEqual(recentStickers().map(s=>s.index),[12,15,14,13,11,10,9,8]);
 storage.getItem=()=>{throw new Error('Storage unavailable');};
 assert.deepEqual(recentStickers(),[]);
});
