import {smooth} from './land.ts'

// Shoulder sweep starts after toe-off. The wrists follow the elbows,
// then the ankles tension the tail panel. Time is simulation seconds.
export const shoulders=(t:number)=>smooth(.13,1.08,t)
export const armSpan=(t:number)=>smooth(.27,1.44,t)
export const legSpan=(t:number)=>smooth(.53,1.56,t)
