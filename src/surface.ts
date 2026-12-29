import * as T from 'three'
import type { board } from './models'
import detail from './detail.glsl?raw'
import deck from './deck.svg?inline'
import vest from './vest.webp?inline'
import life from './passenger-vest.webp?inline'
import driver from './paddler-head.webp?inline'
import head from './passenger-faces.webp?inline'

export const breeze={value:new T.Vector2()}

// Keep flat faces separate from the shared rings of the sculpted surfaces.
const artwork={crew:deck,vest,life,driver,head}
type Finish=keyof typeof artwork|'deck'|'land'|'foliage'|'joint'|'tower'|'glass'|'terrain'|'hull'|'chrome'|'blade'|'paddler'
// Share the deck across all taxis. Inline URLs keep the standalone build offline.
const prints=new Map<string,T.Texture>()
function printedSurface(kind:Finish){
  if(!(kind in artwork)||typeof document==='undefined')return null
  const url=artwork[kind as keyof typeof artwork]
  let texture=prints.get(url)
  if(!texture){
    texture=new T.TextureLoader().load(url)
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=2
    prints.set(url,texture)
  }
  return texture
}
type Batch=ReturnType<typeof board> & {solid?:boolean}
export function surface({hard,smooth,flex,solid}:Batch,kind:Finish,onboard={value:false}){
  const group=new T.Group()
  const material=new T.MeshStandardMaterial({
    map:smooth.uv?printedSurface(kind):null,
    side:solid || !hard.length?T.FrontSide:T.DoubleSide,vertexColors:true,roughness:kind==='glass' ? .21 : kind==='chrome' ? .24 : .78,
    metalness:kind==='chrome' ? .72 : 0,shadowSide:T.DoubleSide
  })
  material.customProgramCacheKey=()=>kind
  material.onBeforeCompile=shader=>{
    if(material.map){
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        if(vMapUv.x>=0.){
          #include <map_fragment>
        }
      `)
    }
    shader.vertexShader='varying vec3 localPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;')
    shader.uniforms.onboard=onboard
    // Dye only the light cloth. Keep the navy webbing and gold insignia intact.
    const tint=kind==='life'?`
      float cloth=smoothstep(.08,.44,min(diffuseColor.b,diffuseColor.r));
      diffuseColor.rgb*=mix(vec3(1.),vColor.rgb,cloth);
    `:'#include <color_fragment>'
    shader.fragmentShader='uniform bool onboard;\nvarying vec3 localPoint;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',tint+'\n'+
      '#define ON_'+(kind==='crew'?'BOARD':kind.toUpperCase())+'\n'+detail)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=finish;')
    if(kind==='glass'){
      // The glass batch contains only window panels. Use the same
      // sun as the rest of the scene in both the main and water mirror passes.
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition);
        vec3 reflected=reflect(-eye,normal);
        vec3 skyRay=inverseTransformDirection(reflected,viewMatrix);
        float horizon=smoothstep(.02,.57,skyRay.y);
        vec3 sky=mix(vec3(.69,.78,.85),vec3(.11,.38,.72),horizon);
        // Soft streaks in the sky reflected across adjacent windows.
        float cloud=sin(21.*skyRay.y+2.*sin(13.*skyRay.x))+sin(32.*skyRay.y+8.*skyRay.x);
        sky=mix(sky,vec3(.98,.95,.89),.66*smoothstep(.35,1.9,cloud));
        float incidence=clamp(dot(eye,normal),0.,1.);
        float fresnel=.14+.46*pow(1.-incidence,3.);
        vec3 sun=directionalLights[0].direction;
        float alignment=clamp(dot(reflected,sun),0.,1.);
        float bloom=.26*pow(alignment,34.)+1.22*pow(alignment,390.);
        outgoingLight=mix(outgoingLight,sky,fresnel);
        outgoingLight+=vec3(1.,.63,.24)*bloom*smoothstep(0.,.35,dot(normal,sun));
        #include <opaque_fragment>`)
    }
    if(kind==='tower'){
      // Keep the skyline legible through the same warm haze from farther out.
      shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
        float haze=smoothstep(85.,580.,vFogDepth);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,haze);
      `).replace('#include <opaque_fragment>',`
        if(diffuseColor.b>diffuseColor.r*1.35){
          vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          vec3 sky=mix(vec3(.33,.31,.36),vec3(.12,.36,.63),smoothstep(-.05,.46,ray.y));
          outgoingLight=mix(outgoingLight,sky,.16+.15*smoothstep(12.,84.,localPoint.y));
        }
        #include <opaque_fragment>`)
    }
    if(kind in artwork||kind==='joint'||kind==='paddler'||kind==='blade'){
      // Warm reflected light along the sun-facing silhouette and cool fill
      // from the water underneath. Normals and view direction are in eye space.
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
        float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
        float sunset=smoothstep(-.4,.7,dot(normal,directionalLights[0].direction));
        outgoingLight+=vec3(1.,.42,.105)*sunset*(.055+.74*edge)*${kind!=='crew'?'1.':'smoothstep(.2,.35,localPoint.y)'};
        outgoingLight+=vec3(.014,.049,.064)*max(-nWorld.y,0.);
        #include <opaque_fragment>`)
    }
  }
  const terrain=kind==='terrain'?new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false}):null
  // Only the two palm batches and the station pennant need a wind shader.
  const moving=flex?material.clone():null
  if(moving){
    moving.customProgramCacheKey=()=>kind+'-wind'
    moving.onBeforeCompile=(shader,renderer)=>{
      material.onBeforeCompile(shader,renderer)
      shader.uniforms.breeze=breeze
      shader.vertexShader='attribute float flex; uniform vec2 breeze;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`
        #include <begin_vertex>
        float t=breeze.x, wind=breeze.y;
        if(flex>0.){
          float gust=sin(1.7*t+.19*position.x+.32*position.z)+.42*sin(3.3*t+.57*position.x);
          float bend=flex*flex*(.03+.34*wind);
          transformed.x+=bend*(.83+.45*gust);
          transformed.y+=bend*gust*.58;
          transformed.z+=bend*.36*sin(2.2*t+position.z);
        }else if(flex<0.){
          float u=-flex;
          transformed.y+=u*(.29*(wind-1.)+.05*sin(5.*t-6.*u));
          transformed.z+=u*(.04+wind*.14)*sin(7.*t-8.*u+.45*sin(3.*t));
        }`)
    }
  }
  for(const vertices of [hard,smooth.vertices]){
    if(!vertices.length)continue
    const geometry=new T.BufferGeometry()
    const colors=new T.Color()
    for(let i=3;i<vertices.length;i+=6){
      colors.setRGB(vertices[i]/255,vertices[i+1]/255,vertices[i+2]/255,T.SRGBColorSpace)
      colors.toArray(vertices,i)
    }
    const data=new T.InterleavedBuffer(vertices,6)
    geometry.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0))
    geometry.setAttribute('color',new T.InterleavedBufferAttribute(data,3,3))
    if(vertices===smooth.vertices){
      geometry.setIndex(smooth.indices)
      if(smooth.uv)geometry.setAttribute('uv',new T.BufferAttribute(smooth.uv,2))
    }
    if(!terrain)geometry.computeVertexNormals()
    const sway=vertices===hard && flex && moving
    if(sway)geometry.setAttribute('flex',new T.BufferAttribute(flex,1))
    // Closed tree crowns share a batch with thin fronds. Open-ended launch
    // hulls and mixed scenery still need both sides, including in the mirror.
    let finish=sway||terrain||material
    if(kind==='foliage' && vertices===smooth.vertices && material.side===T.DoubleSide){
      finish=material.clone()
      finish.side=T.FrontSide
      finish.customProgramCacheKey=material.customProgramCacheKey
      finish.onBeforeCompile=material.onBeforeCompile
    }
    const mesh=new T.Mesh(geometry,finish)
    mesh.castShadow=mesh.receiveShadow=!terrain
    group.add(mesh)
  }
  return group
}
