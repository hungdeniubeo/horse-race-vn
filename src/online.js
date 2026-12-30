export class OnlineClient{
 constructor(){this.code=null;this.token=null;}
 use(code,token){this.code=code;this.token=token||null;}
 static tokenFor(code){try{return localStorage.getItem('horse-room:'+code);}catch{return null;}}
 remember(token){this.token=token;try{localStorage.setItem('horse-room:'+this.code,token);}catch{}}
 forget(){try{localStorage.removeItem('horse-room:'+this.code);}catch{};this.token=null;}
 async request(action,body={}){
  const url=new URL('/api/room',location.origin);if(this.code)url.searchParams.set('code',this.code);
  const headers={'Content-Type':'application/json'};if(this.token)headers.Authorization='Bearer '+this.token;
  const result=await fetch(url,{method:action?'POST':'GET',headers,...(action?{body:JSON.stringify({action,...body})}:{}),cache:'no-store'});
  let data;try{data=await result.json();}catch{throw new Error('Máy chủ phòng không phản hồi.');}
  if(!result.ok){const e=new Error(data.error||'Không kết nối được phòng.');e.status=result.status;throw e;}
  if(data.token){this.code=data.room.code;this.remember(data.token);}
  return data.room;
 }
}
