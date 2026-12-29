import {writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {preview,createServer} from 'vite'
import {Box3,Triangle,Vector3,Vector4,Group} from 'three'
import assert from 'node:assert/strict'
// Intersect the actual deck triangles with a 2.5 m boarding gap and a
// 10 m run of unobstructed water beyond the front edge of each landing.
const vite=await createServer({optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom'})
const {Trip,berths,startingBalance}=await vite.ssrLoadModule('/src/trip.ts')
const balanceAfter=amount=>'€'+(startingBalance+amount).toFixed(2)
try{
  const {Paddleboard,blocked,cycle,switchTime}=await vite.ssrLoadModule('/src/paddling.ts')
  const {AutoClock,autoPilot,stationPilot,stopAtStation}=await vite.ssrLoadModule('/src/auto.ts')
  const {routeDistance,station,stationBerth,stationDistance,waitingBoards,westLimit,offshoreLimit,shortJetty,belvedere,pierAxis}=await vite.ssrLoadModule('/src/route.ts')
  {
    const {clearLookout}=await vite.ssrLoadModule('/src/wildlife.ts')
    const {wildlife}=await vite.ssrLoadModule('/src/route.ts')
    for(const stop of wildlife){
      for(const [offset,range] of [[0,4.26],[.9,4.75],[-4,6],[2,13]]){
        const x=stop.x+offset,z=stop.z+range
        const clear=new Vector3(x,2,z+9)
        const target=new Vector3(x,1,z-1.55)
        clearLookout(clear,target,x,z)
        assert.deepEqual(clear.toArray(),[x,2,z+9])
        assert.deepEqual(target.toArray(),[x,1,z-1.55])
        for(const radius of [3,9,24,40])for(let i=0;i<72;i++){
          const a=i*Math.PI/36
          const eye=new Vector3(x+radius*Math.sin(a),1.5,z+radius*Math.cos(a))
          clearLookout(eye,target.clone(),x,z)
          // Sight lines to the board must clear the rail, lifebuoy and sign.
          for(let j=1;j<=200;j++){
            const t=j/200,dx=offset+(eye.x-x)*t,dz=range+(eye.z-z)*t
            if(Math.abs(dx)<=4 && Math.abs(dz)<=2.2)assert(eye.y*t>2.3)
            if(Math.abs(dx)<=2 && Math.abs(dz+1.84)<=.2)assert(eye.y*t>3.25)
          }
        }
      }
    }
    console.log('Both lookout camera orbits clear the railings and signs')
  }
  {
    for(const side of ['left','right'])for(const motor of [true,false]){
      const board=new Paddleboard(),sign=side==='left'?-1:1
      board.motor=motor
      const start=board.heading
      board.steer(side)
      board.steer(undefined)
      board.advance(1)
      assert((board.heading-start)*sign>.1)
      board.steer(side)
      board.advance(2)
      assert((board.heading-start)*sign>1)
      assert.deepEqual([board.x,board.z,board.speed],[0,0,0])
      board.press('KeyW','both')
      board.advance(1.5)
      assert(board.speed>0)
      board.release('KeyW')
      board.advance(1)
      const {heading,speed}=board
      board.advance(1)
      assert((board.heading-heading)*sign>.1 && board.speed<speed)
      board.reset()
      board.holdBack('KeyS','both')
      board.steer(side)
      board.advance(1)
      assert(board.speed<0 && (board.heading-start)*sign>.1)
      board.clear()
      board.advance(5)
      const stopped=board.heading
      board.advance(1)
      assert(Math.abs(board.heading-stopped)<.001)
    }
    console.log('Standard pivots, coasting, steering with W/S and key release passed')
  }
  {
    assert.equal(westLimit,berths[0].arrival.x-4)
    for(let z=-80;z<=offshoreLimit;z++){
      assert(blocked(westLimit-.01,z))
      if(z<20)assert(blocked(pierAxis(z)-1,z))
      if(z>27)assert(!blocked(westLimit+.01,z))
    }
    const manual=new Paddleboard()
    Object.assign(manual,{x:westLimit+3,z:35,heading:-Math.PI/2})
    manual.press('w','both')
    manual.advance(4)
    assert(manual.contact && manual.x>=westLimit && manual.x<westLimit+.05)
    assert(!blocked(421,0) && blocked(421.01,0))
    assert(blocked(-218,-6))
    assert(blocked(shortJetty[1].x,-44) && !blocked(166,-44))
    assert(blocked(belvedere[16].x,belvedere[16].z+1))
  }
  // Graze the East pier front in both directions, including stern first.
  for(const direction of [1,-1]){
    const board=new Paddleboard()
    let bumps=0
    board.onBump=()=>bumps++
    Object.assign(board,{x:1,z:-6.799,heading:Math.PI/2-direction*.25,speed:direction*3})
    for(let i=0;i<60;i++){
      const {x,z,speed}=board
      board.advance(1/120)
      assert(board.contact && !blocked(board.x,board.z))
      assert(Math.abs(board.speed)<=Math.abs(speed))
      assert(Math.hypot(board.x-x,board.z-z)<=Math.abs(speed)/120)
    }
    assert.equal(bumps,1,'sliding along one pier must produce only one bump')
    assert((board.x-1)*direction>1 && board.speed*direction>1.9)
    assert(Math.abs(board.z+6.799)<1e-8)
  }
  {
    const board=new Paddleboard()
    Object.assign(board,{x:1,z:-6.799,heading:0,speed:3})
    board.advance(.5)
    assert(board.contact && board.speed===0 && !blocked(board.x,board.z))
    board.backstroke('left')
    board.advance(1)
    assert(!board.contact && board.speed<0 && board.z>-6.5)
    Object.assign(board,{x:420.999,z:offshoreLimit-.001,heading:Math.PI-.25,speed:3})
    board.advance(1)
    assert(board.contact && board.speed===0 && !blocked(board.x,board.z))
  }
  const {Shop}=await vite.ssrLoadModule('/src/shop.ts')
  const {Dispatch}=await vite.ssrLoadModule('/src/dispatch.ts')
  for(const dt of [.1,.6]){
    const jobs=new Dispatch(),trip=new Trip()
    const routes=new Set()
    for(let n=0;n<20;n++){
      const phases=[]
      do{
        const before=jobs.phase
        jobs.advance(dt,trip)
        assert(jobs.elapsed<340,'station taxi stalled during '+jobs.phase)
        if(before!==jobs.phase)phases.push(jobs.phase)
      }while(!phases.length || jobs.phase!=='waiting')
      assert.deepEqual(phases,['rising','launch','pickup','boarding','fare','unloading','return','moor','sitting','waiting'])
      assert.equal(jobs.driver,n%2)
      assert.equal(jobs.standing,0)
      assert.equal(jobs.board.x,waitingBoards[jobs.driver].x)
      assert.equal(jobs.board.z,waitingBoards[jobs.driver].z)
      assert(routeDistance(jobs.origin,jobs.destination)>=175)
      routes.add(jobs.origin+'-'+jobs.destination)
    }
    assert.equal(routes.size,14)
    jobs.reset()
    trip.reserve(0)
    const offers=trip.orders(station)
    for(let t=0;t<400;t+=dt){
      jobs.advance(dt,trip)
      if(jobs.phase!=='waiting')assert.notEqual(jobs.origin,trip.origin)
    }
    assert(trip.reserved && trip.origin===0 && trip.earnings===startingBalance)
    assert.deepEqual(trip.orders(station),offers)
  }
  console.log('Both station drivers completed all routes and preserved the player reservation')
  {
    const trip=new Trip(),board=new Paddleboard(),shop=new Shop(trip,board)
    assert.equal(shop.water,2)
    assert.equal(trip.earnings,10)
    trip.earnings=84.8
    assert(!shop.buy('motor'))
    Object.assign(board,stationBerth)
    board.speed=1
    assert(!shop.buy('speaker'))
    board.speed=0
    assert(shop.buy('motor') && !shop.buy('motor'))
    assert(shop.buy('speaker') && !shop.buy('speaker'))
    assert(shop.buy('water') && shop.buy('water') && !shop.buy('water'))
    assert.equal(trip.earnings,10.8)
    board.reset()
    trip.reset()
    assert(shop.motor && shop.speaker && shop.water===4)
    for(const mode of ['manual','reverse','auto']){
      const plain=new Paddleboard()
      board.reset()
      for(const b of [board,plain]){
        if(mode==='manual')b.press('w','both')
        if(mode==='reverse')b.backstroke('left')
        b.advance(.6,mode==='auto'?()=>({side:'left',yaw:0,power:1}):undefined)
      }
      assert(Math.abs(board.speed-plain.speed*(mode==='manual'?1.2:1))<1e-8)
      assert.equal(board.heading,plain.heading)
    }
    Object.assign(board,stationBerth,{speed:0})
    trip.earnings=128
    assert(shop.buy('cooler') && !shop.buy('cooler'))
    assert(shop.buy('water') && shop.capacity===8)
    assert(shop.buy('license') && !shop.buy('license'))
    assert.equal(trip.earnings,6)
    trip.onboard=true
    trip.toggleAuto()
    assert.equal(trip.payout,20.4)
    console.log('Station-only sales, funds, inventory, reset and manual motor assist passed')
  }
  for(const fps of [10,30,120]){
    const b=new Paddleboard(),shop=new Shop(new Trip(),b)
    assert.equal(shop.water,2)
    assert(!shop.useWater())
    b.press('w','both')
    for(let i=0;i<fps*2;i++)b.advance(1/fps)
    assert.equal(b.stamina,99.25)
    b.release('w')
    b.advance(0)
    assert.equal(b.stamina,99.25)
    b.advance(.65)
    assert(b.stamina>99.25 && b.stamina<100)
    b.advance(1)
    assert.equal(b.stamina,100)
    b.reset()
    b.motor=true
    b.press('w','both')
    b.advance(.6)
    assert.equal(b.stamina,99.8125)
    b.stamina=0
    assert(shop.useWater())
    assert.equal(b.stamina,40)
    b.stamina=80
    assert(shop.useWater())
    assert.equal(b.stamina,100)
    b.stamina=0
    assert(!shop.useWater())
    assert.equal(b.stamina,0)
    b.reset()
    b.motor=false
    const glide=new Paddleboard()
    glide.speed=b.speed=.5
    glide.advance(.6)
    b.advance(.6,()=>({side:'left',yaw:0,power:1}))
    assert.equal(b.stamina,99.5)
    const fullPull=b.speed-glide.speed
    b.reset()
    b.speed=.5
    b.stamina=0
    b.press('w','both')
    b.advance(.6)
    assert(Math.abs(b.speed-glide.speed-.6*fullPull)<1e-8)
    assert.equal(b.stamina,0)
    b.reset()
    b.backstroke('left')
    b.advance(.6)
    assert.equal(b.stamina,99.75)
  }
  console.log('Stamina per stroke, recovery, fatigue, Auto, motor and water passed')
  // Three normal seconds and one fast second must render the same stroke.
  for(const fps of [10,30,120])for(const motor of [false,true])for(const reverse of [false,true]){
    const run=fast=>{
      const b=new Paddleboard(),clock=new AutoClock()
      b.motor=motor
      b.manualFast=fast
      if(reverse)b.holdBack('KeyS','both')
      else b.press('KeyW','both')
      const entries=[]
      b.onBladeEntry=power=>entries.push([b.side,power])
      for(let i=0;i<fps*(fast?1:3);i++)b.advance(clock.advance(1/fps,b))
      assert.equal(clock.rate,fast?3:1)
      assert.equal(entries.length,4)
      const cost=(fast ? .5 : .25)*(motor && !reverse ? .75 : 1)
      assert.equal(b.stamina,100-entries.length*cost)
      const {x,z,heading,speed,strokeAge,side}=b
      return {x,z,heading,speed,strokeAge,side,entries}
    }
    assert.deepEqual(run(true),run(false))
  }
  for(const fastAtEntry of [true,false]){
    const b=new Paddleboard()
    b.manualFast=!fastAtEntry
    b.press('KeyA','left')
    b.advance(.15)
    assert.equal(b.stamina,100)
    b.manualFast=fastAtEntry
    b.advance(.2)
    assert.equal(b.stamina,fastAtEntry?99.5:99.75)
    b.manualFast=!fastAtEntry
    b.advance(.3)
    assert.equal(b.stamina,fastAtEntry?99.5:99.75)
    assert(b.turn>0)
  }
  {
    const b=new Paddleboard(),clock=new AutoClock(),pilot=stationPilot()
    b.manualFast=true
    assert(clock.advance(.05,b,pilot)<.051)
    b.clear()
    assert.equal(clock.advance(.05,b),.05)
    assert.equal(clock.rate,1)
  }
  console.log('Manual 3× timing, forward and reverse stamina, mid-stroke changes and Auto handoff passed')
  // Compare movement and stroke timing at equal game time. Fast-forwarding
  // must never change physical speed, even at the top of the ramp.
  for(const fps of [10,30,120])for(const empty of [true,false]){
    const clock=new AutoClock(),manual=new Paddleboard(),auto=new Paddleboard()
    const pier=berths[1].arrival
    const pilot=empty?stationPilot():autoPilot(pier)
    for(const board of [manual,auto])Object.assign(board,{x:empty?station.x:pier.x,z:94,heading:0})
    manual.press('KeyW','both')
    let simulated=0
    // The station is closer than the pier. Compare only the straight run
    // before the station pilot starts feathering strokes for the stop.
    const cruiseSeconds=empty?4:6
    for(let i=1;i<=cruiseSeconds*fps;i++){
      const dt=clock.advance(1/fps,auto,pilot)
      simulated+=dt
      manual.advance(dt)
      auto.advance(dt,pilot)
      assert.equal(auto.speed,manual.speed)
      assert.equal(auto.strokeAge,manual.strokeAge)
      assert.equal(auto.z,manual.z)
      if(i===2.5*fps){
        assert.equal(clock.advance(0,auto,pilot),0)
        assert(Math.abs(clock.rate-3.5)<1e-8)
      }
      if(i===5*fps)assert(Math.abs(simulated-17.5)<1e-8)
    }
    if(!empty)assert(Math.abs(simulated-23.5)<1e-8 && clock.rate===6)
    assert.equal(clock.advance(.05,auto),.05)
    assert.equal(clock.rate,1)
    assert(clock.advance(.05,auto,pilot)<.051)
  }
  console.log('Auto reaches 6x with unchanged SUP speed and stroke physics')
  for(const fps of [10,30,120])for(const metres of [3,53]){
    for(const pilot of [stationPilot(),autoPilot(berths[1].pickup),autoPilot(berths[1].arrival)]){
      const board=new Paddleboard(),clock=new AutoClock()
      Object.assign(board,{x:pilot.berth.x,z:pilot.berth.z+metres,heading:0})
      let peak=1
      for(let i=0;i<30*fps && board.z-pilot.berth.z>.4;i++){
        const dt=clock.advance(1/fps,board,pilot)
        const rate=clock.rate
        peak=Math.max(peak,rate)
        assert(rate>=1 && rate<=6)
        board.advance(dt,pilot)
        assert(!board.contact && board.z>=pilot.berth.z)
      }
      assert(board.z-pilot.berth.z<=.4 && clock.rate<1.1)
      assert(metres===3?peak<2.6:peak===6,'peak '+peak+' at '+metres+' m, '+fps+' fps')
    }
  }
  console.log('Auto eases into short and long approaches at 10, 30 and 120 fps')
  assert(blocked(station.x,station.z))
  for(const p of waitingBoards)assert(blocked(p.x,p.z))
  for(const {x,z} of [{x:0,z:0},{x:westLimit+.3,z:38},{x:166,z:-44},...berths.map(b=>({x:b.arrival.x,z:b.arrival.z+2.06})),
    {x:station.x,z:station.z-7},{x:station.x+22,z:station.z+19},{x:311,z:-46}]){
    const board=new Paddleboard(),pilot=stationPilot(),clock=new AutoClock()
    Object.assign(board,{x,z})
    for(let i=0;i<3500 && !stopAtStation(board);i++){
      board.advance(clock.advance(.1,board,pilot),pilot)
      assert(!board.contact,'station collision from '+x+' at '+board.x+','+board.z)
    }
    assert(stationDistance(board)<=.4 && board.speed===0,'missed station from '+x+' at '+JSON.stringify(board))
  }
  console.log('Free station Auto from spawn, all piers, open water and breakwaters passed')
  for(const [x,z,heading,dt] of [[1,-6.74,0,1/30],[1,-6.74,0,.1],[-72,-21,2.4,.05],
    [-191,-6,4,.1],[westLimit+.2,32,4,.1],[311,-46,-2,.1],[-183,47,-.6,.1]]){
    const order=new Trip(),board=new Paddleboard()
    order.toggleAuto()
    assert(!order.auto)
    order.onboard=true
    Object.assign(board,{x,z,heading})
    if(x===-72)board.speed=3.1
    if(x===-183)board.speed=-1.7
    assert(!blocked(x,z),'invalid start '+x)
    const pilot=autoPilot(order.target),clock=new AutoClock()
    order.toggleAuto()
    order.toggleAuto()
    order.toggleAuto()
    assert.equal(order.payout,16.8)
    let t=0
    for(;t<375 && order.status(board)!=='ready';t+=dt){
      board.advance(clock.advance(dt,board,pilot),pilot)
      assert(!board.contact,'Auto collision from '+x+' at '+board.x+','+board.z)
      assert(!blocked(board.x,board.z))
    }
    assert(order.dropOff(board),'Auto stalled from '+x+' at '+JSON.stringify(board))
    assert(!order.auto && !order.dropOff(board))
    assert.equal(order.earnings,startingBalance+16.8)
    assert.equal(order.payout,24)
    console.log('Auto from',x,z,'in',Math.round(t),'s')
  }
  const {riders,riderQueue}=await vite.ssrLoadModule('/src/riders.ts')
  const draw=riderQueue(),active=[]
  for(let i=0;i<80;i++){
    const next=draw(new Set(active.slice(-4)))
    assert(next && !active.slice(-4).includes(next))
    active.push(next)
    if(i%riders.length===riders.length-1)assert.equal(new Set(active.slice(-riders.length)).size,riders.length)
  }
  const {Docking,passengerRig}=await vite.ssrLoadModule('/src/passenger.ts')
  for(const origin of berths.keys())for(const paidAuto of [false,true]){
    const trip=new Trip(),board=new Paddleboard(),clock=new AutoClock()
    Object.assign(board,stationBerth,{heading:0})
    trip.reserve(origin)
    const fare=trip.fare
    trip.toggleAuto()
    let pilot=autoPilot(trip.target)
    assert.equal(trip.earnings,startingBalance)
    for(let i=0;i<1800 && !trip.stopAtPickup(board);i++){
      if(i===90 && paidAuto){
        trip.toggleAuto()
        assert(!trip.auto && trip.reserved)
        board.advance(clock.advance(.2,board))
        trip.toggleAuto()
        pilot=autoPilot(trip.target)
      }
      board.advance(clock.advance(.1,board,pilot),pilot)
      assert(!board.contact,'pickup collision at '+origin+' '+JSON.stringify(board))
    }
    assert(!trip.auto && trip.reserved,'pickup stalled at '+origin+' '+JSON.stringify(board))
    assert.equal(trip.origin,origin)
    assert.equal(board.speed,0)
    board.advance(1)
    assert.equal(trip.earnings,startingBalance)
    assert(trip.board(board))
    assert.equal(trip.payout,fare)
    if(paidAuto)trip.toggleAuto()
    Object.assign(board,{x:trip.target.x,z:trip.target.z+2.06})
    assert(trip.dropOff(board))
    assert.equal(trip.earnings,startingBalance+(paidAuto?fare*70/100:fare))
  }
  {
    const ride=new Trip(),board=new Paddleboard()
    for(const [bump,speed,tipRate,streak] of [[false,3,.1,1],[true,3,.05,2],[true,1.8,0,0],[false,1.8,.05,1]]){
      const start=ride.earnings
      Object.assign(board,ride.target,{speed:0})
      assert(ride.board(board))
      const fare=ride.fare
      ride.trackRide(ride.metres/speed,{speed})
      if(bump)ride.recordImpact()
      assert.equal(ride.tip,Math.round(fare*tipRate*100)/100)
      Object.assign(board,ride.target)
      assert(ride.dropOff(board))
      assert(!ride.dropOff(board))
      assert.equal(ride.earnings,Math.round((start+fare*(1+tipRate))*100)/100)
      assert.equal(ride.streak,streak)
    }
    ride.reset()
    assert.equal(ride.completed,4)
    assert.equal(ride.streak,0)
    Object.assign(board,ride.target)
    assert(ride.board(board))
    ride.trackRide(10,{speed:2})
    ride.reset()
    assert.equal(ride.completed,4)
  }
  {
    const ride=new Trip(),board=new Paddleboard()
    ride.updateWind(.75)
    const order=ride.orders(board).find(o=>o.origin===1)
    assert.equal(order.fare,30)
    ride.reserve(1)
    ride.updateWind(.5)
    assert.equal(ride.fare,30)
    ride.cancel()
    assert.equal(ride.fare,24)
    Object.assign(board,ride.target,{speed:0})
    ride.updateWind(.75)
    assert(ride.board(board))
    ride.updateWind(.5)
    ride.toggleAuto()
    assert.equal(ride.payout,21)
    const coast=(windDrag,heading,motor=false)=>{
      Object.assign(board,{x:25,z:25,speed:2,windDrag,heading,motor})
      board.advance(.5)
      return board.speed
    }
    const calm=coast(0,-Math.PI/2)
    assert.equal(coast(1,Math.PI/2),calm)
    assert(coast(1,-Math.PI/2)<coast(1,-Math.PI/2,true))
    assert(coast(1,-Math.PI/2,true)<calm)
  }
  console.log('Free Auto to all pickups, takeover, full manual and 70% assisted payouts passed')
  for(const speed of [.02,.15,-.15,.1501,-.1501]){
    const ride=new Trip(),board=new Paddleboard()
    ride.reserve(0)
    Object.assign(board,ride.target)
    assert(ride.board(board))
    ride.trackRide(ride.metres/1.8,{speed:1.8})
    board.onBump=()=>ride.recordImpact()
    Object.assign(board,ride.target,{z:ride.target.z+2.00001,speed,heading:speed<0?Math.PI:0})
    board.advance(1/120)
    assert(board.contact)
    const smooth=Math.abs(speed)<=.15
    assert.equal(ride.smooth,smooth)
    assert.equal(ride.tip,smooth?1.2:0)
    assert(ride.dropOff(board))
    assert.equal(ride.streak,Number(smooth))
  }
  for(const first of ['left','right'])for(const delay of [0,.05]){
    const board=new Paddleboard(),heading=board.heading
    const other=first==='left'?'right':'left'
    board.holdBack(first,first)
    board.advance(delay)
    board.holdBack(other,other)
    board.advance(1.3)
    assert(board.speed<0)
    assert.equal(board.heading,heading)
    board.release(first)
    board.advance(1)
    assert.notEqual(board.heading,heading)
    board.release(other)
    board.advance(1)
    assert.equal(board.strokeAge,cycle)
  }
  {
    const {windAt}=await vite.ssrLoadModule('/src/sea.ts')
    for(const reserve of [true,false])for(const start of [0,30])for(const end of [60,150]){
      const ride=new Trip(),board=new Paddleboard(),balance=ride.earnings
      ride.updateWind(windAt(start))
      const expected=start===30?30:24
      assert.equal(ride.orders(board).find(o=>o.origin===1).fare,expected)
      if(reserve)ride.reserve(1)
      Object.assign(board,ride.target)
      if(!reserve)assert(ride.board(board))
      ride.updateWind(windAt(end))
      if(reserve)assert(ride.board(board))
      assert.equal(ride.fare,expected)
      Object.assign(board,ride.target)
      assert(ride.dropOff(board))
      assert.equal(ride.earnings,balance+expected)
    }
  }
  // A manual crossing through the eastern gap, coasting to the Beach dock.
  {
    const board=new Paddleboard(),job=new Trip()
    const {x,z}=berths[4].pickup
    Object.assign(board,{x:388,z:-1,heading:Math.atan2(x-388,-1-(z+2.6))})
    board.press('w','both')
    for(let i=0;i<165;i++){
      board.advance(.1)
      assert(!board.contact,'manual approach hit a breakwater')
    }
    board.release('w')
    board.advance(7)
    assert(job.board(board),'could not board at Beach')
    assert.equal(job.origin,4)
  }
  const reserved=new Trip(),candidate=new Paddleboard()
  const offers=reserved.orders(candidate)
  assert.equal(offers.length,8)
  assert(offers.every((o,i)=>!i || o.approach>=offers[i-1].approach))
  const dockAt=i=>Object.assign(candidate,{...berths[i].pickup,z:berths[i].pickup.z+2.06})
  reserved.reserve(3)
  dockAt(1)
  assert(!reserved.board(candidate))
  assert.equal(reserved.origin,3)
  reserved.cancel()
  reserved.nearest(candidate)
  assert.equal(reserved.origin,1)
  reserved.reserve(0)
  reserved.reserve(3)
  dockAt(3)
  const offer=offers.find(o=>o.origin===3)
  assert(reserved.board(candidate))
  assert(!reserved.reserved)
  assert.equal(reserved.fare,offer.fare)
  assert.equal(reserved.destination,offer.destination)
  assert.deepEqual(reserved.orders(candidate),[])
  Object.assign(candidate,{x:reserved.target.x,z:reserved.target.z+2.06})
  assert(reserved.dropOff(candidate))
  assert.equal(reserved.earnings,startingBalance+offer.fare)
  assert.notEqual(reserved.orders(candidate).find(o=>o.origin===3).destination,offer.destination)
  reserved.reserve(2)
  reserved.reset()
  assert(!reserved.reserved)
  console.log('Station reservation, wrong pickup, change, cancellation, reset and payout passed')
  // A direct manual approach must stop outside the transom, with room to turn.
  {
    const {yacht}=await vite.ssrLoadModule('/src/route.ts')
    const board=new Paddleboard(),job=new Trip()
    assert(blocked(yacht.x,yacht.z-10))
    assert(!blocked(yacht.x,yacht.z+9))
    Object.assign(board,{x:yacht.x,z:yacht.z+9,heading:0})
    board.press('w','both')
    board.advance(7)
    board.release('w')
    assert(board.contact && !blocked(board.x,board.z))
    assert(job.board(board))
    assert.equal(berths[job.origin].name,'Yacht')
    assert.equal(job.destination,1)
  }
  const prices=new Map()
  for(const [origin,{pickup}] of berths.entries()){
    const order=new Trip(),seen=new Set()
    const expected=new Set([...berths.keys()].filter(to=>origin!==to && (origin>=5 || to>=5 || routeDistance(origin,to)>=175)))
    assert.equal(expected.size,[6,5,5,6,7,7,7,7][origin])
    const initial=order.orders(pickup).find(o=>o.origin===origin).destination
    order.reserve(origin)
    const initialStory=order.story
    order.cancel()
    for(let n=0;n<expected.size;n++){
      const board=new Paddleboard()
      Object.assign(board,{x:pickup.x,z:pickup.z+2.06,heading:0})
      order.nearest(board)
      assert.equal(order.origin,origin)
      const {destination,fare,metres,earnings}=order
      assert.notEqual(origin,destination)
      assert(expected.has(destination))
      const line=order.story
      assert(line.toLowerCase().includes(berths[destination].name.toLowerCase()))
      order.reserve((origin+1)%berths.length)
      order.cancel()
      order.nearest(board)
      assert.equal(order.story,line)
      assert(!seen.has(destination))
      seen.add(destination)
      assert.equal(fare,Math.round(4+metres/10))
      prices.set(metres,fare)
      assert(order.board(board))
      assert.equal(order.payout,fare)
      assert(!order.dropOff(board))
      order.toggleAuto()
      order.toggleAuto()
      order.toggleAuto()
      assert.equal(order.payout,fare*70/100)
      const pilot=autoPilot(order.target),clock=new AutoClock()
      for(let i=0;i<1500 && order.status(board)!=='ready';i++){
        board.advance(clock.advance(.1,board,pilot),pilot)
        assert(!board.contact,'Auto collision '+origin+' to '+destination)
      }
      assert.equal(order.status(board),'ready')
      new Docking(board,true).advance(4.25,board,order.target)
      assert(order.dropOff(board))
      assert.equal(order.origin,destination)
      assert.equal(order.status(board),'ready')
      assert.equal(order.earnings,Math.round(earnings*100+fare*70)/100)
      assert(!order.dropOff(board))
    }
    assert.deepEqual(seen,expected)
    order.reserve(origin)
    assert.equal(order.destination,initial)
    assert.notEqual(order.story,initialStory)
  }
  const sorted=[...prices.entries()].sort(([a],[b])=>a-b)
  assert.equal(sorted.length,25)
  sorted.slice(1).forEach(([,fare],i)=>assert(fare>=sorted[i][1]))
  console.log('All 50 eligible Auto routes passed',sorted)
  {
    const {updateBerth}=await vite.ssrLoadModule('/src/berth.ts')
    const job=new Trip(),marker=new Vector4()
    job.reserve(2)
    for(const target of [berths[2].pickup,berths[job.destination].arrival]){
      const check=(dz,speed,cue,visible=true)=>{
        const board={x:target.x,z:target.z+dz,speed}
        updateBerth(marker,job.target,job.status(board),visible)
        assert.deepEqual(marker.toArray(),[target.x,target.z,3.25,cue])
      }
      check(3.26,0,1)
      check(-1,0,1)
      check(3.25,.51,2)
      check(3.25,-.51,2)
      check(3.25,-.5,3)
      check(3.25,.5,3)
      check(2.5,0,0,false)
      if(!job.onboard)assert(job.board({...target,z:target.z+2.5,speed:0}))
    }
    console.log('Berth position and approach, braking and ready cues passed')
  }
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

  for(let n=1;n<=2;n++){
    assert(!trip.dropOff(taxi),'origin pier must not pay')
    Object.assign(taxi,{x:trip.target.x,z:trip.target.z+2.06})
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
    assert.equal(trip.status(taxi),'ready')
    assert.equal(trip.earnings,startingBalance+24*n)
    if(n===1){
      assert.equal(trip.origin,0)
      assert(trip.board(taxi))
    }
  }
  console.log('Two fares, wrong pier, arrival speed and lingering checks passed')
  const {rig,floatBoard}=await vite.ssrLoadModule('/src/stroke.ts')
  {
    const {windAt,swell,wavesAt}=await vite.ssrLoadModule('/src/sea.ts')
    assert.deepEqual([0,30,60,90,120].map(windAt),[.5,1,.5,0,.5])
    const rms=t=>Math.sqrt(Array.from({length:400},(_,i)=>swell(i*.53,i*.29,t)**2)
      .reduce((a,b)=>a+b)/400)
    // Light keeps all three amplitudes of the former Strong preset.
    assert.deepEqual(wavesAt(0).map(w=>Math.round(w.w*1000)),[64,33,109])
    assert(rms(0)>2*rms(90) && rms(30)>1.7*rms(0))
    const board=new Paddleboard(),mesh=new Group()
    board.x=station.x
    board.z=station.z
    const sample=new Vector3()
    let previous=swell(board.x,board.z,0)
    for(let i=1;i<=121*60;i++){
      const t=i/60
      board.heading=t*.23
      floatBoard(mesh,board,t)
      const height=swell(board.x,board.z,t)
      // Bound the change by the three peak vertical speeds plus the wind ramp.
      assert(Math.abs(height-previous)<(.064*1.7+.033*2.1+.214*1.46+.04)/60,'discontinuous water height')
      assert(Math.abs(height-mesh.position.y)<.085,'board lost wave contact')
      // Check the actual tilted deck, including the stern equipment mounts.
      for(const z of [-1.6,-.9,0,.65,1.12,1.52,1.75]){
        for(const x of [-.2,0,.2]){
          sample.set(x,.183,z).applyQuaternion(mesh.quaternion).add(mesh.position)
          assert(sample.y>swell(sample.x,sample.z,t),'water crossed the deck')
        }
      }
      assert(Math.abs(mesh.rotation.z)<.2 && Math.abs(mesh.rotation.x)<.16)
      previous=height
    }
    console.log('Calm, light and strong wind, continuous swell and board alignment passed')
    const {boardSpray}=await vite.ssrLoadModule('/src/spray.ts')
    const spray=boardSpray()
    function countDrops(start,speed){
      spray.reset()
      board.heading=.27
      let total=0
      for(let i=0;i<240;i++){
        const t=start+i/60
        board.x=Math.sin(board.heading)*speed*i/60
        board.z=-Math.cos(board.heading)*speed*i/60
        floatBoard(mesh,board,t)
        spray.update(mesh,speed,t,1/60)
        total+=spray.drops.count
      }
      return total
    }
    assert.equal(countDrops(90,0),0)
    const windSpray=countDrops(33,0)
    assert(windSpray>0 && countDrops(33,3)>windSpray)
    const frozen=spray.drops.instanceMatrix.array.slice()
    spray.update(mesh,3,37,0)
    assert.deepEqual(spray.drops.instanceMatrix.array,frozen)
    console.log('Dry deck, wave impacts, moving spray and paused droplets passed')
  }
  const passenger=passengerRig(),sup=new Group()
  const dock=new Trip().target
  for(const heading of [0,Math.PI,12.4,-7]){
    const board=new Paddleboard()
    Object.assign(board,{x:dock.x+1,z:dock.z+2.7,heading,speed:.4})
    const boarding=new Docking(board,false)
    const previous=new Vector3(dock.x,1.38,dock.z-.135)
    for(let i=1;i<=220;i++){
      const done=boarding.advance(1/60,board,dock)
      assert(!blocked(board.x,board.z))
      assert(Math.abs(board.heading-heading)<=Math.PI+1e-6)
      floatBoard(sup,board,i/60)
      passenger.update(dock,sup,i/60,false,boarding)
      assert(passenger.root.position.distanceTo(previous)<.05,'passenger jumped between frames')
      previous.copy(passenger.root.position)
      if(done){
        assert(sup.worldToLocal(previous).distanceTo(new Vector3(0,.325,-.875))<1e-6)
        break
      }
      assert(i<220)
    }
  }
  for(const heading of [0,Math.PI,-1.45,7]){
    const fare=new Trip(),board=new Paddleboard()
    fare.onboard=true
    const pier=fare.target
    Object.assign(board,{x:pier.x-1,z:pier.z+2.7,heading,speed:.49})
    const arrival=new Docking(board,true)
    floatBoard(sup,board,0)
    passenger.update(pier,sup,0,true,null)
    const previous=passenger.root.position.clone()
    for(let i=1;i<=270;i++){
      const done=arrival.advance(1/60,board,pier)
      floatBoard(sup,board,i/60)
      passenger.update(pier,sup,i/60,true,arrival)
      assert(!blocked(board.x,board.z))
      assert(passenger.root.position.distanceTo(previous)<.1,'jump while disembarking')
      previous.copy(passenger.root.position)
      assert.equal(fare.earnings,startingBalance)
      if(done){
        assert(previous.distanceTo(new Vector3(pier.x,1.38,pier.z-.135))<1e-6)
        assert(fare.dropOff(board))
        assert(!fare.dropOff(board))
        assert.equal(fare.earnings,startingBalance+24)
        break
      }
      assert(i<270)
    }
  }
  console.log('Docking, boarding and west pier disembarkation passed')
  const {stops,yacht}=await vite.ssrLoadModule('/src/route.ts')
  for(const stop of stops.slice(5)){
    const index=stops.indexOf(stop),pier=berths[index].arrival
    const board=new Paddleboard()
    Object.assign(board,{x:pier.x,z:pier.z+2.55,heading:0})
    const arrival=new Docking(board,true)
    const hull=stop===yacht?new Group():undefined
    hull?.position.set(stop.x,.08,stop.z)
    hull?.rotation.set(.009,0,-.008)
    assert(blocked(stop.x,stop.z))
    for(let i=0;i<255;i++){
      arrival.advance(1/60,board,pier)
      floatBoard(sup,board,i/60)
      passenger.update(pier,sup,i/60,true,arrival,hull)
      assert(!blocked(board.x,board.z))
    }
    const previous=passenger.root.position.clone()
    for(let i=0;i<720;i++){
      assert(passenger.depart(i/60,i/60,index,0,hull))
      const p=passenger.root.position
      assert(p.distanceTo(previous)<(i?.06:.001),'offshore arrival jump at '+stop.name+' '+i)
      previous.copy(p)
    }
    if(hull){
      const deck=hull.worldToLocal(previous)
      assert(deck.y>3 && deck.z< -2 && deck.x< -1.9)
    }else{
      assert(Math.abs(previous.x-stop.x)<4 && Math.abs(previous.z-stop.z)<2.2 && previous.y>1.92)
    }
  }
  console.log('Yacht stair climb and wildlife deck disembarkation passed')
  const group=new Group(),blade=new Vector3(),pose=rig(group)
  const {paddleLength}=await vite.ssrLoadModule('/src/sculpt.ts')
  {
    const {board}=await vite.ssrLoadModule('/src/models.ts')
    const {surface}=await vite.ssrLoadModule('/src/surface.ts')
    const sup=surface(board(),'crew')
    assert.equal(sup.children.length,1)
    const prints=[sup,group.getObjectByName('Torso'),group.getObjectByName('Head')]
    for(const rider of riders){
      const {root}=passengerRig(rider)
      prints.push(root.getObjectByName('Head'),root.getObjectByName('Life jacket'))
    }
    for(const part of prints){
      const {attributes:{position,uv},index}=part.children[0].geometry
      assert.equal(position.count,uv.count)
      assert(uv.array.some(v=>v>0))
      assert(uv.array.every(v=>Number.isFinite(v) && (v===-1 || v>=0 && v<=1)))
      // Separate UV islands from unprinted hardware, including at the seam.
      for(let i=0;i<index.count;i+=3){
        const u=[0,1,2].map(j=>uv.getX(index.getX(i+j)))
        assert(Math.max(...u)-Math.min(...u)<.25)
      }
    }
    const shaft=group.getObjectByName('Paddle').children[0].geometry
    shaft.computeBoundingBox()
    assert(Math.abs(shaft.boundingBox.min.y+paddleLength)<1e-5)
    assert(shaft.attributes.position.array.every(Number.isFinite))
  }
  const stance=group.getObjectByName('Stance').children[0].geometry.getAttribute('position')
  const soles=[]
  for(let i=0;i<stance.count;i++)if(stance.getY(i)<.25)soles.push([i,stance.getX(i),stance.getY(i),stance.getZ(i)])
  assert(soles.length>0)
  const seatedBounds=riders.map(rider=>{
    const model=passengerRig(rider)
    const board=new Group(),bounds=new Box3()
    // Both shoulders must stay in the same armholes as the passenger
    // rises and walks, including on the yacht's progressively higher treads.
    const jacket=model.root.getObjectByName('Life jacket')
    function shoulder(side){
      const arm=model.root.getObjectByName(side+' upper arm')
      return jacket.worldToLocal(arm.getWorldPosition(new Vector3()))
    }
    model.update(dock,board,0,false,null)
    const left=shoulder('Left'),right=shoulder('Right')
    for(const destination of [0,stops.indexOf(yacht)]){
      for(let i=0;i<100;i++){
        model.depart(i/10,i/10,destination)
        assert(shoulder('Left').distanceTo(left)<1e-5 && shoulder('Right').distanceTo(right)<1e-5,
          rider.style+' shoulder detached on '+stops[destination].name)
      }
    }
    for(let i=0;i<16;i++){
      model.update(dock,board,i*.5,true,null)
      bounds.expandByObject(model.root,true)
    }
    assert(bounds.min.y>.16 && bounds.max.y<1.32 && bounds.min.z> -1.75)
    return bounds
  })
  const {boardEquipment}=await vite.ssrLoadModule('/src/equipment.ts')
  const cargo=new Group(),sync=boardEquipment(cargo)
  sync({water:0,speaker:false,motor:false})
  assert.equal(cargo.children.length,0)
  sync({water:1,speaker:false,motor:false})
  assert.equal(cargo.children[0].name,'Water bottle')
  for(let water=2;water<=6;water++)sync({water,speaker:true,motor:true})
  assert.equal(cargo.children.length,6)
  const gear=cargo.children.map(item=>new Box3().setFromObject(item,true))
  for(const box of gear){
    assert(seatedBounds.every(rider=>!rider.intersectsBox(box)))
    for(const [,x,y,z] of soles)assert(box.distanceToPoint(new Vector3(x,y,z))>.04)
  }
  const sample=new Vector3()
  const paddle=group.getObjectByName('Paddle'),shaft=new Vector3()
  const torso=group.getObjectByName('Torso')
  for(const side of ['left','right'])for(const reverse of [true,false]){
    let maxLean=0,minLean=1
    for(let i=-Math.round(switchTime*120);i<=Math.round(cycle*120);i++){
      pose({side,previousSide:side==='left'?'right':'left',strokeAge:i/120,reverse},.3,blade)
      minLean=Math.min(minLean,-torso.rotation.x)
      maxLean=Math.max(maxLean,-torso.rotation.x)
      for(const [j,x,y,z] of soles){
        assert(stance.getX(j)===x && stance.getY(j)===y && stance.getZ(j)===z,'sliding foot')
      }
      for(const arm of ['Left','Right']){
        const upper=group.getObjectByName(arm+' upper arm')
        const elbow=group.getObjectByName(arm+' forearm')
        const hand=group.getObjectByName(arm+' hand')
        assert(Math.abs(upper.position.distanceTo(elbow.position)-.33)<.001,'upper arm stretched')
        assert(Math.abs(elbow.position.distanceTo(hand.position)-.364)<.001,'forearm stretched')
      }
      shaft.set(0,-1,0).applyQuaternion(paddle.quaternion)
      for(let d=0;d<=paddleLength;d+=.025){
        const p=paddle.position
        const radius=d>paddleLength*.7?.11:.02
        const gap=Math.hypot(p.x+shaft.x*d,p.z+shaft.z*d+.946)
        sample.copy(p).addScaledVector(shaft,d)
        assert(gear.every(box=>box.distanceToPoint(sample)>radius),'paddle crossed board equipment')
        for(const [j,box] of seatedBounds.entries()){
          assert(box.distanceToPoint(sample)>radius,'paddle near '+riders[j].style)
        }
        assert(gap>.30+radius || p.y+shaft.y*d>1.25+radius,'paddle crossed the passenger')
      }
    }
    assert(maxLean-minLean>.2)
  }
  console.log('Planted feet, torso movement, arm lengths and paddle clearance passed')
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
  input.advance(cycle-input.strokeAge) // finish the current pull before checking for repeats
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
  {
    const b=new Paddleboard()
    const entries=[]
    b.onBladeEntry=power=>entries.push([b.side,power])
    b.speed=1
    b.holdBack('KeyS','both')
    b.advance(2)
    assert.deepEqual(entries,[['left',-1],['right',-1],['left',-1]])
    assert.equal(b.stamina,99.25)
    assert(b.speed<0 && b.turn===0)
    b.release('KeyS')
    b.advance(2)
    assert.equal(entries.length,3)
    b.reset()
    b.holdBack('KeyS','both')
    b.advance(.1)
    b.release('KeyS')
    b.backstroke('right')
    b.advance(2)
    assert.deepEqual(entries.slice(3),[['right',-1]])
    assert(b.turn>0)
  }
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
  const {walkways,cathedral,trilogy,horizon}=await vite.ssrLoadModule('/src/models.ts')
  const {landings,reefs,lookouts,beach,seawall}=await vite.ssrLoadModule('/src/route.ts')
  const {walks,circuit,sailing}=await vite.ssrLoadModule('/src/activity.ts')
  for(const [a,b] of walks){
    for(let d=0;d<250;d+=.1){
      const p=circuit(a,b,d,.79),next=circuit(a,b,d+.1,.79)
      assert(Math.hypot(next.x-p.x,next.side-p.side)<=.10001,'pedestrian jumped at a turn')
      assert([-191,-110,-12,0,14,158].every(x=>Math.abs(p.x-x)>4),'pier exit blocked')
    }
  }
  for(let d=0;d<1400;d+=.5){
    const road=circuit(-235,435,d,3.48)
    assert(road.side-25<-19 && road.side-25>-29)
    assert(Math.abs(circuit(-235,435,d,.48).side)<1)
    for(let i=0;i<3;i++){
      const {x,z}=sailing(i,d)
      assert(x<westLimit-20 || z>offshoreLimit+20,'sailboat in the taxi area')
    }
  }
  console.log('Ambient paths and offshore clearance passed')
  const terrain=horizon().hard
  assert(terrain.length/18<6000,'excessive terrain triangle count')
  const ridges=new Set()
  for(let i=0;i<terrain.length;i+=6){
    const x=terrain[i],y=terrain[i+1],z=terrain[i+2]
    assert(Number.isFinite(x+y+z) && z<-130 && y>=0)
    if(Math.abs(x)<100 && y>15)ridges.add(z<-460?'far':z<-345?'middle':z<-260?'near':'foothill')
  }
  assert.equal(ridges.size,4,'missing terrain behind the station')
  for(const mesh of [cathedral(),trilogy()]){
    assert(mesh.hard.length>0)
    for(const vertices of [mesh.hard,mesh.smooth.vertices]){
      for(let i=0;i<vertices.length;i+=6){
        assert(vertices[i+2]<seawall(vertices[i])-34,'landmark intersects the boulevard')
      }
    }
  }
  assert.equal(landings.length,5)
  for(const path of [...reefs,...lookouts,beach]){
    for(const {x,z} of path)assert(blocked(x,z),'board passed through a waterfront landmark')
  }
  for(const x of [279,329,375]){
    for(let z=8;z>-55;z--)assert(!blocked(x,z),'blocked gap between breakwaters')
  }
  console.log('Timber decks, beach and breakwater passages checked')
  const piers=walkways()
  assert.equal(piers.length,landings.length)
  // Verify the walk against the actual deck faces and railing triangles.
  const planks=[],rails=[]
  for(const {hard} of piers)for(let i=0;i<hard.length;i+=18){
    const tri=new Triangle()
    tri.a.fromArray(hard,i)
    tri.b.fromArray(hard,i+6)
    tri.c.fromArray(hard,i+12)
    const box=new Box3().setFromPoints([tri.a,tri.b,tri.c])
    if(box.min.y>1.23 && box.max.y<1.27)planks.push(tri)
    if(box.min.y>1.3 && box.max.y<2.4)rails.push(tri)
  }
  for(const [index,rider] of landings.map((_,i)=>passengerRig(riders[i])).entries()){
    const foot=rider.root.getObjectByName('Right foot')
    const last=new Vector3(),contact=new Vector3(),nearest=new Vector3()
    for(let i=0;i<1300;i++){
      const t=i/10
      const walking=rider.depart(t,t,index)
      const p=rider.root.position
      if(i===0)assert(p.distanceTo(new Vector3(landings[index].x,1.38,landings[index].z+2.065))<1e-5)
      if(i>0)assert(p.distanceTo(last)<.18,'walking discontinuity')
      last.copy(p)
      if(t>=2.1){
        assert(p.y>1.92)
        assert(!rails.some(tri=>tri.closestPointToPoint(p,nearest).distanceTo(p)<.33),'walk through railing at '+t+' '+p.toArray())
        foot.getWorldPosition(contact)
        assert(planks.some(tri=>tri.closestPointToPoint(contact,nearest).distanceTo(contact)<.16),'walk off deck at '+t+' '+index+' '+contact.toArray())
      }
      if(!walking){
        assert(index===4 ? t>25 && p.z<seawall(landings[index].x)+2 : t>50 && p.z<landings[index].z-55)
        break
      }
      assert(i<1299)
    }
    rider.depart(2.56,0,index)
    foot.getWorldPosition(contact)
    rider.depart(2.9,0,index)
    assert(foot.getWorldPosition(nearest).distanceTo(contact)<1e-5,'stance foot slid')
  }
  console.log('Stand, foot planting and all walkway clearances passed')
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
    for(const {hard,smooth} of piers){
      for(let i=0;i<hard.length/6;i+=3)check(hard,i,i+1,i+2)
      const indices=smooth.indices
      for(let i=0;i<indices.length;i+=3)check(smooth.vertices,indices[i],indices[i+1],indices[i+2])
    }
  }
  console.log('All platform approaches clear')
}finally{await vite.close()}
async function resetAndContinue(page,confirm=false){
  const press=async selector=>{
    const button=page.locator(selector)
    if(await page.evaluate(()=>navigator.maxTouchPoints>0))await button.tap()
    else await button.click()
  }
  await press('#reset')
  if(confirm)await press('#confirmReset')
  await page.locator('#launch').waitFor()
  assert(await page.locator('#telemetry').isHidden())
  await press('#continueGame')
  await page.locator('#launch').waitFor({state:'hidden'})
}
const server=await preview({preview:{host:'127.0.0.1',port:4188}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  // Seed the last metres of a fare only in this test server. Exercise the
  // real frame loop and touch controls without a 198 m paddle in SwiftShader.
  const west=await createServer({server:{host:'127.0.0.1',port:4190,hmr:false},plugins:[{
    name:'west-pier-fixture',
    transform(code,id){
      if(id.endsWith('/src/main.ts'))return code+`
        window.graphics=()=>[mirror.width,sun.shadow.map?.width,renderer.info.render.frame]
        window.guideReads=0
        for(const element of [mapButton,weather,drink,badgePanel]){
          const bounds=element.getBoundingClientRect.bind(element)
          element.getBoundingClientRect=()=>{window.guideReads++;return bounds()}
        }
        window.checkHud=()=>hud && [mapButton,weather,drink,fastForward.hidden?null:badgePanel].every((el,i)=>{
          const cached=[hud.map,hud.wind,hud.meter,hud.badge][i]
          if(!el)return !cached
          const actual=Element.prototype.getBoundingClientRect.call(el)
          return cached && ['left','right','bottom'].every(key=>actual[key]===cached[key])
        })
        window.seatShadow=()=>onboard.value
        window.shadowGridAligned=()=>{
          // The world origin stays on the same sub-texel coordinates as the board moves.
          const uv=new T.Vector3(0,0,0).applyMatrix4(sun.shadow.matrix)
          return [uv.x*sun.shadow.mapSize.x,uv.y*sun.shadow.mapSize.y].every(v=>Math.abs(v-Math.round(v))<1e-5)
        }
        window.hullAligned=()=>{
          // The depth mask must follow the actual deck through pitch and roll.
          const inverse=uniforms.worldToBoard.value
          return [-1.4,-.875,0,1.4].every(z=>{
            const pad=new T.Vector3(.12,.162,z)
            const world=sup.localToWorld(pad.clone())
            return world.y>swell(world.x,world.z,time) && world.applyMatrix4(inverse).distanceTo(pad)<1e-5
          })
        }
        window.windLevel=()=>uniforms.wind.value
        window.setGameTime=seconds=>{time=seconds}
        window.skipToFare=()=>{
          for(let i=0;i<3500 && dispatch.phase!=='fare';i++)dispatch.advance(.1,trip)
          return dispatch.phase
        }
        window.taxiTime=()=>dispatch.elapsed
        window.nearStation=()=>{
          player.x=station.x
          player.z=station.z+11
          player.heading=followHeading=0
          player.travelView=1
        }
        window.driftIn=()=>{
          player.z=station.z+8.8
          player.speed=.45
        }
        window.stationContacts=()=>['Waiting SUP paddler','Cooler paddler','Station attendant'].map(name=>{
          const actor=scene.getObjectByName(name)
          return {anchor:actor.position.toArray(),y:actor.getWorldPosition(new T.Vector3()).y}
        })
        window.approachWest=()=>{
          // Seed an ordinary East fare independently of the weather clock.
          trip.updateWind(.5)
          trip.origin=1
          Object.assign(player,trip.target,{z:trip.target.z+2.55,speed:0})
          trip.board(player)
          player.x=trip.target.x+.72
          player.z=trip.target.z+2.55
          player.speed=.3
          player.heading=followHeading=-.5
          player.travelView=1
        }
        window.autoWest=()=>{
          trip.onboard=true
          player.x=trip.target.x
          player.z=trip.target.z+5.4
          player.heading=followHeading=0
          player.travelView=1
          updateAuto()
        }
        window.nearDestination=()=>{
          player.x=trip.target.x
          player.z=trip.target.z+2.55
          player.heading=followHeading=0
          player.speed=0
        }
        window.hasMotor=()=>player.motor
        window.equipment=()=>sup.children.filter(p=>p.visible && ['Water bottle','Wireless speaker','SUP motor'].includes(p.name)).map(p=>p.name)
        window.faces=()=>({
          waiting:passengers.map(p=>p.root.name),
          walking:walkers.map(p=>p?.root.name),
          visible:roster.filter(p=>p.root.visible).map(p=>p.root.name)
        })
        window.lineup=()=>{
          paused=true
          const studio=new T.Scene()
          const lens=new T.OrthographicCamera(-4.55,4.55,1.35,-1.35,.1,30)
          lens.position.set(0,2.4,8)
          lens.lookAt(0,1.35,0)
          const light=new T.DirectionalLight(0xffe2bf,2.7)
          light.position.set(-4,6,4)
          light.castShadow=true
          light.shadow.mapSize.set(2048,2048)
          light.shadow.normalBias=.004
          studio.add(light,new T.HemisphereLight(0xfffaff,0x939be4,1.85))
          const floor=new T.Mesh(new T.BoxGeometry(20,1,20),new T.MeshStandardMaterial({color:0x9acdd9}))
          floor.receiveShadow=true
          studio.add(floor)
          studio.background=new T.Color(0xaccfe4)
          roster.forEach((p,i)=>{
            p.update({x:(i-(roster.length-1)/2)*.88,z:.135},sup,i*.6,false,null)
            p.root.visible=true
            const bench=new T.Mesh(new T.BoxGeometry(.8,.71,.65),new T.MeshStandardMaterial({color:0xd29154}))
            bench.position.set(p.root.position.x,.855,-.185)
            bench.receiveShadow=true
            studio.add(bench,p.root)
          })
          renderer.setSize(1460,432)
          renderer.shadowMap.needsUpdate=true
          renderer.render(studio,lens)
          return canvas.toDataURL()
        }
        window.walkTime=()=>walkers[0]?walkingTime[0]:-1
        window.transferTime=()=>docking?.elapsed??0
      `
    }
  }]})
  try{
    await west.listen()
    const touch=await browser.newPage({hasTouch:true,viewport:{width:844,height:390}})
    touch.on('pageerror',err=>console.error(err))
    await touch.addInitScript(()=>{
      window.cues=[]
      window.gains=[]
      const createGain=AudioContext.prototype.createGain
      AudioContext.prototype.createGain=function(){
        const node=createGain.call(this)
        window.gains.push(node.gain)
        return node
      }
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        start.apply(this,args)
        if(!this.loop)window.cues.push(Math.round(this.buffer.duration*10))
      }
    })
    await touch.route('https://www.googletagmanager.com/**',route=>route.fulfill({status:204}))
    await touch.goto(west.resolvedUrls.local[0])
    await touch.locator('#newGame').tap()
    await touch.locator('#welcome button').tap()
    await touch.waitForFunction(()=>window.approachWest)
    const checkHud=async()=>{
      // Allow the resize notification from a map toggle to reach the next guide.
      await touch.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
      await touch.waitForFunction(()=>window.checkHud())
      const {reads,frame}=await touch.evaluate(()=>({reads:guideReads,frame:graphics()[2]}))
      await touch.waitForFunction(start=>graphics()[2]>=start+8,frame)
      assert.equal(await touch.evaluate(()=>guideReads),reads,'steady guide forced layout reads')
    }
    await checkHud()
    await touch.locator('#minimap').tap()
    await checkHud()
    await touch.locator('#minimap').tap()
    await checkHud()
    await touch.locator('#openControls').tap()
    await touch.locator('#quality').selectOption('light')
    await touch.waitForFunction(()=>graphics()[0]===295 && graphics()[1]===768)
    assert(await touch.evaluate(()=>shadowGridAligned()),'Low quality shadow texels drifted')
    const idleFrame=await touch.evaluate(()=>graphics()[2])
    await touch.mouse.move(100,50)
    await touch.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
    assert.equal(await touch.evaluate(()=>graphics()[2]),idleFrame,'idle hover rendered a frozen scene')
    await touch.locator('#quality').selectOption('full')
    await touch.waitForFunction(()=>graphics()[0]===422 && graphics()[1]===1536)
    await touch.keyboard.press('Escape')
    assert.equal(await touch.locator('#weather select').count(),0)
    assert.equal(await touch.locator('#liveWind').textContent(),'Light wind')
    await touch.evaluate(()=>window.setGameTime(30))
    await touch.waitForFunction(()=>window.windLevel()===1)
    await touch.waitForFunction(()=>gains[4].value<.42 && gains[5].value>.77 && gains[6].value>.72)
    assert(await touch.evaluate(()=>shadowGridAligned()),'High quality shadow texels drifted')
    assert(await touch.evaluate(()=>window.hullAligned()),'Strong wind deck mask lost the board')
    assert.equal(await touch.locator('#liveWind').textContent(),'Strong wind')
    await touch.evaluate(()=>window.setGameTime(90))
    await touch.waitForFunction(()=>window.windLevel()===0)
    await touch.waitForFunction(()=>gains[4].value>.84 && gains[5].value<.01 && gains[6].value<.01)
    assert.equal(await touch.locator('#liveWind').textContent(),'Calm')
    await resetAndContinue(touch)
    await touch.waitForFunction(()=>window.windLevel()===.5)
    assert.equal(await touch.locator('#liveWind').textContent(),'Light wind')
    const stationButton=touch.locator('#station')
    for(const [width,height] of [[390,844],[844,390]]){
      await touch.setViewportSize({width,height})
      assert.equal(await touch.evaluate(()=>window.skipToFare()),'fare')
      const taxi=touch.locator('#minimap .taxi')
      await taxi.waitFor()
      const start=await taxi.getAttribute('transform')
      await touch.waitForFunction(t=>document.querySelector('.taxi').getAttribute('transform')!==t,start)
      await touch.locator('#pause').tap()
      const stopped=await touch.evaluate(()=>window.taxiTime())
      await touch.waitForTimeout(200)
      assert.equal(await touch.evaluate(()=>window.taxiTime()),stopped)
      await touch.locator('#pause').tap()
      await resetAndContinue(touch)
      await taxi.waitFor({state:'hidden'})
    }
    await touch.evaluate(()=>window.setGameTime(90))
    await touch.waitForFunction(()=>window.windLevel()===0)
    const openShop=touch.locator('#openShop'),shop=touch.locator('#shop')
    assert(await openShop.isHidden())
    assert.deepEqual(await touch.evaluate(()=>window.equipment()),['Water bottle','Water bottle'])
    await touch.evaluate(()=>window.nearStation())
    await stationButton.tap()
    await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Taxi station'))
    assert(await touch.locator('#fastForward').isVisible())
    await touch.waitForFunction(()=>window.checkHud())
    assert(await touch.locator('.pad').first().isDisabled())
    await stationButton.tap()
    await touch.locator('#fastForward').waitFor({state:'hidden'})
    await touch.waitForFunction(()=>window.checkHud())
    assert(await touch.locator('.pad').first().isEnabled())
    await stationButton.tap()
    await touch.locator('#pause').tap()
    await stationButton.waitFor({state:'hidden'})
    await touch.locator('#pause').tap()
    assert(await touch.locator('.pad').first().isDisabled())
    const arrival=touch.locator('#arrival')
    const enterShop=touch.locator('#arrivalShop'),enterOrders=touch.locator('#arrivalOrders')
    await arrival.waitFor()
    assert(await touch.locator('.pad').first().isDisabled())
    const contacts=await touch.evaluate(()=>window.stationContacts())
    for(const [width,height] of [[320,568],[390,844],[568,320],[844,390]]){
      await touch.setViewportSize({width,height})
      assert(await arrival.evaluate(el=>{
        const bounds=[...el.querySelectorAll('button')].map(b=>b.getBoundingClientRect())
        return bounds.every(r=>r.height>=44 && r.width>=44 && r.top>=0 && r.bottom<=innerHeight &&
          r.left>=0 && r.right<=innerWidth && bounds.every(b=>b===r || b.right<=r.left ||
            b.left>=r.right || b.bottom<=r.top || b.top>=r.bottom))
      }),'station actions must fit '+width)
      await touch.screenshot({path:'arrival-'+width+'.png'})
    }
    const moved=await touch.evaluate(()=>window.stationContacts())
    contacts.forEach(({anchor,y},i)=>{
      assert.deepEqual(moved[i].anchor,anchor)
      assert.notEqual(moved[i].y,y)
    })
    assert.equal(await touch.locator('output').textContent(),'0.0 m/s')
    assert.equal(await touch.locator('#balance').textContent(),balanceAfter(0))
    await touch.screenshot({path:'station.png'})
    assert.equal(await stationButton.textContent(),'View orders')
    await enterShop.tap()
    assert.equal(await shop.locator('#shopCash').textContent(),balanceAfter(0))
    assert.equal(await shop.locator('[data-buy]:enabled').count(),[2,20,50].filter(cost=>cost<=startingBalance).length)
    await touch.locator('#closeShop').tap()
    await touch.evaluate(()=>window.nearStation())
    await touch.waitForFunction(()=>document.querySelector('#station').textContent==='Visit shop')
    await touch.evaluate(()=>window.driftIn())
    await arrival.waitFor()
    await touch.getByRole('button',{name:'Close station'}).tap()
    await touch.waitForFunction(()=>!document.querySelector('.pad').disabled)
    assert(await arrival.isHidden())
    const list=touch.locator('#orderList button')
    for(const [width,height] of [[390,844],[320,568],[480,320],[568,320],[844,390]]){
      await touch.setViewportSize({width,height})
      await stationButton.tap()
      await touch.locator('#orders').waitFor()
      assert.equal(await list.count(),8)
      assert(await list.evaluateAll(rows=>rows.every(r=>/€\d+\.\d{2}/.test(r.textContent))))
      assert(await list.evaluateAll(rows=>rows.every(r=>{
        const b=r.getBoundingClientRect()
        return b.left>=0 && b.right<=innerWidth && b.bottom<=innerHeight && b.height>=44 && r.scrollWidth<=r.clientWidth
      })))
      const beachOrder=list.filter({hasText:'Beach → West pier'})
      assert.match(await beachOrder.textContent(),/m to pickup.*560 m trip\s*€60/)
      await touch.screenshot({path:'orders-'+width+'.png'})
      await beachOrder.tap()
      await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Pick up · Beach'))
      assert.equal(await touch.locator('#minimap .destination text').textContent(),'Beach')
      assert.equal(await stationButton.textContent(),'Change order')
      await stationButton.tap()
      assert(await touch.locator('#orders').evaluate(el=>el.scrollHeight<=el.clientHeight),'all eight orders and Cancel must fit')
      await touch.locator('#cancelOrder').tap()
      await touch.waitForFunction(()=>document.querySelector('#station').textContent==='View orders')
    }
    await stationButton.tap()
    await list.filter({hasText:'Yacht → East pier'}).tap()
    await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Pick up · Yacht'))
    assert.equal(await touch.locator('#minimap .destination text').textContent(),'Yacht')
    await touch.evaluate(()=>window.nearDestination())
    await touch.locator('#pickup').tap()
    await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('East pier'))
    await resetAndContinue(touch,true)
    await touch.evaluate(()=>window.nearStation())
    await stationButton.tap()
    await arrival.waitFor()
    await enterOrders.tap()
    await list.filter({hasText:'Beach → West pier'}).tap()
    await touch.waitForFunction(()=>document.querySelector('#station').textContent==='Change order')
    await stationButton.tap()
    await list.filter({hasText:'West pier → East pier'}).tap()
    await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Pick up · West'))
    await touch.locator('#reset').tap()
    await touch.locator('#resetPrompt').waitFor()
    await touch.keyboard.press('p')
    assert(await touch.locator('#pausePanel').isHidden())
    await touch.getByRole('button',{name:'Cancel',exact:true}).tap()
    assert.match(await touch.locator('#goal').textContent(),/Pick up · West/)
    assert.equal(await stationButton.textContent(),'Change order')
    await touch.evaluate(()=>window.nearStation())
    await touch.waitForFunction(()=>document.querySelector('#station').textContent==='Cancel order')
    await stationButton.tap()
    await touch.waitForFunction(()=>document.querySelector('#station').textContent==='Visit shop')
    assert.equal(await touch.locator('#minimap .destination').count(),0)
    console.log('Station picker, changes and cancellation passed at five phone sizes')
    assert(await touch.locator('#fastForward').isHidden())
    await resetAndContinue(touch)
    const begin=async()=>{
      await touch.evaluate(()=>window.approachWest())
      await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Getting off'))
      assert(await touch.locator('.pad').first().isDisabled())
      assert(await touch.locator('#pickup').isHidden())
    }
    await begin()
    await resetAndContinue(touch,true)
    await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Pick up'))
    assert.equal(await touch.locator('#balance').textContent(),balanceAfter(0))
    await begin()
    await touch.waitForFunction(()=>window.transferTime()>2.95)
    await touch.locator('#pause').tap()
    const frozenAt=await touch.evaluate(()=>window.transferTime())
    assert(frozenAt>0)
    await touch.screenshot({path:'disembarking.png'})
    assert.equal(await touch.evaluate(()=>window.transferTime()),frozenAt)
    assert.equal(await touch.locator('#balance').textContent(),balanceAfter(0))
    await touch.locator('#pause').tap()
    await touch.waitForFunction(expected=>document.querySelector('#balance').textContent===expected,balanceAfter(24))
    assert.match(await touch.locator('#goal').textContent(),/Pick up/)
    assert(await touch.locator('#receipt').isVisible())
    assert.doesNotMatch(await touch.locator('#receipt').textContent(),/Streak 0/)
    assert.equal(await touch.evaluate(()=>window.cues.filter(d=>d===12).length),1,'one payout cue')
    assert(await touch.locator('.pad').first().isEnabled())
    await touch.screenshot({path:'arrived.png'})
    await touch.waitForFunction(()=>window.walkTime()>=2.2)
    await touch.screenshot({path:'walking.png'})
    await touch.locator('#pause').tap()
    const walkingAt=await touch.evaluate(()=>window.walkTime())
    await touch.waitForTimeout(200)
    assert.equal(await touch.evaluate(()=>window.walkTime()),walkingAt)
    await touch.locator('#pause').tap()
    await touch.waitForFunction(at=>window.walkTime()>at,walkingAt)
    await touch.waitForFunction(()=>window.walkTime()>4.5)
    await touch.screenshot({path:'walkway.png'})
    await resetAndContinue(touch)
    assert.equal(await touch.evaluate(()=>window.walkTime()),-1)
    assert.equal(await touch.locator('#balance').textContent(),balanceAfter(24))
    const auto=touch.locator('#auto')
    assert(await auto.isHidden())
    await touch.evaluate(()=>window.setGameTime(90))
    await touch.waitForFunction(()=>window.windLevel()===0)
    await touch.evaluate(()=>window.autoWest())
    await auto.waitFor({state:'visible'})
    assert.match(await auto.textContent(),/30%.*7\.20/)
    await auto.tap()
    assert(await touch.locator('.pad').first().isDisabled())
    await touch.keyboard.press('a')
    await touch.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>.5)
    await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Getting off'))
    assert(await auto.isHidden())
    assert.equal(await touch.locator('#balance').textContent(),balanceAfter(24))
    await touch.waitForFunction(expected=>document.querySelector('#balance').textContent===expected,balanceAfter(40.8))
    assert.match(await touch.locator('#receipt').textContent(),/16\.80/)
    await touch.screenshot({path:'auto-paid.png'})
    const pickup=touch.locator('#pickup')
    assert.match(await pickup.textContent(),/East pier/)
    const beforeReturn=await touch.evaluate(()=>window.faces())
    assert.equal(new Set(beforeReturn.visible).size,9)
    await pickup.tap()
    await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('East pier'))
    assert(await stationButton.isHidden())
    assert.match(await auto.textContent(),/30%/)
    assert.equal(await auto.getAttribute('aria-pressed'),'false')
    assert.deepEqual(await touch.evaluate(()=>window.faces()),beforeReturn)
    assert.equal(await touch.locator('#minimap .destination text').textContent(),'East')
    await touch.screenshot({path:'return-order.png'})
    await touch.evaluate(()=>window.nearDestination())
    await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Getting off'))
    await touch.waitForFunction(expected=>document.querySelector('#balance').textContent===expected,balanceAfter(64.8))
    assert.match(await pickup.textContent(),/Yacht.*124 m.*€16/)
    const afterReturn=await touch.evaluate(()=>window.faces())
    assert.equal(afterReturn.walking[1],beforeReturn.waiting[0])
    assert.equal(afterReturn.waiting[1],beforeReturn.waiting[1])
    assert(!beforeReturn.visible.includes(afterReturn.waiting[0]))
    await touch.screenshot({path:'east-return.png'})
    await pickup.tap()
    await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Yacht'))
    assert.match(await auto.textContent(),/30%.*4\.80/)
    await touch.evaluate(()=>window.nearDestination())
    await touch.waitForFunction(expected=>document.querySelector('#balance').textContent===expected,balanceAfter(80.8))
    assert.match(await pickup.textContent(),/East pier.*124 m.*€16/)
    assert.equal(await touch.locator('#minimap .destination').count(),0)
    assert.equal(await touch.locator('#minimap .pier').count(),5)
    await touch.screenshot({path:'yacht-arrival.png'})
    await resetAndContinue(touch)
    await touch.evaluate(()=>window.nearStation())
    await stationButton.tap()
    await touch.waitForFunction(()=>document.querySelector('#station').textContent==='View orders')
    await enterOrders.tap()
    await list.first().tap()
    await auto.waitFor({state:'visible'})
    assert.match(await auto.textContent(),/Auto to pickup.*Free/)
    assert(await touch.locator('.pad').first().isEnabled())
    await auto.tap()
    await touch.waitForFunction(()=>document.querySelector('#station').textContent==='Cancel order')
    await stationButton.tap()
    await auto.waitFor({state:'hidden'})
    assert(await touch.locator('#fastForward').isHidden())
    assert(await touch.locator('.pad').first().isEnabled())
    await touch.waitForFunction(()=>document.querySelector('#station').textContent==='View orders')
    await stationButton.tap()
    await list.filter({hasText:'Palm pier → Bay pier'}).tap()
    await auto.tap()
    await touch.waitForFunction(()=>document.querySelector('#fastForward span').textContent==='6×')
    for(const [width,height] of [[568,320],[390,844]]){
      await touch.setViewportSize({width,height})
      assert.match(await auto.textContent(),/Free.*Take over/)
      assert(await auto.evaluate(el=>{
        const a=el.getBoundingClientRect()
        return a.width>0 && a.height>=44 && a.left>=0 && a.right<=innerWidth &&
          [...document.querySelectorAll('#paddles button,#station,#minimap,#fastForward div')].every(other=>{
            const b=other.getBoundingClientRect()
            return !b.width || b.left>=a.right || b.right<=a.left || b.top>=a.bottom || b.bottom<=a.top
          })
      }))
      await touch.screenshot({path:'free-pickup-'+width+'.png'})
      await auto.tap()
      await touch.locator('#fastForward').waitFor({state:'hidden'})
      assert(await touch.locator('.pad').first().isEnabled())
      await auto.tap()
    }
    await pickup.waitFor({state:'visible',timeout:90000})
    assert(await auto.isHidden())
    assert.equal(await touch.locator('output').textContent(),'0.0 m/s')
    assert.equal(await touch.locator('#balance').textContent(),balanceAfter(80.8))
    assert.match(await pickup.textContent(),/Bay pier.*€31/)
    assert.equal(await touch.evaluate(()=>seatShadow()),false)
    await pickup.tap()
    await auto.waitFor({state:'visible'})
    assert.match(await auto.textContent(),/30%.*9\.30/)
    assert.equal(await touch.evaluate(()=>seatShadow()),true)
    assert(await touch.evaluate(()=>shadowGridAligned()),'Shadow texels drifted at Bay pier')
    await touch.evaluate(()=>window.nearDestination())
    await touch.waitForFunction(expected=>document.querySelector('#balance').textContent===expected,balanceAfter(111.8))
    assert.equal(await touch.evaluate(()=>seatShadow()),false)
    console.log('Free pickup, cancellation, portrait and landscape takeover and full manual fare passed')
    const reloadAndCheck=async amount=>{
      await touch.reload()
      await touch.locator('#continueGame').tap()
      await touch.waitForFunction(()=>window.equipment && document.querySelector('#goal').textContent.includes('Pick up'))
      assert.equal(await touch.locator('#balance').textContent(),balanceAfter(amount))
      assert(await touch.locator('#saveWarning').isHidden())
      assert(await touch.locator('#receipt').isHidden())
      assert(await touch.locator('#auto').isHidden())
    }
    await reloadAndCheck(111.8)
    await reloadAndCheck(111.8)
    assert(await openShop.isHidden())
    await resetAndContinue(touch)
    await touch.evaluate(()=>window.nearStation())
    await stationButton.tap()
    await enterShop.tap()
    assert(await touch.locator('.pad').first().isDisabled())
    for(const [width,height] of [[320,568],[568,320],[390,844],[844,390]]){
      await touch.setViewportSize({width,height})
      assert(await shop.evaluate(el=>el.scrollWidth<=el.clientWidth && [...el.querySelectorAll('button')].every(b=>{
        const r=b.getBoundingClientRect()
        return r.height>=44 && r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth
      })),'shop must fit '+width)
      await touch.screenshot({path:'shop-'+width+'.png'})
    }
    const buy=item=>shop.locator('[data-buy='+item+']')
    assert.equal(await shop.locator('#waterCount').textContent(),'2/4 aboard')
    await buy('water').tap()
    await buy('water').tap()
    assert.equal(await touch.evaluate(()=>window.cues.filter(d=>d===10).length),2,'one cue per purchase')
    assert.equal(await shop.locator('#waterCount').textContent(),'4/4 aboard')
    assert(await buy('water').isDisabled())
    assert.equal(await buy('water').textContent(),'Full')
    await buy('speaker').tap()
    assert(await buy('speaker').isDisabled())
    await touch.setViewportSize({width:390,height:844})
    await buy('motor').tap()
    assert(await buy('motor').isDisabled())
    assert.equal(await shop.locator('#shopCash').textContent(),balanceAfter(37.8))
    await touch.screenshot({path:'shop-owned.png'})
    await touch.locator('#closeShop').tap()
    assert.equal(await touch.locator('#balance').textContent(),balanceAfter(37.8))
    await touch.waitForFunction(()=>!document.querySelector('.pad').disabled)
    await openShop.tap()
    assert(await buy('motor').isDisabled())
    await touch.keyboard.press('Escape')
    await touch.evaluate(()=>window.nearStation())
    await openShop.waitFor({state:'hidden'})
    await resetAndContinue(touch)
    await touch.waitForFunction(()=>document.querySelector('#goal').textContent.includes('9 m'))
    assert.deepEqual(await touch.evaluate(()=>window.equipment()),[...Array(4).fill('Water bottle'),'Wireless speaker','SUP motor'])
    await touch.screenshot({path:'board-equipped.png'})
    console.log('Shop purchases and touch layouts passed')
    for(const [width,height] of [[390,844],[844,390]]){
      await touch.setViewportSize({width,height})
      await reloadAndCheck(37.8)
      assert.deepEqual(await touch.evaluate(()=>window.equipment()),[...Array(4).fill('Water bottle'),'Wireless speaker','SUP motor'])
      assert(await touch.evaluate(()=>window.hasMotor()))
    }
    const drink=touch.locator('#drink')
    const drinkAfterStroke=async (width,height,remaining)=>{
      await touch.setViewportSize({width,height})
      assert(await drink.isDisabled())
      await touch.locator('[data-stroke=left]').tap()
      await touch.waitForFunction(()=>!document.querySelector('#drink').disabled)
      assert(await drink.evaluate(el=>{
        const a=el.getBoundingClientRect()
        return a.height>=44 && a.right<=innerWidth &&
          [...document.querySelectorAll('#paddles button,#station,#minimap,#fastForward div,#openShop,#telemetry')].every(other=>{
            const b=other.getBoundingClientRect()
            return !b.width || b.left>=a.right || b.right<=a.left || b.top>=a.bottom || b.bottom<=a.top
          })
      }))
      await drink.tap()
      assert.equal(await touch.locator('#stamina').textContent(),'100%')
      assert.equal(await touch.locator('#bottles').textContent(),String(remaining))
      assert(await drink.isDisabled())
      await touch.screenshot({path:'stamina-'+width+'.png'})
    }
    await drinkAfterStroke(390,844,3)
    await reloadAndCheck(37.8)
    await reloadAndCheck(37.8)
    assert.deepEqual(await touch.evaluate(()=>window.equipment()),[...Array(3).fill('Water bottle'),'Wireless speaker','SUP motor'])
    await touch.evaluate(()=>window.nearStation())
    await stationButton.tap()
    await enterShop.tap()
    assert.equal(await shop.locator('#waterCount').textContent(),'3/4 aboard')
    assert(await buy('water').isEnabled())
    assert(await buy('speaker').isDisabled())
    assert(await buy('motor').isDisabled())
    await touch.locator('#closeShop').tap()
    await resetAndContinue(touch)
    await touch.waitForFunction(()=>!document.querySelector('.pad').disabled)
    await drinkAfterStroke(568,320,2)
    await drinkAfterStroke(568,320,1)
    await drinkAfterStroke(568,320,0)
    await reloadAndCheck(37.8)
    assert.deepEqual(await touch.evaluate(()=>window.equipment()),['Wireless speaker','SUP motor'])
    console.log('Repeated reloads preserve fares, purchases, fitted motor and remaining bottles in both phone orientations')
    await touch.evaluate(()=>window.nearStation())
    await stationButton.tap()
    await touch.locator('#arrivalOrders').tap()
    await list.filter({hasText:'Bay pier → Turtle Stop'}).tap()
    await touch.evaluate(()=>window.nearDestination())
    const story=touch.locator('#story')
    for(const [name,marker] of [['Turtle Stop','Turtle'],['Dolphin Stop','Dolphin']]){
      await story.waitFor()
      assert((await story.innerText()).includes(name))
      for(const [width,height] of [[320,568],[390,844],[480,320],[568,320],[844,390]]){
        await touch.setViewportSize({width,height})
        assert(await story.evaluate(el=>{
          const r=el.getBoundingClientRect(),pickup=document.querySelector('#pickup').getBoundingClientRect()
          return r.bottom<pickup.top && [r,pickup].every(a=>a.top>=0 && a.left>=0 && a.right<=innerWidth &&
            [...document.querySelectorAll('#paddles button')].every(button=>{
              const b=button.getBoundingClientRect()
              return a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top
            }))
        }),'Passenger story and pickup clear the controls at '+width)
      }
      const before=await touch.locator('#balance').textContent()
      await pickup.tap()
      assert(await story.isHidden())
      await touch.waitForFunction(name=>document.querySelector('#goal').textContent.includes(name),name)
      assert.equal(await touch.locator('#minimap .destination text').textContent(),marker)
      await touch.evaluate(()=>window.nearDestination())
      await touch.waitForFunction(before=>document.querySelector('#balance').textContent!==before,before)
      await story.waitFor()
      assert(await touch.locator('#receipt').isVisible())
    }
    assert.match(await story.textContent(),/yacht/i)
    console.log('Reserved and direct stories, wildlife arrivals and payouts passed')
    const lineup=await touch.evaluate(()=>window.lineup())
    await writeFile('passengers.png',Buffer.from(lineup.split(',')[1],'base64'))
    await touch.close()
    console.log('West pier touch, reset, pause and payment passed')
  }finally{await west.close()}
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('https://www.googletagmanager.com/**',route=>route.fulfill({status:204}))
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#newGame').click()
  await page.locator('#welcome button').click()
  await page.waitForTimeout(1000)
  assert.deepEqual(errors,[])
  const shot=async name=>page.screenshot({path:name+'.png'})
  assert.equal(await page.locator('#balance').textContent(),balanceAfter(0))
  await shot('board')
  const startArrow=await page.locator('#minimap .player').getAttribute('transform')
  assert.equal(await page.locator('#steering').inputValue(),'standard')
  assert(await page.locator('[data-drive=forward]').isHidden())
  await page.setViewportSize({width:900,height:540})
  assert.match(await page.locator('aside').innerText(),/A\/D - turn · Shift \+ W\/S - acceleration/)
  assert(await page.locator('aside').evaluate(el=>{
    const r=el.getBoundingClientRect()
    return [...document.querySelectorAll('.pad')].every(p=>{
      const b=p.getBoundingClientRect()
      return b.right<r.left || b.left>r.right
    })
  }),'Desktop hint overlaps a paddle')
  await page.setViewportSize({width:960,height:540})
  {
    const keys=page.keyboard,badge=page.locator('#fastForward')
    const fast=()=>page.waitForFunction(()=>!document.querySelector('#fastForward').hidden &&
      document.querySelector('#fastForward span').textContent==='3×')
    await keys.down('ShiftLeft')
    await keys.down('KeyW')
    await fast()
    await keys.down('ShiftRight')
    await keys.up('ShiftLeft')
    await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>0)
    assert(await badge.isVisible())
    await keys.up('ShiftRight')
    await badge.waitFor({state:'hidden'})
    await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>1.7)
    await keys.down('ShiftLeft')
    await fast()
    await keys.press('p')
    await badge.waitFor({state:'hidden'})
    await keys.press('p')
    await keys.up('KeyW')
    await keys.up('ShiftLeft')
    await resetAndContinue(page)
    await keys.down('KeyS')
    await keys.down('ShiftRight')
    await fast()
    await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)<0)
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await badge.waitFor({state:'hidden'})
    await keys.up('ShiftRight')
    await keys.up('KeyS')
    await keys.down('ShiftLeft')
    await keys.down('KeyS')
    await fast()
    await page.locator('#station').click()
    await page.waitForFunction(()=>document.querySelector('#station').textContent==='Take over')
    assert.notEqual(await badge.locator('span').textContent(),'3×')
    await page.locator('#station').click()
    await badge.waitFor({state:'hidden'})
    await keys.up('KeyS')
    await keys.up('ShiftLeft')
    await resetAndContinue(page)
  }
  await page.keyboard.down('p')
  await page.keyboard.down('p')
  assert(await page.locator('#pausePanel').isVisible())
  await page.keyboard.up('p')
  await page.keyboard.press('p')
  assert(await page.locator('#pausePanel').isHidden())
  await page.keyboard.down('w')
  await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>1.7)
  await page.mouse.move(400,200)
  await page.mouse.down()
  await page.mouse.move(490,240,{steps:3})
  await page.mouse.up()
  assert(parseFloat(await page.locator('output').textContent())>0)
  await page.keyboard.up('w')
  await resetAndContinue(page)
  await page.keyboard.press('e')
  assert.match(await page.locator('#goal').textContent(),/Pick up/)
  await page.keyboard.down('w')
  await page.waitForSelector('#pickup:enabled',{state:'visible',timeout:30000})
  await page.keyboard.up('w')
  await shot('boarding')
  assert.match(await page.locator('#story').innerText(),/West pier/)
  await page.keyboard.press('e')
  assert(await page.locator('#story').isHidden())
  await page.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Boarding'))
  await page.keyboard.press('e')
  await page.keyboard.press('a')
  await page.waitForTimeout(2200)
  await page.locator('#pause').click()
  assert(await page.locator('#pickup').isHidden())
  assert.match(await page.locator('#goal').textContent(),/Boarding/)
  const transfer=await shot('transfer')
  assert(transfer.equals(await page.screenshot()))
  await page.locator('#reset').click()
  await page.locator('#resetPrompt').waitFor()
  await page.keyboard.press('Escape')
  assert(await page.locator('#pausePanel').isVisible())
  await page.locator('#resume').click()
  await page.waitForFunction(()=>document.querySelector('#goal').textContent.includes('West pier'),null,{timeout:30000})
  await page.waitForTimeout(900)
  await shot('onboard')
  await resetAndContinue(page,true)
  for(const key of ['a','d','ArrowLeft','ArrowRight']){
    const marker=page.locator('#minimap .player')
    // Reset closes the menu before the next animation frame redraws the map.
    await page.waitForFunction(t=>document.querySelector('#minimap .player').getAttribute('transform')===t,startArrow)
    await page.keyboard.press(key)
    await page.waitForFunction(t=>document.querySelector('#minimap .player').getAttribute('transform')!==t,startArrow)
    const [position,angle]=(await marker.getAttribute('transform')).split('rotate(')
    assert.equal(position,startArrow.split('rotate(')[0])
    assert.equal(parseFloat(angle)<parseFloat(startArrow.split('rotate(')[1]),key==='a'||key==='ArrowLeft')
    assert.equal(await page.locator('output').textContent(),'0.0 m/s')
    await resetAndContinue(page)
  }
  await page.locator('#openControls').click()
  await page.locator('#steering').selectOption('realistic')
  await page.reload()
  await page.locator('#continueGame').click()
  assert.equal(await page.locator('#steering').inputValue(),'realistic')
  await page.keyboard.press('a')
  await page.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>0)
  await resetAndContinue(page)
  await page.locator('#pause').click()
  await page.mouse.move(0,0)
  const frozen=await shot('frozen')
  assert(frozen.equals(await shot('still')))
  assert.equal(await page.locator('nav,#coastViews,#route').count(),0)
  assert(await page.locator('#minimap').isVisible())
  await page.locator('#resume').click()
  await page.mouse.move(400,200);await page.mouse.down()
  await page.mouse.move(500,250,{steps:4});await page.mouse.up()
  await page.mouse.wheel(0,200)
  await page.setViewportSize({width:390,height:844})
  await shot('portrait')
  await page.setViewportSize({width:1600,height:900})
  await page.context().setOffline(true)
  await page.goto(new URL('./SUP-Taxi.html',import.meta.url).href)
  await page.locator('#newGame').click()
  await page.locator('#welcome button').click()
  await page.locator('#pause').click()
  await shot('Molos-Stage-2')
  assert(await page.locator('#resume').isVisible())
  assert.deepEqual(errors,[])
  console.log('Scene and camera checks passed')
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  phone.setDefaultTimeout(9000)
  phone.on('pageerror',e=>errors.push(e.message))
  await phone.route('https://www.googletagmanager.com/**',route=>route.fulfill({status:204}))
  await phone.goto(server.resolvedUrls.local[0])
  await phone.locator('#newGame').tap({timeout:30000})
  await phone.locator('#welcome button').tap()
  assert.equal(await phone.locator('#steering').inputValue(),'standard')
  await phone.locator('#openControls').tap()
  await phone.locator('#steering').selectOption('realistic')
  await phone.keyboard.press('Escape')
  // Chromium emulates a touch-only primary pointer. Simulate an additional
  // hover-capable mouse by making any-hover:none false in the media rules.
  await phone.setViewportSize({width:1024,height:768})
  const backPad=phone.locator('[data-back=left]')
  const forward=phone.getByRole('button',{name:'Forward',exact:true})
  const backward=phone.getByRole('button',{name:'Backward',exact:true})
  assert(await forward.isVisible() && await backward.isVisible())
  assert(await backPad.isVisible(),'wide touch-only tablet needs reverse')
  const style=phone.locator('style').first()
  const original=await style.textContent()
  await style.evaluate(el=>el.textContent=el.textContent.replaceAll('(any-hover:none)','(any-hover:hover)'))
  assert(await backPad.isHidden(),'hybrid tablet with mouse should use desktop controls')
  assert(await forward.isHidden() && await backward.isHidden())
  assert(await phone.locator('aside').isVisible())
  await phone.setViewportSize({width:390,height:844})
  assert(await backPad.isVisible(),'narrow screens always offer touch controls')
  await style.evaluate((el,text)=>el.textContent=text,original)
  for(const [width,height] of [[320,568],[390,844],[480,320],[568,320],[640,320],[844,390],[950,340]]){
    await phone.setViewportSize({width,height})
    assert(await phone.evaluate(()=>{
      const box=id=>document.getElementById(id).getBoundingClientRect()
      const wind=box('weather'),stamina=box('drink')
      return wind.left===box('minimap').left && stamina.right===box('station').right &&
        wind.top===stamina.top && wind.bottom===stamina.bottom
    }),'Wind and stamina must share a row and align with the controls above at '+width)
    assert(await phone.locator('#minimap').evaluate(map=>{
      const bounds=map.getBoundingClientRect()
      const labels=[...map.querySelectorAll('text')].map(el=>el.getBoundingClientRect())
      return labels.every((a,i)=>a.left>bounds.left && a.right<bounds.right && a.top>bounds.top && a.bottom<bounds.bottom &&
        labels.slice(i+1).every(b=>a.right<b.left || b.right<a.left || a.bottom<b.top || b.bottom<a.top))
    }),'Minimap labels overlap or extend off the map at '+width)
    assert(await phone.evaluate(()=>{
      const buttons=[...document.querySelectorAll('#paddles button')]
      if(buttons.some(b=>b.offsetHeight<44 || b.offsetWidth<44 || b.scrollWidth>b.clientWidth))return false
      const boxes=[...document.querySelectorAll('header,#telemetry,#minimap,#weather,#station,#drink,#paddles button')]
        .map(el=>el.getBoundingClientRect())
      return boxes.every((a,i)=>a.left>=0 && a.right<=innerWidth && a.top>=0 && a.bottom<=innerHeight &&
        boxes.slice(i+1).every(b=>a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top))
    }),'Board controls overlap or extend off screen at '+width)
  }
  const session=await phone.context().newCDPSession(phone)
  for(const [width,height] of [[390,844],[844,390]]){
    await phone.setViewportSize({width,height})
    const map=phone.locator('#minimap')
    const pause=phone.getByRole('button',{name:'Pause',exact:true})
    assert(await pause.evaluate(el=>{
      const r=el.getBoundingClientRect()
      return r.width>=44 && r.height>=44 && el.contains(document.elementFromPoint(r.x+22,r.y+22))
    }))
    await pause.tap()
    assert(await forward.isDisabled() && await backward.isDisabled())
    await phone.locator('#resume').tap()
    assert(await forward.isEnabled() && await backward.isEnabled())
    const checkMap=async()=>{
      assert(await map.isVisible())
      assert(await map.evaluate(el=>{
        const m=el.getBoundingClientRect()
        return m.left>=0 && m.right<=innerWidth && m.bottom<=innerHeight &&
          [...document.querySelectorAll('#paddles button,#station,#pickup,#auto,#fastForward div')].every(other=>{
            const b=other.getBoundingClientRect()
            return !b.width || b.left>=m.right || b.right<=m.left || b.top>=m.bottom || b.bottom<=m.top
          })
      }),'minimap overlaps controls at '+width)
    }
    await checkMap()
    // The mini-map line is vertical, so its geometric bounding box has
    // zero width even when the browser paints the dashed stroke.
    assert(await map.locator('.harbour-limit').evaluate(line=>{
      const style=getComputedStyle(line),r=line.getBoundingClientRect()
      return style.visibility==='visible' && style.stroke!=='none' && parseFloat(style.strokeWidth)>0 &&
        r.height>12 && r.top>=0 && r.bottom<=innerHeight && r.left>0 && r.left<innerWidth
    }))
    assert.deepEqual(await map.locator('text').allTextContents(),['West','East','Palm','Bay','Beach','Yacht','Turtle','Dolphin','Taxi station'])
    const arrow=map.locator('.player')
    const startMarker=await arrow.getAttribute('transform')
    await map.tap()
    assert(await map.locator('svg').isHidden())
    await map.tap()
    assert(await map.locator('svg').isVisible())
    await phone.locator('#station').tap()
    await phone.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Taxi station'))
    await resetAndContinue(phone)
    await phone.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Pick up'))
    await phone.waitForFunction(()=>{
      const marker=document.querySelector('#waypoint')
      const r=marker.getBoundingClientRect()
      return marker.style.transform.includes('rotate(0deg)') && r.width>0 &&
        r.left>0 && r.right<innerWidth && r.top>0 && r.bottom<innerHeight
    })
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
    await resetAndContinue(phone)
    assert.deepEqual(await phone.evaluate(()=>window.hits),['left'])
    await right.tap()
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>0)
    await resetAndContinue(phone)
    assert.deepEqual(await phone.evaluate(()=>window.hits),['left','right'])
    const help=phone.locator('#controlsHelp')
    const steering=phone.locator('#steering')
    await phone.locator('#openControls').tap()
    assert.equal(await steering.inputValue(),'realistic')
    assert(await left.isDisabled())
    await steering.selectOption('standard')
    await help.getByText('Done').tap()
    await phone.getByRole('button',{name:'Turn left'}).tap()
    await phone.waitForFunction(()=>window.hits.length===3)
    await resetAndContinue(phone)
    await phone.keyboard.press('d')
    await phone.waitForFunction(()=>window.hits.length===4)
    assert.equal(await phone.locator('output').textContent(),'0.0 m/s')
    assert.deepEqual(await phone.evaluate(()=>window.hits.splice(2)),['right','left'])
    await resetAndContinue(phone)
    await phone.locator('#openControls').tap()
    await steering.selectOption('realistic')
    await phone.keyboard.press('Escape')
    await phone.waitForFunction(()=>!document.querySelector('.pad').disabled)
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
    await phone.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Boarding'))
    assert(await left.isDisabled())
    assert(await forward.isDisabled() && await backward.isDisabled())
    await phone.waitForFunction(()=>document.querySelector('#goal').textContent.includes('West pier'),null,{timeout:30000})
    const auto=phone.locator('#auto')
    assert(await auto.isVisible())
    await phone.screenshot({path:'auto-'+width+'.png'})
    await auto.tap()
    await phone.waitForFunction(()=>document.querySelector('canvas').dataset.blade!=='dry')
    assert(await left.isDisabled())
    assert(await forward.isDisabled() && await backward.isDisabled())
    await phone.waitForFunction(()=>document.querySelector('#fastForward span').textContent==='6×',null,{timeout:30000})
    assert.equal((await phone.locator('#fastForward div').textContent()).trim(),'FAST FORWARD6×')
    assert(parseFloat(await phone.locator('output').textContent())<=4.5)
    assert(await phone.evaluate(()=>{
      const badge=document.querySelector('#fastForward div').getBoundingClientRect()
      const arrow=document.querySelector('#waypoint').getBoundingClientRect()
      return arrow.left>=badge.right || arrow.right<=badge.left || arrow.top>=badge.bottom
    }),'waypoint obscured the fast-forward indicator')
    await checkMap()
    assert.equal(await map.locator('.destination text').textContent(),'West')
    assert.notEqual(await arrow.getAttribute('transform'),startMarker)
    await phone.screenshot({path:'pilot-'+width+'.png'})
    await phone.locator('#pause').tap()
    await auto.waitFor({state:'hidden'})
    assert(await phone.locator('#fastForward').isHidden())
    assert(await left.isDisabled())
    const pausedFrame=await phone.screenshot()
    assert(pausedFrame.equals(await phone.screenshot()))
    await phone.locator('#resume').tap()
    assert(await left.isDisabled())
    await auto.tap()
    assert(await left.isEnabled())
    await auto.tap()
    await resetAndContinue(phone,true)
    await auto.waitFor({state:'hidden'})
    assert.equal(await map.locator('.destination').count(),0)
    assert.equal(await phone.locator('output').textContent(),'0.0 m/s')
    await phone.waitForFunction(()=>document.querySelector('#goal').textContent.includes('Pick up'))
    await phone.evaluate(()=>{window.hits=[]})
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touchPoints[0]]})
    await phone.waitForFunction(()=>window.hits.length>=2)
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    assert.deepEqual(await phone.evaluate(()=>window.hits.slice(0,2)),['left','left'])
    await resetAndContinue(phone)
    await phone.evaluate(()=>{window.hits=[]})
    await phone.locator('[data-back=right]').tap()
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)<0)
    await resetAndContinue(phone)
    await phone.keyboard.down('s')
    await phone.keyboard.down('a')
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)<-1)
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>-.55)
    await phone.keyboard.up('a')
    await phone.keyboard.up('s')
    assert.deepEqual(await phone.evaluate(()=>window.hits),['right','left'])
    await resetAndContinue(phone)
    await phone.evaluate(()=>{window.hits=[]})
    await phone.keyboard.down('s')
    await phone.waitForFunction(()=>window.hits.length>=2)
    await phone.keyboard.up('s')
    assert.deepEqual(await phone.evaluate(()=>window.hits),['left','right'])
    assert(parseFloat(await phone.locator('output').textContent())<0)
    await resetAndContinue(phone)
    await phone.evaluate(()=>{window.hits=[]})
    const backPoints=await phone.locator('[data-back]').evaluateAll(pads=>pads.map((p,id)=>{
      const r=p.getBoundingClientRect()
      return {id,x:r.x+r.width/2,y:r.y+r.height/2}
    }))
    const heading=async()=>(await phone.locator('#minimap .player').getAttribute('transform')).split('rotate')[1]
    const initial=await heading()
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:backPoints})
    await phone.waitForFunction(()=>window.hits.length>=2)
    assert.equal(await heading(),initial)
    assert(parseFloat(await phone.locator('output').textContent())<0)
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await resetAndContinue(phone)
    await phone.evaluate(()=>{window.hits=[]})
    const back=await phone.locator('[data-back=left]').boundingBox()
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:back.x+20,y:back.y+20}]})
    await phone.waitForFunction(()=>window.hits.length>=2)
    await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>-.55)
    assert.deepEqual(await phone.evaluate(()=>window.hits),['left','left'])
    await resetAndContinue(phone)
  }
  const point=async(button,id)=>button.evaluate((el,id)=>{
    const r=el.getBoundingClientRect()
    return {x:r.x+r.width/2,y:r.y+r.height/2,id}
  },id)
  const send=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const heading=()=>phone.locator('#minimap .player').evaluate(el=>parseFloat(el.getAttribute('transform').split('rotate(')[1]))
  for(const [width,height,mode] of [[390,844,'standard'],[568,320,'realistic']]){
    await phone.setViewportSize({width,height})
    await phone.locator('#openControls').tap()
    await phone.locator('#steering').selectOption(mode)
    await phone.keyboard.press('Escape')
    await phone.waitForFunction(()=>!document.querySelector('[data-drive]').disabled)
    const up=await point(forward,1),down=await point(backward,1)
    const left=await point(phone.locator('[data-stroke=left]'),2)
    const start=await heading()
    await send('touchStart',up)
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)>1)
    assert(await forward.evaluate(el=>el.classList.contains('held')))
    assert.equal(await heading(),start)
    await send('touchEnd')
    await send('touchStart',down)
    await phone.waitForFunction(()=>parseFloat(document.querySelector('output').textContent)<-1)
    assert.equal(await heading(),start)
    await send('touchStart',down,left)
    await phone.waitForFunction(()=>document.querySelectorAll('#paddles .held').length===2)
    await phone.waitForFunction(a=>parseFloat(document.querySelector('.player').getAttribute('transform').split('rotate(')[1])<a-1,start)
    assert(parseFloat(await phone.locator('output').textContent())<0)
    await send('touchCancel')
    assert.equal(await phone.locator('#paddles .held').count(),0)
    await resetAndContinue(phone)
    await send('touchStart',up,left)
    await phone.waitForFunction(([a,sign])=>{
      const current=parseFloat(document.querySelector('.player').getAttribute('transform').split('rotate(')[1])
      return (current-a)*sign>1 && parseFloat(document.querySelector('output').textContent)>0
    },[start,mode==='standard'?-1:1])
    await phone.evaluate(()=>window.dispatchEvent(new Event('blur')))
    assert.equal(await phone.locator('#paddles .held').count(),0)
    await send('touchEnd')
    await resetAndContinue(phone)
  }
  assert.deepEqual(errors,[])
  console.log('Portrait and landscape touch checks, one-thumb travel and steering passed')
}finally{await browser.close();server.httpServer.close()}
