// Run with node profile.mjs [checkout] [--idle]. Keep instrumentation out of the game.
import {createServer} from 'vite'
import {chromium} from 'playwright-core'

const probe=`
  // Three resets renderer.info before each camera, including the shadow pass
  // in the first camera's counts. Sample it before mirror drawing starts.
  const counts=()=>[renderer.info.render.calls,renderer.info.render.triangles]
  let shadow,reflection,reads=0
  const renderShadows=renderer.shadowMap.render
  renderer.shadowMap.render=function(...args){
    renderShadows.apply(this,args)
    if(renderer.getRenderTarget()===mirror)shadow=counts()
  }
  scene.onAfterRender=(_,__,cam)=>{
    if(cam===reflected)reflection=counts().map((n,i)=>n-shadow[i])
  }
  for(const el of [mapButton,weather,drink,rateLabel.parentElement]){
    const rect=el.getBoundingClientRect.bind(el)
    el.getBoundingClientRect=()=>{reads++;return rect()}
  }
  window.profileRoute=async idle=>{
    const gl=renderer.getContext()
    const bay={x:15,z:69,name:'Open water'},cafe={x:48,z:seawall(48)+9,name:'Cafe'}
    const locations=[...landings,yacht,{...station,name:'Station'},bay,cafe]
    const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const samples=[]
    // A changed board transform alone rules out reusing the whole shadow map.
    const boardMesh=sup.children[0]
    const lastBoard=new T.Matrix4()
    let boardChanged=false
    boardMesh.onBeforeShadow=()=>{
      boardChanged=!boardMesh.matrixWorld.equals(lastBoard)
      lastBoard.copy(boardMesh.matrixWorld)
    }
    for(const wind of [0,1])for(const point of locations){
      // Move the same distance at both quality settings, independent of GPU speed.
      const startZ=point.z+(point===yacht?8:point===bay || point===cafe?0:9)
      const draw=t=>{
        const motion=idle?0:t
        Object.assign(player,{x:point.x+.55*Math.sin(motion),z:startZ-motion*.55,speed:idle?0:1.75,travelView:1,heading:0})
        followHeading=0
        yaw=.52+(point===bay?Math.PI:0)+.33*Math.sin(motion)
        pitch=.177
        // Sample the steady part of each automatic wind condition.
        time=(wind?30:90)+t
        boardChanged=false
        frame(previous+1000/60)
      }
      for(let i=0;i<8;i++){await raf();draw(0)}
      reads=0
      let prev=await raf()
      for(let i=0;i<30;i++){
        draw(idle?(i+1)/60:i*1.6/30)
        const main=counts()
        const now=await raf()
        samples.push({location:point.name,wind,ms:now-prev,shadow,reflection,main,reads,boardChanged})
        prev=now
        reads=0
      }
    }
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    return {gpu:debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),alpha:gl.getContextAttributes().alpha,size:[canvas.width,canvas.height],samples}
  }
`

const server=await createServer({
  root:process.argv.slice(2).find(arg=>arg!=='--idle')??'.',server:{host:'127.0.0.1',port:0,hmr:false,watch:null},
  optimizeDeps:{entries:['index.html']},
  plugins:[{name:'profile',transform(code,id){
    if(id.endsWith('/src/main.ts'))return code.replace('requestAnimationFrame(frame)','')+probe
    if(id.endsWith('/src/riders.ts'))return code.replace('Math.random()', '.4')
  }}]
})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  await server.listen()
  for(const mobile of [false,true])for(const low of [false,true]){
    const page=await browser.newPage({
      viewport:mobile?{width:390,height:844}:{width:1280,height:720},
      isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1
    })
    page.on('pageerror',err=>{throw err})
    if(low)await page.addInitScript(()=>localStorage.setItem('suptaxi.graphics.v1','light'))
    await page.route('https://www.googletagmanager.com/**',route=>route.fulfill({status:204}))
    await page.goto(server.resolvedUrls.local[0])
    await page.locator('#newGame').click()
    const cdp=await page.context().newCDPSession(page)
    await cdp.send('Performance.enable')
    const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
    const start=await metrics()
    const idle=process.argv.includes('--idle')
    const {gpu,alpha,size,samples}=await page.evaluate(idle=>window.profileRoute(idle),idle)
    const end=await metrics()
    const mean=fn=>+(samples.reduce((sum,s)=>sum+fn(s),0)/samples.length).toFixed(2)
    const passes=Object.fromEntries(['shadow','reflection','main'].map(pass=>[pass,[0,1].map(i=>mean(s=>s[pass][i]))]))
    const updates=samples.filter(s=>s.shadow[0]>0).length
    console.log(JSON.stringify({mobile,low,idle,gpu,alpha,size,frames:samples.length,ms:mean(s=>s.ms),...passes,
      updates,updatesPerSecond:+(1000*updates/samples.reduce((sum,s)=>sum+s.ms,0)).toFixed(2),
      boardChanges:samples.filter(s=>s.boardChanged).length,
      reads:mean(s=>s.reads),layouts:end.LayoutCount-start.LayoutCount,styles:end.RecalcStyleCount-start.RecalcStyleCount}))
    await page.close()
  }
}finally{await browser.close();await server.close()}
