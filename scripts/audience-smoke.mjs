import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
const origin='http://127.0.0.1:5173';
const errors=[];
const page=async phone=>{
 const p=await browser.newPage(phone?{isMobile:true,hasTouch:true,viewport:{width:390,height:720}}:{viewport:{width:1366,height:900}});
 p.on('pageerror',e=>{console.error(e);errors.push(e.message);});p.setDefaultTimeout(6500);return p;
};
async function shot(p,name){if(process.env.SHOTS)await p.screenshot({path:'../'+name+'.png'});}
try{
 const a=await page(false),b=await page(true),v=await page(true);
 await a.goto(origin);
 await a.click('#onlineButton');await a.fill('#onlineName','Hùng');await a.click('#createRoom');
 await a.waitForSelector('#roomCode');const code=await a.locator('#roomCode').textContent();
 const url=origin+'/?room='+code;
 await b.goto(url);await b.waitForSelector('#joinRoom:enabled');await shot(b,'join');
 await b.click('#joinRoom');await b.waitForSelector('#roomCode');
 assert.ok((await b.inputValue('#lobbyName')).trim().length>0);
 assert.equal(await b.locator('#chatInput').isVisible(),false);
 await b.click('#lobbyChatButton');await b.waitForSelector('#chatInput');
 await b.click('#lobbyChatButton');assert.equal(await b.locator('#chatInput').isVisible(),false);
 assert.equal(await a.locator('#chatInput').isVisible(),true);
 await shot(a,'lobby');await a.click('#startRoom');
 await a.waitForSelector('#chatInput');
 await v.goto(url);await v.waitForSelector('#joinRoom:enabled');await shot(v,'watch');
 assert.equal(await v.locator('#joinRoom').textContent(),'Vào xem');
 await v.fill('#onlineName','Thỏ');await v.click('#joinRoom');
 await v.waitForSelector('#chatButton');
 await a.waitForFunction(()=>document.getElementById('eyeCount').textContent==='1');
 assert.ok(await v.locator('#rollTray').isDisabled());
 await v.click('#action');
 await v.waitForFunction(()=>document.getElementById('action').textContent==='Hủy đăng ký');
 assert.equal(await v.locator('#chatInput').isVisible(),false);
 await v.click('#chatButton');await v.waitForSelector('#chatInput');
 for(const s of ['Chào cả nhà! 🥰','🚀🚀','<b>Thử chat liên tục</b>']){
  await v.fill('#chatInput',s);await v.press('#chatInput','Enter');
 }
 await a.waitForFunction(()=>document.querySelectorAll('#messages>div').length===3);
 assert.equal(await a.locator('#messages span').last().textContent(),'<b>Thử chat liên tục</b>');
 await a.fill('#chatInput','Chào Thỏ 🐰');await a.press('#chatInput','Enter');
 await v.waitForFunction(()=>document.querySelectorAll('#messages>div').length===4);
 await shot(v,'chat');await shot(a,'pc');
 await v.click('#chatClose');
 await v.click('#emojiButton');await v.locator('#emojiPicker button').first().click();
 await a.waitForFunction(()=>document.querySelectorAll('#messages>div').length===5);
 await v.click('#emojiButton');
 await v.reload();await v.waitForSelector('#chatButton');
 await v.click('#chatButton');await v.waitForFunction(()=>document.querySelectorAll('#messages>div').length===5);
 await v.click('#chatClose');
 for(const [width,height] of [[320,480],[360,640],[390,664],[430,780],[844,390]]){
  await v.setViewportSize({width,height});
  await v.waitForFunction(()=>document.querySelector('#new').getBoundingClientRect().right<=innerWidth+1);
  const clipped=await v.evaluate(()=>['chatButton','sound','playersButton','audienceCount','board','dice','action','turnCard'].filter(id=>{const b=document.getElementById(id).getBoundingClientRect();return b.left<0||b.right>innerWidth+1||b.bottom>innerHeight+1||!b.width;}));
  assert.deepEqual(clipped,[],width+' '+clipped);
 }
 assert.equal(await a.locator('#chatButton').isVisible(),false);
 await a.click('#action');await v.waitForSelector('#dice [aria-label="Đang tung"]');
 // A saved four-player match one click before third place.
 const finish=await page(true);
 await finish.goto(origin);
 await finish.evaluate(()=>{
  const key='horse-race-vn-v1',save=JSON.parse(localStorage.getItem(key)),s=save.state;
  s.players[1].name='Gấu'.repeat(13);
  for(let i=1;i<=2;i++){
   s.players[i].rank=i;s.players[i].horses=[3,4,5,6].map(step=>({zone:'home',step}));
  }
  s.players[0].horses=[2,4,5,6].map(step=>({zone:'home',step}));
  s.winner=1;s.phase='move';s.dice=[2,2];
  localStorage.setItem(key,JSON.stringify(save));
 });
 await finish.reload();await finish.click('#action');
 await finish.waitForSelector('.rank-celebration[data-rank="3"]');
 await finish.waitForSelector('#resultDialog');
 assert.equal(await finish.locator('#resultTable .score-row').count(),4);
 for(const [width,height] of [[320,480],[390,720],[1366,768]]){
  await finish.setViewportSize({width,height});
  assert.ok(await finish.locator('#resultDialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 }
 await finish.click('#resultDetails summary');
 assert.match(await finish.locator('#resultLog').textContent(),/Về hạng 3/);
 await finish.click('#resultAgain');await finish.waitForSelector('#action:enabled');
 assert.ok(await finish.locator('#resultDialog').isHidden());
 assert.deepEqual(errors,[]);
 console.log('PC, phone, spectator, chat, reaction, restore, 5 layouts and live roll passed.');
}finally{await browser.close();}
