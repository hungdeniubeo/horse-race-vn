export class OnlineClient{
 constructor(){this.requests=new Set();this.use(null,null);}
 serverNow(){return Date.now()+this.clockOffset;}
 syncClock(serverTime,sent,received){
  if(!Number.isFinite(serverTime)||received<sent)return;
  this.clockSamples.push({rtt:received-sent,offset:serverTime-(sent+received)/2});
  if(this.clockSamples.length>8)this.clockSamples.shift();
  this.clockOffset=this.clockSamples.reduce((best,x)=>x.rtt<best.rtt?x:best).offset;
 }
 use(code,token){
  // A late response from a previous seat must not replace a new identity.
  for(const controller of this.requests)controller.abort();
  this.code=code;this.token=token||null;this.clockSamples=[];this.clockOffset=0;
 }
 // Each tab has its own active identity. Shared storage only remembers the
 // original seat for invitations/reconnects, never replaces another tab's seat.
 static tokenFor(code){
  const key='horse-room:'+code;
  try{const tab=sessionStorage.getItem(key);if(tab)return tab;}catch{}
  try{return localStorage.getItem(key);}catch{return null;}
 }
 remember(token){
  this.token=token;const key='horse-room:'+this.code;
  try{sessionStorage.setItem(key,token);}catch{}
  try{if(!localStorage.getItem(key))localStorage.setItem(key,token);}catch{}
 }
 forget(){
  const key='horse-room:'+this.code;
  try{if(sessionStorage.getItem(key)===this.token)sessionStorage.removeItem(key);}catch{}
  try{if(localStorage.getItem(key)===this.token)localStorage.removeItem(key);}catch{}
  this.token=null;
 }
 async request(action,body={},signal){
  const controller=new AbortController();
  this.requests.add(controller);
  const abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  const timeout=setTimeout(abort,action?10000:4000);
  try{
   if(signal?.aborted)abort();
   return await this.fetchRoom(action,body,controller.signal);
  }catch(e){
   if(controller.signal.aborted)throw new Error('Mất kết nối tới phòng. Đang thử lại…');
   throw e;
  }finally{
   clearTimeout(timeout);signal?.removeEventListener('abort',abort);
   this.requests.delete(controller);
  }
 }
 async fetchRoom(action,body,signal){
  const url=new URL('/api/room',location.origin);if(this.code)url.searchParams.set('code',this.code);
  if(!action&&body.version!=null)url.searchParams.set('version',body.version);
  if(body.eventId!=null)url.searchParams.set('after',body.eventId);
  const headers={'Content-Type':'application/json'};if(this.token)headers.Authorization='Bearer '+this.token;
  const sent=Date.now();const result=await fetch(url,{signal,method:action?'POST':'GET',headers,...(action?{body:JSON.stringify({action,...body})}:{}),cache:'no-store'});
  let data;try{data=await result.json();}catch{throw new Error('Máy chủ phòng không phản hồi.');}
  if(signal.aborted)throw new Error('Phiên kết nối đã đổi.');
  if(!result.ok){const e=new Error(data.error||'Không kết nối được phòng.');e.status=result.status;throw e;}
  this.syncClock(data.room?.serverNow??data.serverNow,sent,Date.now());
  if(data.messages)return data.messages;
  if(data.unchanged)return null;
  if(data.token){this.code=data.room.code;this.remember(data.token);}
  else if(!action&&body.version==null&&this.token&&data.room?.me)this.remember(this.token);
  return data.room;
 }
}

// During a reconnect a snapshot already contains the outcome of all past
// events. Only replay a short, contiguous stream for a visible live game.
export function roomUpdate(previous,next,{refresh=false,hidden=false,backlog=0}={}){
 if(!next?.me)return null;
 const initial=!previous;
 if(!initial&&(next.code!==previous.code||next.me!==previous.me||next.version<previous.version||
    (next.version===previous.version&&!refresh)))return null;
 const events=initial?[]:next.events.filter(e=>e.id>previous.eventId);
 const reset=initial||previous.status==='lobby'||events.some(e=>e.type==='start'||e.type==='lobby');
 const gap=!initial&&next.eventId-previous.eventId!==events.length;
 const stale=events.length&&next.serverNow-events[0].at>2000;
 const snap=reset||refresh||hidden||gap||stale||backlog+events.length>8;
 return {initial,reset,snap,events:snap?[]:events};
}
