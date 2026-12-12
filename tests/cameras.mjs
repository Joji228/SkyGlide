import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

const url=process.argv.includes('online')?'https://joji228.github.io/SkyGlide/':new URL('../dist/index.html',import.meta.url).href
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio']})
mkdirSync('test-output',{recursive:true})
try{
  for(const mobile of [false,true]){
    const viewport=mobile?{width:568,height:320}:{width:1280,height:720}
    const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    const ready=()=>page.waitForFunction(()=>window.study,null,{timeout:35000})
    const click=selector=>mobile?page.locator(selector).tap():page.locator(selector).click()
    const cycle=()=>mobile?click('#cameraButton'):page.keyboard.press('c')
    const view=()=>page.locator('#cameraView').inputValue()
    const shot=label=>page.screenshot({path:'test-output/camera-'+viewport.width+'-'+label+'.jpg',quality:90})
    if(!mobile)await page.addInitScript(()=>{
      localStorage['skyglide-career-1']=JSON.stringify({highest:3,equipped:2,credits:1100})
    })
    await page.goto(url+'#test')
    await ready()
    page.setDefaultTimeout(5000)
    assert.equal(await view(),'Chase')
    await cycle()
    assert.equal(await view(),'Mid chase')
    await cycle()
    assert.equal(await view(),'Close chase')
    await page.waitForTimeout(500)
    await shot('deck')
    await cycle()
    assert.equal(await view(),'First person')
    await page.evaluate(()=>study.run(-.4,4))
    await page.waitForFunction(()=>study.pilot.canDeploy)
    assert.equal(await view(),'First person')
    if(mobile){
      await page.waitForFunction(()=>document.getElementById('cue').textContent.length>0)
      const cue=await page.locator('#cue').boundingBox()
      const button=await page.locator('#cameraButton').boundingBox()
      assert.ok(cue.x+cue.width<button.x,'Freefall prompt overlaps camera control')
    }
    await shot('flight')
    await cycle()
    assert.equal(await view(),'Chase')
    // Compare settled views of the exact same simulation frame.
    const positions=await page.evaluate(()=>{
      const p=study.pilot
      return Array.from({length:4},()=>{
        study.draw(.8)
        const {x,y,z}=study.camera.position
        const result={height:y-p.y,distance:Math.hypot(x-p.x,y-p.y,z+p.z)}
        document.getElementById('cameraButton').click()
        return result
      })
    })
    const [far,mid,close,helmet]=positions
    assert.ok(far.distance>mid.distance&&mid.distance>close.distance&&close.distance>helmet.distance)
    assert.ok(far.height>mid.height&&mid.height>close.height)
    assert.ok(helmet.distance<1.6)
    await page.keyboard.press('Space')
    await page.waitForFunction(()=>study.pilot.opening===1)
    await cycle()
    assert.equal(await view(),'Mid chase')
    await click('#menu')
    await click('[aria-controls=displaySettings]')
    await page.selectOption('#cameraView',{label:'First person'})
    await click('#resume')
    assert.equal(await view(),'First person')
    assert.ok(await page.isHidden('#cameraNotice'))
    await shot('chute')
    await page.reload()
    await ready()
    assert.equal(await view(),'First person')
    await cycle()
    assert.equal(await view(),'Chase')
    assert.deepEqual(errors,[])
    console.log(viewport.width,'camera switching, framing, parachute and saved view passed')
    await page.close()
  }
}finally{await browser.close()}
