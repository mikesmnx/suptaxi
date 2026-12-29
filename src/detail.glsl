vec3 p=localPoint;
float finish=roughness;
#ifdef ON_BOARD
  finish=mix(.16,.36,smoothstep(.04,.18,p.y));
  if(vMapUv.x>=0.){
    float foot=length((vec2(abs(p.x),p.z)-vec2(.21,.57-sign(p.x)*.104))*vec2(1.,.61));
    float seat=onboard?length((p.xz-vec2(.045,-.84))*vec2(1.,.72)):1.;
    diffuseColor.rgb*=1.-.7*max(1.-smoothstep(.028,.22,foot),1.-smoothstep(.09,.36,seat));
    if(p.z>-.98 && p.z<.85 && diffuseColor.g>diffuseColor.r*1.6)finish=.8;
    // Soft contact under the carry handles.
    vec2 h=max(abs(vec2(p.x,min(abs(p.z),abs(p.z-1.73))))-vec2(.10,.024),0.);
    diffuseColor.rgb*=1.-.47*exp(-dot(h,h)*1200.);
  }
#elif defined(ON_BLADE)
  finish=.27;
  float weave=sin(540.*(p.x+p.y))*sin(540.*(p.z-p.y));
  diffuseColor.rgb*=1.+.24*weave*(1.-smoothstep(.003,.01,fwidth(p.y)));
  if(p.y< -1.42){
    // Bold split chevron and a warm tip read across the full stroke.
    float across=abs(dot(p.xz,vec2(.913,-.408)));
    float mark=-p.y-.65*across;
    float aa=clamp(fwidth(mark),.001,.025);
    float stripe=smoothstep(1.63-aa,1.63+aa,mark)-smoothstep(1.72-aa,1.72+aa,mark);
    float trim=smoothstep(1.74-aa,1.74+aa,mark)-smoothstep(1.76-aa,1.76+aa,mark);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.71,.64),stripe);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.85,.56),trim);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.245,.013),smoothstep(1.80-aa,1.80+aa,mark));
    finish=.18;
  }
#elif defined(ON_VEST) || defined(ON_LIFE)
  if(vMapUv.x>=0.){
    float zip=1.-smoothstep(.002,.012,abs(vMapUv.x-.75));
    finish=mix(.82,.31,zip);
    diffuseColor.rgb*=1.08-.32*smoothstep(.80,1.,vMapUv.y);
  }else{
    diffuseColor.rgb*=.75+.25*smoothstep(.1,.17,abs(p.y-.116));
  }
#elif defined(ON_PADDLER)
  if(diffuseColor.b>diffuseColor.r){
    // Suppress fine fabric relief when it would fall below a pixel.
    float fold=sin(106.*p.y+12.*p.z+1.6*sin(p.x*21.));
    diffuseColor.rgb*=.94+.08*fold*(1.-smoothstep(.01,.035,fwidth(p.y)));
    finish=.84;
  }else{
    diffuseColor.rgb*=vec3(1.,.91,.86);
    finish=.57;
  }
#elif defined(ON_HEAD) || defined(ON_DRIVER)
  if(vMapUv.x>=0.){
    // The eyewear catches a moving highlight as the head turns.
    finish=.66;
    if(p.z<-.08 && diffuseColor.b>diffuseColor.r*1.35)finish=.17;
  }
#elif defined(ON_HULL)
  finish=mix(.19,.49,smoothstep(.15,.55,p.y));
  if(diffuseColor.r>diffuseColor.b*2.)finish=.73;
#elif defined(ON_DECK)
  finish=mix(.25,.78,smoothstep(.16,.53,p.y));
  if(p.y>4.49 && p.y<5. && diffuseColor.r>.8)diffuseColor.rgb*=vec3(3.,2.8,2.);
  if(p.y<1.27 && diffuseColor.r>diffuseColor.b){
    // Filter the grain and seams independently at grazing angles.
    float grain=p.y>1.25?p.z:(p.y>.94?p.y:p.x+p.z);
    float wave=sin(grain*62.+1.8*sin(p.x*3.+p.y*6.));
    float fade=1.-smoothstep(.012,.065,fwidth(grain));
    diffuseColor.rgb*=1.+fade*(.085*wave+.045*sin(grain*98.+wave*2.));
    diffuseColor.rgb*=mix(vec3(.39,.58,.34),vec3(1.),smoothstep(.18,.48,p.y+.065*wave));
    if(p.y>1.25){
      float board=p.z*5.;
      float width=max(.02,fwidth(board));
      float joint=1.-smoothstep(.01,.01+width*.5,abs(fract(board+.5)-.5));
      diffuseColor.rgb*=1.-.4*joint*min(1.,.07/width);
    }
  }
#elif defined(ON_LAND) || defined(ON_FOLIAGE)
  finish=mix(.3,.78,smoothstep(.06,.48,p.y));
  #ifdef ON_FOLIAGE
  // Break up the canopy with small clusters of leaves and shaded lower branches.
  if(diffuseColor.g>1.22*max(diffuseColor.r,diffuseColor.b) && p.y>1.6){
    float leaves=sin(dot(p,vec3(7.,4.,8.)))*sin(dot(p,vec3(-4.,11.,6.)));
    float edge=abs(dot(normalize(vNormal),normalize(vViewPosition)));
    float contrast=smoothstep(.04,.55,edge)*(1.-smoothstep(.07,.38,length(fwidth(p))));
    diffuseColor.rgb*=(.94+.37*contrast*leaves)*mix(.53,1.22,smoothstep(2.,7.,p.y));
  }
  #endif
#endif
