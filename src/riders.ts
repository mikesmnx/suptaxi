// Dimensions scale the torso around the hip. Foot and hand contacts stay
// in the shared animation's coordinate system.
export const riders=[
  {style:'straw',skin:0xffaa72,hair:0x50251d,shirt:0xffbd18,vest:0x207acd,shorts:0x346995,width:1,height:1},
  {style:'cap',skin:0xbf714c,hair:0x281b1a,shirt:0x39ccbd,vest:0xf25147,shorts:0x18365e,width:1.16,height:1.06},
  {style:'puff',skin:0x88442d,hair:0x241624,shirt:0xfdf2d2,vest:0xff9f13,shorts:0x3e3070,width:.96,height:.95},
  {style:'bucket',skin:0xe69765,hair:0xb7b4ab,shirt:0x35518a,vest:0x23b3af,shorts:0xc39869,width:1.12,height:.98},
  {style:'braid',skin:0xffbf94,hair:0xa43e1d,shirt:0x242e58,vest:0xf05182,shorts:0x305585,width:.93,height:1.04},
  {style:'quiff',skin:0xcd8055,hair:0x49302a,shirt:0xffdd47,vest:0x2652a1,shorts:0x229c99,width:1.13,height:1.08},
  {style:'visor',skin:0xf4a373,hair:0xffc258,shirt:0xbb3153,vest:0x7142b9,shorts:0x273150,width:.98,height:.98},
  {style:'curls',skin:0x683725,hair:0x241b1e,shirt:0x153768,vest:0x94cc32,shorts:0x306493,width:1.08,height:1.03},
  {style:'crop',skin:0xac6546,hair:0x241d24,shirt:0xfff0d7,vest:0x9056c1,shorts:0x243b52,width:1.1,height:.96},
  {style:'bun',skin:0xf7ba82,hair:0x903d28,shirt:0x16b8c5,vest:0xffae22,shorts:0x402c53,width:.95,height:1.02}
] as const

export type Rider={
  style:typeof riders[number]['style']
  skin:number, hair:number, shirt:number, vest:number, shorts:number
  width:number, height:number
}

// Draw without replacement and remember the previous round
// to vary the order without immediately repeating the last few faces.
export function riderQueue(){
  let remaining:Rider[]=[]
  const recent:Rider[]=[]
  return (busy:ReadonlySet<Rider>)=>{
    if(!remaining.some(r=>!busy.has(r)))remaining=[...riders]
    const available=remaining.filter(r=>!busy.has(r))
    const fresh=available.filter(r=>!recent.includes(r))
    const options=fresh.length?fresh:available
    const rider=options[Math.floor(Math.random()*options.length)]
    remaining.splice(remaining.indexOf(rider),1)
    recent.push(rider)
    if(recent.length>4)recent.shift()
    return rider
  }
}
