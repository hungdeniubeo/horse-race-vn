import test from 'node:test';
import assert from 'node:assert/strict';
import {bindQuickRoll,setupPhone} from '../src/phone.js';

function fire(el,type,init={}){
 const e=Object.assign(new Event(type,{cancelable:true}),init);
 el.dispatchEvent(e);
 return e;
}

test('phone rolls on contact and a long press cannot replay a command on release',()=>{
 const button=new EventTarget();
 let rolls=0,clicks=0,allowed=true;
 bindQuickRoll(button,()=>true,()=>allowed,()=>{rolls++;allowed=false;});
 button.addEventListener('click',()=>clicks++);
 for(const pointerType of ['touch','mouse','pen']){
  const before=rolls;
  assert.ok(fire(button,'pointerdown',{button:0,pointerType}).defaultPrevented);
  assert.equal(rolls,before+1);
  fire(button,'pointerdown',{button:0,isPrimary:false});
  allowed=true;
  fire(button,'pointerup',{button:0,pointerType});
  fire(button,'click',{detail:1});
  assert.equal(clicks,0);
 }
 fire(button,'click',{detail:0});
 assert.equal(clicks,1,'keyboard and assistive clicks remain available');
 assert.ok(fire(button,'contextmenu').defaultPrevented);
});

test('out-of-turn taps and desktop charging never trigger a quick roll',()=>{
 const button=new EventTarget();
 let phone=true,canAct=false;
 bindQuickRoll(button,()=>phone,()=>canAct,()=>assert.fail('unexpected roll'));
 fire(button,'pointerdown',{button:0});
 canAct=true;
 fire(button,'pointerdown',{button:2});
 phone=false;
 assert.equal(fire(button,'pointerdown',{button:0}).defaultPrevented,false);
 assert.equal(fire(button,'contextmenu').defaultPrevented,false);
});

test('phone player list uses the original live panel and restores desktop after resize',t=>{
 class Node extends EventTarget{
  append(el){el.parentElement=this;}
  after(el){el.parentElement=this.parentElement;}
  showModal(){this.open=true;}
  close(){this.open=false;fire(this,'close');}
 }
 const nodes=new Map();
 const $=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};
 const meta={content:'width=device-width,initial-scale=1'};
 const media=Object.assign(new EventTarget(),{matches:true});
 globalThis.document=Object.assign(new EventTarget(),{
  documentElement:{classList:{toggle(){}}},querySelector:()=>meta
 });
 t.after(()=>delete globalThis.document);
 $('side').append($('playersPanel'));$('play').append($('board'));
 let changes=0;
 setupPhone($,media,()=>changes++);
 assert.match(meta.content,/user-scalable=no/);
 assert.equal($('moveChoices').parentElement,$('turnCard'));
 assert.ok(fire(document,'gesturestart').defaultPrevented);
 assert.ok(fire(document,'touchmove',{touches:[{},{}]}).defaultPrevented);
 assert.ok(!fire(document,'touchmove',{touches:[{}]}).defaultPrevented);
 for(const dismiss of [()=>$('closePlayers').onclick(),()=>fire($('playersDialog'),'click')]){
  $('playersButton').onclick();
  assert.equal($('playersPanel').parentElement,$('playersDialog'));
  dismiss();
  assert.equal($('playersDialog').open,false);
  assert.equal($('playersPanel').parentElement,$('side'));
 }
 $('playersButton').onclick();media.matches=false;fire(media,'change');
 assert.equal(changes,1);
 assert.equal($('playersDialog').open,false);
 assert.equal($('playersPanel').parentElement,$('side'));
 assert.equal($('moveChoices').parentElement,$('play'));
 assert.equal(meta.content,'width=device-width,initial-scale=1');
 assert.equal(fire(document,'gesturestart').defaultPrevented,false);
});
