import {makeRoomService,RoomError} from './rooms.js';
import {response} from './http.js';

const enc=new TextEncoder();
const frame=value=>enc.encode('data: '+JSON.stringify(value)+'\n\n');

export function makeLiveHandler(store){
 const service=makeRoomService(store);
 return async request=>{
  const {searchParams}=new URL(request.url);
  const token=request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if(request.method!=='GET')return response({error:'GET only'},405);
  if(!token)return response({error:'Missing seat'},401);
  const read=()=>service({code:searchParams.get('code'),token,after:searchParams.get('after')});
  // Check membership before opening a subscription, even for a public lobby.
  let seat;
  try{seat=(await read()).room;}
  catch(err){return response({error:'Room unavailable'},err instanceof RoomError?err.status:503);}
  let close;
  const body=new ReadableStream({
   start(controller){
    const stop=new AbortController();
    let heartbeat,version=0;
    const timeout=setTimeout(()=>close(),6000);
    const lifetime=setTimeout(()=>close(),255000);
    close=()=>{
     if(stop.signal.aborted)return;
     clearTimeout(timeout);clearTimeout(lifetime);clearInterval(heartbeat);
     request.signal.removeEventListener('abort',close);
     stop.abort();
     try{controller.close();}catch{} // reader already cancelled
    };
    if(request.signal.aborted)return close();
    request.signal.addEventListener('abort',close,{once:true});
    function push(next){
     if(stop.signal.aborted)return;
     if(next.kind==='message'){
       if(next.code===seat.code&&version>0&&controller.desiredSize>=0)controller.enqueue(frame(next));
       return;
     }
     if(next.version<=version)return;
     const member=next.players.some(p=>p.id===seat.me)||next.viewers?.some(v=>v.id===seat.me);
     if(next.code!==seat.code||!member||controller.desiredSize < -4)return close();
     version=next.version;
     controller.enqueue(frame({...next,serverNow:Date.now(),me:seat.me}));
    }
    // A second snapshot after SUBSCRIBE covers commits made during setup.
    // A newer publication may arrive first. Never rewind its version.
    async function ready(){
     const {room}=await read();
     if(stop.signal.aborted)return;
     if(room.me!==seat.me)return close();
     push(room);
     if(stop.signal.aborted)return;
     clearTimeout(timeout);
     heartbeat=setInterval(()=>controller.desiredSize<0?close():controller.enqueue(frame(null)),8000);
    }
    store.listen(seat.code,stop.signal,ready,push).then(close,close);
   },
   cancel(){close();}
  });
  return new Response(body,{headers:{
   'Content-Type':'text/event-stream; charset=utf-8',
   'Cache-Control':'private, no-store, no-transform',
   'X-Accel-Buffering':'no'
  }});
 };
}
