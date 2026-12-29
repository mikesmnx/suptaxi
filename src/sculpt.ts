import type { Rider } from './riders'
export const paddleLength=1.94
export type V=[number,number,number]
const {sin,cos,PI}=Math
const buffer:number[]=[],indices:number[]=[]
export function collect(print?:number[]){
  // The printed surface comes first. Hardware in the same batch uses vertex colours.
  const uv=print?new Float32Array(buffer.length/3).fill(-1):undefined
  if(uv && print)uv.set(print)
  const result={vertices:new Float32Array(buffer),indices:indices.slice(),uv}
  buffer.length=indices.length=0
  return result
}
// Share vertices along curved panels, splitting only at the UV seam.
export function panel(cols:number,rows:number,point:(u:number,v:number)=>[number,number,number,number]){
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const [x,y,z,c]=point(i/cols,j/rows)
    const k=buffer.length/6
    buffer.push(x,y,z,c>>16,(c>>8)&255,c&255)
    if(i && j)indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
  }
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

// One continuous shorts leg, with the fabric folding back under the hem.
// The piping follows the outside seam, including on the mirrored left leg.
function shortsLeg(rows:Section[],cloth:number,trim:number,s=1){
  panel(32,rows.length-1,(u,v)=>{
    const row=Math.round(v*(rows.length-1))
    const [x,y,z,w,d]=rows[row]
    const a=2*PI*(u-.5),side=cos(a),back=s*sin(a)
    const piping=Math.abs(a)<.1 && row>1 && row<rows.length-1
    const fold=.003*sin(5*a+2*v)*sin(PI*v)
    return [x+s*(w+fold)*side,y,z+(d+fold)*back,piping||row===2?trim:cloth]
  })
}

function legs(s:number,skin:number,navy:number){
  const x=.21*s,z=.57-.104*s
  // A planted heel, arch and low toe box rather than a round-ended foot.
  contour([[x,.21,z-.063,.058,.132],[x,.222,z-.064,.065,.141],
    [x,.244,z-.062,.063,.138],[x,.26,z-.047,.058,.107],
    [x,.285,z-.015,.05,.069],[x,.315,z,.046,.049],[x,.326,z,0,0]],skin)
  contour([[x,.26,z,.048,.052],[x,.31,z,.047,.049],
    [x,.345,z-.005,.043,.045],[x,.41,z-.018,.046,.052],
    [x,.485,z-.029,.058,.068],[x,.557,z-.048,.074,.084],
    [x-.006*s,.604,z-.068,.077,.089],[x-.005*s,.65,z-.098,.071,.077],
    [x,.69,z-.12,.064,.068],[x,.729,z-.135,.071,.078],
    [x,.754,z-.135,.075,.081],[.202*s,.785,z-.128,.08,.086],
    [.189*s,.859,z-.09,.098,.107],[.172*s,.9,z-.09,.072,.081]],skin)
  const front=z-.095
  shortsLeg([[.19*s,.79,front,.08,.09],[.19*s,.785,front,.116,.127],
    [.19*s,.795,front,.118,.128],[.19*s,.805,front,.117,.127],
    [.186*s,.827,front,.114,.124],[.18*s,.849,front,.119,.13],
    [.165*s,.894,.72*front+.28*.54,.122,.14],
    [.146*s,.966,.37*front+.63*.54,.127,.164],
    [.11*s,1.032,.54,.118,.161],[.092*s,1.071,.54,.093,.132]],navy,0x36bcb5,s)
}

// The hip, neck and shoulders are the animation pivots in stroke.ts.
export function paddlerParts(orange=0xff7416,teal=0x058da0){
  const skin=0xf59a60,navy=0x20345a
  for(const s of [-1,1]){
    legs(s,skin,navy)
    const x=.21*s,z=.57-.104*s
    for(let i=0;i<5;i++)oval(x+s*(i-2)*.021,.232,z-.191+i*.005,.016-i*.001,.019,.035-i*.003,skin,10)
  }
  contour([[0,.896,.518,0,0],[0,.91,.52,.115,.115],[0,.946,.53,.188,.169],
    [0,.99,.538,.225,.189],[0,1.042,.54,.226,.18],
    [0,1.074,.54,.199,.161],[0,1.11,.54,.164,.125]],navy)
  const stance=collect()

  // Local origin at the waist. The jacket has its own continuous profile
  // and a smaller shirt underneath, including at the arm openings.
  const ring=(y:number,w:number,d:number):Section=>[0,y,0,w,d]
  // Match the padded rolls to the stitched seams and recess the waist belts.
  // U wraps around the body, with the back and front each using half the print.
  const jacket=[
    [.112,.203,.151],[.122,.226,.173],[.146,.23,.178],
    [.155,.225,.174],[.198,.223,.171],[.215,.23,.182],
    [.235,.223,.174],[.277,.227,.173],[.292,.234,.182],
    [.32,.235,.184],[.331,.23,.179],[.345,.236,.185],
    [.41,.245,.18],[.426,.239,.17],[.441,.245,.175],
    [.505,.237,.16],[.52,.228,.151],[.533,.23,.156],
    [.562,.222,.145],[.581,.202,.131],[.602,.148,.113],[.61,.115,.096]
  ]
  const print:number[]=[]
  panel(32,jacket.length-1,(u,v)=>{
    const [y,w,d]=jacket[Math.round((1-v)*(jacket.length-1))]
    const a=PI-2*PI*u
    // Keep lettering on the broad part of the back. Curve the armholes in.
    const inset=Math.max(0,1-Math.abs(y-.502)/.137)*cos(a)**6
    print.push(u,(y-.112)/.498)
    return [(w-.054*inset)*cos(a),y,d*sin(a),0xffffff]
  })
  contour([ring(-.068,.17,.129),ring(-.031,.224,.18),ring(.015,.227,.184),
    ring(.027,.211,.167),ring(.05,.218,.173),ring(.104,.199,.15),
    ring(.27,.181,.13),ring(.485,.19,.124),ring(.534,.208,.12),
    ring(.584,.199,.109),ring(.62,.119,.099),ring(.635,.086,.084),ring(.637,0,0)],teal)
  contour([ring(.005,.232,.188),ring(.016,.233,.19)],0x076079)
  contour([ring(.102,.199,.149),ring(.112,.219,.163),ring(.124,.226,.174)],0x132d40)
  for(const s of [-1,1]){
    sweep([s*.143,.548,.105],[s*.14,.567,-.092],
      [[0,.026],[.28,.062],[.64,.062],[1,.028]],orange,16)
    sweep([s*.144,.56,.091],[s*.14,.568,-.092],
      [[0,.024],[.27,.049],[.62,.052],[1,.022]],0x162f3d,14)
    // Raised reflective patches lie over the shoulder seams.
    sweep([s*.14,.604,.04],[s*.14,.614,-.036],[[0,.03,.009],[1,.03,.009]],0xffedc4,12)
  }
  contour([ring(.596,.139,.108),ring(.625,.123,.107),ring(.644,.093,.092),ring(.644,.071,.071)],0x04354c)
  contour([ring(.619,.124,.108),ring(.628,.122,.106)],0x46d5c6)
  limb([0,.585,0],[0,.767,-.033],.091,.077,skin)
  const trunk=collect(print)

  return {stance,trunk,head:driverHead()}
}

// Separate projections meet just behind the temples. The scanline widths
// keep the colour inside the painted hairline rather than sampling sky.
function driverHead(){
  // Height, radius, front and rear depth, source row and half-widths in pixels.
  const profile=[
    [.353,.003,-.041,-.039,48,2,2],[.348,.051,-.099,.021,54,104,96],
    [.329,.104,-.158,.085,81,170,157],[.301,.14,-.178,.123,125,236,231],
    [.27,.157,-.184,.149,177,261,261],[.244,.162,-.16,.16,220,286,286],
    [.221,.155,-.15,.163,275,313,306],[.193,.148,-.154,.154,326,302,291],
    [.173,.143,-.164,.151,357,286,276],[.149,.141,-.169,.144,401,277,265],
    [.124,.137,-.169,.134,454,260,239],[.101,.132,-.166,.124,497,245,222],
    [.081,.13,-.166,.111,541,238,216],[.061,.124,-.171,.094,582,232,210],
    [.038,.119,-.171,.079,638,226,196],[.01,.108,-.16,.048,703,211,182],
    [-.011,.086,-.158,.005,767,176,154],[-.027,.058,-.142,-.039,825,115,98],
    [-.035,.001,-.102,-.1,856,1,1]
  ]
  const print:number[]=[]
  for(const front of [false,true]){
    panel(32,profile.length-1,(u,v)=>{
      const [y,r,bow,back,row,faceWidth,hairWidth]=profile[Math.round(v*(profile.length-1))]
      const a=(front?0:PI)-PI*u
      const x=r*cos(a),side=sin(a)
      const nose=front?.04*Math.exp(-((x/.032)**2+((y-.081)/.033)**2)):0
      const hair=Math.min(1,Math.max(0,(y-.195)*14))*sin(v*PI*2)
      const tuft=hair*(.009*sin(a*7+v*9)+.005*cos(a*13-v*6))
      const lens=front?.012*Math.exp(-(((Math.abs(x)-.067)/.052)**4+((y-.133)/.035)**4)):0
      print.push(((front?1331:447)-(front?faceWidth:hairWidth)*cos(PI*u))/1774,1-row/887)
      return [x+cos(a)*tuft,y+tuft*.65,(bow+back)/2+side*((back-bow)/2+tuft)-nose-lens,0xffffff]
    })
  }
  for(const s of [-1,1]){
    oval(s*.133,.088,-.005,.023,.043,.028,0xf79b63,14)
    oval(s*.147,.09,-.01,.012,.026,.018,0xc45c37,12)
    oval(s*.154,.082,-.019,.008,.014,.009,0xe68c56,10)
    sweep([s*.14,.143,.012],[s*.121,.153,-.119],[[0,.005],[.26,.009],[1,.012]],0x172334,10)
    oval(s*.136,.146,-.065,.006,.004,.014,0xe5b25b,8)
  }
  return collect(print)
}

// Horizontal centres in the two rows of the portrait sheet, independent
// of the draw order and of the station staff's custom clothing.
const portraits:Record<Rider['style'],[number,number]>={
  straw:[203,0],cap:[601,0],puff:[991,0],bucket:[1387,0],braid:[1786,0],
  quiff:[203,397],visor:[597,397],curls:[991,397],crop:[1387,397],bun:[1786,397]
}
function portrait({style,hair,skin}:Rider){
  const [centre,top]=portraits[style]
  const shades=style==='straw'||style==='cap'||style==='visor'||style==='curls'
  const bearded=style==='cap'||style==='bucket'||style==='curls'
  // Front and rear halves share the same perimeter at the ears. Pin eyes,
  // nose and mouth to their rows to keep the features aligned in profile.
  const rows=[
    [.145,.001,.005,.01,21,1],[.118,.086,0,.088,47,83],
    [.081,.111,0,.117,88,111],[.044,.12,0,.13,133,117],
    [.021,.121,0,.133,161,119],[.001,.12,0,.134,188,115],
    [-.023,.116,-.005,.129,220,110],[-.039,.113,-.009,.124,238,108],
    [-.052,.111,-.012,.12,255,107],[-.07,.103,-.022,.114,278,103],
    [-.085,.095,-.031,.103,301,96],[-.104,.081,-.04,.091,328,80],
    [-.121,.059,-.054,.068,354,55],[-.134,.028,-.071,.041,371,30],
    [-.139,.001,-.077,.002,376,1]
  ]
  const uv:number[]=[]
  panel(24,rows.length-1,(u,v)=>{
    const [y,r,z,d,line,width]=rows[Math.round(v*(rows.length-1))]
    const x=r*cos(PI*u)
    const nose=.028*Math.exp(-((x/.023)**2+((y+.039)/.023)**2))
    const lens=shades?.012*Math.exp(-(((Math.abs(x)-.055)/.046)**4+(y/.028)**4)):0
    uv.push((centre-width*cos(PI*u))/1983,1-(top+line)/793)
    return [x,y,z-d*sin(PI*u)-nose-lens,0xffffff]
  })
  panel(12,rows.length-1,(u,v)=>{
    const [y,r,z,d]=rows[Math.round(v*(rows.length-1))]
    return [-r*cos(PI*u),y,z+d*sin(PI*u),y>-.03?hair:skin]
  })
  for(const s of [-1,1]){
    oval(s*.118,-.018,0,.021,.036,.02,skin,10)
    if(shades)sweep([s*.12,.008,.01],[s*.104,.018,-.095],[[0,.005],[1,.009]],0x15344a,8)
    if(!bearded && style!=='quiff' && style!=='crop')
      oval(s*.124,-.051,0,.009,.014,.009,0xffcb49,8)
    if(bearded)limb([s*.108,.008,0],[s*.081,-.096,-.045],.014,.016,style==='bucket'?0xdfd5bd:hair)
  }
  return uv
}

// Local origins are the seat, neck and proximal joint of each limb.
export function passengerParts(rider:Rider){
  const {style,skin,hair,shorts:denim,shirt,vest}=rider
  const navy=0x172b47
  contour([[0,-.12,0,0,0],[0,-.115,0,.111,.086],[0,-.092,0,.176,.124],
    [0,-.051,0,.193,.137],[0,-.015,0,.209,.15],
    [0,.037,0,.193,.145],[0,.076,0,.159,.124]],denim)
  const hips=collect()
  // Match the horizontal padding and belt recesses to the passenger print.
  const jacket=[
    [.118,.161,.129],[.133,.182,.153],[.148,.184,.155],
    [.155,.179,.149],[.179,.179,.149],[.19,.184,.156],
    [.215,.181,.148],[.247,.182,.149],[.258,.189,.158],
    [.299,.196,.163],[.309,.192,.157],[.322,.198,.164],
    [.37,.201,.16],[.384,.192,.15],[.397,.197,.153],
    [.438,.184,.14],[.456,.172,.12],[.476,.151,.108],[.493,.104,.091]
  ]
  const print:number[]=[]
  panel(24,jacket.length-1,(u,v)=>{
    const [y,w,d]=jacket[Math.round((1-v)*(jacket.length-1))]
    const a=PI-2*PI*u
    const inset=Math.max(0,1-Math.abs(y-.421)/.099)*cos(a)**6
    print.push(u,(y-.118)/.375)
    return [(w-.04*inset)*cos(a),y,d*sin(a)-.009*v,vest]
  })
  contour([[0,.036,0,.19,.157],[0,.065,0,.198,.158],[0,.092,0,.178,.141],
    [0,.16,0,.149,.124],[0,.431,0,.165,.117],[0,.472,0,.148,.096],
    [0,.5,0,.079,.077],[0,.502,0,0,0]],shirt)
  contour([[0,.112,0,.159,.129],[0,.124,0,.172,.147]],navy)
  for(const s of [-1,1]){
    sweep([s*.102,.436,.091],[s*.101,.453,-.09],
      [[0,.026],[.28,.05],[.64,.049],[1,.028]],vest)
    sweep([s*.102,.474,.068],[s*.101,.494,-.054],[[0,.013],[.5,.018],[1,.014]],navy)
  }
  contour([[0,.479,0,.111,.095],[0,.495,0,.104,.091],[0,.512,0,.071,.071],
    [0,.512,0,.053,.05]],navy)
  limb([0,.447,0],[0,.61,-.024],.066,.064,skin)
  const trunk=collect(print)
  const face=portrait(rider)
  if(style==='straw'){
    oval(0,.026,.056,.136,.147,.124,hair,16)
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
    oval(0,.029,.054,.126,.127,.106,hair,16)
    oval(0,.107,0,.129,.068,.134,hair,16)
    for(const s of [-1,1]){
      oval(s*.113,.046,.006,.02,.062,.066,hair)
    }
    if(style==='cap'||style==='bucket'){
      const cap=style==='cap'
      const fabric=cap?0x182b58:0xf9e0a6
      if(cap){
        oval(0,.069,-.136,.146,.016,.112,0xed4935,24)
        oval(0,.091,-.131,.135,.015,.106,fabric,24)
        oval(0,.202,0,.022,.015,.022,0xed4935)
      }else{
        contour([[0,.057,0,.136,.142],[0,.065,0,.217,.207],[0,.077,0,.215,.205],
          [0,.101,0,.142,.144]],fabric,-.06)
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
          [[-.04,0],[0,.019],[.24,.045],[.55,.058],[.92,.036],[1,0]],i%2?hair:0x6a402b)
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
  const head=collect(face)
  // Long bones point along -Y. Cuffs overlap the underlying skin.
  const bone=(length:number,rows:number[][],color:number=skin)=>sweep([0,0,0],[0,-length,0],rows,color,18)
  bone(.36,[[.33,.092],[.54,.093],[.67,.085],[.83,.07],[.93,.068],[1,.07],
    [1.08,.065],[1.14,.051],[1.18,.032],[1.2,0]])
  shortsLeg([[0,-.214,0,.081,.081],[0,-.219,0,.104,.108],
    [0,-.213,0,.106,.11],[0,-.205,0,.104,.109],[0,-.189,0,.102,.107],
    [0,-.16,0,.105,.112],[0,-.124,0,.103,.113],[0,-.052,0,.112,.119],
    [0,-.012,0,.105,.111],[0,.03,0,.088,.093],[0,.069,0,0,0]],denim,shirt)
  const thigh=collect()
  bone(.35,[[-.09,0],[0,.057],[.12,.06],[.24,.067],
    [.36,.07],[.48,.065],[.62,.052],[.8,.038],[.93,.032],[1,.035],[1.03,0]])
  const shin=collect()
  // The foot rotates independently when dangling over a pier. Close both
  // ends and round the heel so the ankle stays covered through the pivot.
  contour([[0,-.059,-.043,0,0],[0,-.059,-.043,.038,.095],
    [0,-.047,-.045,.053,.103],[0,-.029,-.042,.051,.097],
    [0,-.009,-.017,.043,.066],[0,.019,0,.038,.041],[0,.036,0,0,0]],skin)
  for(let i=0;i<5;i++)oval((i-2)*.018,-.042,-.144+i*.004,.012-i*.0007,.015,.029-i*.002,skin,8)
  const foot=collect()
  bone(.292,[[.24,.057],[.44,.059],[.57,.057],[.74,.048],[.88,.041],
    [1,.042],[1.09,.035],[1.15,0]])
  bone(.292,[[-.22,0],[-.17,.044],[-.09,.064],[.06,.074],[.25,.071],
    [.33,.067],[.4,.07],[.43,.068],[.43,.053]],shirt)
  bone(.292,[[.4,.071],[.43,.07]],navy)
  bone(.292,[[.38,.071],[.4,.071]],vest)
  const upper=collect()
  bone(.27,[[-.09,0],[0,.036],[.09,.039],[.21,.048],[.34,.046],
    [.54,.038],[.76,.031],[.91,.026],[1.04,.025]])
  bone(.27,[[.79,.033],[.88,.031]],navy)
  bone(.27,[[.81,.034],[.85,.033]],0xf8bd4c)
  const lower=collect()
  // Palm lies flat on the dock. Knuckles taper to individually curled tips.
  sweep([-.024,0,0],[.067,-.006,0],[[0,0],[.16,.022,.027],[.48,.024,.038],
    [.74,.021,.039],[.94,.014,.033],[1,0]],skin,12)
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.018
    const end=[.114,.122,.113,.097][i]
    sweep([.038,-.007,z],[end,-.022,z*1.16],[[0,.009],[.22,.011],[.56,.009],
      [.63,.0095],[.92,.008],[1,0]],skin,8)
  }
  limb([0,0,-.021],[.036,-.007,-.048],.015,.013,skin)
  limb([.033,-.006,-.047],[.068,-.021,-.054],.013,.009,skin)
  return {hips,trunk,head,thigh,shin,foot,upper,lower,hand:collect()}
}

// Reusable joint-local meshes. Each arm segment points down local Y.
export function limbParts(){
  const skin=0xf59a60,teal=0x058da0
  const root:V=[0,0,0],end:V=[0,-.34,0]
  // Rounded deltoid and a fitted short sleeve. The elbow is enclosed by
  // the next segment through the full bend, without a separate ball joint.
  sweep(root,end,[[.3,.076],[.49,.082],[.62,.079],[.8,.064],[.96,.055],
    [1,.056],[1.08,.049],[1.14,.031],[1.16,0]],skin,18)
  sweep(root,end,[[-.28,0],[-.25,.049],[-.17,.085],[.01,.106],
    [.19,.105],[.32,.094],[.4,.098],[.47,.09],[.54,.092],[.56,.075]],teal,20)
  sweep(root,end,[[.483,.093],[.55,.093],[.566,.085]],0x043954,20)
  sweep(root,end,[[.467,.092],[.483,.094]],0x79f2db,20)
  const upper=collect()
  sweep(root,end,[[-.11,0],[-.045,.044],[.02,.052],[.14,.063],[.24,.068],[.36,.065],
    [.6,.053],[.87,.04],[.95,.037],[1.018,.035],[1.06,0]],skin,18)
  // Narrow wrap at the wrist with a contrasting woven stripe.
  sweep(root,end,[[.808,.043],[.82,.047],[.926,.045],[.931,.04]],0x11384b,16)
  sweep(root,end,[[.838,.0475],[.875,.047]],0xf8ae24,16)
  const lower=collect()
  oval(.021,0,.015,.04,.055,.041,skin,16)
  // Sweep one continuous tube per finger around the shaft. Its inner
  // edge touches the handle and the knuckles stay on the outside.
  for(let j=0;j<4;j++){
    const y=.036-j*.024
    panel(10,12,(u,t)=>{
      const arc=.38-(3.05-.085*j)*t
      const angle=2*PI*u
      const r=(.014-.0006*j)*(1-.13*t)*Math.min(1,12*t,10*(1-t))
      const radius=.041-.009*t-.001*j-r*cos(angle)
      return [radius*cos(arc),y+.004*t*t-r*sin(angle),radius*sin(arc),skin]
    })
  }
  limb([.039,.016,.027],[-.023,.046,.023],.021,.016,skin)
  limb([-.009,.045,.03],[-.033,.031,-.007],.016,.013,skin)
  const hand=collect()
  const carbon=0x172b42
  sweep(root,[0,-paddleLength,0],[[0,.018],[.3,.017],[.68,.016],[.715,.017]],carbon,20)
  sweep([-.086,0,0],[.086,0,0],[[0,0],[.04,.022,.021],[.2,.027,.028],
    [.5,.024,.033],[.8,.027,.028],[.96,.022,.021],[1,0]],carbon,16)
  for(const y of [.088,.51,.55,1.31,1.337])
    sweep([0,-y,0],[0,-y-.014,0],[[0,.0185],[1,.0185]],0xffb534,16)
  // Curved power face and a thicker central spine taper to the contact point.
  const widths=[.016,.03,.046,.064,.08,.092,.1,.104,.104,.101,.091,.065,.003]
  panel(28,widths.length-1,(u,t)=>{
    const a=2*PI*u,w=widths[Math.round(t*(widths.length-1))]
    const x=w*cos(a),spine=(1-t)*Math.pow(sin(a),8)
    const z=-(.006+.012*spine)*sin(a)+.012*t*(1-t)*4*cos(2*a)
    return [x*cos(.42)+z*sin(.42),-paddleLength*(.7+.3*t),z*cos(.42)-x*sin(.42),carbon]
  })
  return {upper,lower,hand,paddle:collect()}
}
