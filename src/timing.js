// Keep the resolved face on screen long enough to understand why a turn
// changed. This is presentation-only; online dice/moves remain server-owned.
export const PACE=Object.freeze({reroll:1400,advance:1250,auto:1050,insuranceIntro:530,insuranceLanded:410,botThink:650,resumePass:520,step:155,release:420,home:195});
const ONLINE_REVEAL={reroll:1150,advance:560,auto:850};
export function revealDelay(outcome,online=false){
 const pace=online?ONLINE_REVEAL:PACE;
 return outcome==='reroll'||outcome==='advance'||outcome==='auto'?pace[outcome]:0;
}

// Fallback only. A short shared lead keeps capture motions synchronized.
export const WATCH_POLL_MS=180;
export const CAPTURE_LEAD_MS=WATCH_POLL_MS+50;
export function pollDelay(status,myTurn,hidden){
 if(hidden)return 4000;
 if(status==='lobby')return 550;
 return status==='playing'&&!myTurn?WATCH_POLL_MS:1500;
}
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
