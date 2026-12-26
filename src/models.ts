import { ShapeUtils, Vector2 } from 'three'
import { inland, scenePoint, segments, shore } from './route'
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
  taper(x,1,z,.165,.124,h-1,0xad693d)
  oval(x,h-.16,z,.46,.44,.46,0x69771b)
  for(let i=0;i<5;i++){
    const a=i*2.4
    sweep([x,h-.1,z],[x+.95*cos(a),h+.88,z+.95*sin(a)],[[0,.15],[.53,.39],[.83,.24],[1,0]],0xa0bc27)
  }
  for(let j=0;j<14;j++){
    const a=j*2.4,r=2+random()*1.28,lift=2.2+random()*3.6
    const p=(u:number,v:number):V=>[x+r*u*cos(a)+v*sin(a),h+lift*u-5.3*u*u+.5*u,z+r*u*sin(a)-v*cos(a)]
    for(let i=0;i<10;i++){
      const t=i/10,s=t+.1,w=.59*sin(t*PI),v=.59*sin(s*PI)
      for(const k of [-1,1]){
        const b=p(t,k*w),c=p(s,k*v);b[1]-=w*.66;c[1]-=v*.66
        quad(p(t,0),b,c,p(s,0),lift>4?0xb6c533:0x558624,.86+.22*sin(t*PI*1.6)+k*.13-.16*cos(a))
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

function mappedPiers(){
  const metal=0x283a54
  for(const {a,b} of segments){
    const length=Math.hypot(b.x-a.x,b.z-a.z)
    const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length
    // Build each segment down local +Z, then rotate its vertices onto the way.
    const start=data.length
    const steps=Math.ceil(length/2.5)
    box(0,1.13,length/2,3,.22,length+.06,0xd18c52)
    for(let i=0;i<steps;i++){
      const z=length*i/steps
      box(0,.94,z,3,.18,.18,0x77412c)
      for(const side of [-1,1]){
        const x=1.38*side
        box(x,.49,z,.23,1.16,.23,0xba8058)
        box(x,1.72,z,.06,1,.06,metal)
      }
    }
    for(const x of [-1.38,1.38]){
      box(x,1,length/2,.16,.22,length,0x995834)
      for(const y of [1.52,1.85,2.2])box(x,y,length/2,.05,.05,length,metal)
      box(x,1.72,length,.06,1,.06,metal)
      box(x,.49,length,.23,1.16,.23,0xba8058)
    }
    for(let i=start;i<data.length;i+=6){
      const x=data[i],z=data[i+2]
      data[i]=a.x+x*dz+z*dx
      data[i+2]=a.z-x*dx+z*dz
    }
    if(length>12){
      const x=b.x+1.38*dz-dx,z=b.z-1.38*dx-dz
      taper(x,1.2,z,.06,.035,3.3,metal)
      taper(x,4.5,z,.06,.32,.5,0xffe6a3)
      taper(x,5,z,.35,.08,.09,metal)
    }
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

// Bend the illustrative Stage 1 skyline along the mapped seawall.
export function scenery(){
  for(let i=-112;i<125;i+=.92){
    oval(i,.45,-46+random(),.73+random()*.45,.45+random()*.48,.86,random()>.5?0xffcd93:0xde9160,10)
  }
  for(let i=-110;i<125;i+=4+random()*2)palm(i,-47-random(),4.5+random()*3.7)
  for(let i=-110;i<125;i+=1.55){
    const y=2+random()*1.8,z=-51-random()*2
    for(let k=0;k<4;k++)oval(i+random(),y+random(),z+random(),1.42,1.58,1.42,[0x377c3a,0x598632,0x7d9d2a,0x255e42][k],10)
    oval(i,1.59,-47.6,1.8,.78,.85,random()<.11?0xf44577:0x538531,10)
  }
  // Break up the canopy with small crowns and gaps between trunks.
  for(let i=-110;i<125;i+=2.8+random()*2.2){
    const y=2.6+random()*1.7
    taper(i,1,-46.8,.12,.08,y-1,0x794329)
    for(let j=0;j<6;j++){
      oval(i+.65*cos(j*2.4),y+random()*.8,-46.8+.51*sin(j*2.4),
        .85,.97,.85,j%2?0x71972c:0x3f742c,10)
    }
  }
  for(let x=-110;x<125;x+=7){
    const h=6+random()*8,z=-59-random()*6
    box(x,h/2,z,6.6,h,8,[0xffd5a5,0xf3b282,0xffe6c6,0x88afba][Math.floor(random()*4)])
    if(x<0 && x>-18){
      box(x,h*.53,z+4,5.75,h*.92,.28,0x437db0)
      for(let j=-2;j<=2;j++)box(x+j*1.38,h*.51,z+4.18,.095,h*.96,.14,0xc0d2d7)
    }
    box(x,h,z,6.85,.24,8.2,0xfff1d4)
    box(x+1,h+.45,z,3.8,.9,5,0xffce97)
    for(let y=2;y<h-.5;y+=1.55){
      for(let j=-2;j<3;j++)box(x+j*1.2,y,z+4,.82,1,.08,0x305580)
      box(x,y-.58,z+4,6.75,.16,x<0 && x>-18?.62:1.55,0xffe3c2)
    }
  }
  for(const x of [7,11]){
    box(x,6,-52,1.35,12,1.5,0xffd480)
    for(const y of [8,10.3,11.9])box(x,y,-52,1.6,.15,1.7,0xfff0cc)
    for(const dx of [-.26,.26])box(x+dx,11.1,-51.23,.26,1,.1,0x684040)
    box(x,9,-51.23,.39,1.2,.1,0x976646)
    taper(x,12,-52,.8,.1,1,0xcd7653)
  }
  box(9,4,-52,4,8,2,0xffcd94)
  for(let i=-1;i<=1;i++)box(9+i,7,-50.98,.46,1.32,.1,0x7f5450)
  box(9,13.3,-54,.09,1,.09,0xffe6ad)
  box(9,13.48,-54,.58,.09,.09,0xffe6ad)
  taper(9,8,-54,2.4,2.2,3,0xffdaab)
  for(let i=0;i<8;i++)taper(9,11+2*sin(i*.19),-54,2.2*cos(i*.19),2.2*cos((i+1)*.19),2*(sin((i+1)*.19)-sin(i*.19)),0xd58352)
  for(let x=-21;x<140;x+=7)oval(x,0,-128,30,19+random()*10,14,0x5e63ac,16)
  for(const x of [-58,-68,-78]){
    const z=-24+random()*6
    taper(x,0,z,1.1,1.4,.36,0x35557a)
    tri([x,4,z],[x,.5,z],[x-1.6,.5,z],0xfff2d5)
    tri([x+.12,3.8,z],[x+.12,.5,z],[x+1,.5,z],0xffc895)
  }
  const mesh=complete()
  const coast=shore.map(scenePoint)
  for(const vertices of [mesh.hard,mesh.smooth.vertices]){
    for(let i=0;i<vertices.length;i+=6){
      const x=vertices[i]
      const k=coast.findIndex(p=>p.x>x)
      const a=coast[k-1],b=coast[k]
      vertices[i+2]+=46.5+a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x)
    }
  }
  return mesh
}
export function board(){
  // Rounded inflatable rail, tapered nose, raised traction pad.
  const point=(i:number,y:number,r:number):V=>{
    const a=i*PI/48,z=cos(a)
    return [r*.49*Math.sign(sin(a))*Math.pow(Math.abs(sin(a)),.8)*(1+.12*z),y+.09*Math.pow(Math.max(0,-z),6),r*2*z]
  }
  const rings=[[0,.94,0xff7127],[.06,1,0xff6b20],[.15,1,0xff9027],[.19,.97,0xfff2d1],[.2,.83,0xfff3d9],[.202,.8,0x134658],[.204,.77,0x159993]]
  for(let i=0;i<96;i++){
    for(let j=1;j<rings.length;j++){
      const [a,b]=rings[j-1],[y,r,c]=rings[j]
      quad(point(i,a,b),point(i+1,a,b),point(i+1,y,r),point(i,y,r),c,j<4?.9-.18*sin(i*PI/48):1)
    }
    tri(point(i,.204,.77),point(i+1,.204,.77),[0,.204,0],0x159993)
  }
  for(let i=-23;i<=23;i++)box(0,.209,i*.05,.61*(1-i*i*.00065),.006,.009,0x177e80)
  for(const z of [-1.03,-.94,.97])box(0,.218,z,.5,.008,.036,0xffcb61)
  for(const x of [-.21,.21]){
    sweep([x,.23,1.12],[-x,.23,1.52],[[0,.009],[1,.009]],0x193745)
    for(const z of [1.12,1.52])oval(x,.228,z,.031,.013,.031,0x25364a)
  }
  for(const z of [1.12,1.52])box(0,.235,z,.44,.02,.025,0x193745)
  box(0,.238,0,.19,.045,.045,0x173241)
  crew()
  return complete()
}
