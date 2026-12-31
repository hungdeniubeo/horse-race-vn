import {makeRoomService,RoomError} from './rooms.js';
export function makeHandler(store){
 const service=makeRoomService(store);
 return async (request)=>{
  try{
   const url=new URL(request.url);
   const header=request.headers.get('authorization')||'';
   const token=header.startsWith('Bearer ')?header.slice(7):null;
   let body={};
   if(request.method==='POST'){
     const raw=await request.text();
     if(raw.length>4096)return response({error:'Dữ liệu quá lớn.'},413);
     try{body=JSON.parse(raw);}catch{return response({error:'Dữ liệu không hợp lệ.'},400);}
     if(!body||typeof body!=='object'||Array.isArray(body))return response({error:'Dữ liệu không hợp lệ.'},400);
   }
   return response(await service({method:request.method,code:url.searchParams.get('code'),token,body,
     version:url.searchParams.get('version'),after:url.searchParams.get('after')}));
  }catch(e){if(!(e instanceof RoomError))console.error(e);return response({error:e instanceof RoomError?e.message:'Không kết nối được máy chủ phòng. Thử lại sau.'},e instanceof RoomError?e.status:503);}
 };
}
export function response(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});}
