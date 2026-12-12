const map=process.argv[2]??'olympus'
if(!['olympus','kestrel','dolomites'].includes(map))throw Error('Unknown course '+map)
globalThis.location={search:'?map='+map}
const {replayBank}=await import('../src/replay.ts')
const {leftLine,rightLine,mapName}=await import('../src/course.ts')
console.log(mapName)
const {Pilot,step,freefallCue}=await import('../src/sim.ts')
const {touchdown}=await import('../src/landing.ts')
const {reward,coursePay,readCareer,chooseSuit,collect,suits,tracks}=await import('../src/career.ts')

// Scripted inputs measure sensitivity and progression. They are not player data.
function play({suit=0,side=-1,a=0,b=0,tilt=0,drop=.4,brake=.4,dive=0,standard=false,walkFirst=false,rank=0,correct=false,tuck=0,push=0,interval=.35}={}){
  const p=Object.assign(new Pilot(),{suit,boots:rank,brakes:rank,diveKit:rank,tuning:rank,slider:rank,pitchKit:rank})
  if(walkFirst)for(let i=0;i<480;i++)p.move(1,0,0,step)
  let n=0
  while(!p.move(1,0,0,step,true))if(++n>480)throw Error('Failed to launch')
  p.action()
  const west=side<0
  let bankKey=0,nextLook=0
  let pull=Infinity,slow=Infinity,correction=0,correctUntil=0
  for(let i=0;i<34000&&!p.reason;i++){
    const t=i*step
    const bank=west?-.4:.24
    const analog=replayBank(p,t,bank)
    // Sample the hint once, then allow one more key tap. No autopilot.
    if(correct&&!correctUntil&&p.z>=1280){
      const hint=p.cragHint()
      correction=hint.endsWith('left')?-1:hint.endsWith('right')?1:0
      correctUntil=t+.5
    }
    if(p.z>=2350&&p.elapsed>=nextLook){
      nextLook=p.elapsed+interval
      const hint=p.bendHint()
      bankKey=hint.endsWith('left')?-1:hint.endsWith('right')?1:0
    }
    const digital=p.z>=2350?bankKey:t>=12&&t<12+(west?1.75:.5)+a?side:
      t>=19&&t<19+(west?2.1:.5)+b?-side:t<correctUntil?correction:0
    if(p.mode==='fly'&&p.y<(suit<0?freefallCue:p.pullCue))pull=Math.min(pull,p.elapsed+drop)
    if(p.canDeploy&&p.elapsed>=pull)p.action()
    if(p.brakeNow)slow=Math.min(slow,p.elapsed+brake)
    const dipping=p.z>=1160&&p.z<1160+push
    p.tick(p.mode==='chute'?0:standard?analog:digital,p.mode==='chute'?(p.elapsed>=slow?-1:dive):dipping?1:tilt,step,false,p.elapsed<tuck)
  }
  return p
}
const counts=flights=>{
  const result={}
  for(const p of flights)result[p.reason||'timeout']=(result[p.reason||'timeout']||0)+1
  return result
}
const errors=[-.1,-.05,0,.05,.1]
function audit(){
  for(const suit of [0,1,2,3])for(const rank of [0,1,2,5]){
    const run=options=>play({suit,rank,...options})
    const first=errors.flatMap(a=>errors.map(b=>run({a,b})))
    const speed=[2,4,6,8,10,12].map(tuck=>run({tuck,standard:true}))
    const dives=[10,20,30,40,50,60].map(push=>run({push,standard:true}))
    const bends=[.35,.45,.55,.65,.75,.85].map(interval=>run({interval}))
    const stats=runs=>runs.filter(p=>p.reason==='Landed').length
    if(stats(first)<20||stats(speed)<5||stats(dives)<5||stats(bends)<3)process.exitCode=1
    const hits={}
    for(const p of [...first,...speed,...dives,...bends])if(p.reason!=='Landed'){
      const z=100*Math.round(p.z/100)
      hits[z]=(hits[z]||0)+1
    }
    console.log(suits[suit].name,rank,'timing',stats(first),'tuck',stats(speed),'dives',stats(dives),'bends',stats(bends),'hits',JSON.stringify(hits))
  }
}
if(process.argv.includes('audit'))audit()
else careerReport()
function careerReport(){
  console.log('Two opening key holds varied by up to 100 ms, then follow bend cues every 350 ms')
  for(const suit of [0,1,2,3])for(const side of [-1,1]){
    const runs=errors.flatMap(a=>errors.map(b=>play({suit,side,a,b})))
    console.log(suits[suit].name,side<0?leftLine:rightLine,counts(runs))
  }
  const delays=[0,.25,.5,.75,1]
  console.log('Starter right notch, one extra 0.5 s correction if prompted at 1,280 m',
    counts(errors.flatMap(a=>errors.map(b=>play({suit:0,side:1,a,b,correct:true})))))
  console.log('First pull and brake, independently delayed 0–1 s, six gear levels and sprint and walk-to-sprint starts')
  for(const tilt of [-1,0,1]){
    const runs=[]
    for(const rank of [0,1,2,3,4,5])for(const walkFirst of [false,true])for(const drop of delays)for(const brake of delays){
      runs.push(play({suit:-1,tilt,drop,brake,walkFirst,rank}))
    }
    console.log(tilt,counts(runs))
  }
  console.log('Canopy dive until brake prompt, both standard approaches and stock suits')
  for(const brake of delays)console.log(brake,counts([0,1,2,3].flatMap(suit=>[-1,1].map(side=>play({suit,side,brake,dive:1,standard:true})))))
  console.log('Reference career, full sprint and clean landings, buying suits first')
  const c=readCareer(null)
  let total=0,time=0
  const cost=suits.reduce((v,s)=>v+s.price,0)+tracks.flatMap(t=>t.items).reduce((v,x)=>v+x.price,0)
  for(let run=1;run<=50&&total<cost;run++){
    const p=play({suit:c.equipped,standard:true,side:run%2?1:-1})
    if(p.reason!=='Landed')throw Error('Failed reference route '+run+' '+p.reason)
    const pay=reward(p.range,true,p.line,run===1).total+coursePay(p.split,p.progress,p.lowPay,true).total+
      collect(c,p).reduce((v,t)=>v+t.prize,0)+(touchdown(p)?.bonus??0)
    c.credits+=pay;total+=pay;time+=p.elapsed
    if(c.highest<3)chooseSuit(c,c.highest+1)
    console.log(run,p.range+' m','+$'+pay,'total $'+total,'airborne '+Math.round(time)+' s',suits[c.equipped]?.name)
  }
  console.log('Cost of all gear $'+cost)
}
