#version 300 es
precision highp float;
uniform mat3 basis;
uniform vec3 eye;
uniform vec2 size;
uniform sampler2D reflection;
uniform float time;
out vec4 color;

float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
const vec3 sun=vec3(-.599,.125,-.79);
vec3 sky(vec3 d){
  float glow=max(0.,dot(d,sun));
  vec3 s=mix(vec3(1.,.71,.55),vec3(.21,.5,.94),smoothstep(-.045,.35,d.y));
  vec2 p=vec2(atan(d.x,-d.z)*4.,d.y*9.)+vec2(time*.013,0.);
  float cloud=noise(p)*.49+noise(p*2.7)*.29+noise(7.*p)*.15+noise(p*15.)*.07;
  vec3 cotton=mix(vec3(.82,.66,.82),vec3(1.,.85,.73),smoothstep(.51,.68,cloud));
  s=mix(s,cotton,smoothstep(.54,.65,cloud)*smoothstep(.025,.16,d.y));
  return s+vec3(1.,.53,.21)*(.43*pow(glow,10.)+.65*pow(glow,340.));
}
float waves(vec2 p){
  float t=time*.52;
  return noise(p*vec2(1.53,3.55)+t)+.26*noise(p*vec2(3.2,6.)-t)+.05*noise(14.*p+t)
    +.6*sin(dot(p,vec2(.84,4.2))+t*2.+2.*noise(p));
}
// Distances to two nearest refracted light cells.
float caustic(vec2 p){
  vec2 best=vec2(5.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    vec2 g=vec2(x,y);
    vec2 r=g+.5+.37*sin(time*.65+hash(floor(p)+g)*32.+vec2(0,2))-fract(p);
    float d=dot(r,r);
    best=vec2(min(best.x,d),min(best.y,max(best.x,d)));
  }
  return exp(-16.*(best.y-best.x));
}
void main(){
  vec2 uv=gl_FragCoord.xy/size;
  vec3 d=normalize(basis*vec3((uv-.5)*size/size.y,1.));
  if(d.y>=-.0005){color=vec4(sky(d),1);return;}
  float dist=-eye.y/d.y;
  vec2 p=eye.xz+dist*d.xz;
  float w=waves(p);
  vec2 slope=mix(1.,.32,smoothstep(8.,38.,dist))*(vec2(waves(p+vec2(.014,0)),waves(p+vec2(0,.014)))-w);
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  vec3 r=reflect(d,n);
  float near=1.-smoothstep(6.,35.,dist);
  vec2 bed=p+d.xz*1.6+slope*1.3;
  float rocks=noise(bed*1.25)+.27*noise(bed*3.5);
  float shallow=smoothstep(-4.,5.,p.x+noise(bed*.45)*3.-2.)*near;
  vec3 deep=mix(vec3(.012,.37,.45),vec3(.03,.31,.59),smoothstep(0.,28.,dist));
  vec3 floorCol=mix(vec3(.012,.68,.59),vec3(.005,.31,.32),smoothstep(.51,.81,rocks));
  if(shallow>.01)floorCol+=vec3(.74,1.,.36)*caustic(bed*1.34+noise(bed*2.15)*.47)*.48;
  vec3 water=mix(deep,floorCol,shallow);
  water+=vec3(.04,.093,.125)*(w-.73);
  vec2 b=mat2(.797,-.604,.604,.797)*p;
  float hull=length(b/vec2(.49,2.));
  water*=1.-.55*(1.-smoothstep(.88,1.44,hull));
  water+=.18*exp(-abs(hull-1.06)*20.)*w;
  water*=1.-.48*(1.-smoothstep(-8.,-7.,p.y))*(1.-smoothstep(1.4,2.,abs(p.x-6.)));
  vec4 mirror=texture(reflection,clamp(uv+slope*vec2(.058,.205),.001,.999));
  float fresnel=pow(1.-clamp(-dot(n,d),0.,1.),3.);
  vec3 c=mix(water,sky(r),.038+.38*fresnel);
  c=mix(c,mirror.rgb,mirror.a*mix(.21+.37*fresnel,.12,1.-smoothstep(1.,2.8,hull)));
  float crest=smoothstep(.04,.082,slope.y)*smoothstep(.75,1.65,w);
  c+=vec3(.17,.21,.23)*crest;
  float glint=max(0.,dot(r,sun));
  c+=vec3(1.,.57,.235)*(pow(glint,45.)*.31+pow(glint,530.)*2.8)*(1.-mirror.a);
  float paddle=length(b-vec2(1.025,.73));
  float foam=noise(b*32.-time*1.4);
  float rail=length(b/vec2(.5*(1.+.06*b.y),2.));
  float ring=abs(rail-1.009-.052*sin(b.y*13.+time*2.)-.035*w);
  float spray=exp(-ring*17.)+exp(-paddle*6.)*2.4;
  c+=vec3(.81,.94,1.)*smoothstep(.16,.66,spray*foam);
  c+=vec3(.16,.29,.34)*max(0.,cos(paddle*34.-time*3.))*exp(-paddle*5.);
  color=vec4(mix(c,sky(d),smoothstep(90.,650.,dist)),1);
}
