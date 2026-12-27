import { blocked, catchTime, exitTime, drag, thrust, type AutoStroke, type Paddleboard } from './paddling'
import { stationBerth, stationDistance } from './route'

type Point={x:number,z:number}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

// Integrate a smooth 1x -> 6x playback ramp over five real seconds.
// One clock drives the physical simulation and all scene animations.
const maxRate=6
const rampSeconds=5
const approachMetres=8
const smooth=(t:number)=>t*t*(3-2*t)
const integral=(t:number)=>t+(maxRate-1)*(t**3-.5*t**4)
export class AutoClock {
  private pilot?:ReturnType<typeof autoPilot>
  private elapsed=0
  rate=1
  advance(seconds:number,board:Pick<Paddleboard,'x'|'z'|'manualFast'>,pilot?:ReturnType<typeof autoPilot>){
    if(this.pilot!==pilot){
      this.pilot=pilot
      this.elapsed=0
      this.rate=1
    }
    if(!pilot){
      this.rate=board.manualFast?3:1
      return seconds*this.rate
    }
    if(seconds===0)return 0
    const ramp=Math.min(seconds,rampSeconds-this.elapsed)
    const start=this.elapsed/rampSeconds
    this.elapsed+=ramp
    const end=this.elapsed/rampSeconds
    // Ease playback back toward real time at the actual stopping point.
    // The pilot still handles braking in simulation time.
    const remaining=Math.min(1,distance(board,pilot.berth)/approachMetres)
    const limit=1+(maxRate-1)*smooth(remaining)
    this.rate=Math.min(limit,1+(maxRate-1)*smooth(end))
    const elapsed=rampSeconds*(integral(end)-integral(start))+maxRate*(seconds-ramp)
    return Math.min(elapsed,limit*seconds)
  }
}

function clear(a:Point,b:Point){
  const n=Math.ceil(distance(a,b)*4)
  for(let i=1;i<=n;i++){
    if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false
  }
  return true
}

// Most trips only need the seaward approach. If Auto takes over behind a
// breakwater or pier, search nearby water for a clear line out.
function route(start:Point,goal:Point):Point[]{
  if(clear(start,goal))return [goal]
  type Node=Point & {previous?:Node,remaining:number}
  const frontier:Node[]=[{x:start.x,z:start.z,remaining:distance(start,goal)}]
  const seen=new Set<string>()
  while(frontier.length){
    const node=frontier.pop()!
    if(node.previous && clear(node,goal)){
      const path=[goal]
      let child=node
      for(let p:Node|undefined=node.previous;p;p=p.previous){
        if(!clear(p,path[0]))path.unshift(child)
        child=p
      }
      return path
    }
    for(const [dx,dz] of [[2,0],[-2,0],[0,2],[0,-2]]){
      const x=node.x+dx,z=node.z+dz
      const key=Math.round(x)+','+Math.round(z)
      if(seen.has(key) || !clear(node,{x,z}))continue
      seen.add(key)
      frontier.push({x,z,previous:node,remaining:distance({x,z},goal)})
    }
    frontier.sort((a,b)=>b.remaining-a.remaining)
  }
  return []
}

export function autoPilot(destination:Point){
  const berth={x:destination.x,z:destination.z+2.55}
  const approach={x:destination.x,z:destination.z+9}
  return navigate(berth,approach,false)
}

const stationExit={x:stationBerth.x,z:stationBerth.z+6}
export function stationPilot(){
  return navigate(stationBerth,stationExit,true)
}

export function stopAtStation(board:Paddleboard){
  if(stationDistance(board)>.4 || Math.abs(board.speed)>.3)return false
  board.speed=board.turn=0
  board.contact=false
  return true
}

function navigate(berth:Point,approach:Point,align:boolean){
  let path:Point[]|undefined
  let strokes=0
  const steer=(board:Paddleboard):AutoStroke|undefined=>{
    if(!path || board.contact){
      // Brake a moving takeover with a counterstroke. Match the speed
      // expected at mid-pull so the blade doesn't reverse the board.
      if(Math.abs(board.speed)>.12){
        const speed=board.speed*Math.exp(-drag*(catchTime+exitTime)/2)
        return {side:board.side,yaw:0,power:Math.max(-1,Math.min(1,-speed/thrust))}
      }
      if(Math.abs(board.speed)>.015 || Math.abs(board.turn)>.002)return
      board.contact=false
      const finalLeg=!align || (Math.abs(board.x-berth.x)<1.2 && board.z<=approach.z)
      // Exit between the waiting boards before turning across the station.
      if(!align && stationDistance(board)<4 && clear(board,stationExit)){
        path=[stationExit,...(clear(stationExit,berth)?[]:route(stationExit,approach))]
      }else{
        path=finalLeg && clear(board,berth)?[]:route(board,approach)
      }
      path.push(berth)
    }
    if(!path.length)return
    if(distance(board,path[0])<.09 && board.speed<.06){
      path.shift()
      if(!path.length)return
    }
    const next=path[0]
    const bearing=Math.atan2(next.x-board.x,board.z-next.z)
    const error=bearing-board.heading
    const yaw=Math.atan2(Math.sin(error),Math.cos(error))
    if(Math.abs(yaw)>.025){
      // Pivot before driving forward so the bow clears the platform.
      if(board.speed>.06)return
      return {side:yaw>0?'left':'right',yaw:Math.max(-.55,Math.min(.55,yaw)),power:0}
    }
    // With exponential drag the remaining glide is speed / drag.
    // Feather the last stroke and coast into docking range.
    const power=(distance(board,next)*drag-board.speed)/thrust
    if(power<.025)return
    return {side:strokes++%6<3?'left':'right',yaw,power:Math.min(1,power)}
  }
  return Object.assign(steer,{berth})
}
