import * as T from 'three'
import { passengerParts } from './sculpt'
import { surface } from './surface'
import { cycle, type Paddleboard } from './paddling'

const {smoothstep,lerp}=T.MathUtils
const {PI,sin,cos}=Math
const down=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0)
type Pier={x:number,z:number}

export class Boarding {
  elapsed=0
  private start:Pier
  private angle:number
  private turn:number
  constructor(player:Paddleboard){
    const {x,z,heading}=player
    this.start={x,z}
    this.angle=heading
    this.turn=Math.atan2(-sin(heading),cos(heading))
    player.speed=player.turn=0
    player.contact=false
  }
  // Bring the bow to the rail opening before the passenger leaves the pier.
  advance(dt:number,player:Paddleboard,pier:Pier){
    this.elapsed+=dt
    const t=smoothstep(this.elapsed,0,1.25)
    player.x=lerp(this.start.x,pier.x,t)
    player.z=lerp(this.start.z,pier.z+2.06,t)
    player.heading=this.angle+this.turn*t
    player.strokeAge=Math.min(cycle,player.strokeAge+dt)
    return this.elapsed>=3.55
  }
}

export function passengerRig(){
  const p=passengerParts()
  const mesh=(smooth:typeof p.head)=>surface({hard:new Float32Array(),smooth},'joint')
  const root=mesh(p.hips),body=mesh(p.trunk),head=mesh(p.head)
  root.add(body)
  body.add(head)
  head.position.set(0,.633,-.044)
  // surface converts vertex colours in place. Share the converted geometry.
  const limbs=[p.thigh,p.shin,p.foot,p.upper,p.lower,p.hand].map(mesh)
  const sides=[-1,1].map(s=>{
    const [thigh,shin,foot,upper,lower,hand]=limbs.map(part=>part.clone())
    hand.scale.x=s
    root.add(thigh,shin,foot,upper,lower,hand)
    return {s,thigh,shin,foot,upper,lower,hand}
  })
  const axis=new T.Vector3(),dir=new T.Vector3(),joint=new T.Vector3()
  const base=new T.Vector3(),pole=new T.Vector3(),seat=new T.Vector3()
  const facing=new T.Quaternion()
  function segment(part:T.Group,a:T.Vector3,b:T.Vector3,len:number){
    part.position.copy(a)
    part.scale.y=axis.subVectors(b,a).length()/len
    part.quaternion.setFromUnitVectors(down,axis.normalize())
  }
  // Solve the knee or elbow in the plane between the limb and its bend pole.
  function bend(first:T.Group,second:T.Group,end:T.Vector3,a:number,b:number){
    const d=dir.subVectors(end,base).length()
    dir.normalize()
    const along=(a*a-b*b+d*d)/(2*d)
    pole.addScaledVector(dir,-pole.dot(dir)).normalize()
    joint.copy(base).addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
    segment(first,base,joint,a)
    segment(second,joint,end,b)
  }
  function update(pier:Pier,sup:T.Group,time:number,elapsed:number){
    const lowerBody=smoothstep(elapsed,1.23,2.24)
    const turn=smoothstep(elapsed,2.03,3.32)
    const sit=smoothstep(elapsed,2.5,3.55)
    const reach=sin(PI*smoothstep(elapsed,.85,3.55))
    const lean=sin(PI*smoothstep(elapsed,.9,2.92))
    // Start perched on timber. The crouch and final seat are board-local,
    // so the passenger follows pitch, roll and heave through touchdown.
    root.position.set(pier.x,1.38,pier.z-.135)
    root.quaternion.setFromAxisAngle(up,PI)
    if(lowerBody>0){
      const load=sin(PI*smoothstep(elapsed,1.98,2.93))
      sup.position.y-=.036*load
      sup.rotation.x-=.024*load
      seat.set(0,.325+.435*(1-sit),-.875-.54*(1-turn))
      sup.localToWorld(seat)
      root.position.z+=.29*sin(PI*lowerBody)
      root.position.lerp(seat,lowerBody)
      facing.setFromAxisAngle(up,PI*(1-turn)).premultiply(sup.quaternion)
      root.quaternion.slerp(facing,lowerBody)
    }
    body.rotation.set(-.04-.37*lean+.017*sin(time*2.7),-.16*reach,.025*sin(time*1.6)+.09*reach)
    head.rotation.set(-.07-.14*reach+.03*cos(time*1.4),.23*sin(time*.95)+.48*reach,.054*sin(time*1.7))
    for(const {s,thigh,shin,foot,upper,lower,hand} of sides){
      const step=smoothstep(elapsed,2.42+s*.09,3.49+s*.05)
      base.set(s*.102,0,0)
      foot.position.set(s*(.126+.024*reach),lerp(-.48,-.49,lowerBody)+.432*sit,
        lerp(-.358,-.15,lowerBody)-(.406+s*.034)*step)
      foot.rotation.x=-.58*(1-lowerBody)
      pole.set(.34*s,1,-1)
      bend(thigh,shin,foot.position,.36,.35)
      base.set(s*.179,.438,-.009).applyQuaternion(body.quaternion)
      hand.position.set(s*(.271+.268*reach),-.085+.278*reach+s*.064*reach,
        .102+.098*lean-.25*reach*turn)
      hand.rotation.z=s*.62*reach
      pole.set(.45*s,-.14,1)
      bend(upper,lower,hand.position,.292,.27)
    }
  }
  return {root,update}
}
