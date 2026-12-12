import type {Pilot} from './sim.ts'
import {clamp,smooth} from './land.ts'

// Shared by the cell mesh and the collision probes. Positions are relative
// to the harness. A positive depth trails the pilot.
export const cellWidth=.60
export const canopyBank=(p:Pilot)=>.72*p.canopyRoll
export const canopySway=(p:Pilot)=>clamp((p.windX*Math.cos(p.yaw)-p.windZ*Math.sin(p.yaw))*.023,-.15,.15)+.04*p.buffet
export const canopyTrail=(p:Pilot,rise:number,fill:number)=>rise*(2*(1-fill)+5.5*p.swing)
export const inflation=(opening:number,u:number)=>smooth(.30+.18*u*u,.82+.16*u*u,opening)
export const cellHeight=(u:number,fill:number)=>5.86-u*u*(1.55+.87*(1-fill))-.46*u**6
