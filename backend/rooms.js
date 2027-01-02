import {fitName,nickname} from '../src/names.js';
import {randomBytes,randomInt} from 'node:crypto';
import {newGame,legalMoves,resolveRolls,applyMove,resolveMove,upgradeBoardState} from '../src/engine.js';
import {viewerLimit,messageReactions} from '../src/audience.js';
import {DEFAULT_COLOR,availableColor} from '../src/view.js';
import {describeMove} from '../src/motion.js';
import {CAPTURE_LEAD_MS} from '../src/timing.js';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const freshCode=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('');
const fail=(status,message)=>{throw new RoomError(status,message);};
export class RoomError extends Error {constructor(status,message){super(message);this.status=status;}}
function nameOf(value,room){
 if(value!=null&&typeof value!=='string')fail(400,'Tên không hợp lệ.');
 const name=fitName(value);
 if(name.length>512)fail(400,'Tên chứa quá nhiều ký tự kết hợp.');
 return name||nickname(room?[...room.players,...room.viewers].map(p=>p.name):[]);
}
function colorOf(value){if(!Number.isInteger(value)||value<0||value>3)fail(400,'Chọn màu ngựa.');return value;}
function playerOf(room,token){return room.players.find(p=>p.token===token);}
function viewerOf(room,token){return room.viewers?.find(v=>v.token===token);}
function removeViewer(room,id){
 room.viewers=room.viewers.filter(v=>v.id!==id);
 room.queue=room.queue.filter(x=>x!==id);
}
function takeSeat(room,v,color){
 if(room.players.length>=4)fail(409,'Bàn đã đủ 4 người. Bạn có thể đăng ký chờ chỗ.');
 checkColor(room,color);
 removeViewer(room,v.id);
 delete v.seen;
 room.players.push({...v,color});
 room.hostId??=v.id;
}
function fillSeats(room){
 while(room.queue.length&&room.players.length<4){
  const first=room.queue.shift(),v=room.viewers.find(x=>x.id===first);
  if(v)takeSeat(room,v,availableColor(room.players.map(p=>p.color)));
 }
}
function ensureLobby(room){if(room.status!=='lobby')fail(409,'Ván đấu đã bắt đầu.');}
function checkColor(room,color,except){if(room.players.some(p=>p.color===color&&p.id!==except))fail(409,'Màu này đã có người chọn.');}
function seat(name,color){return {id:randomBytes(8).toString('hex'),token:randomBytes(24).toString('hex'),name,color};}
function event(room,type,data={}){room.eventId=(room.eventId||0)+1;const at=Date.now(),capture=type==='move'&&data.motion?.captures?.length;room.events.push({id:room.eventId,type,at,...data,...(capture?{presentationAt:at+CAPTURE_LEAD_MS}:{})});room.events=room.events.slice(-24);}
function moveEvent(room,actor,motion,mercy=false){
  event(room,'move',{actor,horse:motion.horse,captures:motion.captures,motion,...(mercy?{mercy:true}:{})});
}
export function publicRoom(room,token,summary=false,after=null){
  const player=playerOf(room,token)||viewerOf(room,token);
  const base={viewerCount:room.viewers?.length||0,code:room.code,version:room.version,status:room.status,hostId:room.hostId,players:room.players.map(({id,name,color,ready})=>({id,name,color,...(ready?{ready:true}:{})})),preset:room.preset,serverNow:Date.now()};
  if(summary||!player)return {...base,me:null};
  // Publish choices from the same rules that validate a move on POST.
  // Keep them out of the stored game so they cannot outlive this turn.
  const moves=room.game?.phase==='move'?legalMoves(room.game):[];
  const events=after!=null&&Number.isInteger(+after)&&+after>=0&&+after<=room.eventId
    ?room.events.filter(e=>e.id>+after):room.events;
  return {...base,me:player.id,game:room.game,moves,events,eventId:room.eventId,
    viewers:(room.viewers||[]).map(({id,name})=>({id,name})),queue:room.queue||[]};
}
function codeOf(value){const code=String(value||'').trim().toUpperCase();if(!/^[A-HJ-NP-Z2-9]{6}$/.test(code))fail(400,'Mã phòng không hợp lệ.');return code;}
function presetOf(value){if(value!=='vietnam'&&value!=='quick')fail(400,'Chọn kiểu luật hợp lệ.');return value;}
export function makeRoomService(store,{rng=()=>randomInt(6)/6}={}){
  async function load(code,turnVersion){const room=await store.get(code,turnVersion);if(!room)fail(404,'Không tìm thấy phòng hoặc phòng đã hết hạn.');
    room.chatKey??=room.hostId;
    const previousCount=room.viewers?.length||0;
    room.viewers=(room.viewers||[]).filter(v=>Date.now()-v.seen<120000);
    room.queue=(room.queue||[]).filter(id=>room.viewers.some(v=>v.id===id));
    const upgraded=upgradeBoardState(room.game);if(upgraded!==room.game){room.game=upgraded;room.events=[];}
    // Notify idle tables too, even when nobody has rolled since the last viewer left.
    if(previousCount!==room.viewers.length){
      const expected=room.version++;
      room.turnBase??=expected;
      const view=publicRoom(room,room.players[0]?.token,false,room.eventId);
      if(!await store.update(room,expected,{...view,me:null}))return load(code);
    }
    return room;
  }
  return async function service({method='GET',code,token,body={},version,after}){
    if(method==='GET'){
      const room=await load(codeOf(code));
      if(token&&!playerOf(room,token)&&!viewerOf(room,token))fail(401,'Phiên phòng không còn hợp lệ.');
      if(token&&Number(version)===room.version)return {unchanged:true,serverNow:Date.now()};
      return {room:publicRoom(room,token,false,after)};
    }
    if(method!=='POST')fail(405,'Phương thức không được hỗ trợ.');
    const action=body.action;
    if(action==='create'){
      const p=seat(nameOf(body.name),colorOf(body.color===undefined?DEFAULT_COLOR:body.color)),preset=presetOf(body.preset||'vietnam');
      for(let i=0;i<8;i++){
        const room={code:freshCode(),version:1,status:'lobby',hostId:p.id,players:[p],preset,game:null,events:[],eventId:0};
        if(await store.create(room))return {room:publicRoom(room,p.token),token:p.token};
      }
      fail(503,'Không tạo được phòng, thử lại.');
    }
    const roomCode=codeOf(code||body.code);
    // Only a versioned game action can use a local snapshot. On a write
    // conflict, retry from Redis without a hint. Reads always stay fresh.
    const turn=['roll','move','pass'].includes(action);
    for(let tries=0;tries<6;tries++){
      const room=await load(roomCode,turn&&tries===0?body.version:undefined),expected=room.version,previousHost=room.hostId,previousId=room.eventId;
      let p=playerOf(room,token),v=viewerOf(room,token),issuedToken;
      if(room.status==='closed')fail(409,'Phòng đã đóng.');
      // Audience updates must not invalidate an in-flight roll or consume
      // a gameplay event ID. Redis still serializes every write.
      const social=['watch','presence','queue'].includes(action)||(v&&action==='leave');
      if(v)v.seen=Date.now();
      if(action==='watch'){
        if(p||v)return {room:publicRoom(room,token)};
        if(room.viewers.length>=viewerLimit)fail(409,'Khu vực xem đã đầy. Vui lòng thử lại sau.');
        v={...seat(nameOf(body.name,room)),seen:Date.now()};room.viewers.push(v);issuedToken=v.token;
      }else if(['react','chat','messages','messageReaction'].includes(action)){
        const member=p||v;
        if(!member)fail(401,'Hãy vào phòng trước khi trò chuyện.');
        if(action==='messages')return {messages:await store.chat(roomCode,room.chatKey)};
        if(action==='messageReaction'){
          const {id,emoji}=body;
          if(typeof id!=='string'||!/^[a-f0-9]{24}$/.test(id)||
             (emoji!==''&&!messageReactions.some(([icon])=>icon===emoji)))fail(400,'Cảm xúc không hợp lệ.');
          const entry=await store.reactTo(roomCode,room.chatKey,id,member.id,emoji);
          if(!entry)fail(404,'Tin nhắn không còn trong lịch sử.');
          return {messages:[entry]};
        }
        const reaction=action==='react',input=reaction?body.emoji:body.text;
        if(typeof input!=='string'||!input.trim()||input.length>(reaction?40:500))fail(400,'Nội dung không hợp lệ.');
        const entry={id:randomBytes(12).toString('hex'),at:Date.now(),actor:member.id,name:member.name,
          color:p?.color??null,reaction,text:input.trim()};
        return {messages:await store.chat(roomCode,room.chatKey,entry)};
      }else if(v){
        if(action==='leave')removeViewer(room,v.id);
        else if(action==='takeSeat'){ensureLobby(room);takeSeat(room,v,colorOf(body.color));}
        else if(action==='queue'){
          if(typeof body.join!=='boolean')fail(400,'Chọn đăng ký hoặc hủy.');
          if(body.join&&!room.queue.includes(v.id))room.queue.push(v.id);
          if(!body.join)room.queue=room.queue.filter(id=>id!==v.id);
          if(room.status==='lobby')fillSeats(room);
        }else if(action==='profile')v.name=nameOf(body.name,room);
        else if(action!=='presence')fail(403,'Bạn đang xem và không thể điều khiển ván chơi.');
      }else if(action==='join'){
        ensureLobby(room);
        if(p)return {room:publicRoom(room,token)};
        if(room.players.length>=4)fail(409,'Phòng đã đầy.');
        const color=colorOf(body.color);checkColor(room,color);p=seat(nameOf(body.name,room),color);room.players.push(p);issuedToken=p.token;
      }else{
        if(!p)fail(401,'Bạn chưa tham gia phòng.');
        if(action==='profile'){
          const name=nameOf(body.name,room);
          if(room.status==='lobby'){const color=colorOf(body.color);checkColor(room,color,p.id);p.color=color;}
          else if(room.status==='playing'||room.status==='finished'){
            if(body.color!==undefined&&body.color!==p.color)fail(409,'Không thể đổi màu khi ván đã bắt đầu.');
            const gamePlayer=room.game?.players.find(x=>x.memberId===p.id);if(gamePlayer)gamePlayer.name=name;
          }else fail(409,'Phòng đã đóng.');
          p.name=name;
        }else if(action==='leave'){
          if(room.status!=='finished')ensureLobby(room);
          room.players=room.players.filter(x=>x.id!==p.id);if(room.hostId===p.id)room.hostId=room.players[0]?.id||null;
          // Preserve the final standings while the host decides to play again.
          if(room.status==='lobby'||!room.players.length){
            fillSeats(room);
            if(!room.players.length)room.status='closed';
            else if(room.status==='finished'){room.status='lobby';room.game=null;event(room,'lobby');}
          }
        }else if(action==='ready'){
          if(room.status!=='finished'||p.id===room.hostId)fail(409,'Không thể đăng ký lúc này.');
          p.ready=true;
        }else if(action==='stand'){
          ensureLobby(room);
          const target=body.id||p.id;
          if(target===room.hostId||target!==p.id&&p.id!==room.hostId)fail(403,'Không thể chuyển người này sang xem.');
          const member=room.players.find(x=>x.id===target);
          if(!member)fail(409,'Chỗ ngồi đã thay đổi.');
          if(room.viewers.length>=viewerLimit&&!room.queue.length)fail(409,'Khu vực xem đã đầy.');
          room.players=room.players.filter(x=>x.id!==target);
          room.viewers.push({...member,seen:Date.now()});fillSeats(room);
        }else if(action==='start'){
          ensureLobby(room);if(p.id!==room.hostId)fail(403,'Chỉ chủ phòng được bắt đầu.');
          if(room.players.length<2)fail(409,'Cần ít nhất 2 người chơi.');
          room.preset=presetOf(body.preset||room.preset);
          room.players.sort((a,b)=>a.color-b.color);
          room.game=newGame(room.players.map(({id,name,color})=>({memberId:id,name,color,bot:false})),room.preset);
          room.status='playing';event(room,'start');
        }else if(action==='rematch'){
          if(room.status!=='finished'||p.id!==room.hostId)fail(403,'Chỉ chủ phòng được mở ván mới sau khi kết thúc.');
          for(const member of room.players)delete member.ready;
          room.status='lobby';room.game=null;fillSeats(room);event(room,'lobby');
        }else if(turn){
          if(room.status!=='playing')fail(409,'Ván đấu chưa bắt đầu hoặc đã kết thúc.');
          const game=room.game;
          if(game.players[game.turn].memberId!==p.id)fail(403,'Chưa đến lượt bạn.');
          if(!Number.isInteger(body.version)||body.version>expected||body.version<(room.turnBase??expected))fail(409,'Bàn cờ vừa thay đổi, vui lòng thử lại.');
          if(action==='roll'||action==='pass'){
            if(action==='roll'&&game.phase!=='roll')fail(409,'Chưa thể tung xúc xắc.');
            if(action==='pass'&&game.phase!=='pass')fail(409,'Vẫn còn nước đi hợp lệ.');
            const force=Math.min(1,Math.max(0,Number(body.force)||.4));
            const result=resolveRolls(game,rng,force);
            room.game=result.state;
            for(const {type,player,...details} of result.events){
              const actor=game.players[player].memberId;
              if(type==='move')moveEvent(room,actor,details.motion,details.mercy);
              else event(room,'roll',{actor,...details});
            }
            if(!result.events.length)event(room,'pass',{actor:p.id});
          }else{
            const move=resolveMove(game,body);
            if(!move)fail(409,'Nước đi không hợp lệ.');
            room.game=applyMove(game,move);
            const motion=describeMove(game,move,room.game);
            moveEvent(room,p.id,motion);
          }
          if(room.game.phase==='finished')room.status='finished';
        }else fail(400,'Thao tác không hợp lệ.');
      }
      if(social)room.turnBase??=expected;
      else delete room.turnBase;
      room.version=expected+1;
      // Only the sanitized, newly committed events go to subscribers.
      // Never publish the stored room (it contains every seat token).
      const view=publicRoom(room,room.players[0]?.token,false,previousId);
      if(await store.update(room,expected,{...view,me:null},previousHost))return {room:publicRoom(room,issuedToken||token,false,after),...(issuedToken?{token:issuedToken}:{})};
    }
    fail(409,'Phòng đang thay đổi, vui lòng thử lại.');
  };
}
