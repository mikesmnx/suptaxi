#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 tint;
uniform mat3 basis;
uniform vec3 eye;
uniform vec2 size;
uniform float time,flip;
uniform bool floating;
out vec3 rgb;
out float height;
void main(){
  vec3 p=position;
  if(floating){
    p.y+=.038*sin(time*1.8)+p.z*.022*sin(time*1.31)+p.x*.046*cos(time*2.2);
    p.xz=mat2(.797,.604,-.604,.797)*p.xz;
  }
  height=p.y;
  p.y*=flip;
  vec3 view=transpose(basis)*(p-eye);
  gl_Position=vec4(view.xy*2.*size.y/size,view.z*1.0003-.08,view.z);
  vec3 lit=tint;
  if(floating){
    float back=smoothstep(.15,.55,position.z);
    lit*=vec3(1.13,1.03,1.0);
    if(position.y<.223){
      float foot=length((vec2(abs(position.x),position.z)-vec2(.18,.54))*vec2(1.,.61));
      float seat=length((position.xz-vec2(.045,-.84))*vec2(1.,.72));
      lit*=1.-.54*max(1.-smoothstep(.028,.22,foot),1.-smoothstep(.09,.36,seat));
    }
    lit+=vec3(.08,.034,.01)*back;
    if(position.y>.24) {
      float edge=1.-smoothstep(.0,.11,abs(position.x+.195));
      lit+=vec3(.18,.068,.015)*edge*smoothstep(.7,1.7,position.y);
      lit*=.90+.10*smoothstep(.27,.96,position.y);
    }
  }else{
    lit*=vec3(1.11,1.02,1.02);
    lit*=.68+.32*smoothstep(0.,1.15,position.y);
    lit+=vec3(.15,.067,.035)*smoothstep(3.,11.,position.y);
  }
  rgb=mix(lit,vec3(.85,.71,.88),smoothstep(24.,156.,view.z)*.52);
}
