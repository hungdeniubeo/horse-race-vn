// Keep the resolved face on screen long enough to understand why a turn
// changed. This is presentation-only; online dice/moves remain server-owned.
export const PACE=Object.freeze({reroll:850,advance:1050,botThink:550,resumePass:450});
export const revealDelay=outcome=>outcome==='reroll'?PACE.reroll:outcome==='advance'?PACE.advance:0;
