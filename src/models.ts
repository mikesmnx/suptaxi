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
export function coast(){
  box(26,.2,-62,120,1.8,31,0xc18964)
  for(let i=-34;i<85;i+=.92){
    oval(i,.45,-46+random(),.73+random()*.45,.45+random()*.48,.86,random()>.5?0xffcd93:0xde9160,10)
  }
  for(let i=-31;i<86;i+=4+random()*2)palm(i,-47-random(),4.5+random()*3.7)
  for(let i=-33;i<85;i+=1.55){
    const y=2+random()*1.8,z=-51-random()*2
    for(let k=0;k<4;k++)oval(i+random(),y+random(),z+random(),1.42,1.58,1.42,[0x377c3a,0x598632,0x7d9d2a,0x255e42][k],10)
    oval(i,1.59,-47.6,1.8,.78,.85,random()<.11?0xf44577:0x538531,10)
  }
  // Break up the canopy with small crowns and gaps between trunks.
  for(let i=-34;i<80;i+=2.8+random()*2.2){
    const y=2.6+random()*1.7
    taper(i,1,-46.8,.12,.08,y-1,0x794329)
    for(let j=0;j<6;j++){
      oval(i+.65*cos(j*2.4),y+random()*.8,-46.8+.51*sin(j*2.4),
        .85,.97,.85,j%2?0x71972c:0x3f742c,10)
    }
  }
  for(let x=-33;x<90;x+=7){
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
  for(const x of [-32,-38,-41]){
    const z=-43+random()*6
    taper(x,0,z,1.1,1.4,.36,0x35557a)
    tri([x,4,z],[x,.5,z],[x-1.6,.5,z],0xfff2d5)
    tri([x+.12,3.8,z],[x+.12,.5,z],[x+1,.5,z],0xffc895)
  }
  // Deck planks, stringers, piles and steel handrails.
  const metal=0x283a54
  for(const side of [-1,1])sweep([5+side*1.36,.06,-7],[5-side*1.36,1,-7],[[0,.037],[1,.037]],metal)
  box(5,1.005,-7,3.08,.25,.19,0xb56a39)
  for(const z of [-7,-9,-11,-13]){
    box(5,.94,z,3,.18,.18,0x77412c)
    for(const dx of [-1.4,1.4])box(5+dx,1.08,z,.27,.12,.32,0xc17a45)
  }
  for(const y of [1.52,1.85,2.2])box(5,y,-7,2.82,.05,.05,metal)
  box(5,1.73,-7,.055,1,.055,metal)
  for(let i=0;i<200;i++)box(5,1.18,-7-i*.2,3,.12,.195,random()>.5?0xe6a66f:0xd59961)
  for(const side of [-1,1]){
    const x=5+side*1.4
    box(x,1,-27,.16,.26,40,0x995834)
    for(let z=-7;z>=-46;z-=2){
      sweep([x,-.1,z],[x,1.16,z],[[0,.127],[.33,.127],[.55,.118],[1,.126]],0xbb8053)
      taper(x,0,z,.138,.133,.29,0x678420)
      if(side>0||z!==-15)box(x,1.73,z,.055,1,.055,metal)
    }
    for(const y of [1.52,1.85,2.2]){
      if(side>0)box(x,y,-27,.05,.052,40,metal)
      else{ box(x,y,-10.38,.05,.052,6.76,metal);box(x,y,-31.62,.05,.052,30.76,metal) }
    }
  }
  // Short return pier with an open approach between the landings.
  for(let i=0;i<28;i++)box(-1,1.18,-9.6-i*.15,2.1,.12,.146,i%2?0xffbe85:0xe9a364)
  for(const x of [-1.96,-.04]){
    box(x,1,-11.65,.16,.24,4.24,0xb16939)
    for(const z of [-9.6,-11.6,-13.6]){
      taper(x,0,z,.116,.107,1.15,0xc48355)
      box(x,1.73,z,.05,1,.05,metal)
    }
    for(const y of [1.52,1.85,2.2])box(x,y,-11.65,.045,.045,4.15,metal)
  }
  box(-1,1,-9.6,2.1,.22,.21,0xc47943)
  for(const y of [1.52,1.85,2.2])box(-1,y,-9.6,1.95,.05,.05,metal)
  // Cross landing with a cutout in the inner rail
  for(let i=0;i<36;i++)box(3.41-i*.16,1.18,-15,.158,.12,2.6,i%2?0xfab277:0xe9a364)
  for(const z of [-13.76,-16.24]){
    box(.6,1,z,5.8,.22,.21,0x985434)
    for(const x of [-2.25,-.04,1.54,3.43]){
      taper(x,0,z,.138,.117,1.1,0x946043)
      taper(x,0,z,.141,.135,.27,0x72812b)
      box(x,1.73,z,.05,1,.05,metal)
    }
    for(const y of [1.52,1.85,2.2]){
      if(z===-13.76)box(1.7,y,z,3.55,.049,.049,metal)
      else box(.6,y,z,5.8,.049,.049,metal)
    }
  }
  for(const y of [1.52,1.85,2.2])box(-2.25,y,-15,.049,.049,2.5,metal)
  for(let z=-8;z>-46;z-=10){
    taper(6.33,1.2,z,.06,.035,3.3,metal)
    taper(6.33,4.5,z,.06,.32,.5,0xffe6a3)
    for(const k of [-1,1])sweep([6.33,4.46,z],[6.33+.31*k,5,z],[[0,.032],[1,.028]],metal)
    taper(6.33,5,z,.35,.08,.09,metal)
  }
  return complete()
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
