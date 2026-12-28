import type { Rider } from './riders'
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

// The hip, neck and shoulders are the animation pivots in stroke.ts.
export function paddlerParts(orange=0xff7416,teal=0x058da0){
  const skin=0xf59a60,navy=0x20345a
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

// Local origins are the seat, neck and proximal joint of each limb.
export function passengerParts(rider:Rider){
  const {style,skin,hair,shorts:denim,shirt,vest}=rider
  const navy=0x172b47
  contour([[0,-.12,0,.108,.085],[0,-.093,0,.18,.124],[0,-.032,0,.207,.158],
    [0,.054,0,.193,.149],[0,.087,0,.166,.133]],denim)
  for(const s of [-1,1]){
    oval(s*.094,.005,.123,.068,.053,.019,denim,18)
    limb([s*.042,.03,.143],[s*.14,.028,.137],.005,.005,0xa0bdd1)
  }
  const hips=collect()
  contour([[0,.036,0,.19,.157],[0,.065,0,.198,.158],[0,.092,0,.178,.141],
    [0,.16,0,.149,.124],[0,.431,0,.177,.122],[0,.5,0,.079,.077]],shirt)
  contour([[0,.129,0,.157,.128],[0,.148,0,.178,.147],[0,.26,0,.178,.147],
    [0,.355,-.013,.191,.157],[0,.438,0,.18,.122],[0,.492,0,.125,.095],
    [0,.497,0,.07,.07]],vest)
  for(const y of [.178,.24]){
    contour([[0,y,0,.182,.151],[0,y+.031,0,.183,.152]],navy)
    oval(0,y+.015,-.151,.032,.024,.01,0x39435b)
  }
  for(const s of [-1,1]){
    limb([s*.112,.274,.116],[s*.101,.446,.09],.014,.016,0x67c6ef)
    oval(s*.113,.286,.117,.026,.014,.009,0xffd675)
    limb([s*.11,.45,.083],[s*.105,.457,-.086],.047,.048,vest)
  }
  limb([0,.447,0],[0,.61,-.024],.066,.064,skin)
  const trunk=collect()
  contour([[0,-.129,-.061,.026,.036],[0,-.112,-.043,.065,.078],
    [0,-.051,-.012,.108,.119],[0,.027,0,.119,.13],[0,.105,0,.106,.112],
    [0,.15,0,.01,.01]],skin)
  const shades=style==='straw'||style==='cap'||style==='visor'||style==='curls'
  const angular=style==='cap'||style==='curls'
  oval(0,-.041,-.131,angular?.022:.016,.026,.017,skin)
  for(const s of [-1,1]){
    if(shades){
      const tint=style==='visor'?0x782944:angular?0x123a48:navy
      oval(s*.049,.003,-.124,.045,angular?.026:.033,.014,tint,20)
      limb([s*.089,.014,-.125],[s*.118,.012,.014],.007,.006,tint)
      limb([s*.044,.021,-.134],[s*.065,.012,-.136],.003,.002,0xaccfe2)
    }else{
      oval(s*.046,.001,-.119,.022,.012,.009,0xffebdb)
      oval(s*.044,.001,-.127,.011,.013,.005,0x2a181a)
      oval(s*.044-.003,.005,-.132,.003,.003,.002,0xffffff)
      limb([s*.023,.025,-.13],[s*.069,.028,-.106],.006,.004,hair)
    }
    if(!angular && style!=='bucket' && style!=='quiff')
      oval(s*.114,-.047,.001,.012,.019,.012,0xffc950)
    limb([0,-.075,-.127],[s*.031,-.066,-.124],.005,.004,0x852f28)
  }
  if(shades)limb([-.02,.012,-.13],[.02,.012,-.13],.006,.006,navy)
  if(style==='straw'){
    oval(0,.026,.056,.136,.147,.124,0x50251d,24)
    for(let j=-6;j<=6;j++){
      const lock:Section[]=[]
      for(let i=0;i<=12;i++){
        const t=i/12,r=.036*Math.min(1,5*t+.04)
        lock.push([j*.022-.03*(1-t)+.014*sin(11*t+j*.55),
          .084-(.35+.029*cos(j*2))*(1-t),.202-.005*j*j+.017*cos(12*t+j*.63)-.103*t*t,r,r*.86])
      }
      contour(lock,[0x71351d,0x97441c,0x59261d,0x813b1c][(j+8)%4])
    }
    // Rolled straw brim, bound edge and indigo grosgrain band.
    contour([[0,.067,0,.124,.125],[0,.073,0,.247,.233],[0,.084,0,.282,.264],
      [0,.095,0,.28,.262],[0,.092,0,.236,.227],[0,.093,0,.157,.151],
      [0,.198,0,.131,.126],[0,.218,0,.104,.101],[0,.215,0,.001,.001]],0xffda8b,.19)
    contour([[0,.081,0,.283,.266],[0,.089,0,.284,.267]],0xd69241,.19)
    contour([[0,.096,0,.159,.154],[0,.134,0,.151,.146]],0x302640,.19)
  }else{
    // Short hair follows the skull below the crown, leaving the face clear.
    oval(0,.029,.054,.126,.127,.106,hair,20)
    oval(0,.102,0,.129,.072,.135,hair,20)
    for(const s of [-1,1]){
      oval(s*.113,.046,.006,.02,.062,.066,hair)
      oval(s*.114,-.009,0,.019,.032,.018,skin)
    }
    if(style==='cap'||style==='bucket'){
      const cap=style==='cap'
      const fabric=cap?0x182b58:0xf9e0a6
      if(cap){
        oval(0,.069,-.136,.146,.016,.112,0xed4935,24)
        oval(0,.091,-.131,.135,.015,.106,fabric,24)
        oval(0,.202,0,.022,.015,.022,0xed4935)
      }else{
        contour([[0,.032,0,.217,.207],[0,.049,0,.215,.205],
          [0,.101,0,.142,.144]],fabric,-.08)
        contour([[0,.093,0,.149,.153],[0,.123,0,.146,.148]],vest)
      }
      contour([[0,.064,0,.14,.149],[0,.11,0,.143,.146],
        [0,.16,0,cap?.113:.135,.129],[0,.191,0,cap?.075:.119,cap?.074:.12],
        [0,.2,0,.001,.001]],fabric)
      if(cap){
        oval(0,.137,-.143,.031,.029,.008,0xffc948)
        oval(0,.084,.144,.069,.016,.009,shirt)
      }
    }
    if(style==='cap'||style==='bucket'||style==='curls'){
      const beard=style==='bucket'?0xe9e5d7:hair
      contour([[0,-.153,-.065,.017,.024],[0,-.132,-.064,.065,.069],
        [0,-.089,-.041,.097,.097],[0,-.062,-.026,.108,.088]],beard)
      for(const s of [-1,1]){
        limb([s*.109,.015,0],[s*.078,-.093,-.072],.015,.026,beard)
        limb([0,-.062,-.135],[s*.049,-.08,-.126],.012,.013,beard)
      }
    }
    if(style==='puff'||style==='curls'){
      const high=style==='puff'
      const y=high?.161:.101,z=high?.078:.015
      oval(0,y,z,.139,.108,.134,hair,18)
      for(let j=0;j<24;j++){
        const a=j*2.4,r=.126*Math.sqrt(j/24)
        oval(r*cos(a),y+.085-.0038*j,z+r*sin(a),.047,.048,.045,j%3?hair:0x432836)
      }
      if(high)contour([[0,.042,0,.136,.14],[0,.079,0,.14,.147]],vest,.1)
    }
    if(style==='bun'){
      oval(0,.122,.104,.079,.075,.079,hair)
      oval(0,.093,.092,.073,.028,.071,vest)
    }
    if(style==='quiff'){
      for(let i=-3;i<=3;i++){
        const x=i*.032
        sweep([x,.082,-.093],[x+.038,.167-.004*i*i,.066],
          [[0,.019],[.24,.045],[.55,.058],[.92,.036],[1,.002]],i%2?hair:0x6a402b)
      }
    }
    if(style==='visor'){
      oval(0,.064,-.144,.153,.015,.103,0xfff9df,22)
      contour([[0,.053,0,.139,.148],[0,.095,0,.141,.15]],0xfff9df)
      contour([[0,.06,0,.141,.15],[0,.073,0,.143,.152]],vest)
      oval(0,.136,.137,.065,.061,.061,shirt)
      oval(0,.183,.163,.1,.086,.093,hair,18)
      for(let i=-2;i<=2;i++)oval(.027*i,.18,.194,.027,.08,.063,0xd99039)
    }
    if(style==='braid'){
      for(const s of [-1,1]){
        oval(s*.087,.052,.095,.074,.096,.092,hair)
        for(let i=0;i<10;i++){
          const r=.043-i*.0019
          oval(s*(.096+.014*cos(PI*i)),.054-i*.036,.145+.065*sin(i*.27),
            r,.043,r,i%2?hair:0xc95723)
        }
        oval(s*.096,-.285,.176,.034,.016,.033,vest)
      }
    }
  }
  const head=collect()
  // Long bones point along -Y. Cuffs overlap the underlying skin.
  const bone=(length:number,rows:number[][],color:number=skin)=>sweep([0,0,0],[0,-length,0],rows,color,18)
  bone(.36,[[.28,.092],[.56,.096],[.89,.072],[1,.071]])
  bone(.36,[[-.24,.036],[-.12,.096],[.13,.11],[.49,.104],[.53,.1]],denim)
  bone(.36,[[.47,.107],[.54,.106]],shirt)
  oval(0,-.36,0,.072,.077,.075,skin,18)
  const thigh=collect()
  bone(.35,[[0,.064],[.17,.071],[.34,.073],[.69,.048],[.93,.035],[1,.038]])
  const shin=collect()
  contour([[0,-.059,-.041,.039,.096],[0,-.044,-.054,.054,.112],
    [0,-.012,-.028,.047,.08],[0,.024,0,.035,.041]],skin)
  const foot=collect()
  bone(.292,[[.14,.058],[.46,.057],[.89,.041],[1,.041]])
  bone(.292,[[-.21,.008],[-.13,.056],[.06,.074],[.34,.067],[.4,.065]],shirt)
  oval(0,-.292,0,.043,.045,.044,skin)
  const upper=collect()
  bone(.27,[[0,.04],[.23,.049],[.67,.035],[1,.025]])
  bone(.27,[[.81,.033],[.87,.032]],0xf8bd4c)
  const lower=collect()
  oval(0,0,0,.044,.026,.044,skin)
  for(let i=-1.5;i<2;i++)limb([.014,0,i*.018],[.098-.009*i*i,-.023,i*.022],.012,.009,skin)
  limb([.005,0,-.019],[.046,-.016,-.063],.015,.01,skin)
  return {hips,trunk,head,thigh,shin,foot,upper,lower,hand:collect()}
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
