// x follows the strand in world units and y runs across it. The weave
// stays the same size when the kite banks or the end is pulled toward her.
export const threads = `
vec4 silkThread(vec2 q,vec2 phase,float cold,float opacity,float aa) {
 float t=phase.x, z=q.x, v=q.y;
 float roll=z*.162-t*2.8;
 float fiber=sin(roll+v*4.)*.5+.5;
 float whisker=.047*sin(z*.084+t*3.)+.03*sin(z*.237-t*4.);
 float d=abs(v+whisker);
 float edge=1.-smoothstep(.61-aa,.69+aa,d);
 float lit=(1.-smoothstep(.38,.64,d))*(.54+.46*fiber);
 vec3 shade=mix(vec3(.24,.026,.032),vec3(.065,.116,.199),cold);
 vec3 silk=mix(vec3(1.18,.138,.042),vec3(.58,.84,.98),cold);
 vec3 color=mix(shade,silk,lit);
 // A gilt thread passes over, then under, the inked silk.
 float stitch=abs(v-.327*cos(roll));
 float spec=(1.-smoothstep(.05,.17+aa*.76,stitch))*smoothstep(-.48,.19,sin(roll));
 float hem=(1.-smoothstep(.03,.088+aa*.65,abs(v+.41+whisker)))*(.56+.22*sin(z*.051));
 color=mix(color,mix(vec3(1.48,.94,.34),vec3(1.05,1.32,1.38),cold),max(spec,hem));
 float loose=abs(v-.79*sin(z*.029+t*4.));
 float trace=(1.-smoothstep(.02,.08+aa*.4,loose))*(1.-edge)*.48;
 float a=(edge+trace)*opacity;
 return vec4((color*edge+silk*trace)*opacity,a);
}

vec4 inkFall(vec2 q,vec2 phase,float silver,float opacity,float aa){
 float p=phase.x, z=q.x, f=abs(phase.y);
 float ripple=sin(z*.038-p*10.+silver*2.)*.029+sin(z*.087-p*19.)*.016;
 float v=q.y+ripple;
 float d=abs(v);
 float bristle=vn(vec2(z*.028-p*11.,v*16.));
 float brush=.6+.4*bristle;
 float flutter=.44+.15*sin(z*.018+p*5.)+.08*sin(z*.052-p*7.);
 float slash=1.-smoothstep(.27,.68+aa,d+(.58-bristle)*.23);
 float sparks=(1.-smoothstep(.01,.055+aa,abs(d-flutter)))*bristle;
 float core=1.-smoothstep(.035,.13+aa,d+.07*(bristle-.55));
 vec3 tint=mix(vec3(1.,.116,.032),vec3(.35,.88,.98),silver);
 vec3 pigment=mix(vec3(.69,.046,.016),vec3(.048,.23,.33),silver);
 vec3 light=mix(vec3(1.64,1.04,.46),vec3(1.26,1.54,1.66),silver);
 float glow=exp(-d*d*7.)*brush;
 float fleck=smoothstep(.56,.76,vn(vec2(z*.033-p*12.,v*31.)))*smoothstep(.19,.38,d);
 sparks+=fleck*.43;
 float stops=mix(.65,1.,smoothstep(.0,.35,f))*(1.-smoothstep(.74,1.,d));
 vec3 rgb=slash*pigment*.72+glow*tint*.92+core*light+sparks*light*.69;
 float a=clamp(.82*slash+core+sparks*.68,0.,1.);
 return vec4(rgb,a)*opacity*stops;
}`;
