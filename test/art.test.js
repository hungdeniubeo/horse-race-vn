import test from 'node:test';
import assert from 'node:assert/strict';
import {HORSE_ART,makeHorseArt} from '../src/horse-art.js';
test('four distinct original horse renders have valid WebP containers',()=>{
  assert.equal(HORSE_ART.length,4);
  assert.equal(new Set(HORSE_ART).size,4);
  for(const art of HORSE_ART) {
    assert.match(art,/^data:image\/webp;base64,/);
    const file=Buffer.from(art.split(',')[1],'base64');
    assert.equal(file.toString('ascii',0,4),'RIFF');
    assert.equal(file.toString('ascii',8,12),'WEBP');
    assert.ok(file.length>2000);
  }
});
test('horse art creates a non-draggable decorative img matching seat color',()=>{
  const old=globalThis.document;
  try{
    globalThis.document={createElement(tag){return {tag,setAttribute(k,v){this[k]=v;}}}};
    const img=makeHorseArt(2);
    assert.equal(img.tag,'img');assert.equal(img.src,HORSE_ART[2]);
    assert.equal(img.className,'horse-art');assert.equal(img.draggable,false);
    assert.equal(img.alt,'');assert.equal(img['aria-hidden'],'true');
  }finally{globalThis.document=old;}
});
