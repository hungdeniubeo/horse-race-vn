const TTL=24*60*60;
const key=code=>'horse-race-vn:room:'+code;
export class MemoryStore {
  constructor(){this.rooms=new Map();}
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
  async update(room,expected){
    const item=this.rooms.get(room.code);
    if(!item||item.expires<Date.now()||item.room.version!==expected)return false;
    this.rooms.set(room.code,{room:structuredClone(room),expires:Date.now()+TTL*1000});return true;
  }
}
const CAS="local val = redis.call('GET',KEYS[1]); if not val then return 0 end; local room = cjson.decode(val); if room.version ~= tonumber(ARGV[1]) then return 0 end; redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]); return 1;";
export class RedisStore {
  constructor(url,token){if(!url||!token)throw new Error('Chưa cấu hình Upstash Redis.');this.url=url.replace(/\/$/,'');this.token=token;}
  async command(...args){
    const response=await fetch(this.url,{method:'POST',headers:{Authorization:'Bearer '+this.token,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(8000)});
    const data=await response.json();if(!response.ok||data.error)throw new Error('Không kết nối được kho dữ liệu phòng.');return data.result;
  }
  async get(code){const data=await this.command('GET',key(code));return data?JSON.parse(data):null;}
  async create(room){return (await this.command('SET',key(room.code),JSON.stringify(room),'EX',TTL,'NX'))==='OK';}
  async update(room,expected){return Number(await this.command('EVAL',CAS,1,key(room.code),expected,JSON.stringify(room),TTL))===1;}
}
export function productionStore(env=process.env){return new RedisStore(env.UPSTASH_REDIS_REST_URL||env.KV_REST_API_URL,env.UPSTASH_REDIS_REST_TOKEN||env.KV_REST_API_TOKEN);}
