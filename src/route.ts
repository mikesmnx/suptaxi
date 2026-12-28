import ways from './molos.json'

// WGS84 tangent plane at the Molos seawall. +X east, -Z north, in metres.
// © OpenStreetMap contributors, ODbL 1.0. See SHORELINE.md for the extract.
export function local([lon,lat]:number[]){
  return {x:(lon-33.0441084)*91650,z:(34.6712514-lat)*110938}
}
const way=(id:keyof typeof ways)=>ways[id].map(local)
export const shore=[...way('777175036'),...way('241899540').slice(1),...way('1002804206').slice(1)]
export const piers=[way('166682381'),way('510980600'),way('510980601'),way('510980602'),
  way('510980603'),way('510980604'),way('510980605')]
export const west=piers[0].at(-1)!,east=piers[2].at(-1)!

export const inland=[...shore,{x:2000,z:-2500},{x:-2500,z:-2500},{x:-2500,z:1600}]

// Rigid translation and rotation keep the water shader centred on the SUP.
// The eastern tip lies 1 metre along X and 11 metres along negative Z.
const bearing=Math.atan2(.724,.69)
export function scenePoint(p:typeof east){
  const x=p.x-east.x,z=p.z-east.z,c=Math.cos(bearing),s=Math.sin(bearing)
  return {x:1+c*x-s*z,z:-11+s*x+c*z}
}
export const decks=piers.map(path=>path.map(scenePoint))
// Fictional extensions connect to the mapped seawall between the lookouts.
const coastline=shore.map(scenePoint)
// The Beach jetty ends inside the reef, with space to turn behind the rocks.
export const extensions=[[-110,-13],[158,-13],[361,-44]].map(([x,z])=>[{x,z:seawall(x)-1},{x,z}])
export const landings=[
  {...scenePoint(west),name:'West pier'}, {...scenePoint(east),name:'East pier'},
  {...extensions[0][1],name:'Palm pier'}, {...extensions[1][1],name:'Bay pier'},
  {...extensions[2][1],name:'Beach'}
]
// The stern faces open water. Leave nine metres for the Auto approach.
export const yacht={x:78,z:86,name:'Yacht'}
export const turtle={x:308,z:32,name:'Turtle Stop'}
export const dolphin={x:-160,z:70,name:'Dolphin Stop'}
export const wildlife=[turtle,dolphin]
export const stops=[...landings,yacht,...wildlife]
export function routeDistance(from:number,to:number){
  const a=stops[from],b=stops[to]
  return Math.hypot(a.x-b.x,a.z-b.z)
}
// Walking is an option only between shore landings.
export function eligibleRoute(from:number,to:number){
  return from!==to && (from>=landings.length || to>=landings.length || routeDistance(from,to)>=175)
}
// A floating rank offshore of the passenger corridor, with an open central berth.
export const station={x:(landings[0].x+landings[1].x)/2,z:37}
export const stationBerth={x:station.x,z:station.z+5.4}
export const waitingBoards=[-1,1].map(side=>({x:station.x+side*4.45,z:station.z+2.6,side}))
export const stationDistance=(p:Point)=>Math.hypot(p.x-stationBerth.x,p.z-stationBerth.z)

// The harbour side of Main Pier is scenery. Continue its landing's west
// face offshore, leaving the full boarding approach on the bay side.
export const westLimit=landings[0].x-4
export const offshoreLimit=96
export const harbourLine=[{x:westLimit,z:landings[0].z},{x:westLimit,z:offshoreLimit}]
const [root,elbow]=decks[0]
export const pierAxis=(z:number)=>root.x+(elbow.x-root.x)*(z-root.z)/(elbow.z-root.z)
export const quay=[{x:pierAxis(-82),z:-82},{x:pierAxis(14),z:14},
  {x:pierAxis(14)-6,z:14},{x:pierAxis(-82)-9,z:-82}]
export const basin=[{x:-397,z:-84},{x:-268,z:-84},{x:-332,z:31},{x:-397,z:24}]
// Bay is the long arm of the pair. The short jetty has no taxi stop.
export const shortJetty=[{x:174,z:seawall(174)-.7},{x:174,z:-37}]
export const boardwalks=[...decks,...extensions,shortJetty]
export const segments=boardwalks.flatMap(path=>path.slice(1).map((b,i)=>({
  a:path[i],b,halfWidth:path===shortJetty?1.1:1.5
})))

type Point=typeof east
export function seawall(x:number){
  const k=coastline.findIndex(p=>p.x>x)
  const a=coastline[k-1],b=coastline[k]
  return a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x)
}
// Condense the long eastern walk beyond the taxi piers. Each curved
// platform shares its seaward outline between the mesh, map and physics.
// Straight timber shoulders meet a rounded nose on the western belvedere.
export const belvedere=Array.from({length:33},(_,i)=>{
  const u=(i-16)/16,x=114+u*32
  const depth=23*(Math.sqrt(1.025)-Math.sqrt(u*u+.025))/(Math.sqrt(1.025)-Math.sqrt(.025))
  return {x,z:seawall(x)+depth}
})
export const lookouts=[belvedere,Array.from({length:25},(_,i)=>{
  const u=i/12-1,x=209+u*24
  return {x,z:seawall(x)+18*(1-u*u)*(1+.22*u)}
})]
export const reefs=[
  [{x:255,z:seawall(255)},{x:259,z:-54},{x:267,z:-50}],
  [{x:291,z:-37},{x:320,z:-31}],
  [{x:337,z:-27},{x:365,z:-21}],
  [{x:385,z:-17},{x:414,z:-11}]
]
export const beach=Array.from({length:33},(_,i)=>{
  const x=260+i*5
  return {x,z:seawall(x)+12*Math.sin(Math.PI*i/32)**.65}
})
export const cafes=[-216,-139,-46,50,106,209,287]
