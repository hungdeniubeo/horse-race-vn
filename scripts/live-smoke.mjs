// With npm run dev on port 5173 and Playwright installed, run:
// node scripts/live-smoke.mjs
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const origin='http://127.0.0.1:5173';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
async function post(action,body={},code='',token=''){
 const r=await fetch(origin+'/api/room?code='+code,{method:'POST',headers:{
  'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})
 },body:JSON.stringify({action,...body})});
 assert.ok(r.ok,'Room setup: '+r.status);
 return r.json();
}
async function check(phoneRolls){
 const host=await post('create',{name:'A',color:0});
 const {code}=host.room;
 const guest=await post('join',{name:'B',color:1},code);
 await post('start',{},code,host.token);
 const errors=[];
 const pages=await Promise.all([host,guest].map(async(seat,i)=>{
  const phone=i===0?phoneRolls:!phoneRolls;
  const page=await browser.newPage(phone?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1366,height:900}});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({code,token})=>{
   sessionStorage.setItem('horse-room:'+code,token);
   const now=()=>performance.timeOrigin+performance.now();
   document.addEventListener('pointerdown',()=>{window.inputAt=now();},true);
   document.addEventListener('pointerup',()=>{if(!document.documentElement.classList.contains('phone'))window.inputAt=now();},true);
   new MutationObserver(()=>{
    if(!window.rollAt&&document.querySelector('#dice .die-stage[aria-label="Đang tung"]'))window.rollAt=now();
   }).observe(document,{subtree:true,attributes:true,attributeFilter:['aria-label']});
  },{code,token:seat.token});
  const live=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/live',{timeout:10000});
  await page.goto(origin+'/?room='+code,{waitUntil:'domcontentloaded'});
  assert.equal((await live).status(),200);
  return page;
 }));
 const [a,b]=pages;
 // The observer must see this turn even when all further room reads are blocked.
 await b.route('**/api/room**',route=>route.abort());
 if(phoneRolls)await a.locator('#rollTray').tap();
 else await a.locator('#action').click();
 await Promise.all(pages.map(page=>page.waitForFunction(()=>window.rollAt>0,null,{timeout:5000})));
 const input=await a.evaluate(()=>window.inputAt);
 const seen=await b.evaluate(()=>window.rollAt);
 assert.ok(Number.isFinite(seen-input)&&seen>=input);
 assert.deepEqual(errors,[]);
 console.log(phoneRolls?'Touch → desktop':'Mouse → phone',Math.round(seen-input),'ms to observer DOM');
 await Promise.all(pages.map(page=>page.context().close()));
}
try{await check(true);await check(false);}finally{await browser.close();}
