import {preview} from 'vite'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'

// Use the standalone file with real MP3 decoding, even without a dev server.
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}})
  await page.route('https://www.googletagmanager.com/**',route=>route.fulfill({status:204}))
  page.on('pageerror',console.error)
  page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,200))})
  await page.addInitScript(()=>{
    const start=AudioBufferSourceNode.prototype.start
    window.loops=[]
    window.splashes=[]
    window.songs=[]
    window.gains=[]
    const createGain=AudioContext.prototype.createGain
    AudioContext.prototype.createGain=function(){
      const node=createGain.call(this)
      window.gains.push(node.gain)
      return node
    }
    AudioBufferSourceNode.prototype.start=function(...args){
      start.apply(this,args)
      if(this.loop)window.loops.push(this)
      else if(this.buffer.duration>30)window.songs.push(this)
      else window.splashes.push(this.buffer.duration)
    }
  })
  // Delay the first song to exercise pause/resume during a real HTTP fetch.
  const server=await preview({preview:{host:'127.0.0.1',port:0}})
  try{
    const requests=[]
    const record=request=>{
      if(request.url().endsWith('.mp3'))requests.push(new URL(request.url()).pathname.split('/').pop().split('-')[0])
    }
    page.on('request',record)
    await page.goto(server.resolvedUrls.local[0])
    assert.deepEqual(requests,[])
    await page.evaluate(()=>localStorage.setItem('suptaxi.progress.v1',JSON.stringify({cents:8000,water:2,speaker:true,motor:false})))
    await page.reload()
    await page.locator('#continueGame').tap()
    await page.waitForFunction(()=>loops.length===3 && loops.every(n=>n.context.state==='running'))
    await page.locator('#openSound').tap()
    await page.waitForFunction(()=>loops.length===3)
    assert.deepEqual([...requests].sort(),['Backward','Bump','Chop','Fare','Forward','Purchase','Sea','Sip','Wind'])
    let release
    const gate=new Promise(resolve=>{release=resolve})
    await page.route('**/Molos-*.mp3',async route=>{await gate;await route.continue()})
    const requested=page.waitForRequest('**/Molos-*.mp3')
    const button=page.locator('#playMusic')
    await button.tap()
    await requested
    await button.tap()
    assert.equal(await button.textContent(),'Play')
    await button.tap()
    release()
    await page.waitForFunction(()=>songs.length===1)
    assert.deepEqual(requests.slice(9),['Molos'])
    page.off('request',record)
    console.log('Hosted audio deferred until interaction and speaker playback passed')
  }finally{await server.close()}
  await page.context().setOffline(true)
  await page.goto(pathToFileURL('SUP-Taxi.html').href)
  await page.locator('#newGame').tap()
  const settings=page.locator('#openSound'),play=page.locator('#playMusic')
  const close=page.locator('#sound form button:last-child')
  await settings.tap()
  await page.waitForFunction(()=>loops.length===3 && loops.every(n=>n.context.state==='running'))
  assert(await play.isDisabled())
  assert(await page.locator('#speakerControls').isHidden())
  for(const [width,height] of [[320,568],[568,320],[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    assert(await page.locator('#sound').evaluate(el=>el.scrollHeight<=el.clientHeight &&
      [...el.querySelectorAll('button,input')].every(b=>{
        const r=b.getBoundingClientRect()
        return r.height>=44 && r.width>=44 && r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth
      })),'Sound panel must fit '+width)
    await page.screenshot({path:'sound-'+width+'.png'})
  }
  await page.locator('#mute').tap()
  assert.equal(await page.locator('#mute').textContent(),'Unmute')
  await page.waitForFunction(()=>gains[0].value<.001)
  await page.locator('#mute').tap()
  await page.waitForFunction(()=>gains[0].value>.79)
  await close.tap()
  await page.locator('[data-stroke=right]').tap()
  await page.waitForFunction(()=>splashes.length===1)
  await page.locator('[data-back=left]').tap()
  await page.waitForFunction(()=>splashes.length===2)
  const hits=await page.evaluate(()=>splashes)
  assert.equal(hits.length,2)
  assert(Math.abs(hits[0]-.65)<.03 && Math.abs(hits[1]-.54)<.03,'forward and reverse must use their own clips')
  await page.locator('#drink').tap()
  await page.waitForFunction(()=>splashes.some(seconds=>Math.abs(seconds-1.3)<.03))
  await page.waitForTimeout(1000)
  assert.equal(await page.evaluate(()=>splashes.length),3,'one splash per stroke and one sip')
  await page.locator('#windSelect').selectOption('0')
  await page.waitForFunction(()=>gains[4].value>.84 && gains[5].value<.01 && gains[6].value<.01)
  await page.locator('#windSelect').selectOption('1')
  await page.waitForFunction(()=>gains[4].value<.42 && gains[5].value>.77 && gains[6].value>.72)
  await page.locator('#pause').tap()
  await page.waitForFunction(()=>loops[0].context.state==='suspended')
  await page.locator('#pause').tap()
  await page.waitForFunction(()=>loops[0].context.state==='running')
  assert.equal(await page.evaluate(()=>songs.length),0)
  await page.evaluate(()=>localStorage.setItem('suptaxi.progress.v1',JSON.stringify({cents:8000,water:2,speaker:true,motor:false})))
  await settings.tap()
  await page.locator('#sound input').first().fill('28')
  await page.locator('#mute').tap()
  await page.reload()
  await page.locator('#continueGame').tap()
  const quick=page.locator('#quickPlay')
  const next=page.locator('#nextSong')
  assert(await quick.isVisible() && await next.isVisible())
  for(const [width,height] of [[320,568],[480,320],[568,320],[844,390],[390,844]]){
    await page.setViewportSize({width,height})
    assert(await page.locator('#speakerControls').evaluate(el=>{
      const r=el.getBoundingClientRect()
      return r.width>=88 && r.height>=44 && r.left>=0 && r.right<=innerWidth &&
        [...document.querySelectorAll('.pad,[data-back],#drink,#station')].every(button=>{
          const b=button.getBoundingClientRect()
          return b.left>=r.right || b.right<=r.left || b.top>=r.bottom || b.bottom<=r.top
        })
    }),'Speaker controls overlap at '+width)
  }
  assert.equal(await page.locator('#sound input').first().inputValue(),'28')
  assert.equal(await page.locator('#mute').textContent(),'Unmute')
  await settings.tap()
  await page.locator('#mute').tap()
  assert(await play.isEnabled())
  assert.equal(await page.evaluate(()=>songs.length),0)
  await play.tap()
  // Finish each real decoded track early to exercise the native ended event.
  for(const [i,name] of ['Molos','Sunbeds','Citrus','Drift','Molos'].entries()){
    await page.waitForFunction(n=>songs.length===n,i+1)
    assert.equal(await page.locator('#track').textContent(),name)
    if(i<4)await page.evaluate(()=>songs.at(-1).stop())
  }
  await play.tap()
  assert.equal(await play.textContent(),'Play')
  await play.tap()
  await page.waitForFunction(()=>songs.length===6)
  await page.screenshot({path:'speaker-playing.png'})
  assert(await page.locator('#soundError').isHidden())
  await close.tap()
  const checkIcon=async color=>{
    for(const [width,height] of [[1280,720],[390,844]]){
      await page.setViewportSize({width,height})
      assert.equal(await quick.locator('svg').evaluate(el=>getComputedStyle(el).fill),color)
    }
  }
  await checkIcon('rgb(16, 47, 69)')
  await quick.tap()
  await checkIcon('rgb(255, 255, 255)')
  assert.equal(await play.textContent(),'Play')
  await next.tap()
  await page.waitForFunction(()=>songs.length===7)
  assert.equal(await page.locator('#track').textContent(),'Sunbeds')
  assert(await page.locator('#sound').isHidden())
  await page.evaluate(()=>localStorage.setItem('suptaxi.audio.v1','invalid'))
  await page.reload()
  await page.locator('#continueGame').tap()
  assert.equal(await page.locator('#sound input').first().inputValue(),'55')
  assert.equal(await page.locator('#mute').textContent(),'Mute all')
  console.log('Offline touch audio, stroke entries, pause, speaker ownership and four-track repeat passed')
}finally{await browser.close()}
