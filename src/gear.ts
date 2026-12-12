// Shared between the simulation and the shop's before/after readouts.
export const sprintSpeed=(level:number)=>6.35+.5*level
export const diveReduction=(level:number)=>.05*level
export const openingTime=(level:number)=>1.85-.12*level
export const brakeSink=(level:number)=>3.5-.34*level
