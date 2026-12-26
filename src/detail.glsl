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
#elif defined(ON_DECK)
  if(p.y>4.49 && p.y<5. && diffuseColor.r>.8)diffuseColor.rgb*=vec3(3.,2.8,2.);
  if(p.y<1.27 && diffuseColor.r>diffuseColor.b){
    float grain=p.y>.99?p.z+p.y:p.x+p.z;
    float wave=sin(grain*45.+3.*sin(p.x*4.+p.y*6.));
    float fade=1.-smoothstep(.006,.055,fwidth(grain));
    float joint=1.-smoothstep(.005,.025,abs(fract(p.z/.25)-.5));
    if(p.y>1.23)diffuseColor.rgb*=1.-.24*joint*(1.-smoothstep(.02,.13,fwidth(p.z)));
    diffuseColor.rgb*=1.+fade*(.065*wave+.035*sin(grain*65.+wave*4.));
    diffuseColor.rgb*=mix(vec3(.39,.58,.34),vec3(1.),smoothstep(.18,.48,p.y+.065*wave));
  }
#endif
