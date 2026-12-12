import {rise,olympus,dolomites} from './course.ts'
import {weather} from './conditions.ts'
import {armSpan,legSpan} from './launch.ts'
import {cellWidth} from './rig.ts'
import type {Pilot} from './sim.ts'
import {brakeSink,diveReduction,openingTime,pitchResponse} from './gear.ts'
import {clamp,mix,noise,smooth,surface} from './land.ts'

// Simulation units are metres, seconds and radians. X is east, Z is down
// the valley. Sink is positive down, while windUp is positive up.
export function windAt(p:Pilot,dt:number){
  const {x,y,z,clock:t}=p
  const sky=weather[p.weather]
  const ridge=1-smooth(24,240,p.clear)
  const gust=noise((x-3*t)/58,(z-t)/82+(y-rise)/160)
  const cross=noise(z/127-t*.023,x/93+t*.08)
  const eddy=noise((x-2*t)/12,(z+t)/16)
  const fade=smooth(0,2,t)*(.38+.62*smooth(0,90,p.clear))
  p.windX=fade*mix(.32+.6*eddy,.3+3.1*cross+1.5*gust+ridge*eddy,smooth(0,180,z))
  p.windZ=fade*(.75+2.6*gust-1.6*cross)
  // Keep the sheltered launch and the landing flare manageable.
  const exposed=fade*(.036+.964*(1-smooth(0,12,z)+smooth(1820,2810,z)))
  const wake=sky.gust*(.24+.76*ridge)
  p.windX+=exposed*(sky.cross+sky.gust*3*cross+2*wake*eddy)
  p.windZ+=exposed*(sky.tail+sky.gust*2*gust)
  // Wind follows the upwind slope close to the ridge. Limit the response
  // on nearly vertical faces and give the rising air a short settling time.
  const upwash=ridge?clamp((surface(x+12,z)-surface(x-12,z))*p.windX/24+
    (surface(x,z+12)-surface(x,z-12))*p.windZ/24,-3,3):0
  // Broad rising and sinking columns drift down the valley. Let these
  // decay near the ground where the slope and small eddies take over.
  const thermal=1.5*(1-ridge)*noise(5+(x-.3*t)/175,(z-.6*t)/330)
  // Valley lift is strongest in the open air above the gorge and
  // fades out over the plain, leaving the landing approach sheltered.
  const valley=smooth(2340,3620,z)*smooth(30,180,p.clear)
  const rising=valley*((olympus?3.9:dolomites?1.5:0)+(olympus?1.1:2.35)*(1-smooth(9800,12300,z)))
  // Warm rock faces lift the air on their sunny side. Wind spilling
  // over the crest produces a more turbulent wake on the lee side.
  const lee=sky.gust*clamp(-upwash/3)
  let warm=sky.lift*valley*(.45+smooth(-.2,.7,gust)*1.65)
  if(warm&&p.clear<380){
    const aspect=surface(x-26,z-21)-surface(x+26,z+21)
    warm+=sky.lift*smooth(0,70,aspect)*1.6*smooth(20,120,p.clear)
  }
  const rotor=lee*eddy*2.7
  p.windUp=mix(p.windUp,fade*(thermal+rising+.9*gust+(.45+ridge)*eddy+ridge*upwash+rotor+warm),1-Math.exp(-7*dt))
  // Only a *difference* in upwash across the span tries to roll the
  // pilot. Resolve the local swirl at the projected wingtip positions.
  const span=mix(.87*p.spanScale*Math.cos(p.roll),6*cellWidth*Math.cos(.72*p.canopyRoll),smooth(.37,.96,p.opening))
  const dx=span*Math.cos(p.yaw)/4,dz=span*Math.sin(p.yaw)/5
  const a=(z-t)/5,b=(x-2*t)/4
  const shear=noise(a+dz,b-dx)-noise(a-dz,b+dx)
  p.buffet=(.22+.78*ridge+wake+lee)*shear*(p.setup===3?.42:1)
}

const gravity=9.81
const areaOverMass=1.65/90
const lag=(a:number,b:number,k:number,dt:number)=>mix(a,b,1-Math.exp(-dt*k))

// With no lifting cells the pilot can still track with body position. The
// horizontal drive and the ability to turn both fade at low dynamic pressure.
export function freefall(p:Pilot,turn:number,pitch:number,dt:number){
  const sin=Math.sin(p.heading),cos=Math.cos(p.heading)
  const along=p.windX*sin+p.windZ*cos,cross=p.windX*cos-p.windZ*sin
  const down=p.sink+p.windUp,flow=Math.hypot(p.speed-along,cross,down)
  const authority=smooth(7,38,flow)
  p.trim=lag(p.trim,pitch,5,dt)
  p.roll=lag(p.roll,authority*(.56*turn+.05*p.buffet),5,dt)
  p.heading+=dt*(p.roll*.85+.014*cross*authority)
  p.yaw=p.heading+.12*p.roll
  // Tucking lowers frontal area. Spreading out slows the fall.
  const drag=gravity/(54+9*p.trim)**2
  p.sink+=dt*(gravity-drag*flow*down)
  p.speed+=dt*drag*flow*(along+authority*(11+7*p.trim)-p.speed)
  p.speed=Math.max(1,p.speed)
  p.airspeed=Math.hypot(p.speed-along,cross,p.sink+p.windUp)
  p.maxSpeed=Math.max(p.maxSpeed,p.airspeed)
  p.travel+=p.airspeed*dt
}

// Extract the pack, stretch the lines, then inflate the span. Until the
// lines load, the pilot keeps falling with the pre-deployment momentum.
export function canopy(p:Pilot,turn:number,pitch:number,dt:number){
  p.opening=Math.min(1,p.opening+dt*(p.setup===4?1.28:1)/openingTime(p.slider))
  const lines=smooth(.18,.42,p.opening),fill=smooth(.35,.91,p.opening)
  const load=.09*lines+.91*fill
  const deflate=Math.exp(-dt*5)
  p.left*=deflate;p.right*=deflate;p.tail*=Math.exp(-dt*4)
  // Brakes take up slack faster than releasing them into a dive. Reduce
  // steering travel under deep brakes, without taking away control.
  p.trim=lag(p.trim,pitch*fill,pitch<0?9:5.4,dt)
  const dive=clamp(p.trim),brake=clamp(-p.trim)
  const sin=Math.sin(p.heading),cos=Math.cos(p.heading)
  const cross=p.windX*cos-p.windZ*sin,along=p.windX*sin+p.windZ*cos
  const gust=clamp(.092*p.buffet+.008*cross,-.095,.095)
  const target=fill*(turn*(.51-.16*brake)+gust)
  // Differential line tension rolls the canopy first. The harness swings
  // underneath with a lag, and settles after the player releases a turn.
  p.canopyRate+=dt*(56*(target-p.canopyRoll)-13*p.canopyRate)
  p.canopyRoll+=dt*p.canopyRate
  p.roll=lag(p.roll,p.canopyRoll*.76,4.2,dt)
  const turnRate=(1.16-.38*dive-.32*brake)*Math.sin(p.canopyRoll)
  p.heading+=turnRate*dt
  p.yaw+=Math.atan2(Math.sin(p.heading-p.yaw),Math.cos(p.heading-p.yaw))*(1-Math.exp(-dt*6))

  // Accelerate in a dive and trade speed for a brief flare. Bank costs
  // vertical lift. A braked turn close to touchdown stays controllable.
  const bank=Math.abs(p.canopyRoll)
  const trimSpeed=20+12*dive-(14+.45*p.brakes)*brake-2*bank
  // Holding brake sets an approach. Draw the last part of the toggles
  // near the ground instead of making an early press crawl to touchdown.
  const approach=smooth(4,17,p.clear)
  const flare=brake*clamp((p.speed-trimSpeed)*.26,0,4)*(1-.55*approach)
  const braked=mix(brakeSink(p.brakes),5.45-.15*p.brakes,approach)
  const sinkTarget=11.8+14.2*dive-(11.8-braked)*brake+bank*bank*(10-7*brake)
  const descent=Math.max(1.25,sinkTarget-p.windUp)-flare
  // Resist the descent gradually as the lines stretch and the cells fill.
  // Use the loss of forward speed to drive a damped fore/aft swing.
  const openingDrag=load*(1-fill)*1.6
  const previous=p.speed
  p.speed=lag(p.speed,trimSpeed,load*(1.9+.68*brake)+openingDrag,dt)
  p.sink+=dt*(1-load)*(gravity-.0034*p.sink*Math.abs(p.sink))
  p.sink=lag(p.sink,descent,load*(2.85+.9*brake)+openingDrag,dt)
  p.swingRate+=.026*(previous-p.speed)-dt*(14*p.swing+4.4*p.swingRate)
  p.swing+=dt*p.swingRate
  const pitchTarget=.085*fill+.37*dive-.28*brake-.27*lines*(1-fill)+.04*p.buffet
  p.canopyPitch=lag(p.canopyPitch,pitchTarget,5.6,dt)

  // At line stretch the velocity is ground-relative. The inflated wing
  // travels through the air mass, so add its drift only once.
  const drift=load*(p.setup===4?1.55:1)
  p.x+=p.windX*drift*dt;p.z+=p.windZ*drift*dt
  p.airspeed=Math.hypot(p.speed+along*(drift-1),cross*(drift-1),p.sink+p.windUp)
  p.maxSpeed=Math.max(p.maxSpeed,p.airspeed)
  p.travel+=p.airspeed*dt
}

// The suits have similar behavior on exit. At speed, pressure leaks and
// the inflated wing's profile and induced drag determine usable range.
const profiles=[
  {loss:143,drag:.0715,roll:.85,trim:.88,streamline:.14,profile:.013,induced:.016},
  {loss:132,drag:.0704,roll:1.42,trim:1.22,streamline:.22,profile:-.005,induced:.029},
  {loss:125,drag:.069,roll:1.12,trim:1.1,streamline:.29,profile:-.012,induced:.057},
  {loss:111,drag:.065,roll:.96,trim:1.16,streamline:.38,profile:-.028,induced:.113}
]
export function fly(p:Pilot,turn:number,pitch:number,dt:number){
  const suit=profiles[p.suit]
  const sin=Math.sin(p.heading),cos=Math.cos(p.heading)
  let vx=p.speed*sin,vz=p.speed*cos
  const ax=vx-p.windX,az=vz-p.windZ,down=p.sink+p.windUp
  const horizontal=Math.max(.01,Math.hypot(ax,az))
  const u=Math.hypot(horizontal,down)
  // Keep the familiar exit trim, blending into denser valley air below.
  const elevation=p.y+(1190-rise)*(1-smooth(2300,4150,p.z))
  const density=1.225*Math.exp(-elevation/9500)
  const q=.5*density*u*u
  const gamma=Math.atan2(down,horizontal)
  const reach=armSpan(p.clock)
  // Ram air fills the cells as pressure builds. Twisting the suit unloads
  // the inside arm. The fabric holds pressure briefly on unloading.
  const fill=reach*q/(q+suit.loss)*(1-.035*p.tuck)
  const bias=.14*turn+.035*p.rollRate+.065*p.buffet
  const response=1-Math.exp(-dt*8)
  p.left+=response*(clamp(fill*(1+bias))-p.left)
  p.right+=response*(clamp(fill*(1-bias))-p.right)
  p.tail+=(1-Math.exp(-dt*5.5))*(fill*legSpan(p.clock)*(1-.18*Math.max(0,p.trim))-p.tail)
  const pressure=.36*(p.left+p.right)+.28*p.tail
  const authority=smooth(32,900,q)*reach
  // Roll torque comes from differential load. Aerodynamic damping grows
  // with speed, so a reversal first has to arrest the existing rotation.
  const differential=p.left-p.right
  // Keep the response to small corrections. Ease off near full deflection
  // so a held key doesn't immediately throw the wing onto its side.
  const steering=turn*(.92-.13*smooth(.4,1,Math.abs(turn)))
  const bank=authority*(1-.18*p.tuck)*(.25+.75*smooth(4,26,horizontal))*(steering+.46*differential+.025*p.buffet)
  const resistance=7.6+clamp(u/65)*2.5
  const responseRoll=suit.roll*(p.setup===1?.71:p.setup===5?1.46:1)
  p.rollRate+=dt*responseRoll*(34*responseRoll*(bank-p.roll)-resistance*p.rollRate)
  p.roll+=p.rollRate*dt
  // Scale spring and damping together so faster pitch response doesn't
  // increase the final angle or introduce extra oscillation.
  const responseRate=suit.trim*pitchResponse(p.pitchKit)
  p.trimRate+=dt*responseRate*(34*responseRate*(pitch-p.trim)-(8.8+1.4*authority)*p.trimRate)
  p.trim+=dt*p.trimRate

  // A simplified lift/drag polar. Neutral posture damps steep excursions,
  // diving reduces area, and a sustained flare incurs extra induced drag.
  const dive=clamp(p.trim),flare=clamp(-p.trim)
  const neutral=clamp(.354+.74*(gamma-.34),.18,.94)
  const cl=clamp(neutral*(1-.69*dive)+.28*flare+.037*Math.abs(p.roll),.08,.98)
  const loaded=smooth(39,55,u)
  const cd=suit.drag+(suit.profile-.0021*p.tuning)*loaded-.016*dive+
    (.36-suit.induced*loaded)*cl*cl+.12*flare*flare+.026*Math.abs(differential)
  // The pilot progressively streamlines as the glide flattens. Smaller
  // projected area trades height for pace while keeping lift perpendicular.
  const streamline=(suit.streamline+.008*p.tuning)*loaded*(1-smooth(.43,.75,gamma))
  // Sweeping the arms back reduces both lifting area and drag.
  // Speed comes from spending height, with less leverage in a turn.
  const area=p.setup===1?1.06:p.setup===2?1-.12*dive-.08*flare:p.setup===3?.92:1
  const scale=q*areaOverMass*(1-streamline)*(1-.22*p.tuck)*area
  const resistanceFactor=p.setup===1?1-.058*loaded:p.setup===2?1-.12*dive:
    p.setup===3?1.035:p.setup===5?1+.135*Math.abs(p.roll):1
  const lift=scale*cl*pressure
  const drag=scale*mix(.19,cd*(1-.15*p.tuck)*(1-.5*streamline*streamline)*(1-diveReduction(p.diveKit)*dive),pressure)*resistanceFactor
  p.lift=lift/gravity
  // Apply lift perpendicular to the local flow and drag opposite to it.
  // Keep the ground velocity continuous even when crossing a gust front.
  const up=lift*Math.cos(p.roll),side=lift*Math.sin(p.roll)
  // Use the pilot's longitudinal plane for the lift axis. In near-vertical
  // flight a small crosswind must not rotate the entire lift vector.
  const along=ax*sin+az*cos,lateral=ax*cos-az*sin
  const chord=Math.max(.01,Math.hypot(along,down))
  const forward=(up*down-side*lateral*along/u)/chord
  const across=side*chord/u
  vx+=dt*(forward*sin+across*cos-drag*ax/u)
  vz+=dt*(forward*cos-across*sin-drag*az/u)
  p.sink+=dt*(gravity-(up*along+side*lateral*down/u)/chord-drag*down/u)
  p.speed=Math.hypot(vx,vz)
  p.heading+=Math.atan2(vx*cos-vz*sin,vx*sin+vz*cos)
  // Signed angle between the air and ground tracks using their cross
  // and dot products. Neither velocity vector needs to be normalised.
  const slip=Math.atan2(ax*vz-az*vx,ax*vx+az*vz)
  p.yaw=p.heading+slip*smooth(10,32,horizontal)+.054*p.roll
  p.airspeed=Math.hypot(vx-p.windX,vz-p.windZ,p.sink+p.windUp)
  p.maxSpeed=Math.max(p.maxSpeed,p.airspeed)
  p.travel+=p.airspeed*dt
}
