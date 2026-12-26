import { ShapeUtils, Vector2 } from 'three'
import { inland, scenePoint, segments, shore, landings } from './route'
import { collect, crew, oval, sweep } from './sculpt'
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
  face(0,2,6,4,1);face(1,3,7,5,.57);face(4,5,7,6,.83);face(0,1,3,2,.65);face(2,3,7,6,1.15);face(0,1,5,4,.46)
}
function taper(x:number,y:number,z:number,r:number,R:number,h:number,col:number,n=12){
  const p=(i:number,u:number):V=>[x+cos(i*2*PI/n)*u,y+(u===r?0:h),z+sin(i*2*PI/n)*u]
  for(let i=0;i<n;i++){
    const a=p(i,R),b=p(i+1,R)
    quad(p(i,r),p(i+1,r),b,a,col,.83-.23*cos((i+.5)*2*PI/n))
    tri(a,b,[x,y+h,z],col,1.1)
  }
}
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
  for(let j=0;j<fronds;j++){
    const a=j*2.4+phase,r=spread*(2.25+random()*1.18),lift=2.6+random()*3.25
    const leaf=lift>4.5?0xc2cb36:lift>3.6?0x93af23:0x476f2d
    const p=(u:number,v:number):V=>[x+r*u*cos(a)+v*sin(a),h+lift*u-5.3*u*u+.5*u,z+r*u*sin(a)-v*cos(a)]
    for(let i=0;i<10;i++){
      const t=i/10,s=t+.1,w=.68*sin(t*PI),v=.68*sin(s*PI)
      for(const k of [-1,1]){
        const b=p(t,k*w),c=p(s,k*v);b[1]-=w*.66;c[1]-=v*.66
        quad(p(t,0),b,c,p(s,0),leaf,.86+.22*sin(t*PI*1.6)+k*.13-.16*cos(a))
      }
    }
  }
}
function complete(){
  const smooth=collect()
  const hard=new Float32Array(data)
  data.length=0
  return {hard,smooth}
}
function mappedGround(){
  const ring=inland.map(scenePoint).map(p=>new Vector2(p.x,p.z))
  const top=(i:number):V=>[ring[i].x,1.1,ring[i].y]
  for(const [a,b,c] of ShapeUtils.triangulateShape(ring,[]))tri(top(a),top(b),top(c),0xd6b98a)
  for(let i=1;i<shore.length;i++){
    const a=top(i-1),b=top(i)
    quad(a,b,[b[0],-.4,b[2]],[a[0],-.4,a[2]],0xc68a62)
  }
}

const steel=0x293d55
function lamp(x:number,z:number){
  taper(x,1.1,z,.135,.09,.48,steel)
  taper(x,1.5,z,.063,.043,2.77,steel)
  taper(x,4.27,z,.064,.325,.49,0xffd671)
  taper(x,4.76,z,.374,.07,.092,steel)
  for(const s of [-1,1])sweep([x,4.25,z],[x+s*.328,4.77,z],[[0,.03],[1,.03]],steel)
}

function platform(x:number,z:number,west:boolean){
  // The central 3 m on the seaward edge stay clear for boarding.
  for(let i=0;i<22;i++)box(x,1.195,z-2.1+i*.2,8,.13,.197,i%3?0xeeae69:0xffc47a)
  for(const side of [-1,1]){
    const end=z+side*2.08
    box(x,1.048,end,8,.195,.2,0xbc6c3e)
    box(x+side*3.86,1.04,z,.2,.2,4.2,0xb26b42)
    for(const offset of [-3.84,-2.69,-1.54,1.54,2.69,3.84]){
      const px=x+offset
      taper(px,0,end,.143,.124,1.08,0xb37549)
      taper(px,0,end,.149,.143,.32,0x69782d)
      taper(px,1.2,end,.042,.034,1.07,steel)
    }
    for(const y of [1.55,1.83,2.24]){
      for(const wing of [-1,1])box(x+wing*2.69,y,end,2.31,.048,.048,steel)
      if(side>0 || !west)box(x+side*3.84,y,z,.048,.048,4.19,steel)
    }
    if(side>0 || !west)taper(x+side*3.84,1.2,z,.04,.034,1.06,steel)
    for(const cross of [-1,1])sweep([x+side*2.69,.06,end],[x+side*(2.69+cross*1.15),1,end],[[0,.037],[1,.037]],steel)
  }
  lamp(x+3.84,z)
}

function mappedPiers(){
  landings.forEach((p,i)=>platform(p.x,p.z,i===0))
  for(const {a,b} of segments){
    const length=Math.hypot(b.x-a.x,b.z-a.z)
    const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length
    // Build each segment down local +Z, then rotate its vertices onto the way.
    const start=data.length
    const trim=(p:typeof a)=>p.x===landings[0].x?4:p.x===landings[1].x?2.18:1.45
    const from=trim(a),to=length-trim(b)
    const steps=Math.ceil(length/2.5)
    box(0,1.13,length/2,3,.22,length+.06,0xd18c52)
    for(let i=0;i<steps;i++){
      const z=length*i/steps
      box(0,.94,z,3,.18,.18,0x77412c)
      for(const side of [-1,1]){
        const x=1.38*side
        box(x,.49,z,.23,1.16,.23,0xba8058)
        if(z>=from && z<=to)box(x,1.72,z,.06,1,.06,steel)
      }
    }
    for(const x of [-1.38,1.38]){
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
    for(let d=8;d<length-4;d+=14)lamp(a.x+1.38*dz+d*dx,a.z-1.38*dx+d*dz)
  }
}

export function coast(){
  mappedGround()
  return complete()
}
export function walkways(){
  mappedPiers()
  return complete()
}

// Local promenade coordinates use z=0 at the seawall and negative z inland.
function followShore(){
  const mesh=complete()
  const coast=shore.map(scenePoint)
  for(const vertices of [mesh.hard,mesh.smooth.vertices]){
    for(let i=0;i<vertices.length;i+=6){
      const x=vertices[i]
      const k=coast.findIndex(p=>p.x>x)
      const a=coast[k-1],b=coast[k]
      vertices[i+2]+=a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x)
    }
  }
  return mesh
}

export function promenade(){
  for(let i=-239;i<440;i+=2){
    box(i,1.116,-3,1.988,.03,6,i%4===1?0xf4ddba:0xe6ccaa)
    box(i,1.13,-.25,2,.14,.5,0xffedd2)
    box(i,1.122,-12,2,.04,12,0x84a656)
    box(i,1.132,-17,2,.06,2,0xb77960)
    for(const z of [-15.98,-18.02])box(i,1.157,z,2,.024,.065,0xfff0ce)
    for(const offset of [-.5,.5]){
      oval(i+offset,.35+random()*.2,.36+random()*.85,.66+random()*.48,.46+random()*.51,.6+random()*.55,
        random()>.5?0xffdeba:0xe7b286,8)
    }
  }
  for(let i=-228;i<420;i+=24){
    for(const direction of [-1,1]){
      const x=i+direction*11
      quad([i-1,1.15,-6],[i+1,1.15,-6],[x+1,1.15,-16],[x-1,1.15,-16],0xffe6c6)
    }
  }
  for(let x=-232;x<430;x+=14){
    if(Math.abs(x+191)<6 || Math.abs(x)<24)continue
    lamp(x,-.64)
    for(const offset of [-.84,.84])box(x+3+offset,1.46,-3.9,.09,.63,.54,steel)
    for(const z of [-4.08,-3.9,-3.72])box(x+3,1.78,z,2.1,.09,.163,0xad5d35)
    for(const y of [1.93,2.12])box(x+3,y,-4.13,2.1,.154,.076,0xce7d40)
    for(const dx of [-.84,.84])box(x+3+dx,1.96,-4.19,.065,.51,.06,steel)
  }
  return followShore()
}

function church(){
  for(const x of [7,11]){
    box(x,6,-52,1.35,12,1.5,0xffd480)
    for(const y of [8,10.3,11.9])box(x,y,-52,1.6,.15,1.7,0xfff0cc)
    for(const dx of [-.26,.26])box(x+dx,11.1,-51.23,.26,1,.1,0x684040)
    box(x,9,-51.23,.39,1.2,.1,0x976646)
    taper(x,12,-52,.8,.1,1,0xcd7653)
  }
  box(9,4,-52,4,8,2,0xffcd94)
  for(const s of [-1,1]){
    box(9+s*2.7,3.8,-54,1.8,7.6,4,0xffcc88)
    box(9+s*2.7,7.65,-54,2,.3,4.2,0xd16226)
    for(let i=0;i<4;i++)box(9+s*3.62,5.4,-55.5+i,.06,2,.47,0x8c4d34)
  }
  for(let j=-1;j<=1;j++){
    box(9+j,3,-50.94,.57,4,.1,0x874432)
    oval(9+j,5,-50.94,.285,.44,.07,0x874432)
  }
  for(let i=-1;i<=1;i++)box(9+i,7,-50.98,.46,1.32,.1,0x7f5450)
  box(9,13.3,-54,.09,1,.09,0xffe6ad)
  box(9,13.48,-54,.58,.09,.09,0xffe6ad)
  taper(9,8,-54,2.4,2.2,3,0xffdaab)
  for(let i=0;i<8;i++)taper(9,11+2*sin(i*.19),-54,2.2*cos(i*.19),2.2*cos((i+1)*.19),2*(sin((i+1)*.19)-sin(i*.19)),0xd58352)
  for(let i=0;i<12;i++){
    const a=2*PI*i/12
    taper(9+2.25*cos(a),9.2,-54+2.25*sin(a),.16,.145,1.48,0x784c43)
  }
}

export function scenery(){
  for(let x=-233;x<195;x+=4.5+random()*7){
    const row=-7.55-random()*1.7
    if(Math.abs(x+191)<5 || Math.abs(x-15)<6 || Math.abs(x+14)<6)continue
    palm(x,row,7.6+random()*5.6)
    const flowering=random()<.38
    for(let j=0;j<6;j++){
      const px=x+random()*3,pz=row+random()*1.3
      oval(px,1.54+random()*.6,pz,.9,.66,.85,random()>.5?0x73982c:0x48772e,10)
      if(flowering)oval(px,2.17+random()*.4,pz+.18,.54,.42,.49,j%2?0xe73176:0xfa6288,10)
    }
  }
  for(let i=-232;i<195;i+=3.4){
    const y=3+random()*2,z=-10-random()*5
    taper(i,1,z,.16,.12,y-1,0x71412c)
    for(let j=0;j<5;j++)oval(i+cos(j*2.4),y+random()*1.7,z+sin(j*2.4),
      1.56,1.82,1.56,[0x548637,0x397244,0x7d9d2a,0x255e42,0x91aa29][j],10)
  }
  for(let x=-220;x<168;x+=13){
    if(Math.abs(x+26)<13)continue
    const floors=x===-77?7:3+Math.floor(random()*4),h=2+floors*3,z=-23-random()*8
    const glass=x===-77 || x===27 || x===-168
    box(x,h/2,z,12,h,11,[0xffd5a5,0xf3b282,0xffe6c6,0xeeb687][Math.floor(random()*4)])
    box(x,h,z,12.4,.37,11.4,0xfff1d4)
    box(x+1,h+.7,z,6,1.4,6,0xffce97)
    box(x+2,h+1.6,z,3,.6,3,0xffe6ba)
    if(glass){
      box(x,h*.5,z+5.52,10.6,h-.4,.24,0x3977ab)
      for(let j=-3;j<=3;j++)box(x+j*1.72,h*.5,z+5.7,.1,h,.14,0x9fcddd)
    }
    for(let y=3;y<h;y+=3){
      if(!glass)for(let j=-2;j<=2;j++){
        const px=x+j*2.19
        box(px,y,z+5.5,1.75,2,.1,random()<.24?0x596887:0x334d72)
        box(px,y,z+5.57,.061,2,.07,0xf2ccad)
        if(random()<.18)box(px,y+.94,z+5.91,1.96,.14,.83,0xd78b57)
      }
      box(x,y-1,z+5.52,12.1,.21,glass?.48:2.1,0xffe3c2)
      if(!glass){
        box(x,y-.51,z+6.53,12,.44,.08,0xedc4a0)
        box(x,y-.17,z+6.53,12,.062,.1,0x695466)
        if(x%2)for(const edge of [-5.79,5.79])box(x+edge,y,z+6.13,.26,3,.85,0xf5c999)
      }
    }
  }
  // Scale the dome and twin towers together, set back behind the palm row.
  for(let x=-229;x<192;x+=9){
    const y=8+random()*13,z=-42-random()*12
    box(x,y/2,z,8.8,y,9,random()>.5?0xc59185:0xffe0bc)
    box(x,y,z,9.2,.36,9.4,0xffe3ce)
    box(x+1,y+.67,z,4,1.3,4,0xd69c86)
  }
  const buildings=followShore()
  church()
  const landmark=complete()
  for(const vertices of [landmark.hard,landmark.smooth.vertices]){
    for(let i=0;i<vertices.length;i+=6){
      vertices[i]=(vertices[i]-9)*2.1-26
      vertices[i+1]*=1.58
      vertices[i+2]=(vertices[i+2]+52)*2-97
    }
  }
  return [buildings,landmark]
}

export function horizon(){
  // Two overlapping ridgelines, with a warmer haze behind the city.
  for(const layer of [0,1]){
    const z=-345+layer*90
    const peak=(x:number):V=>[x,35-9*layer+6*sin(x*.032+layer)+3*sin(x*.086)+random()*3,z]
    let prev=peak(-530)
    for(let x=-523;x<=340;x+=7){
      const next=peak(x)
      quad([x-7,0,z],[x,0,z],next,prev,layer?0x9889b1:0xb0a0c4,.93+random()*.12)
      prev=next
    }
  }
  // Marina skyline and harbour cranes beyond the west pier.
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
export function board(){
  // Rounded inflatable rail, tapered nose, raised traction pad.
  const point=(i:number,y:number,r:number):V=>{
    const a=i*PI/48,z=cos(a)
    return [r*.49*Math.sign(sin(a))*Math.pow(Math.abs(sin(a)),.8)*(1+.12*z),y+.09*Math.pow(Math.max(0,-z),6),r*2*z]
  }
  const rings=[[0,.94,0xff7127],[.036,.984,0xfe6316],[.083,1,0xff6b20],[.133,.994,0xff9027],[.162,.978,0xff9a27],[.183,.947,0xfff2d1],[.2,.83,0xfff3d9],[.202,.8,0x197e86],[.204,.79,0x36b8b2]]
  for(let i=0;i<96;i++){
    for(let j=1;j<rings.length;j++){
      const [a,b]=rings[j-1],[y,r,c]=rings[j]
      quad(point(i,a,b),point(i+1,a,b),point(i+1,y,r),point(i,y,r),c,j<6?.9-.18*sin(i*PI/48):1)
    }
    tri(point(i,.204,.79),point(i+1,.204,.79),[0,.204,0],0x36b8b2)
  }
  sweep([-.088,.224,1.73],[.088,.224,1.73],[[0,.013],[.1,.028],[.9,.028],[1,.013]],0x172b3a)
  for(const x of [-.21,.21]){
    sweep([x,.23,1.12],[-x,.23,1.52],[[0,.009],[1,.009]],0x193745)
    for(const z of [1.12,1.52])oval(x,.228,z,.031,.013,.031,0x25364a)
  }
  for(const z of [1.12,1.52])box(0,.235,z,.44,.02,.025,0x193745)
  box(0,.238,0,.19,.045,.045,0x173241)
  crew()
  return complete()
}
