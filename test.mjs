import {chromium} from 'playwright-core'
import {preview,createServer} from 'vite'
import {Box3,Triangle,Vector3,Group} from 'three'
import assert from 'node:assert/strict'
// Intersect the actual deck triangles with a 2.5 m boarding gap and a
// 10 m run of unobstructed water beyond the front edge of each landing.
const vite=await createServer({optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom'})
try{
  const {Paddleboard,blocked,cycle}=await vite.ssrLoadModule('/src/paddling.ts')
  const {Trip}=await vite.ssrLoadModule('/src/trip.ts')
  const trip=new Trip(),taxi=new Paddleboard()
  assert(!trip.board(taxi))
  taxi.press('KeyW','both')
  taxi.advance(4)
  assert(trip.distance(taxi)<3.25)
  for(const speed of [.51,-.51]){
    taxi.speed=speed
    assert.equal(trip.status(taxi),'slow')
    assert(!trip.board(taxi))
  }
  taxi.speed=.5
  assert(trip.board(taxi))
  assert(!trip.board(taxi))
  assert(trip.distance(taxi)>180)
  const westBerth={x:trip.target.x,z:trip.target.z+2.4}
  assert(!blocked(westBerth.x,westBerth.z))
  for(let n=1;n<=2;n++){
    assert(!trip.dropOff(taxi),'east pier must not pay')
    Object.assign(taxi,westBerth)
    for(const speed of [-.51,.51]){
      taxi.speed=speed
      assert.equal(trip.status(taxi),'slow')
      assert(!trip.dropOff(taxi))
    }
    taxi.speed=0
    assert(!trip.board(taxi),'pickup action cannot complete a fare')
    assert(trip.dropOff(taxi))
    assert(!trip.onboard)
    for(let i=0;i<240;i++)assert(!trip.dropOff(taxi))
    assert(!trip.board(taxi),'no pickup at west pier')
    assert.equal(trip.earnings,24*n)
    if(n===1){
      Object.assign(taxi,{x:trip.target.x,z:trip.target.z+2.4})
      assert(trip.board(taxi))
    }
  }
  console.log('Two fares, wrong pier, arrival speed and lingering checks passed')
  const {rig,floatBoard}=await vite.ssrLoadModule('/src/stroke.ts')
  const group=new Group(),blade=new Vector3(),pose=rig(group)
  function contacts(board,count=3){
    const hits=[]
    let touching=false
    for(let i=0;i<Math.round(count*cycle*120);i++){
      board.advance(1/120)
      floatBoard(group,board,i/120)
      pose(board,i/120,blade)
      if(blade.z>0){
        const across=(blade.x-board.x)*Math.cos(board.heading)+(blade.y-board.z)*Math.sin(board.heading)
        assert(Math.abs(across)>.5 && Math.abs(across)<.82,'blade must track just outside the rail')
        if(!touching)hits.push(across<0?'left':'right')
      }
      touching=blade.z>0
    }
    return hits
  }
  const input=new Paddleboard()
  input.press('1','left')
  input.release('1')
  input.press('2','right')
  input.release('2')
  assert.deepEqual(contacts(input),['left','right'])
  input.reset()
  input.press('1','right')
  assert.deepEqual(contacts(input),['right','right','right'])
  input.reset()
  input.press('1','left')
  input.press('2','right')
  assert.deepEqual(contacts(input,7),['left','left','left','right','right','right','left'])
  assert.equal(input.turn,0)
  input.reset()
  input.press('KeyW','both')
  assert.deepEqual(contacts(input,7),['left','left','left','right','right','right','left'])
  assert.equal(input.turn,0)
  input.release('KeyW')
  assert.deepEqual(contacts(input,1),[])
  input.reset()
  input.press('1','left')
  input.press('2','right')
  input.release('1')
  input.release('2')
  assert.deepEqual(contacts(input),['left'])
  assert.equal(input.turn,0)
  console.log('Rendered blade sides match taps, holds and straight strokes')
  const run=(fps,sides)=>{
    const board=new Paddleboard()
    board.heading=Math.PI
    for(const side of sides){
      board.press(side,side)
      board.release(side)
      for(let i=0;i<fps*0.8;i++)board.advance(1/fps)
    }
    return board
  }
  for(const side of ['left','right']){
    function turnAfter(duration){
      const board=new Paddleboard()
      const initial=board.heading
      board.press('key',side)
      board.advance(duration)
      board.release('key')
      board.advance(3) // allow the residual turn to settle
      return board.heading-initial
    }
    const tap=turnAfter(.1)
    assert(Math.abs(tap)>.30 && Math.abs(tap)<.32)
    for(const n of [1,2,3,6]){
      const held=turnAfter((n-1)*cycle+.35)
      assert(Math.abs(held-tap*n/3.6)<.0001,side+' hold for '+n+' strokes')
    }
  }
  for(const side of ['left','right']){
    input.reset()
    input.backstroke(side)
    assert.deepEqual(contacts(input),[side])
    assert(input.speed<0 && input.z>0)
    input.reset()
    input.press('key',side)
    input.reverseHeld('key')
    assert.deepEqual(contacts(input),[side])
    assert(input.speed<0 && input.z>0)
  }
  console.log('Tap, sustained steering, three-per-side rhythm and single backstrokes passed')
  const alternating=Array(6).fill(['left','right']).flat()
  const slow=run(30,alternating),fast=run(120,alternating)
  assert(Math.hypot(slow.x-fast.x,slow.z-fast.z)<.001)
  assert(slow.z>12 && Math.abs(slow.x)<slow.z*.18)
  assert(run(60,Array(4).fill('left')).heading>Math.PI+.9)
  assert(run(60,Array(4).fill('right')).heading<Math.PI-.9)
  const speed=slow.speed
  slow.advance(1)
  assert(slow.speed>0 && slow.speed<speed)
  slow.advance(10)
  assert.equal(slow.speed,0)
  for(const [x,z,limit] of [[1,0,-7],[-50,0,-79],[6,-18,-28]]){
    const board=new Paddleboard()
    Object.assign(board,{x,z,heading:0})
    board.press('a','left')
    board.press('d','right')
    board.advance(40)
    assert(board.contact && board.z>limit && board.z<z && !blocked(board.x,board.z),JSON.stringify(board))
  }
  console.log('Stroke, coasting, 30/120 Hz and collision checks passed')
  const {walkways}=await vite.ssrLoadModule('/src/models.ts')
  const {landings}=await vite.ssrLoadModule('/src/route.ts')
  assert.equal(landings.length,2)
  const {hard,smooth}=walkways()
  for(const {x,z} of landings){
    const approach=new Box3(new Vector3(x-1.25,0,z+2.25),new Vector3(x+1.25,3,z+12.25))
    const gap=new Box3(new Vector3(x-1.25,1.28,z+1.8),new Vector3(x+1.25,3,z+2.25))
    const tri=new Triangle()
    function check(v,a,b,c){
      tri.a.fromArray(v,a*6)
      tri.b.fromArray(v,b*6)
      tri.c.fromArray(v,c*6)
      assert(!approach.intersectsTriangle(tri) && !gap.intersectsTriangle(tri),'blocked landing at '+x)
    }
    for(let i=0;i<hard.length/6;i+=3)check(hard,i,i+1,i+2)
    const indices=smooth.indices
    for(let i=0;i<indices.length;i+=3)check(smooth.vertices,indices[i],indices[i+1],indices[i+2])
  }
  console.log('Both platform approaches clear')
}finally{await vite.close()}
const server=await preview({preview:{host:'127.0.0.1',port:4188}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForTimeout(1000)
  assert.deepEqual(errors,[])
  const shot=async name=>page.screenshot({path:name+'.png'})
  assert.equal(await page.locator('#balance').textContent(),'€0.00')
  const start=await shot('board')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>1.7)
  await page.mouse.move(400,200)
  await page.mouse.down()
  await page.mouse.move(490,240,{steps:3})
  await page.mouse.up()
  await page.getByText('Pier',{exact:true}).click()
  await page.getByText('Board',{exact:true}).click()
  assert(parseFloat(await page.locator('output').textContent())>0)
  await page.keyboard.up('w')
  await page.locator('#reset').click()
  await page.keyboard.press('e')
  assert.match(await page.locator('#goal').textContent(),/Pick up/)
  await page.keyboard.down('w')
  await page.waitForSelector('#pickup:enabled',{state:'visible',timeout:30000})
  await page.keyboard.up('w')
  await shot('boarding')
  await page.keyboard.press('e')
  await page.waitForFunction(()=>document.querySelector('#goal').textContent.includes('West pier'))
  await page.waitForTimeout(900)
  await shot('onboard')
  await page.locator('#reset').click()
  await page.keyboard.press('a')
  await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>0)
  await page.locator('#reset').click()
  await page.getByText('Pause').click()
  await page.mouse.move(0,0)
  const frozen=await shot('frozen')
  assert(frozen.equals(await shot('still')))
  // Compare the central scene without focus styles on the controls.
  const scene=()=>page.screenshot({clip:{x:240,y:100,width:480,height:330}})
  const boardView=await scene()
  await page.getByText('Pier',{exact:true}).click()
  assert(!boardView.equals(await scene()))
  await page.getByText('Board',{exact:true}).click()
  await page.mouse.move(0,0)
  assert(boardView.equals(await scene()),'Board preset should restore the paused view')
  await page.getByText('Route',{exact:true}).click()
  assert(await page.locator('#route').isVisible())
  assert.equal(await page.locator('#route polyline').count(),8)
  await shot('molos-route')
  await page.getByText('Board',{exact:true}).click()
  assert(await page.locator('#route').isHidden())
  await page.getByText('Resume').click()
  await page.getByText('Pier',{exact:true}).click()
  assert(!start.equals(await shot('pier')))
  await page.getByText('Shore',{exact:true}).click()
  assert(!start.equals(await shot('shore')))
  await page.getByText('Overhead').click()
  await page.mouse.move(0,0)
  const overhead=await shot('overhead')
  // Sample the rendered mesh independently of the SVG pins and route line.
  const samples=await page.evaluate(async png=>{
    const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+png)).blob())
    const ctx=new OffscreenCanvas(960,540).getContext('2d')
    ctx.drawImage(bitmap,0,0)
    return [[280,335],[324,335],[390,194],[450,194],[367,324],[502,176]].map(([x,y])=>{
      const [r,,b]=ctx.getImageData(x,y,1,1).data
      return r>b
    })
  },overhead.toString('base64'))
  assert.deepEqual(samples,[true,false,true,false,true,true],'harbour bend, seawall and both decks')
  await page.getByText('Board',{exact:true}).click()
  await page.mouse.move(400,200);await page.mouse.down()
  await page.mouse.move(500,250,{steps:4});await page.mouse.up()
  await page.mouse.wheel(0,200)
  await page.setViewportSize({width:390,height:844})
  await page.getByText('Board',{exact:true}).click()
  await shot('portrait')
  await page.getByText('Route',{exact:true}).click()
  await shot('route-portrait')
  await page.setViewportSize({width:1600,height:900})
  await page.context().setOffline(true)
  await page.goto(new URL('./SUP-Taxi.html',import.meta.url).href)
  await page.getByText('Pause').click()
  await shot('Molos-Stage-2')
  await page.getByText('Overhead').click()
  assert(await page.getByText('198 m').isVisible())
  assert(await page.getByText('Resume').isVisible())
  assert.deepEqual(errors,[])
  console.log('Scene and camera checks passed')
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  phone.setDefaultTimeout(9000)
  phone.on('pageerror',e=>errors.push(e.message))
  await phone.goto(server.resolvedUrls.local[0])
  const session=await phone.context().newCDPSession(phone)
  for(const [width,height] of [[390,844],[844,390]]){
    await phone.setViewportSize({width,height})
    const left=phone.locator('[data-stroke=left]'),right=phone.locator('[data-stroke=right]')
    await phone.evaluate(()=>{
      window.monitor?.disconnect()
      window.hits=[]
      const canvas=document.querySelector('canvas')
      window.monitor=new MutationObserver(()=>{
        if(canvas.dataset.blade!=='dry')window.hits.push(canvas.dataset.blade)
      })
      window.monitor.observe(canvas,{attributes:true,attributeFilter:['data-blade']})
    })
    await left.tap()
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>0)
    await phone.locator('#reset').tap()
    assert.deepEqual(await phone.evaluate(()=>window.hits),['left'])
    await right.tap()
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>0)
    await phone.locator('#reset').tap()
    assert.deepEqual(await phone.evaluate(()=>window.hits),['left','right'])
    const touchPoints=await phone.locator('.pad').evaluateAll(pads=>pads.map((p,id)=>{
      const r=p.getBoundingClientRect()
      return {id,x:r.x+r.width/2,y:r.y+r.height/2}
    }))
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints})
    await phone.waitForFunction(()=>document.querySelectorAll('.held').length===2 &&
      parseFloat(document.querySelector('output').textContent)>1.7)
    await phone.waitForFunction(()=>window.hits.length>=6)
    assert.deepEqual(await phone.evaluate(()=>window.hits.slice(2,6)),['left','left','left','right'])
    await phone.screenshot({path:'paddling-'+width+'.png'})
    await phone.waitForSelector('#pickup:enabled',{state:'visible',timeout:20000})
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await phone.waitForFunction(()=>!document.querySelector('.held'))
    await phone.locator('#pickup').tap()
    await phone.waitForFunction(()=>document.querySelector('#goal').textContent.includes('West pier'))
    await phone.locator('#pause').tap()
    assert(await left.isDisabled())
    const pausedFrame=await phone.screenshot()
    assert(pausedFrame.equals(await phone.screenshot()))
    await phone.getByRole('button',{name:'Pier',exact:true}).tap()
    await phone.getByRole('button',{name:'Board',exact:true}).tap()
    await phone.locator('#pause').tap()
    await phone.locator('#reset').tap()
    assert.equal(await phone.locator('output').textContent(),'0.0 m/s')
    await phone.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Pick up'))
    await phone.evaluate(()=>{window.hits=[]})
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touchPoints[0]]})
    await phone.waitForFunction(()=>window.hits.length>=2)
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    assert.deepEqual(await phone.evaluate(()=>window.hits.slice(0,2)),['left','left'])
    await phone.locator('#reset').tap()
    await phone.evaluate(()=>{window.hits=[]})
    await phone.locator('[data-back=right]').tap()
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)<0)
    await phone.locator('#reset').tap()
    await phone.keyboard.down('s')
    await phone.keyboard.down('a')
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)<-1)
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>-.55)
    await phone.keyboard.up('a')
    await phone.keyboard.up('s')
    assert.deepEqual(await phone.evaluate(()=>window.hits),['right','left'])
    await phone.locator('#reset').tap()
  }
  assert.deepEqual(errors,[])
  console.log('Portrait and landscape touch checks passed')
}finally{await browser.close();server.httpServer.close()}
