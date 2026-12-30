// Capture events are important room feedback, not merely disposable movement.
// If a client falls behind, catch up by folding stale rolls/hops into the
// authoritative state but NEVER discard a queued or current capture.
export const isCapture=job=>job?.type==='move'&&job.motion?.captures?.length>0;
export function presentationPlan(current,queued,incoming,hidden=false,maxQueue=24){
 const newestCapture=incoming.findIndex(isCapture);
 const behind=hidden||queued.length+incoming.length>maxQueue;
 if(newestCapture>=0){
  const retained=queued.filter(isCapture);
  const next=hidden?incoming.filter(isCapture):incoming.slice(newestCapture);
  return {interrupt:!!current&&!isCapture(current),jobs:[...retained,...next],keepCurrent:isCapture(current)};
 }
 if(behind){
  const retained=queued.filter(isCapture);
  return {interrupt:!!current&&!isCapture(current),jobs:retained,keepCurrent:isCapture(current)};
 }
 return {interrupt:false,jobs:[...queued,...incoming],keepCurrent:!!current};
}
