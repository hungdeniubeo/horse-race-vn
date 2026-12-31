// Optional integration test. Run with Playwright + Chromium installed, from the repo root.
// Only the isolated loopback server has fixed dice. Four browser contexts use the real room protocol.
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const assert=require('node:assert/strict');
async function run(){
 const {makeRoomService}=await import('../backend/rooms.js'),{MemoryStore}=await import('../backend/store.js');
 const {hopTimeline,hopPose}=await import('../src/hop-motion.js');
 const {flightPlan,flightPose}=await import('../src/kick-motion.js');
 const {position}=await import('../src/board.js'),{perspectiveTurns,viewPosition}=await import('../src/view.js');
 const insurance=!!process.env.INSURANCE;
 const dice=insurance?[2,3]:[1,1,5,5,1,3,2,2];
 const rng=()=>{assert.ok(dice.length);return (dice.shift()-.5)/6;};
 const store=new MemoryStore();
 const room=makeRoomService(store,{rng});
 const errors=[];
 let game,latest;
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');
   if(url.pathname==='/api/room'){
    let raw='';for await(const chunk of req)raw+=chunk;
    const result=await room({method:req.method,body:raw?JSON.parse(raw):{},code:url.searchParams.get('code'),token:req.headers.authorization?.slice(7)});
    if(insurance&&result.room.events?.at(-1)?.type==='start'&&req.method==='POST'){
     const raw=await store.get(result.room.code);
     Object.assign(raw.game.players[0],{insuranceState:'active',releaseMisses:5});
     raw.game.players[1].horses[0]={zone:'track',progress:42}; // Red start.
     raw.game.players[2].horses[0]={zone:'track',progress:33}; // Red +5.
     assert.ok(await store.update(raw,raw.version));
     result.room.game=raw.game;
    }
    if(req.method==='POST'){game=result.room.game;latest=result.room.events?.at(-1);}
    res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result));return;
   }
   const file=url.pathname==='/'?'index.html':url.pathname.slice(1);
   if(file!=='index.html'&&!/^src\/[a-z0-9.-]+\.(js|css|svg)$/.test(file)){res.writeHead(404);res.end();return;}
   res.setHeader('Content-Type',{html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',svg:'image/svg+xml'}[file.split('.').pop()]);
   res.end(await readFile(file));
  }catch(e){errors.push(e.message);res.writeHead(500);res.end('{}');}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:process.env.GL?['--disable-gpu','--enable-unsafe-swiftshader','--use-angle=swiftshader-webgl']:['--disable-webgl','--disable-gpu']});
  const pages=await Promise.all([1240,390,994,430].map(async(width,i)=>{
   const p=await browser.newPage({viewport:{width,height:960},deviceScaleFactor:i===1?2:1});
   p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.text().includes('Không thể hiển thị'))errors.push(m.text());});
   p.setDefaultTimeout(30000);
   return p;
  }));
  const host=pages[0];console.log("Creating four seats…");
  await host.goto(origin);await host.click('#onlineButton');await host.fill('#onlineName','QA 0');await host.click('#createRoom');
  await host.waitForURL('**/?room=*');
  for(let i=1;i<4;i++){
   const p=pages[i];await p.goto(host.url());await p.fill('#onlineName','QA '+i);
   await p.waitForSelector('#onlineColors button:disabled');
   await p.locator('#onlineColors button').nth(i).click();await p.click('#joinRoom');await p.waitForSelector('#lobby:not([hidden])');
  }
  await host.waitForFunction(()=>document.querySelectorAll('#lobbyPlayers .lobby-player').length===4);await host.click('#startRoom');
  const all=fn=>Promise.all(pages.map(fn));
  await all(async(p,i)=>{
   await p.waitForSelector('#onlineDialog:not([open])',{state:'attached'});
   await p.waitForSelector('#board[data-viewer-color="'+i+'"] button.horse');
   await p.evaluate(()=>{
    window.samples=[];let prev;const checked=new WeakSet();
    function sample(now){
     const board=document.querySelector('#board'),b=board.getBoundingClientRect();
     for(const el of board.querySelectorAll('.motion-ghost')){
      const a=el.motionAnimation,progress=a?.effect.getComputedTiming().progress;
      if(progress==null)continue;
      const r=el.getBoundingClientRect(),x=(r.left+r.width/2-b.left-board.clientLeft)/board.clientWidth*15-.5,y=(r.top+r.height/2-b.top-board.clientTop)/board.clientHeight*15-.5;
      const type=el.flight?'flight':el.hopTimeline?.release?'release':el.hopTimeline?'hop':'settle';
      // Confirm an actual sculpt was drawn, in addition to checking the motion target.
      const layer=el.querySelector('.piece-frame');
      let painted=false;
      if(layer&&!checked.has(a)){
       const rgba=layer.getContext('2d').getImageData(0,0,layer.width,layer.height).data;
       for(let j=3;j<rgba.length;j+=4)if(rgba[j]>128){painted=true;checked.add(a);break;}
      }
      window.samples.push({type,t:progress,x,y,dt:now-prev,painted});
     }
     prev=now;requestAnimationFrame(sample);
    }requestAnimationFrame(sample);
   });
  });
  const modes=await all(p=>p.getAttribute('.board-mesh.moving','data-webgl'));
  console.log('clients',modes);assert.deepEqual(modes,Array(4).fill(process.env.GL?'ready':'software-3d'));
  const verify=async(label)=>{
   const reports=await all(async(p,i)=>{
    const expected=game.players.flatMap(pl=>pl.horses.map((h,j)=>[pl.id+'-'+j,...viewPosition(position(pl,h,j),perspectiveTurns(i))]));
    const {error,frames}=await p.evaluate(expected=>{
     const board=document.querySelector('#board'),b=board.getBoundingClientRect();
     const errors=expected.map(([id,row,col])=>{
      const r=board.querySelector('[data-horse="'+id+'"]').getBoundingClientRect();
      const x=r.left+r.width/2-b.left-board.clientLeft,y=r.top+r.height/2-b.top-board.clientTop;
      return Math.hypot(x-(col+.5)*board.clientWidth/15,y-(row+.5)*board.clientHeight/15);
     });
     return {error:Math.max(...errors),frames:window.samples.splice(0)};
    },expected);
    assert.ok(error<.6,'incorrect landing '+i+' '+error);
    const f=frames.filter(s=>s.type!=='settle'),intervals=f.map(s=>s.dt).sort((a,b)=>a-b);
    const motion=latest.motion,turns=perspectiveTurns(i),victim=motion.captures[0];
    const hop=hopTimeline(motion,1,turns,!!victim),flight=victim&&flightPlan(victim,turns,1,false);
    const phases=[...new Set(f.map(s=>s.type))];
    for(const phase of phases)assert.ok(f.some(s=>s.type===phase&&s.painted),'unpainted '+phase+' for viewer '+i);
    assert.ok(phases.includes(motion.kind==='release'?'release':'hop'));
    if(victim)assert.ok(phases.includes('flight'));
    // Compare every sampled animation position (not just the final state)
    // against the path from the server, in units of a square.
    const deviations=f.map(s=>{
     if(s.type==='flight'){
      const {x,y}=flightPose(flight,s.t);
      return Math.hypot(x-s.x,y-s.y);
     }
     const idx=(hop.frames.length-1)*s.t,k=Math.floor(idx),a=hop.frames[k],b=hop.frames[k+1]||a;
     const coord=key=>.15*(parseFloat(a[key])*(1-idx+k)+parseFloat(b[key])*(idx-k))-.5;
     return Math.hypot(coord('left')-s.x,coord('top')-hopPose(hop,s.t).lift-s.y);
    });
    return {view:i,px:+error.toFixed(2),frames:f.length,p95:Math.round(intervals[Math.floor(.95*intervals.length)]),maxPathError:+Math.max(...deviations).toFixed(3),phases:phases.join(',')};
   });
   console.table(reports);console.log(label);
   if(reports.some(r=>r.maxPathError>.04))errors.push('trajectory mismatch '+label);
  };
  if(insurance){
   await all(p=>p.evaluate(()=>{
    const board=document.querySelector('#board');
    const sequence=window.sequence=[];
    const watch=new MutationObserver(()=>{
     const phase=board.querySelector('.motion-ghost.capture-spin')?'kick':
      board.querySelector('.motion-ghost')?(sequence.includes('roll')?'move':'release'):
      document.querySelector('#dice [aria-label="Đang tung"]')?'roll':null;
     if(phase&&!sequence.includes(phase))sequence.push(phase);
    });
    watch.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-label','class']});
   }));
   await host.click('#action:enabled');
   await all(async(p,i)=>{
    await p.waitForFunction(()=>window.sequence.includes('move')&&!document.querySelector('.motion-ghost'));
    const view=await p.evaluate(()=>({
     sequence:window.sequence,
     yards:['0-0','1-0','2-0'].map(key=>document.querySelector('[data-horse="'+key+'"]').classList.contains('yardpiece')),
     dice:[...document.querySelectorAll('#dice [role="img"]')].map(el=>el.getAttribute('aria-label'))
    }));
    console.log(i,view);
    assert.deepEqual(view.sequence,['release','kick','roll','move']);
    assert.deepEqual(view.yards,[false,true,true]);
    assert.match(view.dice[0],/Mặt 2/);assert.match(view.dice[1],/Mặt 3/);
   });
   assert.equal(game.turn,1);
   assert.equal(game.players[0].horses[0].progress,5);
   assert.equal(dice.length,0);assert.deepEqual(errors,[]);
   return;
  }
  for(const [player,label] of [[0,'release'],[0,'10 steps + resize'],[0,'4 steps'],[1,'capture']]){
   const p=pages[player];await p.click('#action:enabled');await p.click('[data-horse="'+player+'-0"].valid');
   if(label.startsWith('10')){
    await p.getByRole('button',{name:'Đi 10 ô',exact:true}).click();
    await pages[1].waitForFunction(()=>document.querySelector('.motion-ghost')?.hopTimeline?.segments===10);
    await pages[1].setViewportSize({width:670,height:860});
   }
   await all(async q=>{
    await q.waitForFunction(()=>window.samples.length>0&&!document.querySelector('#board .motion-ghost'));
   });
   await verify(label);
  }
  assert.equal(latest.motion.captures.length,1);assert.equal(dice.length,0);assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
