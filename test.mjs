import {chromium} from 'playwright-core'
import {preview,createServer} from 'vite'
import {Box3,Triangle,Vector3} from 'three'
import assert from 'node:assert/strict'
// Intersect the actual deck triangles with a 2.5 m boarding gap and a
// 10 m run of unobstructed water beyond the front edge of each landing.
const vite=await createServer({optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom'})
try{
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
  const start=await shot('board')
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
}finally{await browser.close();server.httpServer.close()}
