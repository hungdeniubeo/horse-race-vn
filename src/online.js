export class OnlineClient{
 constructor(){this.code=null;this.token=null;this.clockSamples=[];this.clockOffset=0;}
 serverNow(){return Date.now()+this.clockOffset;}
 syncClock(serverTime,sent,received){
  if(!Number.isFinite(serverTime)||received<sent)return;
  this.clockSamples.push({rtt:received-sent,offset:serverTime-(sent+received)/2});
  if(this.clockSamples.length>8)this.clockSamples.shift();
  this.clockOffset=this.clockSamples.reduce((best,x)=>x.rtt<best.rtt?x:best).offset;
 }
 use(code,token){this.code=code;this.token=token||null;}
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
 async request(action,body={}){
  const url=new URL('/api/room',location.origin);if(this.code)url.searchParams.set('code',this.code);
  if(!action&&body.version!=null){
   url.searchParams.set('version',body.version);
   url.searchParams.set('after',body.eventId);
  }
  const headers={'Content-Type':'application/json'};if(this.token)headers.Authorization='Bearer '+this.token;
  const sent=Date.now();const result=await fetch(url,{method:action?'POST':'GET',headers,...(action?{body:JSON.stringify({action,...body})}:{}),cache:'no-store'});
  let data;try{data=await result.json();}catch{throw new Error('Máy chủ phòng không phản hồi.');}
  if(!result.ok){const e=new Error(data.error||'Không kết nối được phòng.');e.status=result.status;throw e;}
  this.syncClock(data.room?.serverNow??data.serverNow,sent,Date.now());
  if(data.unchanged)return null;
  if(data.token){this.code=data.room.code;this.remember(data.token);}
  else if(this.token&&data.room?.me)this.remember(this.token);
  return data.room;
 }
}
