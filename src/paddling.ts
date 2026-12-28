import { yacht, beach, reefs, lookouts, landings, wildlife, scenePoint, segments, shore, station, waitingBoards, pierAxis, westLimit, offshoreLimit } from './route'

export type Side='left'|'right'
export type AutoStroke={side:Side,yaw:number,power:number}
export const drag=.73,thrust=1.36
type Press={side:Side|'both',released:boolean,reverse?:boolean}
export const startHeading=.27
const coast=shore.map(scenePoint)
const step=1/120
export const switchTime=.1,catchTime=.2,exitTime=.54,cycle=.65
const shoreEdges=[beach,...lookouts]
const platforms=[...landings,...wildlife]
const obstacles=[
  ...shoreEdges.flatMap(path=>path.slice(1).map((b,i)=>({a:path[i],b,width:0}))),
  ...reefs.flatMap(path=>path.slice(1).map((b,i)=>({a:path[i],b,width:2.1}))),
  ...segments.map(({a,b,halfWidth})=>({a,b,width:halfWidth+.05})),
  ...coast.slice(1).map((b,i)=>({a:coast[i],b,width:2.2}))
]

// Vector from a box's nearest point to the board centre, within its clearance.
function boxContact(x:number,z:number,halfX:number,halfZ:number,radius:number){
  const dx=x-Math.max(-halfX,Math.min(halfX,x))
  const dz=z-Math.max(-halfZ,Math.min(halfZ,z))
  if(dx*dx+dz*dz<radius*radius)return {dx,dz}
}

// The 2 m turning radius encloses the 4 m board even while pivoting at a pier.
function contactNormal(x:number,z:number){
  if(x<westLimit)return {dx:1,dz:0}
  if(x>421)return {dx:-1,dz:0}
  if(z>offshoreLimit)return {dx:0,dz:-1}
  if(z<landings[0].z && x<pierAxis(z))return {dx:1,dz:pierAxis(0)-pierAxis(1)}
  // Rounded clearance around the stern, beam and narrowing bow.
  if(Math.abs(x-yacht.x)<6 && z>yacht.z-27){
    const hull=boxContact(x-yacht.x,z-yacht.z+9,3.55,9,2)
    if(hull)return hull
    const bow=boxContact(x-yacht.x,z-yacht.z+20.5,2.1,2.6,2)
    if(bow)return bow
  }
  if(Math.abs(x-station.x)<8 && Math.abs(z-station.z)<8){
    const hit=boxContact(x-station.x,z-station.z,3.2,2,2)
    if(hit)return hit
    for(const p of waitingBoards){
      const board=boxContact(x-p.x,z-p.z,0,2,2.8)
      if(board)return board
    }
  }
  for(const edge of shoreEdges){
    if(x<edge[0].x || x>edge.at(-1)!.x)continue
    for(let i=1;i<edge.length;i++){
      const a=edge[i-1],b=edge[i]
      if(x<a.x || x>b.x)continue
      const t=(x-a.x)/(b.x-a.x)
      if(z<a.z+t*(b.z-a.z))return {dx:a.z-b.z,dz:b.x-a.x}
    }
  }
  for(const p of platforms){
    const hit=boxContact(x-p.x,z-p.z,4,2.2,2)
    if(hit)return hit
  }
  for(const {a,b,width} of obstacles){
    const dx=b.x-a.x,dz=b.z-a.z
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)))
    const nx=x-a.x-dx*t,nz=z-a.z-dz*t
    if(nx*nx+nz*nz<(2+width)**2)return {dx:nx,dz:nz}
  }
}

export function blocked(x:number,z:number){
  return !!contactNormal(x,z)
}

export class Paddleboard {
  onBump?:()=>void
  windDrag=0
  onBladeEntry?:(power:number)=>void
  motor=false
  manualFast=false
  stamina=100
  private resting=0
  private strength=1
  rest(seconds:number){
    // Ignore the short gap between strokes, including a change of side.
    const recovery=Math.max(0,seconds-(.5-this.resting))
    this.resting=Math.min(.5,this.resting+seconds)
    this.stamina=Math.min(100,this.stamina+4*recovery)
  }
  x=0
  z=0
  heading=startHeading
  speed=0
  turn=0
  contact=false
  travelView=0
  private remainder=0
  strokeAge=cycle
  side:Side='right'
  previousSide:Side='right'
  reverse=false
  private straight=false
  private straightIndex=0
  private pending:Press[]=[]
  private held=new Map<string,Press>()
  private firstPress?:Press
  private steering=1
  private standardStroke?:'pivot'|'steer'
  private turnSide?:Side
  private turnTap?:Side
  private guided?:AutoStroke

  reset(){
    this.clear()
    this.stamina=100
    this.resting=0
    this.x=this.z=this.speed=this.turn=this.remainder=this.travelView=0
    this.guided=undefined
    this.heading=startHeading
    this.strokeAge=cycle
    this.side=this.previousSide='right'
    this.reverse=this.straight=false
    this.contact=false
  }
  // S alone repeats without queuing a tap. A side key can take over
  // before the next simulation step without leaving a second stroke.
  holdBack(id:string,side:Press['side']){
    this.hold(id,side,true,side==='both')
  }
  backstroke(side:Side){
    // A direction may arrive after S started the reach but before entry.
    if(this.reverse && this.straight && !this.guided && this.strokeAge<catchTime){
      this.straight=false
      this.side=side
      return
    }
    if(this.pending.length<3)this.pending.push({side,released:true,reverse:true})
  }
  reverseHeld(id:string,side?:Side){
    const press=this.held.get(id)
    if(!press || press.side==='both')return
    this.held.delete(id)
    const back=side??press.side
    if(this.pending.includes(press)){
      press.side=back
      press.reverse=true
    }else if(this.strokeAge<catchTime && this.side===press.side && !this.straight){
      this.side=back
      this.reverse=true
    }else this.backstroke(back)
  }
  press(id:string,side:Press['side'],reverse=false){
    this.hold(id,side,reverse)
  }
  redirect(id:string,side:Side,reverse:boolean){
    const press=this.held.get(id)
    if(!press)return
    // Change the next stroke without interrupting a pull already in the water.
    press.side=side
    press.reverse=reverse
  }
  // Keep a brief keyboard tap until the next stroke, even between frames.
  steer(side:Side|undefined){
    this.turnSide=side
    if(side)this.turnTap=side
  }
  private hold(id:string,side:Press['side'],reverse:boolean,repeatOnly=false){
    if(this.held.has(id))return
    const press={side,released:false,reverse}
    const opposite=side!=='both' && Array.from(this.held.values()).find(p=>p.reverse===reverse && p.side!=='both' && p.side!==side)
    this.held.set(id,press)
    if(repeatOnly || (side==='both' && this.held.size>1))return
    if(opposite){
      // Merge the two thumbs while queued or during the reach, before blade entry.
      const index=this.pending.indexOf(opposite)
      if(index>=0)this.pending[index]={side:'both',released:false,reverse}
      else if(this.strokeAge<catchTime && this.reverse===reverse && !this.guided){
        this.straight=true
        if(!reverse)this.straightIndex=this.side==='left'?1:4
      }
      return
    }
    // Buffer a short sequence of discrete taps in order, even between frames.
    if(this.pending.length<3)this.pending.push(press)
  }
  release(id:string){
    const press=this.held.get(id)
    if(press)press.released=true
    this.held.delete(id)
    if(!this.held.size)this.straightIndex=0
  }
  clear(){
    this.manualFast=false
    this.turnSide=this.turnTap=undefined
    this.held.clear()
    this.pending.length=0
    this.straightIndex=0
  }
  advance(seconds:number,pilot?:(board:Paddleboard)=>AutoStroke|undefined){
    this.remainder+=seconds
    while(this.remainder+1e-10>=step){
      this.remainder-=step
      if(this.strokeAge>=cycle && pilot){
        const stroke=pilot(this)
        if(stroke){
          this.guided=stroke
          this.standardStroke=undefined
          this.previousSide=this.side
          this.side=stroke.side
          this.reverse=stroke.power<0
          this.strokeAge=this.side===this.previousSide?0:-switchTime
        }
      }
      this.tick()
    }
  }
  private tick(){
    const turn=this.turnTap??this.turnSide
    if(this.strokeAge>=cycle && (turn||this.pending.length||this.held.size)){
      this.guided=undefined
      this.turnTap=undefined
      this.standardStroke=undefined
      this.firstPress=this.pending.shift()
      const tap=this.firstPress?.side
      const held=Array.from(this.held.values())
      const backing=held.filter(p=>p.reverse)
      const strokes=new Set((backing.length?backing:held).map(p=>p.side))
      this.reverse=this.firstPress ? !!this.firstPress.reverse : backing.length>0
      this.previousSide=this.side
      const straightHold=strokes.has('left')===strokes.has('right')
      this.straight=!turn && (tap==='both'||(!tap && straightHold))
      if(turn){
        this.standardStroke=this.firstPress || held.length?'steer':'pivot'
        this.straightIndex=0
        this.side=this.reverse?turn:turn==='left'?'right':'left'
      }else if(this.straight){
        if(this.reverse){
          this.side=this.previousSide==='right'?'left':'right'
        }else{
          this.side=this.straightIndex<3?'left':'right'
          this.straightIndex=(this.straightIndex+1)%6
        }
      }else{
        this.straightIndex=0
        this.side=tap && tap!=='both'?tap:(strokes.has('left')?'left':'right')
      }
      // Allow time to swap hands before the reach. The pull retains its cadence.
      this.strokeAge=this.side===this.previousSide?0:-switchTime
    }
    const before=this.strokeAge
    this.strokeAge=Math.min(cycle,before+step)
    if(before>=cycle)this.rest(step)
    else this.resting=0
    // Charge once at water entry. Keep the strength fixed through the pull.
    if(before<=catchTime && this.strokeAge>catchTime){
      this.strength=.6+.4*Math.min(1,this.stamina/20)
      const power=this.guided?.power ?? (this.reverse ? -1 : this.strength)
      this.onBladeEntry?.(Math.min(power,this.strength))
      const assisted=this.motor && !this.guided && !this.reverse && this.standardStroke!=='pivot'
      const cost=this.guided || this.manualFast ? .5 : .25
      this.stamina=Math.max(0,this.stamina-cost*(assisted ? .75 : 1))
    }
    // Keep the tap threshold independent of the side-change animation.
    const threshold=catchTime-(this.side===this.previousSide?0:switchTime)
    if(before<threshold && this.strokeAge>=threshold){
      // A stationary sweep turns about 25 degrees. Use a smaller arc under way.
      if(this.standardStroke)this.steering=this.standardStroke==='pivot'?1.7:1
      else this.steering=this.reverse?1:this.firstPress?.released?1.2:1/3
    }
    if(before<exitTime && this.strokeAge>catchTime){
      if(!this.travelView)this.travelView=.001
      // Integrate the pull over the submerged part of the stroke. Thrust
      // builds after entry, peaks halfway through and fades at the exit.
      const t=(Math.min(exitTime,this.strokeAge)+Math.max(before,catchTime))*.5
      const phase=(t-catchTime)/(exitTime-catchTime)
      const force=6*phase*(1-phase)*step/(exitTime-catchTime)
      const power=this.guided?.power??(this.reverse?-1:1)
      // Limit forward effort only. Preserve braking, steering and feathered
      // Auto strokes for accurate docking when the paddler is tired.
      const impulse=(this.speed<0?power:Math.min(power,this.strength))*force
      const assist=this.motor && !this.guided && !this.reverse?1.2:1
      if(this.standardStroke!=='pivot')this.speed=Math.max(-4.5,Math.min(4.5,this.speed+thrust*impulse*assist))
      // A sweep turns the SUP only while the blade is submerged.
      if(this.guided)this.heading+=this.guided.yaw*force
      else if(!this.straight)this.turn+=(this.side==='left'?1.12:-1.12)*power*force*this.steering
    }
    if(this.travelView)this.travelView=Math.min(1,this.travelView+step/1.1)
    this.heading+=this.turn*step
    this.turn*=Math.exp(-4.4*step)
    // Strong wind blows east. Only moving west adds resistance, never
    // displacing a stopped board or reversing its travel during docking.
    const headwind=this.windDrag*Math.max(0,-Math.sin(this.heading)*Math.sign(this.speed))
    const impactSpeed=Math.abs(this.speed)
    this.speed*=Math.exp(-drag*(1+headwind*(this.motor ? .05 : .18))*step)
    if(Math.abs(this.speed)<.015){this.speed=0;return}
    let vx=Math.sin(this.heading)*this.speed,vz=-Math.cos(this.heading)*this.speed
    const hit=contactNormal(this.x+vx*step,this.z+vz*step)
    if(hit && !this.contact && impactSpeed>.15)this.onBump?.()
    this.contact=!!hit
    if(hit){
      // Project this step onto the tangent. Repeatedly projecting scalar
      // speed would drain momentum on every tick of a sustained brush.
      const {dx,dz}=hit
      const normal=(vx*dx+vz*dz)/(dx*dx+dz*dz)
      if(!Number.isFinite(normal) || normal>=0){this.speed=0;return}
      vx-=normal*dx
      vz-=normal*dz
      // Stop on steep impacts or when a second face blocks the slide.
      if(vx*vx+vz*vz < .5*this.speed*this.speed || blocked(this.x+vx*step,this.z+vz*step)){
        this.speed=0
        return
      }
    }
    this.x+=vx*step
    this.z+=vz*step
  }
}
