import test from 'node:test';
import assert from 'node:assert/strict';
import {setupMotion,reducedMotion} from '../src/motion-setting.js';
import {turnEffect} from '../src/animation.js';

test('one preference governs turn effects across system modes and persists after a reload',t=>{
 const media=Object.assign(new EventTarget(),{matches:true});
 const saved=new Map();
 const button=()=>({setAttribute(key,value){this[key]=value;}});
 const desktop=button(),phone=button();
 const globals=['window','document','localStorage'];
 const old=globals.map(k=>Object.getOwnPropertyDescriptor(globalThis,k));
 t.after(()=>globals.forEach((k,i)=>{
  if(old[i])Object.defineProperty(globalThis,k,old[i]);else delete globalThis[k];
 }));
 Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},configurable:true});
 globalThis.window=Object.assign(new EventTarget(),{matchMedia:()=>media});
 globalThis.document={documentElement:{dataset:{}}};
 let flashes=0;
 const card={animate(){flashes++;}};
 setupMotion([desktop,phone]);
 assert.equal(reducedMotion(),true);
 turnEffect(card);assert.equal(flashes,0);
 media.matches=false;media.dispatchEvent(new Event('change'));
 assert.equal(reducedMotion(),false);
 media.matches=true;media.dispatchEvent(new Event('change'));
 desktop.onclick();
 assert.equal(phone['aria-pressed'],'true');
 assert.equal(reducedMotion(),false);
 turnEffect(card);assert.equal(flashes,1);
 const reloaded=button();
 setupMotion([reloaded]);
 assert.equal(reloaded['aria-pressed'],'true');
 reloaded.onclick();
 assert.equal(reducedMotion(),true);
 turnEffect(card);assert.equal(flashes,1);
});
