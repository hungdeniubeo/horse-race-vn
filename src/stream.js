// Both endpoints use one data line per message. A fetch chunk can split a
// UTF-8 character or contain several complete messages.
export async function* dataLines(response){
 if(!response.ok||!response.body?.getReader){
  await response.body?.cancel?.();
  throw new Error('Stream unavailable');
 }
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let buffer='';
 try{
  for(;;){
   const {value,done}=await reader.read();
   if(done)return;
   buffer+=decoder.decode(value,{stream:true});
   const lines=buffer.split('\n');
   buffer=lines.pop();
   if(buffer.length>512*1024)throw new Error('Incomplete frame');
   for(const line of lines){
    if(line.startsWith('data:'))yield line.slice(5).trim();
   }
  }
 }finally{
  await reader.cancel().catch(()=>{});
 }
}
