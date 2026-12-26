export const paddleLength=1.94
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
    [.158*s,.954,(front+.54)/2,.133,.154],[.11*s,1.044,.535,.113,.163],
    [.096*s,1.068,.54,.087,.118],[.082*s,1.078,.54,.071,.104]],navy)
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

// The hip, neck and shoulders are the animation pivots in stroke.ts.
export function paddlerParts(){
  const skin=0xf59a60,navy=0x20345a,teal=0x058da0,orange=0xff7416
  for(const s of [-1,1]){
    legs(s,skin,navy)
    const x=.21*s,z=.57-.104*s
    for(let i=0;i<5;i++)oval(x+s*(i-2)*.021,.232,z-.191+i*.005,.016-i*.001,.019,.035-i*.003,skin,10)
    // Double-stitched hem and side piping.
    contour([[.19*s,.821,z-.095,.122,.133],[.19*s,.833,z-.095,.123,.135]],0x36557b)
  }
  contour([[0,.941,.52,.153,.144],[0,1.008,.535,.226,.183],
    [0,1.074,.54,.199,.161],[0,1.11,.54,.164,.125]],navy)
  const stance=collect()

  // Local origin at the waist. The jacket has its own continuous profile
  // and a smaller shirt underneath, including at the arm openings.
  const ring=(y:number,w:number,d:number):Section=>[0,y,0,w,d]
  contour([ring(-.068,.17,.129),ring(-.031,.233,.186),ring(.015,.231,.187),
    ring(.039,.226,.173),ring(.062,.222,.174),ring(.107,.199,.15),
    ring(.27,.181,.13),ring(.485,.211,.125),ring(.534,.213,.12),
    ring(.584,.206,.109),ring(.62,.119,.099),ring(.635,.086,.084)],teal)
  contour([ring(.005,.232,.188),ring(.016,.233,.19)],0x076079)
  contour([ring(.115,.19,.154),ring(.129,.22,.174),ring(.16,.224,.177),
    ring(.385,.235,.179),ring(.483,.228,.161),ring(.56,.211,.151),
    ring(.598,.16,.122),ring(.61,.113,.096)],orange)
  contour([ring(.119,.206,.164),ring(.132,.223,.177)],0xcd4612)
  for(const y of [.205,.278]){
    contour([ring(y,.233,.183),ring(y+.038,.234,.184)],0x1b2537)
    for(const s of [-1,1]){
      oval(s*.147,y+.02,.144,.039,.026,.014,0x344055,12)
      oval(s*.147,y+.02,.155,.018,.012,.006,0xa5ad9e,10)
    }
  }
  for(const s of [-1,1]){
    sweep([s*.143,.305,.15],[s*.146,.534,.112],[[0,.013],[.47,.018],[1,.015]],0x303443,12)
    sweep([s*.146,.531,.114],[s*.14,.567,-.092],[[0,.017],[.29,.061],[.62,.061],[1,.036]],0xff831d,14)
    limb([s*.143,.421,.15],[s*.144,.477,.139],.019,.02,0xffe6a8)
    limb([s*.012,.328,-.181],[s*.012,.486,-.166],.012,.011,0x442f30)
    limb([s*.012,.486,-.166],[s*.012,.59,-.133],.012,.011,0x442f30)
    for(let i=0;i<2;i++)limb([s*.075,.431+i*.03,.17],[0,.404+i*.03,.182],.009,.009,0xffefc6)
  }
  contour([ring(.6,.139,.108),ring(.625,.123,.107),ring(.644,.093,.092)],0x045067)
  limb([0,.585,0],[0,.767,-.033],.091,.077,skin)
  const trunk=collect()

  // Head local to the base of the skull, facing the bow (-Z).
  const hair=0x402523,frame=0x182338
  contour([[0,-.013,-.086,.053,.064],[0,.015,-.07,.088,.103],
    [0,.063,-.045,.111,.127],[0,.115,-.026,.123,.137],
    [0,.196,-.016,.12,.128],[0,.246,-.01,.085,.092]],skin)
  contour([[0,-.019,-.094,.04,.055],[0,-.002,-.081,.081,.099],
    [0,.033,-.059,.101,.125],[0,.057,-.052,.106,.12]],0x653727)
  oval(0,.039,-.18,.042,.007,.006,0xb56245)
  oval(0,.084,-.169,.024,.029,.026,skin)
  oval(0,.191,.004,.137,.133,.151,hair,26)
  contour([[0,.05,.069,.086,.038],[0,.087,.043,.115,.086],
    [0,.151,.02,.134,.119],[0,.211,.01,.133,.136]],hair)
  for(const s of [-1,1]){
    oval(s*.122,.102,.008,.024,.041,.028,skin)
    oval(s*.132,.104,.01,.016,.026,.017,0xb75f40)
    limb([s*.108,.051,-.04],[s*.124,.179,-.019],.013,.018,hair)
    limb([s*.126,.134,.02],[s*.115,.13,-.147],.009,.011,frame)
    oval(s*.062,.126,-.15,.064,.043,.024,frame,20)
    oval(s*.062,.126,-.161,.057,.036,.019,0x20485c,18)
    limb([s*.029,.143,-.178],[s*.078,.151,-.174],.004,.003,0x8bcbd9)
  }
  limb([-.02,.13,-.17],[.02,.13,-.17],.009,.009,frame)
  // Layer tapered, swept locks along the hairline and over the crown.
  contour([[0,.176,-.04,.132,.122],[0,.214,-.047,.149,.153],
    [-.021,.269,-.063,.148,.146],[-.008,.315,-.04,.121,.134],
    [.031,.341,-.024,.059,.068],[.053,.346,-.02,.001,.004]],0x512b20)
  for(let i=0;i<6;i++){
    const x=-.115+i*.041
    const y=.254+.056*sin((i+.3)*.51)
    sweep([x-.02,y-.042,-.16],[x+.059,y+.025,.053],
      [[0,.008],[.15,.033],[.37,.047],[.66,.038],[1,.002]],
      i%2?0x60321f:0x492518,14)
  }
  for(let i=-4;i<=4;i++){
    const x=i*.025,z=.134-.004*i*i
    sweep([x,.101,z-.032],[x+.017,.268,z-.041],
      [[0,.002],[.32,.031],[.66,.042],[1,.015]],i%2?0x512c20:0x43231a,12)
  }
  return {stance,trunk,head:collect()}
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
  const skin=0xf59a60,teal=0x058da0
  const root:V=[0,0,0],end:V=[0,-.34,0]
  sweep(root,end,[[0,.079],[.45,.085],[.6,.083],[.82,.065],[1,.055]],skin,24)
  sweep(root,[0,-.19,0],[[-.48,.01],[-.37,.063],[-.19,.087],[.15,.104],
    [.53,.102],[.84,.093],[.91,.097],[1,.098],[1.025,.08]],teal,24)
  sweep([0,-.17,0],[0,-.19,0],[[0,.097],[.3,.102],[1,.1]],0x06657a,24)
  const upper=collect()
  sweep(root,end,[[0,.058],[.15,.071],[.31,.073],[.6,.059],[.85,.044],[1,.042]],skin,22)
  oval(0,0,0,.061,.061,.061,skin,20)
  const lower=collect()
  oval(.018,0,.014,.046,.061,.047,skin,18)
  for(let j=0;j<4;j++){
    const y=.035-j*.023
    limb([.044,y,.008],[.022,y,-.031],.016,.014,skin)
    limb([.022,y,-.031],[-.016,y,-.026],.014,.012,skin)
  }
  limb([.038,.017,.031],[-.019,.046,.011],.022,.015,skin)
  const hand=collect()
  sweep(root,[0,-paddleLength,0],[[0,.018],[.68,.018],[.748,.05,.016],[.812,.091,.014],
    [.925,.106,.012],[.94,.098,.011],[.965,.083,.01],[.99,.049,.008],[1,.003,.003]],0x182c42,24,.42)
  limb([-.085,0,0],[.085,0,0],.023,.023,0x20345a)
  for(const y of [.12,.56,1.31,1.34])sweep([0,-y,0],[0,-y-.016,0],[[0,.02],[1,.02]],0xf8a032,14)
  return {upper,lower,hand,paddle:collect()}
}
