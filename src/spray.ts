import * as T from 'three'
import { swell } from './sea'

// Each side has nine contact patches, from the upturned nose to the stern.
// The same pressure drives surface foam and the droplets above it.
export function boardSpray(){
  const pressure=Array.from({length:9},()=>new T.Vector2())
  const point=new T.Vector3(),pose=new T.Object3D()
  const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({color:0xe5faff}),128)
  drops.frustumCulled=false
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const pool=Array.from({length:drops.count},()=>({
    start:new T.Vector3(),velocity:new T.Vector3(),age:1,radius:0
  }))
  const last=new Float32Array(18),credit=new Float32Array(18)
  let next=0,seed=43,fresh=true
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  function reset(){
    for(const drop of pool)drop.age=1
    for(const p of pressure)p.set(0,0)
    credit.fill(0)
    fresh=true
  }
  function update(board:T.Group,speed:number,time:number,dt:number){
    if(!dt && !fresh)return
    for(const drop of pool)drop.age+=dt
    const heading=-board.rotation.y,s=Math.sin(heading),c=Math.cos(heading)
    for(let i=0;i<pressure.length;i++){
      const z=(i-4)*.24
      const width=.49*(1-z*z)**.4*(1+.12*z)
      const rocker=.09*Math.max(0,-z)**6
      for(let side=0;side<2;side++){
        const k=i*2+side,sign=side*2-1
        point.set(sign*width,rocker,2*z).applyQuaternion(board.quaternion).add(board.position)
        const water=swell(point.x,point.z,time)
        const wet=water-point.y
        const rise=fresh||!dt?0:Math.max(0,(wet-last[k])/dt)
        last[k]=wet
        const entry=Math.max(0,-z*Math.sign(speed))
        const drive=Math.abs(speed)*(.075+.24*entry*entry)
        const hit=T.MathUtils.smoothstep(wet,-.018,.07)*Math.min(1,drive+2.7*rise+Math.max(0,wet-.065)*6)
        const prev=pressure[i].getComponent(side)
        pressure[i].setComponent(side,Math.max(hit,prev*Math.exp(-dt*5)))
        credit[k]+=dt*hit*hit*36
        while(credit[k]>=1){
          credit[k]--
          const drop=pool[next++%pool.length]
          drop.age=random()*dt
          drop.radius=.007+.014*random()
          drop.start.set(point.x,water+.012,point.z)
          const across=sign*(.35+random()*.95)
          const forward=speed*(.16+.44*random())-.6*z
          drop.velocity.set(across*c+forward*s,.48+hit*(.65+random()),across*s-forward*c)
        }
      }
    }
    fresh=false
    drops.count=0
    for(const drop of pool){
      const t=drop.age
      if(t>=.46)continue
      pose.position.copy(drop.start).addScaledVector(drop.velocity,t)
      pose.position.y-=4.905*t*t
      if(pose.position.y<swell(pose.position.x,pose.position.z,time)){
        drop.age=1
        continue
      }
      const r=drop.radius*(1-t/.46)
      pose.scale.set(r,1.42*r,r)
      pose.updateMatrix()
      drops.setMatrixAt(drops.count++,pose.matrix)
    }
    drops.instanceMatrix.needsUpdate=true
  }
  return {drops,pressure,update,reset}
}
