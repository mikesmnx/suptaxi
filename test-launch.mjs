import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'

// Serve the build under the production origin without contacting the live
// site or sending any analytics. Simulate a tracking blocker on every load.
async function checkSharing(browser,local){
  const origin='https://suptaxi.summonsense.com'
  const page=await browser.newPage({hasTouch:true,viewport:{width:320,height:568}})
  const external=[],paths=[]
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url())
    if(url.origin!==origin){
      external.push(url.href)
      return route.abort('blockedbyclient')
    }
    paths.push(url.pathname)
    const response=await page.request.get(new URL(url.pathname,local).href)
    await route.fulfill({response})
  })
  const fresh=page.locator('#newGame')
  const container='https://www.googletagmanager.com/gtm.js?id=GTM-KTZ6SVPN'
  await page.goto(origin)
  await fresh.waitFor()
  assert.deepEqual(external,[container])
  assert.deepEqual(await page.evaluate(()=>[dataLayer[0][2].analytics_storage,dataLayer[1].event]),['denied','gtm.js'])
  assert(!paths.includes('/assets/sup-taxi-v1.png'))
  const meta=await page.locator('meta[property]').evaluateAll(nodes=>Object.fromEntries(nodes.map(el=>[el.getAttribute('property'),el.content])))
  assert.equal(meta['og:url'],origin+'/')
  assert.equal(meta['og:type'],'website')
  assert(meta['og:title'] && meta['og:description'] && meta['og:image:alt'])
  assert.equal(meta['og:image'],origin+'/assets/sup-taxi-v1.png')
  assert(await page.locator('meta[name=description]').getAttribute('content'))
  assert.deepEqual(await page.evaluate(async url=>{
    const icon=new Image(),card=new Image()
    icon.src=document.querySelector('link[rel=icon]').href
    card.src=url
    await Promise.all([icon.decode(),card.decode()])
    return [icon.src,card.naturalWidth,card.naturalHeight]
  },meta['og:image']),[origin+'/assets/paddle-v1.svg',1200,630])
  assert(await page.locator('#loadState button').evaluate(button=>button.hidden))
  await fresh.tap()
  await page.locator('#reset').tap()
  await fresh.waitFor()
  assert.deepEqual(external,[container])
  await page.addInitScript(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}))
  await page.reload()
  await fresh.waitFor()
  assert.deepEqual(external,[container])
  await page.close()
  const offline=readFileSync('SUP-Taxi.html','utf8')
  assert(offline.includes('href="data:image/svg+xml;base64,'))
  assert(!offline.includes('googletagmanager.com'))
  console.log('Share metadata, preview, icon, consent, blocked analytics and offline exclusions passed')
}

const server=await preview({preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  await checkSharing(browser,server.resolvedUrls.local[0])
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:2})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const fresh=page.locator('#newGame'),resume=page.locator('#continueGame')
  const credit=page.locator('.credit')
  const sound=page.locator('#menuSound'),graphics=page.locator('#menuGraphics')
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('suptaxi.progress.v1')))
  const buffer=()=>page.locator('canvas').evaluate(canvas=>canvas.width)
  const reload=async()=>{
    await page.reload()
    await fresh.waitFor()
  }
  // Simulate a missing bundle and retry the failed navigation with a real touch.
  await page.route('**/assets/index-*.js',route=>route.abort(),{times:1})
  await page.goto(server.resolvedUrls.local[0])
  assert(await page.locator('#launch h1').isVisible())
  assert(await credit.isVisible())
  assert.equal(await credit.textContent(),'© OpenStreetMap contributors')
  assert.equal(await credit.getAttribute('href'),'https://www.openstreetmap.org/copyright')
  await page.getByText('Retry',{exact:true}).tap()
  await fresh.waitFor()
  assert.equal(await page.evaluate(()=>typeof window.dataLayer),'undefined')
  assert(await resume.isDisabled())
  assert.equal(await saved(),null)
  assert(await page.locator('#telemetry').isHidden())
  await page.keyboard.press('p')
  await page.keyboard.press('w')
  assert(await page.locator('#pausePanel').isHidden())
  const artwork=()=>page.evaluate(async()=>{
    const image=new Image()
    image.src=getComputedStyle(document.body).backgroundImage.match(/url\("([^"]+)"\)/)[1]
    await image.decode()
    return new URL(image.src).pathname
  })
  assert.equal(await artwork(),'/coast-portrait.avif')
  const high=await buffer()
  await page.setViewportSize({width:844,height:390})
  assert.equal(await artwork(),'/coast.avif')
  assert(await page.locator('canvas').isHidden())
  await graphics.tap()
  assert.equal(await artwork(),'/coast-low.avif')
  await page.setViewportSize({width:390,height:844})
  assert.equal(await artwork(),'/coast-portrait-low.avif')
  await page.waitForFunction(()=>document.querySelector('canvas').width===innerWidth)
  const low=await buffer()
  assert(high>low)
  await reload()
  assert.equal(await buffer(),low)
  assert.match(await graphics.textContent(),/Low/)
  await sound.tap()
  await reload()
  assert.match(await sound.textContent(),/Off/)
  assert.equal(await buffer(),low)
  await fresh.tap()
  assert.equal(await buffer(),low)
  assert(await page.locator('canvas').isVisible())
  assert(await credit.isHidden())
  await page.locator('#minimap').tap()
  assert(await credit.isHidden())
  await page.locator('#minimap').tap()
  assert.equal(await page.locator('#quality').inputValue(),'light')
  assert.equal(await page.locator('#mute').textContent(),'Unmute')
  assert.equal((await saved()).cents,1000)

  const save={cents:8315,completed:3,water:5,license:true,cooler:true,motor:true,speaker:true}
  await page.evaluate(data=>{
    localStorage.setItem('suptaxi.progress.v1',JSON.stringify(data))
    localStorage.setItem('suptaxi.audio.v1',JSON.stringify({muted:true,levels:[23,42,71]}))
  },save)
  await reload()
  assert(await resume.isEnabled())
  for(const [width,height] of [[320,568],[480,320],[568,320],[844,390],[1280,720],[390,844]]){
    await page.setViewportSize({width,height})
    assert(await credit.evaluate(link=>{
      const r=link.getBoundingClientRect(),panel=document.querySelector('#launchPanel').getBoundingClientRect()
      return r.height>=44 && innerWidth-r.right>=0 && innerWidth-r.right<=20 &&
        innerHeight-r.bottom>=0 && innerHeight-r.bottom<=16 && (r.left>=panel.right || r.top>=panel.bottom) &&
        link.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }),'Splash credit placement at '+width)
    assert(await page.locator('#launchActions button').evaluateAll(buttons=>buttons.length===4 && buttons.every(button=>{
      const r=button.getBoundingClientRect()
      return r.width>=44 && r.height>=44 && r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight &&
        button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    })),'Menu touch targets at '+width)
  }
  assert.deepEqual(await saved(),save)
  await resume.tap()
  assert(await credit.isHidden())
  assert.equal(await page.locator('#balance').textContent(),'€83.15')
  assert(await page.locator('#speakerControls').isVisible())
  await page.waitForFunction(()=>document.querySelector('#bottles').textContent==='5')
  await page.locator('#openControls').tap()
  assert.match(await page.locator('#rideStats').textContent(),/^3 trips/)
  await page.keyboard.press('Escape')
  await page.locator('#reset').tap()
  await resume.waitFor()
  assert(await credit.isVisible())
  assert.match(await page.locator('#saveStatus').textContent(),/€83\.15 · 3 trips/)
  assert.deepEqual(await saved(),save)
  await resume.tap()
  assert.equal(await page.locator('#balance').textContent(),'€83.15')
  await page.locator('#reset').tap()
  await graphics.tap()
  await sound.tap()
  await fresh.tap()
  assert(await page.locator('#launch').isHidden())
  assert.equal(await page.locator('#balance').textContent(),'€10.00')
  assert(await page.locator('#speakerControls').isHidden())
  assert.equal(await buffer(),high)
  assert.deepEqual(await saved(),{cents:1000,completed:0,water:2,license:false,cooler:false,motor:false,speaker:false})
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('suptaxi.audio.v1'))),{muted:false,levels:[23,42,71]})
  await page.evaluate(()=>localStorage.setItem('suptaxi.progress.v1','{'))
  await reload()
  assert(await resume.isDisabled())
  assert.match(await page.locator('#saveStatus').textContent(),/Unreadable/)
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}}))
  await reload()
  assert(await resume.isDisabled())
  await fresh.tap()
  assert.equal(await page.locator('#saveWarning').textContent(),'Session only')
  await page.locator('#reset').tap()
  await resume.tap()
  assert.equal(await page.locator('#balance').textContent(),'€10.00')
  assert.deepEqual(errors,[])
  console.log('Launch retry, touch layouts, save choices, audio preferences and graphics passed')
}finally{await browser.close();server.httpServer.close()}
