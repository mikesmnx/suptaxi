export const paddleLength=2.04
export type V=[number,number,number]
const {sin,cos,PI}=Math
const buffer:number[]=[],indices:number[]=[]
export function collect(){
  const result={vertices:new Float32Array(buffer),indices:indices.slice()}
  buffer.length=indices.length=0
  return result
}
// Share each ring across its neighbours so the lighting follows the contour.
export function sweep(from:V,to:V,sections:number[][],col:number,sides=12,roll=0){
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
      const off=(k:number)=>u[k]*(m*w*cos(roll)-n*h*sin(roll))+v[k]*(n*h*cos(roll)+m*w*sin(roll))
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
// Cross-sections in ascending height, with a moving centre for bent limbs.
// Width and depth are independent so the silhouette survives a camera orbit.
type Section=[number,number,number,number,number]
function contour(rows:Section[],color:number,tilt=0){
  const sides=24
  for(const [row,[x,y,z,w,d]] of rows.entries()){
    const base=buffer.length/6
    for(let i=0;i<sides;i++){
      const a=i*2*PI/sides,dx=w*cos(a)
      buffer.push(x+dx,y+tilt*dx,z+d*sin(a),color>>16,(color>>8)&255,color&255)
      if(row>0){
        const j=base+i,k=base+(i+1)%sides
        indices.push(j-sides,j,k,k,k-sides,j-sides)
      }
    }
  }
}

function legs(s:number,skin:number,navy:number){
  const x=.21*s,z=.57-.104*s
  // A planted heel, arch and low toe box rather than a round-ended foot.
  contour([[x,.21,z-.063,.062,.137],[x,.222,z-.068,.07,.15],
    [x,.25,z-.066,.066,.148],[x,.267,z-.052,.061,.116],
    [x,.30,z-.01,.05,.07],[x,.34,z,.046,.048]],skin)
  contour([[x,.26,z,.048,.052],[x,.32,z,.05,.05],
    [x,.42,z-.02,.046,.055],[x,.54,z-.047,.069,.079],
    [x,.607,z-.07,.081,.087],[x,.68,z-.105,.072,.077],
    [x,.727,z-.13,.069,.078],[x,.77,z-.127,.083,.086],
    [.186*s,.85,z-.09,.099,.107],[.172*s,.88,z-.09,.068,.075]],skin)
  const front=z-.095
  contour([[.19*s,.802,front,.098,.104],[.19*s,.81,front,.12,.13],
    [.186*s,.834,front,.121,.133],[.18*s,.851,front,.117,.127],
    [.158*s,.954,(front+.54)/2,.133,.154],[.112*s,1.044,.535,.127,.175],
    [.103*s,1.068,.54,.098,.132],[.092*s,1.078,.54,.084,.112]],navy)
  limb([.30*s,.826,front],[.237*s,1.04,.55],.005,.004,0x446089)
}

function vest(x:number,y:number,z:number,col:number,k:number){
  const navy=0x20345a
  const body=(t:number)=>[x,y+t*k,z-t*.26*k] as V
  sweep(body(0),body(.52),[[0,0],[.025,.19*k,.15*k],[.08,.22*k,.167*k],[.66,.25*k,.175*k],[.85,.238*k,.16*k],[.97,.18*k,.14*k],[1,.10*k,.09*k]],col,24)
  for(const t of [.135])sweep(body(t),body(t+.043),[[0,.245*k,.18*k],[1,.249*k,.18*k]],0x192f44,24)
  for(const s of [-1,1]){
    oval(x+s*.138*k,y+.151*k,z+.115*k,.035*k,.033*k,.021*k,0x112036)
    const strap=[x+s*.15*k,y+.395*k,z+.022*k] as V
    limb([x+s*.15*k,y+.18*k,z+.088*k],strap,.021*k,.024*k,navy)
    limb(strap,[x+s*.15*k,y+.512*k,z-.03*k],.024*k,.021*k,navy)
    oval(x+s*.15*k,y+.31*k,z+.054*k,.028*k,.018*k,.019*k,0xffcb72)
  }
}

export function crew(){
  const skin=0xffa66a,navy=0x20345a,teal=0x0396a8,hair=0x46241d,orange=0xff7010
  for(const s of [-1,1])legs(s,skin,navy)
  contour([[0,.947,.51,.117,.122],[0,1.001,.53,.213,.171],[0,1.052,.542,.238,.177],[0,1.071,.541,.212,.142],[0,1.087,.53,.198,.136]],navy)
  contour([[0,1.048,.544,.247,.185],[0,1.08,.54,.244,.191],
    [0,1.096,.54,.239,.186],[0,1.122,.536,.223,.171],
    [.006,1.17,.52,.227,.168],[.014,1.24,.49,.204,.153],
    [.04,1.5,.4,.226,.155],[.045,1.598,.36,.25,.147],
    [.05,1.652,.35,.212,.133],[.065,1.69,.325,.104,.096]],teal)
  vest(.025,1.222,.49,orange,.93)
  limb([.048,1.59,.36],[.086,1.815,.278],.091,.074,skin)
  sweep([.047,1.647,.36],[.058,1.692,.339],[[0,.127],[.7,.117],[1,.104]],0x075667,24)
  // Rotate the head toward the paddling side around the neck.
  const headStart=buffer.length
  contour([[0,1.756,.315,.059,.084],[0,1.79,.335,.098,.119],
    [0,1.87,.349,.124,.144],[0,1.965,.36,.124,.133],[0,2.01,.36,.08,.105]],skin)
  oval(0,1.807,.266,.102,.069,.083,0x773b27,22)
  oval(0,1.955,.376,.143,.143,.155,hair,26)
  oval(0,1.893,.424,.115,.101,.101,hair,24)
  for(let i=0;i<8;i++){
    const y=1.863+i*.023,w=.109+.034*sin(i*.43)
    sweep([-w,y,.368],[w,y+.044,.35],[[0,.013],[.18,.047],[.5,.052],[.84,.041],[1,.012]],i%2?hair:0x603322,16)
    oval(-.035+.013*i,y,.478,.093,.027,.039,i%2?0x5f3223:0x703821,16)
  }
  for(let i=0;i<5;i++)sweep([-.11+.035*i,2,.365],[.027+i*.028,2.08,.245],
    [[0,.026],[.5,.057],[.85,.049],[1,.01]],i%2?hair:0x713720,20)
  for(const s of [-1,1]){
    oval(s*.123,1.883,.38,.026,.043,.029,skin)
    limb([s*.125,1.914,.383],[s*.109,1.91,.261],.012,.013,navy)
    oval(s*.065,1.9,.232,.067,.041,.025,navy)
  }
  for(let i=headStart;i<buffer.length;i+=6){
    const x=buffer[i],z=buffer[i+2]-.36
    buffer[i]=.092+x*cos(.24)-z*sin(.24)
    buffer[i+2]=.266+z*cos(.24)+x*sin(.24)
  }
}

export function passenger(){
  const gold=0xffc42b,skin=0xffa66a,hair=0x46241d
  oval(0,.325,-.875,.219,.126,.191,0x4675a1,28)
  for(const s of [-1,1]){
    limb([s*.114,.33,-.88],[s*.22,.54,-1.23],.104,.081,skin)
    limb([s*.22,.52,-1.22],[s*.08,.267,-1.44],.076,.054,skin)
    limb([s*.1,.33,-.88],[s*.193,.45,-1.09],.119,.104,0x4376ab)
    oval(s*.21,.522,-1.222,.087,.09,.089,skin,22)
    const shoulder:V=[s*.18,.786,-.908],elbow:V=[s*.223,.491,-.846]
    const wrist:V=[s*.292,.258,-.776]
    sweep(shoulder,elbow,[[0,.048],[.2,.064],[.54,.06],[1,.043]],skin,20)
    oval(...elbow,.045,.045,.044,skin,18)
    sweep(elbow,wrist,[[0,.042],[.27,.052],[.8,.032],[1,.026]],skin,18)
    oval(s*.306,.238,-.757,.048,.027,.059,skin,22)
    for(let i=0;i<4;i++)limb([s*.31,.24,-.789+i*.019],[s*(.372-.009*Math.abs(1-i)),.221,-.788+i*.022],.012,.009,skin)
    oval(s*.166,.774,-.917,.061,.084,.085,gold,20)
  }
  contour([[0,.374,-.862,.19,.16],[0,.409,-.866,.198,.16],
    [0,.429,-.867,.185,.157],[0,.502,-.889,.155,.132],
    [0,.724,-.912,.173,.124],[0,.796,-.914,.162,.109],[0,.843,-.93,.077,.081]],gold)
  vest(0,.473,-.86,0x287ce0,.762)
  oval(0,.965,-.95,.118,.15,.128,skin)
  for(const s of [-1,1]){
    oval(s*.046,.974,-1.067,.041,.028,.012,0x20345a)
    oval(s*.084,.264,-1.48,.052,.04,.083,skin)
  }
  limb([-.024,.975,-1.069],[.024,.975,-1.069],.006,.006,0x20345a)
  oval(0,.919,-1.073,.024,.006,.005,0xa64535)
  oval(0,.943,-.901,.134,.159,.144,hair,24)
  for(let j=-5;j<=5;j++){
    const x=.026*j,z=-.74-.004*j*j
    const base=.702+.015*cos(j*2)+.012*Math.abs(j)
    const lock:Section[]=[]
    for(let i=0;i<=12;i++){
      const t=i/12,r=.038*Math.min(1,t*5+.05)
      lock.push([x-.056*(1-t)+.023*sin(10*t+j*.54),base+(1.038-base)*t,
        z+.024*cos(13*t+j*.56)-.11*t*t,r,r*.79])
    }
    contour(lock,[0x75351e,0x9f4d24,0x62301f][(j+6)%3])
  }
  // The brim, ribbon and crown share a tilted axis.
  contour([[0,1.043,-.946,.14,.14],[0,1.055,-.946,.292,.277],
    [0,1.068,-.946,.293,.277],[0,1.076,-.946,.235,.215],
    [0,1.084,-.946,.154,.149],[0,1.204,-.946,.126,.123],
    [0,1.225,-.946,.105,.101],[0,1.23,-.946,.001,.001]],0xffd480,.51)
  contour([[0,1.085,-.946,.158,.155],[0,1.12,-.946,.152,.148]],0x362639,.51)
  return {hard:new Float32Array(),smooth:collect()}
}



// Reusable joint-local meshes. Each arm segment points down local Y.
export function limbParts(){
  const skin=0xffa66a,teal=0x0396a8
  const root:V=[0,0,0],end:V=[0,-.34,0]
  sweep(root,end,[[0,.083],[.64,.081],[.84,.068],[1,.06]],skin,24)
  sweep(root,[0,-.19,0],[[-.48,.01],[-.37,.063],[-.19,.087],[.15,.104],
    [.53,.102],[.84,.093],[.91,.097],[1,.098],[1.025,.08]],teal,24)
  const upper=collect()
  sweep(root,end,[[0,.058],[.15,.071],[.31,.073],[.6,.059],[.85,.044],[1,.042]],skin,22)
  oval(0,0,0,.061,.061,.061,skin,20)
  const lower=collect()
  oval(0,0,0,.061,.061,.054,skin,18)
  for(let j=-1;j<3;j++)oval(.038,j*.019-.01,-.014,.028,.012,.034,skin)
  const hand=collect()
  sweep(root,[0,-paddleLength,0],[[0,.018],[.68,.018],[.748,.05,.016],[.812,.091,.014],
    [.925,.106,.012],[.94,.098,.011],[.965,.083,.01],[.99,.049,.008],[1,.003,.003]],0x182c42,24,.42)
  limb([-.085,0,0],[.085,0,0],.023,.023,0x20345a)
  return {upper,lower,hand,paddle:collect()}
}
