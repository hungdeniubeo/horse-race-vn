import {productionStore} from '../backend/store.js';
import {makeLiveHandler} from '../backend/live.js';
let handler;
export default {
 async fetch(request){
  try{
   handler??=makeLiveHandler(productionStore());
   return await handler(request);
  }catch{return new Response(null,{status:503});}
 }
};
