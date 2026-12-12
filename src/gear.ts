// Shared between the simulation and the shop's before/after readouts.
export const sprintSpeed=(level:number)=>6.35+.5*level
export const diveReduction=(level:number)=>.05*level
export const openingTime=(level:number)=>1.85-.12*level
export const brakeSink=(level:number)=>3.5-.34*level+.12*Math.max(0,level-3)
export const pitchResponse=(level:number)=>1+.12*level
