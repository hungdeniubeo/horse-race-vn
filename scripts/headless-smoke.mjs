import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const errors = [];

try {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });

  const response = await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  assert.equal(response.status(), 200, 'Homepage should return HTTP 200');
  assert.equal(await page.title(), 'Cờ cá ngựa');
  assert.equal((await page.locator('.brand strong').textContent()).trim(), 'Cờ cá ngựa');
  assert.equal((await page.locator('.brand small').textContent()).trim(), 'TRÒ CHƠI CỜ CÁ NGỰA');

  await page.locator('#board').waitFor({ state: 'visible' });
  await page.locator('#action').waitFor({ state: 'visible' });

  const favicon = await page.request.get('http://127.0.0.1:5173/src/favicon.svg');
  assert.equal(favicon.status(), 200, 'Favicon should be served successfully');
  assert.match(await favicon.text(), /data:image\/webp;base64,/, 'Favicon should contain the supplied horse image');

  assert.ok(await page.locator('#powerArea').isVisible());
  assert.equal(await page.locator('#hint').textContent(),'');
  assert.ok(await page.locator('#playersPanel').isVisible());
  assert.ok(await page.locator('#playersButton').isHidden());
  // A prior opt-out and the OS preference must not suppress gameplay effects.
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>localStorage.setItem('horse-motion','off'));
  await page.reload({waitUntil:'networkidle'});
  const switches='#motionButton,#phoneMotionButton,.motion-toggle';
  assert.equal(await page.locator(switches).count(),0);
  const glow=()=>page.locator('.yard.on-turn').evaluate(el=>getComputedStyle(el,'::before').animationName);
  assert.equal(await glow(),'brass-glow');
  assert.ok(await page.evaluate(async()=>{
    const {turnEffect}=await import('/src/animation.js');
    const card=document.getElementById('turnCard');
    turnEffect(card);
    return card.getAnimations().length>0;
  }));
  await page.locator('#action').click();
  await page.waitForFunction(()=>document.querySelector('#dice .die-stage')?.style.transform.length>0,null,{timeout:4000});
  await page.close();

  const phone = await browser.newPage({ isMobile:true, hasTouch:true, reducedMotion:'reduce', viewport:{width:390,height:720} });
  phone.on('pageerror', error => errors.push(error.message));
  await phone.goto('http://127.0.0.1:5173/');
  await phone.locator('#rollTray:enabled').waitFor({ state:'visible' });
  for (const [width,height] of [[320,480],[360,640],[375,667],[390,664],[430,780],[844,390],[390,720]]) {
    await phone.setViewportSize({width,height});
    await phone.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const clipped = await phone.evaluate(()=>{
      const ids=['sound','playersButton','onlineButton','new','board','round','rulesButton',
        'turnLabel','turnName','dice','powerArea','powerBar','powerPercent','rollTray','turnCard'];
      return ids.filter(id=>{
        const r=document.getElementById(id).getBoundingClientRect();
        return r.width<1||r.height<1||r.top<0||r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1;
      });
    });
    assert.deepEqual(clipped,[], 'Controls outside '+width+'×'+height+': '+clipped.join(', '));
    assert.ok(await phone.locator('#powerArea').isVisible());
    const bar=await phone.locator('#powerBar').boundingBox();
    assert.ok(bar.width>40);
    assert.ok(await phone.locator('#hint').isHidden());
    assert.equal(await phone.locator('#hint').textContent(),'');
    assert.ok(await phone.locator('#playersPanel').isHidden());
    assert.ok(await phone.locator('.legend').isVisible());
    assert.ok(await phone.locator('#action').isHidden());
    const trayHits=await phone.locator('#rollTray').evaluate(tray=>{
      const box=document.getElementById('dice').getBoundingClientRect();
      const dice=[...document.querySelectorAll('#dice .die-stage')];
      const hits=(rect,fraction)=>document.elementFromPoint(rect.x+rect.width*fraction,rect.y+rect.height/2)===tray;
      return dice.length===2&&dice.every(die=>hits(die.getBoundingClientRect(),.5))&&
        [.08,.5,.92].every(fraction=>hits(box,fraction));
    });
    assert.ok(trayHits,'Both dice and the empty tray accept touch at '+width+'×'+height);
    const board=await phone.locator('#board').boundingBox();
    assert.ok(Math.abs(board.width-board.height)<1);
    if(height>=width){
      const header=await phone.locator('.top').boundingBox();
      assert.ok(Math.abs(board.y-header.y-header.height-8)<1,'8px between the header and board');
    }
    if(height>=640&&width<480)assert.ok(Math.abs(board.width-(width-28))<1);
  }
  await phone.locator('#rulesButton').tap();
  assert.deepEqual(await phone.locator('#ruleText h3').allTextContents(),
    ['Ra quân','Đi quân','Đá ngựa','Lên chuồng','Về đích','Bảo hiểm ra quân']);
  assert.equal(await phone.locator('#ruleText li').count(),18);
  assert.match(await phone.locator('#ruleText').innerText(),/tung 2 \+ 3 thì lên bậc 2/);
  assert.equal(await phone.locator(switches).count(),0);
  await phone.locator('#closeRules').tap();
  await phone.locator('#playersButton').tap();
  assert.equal(await phone.locator('#playersDialog .player-card').count(),4);
  await phone.locator('#closePlayers').tap();
  await phone.locator('#playersDialog').waitFor({state:'hidden'});
  await phone.locator('#playersButton').tap();
  await phone.touchscreen.tap(4,4);
  await phone.locator('#playersDialog').waitFor({state:'hidden'});
  const touch=await phone.context().newCDPSession(phone);
  const box=await phone.locator('#dice .die-stage').first().boundingBox();
  const finger={x:box.x+box.width/2,y:box.y+box.height/2};
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
  await phone.waitForFunction(()=>Number(document.getElementById('powerBar').getAttribute('aria-valuenow'))>20,null,{timeout:4000});
  assert.ok(await phone.locator('#action').isHidden());
  assert.equal(await phone.locator('#dice [aria-label="Đang tung"]').count(),0);
  await touch.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  await phone.waitForFunction(()=>document.getElementById('powerPercent').textContent==='0%');
  assert.ok(await phone.locator('#rollTray').isEnabled());
  await phone.locator('#rollTray').tap();
  await phone.locator('#dice [aria-label="Đang tung"]').first().waitFor({state:'visible',timeout:3000});
  await phone.waitForFunction(()=>document.querySelector('#dice .die-stage')?.style.transform.length>0,null,{timeout:4000});
  assert.ok(await phone.locator('#hint').isVisible(),'Roll status is still visible');
  await phone.close();
  console.log('Phone layouts, player dialog and direct roll passed.');

  assert.deepEqual(errors, [], 'Page should not emit JavaScript errors');
  console.log('Headless smoke test passed: title, branding, game board, favicon, and browser console.');
} finally {
  await browser.close();
}

await import('./audience-smoke.mjs');
