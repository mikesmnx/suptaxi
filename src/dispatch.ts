import { autoPilot } from './auto'
import { cycle, Paddleboard } from './paddling'
import { Docking } from './passenger'
import { eligibleRoute, landings, waitingBoards } from './route'
import type { Trip } from './trip'

type Phase='waiting'|'rising'|'launch'|'pickup'|'boarding'|'fare'|'unloading'|'return'|'moor'|'sitting'
const ease=(t:number)=>t*t*(3-2*t)
// Separate customers use the left side of the landing. The player's
// passenger, reservation, fare and next offer belong exclusively to Trip.
export const guestOffset=-1.02
const seats=landings.map(p=>({x:p.x+guestOffset,z:p.z+2.2}))
const routes=seats.map((_,from)=>seats.map((_,i)=>(from+1+i)%seats.length).filter(to=>eligibleRoute(from,to)))
export class Dispatch {
  phase:Phase='waiting'
  elapsed=0
  driver=0
  origin=0
  destination=1
  boards=waitingBoards.map(()=>new Paddleboard())
  docking:Docking|null=null
  walkTime=Infinity
  private pilot?:ReturnType<typeof autoPilot>
  private angle=0
  private round=0
  constructor(){this.reset()}
  reset(){
    this.phase='waiting'
    this.round=this.elapsed=this.driver=0
    this.docking=null
    this.pilot=undefined
    this.walkTime=Infinity
    this.boards.forEach((b,i)=>{
      b.reset()
      const {x,z,side}=waitingBoards[i]
      Object.assign(b,{x,z,heading:-side*.15})
    })
  }
  get board(){return this.boards[this.driver]}
  get onboard(){return this.phase==='fare'||this.phase==='unloading'}
  get collecting(){return this.phase==='rising'||this.phase==='launch'||this.phase==='pickup'||this.phase==='boarding'}
  get target(){return seats[this.onboard?this.destination:this.origin]}
  get standing(){
    if(this.phase==='waiting')return 0
    if(this.phase==='rising')return ease(this.elapsed/3)
    if(this.phase==='sitting')return 1-ease(this.elapsed/3)
    return 1
  }
  private enter(phase:Phase){
    this.phase=phase
    this.elapsed=0
  }
  advance(dt:number,trip:Trip){
    this.elapsed+=dt
    this.walkTime+=dt
    if(this.phase==='waiting'){
      if(this.elapsed<(this.round?35:18))return
      this.driver=this.round%2
      this.board.reset()
      const {x,z,side}=waitingBoards[this.driver]
      Object.assign(this.board,{x,z,heading:-side*.15})
      this.origin=this.round%seats.length
      if((trip.onboard || trip.reserved) && this.origin===trip.origin)this.origin=(this.origin+1)%seats.length
      const options=routes[this.origin]
      this.destination=options[Math.floor(this.round/seats.length)%options.length]
      this.walkTime=Infinity
      this.round++
      this.enter('rising')
      return
    }
    const b=this.board,home=waitingBoards[this.driver]
    // The mooring lies inside a reserved collision zone. Cast off by
    // hand before switching to the same open-water pilot as the player.
    const exit={x:home.x+home.side*4.5,z:home.z+2}
    if(this.phase==='rising'||this.phase==='sitting'){
      if(this.elapsed>=3)this.enter(this.phase==='rising'?'launch':'waiting')
      return
    }
    if(this.phase==='launch'||this.phase==='moor'){
      const launch=this.phase==='launch'
      const t=ease(Math.min(1,this.elapsed/3.5))
      const away=launch?t:1-t
      b.x=home.x+(exit.x-home.x)*away
      b.z=home.z+(exit.z-home.z)*away
      const start=launch?-home.side*.15:this.angle
      const delta=(launch?home.side*1.95:-home.side*.15)-start
      b.heading=start+Math.atan2(Math.sin(delta),Math.cos(delta))*t
      if(t===1){
        if(launch)this.pilot=autoPilot(this.target)
        this.enter(launch?'pickup':'sitting')
      }
      return
    }
    if(this.docking){
      b.rest(dt)
      if(!this.docking.advance(dt,b,this.target))return
      if(this.docking.unloading){
        this.walkTime=0
        this.enter('return')
        this.pilot=autoPilot({x:exit.x,z:exit.z-2.55})
      }else{
        this.enter('fare')
        this.pilot=autoPilot(this.target)
      }
      this.docking=null
      return
    }
    const pilot=this.pilot!
    b.advance(dt,pilot)
    if(Math.hypot(b.x-pilot.berth.x,b.z-pilot.berth.z)>.22 || Math.abs(b.speed)>.18 || b.strokeAge<cycle)return
    if(this.phase==='return'){
      this.angle=b.heading
      b.reset()
      Object.assign(b,exit,{heading:this.angle})
      this.enter('moor')
    }else{
      this.docking=new Docking(b,this.onboard)
      this.enter(this.onboard?'unloading':'boarding')
    }
  }
}
