import type {Pilot} from './sim.ts'
import {clamp,mix,noise,smooth,surface} from './land.ts'

// Simulation units are metres, seconds and radians. X is east, Z is down
// the valley. Sink is positive down, while windUp is positive up.
export function windAt(p:Pilot,dt:number){
  const {x,y,z,clock:t}=p
  const ridge=1-smooth(24,240,p.clear)
  const gust=noise((x-3*t)/58,(z-t)/82+y/160)
  const cross=noise(z/127-t*.023,x/93+t*.08)
  const eddy=noise((x-2*t)/12,(z+t)/16)
  const fade=smooth(0,2,t)*(.38+.62*smooth(0,90,p.clear))
  p.windX=fade*mix(.32+.6*eddy,.3+3.1*cross+1.5*gust+ridge*eddy,smooth(0,180,z))
  p.windZ=fade*(.75+2.6*gust-1.6*cross)
  // Wind follows the upwind slope close to the ridge. Limit the response
  // on nearly vertical faces and give the rising air a short settling time.
  const rise=ridge?clamp((surface(x+12,z)-surface(x-12,z))*p.windX/24+
    (surface(x,z+12)-surface(x,z-12))*p.windZ/24,-3,3):0
  p.windUp=mix(p.windUp,fade*(.9*gust+(.45+ridge)*eddy+ridge*rise),1-Math.exp(-7*dt))
  p.buffet=(.22+.78*ridge)*noise((z-t)/5,(x-2*t)/4)
}

const gravity=9.81
const areaOverMass=1.65/90
export function fly(p:Pilot,turn:number,pitch:number,dt:number){
  let vx=p.speed*Math.sin(p.heading),vz=p.speed*Math.cos(p.heading)
  const ax=vx-p.windX,az=vz-p.windZ,down=p.sink+p.windUp
  const horizontal=Math.max(.01,Math.hypot(ax,az))
  const u=Math.hypot(horizontal,down),sx=ax/horizontal,sz=az/horizontal
  const density=1.225*Math.exp(-(p.y+1190)/9500)
  const q=.5*density*u*u
  const gamma=Math.atan2(down,horizontal)
  const reach=smooth(.15,1.55,p.clock)
  // Ram air fills the cells as pressure builds. Twisting the suit unloads
  // the inside arm. The fabric holds pressure briefly on unloading.
  const fill=reach*q/(q+125)
  const bias=.14*turn+.035*p.rollRate+.065*p.buffet
  const response=1-Math.exp(-dt*8)
  p.left+=response*(clamp(fill*(1+bias))-p.left)
  p.right+=response*(clamp(fill*(1-bias))-p.right)
  p.tail+=(1-Math.exp(-dt*5.5))*(fill*(1-.18*Math.max(0,p.trim))-p.tail)
  const pressure=.36*(p.left+p.right)+.28*p.tail
  const authority=smooth(32,900,q)*reach
  // Roll torque comes from differential load. Aerodynamic damping grows
  // with speed, so a reversal first has to arrest the existing rotation.
  const differential=p.left-p.right
  const bank=authority*(.25+.75*smooth(4,26,horizontal))*(.92*turn+.46*differential+.025*p.buffet)
  const resistance=7.6+clamp(u/65)*2.5
  p.rollRate+=dt*(34*(bank-p.roll)-resistance*p.rollRate)
  p.roll+=p.rollRate*dt
  p.trimRate+=dt*(34*(pitch-p.trim)-(8.8+1.4*authority)*p.trimRate)
  p.trim+=dt*p.trimRate

  // A simplified lift/drag polar. Neutral posture damps steep excursions,
  // diving reduces area, and a sustained flare incurs extra induced drag.
  const dive=clamp(p.trim),flare=clamp(-p.trim)
  const neutral=clamp(.354+.74*(gamma-.34),.18,.94)
  const cl=clamp(neutral*(1-.69*dive)+.28*flare+.037*Math.abs(p.roll),.08,.98)
  const cd=.069-.016*dive+.36*cl*cl+.12*flare*flare+.026*Math.abs(differential)
  const scale=q*areaOverMass
  const lift=scale*cl*pressure
  const drag=scale*mix(.19,cd,pressure)
  p.lift=lift/gravity
  // Apply lift perpendicular to the local flow and drag opposite to it.
  // Keep the ground velocity continuous even when crossing a gust front.
  const up=lift*Math.cos(p.roll),side=lift*Math.sin(p.roll)
  // Use the pilot's longitudinal plane for the lift axis. In near-vertical
  // flight a small crosswind must not rotate the entire lift vector.
  const sin=Math.sin(p.heading),cos=Math.cos(p.heading)
  const along=ax*sin+az*cos,lateral=ax*cos-az*sin
  const chord=Math.max(.01,Math.hypot(along,down))
  const forward=(up*down-side*lateral*along/u)/chord
  const across=side*chord/u
  vx+=dt*(forward*sin+across*cos-drag*ax/u)
  vz+=dt*(forward*cos-across*sin-drag*az/u)
  p.sink+=dt*(gravity-(up*along+side*lateral*down/u)/chord-drag*down/u)
  p.speed=Math.hypot(vx,vz)
  p.heading+=Math.atan2(vx*cos-vz*sin,vx*sin+vz*cos)
  const slip=Math.atan2(sx*Math.cos(p.heading)-sz*Math.sin(p.heading),
    sx*Math.sin(p.heading)+sz*Math.cos(p.heading))
  p.yaw=p.heading+slip*smooth(10,32,horizontal)+.054*p.roll
  p.airspeed=Math.hypot(vx-p.windX,vz-p.windZ,p.sink+p.windUp)
  p.maxSpeed=Math.max(p.maxSpeed,p.airspeed)
  p.travel+=p.airspeed*dt
}
