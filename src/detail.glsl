vec3 p=localPoint;
#ifdef ON_BOARD
  if(p.y<.223){
    float foot=length((vec2(abs(p.x),p.z)-vec2(.18,.54))*vec2(1.,.61));
    float seat=length((p.xz-vec2(.045,-.84))*vec2(1.,.72));
    diffuseColor.rgb*=1.-.7*max(1.-smoothstep(.028,.22,foot),1.-smoothstep(.09,.36,seat));
  }else if(diffuseColor.b>diffuseColor.r || diffuseColor.g<.24*diffuseColor.r){
    // Woven life jackets and jersey fabric.
    diffuseColor.rgb*=.97+.045*sin(p.y*540.)*sin((p.x+p.z)*400.);
  }
#else
  if(p.y>4.49 && p.y<5. && p.z>-46. && diffuseColor.r>.8)diffuseColor.rgb*=vec3(3.,2.8,2.);
  if(p.z > -46. && p.y<1.27 && diffuseColor.r>diffuseColor.b){
    float grain=p.y>.99?p.z+p.y:p.x+p.z;
    float wave=sin(grain*90.+3.*sin(p.x*4.+p.y*6.));
    diffuseColor.rgb*=.94+.08*wave+.06*sin(grain*130.+wave*4.);
    diffuseColor.rgb*=mix(vec3(.39,.58,.34),vec3(1.),smoothstep(.18,.48,p.y+.065*wave));
  }
#endif
