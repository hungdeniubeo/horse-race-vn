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
async function centered(p,selector){
 await p.waitForSelector(selector);
 const offsets=await p.locator(selector).evaluate(button=>{
  const box=button.getBoundingClientRect(),icon=button.querySelector('svg').getBoundingClientRect();
  return [Math.abs(box.x+box.width/2-icon.x-icon.width/2),Math.abs(box.y+box.height/2-icon.y-icon.height/2)];
 });
 assert.ok(offsets.every(n=>n<1),selector+' is off center: '+offsets.join(','));
}
async function checkPodiumCenter(p){
 const offsets=await p.locator('#board > .podium').evaluate(el=>{
  const rect=selector=>el.parentElement.querySelector(selector).getBoundingClientRect();
  const center=rect('.center'),card=rect('.rank-card'),crest=rect('.podium-crest');
  return [Math.abs(card.x+card.width/2-center.x-center.width/2),
   Math.abs((crest.top+card.bottom)/2-center.y-center.height/2)];
 });
 assert.ok(offsets.every(n=>n<1),'Podium off board center: '+offsets.join(','));
}
async function checkStickers(p){
 await p.click('#stickerNav [aria-label="Bộ sticker"]');
 assert.equal(await p.locator('#stickerPacks button').count(),16);
 assert.ok(await p.locator('#stickerPacks').evaluate(el=>el.clientHeight>48&&el.scrollWidth<=el.clientWidth+1));
 await p.click('#stickerPacks [aria-label="Corgi"]');
 await p.click('#stickerNav [aria-label="Bộ sau"]');
 assert.equal(await p.locator('#stickerNav span').textContent(),'Capybara');
 const boxes=await p.locator('#stickerGrid button').evaluateAll(nodes=>nodes.map(el=>{
  const {top,bottom,left,right}=el.getBoundingClientRect();return {top,bottom,left,right};
 }));
 assert.equal(boxes.length,20);
 for(const [i,b] of boxes.entries()){
  for(const prev of boxes.slice(0,i)){
   assert.ok(prev.bottom<=b.top||prev.right<=b.left,'Overlapping sticker '+i);
  }
 }
 assert.ok(await p.locator('.sticker-search').evaluate(el=>{
  const [a,b]=[...el.children].map(x=>x.getBoundingClientRect());
  return a.right<=b.left&&Math.abs(a.y+a.height/2-b.y-b.height/2)<1;
 }),'Misaligned sticker search');
}
async function checkDialogs(p,phone){
 await p.goto(origin);
 await centered(p,'#sound');
 for(const [trigger,close] of [['new','closeSetup'],['rulesButton','closeRules'],['onlineButton','onlineClose'],...(phone?[['playersButton','closePlayers']]:[])]){
  await p.click('#'+trigger);
  await centered(p,'#'+close);
  assert.ok(await p.locator('dialog[open]').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Wide dialog: '+close);
  await p.click('#'+close);
  await p.waitForSelector('dialog[open]',{state:'detached'});
 }
}
async function checkDesktop(p,count){
 await p.waitForSelector('html.at-table #side > #chatDock #chatInput');
 await p.waitForSelector('#players .player-card:nth-child('+count+'):last-child');
 for(const [width,height] of [[1024,640],[1280,720],[1366,768],[1440,846],[1440,861],[1520,916],[1920,1080]]){
  await p.setViewportSize({width,height});
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const layout=await p.evaluate(()=>{
   const rect=id=>document.getElementById(id).getBoundingClientRect();
   const mid=r=>r.top+r.height/2;
   const feedback=document.querySelector('.turn-feedback').getBoundingClientRect();
   const cards=Array.from(document.querySelectorAll('#players .player-card'));
   const clipped=['board','dice','playersPanel','chatDock','chatInput','chatSend'].filter(id=>{
    const r=rect(id);return !r.width||r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1;
   });
   const rows=new Set(cards.map(card=>card.getBoundingClientRect().top)).size;
   const badgeFits=cards.every(card=>{
    const meter=card.querySelector('.player-insurance'),badge=card.querySelector('.turn-tag,.rank-tag');
    return !meter||!badge||meter.getBoundingClientRect().right<=badge.getBoundingClientRect().left;
   });
   return {
    clipped,
    compact:rows===(cards.length===4&&rect('players').width<428?2:1)&&rect('playersPanel').height<=rows*70+36,
    badgeFits,
    controls:rect('turnCard').bottom-rect('action').bottom<=18&&rect('action').height>=40&&
     Math.abs(mid(feedback)-mid(rect('action')))<1,
    fits:cards.every(card=>card.scrollWidth<=card.clientWidth+1),
    ordered:rect('turnCard').bottom<rect('playersPanel').top&&rect('playersPanel').bottom<rect('chatDock').top,
    readable:rect('messages').height>=(innerHeight>=720?132:92),
    duplicate:rect('openHistory').width>0
   };
  });
  assert.deepEqual(layout,{clipped:[],compact:true,badgeFits:true,controls:true,fits:true,ordered:true,readable:true,duplicate:false},
   count+' seats at '+width+'x'+height+' '+JSON.stringify(layout));
 }
 await p.setViewportSize({width:1366,height:900});
}
try{
 const a=await page(false),b=await page(true),v=await page(true);
 await checkDialogs(a,false);
 await checkDialogs(b,true);
 await b.setViewportSize({width:320,height:480});
 await checkDialogs(b,true);
 await b.setViewportSize({width:844,height:390});
 await checkDialogs(b,true);
 await b.setViewportSize({width:390,height:720});
 await a.click('#onlineButton');await a.fill('#onlineName','Hùng');await a.click('#createRoom');
 await a.waitForSelector('#roomCode');const code=await a.locator('#roomCode').textContent();
 const url=origin+'/?room='+code;
 await b.goto(url);await b.waitForSelector('#joinRoom:enabled');await shot(b,'join');
 await b.click('#joinRoom');await b.waitForSelector('#roomCode');
 assert.ok((await b.inputValue('#lobbyName')).trim().length>0);
 for(const p of [a,b]){
  assert.equal(await p.locator('#lobby #chatDock, #lobbyChat, #lobbyChatButton').count(),0);
  assert.equal(await p.locator('#chatDock:visible, #chatButton:visible, #chatInput:visible').count(),0);
 }
 await shot(a,'lobby');await a.click('#startRoom');
 await a.waitForSelector('#chatInput');
 await b.waitForSelector('html.at-table #chatButton');
 assert.equal(await b.locator('#chatInput').isVisible(),false);
 await b.tap('#chatButton');await b.waitForSelector('#chatInput');
 await b.tap('#chatSmile');await checkStickers(b);await b.tap('#emojiTab');await b.tap('#emojiGrid button');
 assert.equal(await b.inputValue('#chatInput'),'😂');
 await b.fill('#chatInput','');
 await b.tap('#chatClose');assert.equal(await b.locator('#chatInput').isVisible(),false);
 await checkDesktop(a,2);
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
 await a.waitForSelector('#boardFoot .viewer-bubble');
 assert.equal(await a.locator('.viewer-bubble .bubble-text').textContent(),'<b>Thử chat liên tục</b>');
 assert.equal(await a.locator('.viewer-bubble .bubble-text b').count(),0);
 await a.fill('#chatInput','Chào Thỏ 🐰');await a.press('#chatInput','Enter');
 await v.waitForFunction(()=>document.querySelectorAll('#messages>div').length===4);
 await b.waitForSelector('#boardFoot .chat-bubble:not(.viewer-bubble)');
 assert.equal(await b.locator('#boardFoot .chat-bubble b').textContent(),'Hùng');
 assert.equal(await b.locator('#boardFoot .bubble-text').textContent(),'Chào Thỏ 🐰');
 assert.equal(await b.locator('#roomNotices').getByText(/Chào Thỏ/).count(),0);
 assert.equal(await v.locator('.chat-bubble').count(),0);
 assert.ok(await b.locator('.chat-bubble').evaluate(el=>{
  const box=el.getBoundingClientRect();
  return getComputedStyle(el).pointerEvents==='none'&&box.top>=document.querySelector('#board').getBoundingClientRect().bottom
    &&box.bottom<=document.querySelector('#turnCard').getBoundingClientRect().top+1;
 }));
 await centered(v,'#chatClose');await centered(v,'#chatSmile');await centered(v,'#chatSend');
 await v.tap('#messages > div:last-child .message-like');
 await v.getByRole('button',{name:'Haha',exact:true}).tap();
 await a.waitForFunction(()=>document.querySelector('#messages > div:last-child .message-like').textContent==='😂 1');
 await a.click('#messages > div:last-child .message-like');
 await a.getByRole('button',{name:'Thích',exact:true}).click();
 await v.waitForFunction(()=>document.querySelector('#messages > div:last-child .message-like').textContent.endsWith(' 2'));
 await v.tap('#messages > div:last-child .message-like');
 await v.getByRole('button',{name:'Haha',exact:true}).tap();
 await a.waitForFunction(()=>document.querySelector('#messages > div:last-child .message-like').textContent==='👍 1');
 await v.fill('#chatInput','A B');
 await v.locator('#chatInput').evaluate(input=>input.setSelectionRange(1,2));
 await v.tap('#chatSmile');await v.tap('#emojiTab');await v.tap('#emojiGrid button');await v.tap('#emojiGrid button');
 assert.equal(await v.inputValue('#chatInput'),'A😂😂B');
 await v.tap('#chatSmile');
 await v.focus('#chatInput');
 await v.evaluate(()=>{
  Object.defineProperty(window.visualViewport,'height',{configurable:true,value:310});
  window.visualViewport.dispatchEvent(new Event('resize'));
 });
 assert.ok(await v.locator('#chatDock').evaluate(el=>{
  const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=311;
 }));
 await v.evaluate(()=>{
  delete window.visualViewport.height;
  window.visualViewport.dispatchEvent(new Event('resize'));
 });
 await shot(v,'chat');await shot(a,'pc');
 await v.click('#chatClose');await v.tap('#chatButton');
 assert.equal(await v.inputValue('#chatInput'),'A😂😂B');
 await v.click('#chatClose');
 await v.click('#emojiButton');await v.locator('#emojiPicker button').first().click();
 await a.waitForFunction(()=>document.querySelectorAll('#messages>div').length===5);
 await v.click('#emojiButton');
 await v.reload();await v.waitForSelector('#chatButton');
 await v.click('#chatButton');await v.waitForFunction(()=>document.querySelectorAll('#messages>div').length===5);
 // Send from the phone viewer and the PC player, then check restore.
 await v.fill('#chatInput','Tin nhắn nháp');
 await v.tap('#chatSmile');await centered(v,'#pickerClose');
 await v.fill('#stickerSearch','haha');
 assert.ok(await v.locator('#stickerGrid button').count()>=12);
 await v.tap('#stickerGrid button');
 await a.waitForSelector('#messages .chat-sticker[aria-label="Hổ Mập · Cười xỉu"]');
 assert.equal(await v.inputValue('#chatInput'),'Tin nhắn nháp');
 await a.click('#chatSmile');await checkStickers(a);
 await a.click('#stickerNav [aria-label="Bộ sticker"]');
 await a.click('#stickerPacks [aria-label="Ngựa Đua"]');
 assert.equal(await a.locator('#stickerGrid button').count(),20);
 await a.click('#stickerGrid button');
 await v.waitForSelector('#messages .chat-sticker[aria-label="Ngựa Đua · Vô địch"]');
 await a.waitForSelector('#players .player-card .chat-bubble .chat-sticker[aria-label="Ngựa Đua · Vô địch"]');
 await b.waitForSelector('#boardFoot .chat-bubble .chat-sticker[aria-label="Ngựa Đua · Vô địch"]');
 await v.reload();await v.tap('#chatButton');
 await v.waitForFunction(()=>document.querySelectorAll('#messages .chat-sticker').length===2);
 await v.tap('#chatSmile');await v.tap('#stickerNav [aria-label="Gần đây"]');
 assert.equal(await v.locator('#stickerGrid button').count(),1);
 await v.tap('#stickerNav [aria-label="Bộ sticker"]');
 await v.tap('#stickerPacks [aria-label="Capybara"]');
 await v.tap('#stickerGrid [aria-label="Gửi Capybara · Lật bàn"]');
 await a.waitForSelector('#messages .chat-sticker[aria-label="Capybara · Lật bàn"]');
 await v.tap('#chatSmile');
 assert.equal(await v.locator('#stickerNav span').textContent(),'Capybara');
 await v.tap('#stickerNav [aria-label="Bộ sticker"]');
 await v.tap('#stickerPacks [aria-label="Rùa Tốc Độ"]');
 await v.tap('#stickerGrid [aria-label="Gửi Rùa Tốc Độ · Quá ngầu"]');
 await a.waitForSelector('#messages .chat-sticker[aria-label="Rùa Tốc Độ · Quá ngầu"]');
 await v.click('#chatClose');
 for(const [width,height] of [[320,480],[360,640],[390,664],[430,780],[844,390]]){
  await v.setViewportSize({width,height});
  await v.waitForFunction(()=>document.querySelector('#new').getBoundingClientRect().right<=innerWidth+1);
  const clipped=await v.evaluate(()=>['chatButton','sound','playersButton','audienceCount','board','dice','action','turnCard'].filter(id=>{const b=document.getElementById(id).getBoundingClientRect();return b.left<0||b.right>innerWidth+1||b.bottom>innerHeight+1||!b.width;}));
  assert.deepEqual(clipped,[],width+' '+clipped);
  await v.tap('#chatButton');await v.waitForSelector('#chatDock');
  await v.tap('#chatSmile');
  const fits=await v.evaluate(()=>['chatDock','chatClose','chatSmile','chatInput','chatIcons','chatSend'].every(id=>{
   const el=document.getElementById(id),r=el.getBoundingClientRect();
   return r.width&&r.height&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0;
  }));
  assert.ok(fits,'Chat outside viewport at '+width);
  await checkStickers(v);
  assert.ok(await v.locator('#stickerGrid').evaluate(el=>el.clientHeight>48&&el.scrollWidth<=el.clientWidth+1));
  await v.tap('#pickerClose');
  await v.tap('#chatClose');
 }
 assert.equal(await a.locator('#chatButton').isVisible(),false);
 await a.click('#action');await v.waitForSelector('#dice [aria-label="Đang tung"]');
 // Restore three and four seats with long names and a populated chat.
 for(const count of [3,4]){
  const full=await page(false);
  const post=async(action,code,token,body)=>{
   const res=await full.request.post(origin+'/api/room'+(code?'?code='+code:''),{
    headers:token?{Authorization:'Bearer '+token}:{},data:{action,...body}
   });
   assert.ok(res.ok());return res.json();
  };
  const host=await post('create',null,null,{name:'H'.repeat(40),color:0});
  const table=host.room.code;
  for(let color=1;color<count;color++)await post('join',table,null,{name:'Người chơi '+color+' 🐴'.repeat(20),color});
  await post('start',table,host.token,{});
  await post('chat',table,host.token,{text:'🐴'.repeat(240)});
  await full.addInitScript(({table,token})=>sessionStorage.setItem('horse-room:'+table,token),{table,token:host.token});
  await full.goto(origin+'/?room='+table);
  await full.waitForSelector('#messages > div');
  assert.equal(await full.locator('.chat-bubble').count(),0);
  await checkDesktop(full,count);
  await full.click('#logTab');await full.waitForSelector('#turnHistory');
  await full.click('#talkTab');await full.waitForSelector('#messages');
  await full.close();
 }
 // Rehearse each finish in the real four-seat game. The next player
 // must be able to roll through the medal, before it disappears.
 const finish=await page(true);
 await finish.goto(origin);
 const original=await finish.evaluate(()=>localStorage.getItem('horse-race-vn-v1'));
 for(const rank of [1,2,3]){
  await finish.evaluate(({rank,original})=>{
   const save=JSON.parse(original),s=save.state;
   s.players.forEach(p=>p.bot=false);
   s.players[1].name='Gấu'.repeat(13);
   for(let i=1;i<rank;i++){
    s.players[i].rank=i;s.players[i].horses=[3,4,5,6].map(step=>({zone:'home',step}));
   }
   s.players[0].horses=[2,4,5,6].map(step=>({zone:'home',step}));
   s.winner=rank>1?1:null;s.phase='move';s.dice=[2,2];
   localStorage.setItem('horse-race-vn-v1',JSON.stringify(save));
  },{rank,original});
  await finish.reload();await finish.click('#action');
  await finish.waitForSelector('#board .podium[data-rank="'+rank+'"] .race-crest');
  assert.equal(await finish.locator('.finish-line').textContent(),['Bạn về nhất!','Bạn về nhì!','Bạn về ba!'][rank-1]);
  assert.ok(await finish.locator('#resultDialog').isHidden());
  const style=await finish.locator('.podium').evaluate(el=>{
   const cs=getComputedStyle(el);
   return [cs.pointerEvents,cs.backgroundImage,cs.backgroundColor,cs.animationDuration];
  });
  assert.deepEqual(style,['none','none','rgba(0, 0, 0, 0)','1.8s']);
  await finish.locator('.podium-crest').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  await checkPodiumCenter(finish);
  if(rank<3){
   await finish.tap('#rollTray');
   await finish.waitForSelector('#dice [aria-label="Đang tung"]');
   assert.ok(await finish.locator('.podium').isVisible());
   assert.ok(await finish.locator('#resultDialog').isHidden());
  }
 }
 await finish.waitForSelector('#resultDialog');
 await centered(finish,'#resultClose');
 assert.equal(await finish.locator('.rank-celebration').count(),0);
 assert.equal(await finish.locator('#resultTable .score-row').count(),4);
 assert.ok(await finish.locator('#resultTable .score-row[data-rank="4"]').isVisible());
 assert.equal(await finish.locator('#resultDialog .score-note').count(),0);
 assert.equal(await finish.locator('#resultTable .score-stats span').count(),12);
 assert.equal(await finish.locator('#resultTable .score-activity svg').count(),12);
 await finish.evaluate(()=>document.fonts.ready.then(()=>true));
 assert.equal(await finish.evaluate(()=>[...document.fonts].filter(f=>f.family==='Manrope'&&f.status==='loaded').length),2);
 for(const [width,height] of [[320,480],[375,680],[390,720],[430,850],[510,780],[511,780],[1366,768]]){
  await finish.setViewportSize({width,height});
  const aligned=await finish.locator('#resultDialog').evaluate(el=>{
   const rows=[...el.querySelectorAll('.score-row')];
   const bounds=(row,selector)=>row.querySelector(selector).getBoundingClientRect();
   const left=bounds(el,'#resultExit'),right=bounds(el,'#resultAgain');
   return el.scrollWidth<=el.clientWidth+1&&Math.abs(left.width-right.width)<1&&left.y===right.y&&
    rows.every(row=>bounds(row,'.score-player').right<=row.getBoundingClientRect().right&&
     ['.place-number','.score-player','.score-activity','.score-stats'].every(selector=>
      Math.abs(bounds(row,selector).x-bounds(rows[0],selector).x)<1));
  });
  assert.ok(aligned,'Misaligned results at '+width+'x'+height);
 }
 await finish.click('#resultDetails summary');
 assert.match(await finish.locator('#resultLog').textContent(),/Về hạng 3/);
 await finish.click('#resultAgain');await finish.waitForSelector('#action:enabled');
 assert.ok(await finish.locator('#resultDialog').isHidden());
 await finish.goto(origin+'/?demo=kick');
 assert.equal(await finish.getByRole('button',{name:'Top 4',exact:true}).count(),0);
 assert.equal(await finish.locator('.demo-actions button').count(),1);
 for(const [width,height] of [[320,480],[390,720],[844,390],[1366,768]]){
  await finish.setViewportSize({width,height});
  const ready=await finish.evaluate(()=>{
   const cards=Array.from(document.querySelectorAll('.demo-medal'));
   return cards.length===3&&cards.every(card=>{
    const r=card.getBoundingClientRect();
    return r.width>0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&card.querySelector('svg');
   })&&document.documentElement.scrollWidth<=innerWidth+1;
  });
  assert.ok(ready,'Preview gallery at '+width+'x'+height);
 }
 await finish.fill('.demo-player-name','Thỏ nâu');
 await finish.click('.demo-medal[data-rank="3"]');
 await finish.waitForSelector('.podium .race-crest');
 assert.equal(await finish.locator('.finish-line').textContent(),'Thỏ nâu về ba!');
 assert.ok(await finish.locator('#resultDialog').isHidden());
 await finish.waitForSelector('#resultDialog');
 assert.equal(await finish.locator('.score-row[data-rank="3"] .score-player b').textContent(),'Thỏ nâu');
 await finish.click('#resultClose');
 await finish.click('.demo-actions .primary');
 await finish.waitForSelector('#resultDialog');
 assert.equal(await finish.locator('#champion').textContent(),'Thỏ nâu');
 await finish.click('#resultClose');
 await finish.getByRole('button',{name:'Xúc xắc',exact:true}).click();
 await finish.getByRole('button',{name:'Bảo hiểm ra quân',exact:true}).click();
 await finish.waitForSelector('.demo-group .dice [aria-label="Đang tung"]');
 await finish.waitForSelector('.demo-tabs button:enabled',{timeout:11000});
 assert.match(await finish.locator('.demo-caption').textContent(),/tiến 5 ô/);
 await finish.goto(origin+'/?demo=kick&preview=sound');
 await finish.waitForSelector('.demo-tabs button[aria-pressed=true]');
 assert.equal(await finish.locator('.demo-tabs button[aria-pressed=true]').textContent(),'Âm thanh');
 for(const name of ['Ra đôi','Ra đôi 6','Ra 1–6','Đá đôi · Cú thứ hai','Kẹt · Mất lượt','Kẹt · Tung lại']){
  await finish.getByRole('button',{name,exact:true}).click();
  assert.equal(await finish.locator('.demo-caption').textContent(),name);
 }
 for(const rank of [1,2,3]){
  await finish.goto(origin+'/?demo=kick&preview=top'+rank);
  await finish.waitForSelector('.podium .race-crest');
  assert.equal(await finish.locator('.rank-title').textContent(),'TOP '+rank);
  assert.equal(await finish.locator('.finish-line').textContent(),['Bạn về nhất!','Bạn về nhì!','Bạn về ba!'][rank-1]);
  await finish.evaluate(()=>Promise.all(document.querySelector('.rank-card').getAnimations({subtree:true})
   .filter(animation=>animation.effect.getTiming().iterations===1).map(animation=>animation.finished)));
  for(const [width,height] of [[320,480],[390,720],[844,390],[1366,768]]){
   await finish.setViewportSize({width,height});
   await finish.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await checkPodiumCenter(finish);
   const outside=await finish.evaluate(()=>['.podium-crest','.rank-title','.finish-line','.rank-card'].filter(selector=>{
    const r=document.querySelector(selector).getBoundingClientRect();
    return !r.width||r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1;
   }));
   assert.deepEqual(outside,[],rank+' at '+width+'x'+height+' '+outside.join(','));
  }
  await finish.waitForSelector('.podium',{state:'detached',timeout:2500});
  assert.equal(await finish.locator('#resultDialog').isVisible(),rank===3);
 }
 await finish.goto(origin+'/?demo=kick&preview=stickers');
 await finish.waitForSelector('.sticker-hero');
 for(const [width,height] of [[320,480],[390,720],[844,390],[1366,768]]){
  await finish.setViewportSize({width,height});
  await checkStickers(finish);
  assert.equal(await finish.locator('.sticker-hero p').textContent(),'Capybara · Tắm khoáng');
  await finish.click('#stickerGrid [aria-label="Xem Capybara · Lật bàn"]');
  assert.equal(await finish.locator('.sticker-hero p').textContent(),'Capybara · Lật bàn');
 }
 for(const [id,label] of [['dice','Xí Ngầu'],['dragon','Rồng Lộc'],['ghost','Ma Nhí'],['turtle','Rùa Tốc Độ']]){
  await finish.goto(origin+'/?demo=kick&preview=stickers&pack='+id);
  await finish.waitForSelector('#stickerGrid button');
  assert.equal(await finish.locator('#stickerNav span').textContent(),label);
  assert.equal(await finish.locator('#stickerGrid button').count(),20);
  assert.ok((await finish.locator('.sticker-hero p').textContent()).startsWith(label+' · '));
 }
 assert.deepEqual(errors,[]);
 console.log('PC, phone, spectator, chat, reaction, restore, 5 layouts and live roll passed.');
}catch(error){
 if(process.env.GITHUB_ACTIONS){
  const message=String(error.message).split('\n')[0].slice(0,320);
  console.error('::error file=scripts/audience-smoke.mjs::'+message.replaceAll('%','%25'));
 }
 throw error;
}finally{await browser.close();}
