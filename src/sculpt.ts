export type V=[number,number,number]
const {sin,cos,PI}=Math
const buffer:number[]=[],indices:number[]=[]
export function collect(){
  const result={vertices:new Float32Array(buffer),indices:indices.slice()}
  buffer.length=indices.length=0
  return result
}
// Share each ring across its neighbours so the lighting follows the contour.
export function sweep(from:V,to:V,sections:number[][],col:number,sides=12){
  const [x,y,z]=from,dx=to[0]-x,dy=to[1]-y,dz=to[2]-z
  const length=Math.hypot(dx,dy,dz),l=Math.hypot(dy,dz)
  const a=dx/length,b=dy/length,c=dz/length
  const u:V=l?[l/length,-a*dy/l,-a*dz/l]:[0,1,0]
  const v:V=[u[1]*c-u[2]*b,u[2]*a-u[0]*c,u[0]*b-u[1]*a]
  let prev=0
  sections.forEach(([t,w,h=w],i)=>{
    const ring=buffer.length/6
    for(let j=0;j<sides;j++){
      const angle=2*PI*j/sides,m=cos(angle),n=sin(angle)
      const off=(k:number)=>u[k]*m*w+v[k]*n*h
      buffer.push(x+dx*t+off(0),y+dy*t+off(1),z+dz*t+off(2),col>>16,(col>>8)&255,col&255)
    }
    if(i)for(let j=0;j<sides;j++){
      const k=(j+1)%sides
      indices.push(prev+j,ring+k,prev+k,prev+j,ring+j,ring+k)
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
    oval(.16*s,.731,z-.133,.092,.103,.096,skin,18)
    limb([.16*s,.68,z-.125],[.106*s,1.14,.55],.094,.12,skin)
    sweep([.147*s,.82,z-.08],[.105*s,1.19,.54],[[0,0],[.01,.135,.141],[.85,.126,.152],[1,0]],navy)
  }
  oval(0,1.124,.535,.23,.145,.16,navy)
  function vest(x:number,y:number,z:number,col:number,k:number){
    const body=(t:number)=>[x,y+t*k,z-t*.26*k] as V
    sweep(body(0),body(.52),[[0,0],[.025,.19*k,.15*k],[.08,.22*k,.167*k],[.66,.25*k,.175*k],[.85,.238*k,.16*k],[.97,.18*k,.14*k],[1,.10*k,.09*k]],col,24)
    for(const t of [.12,.205])sweep(body(t),body(t+.043),[[0,.245*k,.18*k],[1,.249*k,.18*k]],0x192f44,24)
    for(const s of [-1,1]){
      const strap=[x+s*.15*k,y+.395*k,z+.036*k] as V
      limb([x+s*.15*k,y+.18*k,z+.107*k],strap,.021*k,.024*k,navy)
      limb(strap,[x+s*.15*k,y+.512*k,z-.03*k],.024*k,.021*k,navy)
      oval(x+s*.15*k,y+.31*k,z+.08*k,.028*k,.018*k,.019*k,0xffcb72)
    }
  }
  sweep([0,1.09,.54],[0,1.67,.37],[[0,.20,.14],[.06,.228,.17],[.17,.215,.16],[.73,.255,.162],[.92,.255,.15],[1,.09,.11]],teal,28)
  vest(0,1.25,.515,orange,1)
  limb([0,1.59,.43],[0,1.84,.37],.092,.078,skin)
  oval(0,1.88,.36,.125,.161,.14,skin,20)
  oval(.005,1.839,.297,.12,.093,.092,0x924e2c)
  oval(0,1.947,.387,.143,.138,.152,hair,20)
  for(let i=0;i<11;i++)oval(.105*sin(i*2.4),1.976+.021*sin(i*4),.39+.099*cos(i*2.4),.061,.08,.075,i%2?hair:0x743c25)
  for(let i=0;i<5;i++)sweep([-.1+i*.047,1.99,.43],[.005+i*.03,2.064,.28],
    [[0,.028],[.5,.057],[.86,.049],[1,.015]],i%2?hair:0x803e22)
  for(const s of [-1,1]){
    oval(s*.123,1.883,.38,.026,.043,.029,skin)
    limb([s*.125,1.914,.383],[s*.109,1.91,.261],.012,.013,navy)
    oval(s*.065,1.9,.232,.067,.041,.025,navy)
  }
  const grip:V=[.21,1.79,-.055],low:V=[.53,1.09,.237]
  function arm(s:number,elbow:V,hand:V){
    const shoulder:V=[s*.223,1.61,.385]
    limb(shoulder,elbow,.093,.069,skin)
    oval(...shoulder,.104,.11,.122,teal)
    limb(shoulder,shoulder.map((v,i)=>v+.66*(elbow[i]-v)) as V,.109,.099,teal)
    sweep(elbow,hand,[[0,.063],[.23,.076],[.44,.069],[.83,.046],[1,.044]],skin,18)
    oval(...elbow,.066,.069,.069,skin)
    oval(...hand,.061,.061,.054,skin,18)
    for(let j=-1;j<3;j++)oval(hand[0]+.038,hand[1]+j*.019-.01,hand[2]-.014,.028,.012,.034,skin)
  }
  arm(-1,[-.16,1.765,.018],grip)
  arm(1,[.412,1.35,.49],low)
  sweep(grip,[1.12,-.2,.775],[[0,.019],[.72,.019],[.78,.084],[.96,.101],[1,.065]],0x182c42)
  limb([.125,1.79,-.055],[.295,1.79,-.055],.023,.023,navy)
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
  oval(0,.565,-.906,.189,.251,.139,gold)
  vest(0,.47,-.839,0x287ce0,.83)
  oval(0,.965,-.95,.118,.15,.128,skin)
  for(let j=-4;j<=4;j++){
    const x=.034*j,z=-.735-.007*j*j
    const end:V=[x-.036,.674+.018*cos(j*2),z+.033]
    sweep(end,[x,1.045,z-.085],[[0,0],[.12,.036],[.34,.049],[.67,.045],[1,.032]],j%2?0x71331c:0x944524)
    oval(x-.014,.789+.02*sin(j*4),z+.014,.04,.074,.042,0x854125)
  }
  sweep([0,1.049,-.94],[.008,1.09,-.944],[[0,.22],[.32,.292],[.6,.296],[1,.17]],0xffdf95,48)
  oval(.012,1.117,-.94,.168,.104,.166,0xffcb76,24)
  sweep([0,1.073,-.94],[0,1.131,-.94],[[0,.172],[1,.168]],navy,24)
}
