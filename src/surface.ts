import * as T from 'three'
import type { board } from './models'
import detail from './detail.glsl?raw'

// Keep flat faces separate from the shared rings of the sculpted surfaces.
export function surface({hard,smooth}:ReturnType<typeof board>,kind:'crew'|'deck'|'land'){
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
    if(vertices===smooth.vertices)geometry.setIndex(smooth.indices)
    geometry.computeVertexNormals()
    const mesh=new T.Mesh(geometry,material)
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
  }
  return group
}
