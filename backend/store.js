import {dataLines} from '../src/stream.js';
const channel=code=>'horse-live-'+code;
const TTL=24*60*60;
const key=code=>'horse-race-vn:room:'+code;
export class MemoryStore {
  constructor(){this.rooms=new Map();this.listeners=new Map();}
  messages=new Map();
  async chat(code,channelId,entry){
    const items=this.messages.get(code);
    const history=items?.id===channelId?items.history:[];
    if(!entry)return history;
    this.messages.set(code,{id:channelId,history:[...history,entry].slice(-100)});
    for(const push of this.listeners.get(code)||[])push({kind:'message',code,entry});
    return [entry];
  }
  async listen(code,signal,ready,push){
    const group=this.listeners.get(code)||new Set();
    this.listeners.set(code,group);group.add(push);
    try{
      await ready();
      if(!signal.aborted)await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));
    }finally{
      group.delete(push);
      if(!group.size)this.listeners.delete(code);
    }
  }
  async get(code){
    const item=this.rooms.get(code);
    if(!item)return null;
    if(item.expires<Date.now()){this.rooms.delete(code);return null;}
    return structuredClone(item.room);
  }
  async create(room){
    if(await this.get(room.code))return false;
    // Check again after the await, so simultaneous creates cannot overwrite.
    if(this.rooms.has(room.code))return false;
    this.rooms.set(room.code,{room:structuredClone(room),expires:Date.now()+TTL*1000});return true;
  }
  async update(room,expected,view){
    const item=this.rooms.get(room.code);
    if(!item||item.expires<Date.now()||item.room.version!==expected)return false;
    this.rooms.set(room.code,{room:structuredClone(room),expires:Date.now()+TTL*1000});
    if(view)for(const push of this.listeners.get(room.code)||[])push(view);
    return true;
  }
}
// Publish in the same round trip as the version check and write. A disabled
// pub/sub command must never make a successful turn look like a failed one.
const CAS=`
 local val=redis.call('GET',KEYS[1])
 if not val then return 0 end
 local current=cjson.decode(val)
 if current.version ~= tonumber(ARGV[1]) then return 0 end
 if ARGV[4] ~= '' and current.hostId ~= ARGV[4] then return 0 end
 redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3])
 if ARGV[6] ~= '' then
   local result=redis.pcall('PUBLISH',ARGV[5],ARGV[6])
   if type(result)=='table' and result.err then return 2 end
 end
 return 1`;
export class RedisStore {
  // Each warm instance can prepare a turn from a recent committed copy.
  // Keep serialized snapshots so concurrent requests never share mutations.
  #recent=new Map();
  #remember(room,data){
    this.#recent.delete(room.code);
    if(room.status!=='playing'||!room.hostId)return;
    if(this.#recent.size>=64)this.#recent.delete(this.#recent.keys().next().value);
    this.#recent.set(room.code,{version:room.version,until:Date.now()+15000,data});
  }
  constructor(url,token){if(!url||!token)throw new Error('Chưa cấu hình Upstash Redis.');this.url=url.replace(/\/$/,'');this.token=token;}
  async command(...args){
    const response=await fetch(this.url,{method:'POST',headers:{Authorization:'Bearer '+this.token,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(8000)});
    const data=await response.json();if(!response.ok||data.error)throw new Error('Không kết nối được kho dữ liệu phòng.');return data.result;
  }
  async get(code,turnVersion){
    const recent=this.#recent.get(code);
    if(Number.isInteger(turnVersion)&&recent?.version===turnVersion&&recent.until>Date.now()){
      return JSON.parse(recent.data);
    }
    const data=await this.command('GET',key(code));
    if(!data){this.#recent.delete(code);return null;}
    const room=JSON.parse(data);
    this.#remember(room,data);
    return room;
  }
  async create(room){return (await this.command('SET',key(room.code),JSON.stringify(room),'EX',TTL,'NX'))==='OK';}
  async update(room,expected,view,previousHost=room.hostId){
    const topic=channel(room.code);
    const payload=view?Buffer.from(JSON.stringify(view)).toString('base64url'):'';
    // A room code may eventually be reused. During play its randomly
    // assigned host ID stays fixed through the final move.
    const host=room.status==='playing'||room.status==='finished'?previousHost:'';
    const data=JSON.stringify(room);
    const result=Number(await this.command('EVAL',CAS,1,key(room.code),expected,data,TTL,host||'',topic,payload));
    if(result!==1&&result!==2){this.#recent.delete(room.code);return false;}
    this.#remember(room,data);
    if(result===2)await this.command('PUBLISH',topic,payload).catch(()=>{});
    return true;
  }
  // A separate, bounded list keeps chat out of room CAS and game snapshots.
  async chat(code,channelId,entry){
    const list='horse-chat:'+code+':'+channelId;
    if(!entry){
      const rows=await this.command('LRANGE',list,0,99);
      return rows.reverse().map(text=>JSON.parse(text));
    }
    const frame=Buffer.from(JSON.stringify({kind:'message',code,entry})).toString('base64url');
    const script=`redis.call('LPUSH',KEYS[1],ARGV[1])
      redis.call('LTRIM',KEYS[1],0,99)
      redis.call('EXPIRE',KEYS[1],ARGV[2])
      local result=redis.pcall('PUBLISH',ARGV[3],ARGV[4])
      if type(result)=='table' and result.err then return 2 end
      return 1`;
    const topic=channel(code);
    const sent=await this.command('EVAL',script,1,list,JSON.stringify(entry),TTL,topic,frame);
    if(Number(sent)===2)await this.command('PUBLISH',topic,frame).catch(()=>{});
    return [entry];
  }
  async listen(code,signal,ready,push){
    const topic=channel(code);
    const stream=await fetch(this.url+'/subscribe/'+topic,{
      method:'POST',signal,headers:{Authorization:'Bearer '+this.token,Accept:'text/event-stream'}
    });
    let subscribed=false;
    for await(const line of dataLines(stream)){
      if(signal.aborted)return;
      const [type,name,data]=line.split(',');
      if(name!==topic)continue;
      if(type==='subscribe'&&!subscribed){
        subscribed=true;await ready();
      }else if(type==='message'&&subscribed){
        push(JSON.parse(Buffer.from(data,'base64url').toString('utf8')));
      }
    }
  }
}
export function productionStore(env=process.env){return new RedisStore(env.UPSTASH_REDIS_REST_URL||env.KV_REST_API_URL,env.UPSTASH_REDIS_REST_TOKEN||env.KV_REST_API_TOKEN);}
