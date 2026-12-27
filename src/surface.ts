import * as T from 'three'
import type { board } from './models'
import detail from './detail.glsl?raw'

// Keep flat faces separate from the shared rings of the sculpted surfaces.
export function surface({hard,smooth}:ReturnType<typeof board>,kind:'crew'|'deck'|'land'|'joint'|'tower'|'terrain'){
  const group=new T.Group()
  const material=new T.MeshStandardMaterial({
    side:T.DoubleSide,vertexColors:true,roughness:.78,shadowSide:T.DoubleSide
  })
  material.customProgramCacheKey=()=>kind
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 localPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;')
    shader.fragmentShader='varying vec3 localPoint;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>','#include <color_fragment>\n'+
      (kind==='crew'?'#define ON_BOARD\n':kind==='deck'?'#define ON_DECK\n':'')+detail)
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
    if(kind==='crew'||kind==='joint'){
      // Warm reflected light along the sun-facing silhouette and cool fill
      // from the water underneath. Normals and view direction are in eye space.
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
        float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
        float sunset=smoothstep(-.4,.7,dot(normal,directionalLights[0].direction));
        outgoingLight+=vec3(1.,.42,.105)*sunset*(.055+.74*edge)*${kind==='joint'?'1.':'smoothstep(.2,.35,localPoint.y)'};
        outgoingLight+=vec3(.014,.049,.064)*max(-nWorld.y,0.);
        #include <opaque_fragment>`)
    }
  }
  const terrain=kind==='terrain'?new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false}):null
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
    if(vertices===smooth.vertices)geometry.setIndex(smooth.indices)
    if(!terrain)geometry.computeVertexNormals()
    const mesh=new T.Mesh(geometry,terrain??material)
    mesh.castShadow=mesh.receiveShadow=!terrain
    group.add(mesh)
  }
  return group
}
