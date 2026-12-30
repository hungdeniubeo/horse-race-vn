// A new capture can arrive in the same poll as the roll or while a horse
// is in midair. Visible players must see the entire legal path in order.
export const isCapture=job=>job?.type==='move'&&job.motion?.captures?.length>0;
export function presentationPlan(current,queued,incoming,hidden=false,maxQueue=24){
 const jobs=[...queued,...incoming];
 if(hidden||jobs.length>maxQueue){
  return {interrupt:!!current&&!isCapture(current),jobs:jobs.filter(isCapture),keepCurrent:isCapture(current)};
 }
 return {interrupt:false,jobs,keepCurrent:!!current};
}
