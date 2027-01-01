import {makeLiveHandler} from './backend/live.js';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {MemoryStore,productionStore} from './backend/store.js';
import {makeHandler} from './backend/http.js';
const root=process.cwd(), types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
const store=process.env.UPSTASH_REDIS_REST_URL||process.env.KV_REST_API_URL?productionStore():new MemoryStore();
const handler=makeHandler(store),live=makeLiveHandler(store);
http.createServer(async(req,res)=>{
 try {
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/api/live'){
    const cancel=new AbortController();
    res.once('close',()=>cancel.abort());
    const result=await live(new Request(url,{method:req.method,headers:req.headers,signal:cancel.signal}));
    res.writeHead(result.status,Object.fromEntries(result.headers));
    await pipeline(Readable.fromWeb(result.body),res).catch(()=>cancel.abort());
    return;
  }
  if(url.pathname==='/api/room'){
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>4096){res.writeHead(413);return res.end();}chunks.push(chunk);}
    const result=await handler(new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}));
    res.writeHead(result.status,Object.fromEntries(result.headers));return res.end(Buffer.from(await result.arrayBuffer()));
  }
  const pathname=url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname);
  if(pathname!=='/index.html'&&!/^\/src\/[a-z0-9.-]+\.(js|css|svg)$/.test(pathname)){res.writeHead(404);return res.end('Not found');}
  const path=resolve(root,'.'+pathname);
  if(!path.startsWith(root+sep)){res.writeHead(403);return res.end();}
  const data=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(data);
 }catch(e){console.error(e.message);res.writeHead(404);res.end('Not found');}
}).listen(process.env.PORT||5173,'0.0.0.0',()=>console.log('Cờ Cá Ngựa: http://localhost:'+(process.env.PORT||5173)));
