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
export const mapCenter={x:243,z:-144}
export const mapScale=(w:number,h:number)=>Math.min(w/650,Math.max(h*.55,h-125)/625)

// Rigid translation and rotation keep the water shader centred on the SUP.
// The eastern tip lies 1 metre along X and 11 metres along negative Z.
export const bearing=Math.atan2(.724,.69)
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
export const stops=[...landings,yacht]
export function routeDistance(from:number,to:number){
  const a=stops[from],b=stops[to]
  return Math.hypot(a.x-b.x,a.z-b.z)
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
export function drawRoute(svg:SVGSVGElement,overlay:boolean,board:{x:number,z:number,heading:number},origin:number,destination:number){
  const c=Math.cos(bearing),s=Math.sin(bearing)
  const toMap=({x,z}:Point)=>({x:east.x+c*(x-1)+s*(z+11),z:east.z-s*(x-1)+c*(z+11)})
  const player=toMap(board)
  // Keep the map north up and the text at screen size across aspect ratios.
  const w=innerWidth,h=innerHeight
  const scale=mapScale(w,h)
  const point=({x,z}:typeof west)=>[w/2+(x-mapCenter.x)*scale,h/2+(z-mapCenter.z)*scale]
  const line=(points:typeof shore)=>points.map(p=>point(p).join(',')).join(' ')
  const marker=(p:typeof west,name:string,left=false,boat=false)=>{
    const [x,y]=point(p)
    return `<g transform="translate(${x} ${y})">
      ${boat?'<path d="M-12 0H12L6 7H-7ZM-6 0V-7H2L7 0Z" fill="#77e6da" stroke="#103951" stroke-width="2"/>':
        '<circle r="10" fill="#ffca53" stroke="#103951" stroke-width="3"/><circle r="3" fill="#103951"/>'}
      <text x="${left?-16:16}" text-anchor="${left?'end':'start'}" y="5" fill="white" stroke="#08263d" stroke-width="3" paint-order="stroke">${name}</text></g>`
  }
  const [a,b]=point(toMap(stops[origin])),[endX,endY]=point(toMap(landings[destination]))
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`)
  svg.innerHTML=`
    <g visibility="${overlay?'hidden':'visible'}">
    <defs><linearGradient id="depth" x2="1" y2="1">
      <stop stop-color="#35bbaa"/><stop offset="1" stop-color="#064668"/>
    </linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#depth)"/>
    <path d="M${line(inland)}Z M${line(basin.map(toMap))}Z" fill="#f3deb4" fill-rule="evenodd"/>
    <polyline points="${line(shore)}" fill="none" stroke="#fff1d2" stroke-width="5"/>
    <polygon points="${line(beach.map(toMap))}" fill="#f3deb4"/>
    <polygon points="${line(quay.map(toMap))}" fill="#c6a37b"/>
    ${lookouts.map(deck=>`<polygon points="${line(deck.map(toMap))}" fill="#bb8151"/>`).join('')}
    ${reefs.map(path=>`<path d="M${line(path.map(toMap))}" fill="none" stroke="#635f60" stroke-linecap="round" stroke-width="4"/>`).join('')}
    ${cafes.map(x=>`<circle cx="${point(toMap({x,z:seawall(x)-10}))[0]}" cy="${point(toMap({x,z:seawall(x)-10}))[1]}" r="3" fill="#b95429"/>`).join('')}
    <g class="boardwalks" fill="none" stroke="#95593a" stroke-linecap="round" stroke-linejoin="round" stroke-width="${Math.max(3,scale*3)}">
      ${boardwalks.map(p=>`<polyline points="${line(p.map(toMap))}"/>`).join('')}
    </g>
    </g>
    <polyline class="harbour-limit" points="${line(harbourLine.map(toMap))}" stroke="#ffbf43" stroke-dasharray="4 4" stroke-width="3"/>
    <path d="M${a} ${b} L${endX} ${endY}" stroke="#fff" stroke-dasharray="4 6" stroke-width="2"/>
    <g transform="translate(${w-116} ${h-110})">
      <rect x="-99" y="-13" width="198" height="26" rx="8" fill="#08263de6"/>
      <text x="-88" y="4" fill="white">To ${landings[destination].name}</text>
      <text x="88" y="4" text-anchor="end" fill="#ffca53">${Math.round(routeDistance(origin,destination))} m total</text>
    </g>
    ${landings.map((p,i)=>marker(toMap(p),p.name,i===2 || (i===1 && scale<.7))).join('')}
    ${marker(toMap(station),'Taxi station')}
    ${marker(toMap(yacht),yacht.name,false,true)}
    <g transform="translate(${point(player).join(' ')}) rotate(${(board.heading-bearing)*180/Math.PI})">
      <path d="M0 -10 L7 7 L0 4 L-7 7 Z" fill="#fff" stroke="#103951" stroke-width="2"/>
    </g>
    <g transform="translate(${w-35} 42)" fill="#112f46" text-anchor="middle">
      <circle r="23" fill="white" opacity=".85"/><path d="M0 -17L6 -3L0 -6L-6 -3Z"/><text y="13">N</text>
    </g>
    <g transform="translate(24 ${h-96})" fill="white">
      <rect x="-8" y="-28" width="${50*scale+16}" height="36" rx="6" fill="#08263d" opacity=".9"/>
      <text y="-8">50 m</text><path d="M0 -4V0H${50*scale}v-4" stroke="white" stroke-width="2" fill="none"/>
    </g>`
}
