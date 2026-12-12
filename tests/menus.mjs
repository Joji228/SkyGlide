import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

const hosted=process.argv.includes('online')
const url=hosted?'https://joji228.github.io/SkyGlide/':new URL('../dist/index.html',import.meta.url).href
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio']})
mkdirSync('test-output',{recursive:true})
try{
  for(const mobile of [false,true]){
    const viewport=mobile?{width:568,height:320}:{width:1280,height:720}
    const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    const click=selector=>mobile?page.locator(selector).tap():page.locator(selector).click()
    const career=()=>page.evaluate(()=>localStorage['skyglide-career-1'])
    const shot=async label=>{
      await page.waitForTimeout(180)
      await page.screenshot({path:'test-output/menu-'+viewport.width+'-'+label+'.jpg',quality:90})
      const missed=await page.evaluate(()=>{
        const items=document.querySelectorAll('#panel button,#panel input')
        return Array.from(items).filter(el=>{
          const {x,y,width,height}=el.getBoundingClientRect()
          return width&&(!el.contains(document.elementFromPoint(x+width/2,y+height/2))||
            x<0||y<0||x+width>innerWidth||y+height>innerHeight)
        }).map(el=>el.id||el.textContent)
      })
      assert.deepEqual(missed,[],label+' controls outside menu')
    }
    await page.addInitScript(()=>{
      localStorage['skyglide-career-1']=JSON.stringify({highest:3,equipped:2,credits:2300,boots:2})
    })
    await page.goto(url+'?map=dolomites#test')
    await page.waitForFunction(()=>window.study,null,{timeout:35000})
    page.setDefaultTimeout(5000)
    await click('#menu')
    await shot('flight')
    const panel=await page.locator('#panel').boundingBox()
    if(!mobile){
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-controls')),'flightSettings')
      await page.keyboard.press('ArrowDown')
      assert.ok(await page.isVisible('#displaySettings'))
      await page.keyboard.press('ArrowUp')
      await click('#steer button:last-child')
      await shot('mouse')
      await click('#steer button:first-child')
    }
    for(const id of ['displaySettings','audioSettings','guide','codes','flightSettings']){
      await click('[aria-controls='+id+']')
      assert.ok(await page.isVisible('#'+id))
      await shot(id)
      assert.deepEqual(await page.locator('#panel').boundingBox(),panel,'Switching settings moved the panel')
      if(id==='guide')assert.ok(await page.locator('#guide').evaluate(el=>el.scrollHeight<=el.clientHeight))
    }
    await click('#resume')
    await page.evaluate(()=>study.run(-.4,260))
    await shot('result')
    const summary=await page.innerText('#result'),saved=await career()
    assert.equal(await page.textContent('#modalName'),'Landed')
    assert.match(summary,/Flight earnings/)
    const [total,balance,items]=await page.evaluate(()=>{
      const amount=el=>Number(el.textContent.replace(/\D/g,''))
      return [amount(document.querySelector('.payout span')),amount(document.querySelector('#menuBalance')),
        Array.from(document.querySelectorAll('#result dd')).reduce((n,el)=>n+amount(el),0)]
    })
    assert.equal(items,total)
    assert.equal(balance,2300+total)
    for(const [open,close] of [['resultSettings','resume'],['menuShop','exitShop'],['menuLog','closeLog'],['menuMaps','closeMaps']]){
      await click('#'+open)
      if(open==='resultSettings'){
        await click('[aria-controls=audioSettings]')
        await click('#muted')
        await shot('after')
      }
      await click('#'+close)
      assert.equal(await page.innerText('#result'),summary)
      assert.equal(await page.textContent('#modalName'),'Landed')
    }
    if(!mobile){
      await click('#resultSettings')
      await page.keyboard.press('Escape')
      assert.equal(await page.evaluate(()=>document.activeElement.id),'resultSettings')
    }
    assert.equal(await career(),saved)
    await click('#restart')
    assert.equal(await page.evaluate(()=>study.pilot.mode),'walk')
    assert.deepEqual(errors,[])
    console.log('PASS',viewport.width,'settings, results, nested menus and summit')
    await page.close()
  }
}finally{await browser.close()}
