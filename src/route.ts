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
export const span=Math.hypot(east.x-west.x,east.z-west.z)

export const inland=[...shore,{x:2000,z:-2500},{x:-2500,z:-2500},{x:-2500,z:1600}]
export const mapCenter={x:136,z:-23}
export const mapScale=(w:number,h:number)=>Math.min(w/425,Math.max(h*.55,h-145)/385)

// Rigid translation and rotation keep the water shader centred on the SUP.
// The eastern tip lies 1 metre along X and 11 metres along negative Z.
export const bearing=Math.atan2(.724,.69)
export function scenePoint(p:typeof east){
  const x=p.x-east.x,z=p.z-east.z,c=Math.cos(bearing),s=Math.sin(bearing)
  return {x:1+c*x-s*z,z:-11+s*x+c*z}
}
export const decks=piers.map(path=>path.map(scenePoint))
export const landings=[west,east].map(scenePoint)
export const segments=decks.flatMap(path=>path.slice(1).map((b,i)=>({a:path[i],b})))

export function drawRoute(svg:SVGSVGElement,overlay=false,board={x:0,z:0,heading:.27}){
  const c=Math.cos(bearing),s=Math.sin(bearing)
  const dx=board.x-1,dz=board.z+11
  const player={x:east.x+c*dx+s*dz,z:east.z-s*dx+c*dz}
  // Keep the map north up and the text at screen size across aspect ratios.
  const w=innerWidth,h=innerHeight
  const scale=mapScale(w,h)
  const point=({x,z}:typeof west)=>[w/2+(x-mapCenter.x)*scale,h/2+(z-mapCenter.z)*scale]
  const line=(points:typeof shore)=>points.map(p=>point(p).join(',')).join(' ')
  const marker=(p:typeof west,name:string)=>{
    const [x,y]=point(p)
    return `<g transform="translate(${x} ${y})">
      <circle r="10" fill="#ffca53" stroke="#103951" stroke-width="3"/>
      <circle r="3" fill="#103951"/>
      <text x="16" y="5" fill="white">${name}</text></g>`
  }
  const [a,b]=point(west),[eastX,eastY]=point(east)
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`)
  svg.innerHTML=`
    <g visibility="${overlay?'hidden':'visible'}">
    <defs><linearGradient id="depth" x2="1" y2="1">
      <stop stop-color="#35bbaa"/><stop offset="1" stop-color="#064668"/>
    </linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#depth)"/>
    <polygon points="${line(inland)}" fill="#f3deb4"/>
    <polyline points="${line(shore)}" fill="none" stroke="#fff1d2" stroke-width="5"/>
    <g fill="none" stroke="#95593a" stroke-linecap="round" stroke-linejoin="round" stroke-width="${Math.max(3,scale*3)}">
      ${piers.map(p=>`<polyline points="${line(p)}"/>`).join('')}
    </g>
    </g>
    <path d="M${a} ${b} L${eastX} ${eastY}" stroke="#fff" stroke-dasharray="4 6" stroke-width="2"/>
    <text x="${(a+eastX)/2+12}" y="${(b+eastY)/2+10}" fill="white">${Math.round(span)} m</text>
    ${marker(west,'West pier')}${marker(east,'East landing')}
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
