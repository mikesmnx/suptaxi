vec3 p=localPoint;
#ifdef ON_BOARD
  if(p.y<.218 && abs(p.x)<.55){
    float foot=length((vec2(abs(p.x),p.z)-vec2(.21,.57-sign(p.x)*.104))*vec2(1.,.61));
    float seat=length((p.xz-vec2(.045,-.84))*vec2(1.,.72));
    diffuseColor.rgb*=1.-.7*max(1.-smoothstep(.028,.22,foot),1.-smoothstep(.09,.36,seat));
    if(diffuseColor.g>.15 && diffuseColor.g>diffuseColor.r*1.6){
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
#elif defined(ON_DECK)
  if(p.y>4.49 && p.y<5. && diffuseColor.r>.8)diffuseColor.rgb*=vec3(3.,2.8,2.);
  if(p.y<1.27 && diffuseColor.r>diffuseColor.b){
    float grain=p.y>.99?p.z+p.y:p.x+p.z;
    float wave=sin(grain*45.+3.*sin(p.x*4.+p.y*6.));
    float plank=floor(p.z/.25);
    diffuseColor.rgb*=.95+.10*fract(sin(plank*12.32)*731.51);
    float fade=1.-smoothstep(.006,.055,fwidth(grain));
    float joint=1.-smoothstep(.005,.025,abs(fract(p.z/.25)-.5));
    if(p.y>1.23)diffuseColor.rgb*=1.-.24*joint*(1.-smoothstep(.02,.13,fwidth(p.z)));
    diffuseColor.rgb*=1.+fade*(.065*wave+.035*sin(grain*65.+wave*4.));
    diffuseColor.rgb*=mix(vec3(.39,.58,.34),vec3(1.),smoothstep(.18,.48,p.y+.065*wave));
  }
#endif
