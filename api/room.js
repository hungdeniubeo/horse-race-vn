import {productionStore} from '../backend/store.js';
import {makeHandler,response} from '../backend/http.js';
let handler;
// Standalone Vercel web-standard function (GET + POST).
export default {
  async fetch(request){
    try{handler||=makeHandler(productionStore());return await handler(request);}
    catch{return response({error:'Cần kết nối Upstash Redis cho chế độ online.'},503);}
  }
};
