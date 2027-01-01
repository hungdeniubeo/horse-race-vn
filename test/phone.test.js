import test from 'node:test';
import assert from 'node:assert/strict';
import {bindRollPress,setupPhone} from '../src/phone.js';

function fire(el,type,init={}){
 const e=Object.assign(new Event(type,{cancelable:true}),init);
 el.dispatchEvent(e);
 return e;
}

test('tray and button charge on contact and roll once on release, including short taps',()=>{
 const tray=new EventTarget(),action=new EventTarget();
 let starts=0,rolls=0,clicks=0;
 bindRollPress([tray,action],()=>true,()=>true,()=>starts++,launch=>{if(launch)rolls++;});
 for(const control of [tray,action]){
  control.addEventListener('click',()=>clicks++);
  for(const pointerType of ['touch','mouse','pen']){
   const down={pointerId:3,pointerType,button:0};
   const before=rolls;
   assert.ok(fire(control,'pointerdown',down).defaultPrevented);
   assert.equal(starts,before+1);
   assert.equal(rolls,before);
   fire(control,'pointerdown',{button:0,isPrimary:false,pointerId:4});
   fire(control,'pointerup',{pointerId:4});
   assert.equal(rolls,before);
   fire(control,'pointerup',down);
   fire(control,'lostpointercapture',down);
   fire(control,'click',{detail:1});
   assert.equal(rolls,before+1);
   assert.equal(clicks,0);
  }
  assert.ok(fire(control,'contextmenu').defaultPrevented);
 }
 fire(action,'click',{detail:0});
 assert.equal(clicks,1,'keyboard clicks remain available');
});

test('cancel, lost capture and blur reset the hold without launching or accepting a second finger',()=>{
 const tray=new EventTarget(),button=new EventTarget(),ends=[];
 let allowed=false,starts=0;
 const reset=bindRollPress([tray,button],()=>true,()=>allowed,()=>starts++,go=>ends.push(go));
 const down={button:0,pointerId:1};
 fire(tray,'pointerdown',down);
 assert.equal(starts,0);
 allowed=true;
 for(const type of ['pointercancel','lostpointercapture','blur']){
  fire(tray,'pointerdown',down);
  fire(button,'pointerdown',{button:0,pointerId:2});
  fire(button,'pointerup',{pointerId:2});
  if(type==='blur')reset(false);
  else fire(tray,type,down);
  fire(tray,'pointerup',down);
 }
 assert.equal(starts,3);
 assert.deepEqual(ends,[false,false,false]);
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
