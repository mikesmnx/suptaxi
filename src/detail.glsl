vec3 p=localPoint;
float finish=roughness;
#ifdef ON_BOARD
  finish=mix(.19,.42,smoothstep(.04,.18,p.y));
  if(p.y<.218 && abs(p.x)<.55){
    float foot=length((vec2(abs(p.x),p.z)-vec2(.21,.57-sign(p.x)*.104))*vec2(1.,.61));
    float seat=onboard?length((p.xz-vec2(.045,-.84))*vec2(1.,.72)):1.;
    diffuseColor.rgb*=1.-.7*max(1.-smoothstep(.028,.22,foot),1.-smoothstep(.09,.36,seat));
    if(diffuseColor.g>.15 && diffuseColor.g>diffuseColor.r*1.6){
      finish=.76;
      float ribs=sin(460.*p.x+50.*abs(p.z));
      diffuseColor.rgb*=.94+.14*ribs*(1.-smoothstep(.005,.022,fwidth(p.x)));
      if(length(max(abs(p.xz)-vec2(.21,.89),0.))>.128)diffuseColor.rgb=vec3(.94,.78,.57);
    }
  }else if(diffuseColor.b>diffuseColor.r || diffuseColor.g<.24*diffuseColor.r){
    // Woven life jackets and jersey fabric.
    float fold=sin(106.*p.y+12.*p.z+1.6*sin(p.x*21.));
    diffuseColor.rgb*=.98+.04*fold+.04*sin(p.y*540.)*sin((p.x+p.z)*400.);
  }else if(p.z<-.5 && p.y>1.){
    diffuseColor.rgb*=.93+.09*sin(length(p.xz-vec2(0.,-.946))*600.);
  }else{
    diffuseColor.rgb*=vec3(1.,.91,.86);
    diffuseColor.rgb*=.88+.12*smoothstep(.22,.37,p.y);
  }
  if(p.y>.26 && p.z>0. && p.y<1.6){
    diffuseColor.rgb*=1.-.22*exp(-abs(p.y-1.06)*40.);
  }
#elif defined(ON_HEAD)
  // Tinted lenses project beyond the face on both head rigs.
  if(p.z<-.115 && abs(p.x)<.127 && diffuseColor.b>diffuseColor.g && diffuseColor.g<.08)finish=.18;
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
