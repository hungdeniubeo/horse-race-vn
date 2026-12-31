// Keep the resolved face on screen long enough to understand why a turn
// changed. This is presentation-only; online dice/moves remain server-owned.
export const PACE=Object.freeze({reroll:1000,advance:1250,auto:460,botThink:650,resumePass:520,step:195,release:525,home:250});
export const revealDelay=outcome=>outcome==='reroll'?PACE.reroll:outcome==='advance'?PACE.advance:outcome==='auto'?PACE.auto:0;

// The server gives all four clients a short shared presentation lead. This
// accommodates the existing 1.1s polling cadence without changing game rules.
export const CAPTURE_LEAD_MS=1650;
export const CAPTURE_RETREAT_MS=790;
export const CAPTURE_IMPACT_MS=850;
export const captureStartAt=event=>event.presentationAt??(Number.isFinite(event.at)?event.at+CAPTURE_LEAD_MS:0);
export function waitUntil(timestamp,now,signal){
 const ms=Math.max(0,Math.min(CAPTURE_LEAD_MS+500,timestamp-now()));
 if(!ms||signal.aborted)return Promise.resolve();
 return new Promise(resolve=>{
  const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve();};
  const timer=setTimeout(finish,ms);signal.addEventListener('abort',finish,{once:true});
 });
}
