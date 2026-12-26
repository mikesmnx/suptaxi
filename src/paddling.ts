import { landings, scenePoint, segments, shore } from './route'

export type Side='left'|'right'
export const startHeading=.27
const coast=shore.map(scenePoint)
const step=1/120
const obstacles=[
  ...segments.map(({a,b})=>({a,b,width:1.55})),
  ...coast.slice(1).map((b,i)=>({a:coast[i],b,width:2.2}))
]

// The 2 m turning radius encloses the 4 m board even while pivoting at a pier.
export function blocked(x:number,z:number){
  if(x < -232 || x > 54 || z > 96)return true
  for(const p of landings){
    const dx=Math.max(0,Math.abs(p.x-x)-4),dz=Math.max(0,Math.abs(p.z-z)-2.2)
    if(dx*dx+dz*dz<4)return true
  }
  for(const {a,b,width} of obstacles){
    const dx=b.x-a.x,dz=b.z-a.z
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)))
    if((x-a.x-dx*t)**2+(z-a.z-dz*t)**2<(2+width)**2)return true
  }
  return false
}

export class Paddleboard {
  x=0
  z=0
  heading=startHeading
  speed=0
  turn=0
  contact=false
  travelView=0
  private remainder=0
  private repeat=0
  private pending=new Set<Side>()
  private held=new Map<string,Side>()

  reset(){
    this.clear()
    this.x=this.z=this.speed=this.turn=this.remainder=this.travelView=0
    this.heading=startHeading
    this.contact=false
  }
  press(id:string,side:Side){
    if(this.held.has(id))return
    this.held.set(id,side)
    this.pending.add(side)
  }
  release(id:string){this.held.delete(id)}
  clear(){
    this.held.clear()
    this.pending.clear()
    this.repeat=0
  }
  advance(seconds:number){
    this.remainder+=seconds
    while(this.remainder+1e-10>=step){
      this.remainder-=step
      this.tick()
    }
  }
  private tick(){
    this.repeat=Math.max(0,this.repeat-step)
    if(this.repeat<=0 && (this.pending.size||this.held.size)){
      const strokes=new Set([...this.pending,...this.held.values()])
      this.pending.clear()
      if(!this.travelView)this.travelView=.001
      this.speed=Math.min(4.5,this.speed+1.18)
      this.turn+=strokes.size===2?0:strokes.has('left')?1.12:-1.12
      this.repeat=.42
    }
    if(this.travelView)this.travelView=Math.min(1,this.travelView+step/1.1)
    this.heading+=this.turn*step
    this.turn*=Math.exp(-4.4*step)
    this.speed*=Math.exp(-.73*step)
    if(this.speed<.015){this.speed=0;return}
    const x=this.x+Math.sin(this.heading)*this.speed*step
    const z=this.z-Math.cos(this.heading)*this.speed*step
    this.contact=blocked(x,z)
    if(this.contact){this.speed=0;return}
    this.x=x
    this.z=z
  }
}
