// The centre is the line that can hurt the player. Only the outer ink breaks
// off. Borrow the same celadon and cinnabar plates as the butterfly finisher,
// without an extra texture unit, draw call, particle stream, or game RNG.
export const stroke = `
// A small loop takes a single quad. Vary the brush pressure around its rim
// and resolve the narrow silver edge at a pixel even in the fallback profile.
vec4 returnMark(vec2 q,float nearK,float px){
  float d=length(q);
  float a=abs(d-(.69+.015*q.y+.024*q.x*q.y));
  float k=clamp(.55+.40*q.x+.22*q.y,0.,1.);
  float w=(.027+.046*k+.017*nearK);
  float outK=1.-smoothstep(w+.029,w+.059+px,a);
  float silver=1.-smoothstep(w*.37,w+px*.62,a);
  vec3 c=mix(vec3(.016,.031,.042),mix(vec3(.68,.81,.84),vec3(1.24,1.19,.98),k),silver);
  return vec4(c,1.)*outK*(.91+.09*nearK);
}

vec4 brushed(vec2 uv, vec2 metric, vec4 pigment, float heat, vec2 dx, vec2 dy) {
  bool strike=vM==-2, fan=vM==-3, shaft=vM==-4;
  float red=smoothstep(.36,.72,pigment.r-max(pigment.g,pigment.b));
  float warm=shaft?smoothstep(.08,.24,pigment.r-pigment.g)*(1.-red):0.;
  float u=clamp(uv.x,0.,1.), v=uv.y;
  float px=max(.004,length(vec2(dx.y,dy.y)));
  float a=u*abs(metric.y)*.009+metric.x;
  float time=uT*(shaft?3.2:strike?2.1:.90);
  float wet=vn(vec2(a-time,metric.x+3.2));
  float wave=vn(vec2(a*1.76-time*.76,metric.x+8.1));
  float taper=smoothstep(0.,.07,u)*(1.-smoothstep(.66,1.,u));
  float tip=smoothstep(0.,.029,u)*(1.-smoothstep(.976,1.,u));
  float ink=shaft?1.-u:u;
  float dip=(wet-.5)*.14*taper;
  // Follow the slightly descending spine on each plate. The fixed centre
  // remains readable at both ends, even where the paint has run dry.
  float span=strike?110.:shaft?144.:fan?157.:123.;
  vec2 scale=vec2(.923,span/887.);
  float row=mix(222.-96.*ink,748.-102.*ink,red) - (v+dip+.035*sin(a*1.3-time))*span;
  vec2 at=vec2(.041+ink*scale.x,1.-row/887.);
  float edge=min(row-mix(41.,590.,red),mix(324.,882.,red)-row);
  vec4 src=vec4(0.);
  if(uBrush>=0) src=art(uBrush,at,dx*scale*.86,dy*scale*.86);
  float paint=src.a*smoothstep(3.,21.,edge);
  float fibre=dot(src.rgb,vec3(.36,.54,.1))/max(src.a,.02);
  float d=abs(v);
  float force=shaft?smoothstep(0.,.76,u):(.50+.5*wet)*(.42+.58*taper);
  float nib=(strike?.47:fan?.24:.27)*force;
  float body=1.-smoothstep(nib*.42,nib+px+.032,d);
  if(uBrush<0) paint=body;
  float fine=vn(vec2(a*1.5-.48*time,v*min(10.,.57/px)+metric.x));
  float track=(wave-.5)*.122;
  float flow=smoothstep(.08,.86,vn(vec2(a*1.5-time*1.22,metric.x+2.4)));
  float vein=(strike?.164:fan?.055:.088)*force*(.28+flow);
  float bright=1.-smoothstep(.004,vein+px*.92,abs(v-track));
  float film=1.-smoothstep(0.,nib+.14+px,d);
  float halo=1.-smoothstep(0.,.78,d);
  float core=bright*(.32+.30*fine+.16*wave+.27*flow);
  float gloss=smoothstep(.21,.74,fibre)*(.32+.68*wet);
  float light=clamp(heat*.5,0.,1.);
  vec3 rim=mix(mix(vec3(.013,.058,.084),vec3(.16,.045,.012),warm),vec3(.182,.006,.009),red);
  vec3 tint=mix(mix(vec3(.36,.76,.82),pigment.rgb,warm*.87),vec3(.99,.078,.021),red);
  vec3 pale=mix(vec3(1.,.993,.935),vec3(1.,.68,.27),red);
  float weight=clamp(.09+.53*body+.64*gloss+.23*paint*wave+.17*fine,0.,1.);
  vec3 col=mix(rim,tint,weight);
  col=mix(col,pale,clamp(core+.28*gloss,0.,1.));
  // Two loose hairs carry a travelling catch of light. Fade before the
  // axis ends so that a fan does not leave a stack of bright endpoints.
  float wisp=abs(v-(.46+.26*sin(5.8*ink+.42*metric.x))*taper-dip);
  float fly=(1.-smoothstep(.004,.035+px*.62,wisp))*smoothstep(.25,.75,wet)*taper;
  float whip=abs(v+(.41+.32*sin(8.*ink-.6*metric.x+time*.26))*taper+.65*dip);
  fly+=.72*(1.-smoothstep(.008,.026+px*.61,whip))*smoothstep(.30,.74,1.-wave)*taper;
  float spread=max(body*(.66+.34*fine),paint*(.64+.36*fine));
  float alpha=max(spread,film*.58);
  alpha=max(alpha,fly*.88)*(1.-smoothstep(.84,1.,d))*tip;
  alpha*=smoothstep(.0,.16,pigment.a)*sqrt(max(pigment.a,0.));
  float gleam=(.22+light*.68)*core+.52*fly+.26*gloss*paint;
  if(fan)gleam*=.48;
  if(uInk>.5){col=mix(rim,tint,core);gleam*=.20;}
  if(uFlipY>-9000.)alpha*=.46;
  return vec4((col+pale*gleam+tint*halo*.075)*alpha,alpha);
}
`;
