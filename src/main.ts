import { AutoClock, autoPilot, stationPilot, stopAtStation } from './auto'
import { createStation } from './station'
import { Dispatch } from './dispatch'
import { Trip, berths } from './trip'
import { updateBerth } from './berth'
import { atStation, bindShop, Shop } from './shop'
import { launchMenu } from './launch'
import { saveProgress, snapshot } from './progress'
import { boardEquipment } from './equipment'
import { minimap } from './minimap'
import { riders, riderQueue } from './riders'
import { Docking, passengerRig } from './passenger'
import { floatBoard, rig } from './stroke'
import { boardSpray } from './spray'
import { Paddleboard, startHeading } from './paddling'
import { bindStrokes } from './controls'
import { yacht, bearing, drawRoute, mapCenter, mapScale, scenePoint, segments, landings, station, stationDistance, seawall } from './route'
import * as T from 'three'
import { motorYacht, trilogy, harbour, timberDecks, breakwaters, board, coast, scenery, walkways, promenade, horizon, sailboat } from './models'
import ocean from './ocean.frag?raw'
import { windAt, wavesAt, swell, previewWind, fareWind } from './sea'
import { bindAudio } from './audio'
import { breeze, surface } from './surface'
import { waterfrontLife } from './activity'

let launching=true
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
  throw Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment)].join('\n'))
}
// Keep one plane in both passes so Three can reuse the same shader programs.
// In the main view it sits below even the deepest trough and submerged motor.
const waterClip=new T.Plane(new T.Vector3(0,1,0),1)
renderer.clippingPlanes=[waterClip]
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
const scene=new T.Scene()
scene.fog=new T.Fog(0xb6a1bf,68,355)
const land=surface(coast(),'land'),sup=surface(board(),'crew')
const trip=new Trip()
const mapButton=document.querySelector<HTMLButtonElement>('#minimap')!
const updateMap=minimap(mapButton)
let pilot:ReturnType<typeof autoPilot>|undefined
const playback=new AutoClock()
// Build each figure once and move the same rig from seat to walkway.
const roster=riders.map(rider=>passengerRig(rider))
for(const person of roster){
  person.root.visible=false
  scene.add(person.root)
}
const drawRider=riderQueue()
function nextPassenger(){
  const busy=new Set(roster.filter(p=>p.root.visible).map(p=>p.rider))
  const next=drawRider(busy)
  const person=roster.find(p=>p.rider===next)!
  person.root.visible=true
  return person
}
const passengers=berths.map(()=>nextPassenger())
const walkers=berths.map(():ReturnType<typeof passengerRig>|null=>null)
const walkingTime=berths.map(()=>0)
let docking:Docking|null=null
const pose=rig(sup)
const dispatch=new Dispatch()
const animateStation=createStation(scene,dispatch)
const blade=new T.Vector3()
let followHeading=startHeading
const sunlight=new T.Vector3(-.945,.162,-.305).normalize()
const sun=new T.DirectionalLight(0xffd697,3.25)
sun.target.position.set(1,0,-6)
sun.position.copy(sun.target.position).addScaledVector(sunlight,26)
// Diffuse light bouncing back from the sky keeps the shaded facades legible.
const bounce=new T.DirectionalLight(0xffe0c3,1.34)
bounce.position.set(-.37,.68,1)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-13,right:13,bottom:-7,top:7,near:.1,far:56})
sun.shadow.camera.updateProjectionMatrix()
const quality=document.querySelector<HTMLSelectElement>('#quality')!
const qualityKey='suptaxi.graphics.v1'
try{
  if(localStorage.getItem(qualityKey)==='light')quality.value='light'
}catch{ /* Full graphics remain available without browser storage. */ }
sun.shadow.normalBias=.009
sun.shadow.bias=-.0002
const backdrop=new T.Group()
const spray=boardSpray()
backdrop.add(spray.drops)
const animateWaterfront=waterfrontLife(backdrop)
const distant=surface(horizon(),'terrain')
const boats=[[-55,-29],[-72,-26],[-93,-44]].map(([x,z],i)=>{
  const mesh=surface(sailboat(),'land')
  mesh.scale.setScalar(.78+i*.06)
  return {mesh,x,z}
})
const cruiser=surface(motorYacht(),'land')
cruiser.position.set(yacht.x,0,yacht.z)
scene.add(cruiser)
const towers=surface(trilogy(),'tower')
backdrop.add(towers,distant,surface(harbour(),'land'),...boats.map(b=>b.mesh),...scenery().map(mesh=>surface(mesh,'land')))
scene.add(surface(promenade(),'land'),surface(timberDecks(),'deck'),surface(breakwaters(),'land'))
scene.add(surface(walkways(),'deck'),backdrop,land,sup,bounce,sun,sun.target,new T.HemisphereLight(0xfff4ff,0x939be4,1.94))
const camera=new T.PerspectiveCamera(53.13,1,.04,740)
const reflected=camera.clone()
const mirror=new T.WebGLRenderTarget(1,1)
mirror.texture.colorSpace=T.SRGBColorSpace
const shadows=segments.map(({a,b})=>new T.Vector4(a.x,a.z,b.x,b.z))
shadows.push(new T.Vector4(yacht.x,yacht.z-21,yacht.x,yacht.z-2))
shadows.push(new T.Vector4(station.x-2,station.z,station.x+2,station.z))
const player=new Paddleboard()
const enableStrokes=bindStrokes(player)
const speed=document.querySelector('output')!
const uniforms={
  wind:{value:windAt(0)},swells:{value:wavesAt(0)},
  clipRange:{value:new T.Vector2(camera.near,camera.far)},
  sun:{value:sunlight},blade:{value:blade},speed:{value:0},
  boardPosition:{value:new T.Vector2()},
  worldToBoard:{value:new T.Matrix4()},
  pressure:{value:spray.pressure},
  berth:{value:new T.Vector4()},
  heading:{value:startHeading},landings:{value:landings.map(p=>new T.Vector2(p.x,p.z))},
  decks:{value:shadows},
  wall:{value:new T.Vector4(seawall(-190),seawall(-40),seawall(177),seawall(260))},
  eye:{value:camera.position},basis:{value:new T.Matrix3()},time:{value:0},
  reflection:{value:mirror.texture},size:{value:new T.Vector2()}
}
const sea=new T.Mesh(new T.PlaneGeometry(2,2),new T.RawShaderMaterial({
  uniforms,defines:{DECK_COUNT:shadows.length,LANDING_COUNT:landings.length},glslVersion:T.GLSL3,
  vertexShader:'in vec3 position; void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:ocean
}))
sea.frustumCulled=false
sea.renderOrder=-1
scene.add(sea)
const route=document.querySelector<HTMLElement>('#route')!
const routeMap=route.querySelector('svg')!
const survey=new T.OrthographicCamera(-1,1,1,-1,.1,1000)
const center=scenePoint(mapCenter)
survey.position.set(center.x,500,center.z)
survey.up.set(Math.sin(bearing),0,-Math.cos(bearing))
survey.lookAt(center.x,0,center.z)
const fog=scene.fog
const bay=new T.Color(0x137f98)
let view=0,dirty=true
function resize(){
  const scaleMap=mapScale(innerWidth,innerHeight)
  survey.right=innerWidth/(2*scaleMap)
  survey.left=-survey.right
  survey.top=innerHeight/(2*scaleMap)
  survey.bottom=-survey.top
  survey.updateProjectionMatrix()
  if(view===2||view===3)drawRoute(routeMap,view===2,player,trip.origin,trip.destination)
  dirty=true
  const light=quality.value==='light'
  const shadowSize=light?768:1536
  if(sun.shadow.mapSize.x!==shadowSize){
    sun.shadow.map?.dispose()
    sun.shadow.map=null
    sun.shadow.mapSize.setScalar(shadowSize)
  }
  const scale=Math.min(devicePixelRatio,light?1:Infinity,1600/innerWidth,1080/innerHeight)
  renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false)
  renderer.getDrawingBufferSize(uniforms.size.value)
  const reflectionScale=light?.5:.75
  mirror.setSize(Math.max(1,Math.round(canvas.width*reflectionScale)),Math.max(1,Math.round(canvas.height*reflectionScale)))
  camera.aspect=canvas.width/canvas.height
  camera.updateProjectionMatrix()
  reflected.copy(camera)
}
resize()
window.addEventListener('resize',resize)
quality.onchange=()=>{
  resize()
  try{localStorage.setItem(qualityKey,quality.value)}catch{ /* Session only. */ }
}
const buttons=document.querySelectorAll<HTMLButtonElement>('nav button')
const views=[[.52,.177,5.82],[1.37,.19,11]]
let [yaw,pitch,radius]=views[0],time=0,paused=false
const weather=document.querySelector<HTMLElement>('#weather')!
const windSelect=weather.querySelector<HTMLSelectElement>('#windSelect')!
const windMode=weather.querySelector<HTMLElement>('#windMode')!
const liveWind=weather.querySelector<HTMLElement>('#liveWind')!
function chooseWind(mode='auto'){
  windSelect.value=mode
  windMode.textContent=mode==='auto'?'Auto':'Manual'
  previewWind(mode==='auto'?undefined:Number(mode),time,paused)
  if(mode!=='auto'){
    trip.updateWind(undefined)
    if(trip.onboard)updateAuto()
  }
  dirty=true
}
windSelect.onchange=()=>chooseWind(windSelect.value)
const coastViews=document.querySelectorAll<HTMLButtonElement>('#coastViews button')
const coastline=[
  {x:-183,z:-32,orbit:[.94,.4,125]},
  {x:83,z:-48,orbit:[1.49,.57,205]},
  {x:310,z:-61,y:34,orbit:[-.54,.30,180]},
  {x:355,z:-107,y:40,orbit:[-.32,.096,167]},
  {x:-32,z:-117,y:9,orbit:[.31,.45,62]}
]
let coastView=1
coastViews.forEach((button,i)=>button.onclick=()=>{
  coastView=i
  coastViews.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)))
  preset(4)
})
function preset(i:number){
  view=i
  // Use a wider shadow frustum for the aerial camera only.
  const aerial=i===4
  fog.far=aerial?(coastView===1?650:450):355
  const w=aerial?142:13,h=aerial?88:7
  Object.assign(sun.shadow.camera,{left:-w,right:w,bottom:-h,top:h,far:aerial?570:56})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=aerial?.09:.009
  enableStrokes(!launching&&i<2&&!paused&&!docking&&!pilot)
  document.body.classList.toggle("shore",i===4)
  route.hidden=i<2||i===4
  route.classList.toggle('overlay',i===2)
  if(i<2){ [yaw,pitch,radius]=views[i] }
  else if(i===4){ [yaw,pitch,radius]=coastline[coastView].orbit }
  else drawRoute(routeMap,i===2,player,trip.origin,trip.destination)
  buttons.forEach((b,k)=>{if(k<5)b.setAttribute('aria-pressed',String(i===k))})
}
const pausePanel=document.querySelector<HTMLElement>('#pausePanel')!
const pauseButton=document.querySelector<HTMLButtonElement>('#pause')!
function togglePause(){
  paused=!paused
  dirty=true
  pausePanel.hidden=!paused
  audio.setPaused(paused)
  enableStrokes(view<2&&!paused&&!docking&&!pilot)
  pauseButton.textContent=paused?'Resume':'Pause'
}
buttons.forEach((b,i)=>b.onclick=()=>i<5?preset(i):togglePause())
document.querySelector<HTMLButtonElement>('#resume')!.onclick=togglePause
const controlsHelp=document.querySelector<HTMLDialogElement>('#controlsHelp')!
document.querySelector<HTMLButtonElement>('#openControls')!.onclick=()=>{
  enableStrokes(false)
  document.querySelector('#rideStats')!.textContent=trip.completed+(trip.completed===1?' trip · ':' trips · ')+trip.streak+' tip streak'
  controlsHelp.showModal()
}
const resetPrompt=document.querySelector<HTMLDialogElement>('#resetPrompt')!
document.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>{
  if(!trip.reserved && !trip.onboard && !docking)return resetGame()
  enableStrokes(false)
  resetPrompt.showModal()
}
document.querySelector<HTMLButtonElement>('#confirmReset')!.onclick=resetGame
function resetGame(){
  launching=true
  if(paused)togglePause()
  audio.setPaused(true)
  audio.stopMusic()
  time=0
  player.reset()
  spray.reset()
  trip.reset()
  dispatch.reset()
  chooseWind()
  greeted=false
  pilot=undefined
  dockedAt=-10
  paidUntil=0
  receipt.hidden=true
  docking=null
  for(const walker of walkers)if(walker)walker.root.visible=false
  walkers.fill(null)
  followHeading=startHeading
  speed.textContent='0.0 m/s'
  preset(0)
  // Keep Continue available even when the browser blocks storage.
  launchMenu(audio,quality,startGame,{status:'loaded',...snapshot(trip,stock)})
}
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return
  dirty=true
  yaw-=e.movementX*.006
  pitch=Math.max(.025,Math.min(1.52,pitch+e.movementY*.005))
}
canvas.onwheel=e=>{
  dirty=true
  e.preventDefault()
  radius=Math.max(3,Math.min(view===4?186:14,radius*Math.exp(e.deltaY*.001)))
}
const goal=document.querySelector('#goal')!
const marker=document.querySelector<SVGSVGElement>('#waypoint')!
const pickup=document.querySelector<HTMLButtonElement>('#pickup')!
const returnButton=document.querySelector<HTMLButtonElement>('#station')!
const fastForward=document.querySelector<HTMLElement>('#fastForward')!
const rateLabel=fastForward.querySelector('span')!
// Stagger tapered streaks along both edges, keeping the route and SUP clear.
const trails=fastForward.querySelector('#trails')!
for(let i=0;i<48;i++){
  const ray=document.createElementNS('http://www.w3.org/2000/svg','path')
  const x=i%2?1000:0,y=(i*173)%600
  const length=.13+(i*37%19)/100
  const width=1+i%4
  ray.setAttribute('d',`M${x} ${y}v${width}L${x+(500-x)*length} ${y+(300-y)*length}Z`)
  ray.style.animationDelay=-((i*31)%82)/100+'s'
  trails.append(ray)
}
const orders=document.querySelector<HTMLDialogElement>('#orders')!
const orderList=document.querySelector<HTMLElement>('#orderList')!
const cancelOrder=document.querySelector<HTMLButtonElement>('#cancelOrder')!
const shop=document.querySelector<HTMLDialogElement>('#shop')!
const shopButton=document.querySelector<HTMLButtonElement>('#openShop')!
const arrival=document.querySelector<HTMLDialogElement>('#arrival')!
let greeted=false
const sound=document.querySelector<HTMLDialogElement>('#sound')!
const stationMenuOpen=()=>arrival.open || orders.open || shop.open || sound.open || resetPrompt.open || controlsHelp.open
function checkArrival(){
  // Require a real departure before showing the choice again. A small
  // speed change or switching between station menus isn't a new visit.
  if(stationDistance(player)>3.75)greeted=false
  if(greeted || pilot || trip.onboard || !atStation(player))return
  greeted=true
  paidUntil=0
  enableStrokes(false)
  arrival.showModal()
}
document.querySelector<HTMLButtonElement>('#arrivalOrders')!.onclick=()=>{
  arrival.close()
  showOrders()
}
document.querySelector<HTMLButtonElement>('#arrivalShop')!.onclick=()=>{
  arrival.close()
  showShop()
}
const syncEquipment=boardEquipment(sup)
const saveWarning=document.querySelector<HTMLElement>('#saveWarning')!
const stock=new Shop(trip,player,commitProgress)
const audio=bindAudio(()=>stock.speaker)
audio.setPaused(true)
player.onBladeEntry=audio.stroke
player.onBump=()=>{
  trip.recordImpact()
  audio.cue('Bump')
}
document.querySelector<HTMLButtonElement>('#openSound')!.onclick=()=>{
  enableStrokes(false)
  audio.display()
  sound.showModal()
}
function commitProgress(){
  saveWarning.textContent=saveProgress(trip,stock)?'':'Session only'
  refreshBalance()
  syncEquipment(stock)
  audio.display()
}
const showShop=bindShop(shop,trip,stock,saveWarning,()=>audio.cue('Purchase'))
const drink=document.querySelector<HTMLButtonElement>('#drink')!
const stamina=document.querySelector('#stamina')!
const bottles=document.querySelector('#bottles')!
function updateStamina(){
  const level=Math.floor(player.stamina)
  const count=stock.water>99?'99+':String(stock.water)
  if(stamina.textContent!==level+'%' || bottles.textContent!==count){
    stamina.textContent=level+'%'
    bottles.textContent=count
    drink.style.setProperty('--level',level+'%')
    drink.classList.toggle('low',level<20)
    drink.setAttribute('aria-label',`Drink water. Stamina ${level}%. Bottles remaining ${stock.water}.`)
  }
  drink.disabled=paused || view>=2 || stationMenuOpen() || !!docking || !stock.water || level===100
}
drink.onclick=()=>{
  if(!paused && view<2 && !stationMenuOpen() && !docking && stock.useWater()){
    audio.cue('Sip')
    updateStamina()
  }
}
shopButton.onclick=()=>{
  if(pilot || trip.onboard || docking || paused || view>=2 || !atStation(player))return
  enableStrokes(false)
  paidUntil=0
  showShop()
}
function cancelReservation(){
  trip.cancel()
  pilot=undefined
  if(!orders.open)enableStrokes(true)
  trip.nearest(player)
  paidUntil=0
}
document.querySelector<HTMLButtonElement>('#closeOrders')!.onclick=()=>orders.close()
cancelOrder.onclick=()=>{
  cancelReservation()
  orders.close()
}
controlsHelp.onclose=sound.onclose=arrival.onclose=orders.onclose=shop.onclose=()=>enableStrokes(!stationMenuOpen() && view<2 && !paused && !docking && !pilot)
// Only cancelling the prompt should return control directly to the board.
resetPrompt.onclose=()=>{
  if(resetPrompt.returnValue!=='reset')enableStrokes(!stationMenuOpen() && view<2 && !paused && !docking && !pilot)
  resetPrompt.returnValue=''
}
function showOrders(){
  enableStrokes(false)
  paidUntil=0
  cancelOrder.hidden=!trip.reserved
  orderList.replaceChildren()
  for(const {origin,destination,approach,metres,fare,bonus} of trip.orders(player)){
    const row=document.createElement('button')
    const selected=trip.reserved && trip.origin===origin
    row.setAttribute('aria-current',String(selected))
    row.innerHTML=`<strong>${berths[origin].name} <i>→</i> ${berths[destination].name}</strong>
      <small>${selected?'Selected · ':''}${Math.round(approach)} m to pickup · ${Math.round(metres)} m trip</small>
      <b>€${fare.toFixed(2)}${bonus?'<small>+25%</small>':''}</b>`
    row.onclick=()=>{
      trip.reserve(origin)
      updateAuto()
      orders.close()
    }
    orderList.append(row)
  }
  if(!orderList.childElementCount)orderList.textContent='No orders available'
  orders.showModal()
}
returnButton.onclick=()=>{
  if(trip.onboard || docking || paused || view>=2)return
  if(!pilot && atStation(player))return showOrders()
  if(trip.reserved)return cancelReservation()
  pilot=pilot?undefined:stationPilot()
  enableStrokes(!pilot)
  paidUntil=0
}
const autoButton=document.querySelector<HTMLButtonElement>('#auto')!
const autoTitle=autoButton.querySelector('strong')!
const autoDetail=autoButton.querySelector('small')!
function updateAuto(){
  autoButton.setAttribute('aria-pressed',String(trip.auto))
  autoTitle.textContent=trip.reserved?'Auto to pickup':'Auto'
  if(trip.reserved){
    autoDetail.textContent=trip.auto?'Free · Take over':'Free'
    return
  }
  autoDetail.textContent=trip.auto?'On · Take over':trip.payout<trip.fare?'Resume · fee included':
    '−'+trip.autoPercent+'% (€'+trip.autoFee.toFixed(2)+')'
}
autoButton.onclick=()=>{
  if((!trip.onboard && !trip.reserved) || docking || paused || view>=2)return
  trip.toggleAuto()
  pilot=trip.auto?autoPilot(trip.target):undefined
  enableStrokes(!trip.auto)
  updateAuto()
}
const balance=document.querySelector('#balance')!
const receipt=document.querySelector<HTMLElement>('#receipt')!
let dockedAt=-10,paidUntil=0
function refreshBalance(){balance.textContent='€'+trip.earnings.toFixed(2)}
refreshBalance()
function finishArrival(){
  const {origin,destination,payout,fare,tip,smooth,fast,bonus}=trip
  if(!trip.dropOff(player))return
  audio.cue('Fare')
  commitProgress()
  pilot=undefined
  walkingTime[destination]=0
  const previous=walkers[destination]
  if(previous)previous.root.visible=false
  // Six pickups leave two spare rigs. Rapid trips can finish before
  // earlier riders reach shore, so reclaim the longest walking rider.
  if(roster.every(p=>p.root.visible)){
    let oldest=-1
    walkers.forEach((walker,i)=>{
      if(walker && (oldest<0 || walkingTime[i]>walkingTime[oldest]))oldest=i
    })
    walkers[oldest]!.root.visible=false
    walkers[oldest]=null
  }
  walkers[destination]=passengers[origin]
  passengers[origin]=nextPassenger()
  const extras=tip?(smooth && fast?'Smooth + fast':smooth?'Smooth':'Fast')+' tip +€'+tip.toFixed(2):
    payout<fare?'Auto −€'+(fare-payout).toFixed(2):'Manual'
  receipt.textContent='Trip '+trip.completed+' · +€'+payout.toFixed(2)+(trip.streak?' · Streak '+trip.streak:'')+
    '\nFare €'+fare.toFixed(2)+(bonus?' · Strong +25%':'')+' · '+extras
  paidUntil=time+5
}
function startDocking(){
  pilot=undefined
  enableStrokes(false)
  docking=new Docking(player,trip.onboard)
  paidUntil=0
  pickup.hidden=true
}
function boardPassenger(){
  if(!paused && view<2 && !stationMenuOpen() && !docking && !pilot && !trip.onboard && trip.status(player)==='ready')startDocking()
}
pickup.onclick=boardPassenger
window.addEventListener('keydown',e=>{
  if(launching || e.repeat || e.metaKey || e.ctrlKey || e.altKey || stationMenuOpen())return
  if(e.code==='KeyP')togglePause()
  if(e.code==='KeyE')boardPassenger()
  if(e.code==='KeyF')drink.click()
})
const waypoint=new T.Vector3()
function guide(){
  updateStamina()
  if(view<2)updateMap(player,trip.onboard?trip.destination:trip.reserved?trip.origin:-1,
    dispatch.phase==='waiting'?undefined:dispatch.board)
  const returning=!!pilot && !trip.auto
  fastForward.hidden=(!pilot && !player.manualFast) || paused || view>=2
  if(!fastForward.hidden){
    const rate=Number(playback.rate.toFixed(1))
    if(rateLabel.textContent!==rate+'×')rateLabel.textContent=rate+'×'
  }
  const distance=returning?stationDistance(player):trip.distance(player)
  const destination=returning?'Taxi station':trip.onboard?berths[trip.destination].name:
    trip.reserved?'Pick up · '+berths[trip.origin].name.replace(' pier',''):'Pick up'
  const slow=trip.onboard && !trip.auto && trip.status(player)==='slow'
  const label=slow?'Slow down':docking?(docking.unloading?'Getting off…':'Boarding…'):destination+' · '+Math.round(distance)+' m'
  if(goal.textContent!==label)goal.textContent=label
  const status=trip.status(player)
  updateBerth(uniforms.berth.value,trip.target,status,view<2 && !returning)
  receipt.hidden=time>=paidUntil || view>=2
  const offerPickup=trip.reserved && (trip.auto || status==='away')
  autoButton.hidden=(!trip.onboard && !offerPickup) || !!docking || paused || view>=2
  returnButton.hidden=trip.onboard || !!docking || paused || view>=2
  const browse=!pilot && atStation(player)
  shopButton.hidden=returnButton.hidden || !browse
  const action=returning?'Take over':browse?(trip.reserved?'Change order':'View orders'):
    trip.reserved?'Cancel order':'Auto to station'
  if(returnButton.textContent!==action){
    returnButton.textContent=action
    returnButton.title=action
    returnButton.classList.toggle('orders',browse)
    returnButton.setAttribute('aria-pressed',String(returning))
  }
  pickup.hidden=!!pilot || trip.onboard || !!docking || paused || view>=2 || status==='away'
  pickup.disabled=status!=='ready'
  const prompt=status==='slow'?'Slow down':'To '+berths[trip.destination].name+' · '+Math.round(trip.metres)+' m · €'+trip.fare+(trip.bonus?' (+25%)':'')+(matchMedia('(hover:none) and (pointer:coarse) and (any-hover:none)').matches?'':' · E')
  if(pickup.textContent!==prompt)pickup.textContent=prompt
  const {x,z}=returning?station:trip.target
  waypoint.set(x,returning?4.2:trip.onboard?1.95:2.65,z).applyMatrix4(camera.matrixWorldInverse)
  const behind=waypoint.z>=0,side=waypoint.x<0?-1:1
  waypoint.applyMatrix4(camera.projectionMatrix)
  const offscreen=behind || Math.abs(waypoint.x)>1-80/innerWidth
  const inset=innerHeight<=345?102:34
  const left=offscreen?(side<0?inset:innerWidth-inset):(waypoint.x+1)*innerWidth/2
  // A turn indicator can land behind the map even when the target is offscreen.
  const map=mapButton.getBoundingClientRect()
  const wind=weather.getBoundingClientRect()
  const meter=drink.getBoundingClientRect()
  const badge=fastForward.hidden?null:rateLabel.parentElement!.getBoundingClientRect()
  const minTop=Math.max(80,left<map.right+18?map.bottom+22:0,
    left>wind.left-18 && left<wind.right+18?wind.bottom+22:0,
    left>meter.left-18?meter.bottom+22:0,
    badge && left>badge.left-18 && left<badge.right+18?badge.bottom+22:0)
  const top=T.MathUtils.clamp(offscreen?innerHeight*.42:(1-waypoint.y)*innerHeight/2,minTop,innerHeight-88)
  marker.toggleAttribute('hidden',!!docking || view>=2)
  marker.style.transform='translate('+(left-18)+'px,'+(top-18)+'px) rotate('+(offscreen?-90*side:0)+'deg)'
}
const target=new T.Vector3(),mirrorTarget=new T.Vector3(),lookAhead=new T.Vector3()
// A paused scene only needs redrawing after camera or viewport changes.
let previous=performance.now()
window.addEventListener('click',()=>{if(!launching)dirty=true})
function frame(now:number){
  requestAnimationFrame(frame)
  const frozen=launching||paused||orders.open||shop.open||sound.open||resetPrompt.open||controlsHelp.open
  if(view===3 || ((frozen||view===2)&&!dirty)){previous=now;return}
  dirty=false
  if(view===2){
    scene.fog=null
    scene.background=bay
    sea.visible=backdrop.visible=false
    renderer.render(scene,survey)
    sea.visible=backdrop.visible=true
    scene.background=null
    scene.fog=fog
    previous=now
    return
  }
  const realDt=frozen?0:Math.min(.1,Math.max(0,(now-previous)/1000))
  const dt=view<2?playback.advance(realDt,player,pilot):realDt
  time+=dt
  if(!launching && view<2 && !paused && !stationMenuOpen()){
    dispatch.advance(dt,trip)
    walkers.forEach((walker,i)=>{if(walker)walkingTime[i]+=dt})
    if(docking){
      player.rest(dt)
      if(docking.advance(dt,player,trip.target)){
        if(docking.unloading)finishArrival()
        else {trip.board(player);updateAuto()}
        dockedAt=time
        docking=null
        enableStrokes(true)
      }
    }else{
      const wind=windAt(time)
      // Freeze the displayed quote from the first boarding frame through payout.
      trip.updateWind(fareWind(time))
      player.windDrag=pilot?0:T.MathUtils.smoothstep(wind,.5,1)
      player.advance(dt,pilot)
      trip.trackRide(dt,player)
      trip.nearest(player)
      if(trip.stopAtPickup(player)){
        pilot=undefined
        enableStrokes(true)
        updateAuto()
      }else if(pilot && !trip.auto && stopAtStation(player)){
        pilot=undefined
        greeted=false
      }
      checkArrival()
      if(trip.onboard && trip.status(player)==='ready')startDocking()
    }
  }
  const reading=player.contact && trip.status(player)!=='ready'?'Turn':player.speed.toFixed(1)+' m/s'
  if(speed.textContent!==reading)speed.textContent=reading
  const {x,z,heading}=player
  if(view<2)followHeading+=(heading-followHeading)*(1-Math.exp(-7*dt))
  const rotation=startHeading-followHeading
  floatBoard(sup,player,time)
  sup.updateMatrix()
  uniforms.worldToBoard.value.copy(sup.matrix).invert()
  spray.update(sup,player.speed,time,dt)
  animateStation(time)
  // A moored hull follows long swells but stays fixed in plan.
  const stern=swell(yacht.x,yacht.z,time),bow=swell(yacht.x,yacht.z-21,time)
  cruiser.position.y=.35*stern
  cruiser.rotation.set(.35*(bow-stern)/21,0,.009*Math.sin(time*.91))
  passengers.forEach((passenger,i)=>{
    const active=i===trip.origin
    const target=active?trip.target:berths[i].pickup
    passenger.update(target,sup,time,active && trip.onboard,active?docking:null,target===yacht?cruiser:undefined)
    const walker=walkers[i]
    if(walker && !walker.depart(walkingTime[i],time,i)){
      walker.root.visible=false
      walkers[i]=null
    }
  })
  pose(player,time,blade)
  uniforms.speed.value=player.speed
  // Expose the rendered contact side, independently of the input button.
  const across=(blade.x-x)*Math.cos(heading)+(blade.y-z)*Math.sin(heading)
  const wet=blade.z>0?(across<0?'left':'right'):'dry'
  if(canvas.dataset.blade!==wet)canvas.dataset.blade=wet
  uniforms.boardPosition.value.set(x,z)
  uniforms.heading.value=heading
  if(view===4)sun.target.position.set(coastline[coastView].x,13,-95)
  else sun.target.position.set(x,0,z-6)
  sun.position.copy(sun.target.position).addScaledVector(sunlight,view===4?280:26)
  previous=now
  // Ease from the concept framing to a chase view with the bow centred.
  const blend=view===0?player.travelView**2*(3-2*player.travelView):0
  const reveal=view!==0?0:docking?T.MathUtils.smoothstep(docking.elapsed,0,1.32):
    1-T.MathUtils.smoothstep(time-dockedAt,1.8,3.1)
  const distance=(radius+blend*2.35)*(1-.24*reveal)*Math.max(1,Math.min(view===4?1.19:2.4,.82/camera.aspect))
  const tilt=Math.min(1.52,pitch+blend*.135)
  const horizontal=distance*Math.cos(tilt)
  target.set(-.16*Math.min(1,camera.aspect),1.28,-.93)
  let angle=yaw
  if(view===4){
    const focus=coastline[coastView]
    target.set(focus.x,focus.y??1,focus.z)
    // Keep the harbour light and the first buoys in the portrait crop.
    if(coastView===0 && camera.aspect<1)target.set(landings[0].x,1,9)
  }else{
    target.applyAxisAngle(camera.up,rotation)
    if(blend)target.lerp(lookAhead.set(1.55*Math.sin(followHeading),1.05,-1.55*Math.cos(followHeading)),blend)
    target.x+=x
    target.z+=z
    angle+=rotation-blend*(startHeading+views[0][0])
  }
  // Briefly reveal the front seat without changing the player's orbit.
  angle+=.81*reveal
  camera.position.set(Math.sin(angle)*horizontal,Math.sin(tilt)*distance,Math.cos(angle)*horizontal).add(target)
  // Lift the orbit when the yacht would come between the eye and the SUP.
  // Test the whole sight line so a zoomed-out camera also clears the cabin.
  if(view<2 && Math.abs(x-yacht.x)<48 && Math.abs(z-yacht.z+12)<56){
    let gap=Infinity
    for(let i=1;i<=24;i++){
      const dx=Math.abs(x+(camera.position.x-x)*i/24-yacht.x)-3.55
      const dz=Math.abs(z+(camera.position.z-z)*i/24-yacht.z+11.6)-11.6
      gap=Math.min(gap,Math.max(dx,dz))
    }
    const lift=1-T.MathUtils.smoothstep(gap,-.6,1.9)
    if(lift>0){
      const elevation=T.MathUtils.lerp(tilt,Math.max(tilt,1.46),lift)
      target.lerp(lookAhead.set(x,1,z),lift)
      const reach=distance*Math.cos(elevation)
      camera.position.set(Math.sin(angle)*reach,Math.sin(elevation)*distance,Math.cos(angle)*reach).add(target)
    }
  }
  if(arrival.open){
    // Frame the two moorings from offshore even after a sideways approach.
    const range=Math.max(10,2.6+10.6/camera.aspect)
    target.set(station.x,.6,station.z)
    camera.position.set(station.x,.6+range*.28,station.z+range)
  }
  camera.lookAt(target)
  camera.updateMatrixWorld()
  if(!launching)guide()
  uniforms.basis.value.setFromMatrix4(camera.matrixWorld)
  // Ocean rays use positive forward, while Three cameras look down -Z.
  const basis=uniforms.basis.value.elements
  for(let i=6;i<9;i++)basis[i]*=-1
  uniforms.time.value=time
  uniforms.wind.value=windAt(time)
  const level=uniforms.wind.value
  const label=level<.25?'Calm':level<.75?'Light wind':'Strong wind'
  if(liveWind.textContent!==label)liveWind.textContent=label
  breeze.value.set(time,uniforms.wind.value)
  animateWaterfront(time,camera)
  audio.setWind(uniforms.wind.value)
  uniforms.swells.value=wavesAt(time)
  const rocking=.2+1.6*Math.min(2*uniforms.wind.value,1)+.65*T.MathUtils.smoothstep(uniforms.wind.value,.5,1)
  // Both render passes see the same pose, driven by the pausable scene clock.
  boats.forEach(({mesh,x,z},i)=>{
    const phase=time*(.94+.08*i)+2.4*i
    mesh.position.set(x+2.7*Math.sin(time*.057+i),0,z+.86*Math.sin(time*.09+2*i))
    mesh.position.y=swell(mesh.position.x,mesh.position.z,time)
    mesh.rotation.set(.065*rocking*Math.cos(phase),.92+.19*i+.12*Math.sin(time*.16+i),.043*rocking*Math.sin(phase*.83),'YXZ')
  })


  // Mirror the eye and target around sea level. Share one shadow pass.
  reflected.position.copy(camera.position)
  reflected.position.y*=-1
  mirrorTarget.copy(target)
  mirrorTarget.y*=-1
  reflected.lookAt(mirrorTarget)
  sea.visible=false
  renderer.shadowMap.needsUpdate=true
  renderer.setRenderTarget(mirror)
  waterClip.constant=0
  renderer.render(scene,reflected)
  waterClip.constant=1
  renderer.setRenderTarget(null)
  sea.visible=true
  renderer.render(scene,camera)
}

// Warm up the playable scene behind the menu artwork.
preset(0)
requestAnimationFrame(now=>{
  frame(now)
  requestAnimationFrame(()=>launchMenu(audio,quality,startGame))
})

const initialProgress=snapshot(trip,stock)
function startGame(saved?:typeof initialProgress){
  const progress=saved??initialProgress
  trip.earnings=progress.cents/100
  stock.water=progress.water
  stock.cooler=progress.cooler
  trip.license=progress.license
  trip.completed=progress.completed
  stock.speaker=progress.speaker
  player.motor=progress.motor
  if(saved){
    refreshBalance()
    syncEquipment(stock)
    audio.display()
  }else commitProgress()
  launching=false
  previous=performance.now()
  preset(0)
  dirty=true
}
