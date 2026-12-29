import { ShapeUtils, Vector2 } from 'three'
import { basin as marina, beach, belvedere, cafes, harbourLine, lookouts, pierAxis, quay, reefs, seawall, inland, scenePoint, segments, shore, landings, shortJetty } from './route'
import { collect, oval, panel, sweep } from './sculpt'
type V = [number, number, number]
const {sin,cos,PI}=Math
let seed=17
const random=()=> (seed=seed*16807%2147483647)/2147483647
const data:number[]=[]
function tri(a:V,b:V,c:V,color:number,light=1){
  light=.68+.32*light
  for(const p of [a,b,c]) data.push(...p,(color>>16)*light,((color>>8)&255)*light,(color&255)*light)
}
function quad(a:V,b:V,c:V,d:V,color:number,light=1){
  tri(a,b,c,color,light);tri(a,c,d,color,light)
}
function box(x:number,y:number,z:number,w:number,h:number,d:number,col:number){
  const pts=Array.from({length:8},(_,i):V=>[x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2])
  const face=(a:number,b:number,c:number,d:number,l:number)=>quad(pts[a],pts[b],pts[c],pts[d],col,l)
  face(0,4,6,2,1);face(1,3,7,5,.57);face(4,5,7,6,.83);face(0,2,3,1,.65);face(2,6,7,3,1.15);face(0,1,5,4,.46)
}
function taper(x:number,y:number,z:number,r:number,R:number,h:number,col:number,n=12){
  const p=(i:number,u:number):V=>[x+cos(i*2*PI/n)*u,y+(u===r?0:h),z+sin(i*2*PI/n)*u]
  for(let i=0;i<n;i++){
    const a=p(i,R),b=p(i+1,R)
    quad(p(i,r),a,b,p(i+1,r),col,.83-.23*cos((i+.5)*2*PI/n))
    tri(b,a,[x,y+h,z],col,1.1)
  }
}
// Signed flexibility on hard vertices only. Frond roots and flag hoists stay fixed.
const flexible:{start:number,end:number,x:number,z:number,flag:boolean}[]=[]
function palm(x:number,z:number,h:number){
  const lean=(random()-.5)*1.95
  const spread=.88+.48*random(),phase=random()*PI,fronds=13+Math.floor(random()*6)
  const trunk=(t:number):V=>[x+lean*t*t,1+(h-1)*t,z+.18*sin(t*PI)]
  for(let i=0;i<8;i++){
    const r=.218-i*.009
    sweep(trunk(i/8),trunk((i+1)/8),[[0,r],[.82,r-.01],[1,r+.013]],i%2?0xa66035:0x995932,8)
  }
  x+=lean
  oval(x,h-.16,z,.46,.44,.46,0x69771b)
  for(let i=0;i<5;i++){
    const a=i*2.4
    sweep([x,h-.1,z],[x+.95*cos(a),h+.88,z+.95*sin(a)],[[0,.15],[.53,.39],[.83,.24],[1,0]],0xa0bc27)
  }
  const start=data.length
  for(let j=0;j<fronds;j++){
    const a=j*2.4+phase,r=spread*(2.25+random()*1.18),lift=2.6+random()*3.25
    const leaf=lift>4.5?0x96a853:lift>3.6?0x587b35:0x2a5538
    const p=(u:number,v:number):V=>[x+r*u*cos(a)+v*sin(a),h+lift*u-5.3*u*u+.5*u,z+r*u*sin(a)-v*cos(a)]
    for(let i=0;i<10;i++){
      const t=i/10,s=t+.1,w=.53*sin(t*PI),v=.53*sin(s*PI)
      for(const k of [-1,1]){
        const b=p(t+.062,k*w),c=p(s+.025,k*v);b[1]-=w*.85;c[1]-=v*1.16
        quad(p(t,0),b,c,p(s,0),leaf,.86+.22*sin(t*PI*1.6)+k*.13-.16*cos(a))
      }
    }
  }
  flexible.push({start,end:data.length,x,z,flag:false})
}
function complete(print?:number[]):{hard:Float32Array,smooth:ReturnType<typeof collect>,flex?:Float32Array}{
  const smooth=collect(print)
  const hard=new Float32Array(data)
  data.length=0
  if(!flexible.length)return {hard,smooth}
  const flex=new Float32Array(hard.length/6)
  for(const {start,end,x,z,flag} of flexible){
    for(let i=start;i<end;i+=6){
      flex[i/6]=flag?-(hard[i]-x):Math.hypot(hard[i]-x,hard[i+2]-z)/3
    }
  }
  flexible.length=0
  return {hard,smooth,flex}
}
function mappedGround(){
  const ring=inland.map(scenePoint).map(p=>new Vector2(p.x,p.z))
  const top=(i:number):V=>[ring[i].x,1.1,ring[i].y]
  // The mapped outer harbour wall encloses a schematic marina basin.
  const basin=marina.map(({x,z})=>new Vector2(x,z))
  const faces=ShapeUtils.triangulateShape(ring,[basin])
  ring.push(...basin)
  for(const [a,b,c] of faces)tri(top(a),top(b),top(c),0xd6b98a)
  for(let i=0;i<basin.length;i++){
    const a=basin[i],b=basin[(i+1)%basin.length]
    quad([a.x,0,a.y],[b.x,0,b.y],[b.x,1.1,b.y],[a.x,1.1,a.y],0xad8166)
  }
  for(let i=1;i<shore.length;i++){
    const a=top(i-1),b=top(i)
    quad(a,b,[b[0],-.4,b[2]],[a[0],-.4,a[2]],0xc68a62)
  }
}

const steel=0x39464a
function globe(x:number,z:number){
  taper(x,1.24,z,.095,.055,3.05,steel,8)
  taper(x,4.24,z,.13,.21,.13,steel,8)
  oval(x,4.58,z,.24,.25,.24,0xfff6d0,8)
}

function portEdge(){
  const [a,b,c,d]=quay
  const top=(p:typeof a):V=>[p.x,1.21,p.z]
  quad(top(a),top(b),top(c),top(d),0xeac895)
  for(const [p,q] of [[b,c],[c,d]]){
    quad(top(p),top(q),[q.x,-.4,q.z],[p.x,-.4,p.z],0x835844)
  }
  // Mooring bollards, fenders and a short striped light at the quay head.
  for(let z=-74;z<12;z+=7){
    const x=pierAxis(z)-9+3*(z+82)/96
    box(x,.49,z,.55,1.36,.74,0x243849)
    taper(x+.72,1.2,z,.2,.17,.42,steel)
    box(x+.72,1.65,z,.65,.13,.33,0xf5a435)
  }
  const x=b.x-4
  box(x,1.51,11,2.4,.62,2.4,0xe9cc9d)
  for(let i=0;i<5;i++)taper(x,1.82+i*.83,11,1-i*.1,.9-i*.1,.83,i%2?0xd33c22:0xfff3d9)
  taper(x,5.97,11,.88,.86,.21,steel)
  taper(x,6.18,11,.45,.4,.73,0xffc550)
  taper(x,6.91,11,.66,.05,.44,0xd33c22)
  const [start,end]=harbourLine
  for(let z=start.z+8;z<=end.z;z+=11){
    const bx=start.x-1.6
    taper(bx,-.27,z,.38,.63,.58,0xdf4d20)
    taper(bx,.31,z,.63,.37,.45,0xffae21)
    taper(bx,.76,z,.15,.12,.43,0xfff4de)
    taper(bx,1.19,z,.2,.18,.23,0xee5722)
  }
}
function lamp(x:number,z:number){
  taper(x,1.1,z,.135,.09,.48,steel)
  taper(x,1.5,z,.063,.043,2.77,steel)
  taper(x,4.21,z,.065,.185,.12,steel)
  oval(x,4.53,z,.225,.223,.225,0xf4f3e8,12)
  taper(x,4.7,z,.18,.065,.054,steel)
  taper(x,1.54,z,.12,.099,.056,steel)
}

function platform(x:number,z:number,west:boolean){
  // The central 3 m on the seaward edge stay clear for boarding.
  for(let i=0;i<22;i++)box(x,1.195,z-2.1+i*.2,8,.13,.2,[0xbe966f,0xb38a65,0xc19974,0xb99573,0xbb916c][i%5])
  for(const side of [-1,1]){
    const end=z+side*2.08
    box(x,1.048,end,8,.195,.2,0x805a41)
    box(x+side*3.86,1.04,z,.2,.2,4.2,0x795b44)
    for(const offset of [-3.84,-2.69,-1.54,1.54,2.69,3.84]){
      const px=x+offset
      taper(px,0,end,.143,.124,1.08,0x795c48)
      taper(px,0,end,.149,.143,.32,0x495440)
      taper(px,1.2,end,.037,.031,1.07,steel)
      taper(px,1.26,end,.081,.072,.054,steel,8)
      if(side>0){
        box(px,1.058,end+.112,.14,.16,.025,steel)
        for(const y of [1.01,1.11])taper(px,y,end+.128,.021,.019,.02,0xb9b7a3,6)
      }
    }
    for(const y of [1.55,1.83,2.24]){
      const bar=y>2?.054:.029
      for(const wing of [-1,1])box(x+wing*2.69,y,end,2.31,bar,bar,steel)
      if(side>0 || !west)box(x+side*3.84,y,z,bar,bar,4.19,steel)
    }
    if(side>0 || !west)taper(x+side*3.84,1.2,z,.04,.034,1.06,steel)
    for(const cross of [-1,1])sweep([x+side*2.69,.06,end],[x+side*(2.69+cross*1.15),1,end],[[0,.037],[1,.037]],steel)
  }
  lamp(x+3.84,z)
}

export function walkways(){
  // Keep each platform and its approach together, including the short Bay jetty.
  const paths=landings.map(()=>[] as typeof segments)
  for(const segment of segments){
    const x=(segment.a.x+segment.b.x)/2
    const closest=landings.reduce((p,q)=>Math.abs(p.x-x)<=Math.abs(q.x-x)?p:q)
    paths[landings.indexOf(closest)].push(segment)
  }
  return paths.map((path,i)=>pier(path,landings[i],i===0))
}
function pier(path:typeof segments,landing:typeof landings[number],west:boolean){
  if(west)portEdge()
  platform(landing.x,landing.z,west)
  for(const {a,b,halfWidth} of path){
    const rail=halfWidth-.12
    const length=Math.hypot(b.x-a.x,b.z-a.z)
    const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length
    // Build each segment down local +Z, then rotate its vertices onto the way.
    const start=data.length
    const trim=(p:typeof a)=>p.x===landings[0].x?4:landings.some(l=>l.x===p.x && l.z===p.z)?2.18:1.45
    const from=trim(a),to=length-trim(b)
    const steps=Math.ceil(length/2.5)
    box(0,1.13,length/2,2*halfWidth,.22,length+.06,0xba956f)
    for(let i=0;i<steps;i++){
      const z=length*i/steps
      box(0,.94,z,2*halfWidth,.18,.18,0x77412c)
      for(const side of [-1,1]){
        const x=rail*side
        box(x,.35,z,.25,1.5,.25,0xba8058)
        if(i%3===0 && i+1<steps){
          const end=length*(i+1)/steps
          const pile=(d:number,y:number):V=>[a.x+x*dz+d*dx,y,a.z-x*dx+d*dz]
          for(const y of [.12,.94])sweep(pile(z,y),pile(end,1.06-y),[[0,.07],[1,.07]],0x684431,5)
        }
        if(z>=from && z<=to)box(x,1.72,z,.06,1,.06,steel)
      }
    }
    for(const x of [-rail,rail]){
      box(x,1,length/2,.16,.22,length,0x995834)
      if(to>from){
        for(const y of [1.52,1.85,2.2])box(x,y,(from+to)/2,.05,.05,to-from,steel)
        for(const end of [from,to])box(x,1.72,end,.06,1,.06,steel)
      }
      box(x,.49,length,.23,1.16,.23,0xba8058)
    }
    for(let i=start;i<data.length;i+=6){
      const x=data[i],z=data[i+2]
      data[i]=a.x+x*dz+z*dx
      data[i+2]=a.z-x*dx+z*dz
    }
    for(let d=6;d<length-3;d+=12)globe(a.x+rail*dz+d*dx,a.z-rail*dx+d*dz)
    if(b===shortJetty[1]){
      for(const y of [1.52,1.85,2.2])box(b.x,y,b.z,2*rail,.05,.05,steel)
      for(const s of [-1,1])box(b.x+s*rail,1.72,b.z,.06,1,.06,steel)
    }
  }
  // The western quay includes open faces below the lighthouse.
  return {...complete(),solid:!west}
}

export function coast(){
  mappedGround()
  return complete()
}

// Local promenade coordinates use z=0 at the seawall and negative z inland.
function followShore(){
  const mesh=complete()
  for(const vertices of [mesh.hard,mesh.smooth.vertices]){
    for(let i=0;i<vertices.length;i+=6){
      vertices[i+2]+=seawall(vertices[i])
    }
  }
  return mesh
}

// Waterside kiosks with a shaded counter and an open terrace.
function parasol(x:number,z:number,y:number,color:number,r=1.55){
  taper(x,y,z,.045,.038,2.7,0x77513e,6)
  const rim=(i:number):V=>[x+r*cos(i*PI/6),y+2.28,z+r*sin(i*PI/6)]
  for(let i=0;i<12;i++){
    const a=rim(i),b=rim(i+1),cloth=i%2?color:0xfff2d4
    tri(a,b,[x,y+2.76,z],cloth)
    tri(a,b,[(a[0]+b[0])/2,y+2.07,(a[2]+b[2])/2],cloth,.83)
  }
}
function cafe(x:number,accent:number){
  const wood=0x9c532e,cream=0xffedc4
  box(x,1.22,-9.6,22,.17,12,0xba7952)
  box(x,3,-12.5,17,3.55,5.6,0x28455a)
  box(x,4.92,-12.3,18.3,.36,6.6,cream)
  box(x,5.18,-12.6,17.8,.18,6,accent)
  for(let i=-8;i<=8;i+=2){
    box(x+i,3,-9.66,.14,3.5,.19,wood)
    box(x+i,3.6,-9.54,.06,1.8,.07,0xffd385)
  }
  for(const s of [-1,1]){
    for(let i=0;i<10;i++)box(x+s*8.55,3,-15+i*.55,.13,3.48,.2,wood)
    box(x+s*8.85,2.86,-7.3,.16,3.1,.16,cream)
    box(x+s*10,1.57,-6,.85,.58,4,0xd08b51)
    for(let j=0;j<5;j++)oval(x+s*10,2,-7.5+j*.75,.52,.56,.58,0x4c8839,8)
  }
  for(let i=0;i<24;i++){
    const a=x-9+i*.75,col=i%2?accent:cream
    quad([a,4.78,-9.6],[a+.75,4.78,-9.6],[a+.75,4.42,-7],[a,4.42,-7],col)
    box(a+.375,4.27,-7,.75,.32,.07,col)
  }
  box(x,1.93,-9,12,1.22,.7,wood)
  box(x,2.58,-9,12.4,.13,1.03,cream)
  for(let j=-2;j<=2;j++){
    const px=x+j*3.7
    parasol(px,-5.45,1.31,accent)
    taper(px,1.31,-5.45,.09,.07,.78,steel,6)
    taper(px,2.09,-5.45,.58,.57,.09,cream)
    for(const s of [-1,1]){
      const cx=px+s*.87
      box(cx,1.76,-5.45,.48,.1,.51,accent)
      box(cx+s*.24,2.03,-5.45,.07,.52,.51,wood)
      for(const dz of [-.19,.19])box(cx,1.52,-5.45+dz,.39,.45,.055,wood)
    }
  }
}

function boulder(x:number,z:number,r:number,h:number,stone?:number){
  const color=stone??[0xb68c71,0xe3c09d,0x96857b,0xf5d8b7,0x887771][Math.floor(random()*5)]
  const phase=random()*PI
  const rim:V[]=[],top:V[]=[]
  for(let j=0;j<6;j++){
    const a=phase+j*PI/3,dx=r*cos(a),dz=r*sin(a)
    rim.push([x+dx,-.16,z+dz])
    top.push([x+.63*dx,h*(.58+random()*.46),z+.68*dz])
  }
  for(let j=0;j<6;j++){
    const k=(j+1)%6
    quad(rim[j],rim[k],top[k],top[j],color,.64+.28*sin(j))
    tri(top[j],top[k],[x,h*1.04,z],color,1.1)
  }
}
export function breakwaters(){
  const sections=[]
  for(const path of reefs){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z))
      for(let j=0;j<=n;j++){
        for(const lane of [-1,0,1]){
          boulder(a.x+(b.x-a.x)*j/n+random()*.48,a.z+(b.z-a.z)*j/n+lane+random()*.42,
            .77+random()*.42,.4+random()*.6+(lane===0?.47:0))
        }
      }
    }
    sections.push(complete())
  }
  // Old Port's west arm already forms part of the mapped coastline.
  for(let j=0;j<116;j++)boulder(-246-j*.62,-79+j*1.1,1.48,1.1+random()*.78)
  for(let j=0;j<105;j++)boulder(-323-j*1.8,55-j*.215,1.56,1.1+random()*.78)
  sections.push(complete())
  for(let i=1;i<beach.length;i++){
    const a=beach[i-1],b=beach[i]
    quad([a.x,1.24,seawall(a.x)-.4],[b.x,1.24,seawall(b.x)-.4],[b.x,-.02,b.z],[a.x,-.02,a.z],0xedc891)
    // Keep parasols and loungers clear of the Beach jetty.
    if(i>4 && i<29 && landings.every(p=>Math.abs(p.x-b.x)>3)){
      for(const offset of [2.4,6.2]){
        const y=1.24-1.26*(offset+.4)/(b.z-seawall(b.x)+.4)
        const z=seawall(b.x)+offset
        parasol(b.x,z,y,i%3?0x24a4b9:0xe37d40,1.36)
        for(const side of [-1,1])box(b.x+side*.83,y+.22,z,.63,.24,1.96,0xffefd0)
      }
    }
  }
  sections.push(complete())
  return sections
}

export function timberDecks(){
  for(const edge of lookouts){
    for(let i=1;i<edge.length;i++){
      const a=edge[i-1],b=edge[i]
      quad([a.x,1.25,seawall(a.x)-.46],[b.x,1.25,seawall(b.x)-.46],[b.x,1.25,b.z],[a.x,1.25,a.z],0xc08d60)
      quad([a.x,1.25,a.z],[b.x,1.25,b.z],[b.x,.91,b.z],[a.x,.91,a.z],0x835338)
      for(let z=b.z-.38;z>seawall(b.x);z-=4.2)taper(b.x,-.4,z,.18,.16,1.56,0x63442e,7)
      if(edge===belvedere){
        const rim=(p:typeof a,y:number):V=>[p.x,y,p.z-.14]
        for(const y of [1.59,2.24])sweep(rim(a,y),rim(b,y),[[0,.044],[1,.044]],steel,6)
        taper(b.x,1.23,b.z-.14,.052,.045,1.06,steel,6)
        if(i%4===0 && i<edge.length-1)globe(b.x,b.z-1.1)
        if(i>10 && i<22 && i%4===0){
          box(b.x,1.53,b.z-3.5,2,.56,.58,0x754533)
          box(b.x,1.86,b.z-3.5,2.2,.12,.72,0xeab776)
        }
      }else if(i%3===0 && i<edge.length-1){
        for(let z=b.z-1;z>seawall(b.x);z-=6)globe(b.x,z)
      }
    }
  }
  return complete()
}

const crossings=[-192,-32,14,66,182,302,361]
const plaza=(x:number)=>x>=132 && x<=193
const terrace=(x:number)=>plaza(x) || Math.abs(x-232)<8 || cafes.some(c=>Math.abs(x-c)<12)
export function promenade(){
  cafes.forEach((x,i)=>cafe(x,[0x277f86,0xc8482d,0x098485,0xf3a723,0xd13631,0x25566b,0xdd6a35][i]))
  // Two turquoise paving bands frame the broad walk behind the paired piers.
  for(let i=0;i<30;i++){
    const x=133+i*2
    for(const z of [-2.4,-12]){
      box(x,1.165,z,1.99,.04,3.6,i%2?0x20bbbe:0x39caca)
      if(i%4===1 && Math.abs(x-158)>3 && Math.abs(x-174)>3){
        box(x,1.27,z,2.4,.22,2.5,0xf8dba6)
        box(x,1.39,z,2.1,.04,2.19,0x558745)
        palm(x,z,7+2*random())
      }
    }
    box(x,1.16,-7.2,1.99,.055,6,i%3?0xeabc8f:0xf3cc9d)
    if(Math.abs(x-158)<2 || Math.abs(x-174)<2)box(x,1.2,-2.4,2,.04,3.8,0xf6d8b0)
  }
  // Join continuous strips only where the original 2 m endpoints are collinear.
  // Keep tile colours, lane markings and breaks in the median independent.
  const median=(x:number)=>x>-234 && x<434 && crossings.every(c=>Math.abs(c-x)>2)
  for(let start=-240;start<440;){
    let end=start+2
    const planted=median(start+1)
    const slope=seawall(end)-seawall(start)
    while(end<440 && median(end+1)===planted && Math.abs(seawall(end+2)-seawall(end)-slope)<1e-8)end+=2
    const x=(start+end)/2,w=end-start
    box(x,1.13,-.25,w,.14,.5,0xffedd2)
    box(x,1.122,-12,w,.04,12,0x84a656)
    box(x,1.132,-17,w,.06,2,0xb77960)
    for(const z of [-15.98,-18.02])box(x,1.157,z,w,.024,.065,0xfff0ce)
    box(x,1.12,-26,w,.035,16,0x535760)
    if(planted)box(x,1.18,-25,w,.17,1.4,0x719045)
    start=end
  }
  for(let i=-239;i<440;i+=2){
    box(i,1.116,-3,1.988,.03,6,i%4===1?0xf4ddba:0xe6ccaa)
    if(i%6===1 || i%6===-5){
      for(const row of [-22,-28])box(i,1.15,row,1.8,.024,.093,0xfff5df)
      if(random()>.31 && i>-233 && i<433 && crossings.every(x=>Math.abs(i-x)>3)){
        box(i,1.62,-31.6,1.86,.8,3.8,random()>.5?0x456685:0xffe6c6)
        box(i,2.2,-31.6,1.67,.51,2.4,0x354757)
        box(i,2.48,-31.6,1.61,.12,1.72,0xd1dad9)
        for(const s of [-1,1])box(i+s*.64,1.72,-29.68,.37,.16,.09,0xffefb4)
      }
    }
    if((i>259 && i<421) || lookouts.some(edge=>i>edge[0].x && i<edge.at(-1)!.x))continue
    for(const offset of [-.5,.5]){
      boulder(i+offset,.38+random()*.48,.81+random()*.42,.89+random()*.45,
        [0xe3c8aa,0xf1d8ae,0xc5a488,0xedc291][Math.floor(random()*4)])
      boulder(i+offset+random()*.42,1.32+random()*.42,.55+random()*.48,.26+random()*.64,
        random()<.5?0x8e7667:0xad9580)
    }
  }
  for(const x of crossings){
    for(const lane of [-29,-21]){
      for(let j=-3;j<=3;j++)box(x,1.161,lane+j*.83,3.8,.025,.42,0xfff9da)
      for(const s of [-1,1])box(x+3*s,1.166,lane,.23,.025,5.6,0xfff5dc)
    }
  }
  for(let i=-228;i<420;i+=24){
    if(terrace(i))continue
    for(const direction of [-1,1]){
      const x=i+direction*11
      quad([i-1,1.15,-6],[i+1,1.15,-6],[x+1,1.15,-16],[x-1,1.15,-16],0xffe6c6)
    }
  }
  for(let x=-232;x<430;x+=14){
    if(Math.abs(x+191)<6 || Math.abs(x)<24)continue
    if(terrace(x+3))continue
    lamp(x,-.64)
    for(const offset of [-.84,.84])box(x+3+offset,1.46,-3.9,.09,.63,.54,steel)
    for(const z of [-4.08,-3.9,-3.72])box(x+3,1.78,z,2.1,.09,.163,0xad5d35)
    for(const y of [1.93,2.12])box(x+3,y,-4.13,2.1,.154,.076,0xce7d40)
    for(const dx of [-.84,.84])box(x+3+dx,1.96,-4.19,.065,.51,.06,steel)
  }
  return followShore()
}

// The long axis follows the boulevard. Heights share the same scale as
// the compressed eastern promenade, retaining the relative tower heights.
export function trilogy(){
  const ivory=0xfff4df,aluminium=0xd4e1e4,slate=0x203951
  const centre=361,street=seawall(centre)-35
  const tower=(x:number,floors:number,height:number,west:boolean)=>{
    const z=street-12,step=(height-9)/floors
    // Rounded glass returns, a flat recessed seafront and a sloping crown.
    const outline:V[]=[]
    for(const s of [-1,1]){
      for(let j=0;j<=10;j++){
        const a=PI*j/10
        outline.push([s*(5.8+3.3*sin(a)),0,-s*7*cos(a)])
      }
    }
    const edge=(i:number,y:number,offset=0):V=>{
      const [u,,v]=outline[i%outline.length]
      return [x+u*(1+offset/9),y,z+v*(1+offset/7)]
    }
    function wrap(y:number,h:number,offset:number,color:number){
      for(let j=0;j<outline.length;j++){
        const a=edge(j,y+h,offset),b=edge(j+1,y+h,offset)
        quad(edge(j,y,offset),edge(j+1,y,offset),b,a,color)
      }
    }
    for(let i=0;i<floors;i++){
      const y=9+i*step
      const glass=i%7===2?0x42617c:i%4===0?0x52768d:0x345672
      wrap(y,step,0,glass)
      wrap(y,.17,.14,aluminium)
      for(let j=0;j<outline.length;j++){
        if(j===10||j===21)continue
        const a=edge(j,y,.04),b=edge(j,y+step,.04)
        const w=j%2?.052:.104
        quad(a,[a[0]+w,a[1],a[2]+w], [b[0]+w,b[1],b[2]+w],b,aluminium)
      }
      const office=west && i<16
      const shade=i%5===1?0x739bb0:0x537993
      for(let k=-3;k<=3;k++){
        box(x+k*1.65,y+step*.5,z+7.035,1.52,step-.22,.055,(i*7+k*11)%23===2?0xf9cb87:shade)
      }
      if(!office){
        box(x,y,z+7.77,12.4,.22,1.8,ivory)
        box(x,y+.38,z+8.59,12.3,.52,.064,0x7094a8)
        box(x,y+.67,z+8.6,12.36,.055,.085,ivory)
      }
    }
    for(const s of [-1,1]){
      box(x+s*6.16,(height+9)/2,z+7.51,.49,height-9,2.4,ivory)
      box(x+s*5.86,(height+9)/2,z-7.12,.52,height-9,.38,aluminium)
    }
    if(west){
      const y=9+16*step
      box(x,y,z+7,15,.58,7.3,ivory)
      box(x,y+.69,z+10.54,14.95,.85,.11,slate)
      for(const s of [-1,1])sweep([x+s*5,y-3,z+7],[x+s*7,y,z+10],[[0,.2],[1,.34]],ivory,6)
    }
    const crown=(i:number):V=>{
      const p=edge(i,height,.26)
      p[1]+=3.3+(west?-1:1)*(p[0]-x)*.27
      return p
    }
    for(let j=0;j<outline.length;j++){
      const a=crown(j),b=crown(j+1)
      quad(edge(j,height),edge(j+1,height),b,a,slate)
      quad([a[0],a[1]-.65,a[2]],[b[0],b[1]-.65,b[2]],b,a,ivory)
      tri(a,b,[x,height+3.3,z],aluminium)
    }
  }
  box(centre,1.22,street-23,74,.24,46,0xdac6a4)
  for(const s of [-1,1]){
    const x=centre+s*23
    box(x,5,street-14,26,8,24,slate)
    for(const y of [2,4.4,6.8,9])box(x,y,street-14,26.4,.38,24.5,ivory)
    for(let j=-5;j<=5;j++)box(x+j*2.5,5,street-1.91,.15,8,.27,aluminium)
    for(const offset of [-9,9])oval(x+offset,9.5,street-5,2,.8,1.6,0x58864b,8)
  }
  tower(centre-23,39,86,true)
  tower(centre+23,37,79,false)
  box(centre,18,street-35,40,35,13,0x406078)
  for(let i=0;i<=16;i++)box(centre,2+i*2.1,street-35,40.5,.32,15,ivory)
  for(let i=-5;i<=5;i++)box(centre+i*3.86,18,street-28,.28,34,1.5,ivory)
  box(centre,1.42,street-14,7,.16,18,0x40b8b8)
  for(const s of [-1,1])for(let i=0;i<5;i++){
    const x=centre+6.6*s,z=street-5-i*4.5
    taper(x,1.3,z,.14,.12,3,0x705038,7)
    oval(x,4.72,z,1.55,1.54,1.55,0x518747,8)
  }
  return complete()
}

// Keep the entire cathedral lot on the inland side of the 16 m boulevard.
export function cathedral(){
  for(const x of [7,11]){
    box(x,6,-52,1.35,12,1.5,0xffd480)
    for(const y of [8,10.3,11.9])box(x,y,-52,1.6,.15,1.7,0xfff0cc)
    for(const dx of [-.26,.26])box(x+dx,11.1,-51.23,.26,1,.1,0x684040)
    box(x,9,-51.23,.39,1.2,.1,0x976646)
    taper(x,12,-52,.81,.76,.14,0xffdb94)
    oval(x,12.12,-52,.71,.83,.71,0x96857a,12)
    box(x,13.2,-52,.065,.69,.07,0xffdb73)
    box(x,13.32,-52,.37,.075,.075,0xffdb73)
    for(const s of [-1,1]){
      box(x+s*.59,6,-51.24,.105,11.8,.14,0xffebbd)
      box(x+s*.68,11.1,-52,.06,1.08,.56,0x563c37)
    }
    for(const y of [2,6,9.86])box(x,y,-52,1.52,.12,1.64,0xffedc4)
  }
  box(9,4,-54,4,8,5.92,0xfff0d7)
  for(const s of [-1,1]){
    quad([9,9.62,-51],[9,9.62,-57],[9+s*2.35,8,-57],[9+s*2.35,8,-51],0xb25132)
    tri([9,9.62,-51],[9+s*2.35,8,-51],[9,8,-51],0xffda99)
  }
  for(const dx of [-1.42,-.49,.49,1.42]){
    taper(9+dx,.1,-50.83,.083,.073,5.6,0xffedca,8)
    box(9+dx,5.59,-50.83,.24,.17,.24,0xfff0ce)
  }
  box(9,5.81,-50.85,3.25,.25,.49,0xffe6bc)
  for(const s of [-1,1]){
    box(9+s*2.7,3.8,-54,1.8,7.6,4,0xffedcd)
    box(9+s*2.7,7.65,-54,2,.3,4.2,0xd16226)
    for(let i=0;i<4;i++)box(9+s*3.62,5.4,-55.5+i,.06,2,.47,0x8c4d34)
  }
  for(let j=-1;j<=1;j++){
    box(9+j,3,-50.94,.57,4,.1,0x874432)
    oval(9+j,5,-50.94,.285,.44,.07,0x874432)
  }
  for(let i=-1;i<=1;i++){
    box(9+i,7,-50.98,.46,1.32,.1,0x7f5450)
    oval(9+i,7.66,-50.99,.23,.27,.055,0x7f5450)
    box(9+i,7.03,-50.91,.039,1.49,.045,0xffdb9c)
    box(9+i,7.5,-50.91,.46,.046,.045,0xffdb9c)
    box(9+i,6.32,-50.93,.67,.092,.23,0xffecc8)
    box(9+i,1.43,-50.87,.57,2.52,.083,0x643423)
    box(9+i,1.43,-50.8,.028,2.52,.056,0xd78f4b)
    box(9+i,2.74,-50.82,.64,.084,.093,0xe8a369)
  }
  for(const s of [-1,1]){
    sweep([9,9.64,-50.95],[9+s*2.35,8,-50.95],[[0,.084],[1,.084]],0xffe6bc,8)
    for(let j=0;j<=4;j++)box(9+s*3.59,3.8,-56+j,.12,7.6,.12,0xffdfac)
  }
  box(9,8.06,-50.93,4.55,.14,.26,0xffe6bc)
  oval(9,8.68,-50.94,.34,.39,.066,0xffe7b5)
  oval(9,8.68,-50.87,.235,.28,.05,0x57627d)
  box(9,8.68,-50.8,.052,.56,.052,0xffe7b5)
  box(9,8.68,-50.8,.46,.052,.052,0xffe7b5)
  box(9,13.3,-54,.09,1,.09,0xffe6ad)
  box(9,13.48,-54,.58,.09,.09,0xffe6ad)
  taper(9,8,-54,2.4,2.2,3,0xf3e7d0)
  for(const y of [8.8,10.8])taper(9,y,-54,2.39,2.38,.22,0xffe7b6)
  for(let i=0;i<8;i++)taper(9,11+2*sin(i*.19),-54,2.2*cos(i*.19),2.2*cos((i+1)*.19),2*(sin((i+1)*.19)-sin(i*.19)),0x9b9790)
  for(let i=0;i<12;i++){
    const a=2*PI*i/12
    taper(9+2.25*cos(a),9.2,-54+2.25*sin(a),.16,.145,1.48,0x784c43)
  }
  const landmark=complete()
  const x=3,z=seawall(x)-49.5
  for(const vertices of [landmark.hard,landmark.smooth.vertices]){
    for(let i=0;i<vertices.length;i+=6){
      vertices[i]=(vertices[i]-9)*1.88+x
      vertices[i+1]=vertices[i+1]*1.24+1.66
      vertices[i+2]=(vertices[i+2]+54)*1.8+z
    }
  }
  return landmark
}

// The two seafront offices have very different silhouettes. The taller
// concrete grid faces the road, with an open ground floor and recessed glass.
function boulevardOffices(){
  const x=-23,z=-49
  box(x,17,z,22,26,15,0x948f83)
  box(x,2,z-1,18,4,10,0x263336)
  box(x,16,z+7.57,21.8,27,.2,0x233440)
  for(let col=0;col<=8;col++){
    const u=x-10.8+col*2.7
    box(u,17,z+8.1,.29,26.8,1.08,0xd4cdb9)
    if(col%2===0)box(u,2.38,z+7.9,.51,4.76,.64,0xa7a496)
    if(col===8)break
    for(let floor=0;floor<8;floor++){
      const y=5.75+floor*3.18
      const glass=[0x243b4d,0x304654,0x40596b,0x354554][(floor*7+col*3+Math.floor(floor*col/3))%4]
      box(u+1.35,y,z+7.72,2.54,2.46,.12,glass)
      box(u+1.35,y,z+7.82,.08,2.42,.09,0x16252e)
      box(u+1.35,y+.65,z+7.86,2.52,.092,.13,0x151f26)
      if((col*17+floor*11)%7===2)box(u+1.35,y+.18,z+7.82,2.4,.74,.08,0x897e6b)
    }
  }
  for(let i=0;i<=8;i++){
    box(x,4.42+i*3.18,z+7.98,22,.55,.77,0x928e7f)
    box(x,4.1+i*3.18,z+7.96,22,.14,.76,0x413f3a)
  }
  box(x,30.22,z,22.64,.48,17.4,0xeee7d6)
  box(x-3,31.25,z-3,8,2,6,0xc3bbaa)
  for(const side of [-1,1]){
    for(let f=0;f<8;f++)for(let j=0;j<4;j++)
      box(x+side*11.03,5.7+f*3.18,z-5+j*3.2,.1,1.85,1.53,0x364b59)
    for(const dx of [0,1.1])box(x+side*(10.9-dx),17,z+8.45,.38,27,1.1,0xc8beac)
  }
  // Slim glazed corner and limestone end wall of the western block.
  box(-63,12,-49,17,24,14,0xd6c4ac)
  box(-68,12,-41.7,7,24,1,0x25516a)
  for(let i=0;i<5;i++)box(-71.5+1.75*i,12,-41.12,.13,24,.25,0x7396aa)
  for(let i=0;i<8;i++){
    box(-68,2.95+i*3,-41.1,7,.13,.22,0x142d45)
    for(let j=0;j<3;j++)box(-62+j*2.86,1.7+i*3,-41.98,1.5,1.74,.19,0x435762)
  }
  box(-63,24.09,-49,17.6,.33,15.9,0xf6f0de)
  // Turquoise sign on the west facade, with a sun over the sea.
  box(-61,15,-41.64,6.6,14,.32,0x344656)
  box(-61,15,-41.44,6.3,13.7,.1,0x0b99ba)
  oval(-61,16,-41.36,2,2,.1,0xffcb65,16)
  for(let i=0;i<3;i++)box(-61,14-i*.63,-41.23,5-i*.84,.32,.1,0xecffff)
  // Recessed kiosks between the taller buildings.
  box(-43,2.9,-46,17,5.8,13,0xe8dbc4)
  for(let i=0;i<6;i++)box(-50+i*2.8,2.7,-39.4,2.53,3.14,.2,0x29414a)
  box(-43,4.55,-39,17.2,.4,3.4,0xc5bfa8)
}

// Separate the panes from the masonry in one batch so only glass reflects the sun.
type Pane=[V,V,V,V,number]
type Profile=[number,number][] // x, depth along the street-facing edge, west to east
function office(x:number,z:number,panes:Pane[]){
  const stone=0xffefda,white=0xf5f2e9,bronze=0xad7550,steel=0x375261
  // Each facade starts on a recessed retail floor and follows a different plan.
  // The bevels catch the low western sun, even when the broad front is in shade.
  function curtain(profile:Profile,floors:number,glass:number,trim:number,band:number,fin:number){
    const h=3+floors*3
    box(x,h/2,z-1,11.8,h,8,trim)
    box(x,1.52,z+4,11.7,3,3,steel)
    for(const side of [-1,1]){
      const u=x+side*5.94
      for(let j=0;j<floors;j++){
        const y=4+j*3
        for(const v of [-3.6,-1.2,1.2]){
          quad([u,y,z+v],[u,y,z+v+1.5],[u,y+1.62,z+v+1.5],[u,y+1.62,z+v],steel)
        }
      }
    }
    // Close the side reveals when the curtain projects beyond the main block.
    for(const [a,d] of [profile[0],profile[profile.length-1]]){
      if(d>3)box(x+a,h/2,z+(3+d)/2,.16,h,d-3,trim)
    }
    for(const [i,[a,d]] of profile.entries()){
      const u=x+a
      box(u,(h+3)/2,z+d-.4,fin,h-2,fin+.98,trim)
      if(!profile[i+1])break
      const [b,e]=profile[i+1]
      const v=x+b
      for(let j=0;j<floors;j++){
        const y=3+j*3,top=y+3
        const base:V=[u,y+band,z+d],end:V=[v,y+band,z+e]
        // Set the raked glass deeper into the angled corner bays.
        const inset=(e-d>b-a ? .69 : .36)+.22*sin(i*3+j*2.35)
        const left:V=[u,top,z+d-inset],right:V=[v,top,z+e-inset]
        panes.push([base,end,right,left,glass])
        quad([u,y,z+d],[v,y,z+e],end,base,trim)
        quad(left,right,[v,top,z+e],[u,top,z+d],steel)
      }
      quad([u,h,z+d],[v,h,z+e],[v,h+.58,z+e],[u,h+.58,z+d],trim)
      quad([u,h,z+d],[v,h,z+e],[v,h,z+2.9],[u,h,z+2.9],trim)
    }
    return h
  }
  if(x===27){
    // Rounded white corner and recessed terraces east of the church.
    const h=curtain([[-5.9,3],[-3.97,5.55],[-2.8,6.35],[.1,6.8],[3.1,6.8],[5.9,6.8]],6,0x245e86,white,.16,.51)
    for(let i=0;i<2;i++){
      const y=h+1.5+3*i
      box(x+1,y,z-i,9,3,9,white)
      box(x+1,y,z+4.58-i,8.5,1.8,.21,steel)
      box(x,y+1.5,z-i,11.4,.31,12,white)
      box(x,y-1.08,z+5.9-i,11.45,.65,.14,white)
    }
  }else if(x===79){
    // Bowed sea-green curtain wall beneath a broad cantilevered shade.
    const h=curtain([[-5.9,3],[-4.7,5.55],[-2.55,6.52],[0,7],[2.55,6.52],[4.45,5.25],[5.9,3]],8,0x19616b,steel,.26,.1)
    box(x,h+.5,z,12.7,.45,15,stone)
    box(x-1,h+1.6,z-1,7,2,7,white)
    for(let i=0;i<3;i++)box(x,h+1+i*.36,z+2.56,7,.14,.23,steel)
    for(const s of [-1,1])for(const offset of [-4.7,-1.7,1.3]){
      box(x+s*5.94,h/2,z+offset,.55,h,.47,stone)
    }
  }else if(x===157){
    // Bronze fins, a dark stair core and an offset penthouse.
    const h=curtain([[-5.9,3],[-4.1,5.75],[-1.95,6.2],[.2,6.2],[2.35,6.2],[5.9,3]],7,0x192f44,bronze,.09,.19)
    box(x+4,h/2+1,z+4.8,3.8,h+2,3.5,steel)
    for(let j=0;j<4;j++)box(x+2.6+j*.94,h/2+1,z+6.6,.18,h+2,.47,bronze)
    box(x+2,h+1,z,7,2.1,11,steel)
  }else if(x===222){
    // Deep horizontal eyebrows wrapping around a chamfered corner.
    const h=curtain([[-5.9,3],[-3.4,6.65],[1,6.65],[5.9,6.65]],5,0x2d5667,white,.65,.13)
    for(let y=3;y<=h;y+=3)box(x,y,z+.7,12.6,.32,13.4,white)
    box(x-2,h+1.6,z,7,3,8,stone)
    box(x-2,h+1.65,z+4,6,1.66,.25,steel)
  }else if(x===287){
    // Two projecting bays separated by a tall central spine.
    const h=curtain([[-5.9,3],[-3.7,6.5],[-.65,5],[.65,3.6],[2.6,6.5],[5.9,3]],8,0x386687,stone,.42,.18)
    box(x,h/2+1,z+4.9,1.5,h+2,3.9,stone)
    box(x-2,h+1,z,6,2,9,stone)
    box(x+2.7,h+.32,z,6,.45,13,steel)
  }else{
    // Low port offices with a narrow glazed stair tower.
    const h=curtain([[-5.9,3],[-4,5.75],[-1,5.75],[2.5,5.75],[5.9,5.75]],4,0x4d6877,stone,.86,.24)
    box(x-3,h/2+2,z+2.5,3.6,h+4,7.5,bronze)
    box(x-3,h/2+1.5,z+6.3,2.7,h+2,.18,steel)
    for(let j=0;j<3;j++)box(x-4+j,h/2+2,z+6.44,.15,h+4,.3,stone)
  }
}

export function scenery(){
  const panes:Pane[]=[]
  boulevardOffices()
  box(3,1.18,-49.5,25,.15,20,0xdac29d)
  for(let i=0;i<4;i++)box(3,1.3+i*.12,-49.5,18.3-i*.42,.16,16-i*.63,0xffe6be)
  for(const side of [-1,1]){
    for(const z of [-37,-42,-47,-52]){
      const x=3+side*10.4
      box(x,1.51,z,2.3,.54,3.45,0xcc9468)
      oval(x,2,z,1.1,.69,1.66,0x598343,8)
      oval(x,5,z,.76,3.7,.76,0x225938,10)
    }
    for(let j=0;j<5;j++)box(3+side*(4+j*1.1),1.32,-35,.75,.11,1.1,0xc79974)
  }
  const offices={...followShore(),solid:true}
  const trees=[]
  let boundary=-120
  for(let x=-233;x<423;x+=4.5+random()*7){
    if(x>=boundary){
      trees.push(followShore())
      boundary+=120
    }
    const row=-7.55-random()*1.7
    if(Math.abs(x+191)<5 || Math.abs(x-15)<6 || Math.abs(x+14)<6)continue
    if(terrace(x))continue
    palm(x,row,8+random()*7.8)
    const flowering=random()<.38
    for(let j=0;j<6;j++){
      const px=x+random()*3,pz=row+random()*1.3
      oval(px,1.54+random()*.6,pz,.9,.66,.85,random()>.5?0x73982c:0x48772e,10)
      if(flowering)oval(px,2.17+random()*.4,pz+.18,.54,.42,.49,j%2?0xe73176:0xfa6288,10)
    }
  }
  trees.push(followShore())
  boundary=-120
  for(let i=-232;i<423;i+=4.6){
    if(i>=boundary){
      trees.push(followShore())
      boundary+=120
    }
    if(terrace(i))continue
    const y=3.6+random()*2.2,z=-10-random()*5
    taper(i,1,z,.16,.12,y-1,0x71412c)
    for(let j=0;j<5;j++){
      const a=i+j*2.4,top=y+random()*1.7
      const x=i+1.67*cos(a),depth=z+1.42*sin(a)
      sweep([i,y-1.6,z],[x,top,depth],[[0,.113],[1,.054]],0x62563e,5)
      oval(x,top,depth,2.23,1.39,1.84,[0x405e31,0x354f2f,0x719044,0x244932,0x536c2b][j],8)
      if(Math.abs(i)<145)for(let k=0;k<4;k++){
        const t=k*1.57+a
        oval(x+1.86*cos(t),top+.66*sin(t*5+i),depth+1.5*sin(t),1.04,.98+.4*cos(t),1.1,k%2?0x527039:0x344c25,6)
      }
    }
  }
  trees.push(followShore())
  // Small stepped outdoor theatre between the big lookout and the beach.
  for(let j=0;j<4;j++){
    const r=4+j*.85
    for(let i=0;i<18;i++){
      const point=(k:number,radius:number,y:number):V=>[232+radius*cos(k*PI/18),y,-8-radius*sin(k*PI/18)]
      const y=1.42+j*.29
      quad(point(i,r,1.12),point(i+1,r,1.12),point(i+1,r,y),point(i,r,y),0xc99c76)
      quad(point(i,r,y),point(i+1,r,y),point(i+1,r+.85,y),point(i,r+.85,y),0xffead1)
      quad(point(i,r+.85,y),point(i+1,r+.85,y),point(i+1,r+.85,1.12),point(i,r+.85,1.12),0xc99c76)
    }
  }
  for(let x=-230;x<430;x+=8){
    if(crossings.some(c=>Math.abs(c-x)<4))continue
    taper(x,1.14,-25,.17,.12,3,0x71412c,6)
    oval(x,4.42,-25,2.4,1.83,2.13,x%3?0x508131:0x7d9d36,8)
  }
  const median=followShore()
  // Vary the street frontage, leaving cross streets open to the inland roofs.
  for(let x=-220;x<430;x+=13){
    if(Math.abs(x-361)<43 || (x>=-78 && x<=14) || (x+220)%65===26)continue
    const z=-42-random()*10
    if([-168,27,79,157,222,287].includes(x)){
      office(x,z,panes)
      continue
    }
    const lot=(x+220)/13
    const style=lot%4
    const bays=3+lot%3
    const floors=3+Math.floor(random()*4)
    const h=2+floors*3
    box(x,h/2,z,12,h,11,[0xfff2d9,0xf3c49e,0xffe6c6,0xe5e4d7][Math.floor(random()*4)])
    box(x,h,z,12.4,.37,11.4,0xfff1d4)
    if(style!==0){
      box(x+1,h+.7,z,6,1.4,6,0xffce97)
      box(x+2,h+1.6,z,3,.6,3,0xffe6ba)
    }
    if(style===1){
      box(x-1,h+1.86,z,8,.27,7,0xffedcd)
      for(const dx of [-4.7,2.7])box(x+dx,h+1,z+3,.17,1.8,.17,0xf5caaa)
    }
    // Sunlit roof parapets, shaded light wells and rooftop air conditioners.
    for(const side of [-1,1]){
      box(x,h+.38,z+side*5.45,12.25,.47,.22,0xffebce)
      box(x+side*6,h+.38,z,.22,.47,10.75,0xecc39b)
    }
    const units=1+Math.abs(x)%3
    for(let i=0;i<units;i++){
      const ux=x-4+i*2
      box(ux,h+.24,z-3.8,1.68,.12,1.65,0x956f60)
      box(ux,h+.62,z-3.8,1.32,.82,1.25,0xfff3e5)
      taper(ux,h+1.03,z-3.8,.4,.4,.02,0x53546a,8)
    }
    const canvas=[0xc95b36,0x208b89,0xe5a036][Math.abs(x)%3]
    // Side windows, rooftop solar tanks and shaded shopfronts.
    for(const side of [-1,1]){
      for(let y=4;y<h-1;y+=3){
        for(const dz of [-2.7,1.5]){
          const pane=(y+dz+x)%5
          box(x+side*6.015,y,z+dz,.08,1.57,1.69,pane>3?0xffbf76:0x606580)
          box(x+side*6.13,y-.83,z+dz,.32,.14,1.89,0xffe6c6)
        }
      }
    }
    for(const offset of [-3.6,3.8]){
      sweep([x+offset-.82,h+1.07,z+3.45],[x+offset+.82,h+1.07,z+3.45],
        [[0,.22],[.1,.38],[.9,.38],[1,.22]],0xfaf0d9,8)
      quad([x+offset-1,h+.9,z+3.7],[x+offset+1,h+.9,z+3.7],
        [x+offset+1,h+.28,z+4.9],[x+offset-1,h+.28,z+4.9],0x293f5a)
    }
    // Alternate inset loggias, split balconies, rounded ends and stair towers.
    if(style===3){
      box(x-4.5,h/2+1,z+5.9,2.95,h+2,1.66,0xe0b28f)
      for(let y=4;y<h;y+=3)box(x-4.5,y,z+6.78,1.12,1.72,.13,0x354c59)
    }
    if(style===0){
      box(x+1.6,h+1.6,z,7.4,3.2,9,0xffe6c6)
      box(x+1.6,h+1.65,z+4.54,6.6,1.65,.18,0x3f5063)
      box(x+1.6,h+3.26,z,8.35,.27,10.6,0xfff8ec)
    }
    for(let y=3;y<h;y+=3){
      const width=style===3?9:11.5
      const center=style===3?x+1.5:x
      const span=width/bays
      for(let j=0;j<bays;j++){
        const px=center+(j-(bays-1)/2)*span
        box(px,y,z+5.5,span-.47,2,.1,random()<.24?0x596887:0x334d72)
        box(px,y,z+5.57,.081,2,.07,0xf2ccad)
        if(random()<.24 && style!==0){
          const w=span*.45
          quad([px-w,y+1,z+5.6],[px+w,y+1,z+5.6],[px+w,y+.58,z+6.85],[px-w,y+.58,z+6.85],canvas)
          box(px,y+.5,z+6.85,w*2,.16,.06,canvas)
        }
      }
      if(style===2){
        for(const s of [-1,1])taper(x+s*4,y-1,z+6.15,1.95,1.94,.37,0xfff8ec,10)
      }
      if(style===0)for(const edge of [-5.64,5.64])box(x+edge,y,z+6.13,.45,3,1.35,0xf5c999)
      const sections=style===1?2:1
      for(let j=0;j<sections;j++){
        const px=center+(j-(sections-1)/2)*5.94,w=sections===2?5:width+.35
        box(px,y-1,z+5.52,w,.24,2.1,0xffe3c2)
        box(px,y-.51,z+6.53,w,.48,.08,style===0?0x446172:style===1?0x688195:0xedc4a0)
        box(px,y-.17,z+6.53,w,.074,.1,0x695466)
      }
    }
  }
  // Smaller apartment courts behind the seafront, stepped down near the port.
  for(let row=0;row<2;row++){
    for(let x=-229+row*7;x<430;x+=12+random()*7){
      if(Math.abs(x-361)<43 || (row===0 && x>-10 && x<16) || random()<.2)continue
      const z=-66-row*20-random()*6
      const h=6+random()*(x<-145?7:row?17:11)
      box(x,h/2,z,10,h,10,random()>.5?0xd39676:0xffe0bc)
      box(x,h,z,10.6,.4,10.6,0xffe3ce)
      box(x+1,h+.67,z,4,1.3,4,0xd69c86)
      for(let y=4;y<h-1;y+=3)box(x,y,z+5,8,1.35,.15,0x536380)
    }
  }
  const blocks=followShore()
  // Group distant houses into districts, using only silhouettes at this scale.
  for(let row=0;row<5;row++){
    for(let x=-398;x<896;x+=13+random()*6){
      const edge=Math.max(0,x-430)
      const z=(edge?-124-edge*.145:-184)-row*22-random()*8
      const hill=sin(x*.043+row*.36)
      if(hill<-.6 && random()<.7)continue
      const h=5+row*1.6+hill*3+random()*(edge && !row?19:8)
      box(x,h/2,z,11,h,12,[0xf7dfc2,0xd39883,0xecd7bd,0xe4c6a9][Math.floor(random()*4)])
      if(random()<.45)box(x+1,h+.8,z,6,1.6,6,0xffdfc1)
      if(edge && !row)for(let y=3;y<h;y+=3)box(x,y,z+6,9,1.33,.16,0x65788c)
    }
  }
  // Continue the boulevard past the playable boundary towards the headland.
  for(let x=440;x<820;x+=6){
    const z=seawall(440)-.145*(x-440)
    box(x,1.12,z-25,6.03,.04,16,0x555c69)
    box(x,1.13,z-11,6.03,.06,12,0x86a262)
    box(x,1.12,z-2.5,6.03,.05,5,0xf6dab4)
    for(const lane of [-9,-25]){
      taper(x,1.1,z+lane,.19,.15,3.4,0x65432e,6)
      oval(x,4.8,z+lane,2.63,2.2,2.44,random()>.5?0x527e43:0x7e9637,8)
    }
  }
  const hillside=complete()
  for(const pane of panes)quad(...pane)
  const windows=followShore()
  return {offices,blocks,church:cathedral(),hillside,trees,median,windows}
}

export function horizon(){
  // Stagger the spurs in depth. Baked sunset colours keep distant folds soft
  // even where the low directional light would put a face in full shadow.
  const ranges=[
    [515,57,0xa1b7c8,0xc9cad0],
    [395,39,0x829db1,0x9eaab6],
    [298,25,0x698090,0x94a2ab],
    [230,17,0x536e76,0x808d91]
  ]
  for(const [layer,[depth,height,shade,light]] of ranges.entries()){
    let prev:V[]=[]
    for(let x=-900;x<=1440;x+=10){
      const phase=x*.024+layer*2.7
      const crest=height*(.98+.11*sin(phase)+.06*sin(phase*2.6)+.05*random())
      const z=-depth+18*sin(phase*.79)+8*random()
      const spur=sin(phase*3.1+sin(phase))
      const slope:V[]=[[x,crest,z],[x+5*spur,crest*.72,z+18+10*spur],
        [x-7,crest*(.37+.1*spur),z+39+11*spur],[x,0,z+62]]
      for(let j=0;prev.length && j<3;j++){
        // Taper the sunlit facets into the valley instead of flat bands.
        const rise=(slope[j][1]-prev[j][1])/height
        const warmth=Math.min(1,Math.max(0,.35+rise*6))
        for(const p of [prev[j],slope[j],prev[j+1],slope[j],slope[j+1],prev[j+1]]){
          const t=warmth*Math.min(1,p[1]/height)
          data.push(...p)
          for(const shift of [16,8,0])data.push(((shade>>shift)&255)*(1-t)+((light>>shift)&255)*t)
        }
      }
      prev=slope
    }
  }
  return complete()
}

export function harbour(){
  // The waterfront sheds face the basin, below the city blocks inland.
  for(let i=0;i<9;i++){
    const x=-381+16*i,z=-94-i%3,h=6+(i%3)*1.3
    box(x,h/2,z,15.4,h,15,0xf2d2a4)
    box(x,3.2,z+7.5,13.8,4,.3,0x235268)
    for(let j=-2;j<=2;j++)box(x+j*3,3.2,z+7.8,.26,4.2,.35,0xffefd7)
    for(const side of [-1,1]){
      const roof=x+side*8.15
      quad([roof,h,z-8],[roof,h,z+8],[x,h+3,z+8],[x,h+3,z-8],i%3?0xba5536:0x53727d)
    }
    tri([x-8,h,z+7.5],[x+8,h,z+7.5],[x,h+3,z+7.5],0xffe6bc)
    box(x,5.4,z+8.8,15.8,.27,2.7,0xfdf6e8)
  }
  // Finger pontoons and moored launches on the protected side of the quay.
  for(let row=0;row<4;row++){
    const z=-60+row*18,x=pierAxis(z)-6
    box(x-12,.53,z,24,.82,1.8,0xc68954)
    for(let j=0;j<3;j++){
      const cx=x-6-j*6
      sweep([cx,.56,z+1.6],[cx,.56,z+12],[[0,1.64,.7],[.52,1.92,.88],[.84,1.22,.84],[1,.05,.32]],0xfff0d7,10)
      box(cx,1.6,z+6.6,2.95,1.26,4.8,0xf3ecd9)
      box(cx,2.26,z+6.7,2.68,.74,4.26,0x276276)
      box(cx,2.72,z+6.7,3,.2,4.61,j===1?0x249698:0xfff7dc)
      taper(cx,2.74,z+5.7,.1,.036,j===1?10+row:3.1+(row+j)%3,steel,6)
    }
  }
  for(let x=-431;x<-235;x+=13){
    for(const z of [-121,-146]){
      const h=5+random()*7
      box(x,h/2,z,12,h,14,random()>.5?0xffd5a5:0xe9a486)
      box(x,h,z,12.4,.65,14.4,0xba6746)
      for(let y=4;y<h;y+=3)box(x,y,z+7,10,1.4,.17,0x535e75)
    }
  }
  for(const z of [-57,-17,13]){
    const count=z===-57?10:7
    box(-397+count*4,.58,z,count*8,1.18,2,0xbc905e)
    for(let i=0;i<count;i++){
      const x=-392+8*i
      box(x,.66,z+7,3.8,1.4,10,0xffeed9)
      box(x,1.65,z+7,3,.94,4,0x8db0bd)
      taper(x,1.3,z+7,.11,.053,9+random()*6,steel,6)
    }
  }
  // Harbour cranes beyond the west pier.
  box(-420,.49,-31,57,1.1,130,0x77516a)
  for(let i=0;i<18;i++){
    const z=-83+i*6
    const height=5+random()*8
    box(-426,height/2,z,32,height,6,0xb38a89)
    taper(-401,0,z,.3,.15,12+random()*7,0x725878,6)
  }
  for(const z of [-65,-47,-21]){
    box(-396,8,z,3,16,6,0xba9181)
    sweep([-396,13,z-5],[-396,30,z+10],[[0,.96],[1,.54]],0xa47c80)
    box(-396,14,z+8,.15,26,.1,0xa97882)
  }
  return complete()
}

// Local origin is the centre of the swim platform's outer edge.
// Both observation decks share the shore landing's footprint and boarding height.
export function lookoutDeck(accent:number){
  const rail=0xf5ebca,navy=0x14344b,wood=0xb8713c
  box(0,.68,0,7.88,.84,4.26,navy)
  box(0,.97,0,7.94,.13,4.32,accent)
  for(let i=0;i<22;i++)box(0,1.18,2.1-.2*i,8,.16,.193,[0xd79959,0xe5ac6d,0xce8947][i%3])
  for(const s of [-1,1]){
    for(const z of [-1.97,0,1.97]){
      taper(s*3.79,-.56,z,.14,.12,2.88,wood)
      taper(s*3.79,2.22,z,.145,.14,.12,rail)
    }
    for(const y of [1.71,2.14]){
      box(s*3.79,y,0,.065,.065,3.98,rail)
      box(0,y,-1.97,7.65,.065,.065,rail)
    }
    // Narrow front rails leave both transfer lanes clear.
    taper(s*1.72,1.24,2.02,.08,.07,.94,wood)
    box(s*2.75,2.13,2,2.18,.09,.09,rail)
    for(const x of [1.85,3.33]){
      taper(s*x,-.5,2,.19,.18,1.61,navy)
      taper(s*x,.57,2,.197,.19,.23,rail)
    }
    box(s*1.53,2.13,-1.87,.14,1.8,.14,wood)
    box(s*1.53,3.04,-1.87,.18,.1,.18,rail)
  }
  box(0,2.68,-1.84,3.73,1.03,.15,navy)
  box(0,3.2,-1.84,3.94,.09,.28,accent)
  box(0,2.16,-1.84,3.81,.06,.2,accent)
  // Rescue ring with four white bands on the starboard rail.
  for(let i=0;i<32;i++){
    const p=(j:number):V=>[2.81+.35*cos(j*PI/16),1.85+.35*sin(j*PI/16),2.106]
    sweep(p(i),p(i+1),[[0,.079],[1,.079]],i%8<2?rail:0xff562e,8)
  }
  return complete()
}

export function motorYacht(){
  const ivory=0xfff8e8,white=0xfaffff,navy=0x102e49,glass=0x12435c
  const chrome=0xc4dce4,teak=0xc97f47,gold=0xfaba52,aqua=0x13b1b8
  const panes:Pane[]=[],rails:[V,V,number][]=[]
  function rail(a:V,b:V,r=.028,color=chrome){
    if(color===chrome)rails.push([a,b,r])
    else sweep(a,b,[[0,r],[1,r]],color,8)
  }
  // Loft the flared hull and raked superstructure between horizontal contours.
  type Section=[height:number,beam:number,aft:number,fore:number,color:number]
  function loft(rows:Section[],hull=false){
    const outline=hull?[[.76,0],[.88,.03],[.99,.23],[1,.54],[.92,.71],[.73,.84],[.45,.93],[.04,1]]
      :[[.82,0],[.96,.025],[1,.09],[1,.72],[.97,.85],[.88,.94],[.68,.99],[.38,1]]
    let prev:V[]=[]
    for(const [y,w,a,b,col] of rows){
      const half=outline.map(([u,t]):V=>[w*u,y,a+(b-a)*t])
      const ring=half.concat(half.map(([x,h,z]):V=>[-x,h,z]).reverse())
      for(let i=0;i<ring.length;i++){
        const j=(i+1)%ring.length
        if(prev.length){
          const panel:Pane=[prev[i],prev[j],ring[j],ring[i],col]
          if(col===glass)panes.push(panel)
          else quad(...panel)
        }
        if(y===rows.at(-1)![0])tri(ring[i],ring[j],[0,y,(a+b)/2],col)
      }
      prev=ring
    }
  }
  loft([[-1,2.4,-1.8,-20,navy],[.21,3.05,-1.5,-21.6,navy],[.29,3.1,-1.48,-21.7,gold],
    [.95,3.3,-1.5,-22.3,navy],[1.04,3.32,-1.5,-22.4,ivory],[1.62,3.43,-1.6,-22.8,glass],
    [2.28,3.55,-1.75,-23.2,ivory],[2.37,3.55,-1.75,-23.2,teak]],true)
  // Teak stern terrace and twin boarding stairs.
  box(0,.35,-.84,5.55,.97,1.66,ivory)
  for(let i=0;i<10;i++)box(0,.856,-.083-i*.166,5.54,.05,.158,i%3?teak:0xe8a363)
  box(0,.64,-.01,5.56,.09,.04,navy)
  box(0,1.65,-1.49,3.24,1.45,.31,ivory)
  box(0,1.64,-1.32,2.86,.74,.05,navy)
  // Raised gold AURA lettering across the transom.
  const letter=(x:number,points:number[][])=>{
    for(let i=1;i<points.length;i++){
      const point=([u,v]:number[]):V=>[x+u,1.44+v,-1.27]
      rail(point(points[i-1]),point(points[i]),.025,gold)
    }
  }
  for(const x of [-.96,.6]){
    letter(x,[[0,0],[.18,.4],[.36,0]])
    letter(x,[[.07,.15],[.29,.15]])
  }
  letter(-.44,[[0,.4],[0,.1],[.08,0],[.27,0],[.35,.1],[.35,.4]])
  letter(.08,[[0,0],[0,.4],[.26,.4],[.33,.33],[.33,.25],[.26,.19],[0,.19]])
  letter(.08,[[.18,.19],[.35,0]])
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const h=(i+1)*.215
      box(s*2.08,.88+h/2,-.54-i*.21,.92,h,.23,ivory)
      box(s*2.08,.89+h,-.54-i*.21,.93,.035,.23,teak)
    }
    for(const x of [1.62,2.57]){
      rail([s*x,1.9,-.47],[s*x,3.18,-1.8],.044)
      rail([s*x,.88,-.47],[s*x,1.9,-.47])
      rail([s*x,2.34,-1.8],[s*x,3.18,-1.8])
    }
    for(let i=0;i<5;i++)box(s*(3.28+i*.035),1.32,-5-i*1.65,.18,.64,.095,ivory)
    for(const z of [-6,-10,-14]){
      const x=s*3.59
      rail([x,2.85,z],[x,1.55,z],.02,navy)
      oval(x,1.42,z,.17,.55,.17,white)
      oval(x,1.82,z,.15,.12,.15,navy)
    }
    const edge:V[]=[[2.6,2.37,-1.85],[3.1,2.37,-3],[3.42,2.37,-7],[3.47,2.37,-13],[3.18,2.37,-17],[2.48,2.37,-19.7],[1.5,2.37,-21.6],[0,2.37,-23]]
    edge.forEach(([x,y,z],i)=>{
      rail([s*x,y,z],[s*x,y+.82,z])
      if(i)for(const h of [.4,.82]){
        const [u,v,w]=edge[i-1]
        rail([s*u,v+h,w],[s*x,y+h,z],h===.82?.038:.017)
      }
    })
  }
  for(const level of [0,1]){
    const y=2.37+level*2.42,w=2.8-level*.48,a=-5-level*3,b=-17+level*.8
    loft([[y,w,a,b,ivory],[y+.54,w,a,b,ivory],[y+1.97,w-.26,a-.36,b+1.72,glass],
      [y+2.06,w-.24,a-.36,b+1.72,navy],[y+2.24,w+.28,a+2,b+.5,white],[y+2.42,w+.28,a+2,b+.5,ivory]])
    for(const s of [-1,1]){
      for(const z of [a-1.3,a-3.7,b+3.9])rail([s*w,y+.49,z],[s*(w-.24),y+2,z-.5],.075,ivory)
      rail([s*(w-.32),y,a+1.98],[s*(w-.42),y+2.23,a+.75],.13,white)
      rail([s*.84,y+.5,a],[s*.84,y+2,a-.36],.045,chrome)
    }
    box(0,y+.23,a+2.32,3.64,.46,1.05,white)
    box(0,y+.5,a+2.32,3.68,.19,1.08,aqua)
    box(0,y+.77,a+2.77,3.7,.64,.21,ivory)
    for(const x of [-1.34,1.34])box(x,y+.76,a+2.52,.62,.44,.28,gold)
  }
  // Sunbeds, radar arch, satellite domes and twin aerials.
  for(const s of [-1,1]){
    box(s*.81,2.57,-18.48,1.5,.35,2.64,ivory)
    box(s*.81,2.8,-17.63,1.48,.2,.72,aqua)
    rail([s*1.7,7.15,-11],[s*1.2,8.35,-10],.14,white)
    oval(s*1.18,8.74,-10,.43,.48,.43,white)
    rail([s*.6,8.35,-10],[s*.6,10.36,-9.6],.027,navy)
  }
  box(0,8.33,-10,3.16,.19,.77,ivory)
  rail([0,8.38,-10],[0,9.33,-10],.08)
  box(0,9.33,-10,2.1,.16,.29,white)
  const body={...complete(),solid:true}
  for(const panel of panes)quad(...panel)
  const windows={...complete(),solid:true}
  for(const [a,b,r] of rails)sweep(a,b,[[0,r],[1,r]],chrome,8)
  return {body,windows,rails:complete()}
}

export function sailboat(){
  // Model around a waterline pivot, so the sails heel with the hull.
  sweep([-1.9,.26,0],[1.9,.26,0],[[0,.03,.05],[.21,.26,.56],[.54,.32,.71],[.86,.24,.46],[1,.04,.04]],0x285177,16)
  box(0,.52,0,2.4,.09,.92,0xffe6c6)
  taper(0,.5,0,.043,.018,4.52,0x6a4852,8)
  for(const side of [-1,1]){
    const h=side<0?4.94:4.51,w=side<0?1.86:1.26
    const luff:V=[side*.06,h,0]
    for(let i=0;i<8;i++){
      const foot=(t:number):V=>[side*(.06+w*t),.7+.17*t,.28*sin(t*PI)]
      tri(luff,foot(i/8),foot((i+1)/8),side<0?0xfff9df:0xffcb97)
    }
  }
  return complete()
}
export function taxiPontoon(){
  const navy=0x143952,teal=0x058c96,yellow=0xffbb16,cream=0xfff0ce,wood=0xb65f32
  box(0,.09,0,6.32,.53,3.98,navy)
  box(0,.25,0,6.37,.085,4.02,yellow)
  for(let i=0;i<20;i++)box(0,.397,i*.2-1.9,6.4,.1,.195,i%3?0xe49654:0xf5b66d)
  // Slatted kiosk, counter, roof supports and mooring posts.
  box(0,.87,.34,3.68,.83,.44,teal)
  for(let i=-9;i<=9;i++)box(i*.19,.87,.57,.17,.81,.04,i%2?0x129da5:0x088891)
  box(0,1.31,.34,3.98,.12,.66,wood)
  box(0,1.37,.34,4,.055,.68,cream)
  for(const s of [-1,1]){
    for(const z of [-1.03,.48]){
      box(s*1.72,1.94,z,.118,1.89,.118,cream)
      sweep([s*1.72,2.18,z],[s*1.28,2.69,z],[[0,.049],[1,.049]],wood)
    }
    for(const z of [-1.75,1.75]){
      taper(s*2.96,.29,z,.105,.093,.7,navy)
      taper(s*2.96,.87,z,.111,.108,.13,yellow)
    }
    for(const x of [1.01,2.55]){
      oval(x*s,.24,2.04,.115,.22,.11,0xf5f2cb)
      sweep([x*s,.44,1.8],[x*s,.36,2.07],[[0,.019],[1,.019]],navy)
    }
    // A rope rail leaves the seaward edge open.
    for(let i=0;i<10;i++){
      const knot=(t:number):V=>[s*2.96,.87-.23*sin(PI*t),-1.75+3.5*t]
      sweep(knot(i/10),knot((i+1)/10),[[0,.024],[1,.024]],cream,6)
    }
  }
  // Pitched canvas awning with scalloped trim.
  for(let i=0;i<13;i++){
    const x=(i-6)*.36,c=i%2?cream:yellow
    for(const side of [-1,1]){
      const edge=side*1.46-.26
      quad([x-.18,3.38,-.26],[x+.18,3.38,-.26],[x+.18,2.78,edge],[x-.18,2.78,edge],c)
      box(x,2.69,edge,.36,.19,.038,c)
      oval(x,2.61,edge,.18,.1,.025,c)
    }
  }
  for(const s of [-1,1])tri([s*2.34,2.78,-1.72],[s*2.34,3.38,-.26],[s*2.34,2.78,1.2],teal)
  box(0,3.38,-.26,4.75,.072,.076,navy)
  // Roof pennant and a chilled drinks chest beside the counter.
  taper(-1.78,3.33,-.26,.033,.026,1.28,navy)
  const start=data.length
  const pennant=(u:number,side:number):V=>[-1.78+1.13*u,4.295+side*.285*(1-u),-.26]
  for(let i=0;i<10;i++){
    const a=i/10,b=(i+1)/10
    quad(pennant(a,1),pennant(a,-1),pennant(b,-1),pennant(b,1),0xff511e)
  }
  flexible.push({start,end:data.length,x:-1.78,z:-.26,flag:true})
  box(2.4,.702,.49,.79,.51,.66,0xe75037)
  box(2.4,.99,.49,.82,.1,.69,cream)
  box(2.4,.868,.838,.16,.13,.033,navy)
  for(let i=0;i<3;i++){
    taper(1.05+i*.17,1.4,.37,.056,.046,.21,0x71dafa)
    taper(1.05+i*.17,1.61,.37,.036,.034,.045,cream)
  }
  return complete()
}

// Accessories use board-local coordinates. The aft cargo cords are at y=.23.
export function waterBottle(){
  const ring=(y:number,h:number,r:number,color:number)=>
    sweep([0,y,0],[0,y+h,0],[[0,0],[0,r],[1,r],[1,0]],color,16)
  ring(0,.045,.059,0x16344b)
  sweep([0,.034,0],[0,.315,0],[[0,.049],[.08,.054],[.7,.054],[.83,.049],[.94,.027],[1,.027]],0x25cafa,16)
  ring(.107,.088,.055,0xf5ffff)
  ring(.121,.042,.056,0x1368ba)
  ring(.214,.008,.055,0x9feaff)
  ring(.235,.008,.055,0x9feaff)
  ring(.31,.035,.035,0x084f9f)
  return complete()
}

export function wirelessSpeaker(){
  const shell=0x102336,trim=0xff8528
  box(0,.103,0,.32,.196,.146,shell)
  for(const s of [-1,1]){
    box(s*.151,.105,0,.021,.205,.157,trim)
    box(s*.092,.232,0,.018,.072,.026,shell)
    const x=s*.074
    sweep([x,.104,.072],[x,.104,.098],[[0,.071],[.55,.071],[.65,.057]],0x7393a4,24)
    sweep([x,.104,.086],[x,.104,.1],[[0,.058],[.55,.051],[.1,.024],[.7,.018],[1,0]],0x081523,24)
    oval(x,.104,.099,.016,.016,.006,trim)
  }
  box(0,.263,0,.201,.02,.027,shell)
  box(0,.205,.046,.067,.009,.014,0x48ffd2)
  return complete()
}

export function supMotor(){
  const navy=0x132b42,gold=0xffbc22
  // A clamp over the tail handle supports the drive leg and submerged pod.
  box(0,.228,1.746,.245,.054,.137,navy)
  box(0,.263,1.872,.086,.055,.328,0x465b6b)
  sweep([0,-.153,2.035],[0,.317,2.035],[[0,.031],[1,.031]],navy)
  sweep([0,-.15,1.77],[0,-.15,2.087],[[0,0],[.15,.058],[.81,.062],[1,.039],[1,0]],navy)
  sweep([0,-.15,2.051],[0,-.15,2.1],[[0,.119],[1,.119],[1,.101],[0,.101]],gold,24)
  for(let i=0;i<3;i++){
    const a=2*PI*i/3
    sweep([0,-.15,2.076],[.097*cos(a),-.15+.097*sin(a),2.076],[[0,.01],[.7,.024],[1,0]],0x83939b)
  }
  sweep([0,.248,1.86],[0,.422,1.86],[[0,.082,.14],[.24,.125,.186],[.78,.125,.186],[1,.098,.15],[1,0]],navy,24)
  sweep([0,.311,1.86],[0,.43,1.86],[[0,.129,.19],[.62,.129,.19],[1,.1,.152],[1,0]],gold,24)
  box(0,.431,1.86,.092,.008,.139,navy)
  for(let i=0;i<3;i++)box(0,.437,1.83+i*.03,.062,.006,.014,0x4effc8)
  for(let i=-1;i<=1;i++)box(i*.028,.35,2.048,.013,.047,.009,navy)
  return complete()
}

export function board(){
  // Longitudinal stations share the rail outline. Lift only the bow, keeping
  // the stance, seat and stern mounts level with the original 204 mm pad.
  const width=(a:number)=>.49*Math.pow(Math.abs(sin(a)),.8)*(1+.12*cos(a))
  const rocker=(z:number)=>.09*Math.pow(Math.max(0,-z*.5),6)
  const print:number[]=[]
  panel(12,48,(s,t)=>{
    const a=PI*(1-t),z=1.88*cos(a),x=.94*width(a)*(2*s-1)
    print.push(.5+x,.5-z/4)
    return [x,.195+rocker(z)+.009*(1-(2*s-1)**8)*Math.min(1,8*sin(a)),z,0xffffff]
  })
  const rail=[
    [.94,.195,0xfff5dc],[.963,.184,0xffefcd],[.975,.171,0x0c4557],
    [.982,.159,0x062b42],[.986,.151,0x1acfc0],[.991,.142,0x0b3451],
    [.995,.127,0x052a40],[.999,.12,0xffad38],[1,.105,0xff7624],
    [.997,.058,0xf9561a],[.99,.047,0xfa9b36],[.98,.034,0x063852],
    [.966,.018,0x082b46],[.932,0,0x05253d]
  ]
  panel(96,rail.length-1,(s,t)=>{
    const a=2*PI*s,[r,h,c]=rail[Math.round(t*(rail.length-1))]
    const z=2*r*cos(a)
    return [r*width(a)*(s<.5?1:-1),h+rocker(z),z,c]
  })
  // Flush anchor patches, tie-down loops and raised webbing handles.
  const ink=0x0d293e
  for(const z of [0,1.73]){
    for(const s of [-1,1])oval(.092*s,.206,z,.046,.009,.038,ink)
    sweep([-.106,.207,z],[.106,.207,z],[[0,.013,.024],[.1,.023,.027],[.9,.023,.027],[1,.013,.024]],ink)
    sweep([-.067,.223,z],[.067,.223,z],[[0,.01,.024],[1,.01,.024]],0x235064)
  }
  for(const x of [-.21,.21]){
    sweep([x,.223,1.12],[-x,.23,1.52],[[0,.009],[1,.009]],ink)
    for(const z of [1.12,1.52]){
      oval(x,.207,z,.043,.008,.047,ink)
      oval(x,.216,z,.024,.012,.024,0xf6a235,10)
    }
  }
  for(const z of [1.12,1.52])sweep([-.21,.223,z],[.21,.223,z],[[0,.008],[1,.008]],ink)
  return complete(print)
}
