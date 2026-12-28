precision highp float;
#include <tonemapping_pars_fragment>
uniform mat3 basis;
uniform vec3 eye;
uniform vec2 size;
uniform sampler2D reflection;
uniform sampler2D submerged;
uniform float time,heading,speed;
uniform float wind;
uniform vec4 swells[3];
uniform vec2 clipRange;
uniform vec3 blade;
uniform vec2 boardPosition;
uniform vec4 berth; // centre xz, radius, cue (hidden / approach / brake / ready)
uniform mat4 worldToBoard;
uniform vec2 pressure[9];
uniform vec2 pierMin,pierMax;
uniform vec4 moorings;
uniform vec4 lookouts;
uniform vec4 landings[LANDING_COUNT];
uniform vec4 decks[DECK_COUNT];
uniform vec4 wall;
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
uniform vec3 sun;
vec3 sky(vec3 d){
  float glow=max(0.,dot(d,sun));
  vec3 s=mix(vec3(.91,.855,.756),vec3(.16,.446,.769),smoothstep(-.105,.45,d.y));
  // Project the whole dome onto one disk. Clamp below the horizon for
  // downward mist and reflection rays where clouds are already faded out.
  vec2 p=d.xz*(7./(1.+3.*max(d.y,0.)))+vec2(time*.013,0.);
  float cloud=noise(p)*.46+noise(p*2.7)*.26+noise(7.*p)*.16+noise(p*15.)*.08+noise(p*36.)*.04;
  vec3 cotton=mix(vec3(.78,.845,.9),vec3(1.,.953,.872),smoothstep(.51,.68,cloud));
  s=mix(s,cotton,smoothstep(.5,.71,cloud)*.72*smoothstep(.025,.16,d.y));
  vec3 halo=vec3(1.,.79,.52)*(.21*pow(glow,10.)+.58*pow(glow,245.));
  vec3 dusk=mix(s,vec3(1.,.82,.59),.48*pow(glow,28.));
  return dusk+halo+vec3(1.,.89,.59)*smoothstep(.99974,.9999,glow);
}
float waves(vec2 p,float fine){
  float t=time*.52;
  return noise(p*vec2(1.53,3.55)+t)+.26*noise(p*vec2(3.2,6.)-t)+(fine>0. ? .05*fine*noise(14.*p+t) : 0.)
    +.4*sin(dot(p,vec2(1.7,4.2))+t*2.+2.*noise(p))
    +.21*sin(dot(p,vec2(-3.2,5.1))-t*1.1+3.*noise(p*.7));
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
  vec3 ray=basis*vec3((uv-.5)*size/size.y,1.);
  vec3 d=normalize(ray);
  gl_FragDepth=1.;
  if(d.y>=-.0005){color=vec4(sky(d),1);return;}
  float dist=-eye.y/d.y;
  vec2 p=eye.xz+dist*d.xz;
  // Intersect nearby waves, fading to the mean plane at grazing angles.
  // Write camera-space depth so a crest can cover the lower hull or blade.
  float weight=smoothstep(.04,mix(.14,.31,smoothstep(14.,25.,dist)),-d.y)
    *(1.-smoothstep(25.,70.,dist));
  if(weight>0.){
    // At low camera angles the second sample may land on the opposite
    // slope. Use the two ray residuals to refine the waterline near the SUP.
    float first=0.,plane=dist;
    for(int pass=0;pass<2;pass++){
      float height=0.;
      for(int i=0;i<3;i++){
        vec4 wave=swells[i];
        height+=wave.w*sin(dot(wave.xy,p)+wave.z);
      }
      float offset=weight*height/d.y;
      if(pass==0)first=offset;
      else if(plane<18. && abs(first)>.001){
        float refined=first/clamp(2.-offset/first,.55,2.);
        offset=mix(refined,offset,smoothstep(14.,18.,plane));
      }
      dist=plane+offset;
      p=eye.xz+dist*d.xz;
    }
  }
  // At grazing angles the approximate wave intersection can land above
  // the pad. Limit depth only for rays through the tilted hull interior.
  float waterDist=dist;
  vec2 nearby=p-boardPosition;
  if(wind>.5 && dot(nearby,nearby)<9.){
    vec3 localEye=(worldToBoard*vec4(eye,1.)).xyz;
    vec3 localRay=mat3(worldToBoard)*d;
    if(localRay.y<-.001){
      float deckDist=(.162-localEye.y)/localRay.y;
      vec2 deck=localEye.xz+deckDist*localRay.xz;
      vec2 footprint=deck/vec2(.46*(1.+.06*deck.y),1.90);
      if(dot(footprint,footprint)<1.)waterDist=max(dist,deckDist);
    }
  }
  float depth=waterDist/length(ray);
  gl_FragDepth=clipRange.y*(1.-clipRange.x/depth)/(clipRange.y-clipRange.x);
  // A pixel spans increasingly long stretches of sea at grazing angles.
  // Filter the shading only, keeping displacement and the hull intersection intact.
  float footprint=dist/(size.y*max(.001,-d.y));
  float fine=1.-smoothstep(.035,.16,footprint);
  float detail=1.-smoothstep(.14,1.05,footprint);
  float breeze=min(2.*wind,1.);
  float gust=smoothstep(.5,1.,wind);
  float chop=.19+1.32*breeze+.65*gust;
  float w=.73;
  vec2 slope=vec2(0.);
  if(detail>0.){
    float stepSize=clamp(.24*footprint,.014,.14);
    float base=waves(p,fine);
    w=mix(w,base,detail);
    vec2 change=vec2(waves(p+vec2(stepSize,0),fine),waves(p+vec2(0,stepSize),fine))-base;
    slope=chop*detail*mix(1.,.32,smoothstep(8.,38.,dist))*(.014/stepSize)*change;
  }
  if(footprint<1.05){
    for(int i=0;i<3;i++){
      vec4 wave=swells[i];
      float fade=1.-smoothstep(.16,1.05,footprint*max(1.,length(wave.xy)));
      slope-=fade*wave.w*wave.xy*cos(dot(p,wave.xy)+wave.z);
    }
  }
  // Blend to broad ripples before individual crests become subpixel.
  if(footprint>.12 && footprint<6.){
    vec2 rippleUV=p*vec2(.24,.43);
    vec2 ripple=vec2(noise(rippleUV+time*.21),noise(rippleUV.yx-time*.17))-.5;
    slope+=ripple*(.035+.16*breeze)*smoothstep(.12,.65,footprint)*(1.-smoothstep(.8,6.,footprint));
  }
  if(fine>0. && dist<34.){
    vec2 facets=p*vec2(6.,16.)+slope*1.6;
    slope+=(vec2(noise(facets+time*.8),noise(facets.yx-time*.91))-.5)*fine*(.035+.082*breeze)*(1.-smoothstep(8.,34.,dist));
  }
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  vec3 r=reflect(d,n);
  float shore=p.x< -40.?mix(wall.x,wall.y,(p.x+190.)/150.):
      p.x<177.?mix(wall.y,wall.z,(p.x+40.)/217.):mix(wall.z,wall.w,(p.x-177.)/83.);
  // Pier tips are about 70 m offshore. The yacht hull starts beyond 140 m.
  float reef=1.-smoothstep(9.,19.,length(p-lookouts.xy));
  float shallow=max(reef,1.-smoothstep(82.,130.,p.y-shore))*(1.-smoothstep(6.,35.,dist));
  vec3 water=mix(vec3(.028,.35,.42),vec3(.064,.31,.456),smoothstep(0.,28.,dist));
  if(shallow>0.){
    vec2 bed=p+d.xz*1.6+slope*1.3;
    float baseRock=noise(bed*1.35);
    float rocks=baseRock+.14*noise(bed*4.5)+.055*noise(bed*11.);
    float edge=noise((bed+vec2(.085,.04))*1.35)-baseRock;
    vec3 floorCol=mix(vec3(.077,.505,.468),vec3(.04,.31,.275),smoothstep(.62,.76,rocks));
    floorCol+=vec3(.84,.59,.22)*max(edge,0.)*smoothstep(.58,.73,rocks);
    vec2 warp=bed*(1.22+.16*noise(bed*.85))+noise(bed*1.7)*.28+slope*.68;
    floorCol+=vec3(1.,.92,.31)*caustic(warp)*(.035+.34*noise(bed*2.))*smoothstep(.15,.55,noise(bed*.75));
    // Refracted boulders: dark contact beneath a warm, sun-facing lip.
    vec2 cell=bed*.71;
    vec2 delta=fract(cell)-.5+.13*sin(hash(floor(cell))*45.+vec2(0.,2.));
    float stone=length(delta*vec2(.87,1.22))+.083*noise(bed*7.);
    float radius=.17+.17*hash(floor(cell));
    float mask=(1.-smoothstep(radius-.04,radius+.01,stone))*step(.6,hash(floor(cell)));
    floorCol=mix(floorCol,vec3(.035,.255,.24)+vec3(.44,.38,.18)*max(0.,.34-delta.x-delta.y)*(.24+noise(bed*8.)),mask);
    water=mix(water,floorCol,shallow);
    // Refract the turtles under the surface, before reflections, glints and foam.
    if(reef>0.){
      vec2 through=uv+vec2(0.,-.28/max(dist,1.))+slope*vec2(.014,.025);
      vec4 animal=texture(submerged,through);
      vec3 shell=pow(ACESFilmicToneMapping(animal.rgb),vec3(.4545));
      shell*=vec3(.67,.92,.89);
      water=mix(water,shell,animal.a*reef*.84*(1.-smoothstep(20.,48.,dist)));
    }
  }
  float cove=smoothstep(261.,282.,p.x)*(1.-smoothstep(402.,426.,p.x))*(1.-smoothstep(-60.,-15.,p.y));
  water=mix(water,vec3(.04,.71,.67),.74*cove);
  water+=vec3(.055,.108,.138)*chop*(w-.73);
  vec2 b=mat2(cos(heading),-sin(heading),sin(heading),cos(heading))*(p-boardPosition);
  float hull=length(b/vec2(.49,2.));
  water*=1.-.55*(1.-smoothstep(.88,1.44,hull));
  water+=.18*exp(-abs(hull-1.06)*20.)*w;
  // The yacht and station cast axis-aligned line shadows.
  vec2 yachtGap=max(abs(p-moorings.xy)-vec2(0.,9.5),0.);
  vec2 stationGap=max(abs(p-moorings.zw)-vec2(2.,0.),0.);
  float closest=min(dot(yachtGap,yachtGap),dot(stationGap,stationGap));
  vec2 turtleGap=max(abs(p-lookouts.xy)-vec2(3.1,1.),0.);
  vec2 dolphinGap=max(abs(p-lookouts.zw)-vec2(3.1,1.),0.);
  closest=min(closest,min(dot(turtleGap,turtleGap),dot(dolphinGap,dolphinGap)));
  if(all(greaterThanEqual(p,pierMin)) && all(lessThanEqual(p,pierMax))){
    for(int i=0;i<DECK_COUNT;i++){
      vec2 start=decks[i].xy,delta=decks[i].zw-start;
      vec2 offset=p-start;
      vec2 gap=offset-delta*clamp(dot(offset,delta)/dot(delta,delta),0.,1.);
      closest=min(closest,dot(gap,gap));
    }
    float underDeck=6.;
    for(int i=0;i<LANDING_COUNT;i++){
      vec2 lip=max(abs(p-landings[i].xy)-vec2(4.,2.2),0.);
      underDeck=min(underDeck,dot(lip,lip));
      vec2 gap=max(abs(p-landings[i].zw)-vec2(3.1,1.),0.);
      closest=min(closest,dot(gap,gap));
    }
    water*=.52+.48*smoothstep(0.,2.4,sqrt(underDeck));
  }
  water*=mix(vec3(.44,.55,.69),vec3(1.),smoothstep(1.2,5.,closest));
  vec2 reflectedUV=clamp(uv+slope*vec2(.066,.2),.001,.999);
  vec4 mirror=texture(reflection,vec2(reflectedUV.x,1.-reflectedUV.y));
  // Render targets are linear. Match the scene before mixing into display-space water.
  mirror.rgb=pow(ACESFilmicToneMapping(mirror.rgb),vec3(.4545));
  float fresnel=pow(1.-clamp(-dot(n,d),0.,1.),3.);
  vec3 c=mix(water,sky(r),.038+.38*fresnel);
  c=mix(c,mirror.rgb,mirror.a*mix(.21+.37*fresnel,.12,1.-smoothstep(1.,2.8,hull)));
  float crest=smoothstep(.04,.082,slope.y)*smoothstep(.75,1.65,w);
  c+=vec3(.105,.135,.15)*crest;
  if(detail>0.)c+=detail*vec3(.64,.81,.82)*smoothstep(.64,1.,breeze)*smoothstep(.13,.25,length(slope))
    *smoothstep(.92-.19*gust,1.55-.24*gust,w)*smoothstep(.36,.8,noise(p*6.-time*.7));
  float glint=max(0.,dot(r,sun));
  float spark=pow(glint,480.)*(.44+1.54*smoothstep(.35,1.3,w));
  c+=(vec3(1.,.49,.16)*pow(glint,38.)*.36+vec3(1.,.62,.29)*spark)*(1.-mirror.a);
  c+=vec3(.24,.16,.065)*pow(glint,12.)*crest;
  // Roll off strong glints without changing the display-space palette below the knee.
  vec3 highlight=max(c-.8,0.);
  c=min(c,vec3(.8))+highlight/(1.+5.*highlight);
  float paddle=length(p-blade.xy);
  float foam=noise(b*32.-time*1.4);
  // Thin patches of wash at the foot of the rock apron.
  if(p.x>-190. && p.x<260. && p.y< -66.){
    float wash=p.y-shore-1.95-.4*sin(time*1.8+p.x*.78)-.42*(w-.6);
    c+=vec3(.62,.85,.85)*exp(-abs(wash)*1.75)*smoothstep(.42,.78,foam)*(.28+.7*wind);
  }
  // Match the tapered, rounded rails of the mesh. Interpolate the impact
  // on the wet side only, breaking it up into short streaks of white water.
  float wash=0.;
  if(abs(b.x)<1. && abs(b.y)<2.5){
    float u=clamp(b.y/.48+4.,0.,8.);
    int k=min(7,int(u));
    vec2 sides=mix(pressure[k],pressure[k+1],u-float(k));
    float impact=mix(sides.x,sides.y,smoothstep(-.1,.1,b.x));
    float width=.49*(1.+.06*b.y);
    float rail=pow(abs(b.x)/width,2.5)+.25*b.y*b.y;
    float gap=abs(rail-1.08-.18*(w-.6)-.09*sin(13.*b.y+time*2.));
    float bubbles=noise(b*vec2(23.,10.)-vec2(time,time*speed*5.));
    wash=exp(-gap*(4.5-2.*impact))*(.15+impact*2.1)*(.35+1.3*bubbles)
      *(1.-smoothstep(2.05,2.44,abs(b.y)));
  }
  float drive=smoothstep(.02,4.5,abs(speed));
  float behind=speed<0.?-b.y:b.y;
  float aft=max(0.,behind-1.42);
  float trail=abs(abs(b.x)-(.34+.245*aft+.055*w));
  float wake=exp(-trail*10.-aft*.42)*smoothstep(1.35,2.1,behind)*drive;
  float spray=wash+exp(-paddle*7.)*2.2*blade.z+wake;
  c+=vec3(.21,.32,.35)*wake;
  c+=vec3(.81,.94,1.)*smoothstep(.16,.66,spray*foam);
  c+=vec3(.16,.29,.34)*max(0.,cos(paddle*34.-time*3.))*exp(-paddle*5.)*blade.z;
  // Paint directly on the wave intersection so crests never bury the cue.
  vec2 offset=p-berth.xy;
  if(berth.w>0. && offset.y>0. && dot(offset,offset)<16.){
    float edge=length(offset)-berth.z;
    float width=.065+smoothstep(6.,24.,dist)*.065;
    float band=1.-smoothstep(.42*width,width,abs(edge));
    float glow=1.-smoothstep(0.,.32,abs(edge));
    float fill=1.-smoothstep(-.1,.1,edge);
    // Dashes when approaching, short warning ticks when braking, solid once ready.
    bool ready=berth.w>2.5;
    bool brake=berth.w>1.5 && !ready;
    vec3 ink=ready?vec3(.22,1.,.51):brake?vec3(1.,.66,.08):vec3(.64,.94,1.);
    float pattern=ready?1.:smoothstep(-.5,-.05,cos(atan(offset.x,offset.y)*(brake?48.:24.)));
    float alpha=(.08*fill+.24*glow+.72*band*pattern)*(1.-smoothstep(23.,38.,dist));
    c=mix(c,min(c,vec3(1.)),smoothstep(0.,.08,alpha));
    c=mix(c,ink,alpha);
  }
  color=vec4(mix(c,sky(d),smoothstep(90.,650.,dist)),1);
}
