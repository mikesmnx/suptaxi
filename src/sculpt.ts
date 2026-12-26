export type V=[number,number,number]
type Vertex=[...V,number,number,number]
const {sin,cos,PI}=Math
const buffer:number[]=[]
export function collect(){const result=new Float32Array(buffer);buffer.length=0;return result}
function color(p:V,col:number,light:number):Vertex{
  const shadow=Math.max(0,1-light)
  return [...p,(col>>16)*light/255+.045*shadow,((col>>8)&255)*light/255+.04*shadow,(col&255)*light/255+.18*shadow]
}
export function patch(a:Vertex,b:Vertex,c:Vertex,d:Vertex){
  buffer.push(...a,...b,...c,...a,...c,...d)
}
// Sweep elliptical sections along a local axis. Smooth light is baked at
// vertices so reflections and surfaces share the same warm rim and cool fill.
export function sweep(from:V,to:V,sections:number[][],col:number,sides=12){
  const [x,y,z]=from,dx=to[0]-x,dy=to[1]-y,dz=to[2]-z
  const length=Math.hypot(dx,dy,dz),l=Math.hypot(dy,dz)
  const a=dx/length,b=dy/length,c=dz/length
  const u:V=l?[l/length,-a*dy/l,-a*dz/l]:[0,1,0]
  const v:V=[u[1]*c-u[2]*b,u[2]*a-u[0]*c,u[0]*b-u[1]*a]
  let prev:Vertex[]=[]
  sections.forEach(([t,w,h=w],i)=>{
    const left=sections[Math.max(i-1,0)],right=sections[Math.min(i+1,sections.length-1)]
    const slope=(left[1]-right[1])/((right[0]-left[0])*length)
    const ring:Vertex[]=[]
    for(let j=0;j<sides;j++){
      const angle=2*PI*j/sides,m=cos(angle),n=sin(angle)
      const off=(k:number)=>u[k]*m*w+v[k]*n*h
      const normal=(k:number)=>u[k]*m+v[k]*n
      const light=(-.78*(normal(0)+a*slope)+.55*(normal(1)+b*slope)-.32*(normal(2)+c*slope))/Math.hypot(1,slope)
      ring.push(color([x+dx*t+off(0),y+dy*t+off(1),z+dz*t+off(2)],col,.72+.53*Math.max(0,light)+.19*light))
    }
    if(i)for(let j=0;j<sides;j++){
      const k=(j+1)%sides
      patch(prev[j],prev[k],ring[k],ring[j])
    }
    prev=ring
  })
}
export function oval(x:number,y:number,z:number,w:number,h:number,d:number,col:number,n=12){
  const rings=Array.from({length:n/2+1},(_,i)=>{
    const a=2*PI*i/n
    return [(1-cos(a))/2,w*sin(a),d*sin(a)]
  })
  sweep([x,y-h,z],[x,y+h,z],rings,col,n)
}
export function limb(a:V,b:V,w:number,r:number,col:number){
  sweep(a,b,[[0,0],[.04,w*.87],[.14,w],[.52,(w+r)*.52],[.93,r],[1,0]],col)
}
export function crew(){
  const skin=0xffb276,navy=0x143050,teal=0x0498ad,hair=0x60301e,orange=0xff7814
  // Driver faces local -Z. Feet stay on the deck as the board rocks.
  for(const s of [-1,1]){
    const z=.56-.085*s
    oval(.185*s,.252,z-.06,.063,.049,.153,skin)
    limb([.18*s,.25,z],[.16*s,.745,z-.145],.053,.089,skin)
    oval(.17*s,.56,z-.08,.078,.15,.077,skin)
    limb([.16*s,.68,z-.125],[.106*s,1.14,.55],.094,.12,skin)
    sweep([.147*s,.82,z-.08],[.105*s,1.19,.54],[[0,0],[.01,.135,.141],[.85,.126,.152],[1,0]],navy)
  }
  oval(0,1.124,.535,.23,.145,.16,navy)
  function vest(x:number,y:number,z:number,col:number,k:number){
    const body=(t:number)=>[x,y+t*k,z-t*.16*k] as V
    sweep(body(0),body(.52),[[0,0],[.03,.22*k,.16*k],[.65,.255*k,.165*k],[.9,.252*k,.145*k],[1,.145*k,.1*k]],col,24)
    for(const t of [.084,.205])sweep(body(t),body(t+.043),[[0,.245*k,.18*k],[1,.249*k,.18*k]],0x192f44,24)
    for(const s of [-1,1]){
      const strap=[x+s*.15*k,y+.395*k,z+.073*k] as V
      limb([x+s*.15*k,y+.18*k,z+.112*k],strap,.021*k,.024*k,navy)
      limb(strap,[x+s*.15*k,y+.512*k,z+.003*k],.024*k,.021*k,navy)
      oval(x+s*.15*k,y+.31*k,z+.102*k,.028*k,.018*k,.019*k,0xffcb72)
    }
  }
  oval(0,1.351,.418,.206,.255,.128,teal)
  vest(0,1.22,.518,orange,1)
  limb([0,1.59,.43],[0,1.84,.37],.092,.078,skin)
  oval(0,1.88,.36,.125,.161,.14,skin,20)
  oval(0,1.947,.387,.143,.138,.152,hair,20)
  for(let i=0;i<11;i++)oval(.105*sin(i*2.4),1.976+.021*sin(i*4),.39+.099*cos(i*2.4),.061,.08,.075,i%2?hair:0x743c25)
  for(const s of [-1,1]){
    oval(s*.123,1.883,.38,.026,.043,.029,skin)
    limb([s*.125,1.914,.383],[s*.109,1.91,.261],.012,.013,navy)
    oval(s*.065,1.9,.232,.067,.041,.025,navy)
  }
  const grip:V=[.18,1.79,.335],low:V=[.51,1.09,.49]
  function arm(s:number,elbow:V,hand:V){
    const shoulder:V=[s*.223,1.61,.385]
    limb(shoulder,elbow,.093,.069,skin)
    oval(...shoulder,.104,.11,.122,teal)
    limb(shoulder,shoulder.map((v,i)=>v+.66*(elbow[i]-v)) as V,.109,.099,teal)
    limb(elbow,hand,.072,.044,skin)
    oval(...elbow,.066,.069,.069,skin)
    oval(...hand,.06,.065,.055,skin)
  }
  arm(-1,[-.24,1.56,.04],grip)
  arm(1,[.331,1.278,.609],low)
  sweep(grip,[1.12,-.2,.775],[[0,.019],[.72,.019],[.78,.084],[.96,.101],[1,.065]],0x182c42)
  limb([.095,1.79,.335],[.265,1.79,.335],.023,.023,navy)
  // Passenger
  const gold=0xffc42b
  oval(0,.325,-.875,.215,.126,.18,0x366193)
  for(const s of [-1,1]){
    limb([s*.114,.33,-.88],[s*.22,.54,-1.23],.104,.081,skin)
    limb([s*.22,.52,-1.22],[s*.08,.267,-1.44],.076,.054,skin)
    limb([s*.1,.33,-.88],[s*.193,.45,-1.09],.119,.104,0x4376ab)
    limb([s*.2,.748,-.88],[s*.28,.252,-.748],.057,.04,skin)
    oval(s*.28,.238,-.726,.05,.028,.08,skin)
    oval(s*.196,.735,-.88,.086,.128,.09,gold)
  }
  oval(0,.607,-.906,.153,.243,.105,gold)
  vest(0,.41,-.839,0x287ce0,.83)
  oval(0,.965,-.95,.118,.15,.128,skin)
  for(let j=-3;j<=3;j++)oval(.043*j,.847,-.746-.009*j*j,.052,.222-.01*Math.abs(j),.068,j%2?hair:0x8c4a24)
  oval(0,1.066,-.94,.294,.03,.287,0xffd28a,32)
  oval(0,1.117,-.94,.168,.104,.166,0xffcb76,24)
  sweep([0,1.073,-.94],[0,1.131,-.94],[[0,.172],[1,.168]],navy,24)
}
