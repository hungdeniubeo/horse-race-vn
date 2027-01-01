import {dataLines} from './stream.js';

// fetch streams let us send the same Authorization header as the room API.
// No seat token in the URL, no dependency on persistent socket affinity.
export class RoomFeed {
 constructor(onRoom,onStatus,onMessage){
  this.onMessage=onMessage;
  this.onRoom=onRoom;
  this.onStatus=onStatus;
  this.connected=false;
  this.failures=0;
 }
 start(client,current){
  if(this.controller||this.retry||!globalThis.ReadableStream||!globalThis.TextDecoder)return;
  const room=current();
  if(!room?.me||!client.token||client.code!==room.code)return;
  const controller=this.controller=new AbortController();
  this.read(controller,client,current,room);
 }
 stop(){
  clearTimeout(this.retry);
  this.retry=null;
  this.controller?.abort();
  this.controller=null;
  this.connected=false;
  this.failures=0;
 }
 async read(controller,client,current,seat){
  const {signal}=controller;
  let timer;
  const deadline=ms=>{
   clearTimeout(timer);
   timer=setTimeout(()=>controller.abort(),ms);
  };
  try{
   deadline(6500);
   const url=new URL('/api/live',location.origin);
   url.searchParams.set('code',seat.code);
   url.searchParams.set('after',seat.eventId);
   const response=await fetch(url,{signal,cache:'no-store',headers:{
    Authorization:'Bearer '+client.token,Accept:'text/event-stream'
   }});
   for await(const line of dataLines(response)){
    if(signal.aborted||this.controller!==controller)return;
    const next=JSON.parse(line);
    deadline(18000);
    if(!next)continue; // heartbeat
    if(next.kind==='message'&&next.code===seat.code){
     this.onMessage?.(next.entry);continue;
    }
    if(next.me!==seat.me||next.code!==seat.code||!Number.isInteger(next.version))break;
    if(!this.connected){
     this.connected=true;this.failures=0;this.onStatus(true);
    }
    this.onRoom(next);
   }
  }catch{
   // A stalled carrier, expired function or older server falls back to GET.
  }finally{
   clearTimeout(timer);
   controller.abort();
   if(this.controller===controller){
    this.controller=null;
    const wasLive=this.connected;
    this.connected=false;
    const backoff=wasLive?150:Math.min(20000,500*2**Math.min(6,this.failures++));
    this.retry=setTimeout(()=>{
     this.retry=null;
     this.start(client,current);
    },backoff+Math.random()*250);
    if(wasLive)this.onStatus(false);
   }
  }
 }
}
