// Real-time pigment, gilded wing veins, fine cut lines and flecks. Uses the game's
// triangle buffer layout. No video playback, frame sequence or fullscreen bitmap.
export const vertex = `
layout(location=0)in vec4 aP;
layout(location=1)in vec2 aU;
layout(location=2)in vec4 aC;
layout(location=3)in vec2 aM;
uniform vec4 uCam;
uniform vec2 uRes;
out vec2 uv;
out vec2 pos;
out vec2 n;
out vec4 color;
flat out int mode;
out float phase;
void main() {
  vec2 q=(aP.xy-uCam.xy)*uCam.z;
  float c=cos(uCam.w),s=sin(uCam.w);
  gl_Position=vec4(vec2(c*q.x-s*q.y,s*q.x+c*q.y)/uRes,0.,1.);
  pos=aP.xy;n=aP.zw;uv=aU;color=aC;mode=int(aM.x+.5);phase=aM.y;
}`;

export const fragment = `
in vec2 uv;
in vec2 pos;
in vec2 n;
uniform sampler2D uActors;
uniform vec4 uGuard;
in vec4 color;
in float phase;
flat in int mode;
out vec4 frag;
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 i=floor(p),k=fract(p);
  k=k*k*(3.-2.*k);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),k.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),k.x),k.y);
}
float ridge(float d,float w,float f){return 1.-smoothstep(w,w+f,abs(d));}
vec3 cream=vec3(1.,.92,.70);
vec3 gold=vec3(.96,.68,.25);
vec3 blue=vec3(.26,.93,.92);
vec3 black=vec3(.015,.044,.077);
void main(){
  float u=uv.x,v=uv.y,a=color.a;
  vec3 c=color.rgb;
  if(mode<=1){
    // u follows a vein to the scalloped edge, v traverses that edge.
    float paper=noise(uv*vec2(15.,23.));
    float grit=hash(floor(gl_FragCoord.xy));
    float ch=mode==0?11.:10.;
    float flow=ch*(v+.018*sin(v*15.+u*3.)*(1.-u)+.044*(1.-u)*(1.-u));
    float cell=abs(fract(flow)-.5)*2.;
    float web=(1.-smoothstep(.018,.062,1.-cell))*smoothstep(.14,.7,u);
    float side=(1.-smoothstep(.04,.096,abs(fract(flow*2.+.22*cos(u*21.))-.5)))*smoothstep(.71,.89,u);
    float edge=.817+.038*cos(flow*6.28318)+.042*sin(v*18.);
    float cut=smoothstep(edge-.04,edge+.003,u+(paper-.5)*.03);
    float border=(1.-smoothstep(.70,.86,u))*smoothstep(.22,.74,u);
    float rim=ridge(1.-u,.004,.012);
    vec3 inner=mix(vec3(.025,.21,.305),vec3(.15,.57,.67),smoothstep(.03,.55,u));
    vec3 core=mix(inner,mix(vec3(.39,.95,.88),cream,.25),border*.90);
    core=mix(core,vec3(.026,.13,.23),cut*.88);
    core=mix(core,black,.71*web+.29*side);
    core+=vec3(.09,.18,.16)*smoothstep(.35,.86,u)*(.6*paper+grit*.4);
    float spot=length(vec2((u-.9)*1.14,(cell-.075)*.105));
    float holes=1.-smoothstep(.017,.028,spot);
    float thread=ridge(u-edge,.001,.006)+.6*ridge(u-.974,.0004,.006);
    float vein=ridge(cell-.94,.009,.024)*smoothstep(.3,.75,u);
    float foil=max(max(holes,rim),max(thread,vein*.7));
    if(mode==1){
      float eye=length((uv-vec2(.694,.49))*vec2(1.,1.19));
      core=mix(black,core,smoothstep(.061,.081,eye));
      core+=blue*(1.-smoothstep(.0,.04,eye));
      foil+=ridge(eye-.069,.003,.008);
    }
    float pearl=ridge(u-phase+.05*sin(v*7.),.015,.115);
    core+=pearl*vec3(.35,.52,.41);
    core*=.78+.21*n.x+.1*paper;
    core=mix(core,mix(gold,cream,grit),clamp(foil,0.,1.));
    vec3 ink=mix(vec3(.025,.078,.117),vec3(.17,.36,.4),border);
    ink=mix(ink,cream,clamp(foil*.87+.28*web,0.,1.));
    c=mix(core,ink,n.y);
    a*=smoothstep(.01,.12,u)*(.8+.2*paper)*(1.-smoothstep(.993,1.,u));
    a*=smoothstep(.18,.5,paper+.35+(1.-n.y)*.4);
  }
  else if(mode==2){
    // Air behind the duel. The edge falls into indigo and the centre keeps a pool of light.
    float d=length(uv*vec2(1.,1.36));
    float ink=noise(uv*4.+vec2(phase*.32,0.))*.64+noise(uv*9.5)*.36;
    c=mix(vec3(.046,.215,.259),vec3(.009,.031,.075),smoothstep(.03,.76,d+.17*ink));
    a*=.78+.22*smoothstep(.06,.82,d+ink*.14);
  }
  else if(mode==3){
    // Narrow luminous filaments riding a broad brush of uneven wash.
    float p=noise(vec2(18.*u,v*2.1+n.y));
    float w=pow(max(.0001,sin(3.1415926*clamp(u,0.,1.))),.55);
    float d=abs(v+.15*(p-.5))/max(w,.001);
    float fine=1.-smoothstep(.01,max(.048,fwidth(v)*.75),d);
    float bristle=noise(vec2(u*12.+n.y,v*47.))*.65+p*.35;
    float wash=(1.-smoothstep(.18,.78,d))*(.08+.76*bristle);
    float hot=ridge(v-.13*w-.04*p,.002,.014)*w;
    float head=exp(-15.*abs(n.x-u));
    float body=wash*(.68+.32*head);
    c=mix(c,cream,clamp(fine*.8+hot+.4*head,0.,1.)*(1.-phase));
    a*=clamp(body+fine+hot+.22*head*(1.-smoothstep(.06,.98,d)),0.,1.);
  }
  else if(mode==4){
    float d=length(uv);
    a*=(1.-smoothstep(.25,1.,d))*(.18+.82*exp(-7.*d*d));
  }
  else if(mode==5){
    // Small inked wings. Keep edges dark when they pass against luminous paper.
    float margin=smoothstep(.65,.9,u);
    c=mix(c,black,.85*margin);
    c=mix(c,cream,.86*ridge(u-.95,.009,.06));
    c*=.65+.4*n.x;
    a*=1.-smoothstep(.978,1.,u);
  }
  else if(mode==6){
    // Expanding calligraphic ring with torn, irregular ends.
    float r=length(uv),ang=atan(uv.y,uv.x);
    float b=noise(vec2(ang*5.5,r*42.));
    float q=r-.79-.025*sin(ang*3.+n.x)-.034*(b-.5);
    a*=clamp(ridge(q,.001,.012)+ridge(q+.025,.001,.007)*.5+
      ridge(q,.007,.064)*b,0.,1.)*smoothstep(.06,.61,.52+.5*sin(ang*3.+phase)+b*.16);
  } else if(mode==7) {
    float d=length(uv);
    a*=1.-smoothstep(.4,.99,d+noise(uv*2.)*.13);
  }
  else if(mode==8){
    // Satin-thin, continuous cut, feathered at pixel scale even at low resolution.
    float d=abs(v),px=max(fwidth(v),.0001);
    float edge=1.-smoothstep(.835,1.,abs(u));
    float core=1.-smoothstep(max(0.,phase-px*.5),phase+px*.65,d);
    float halo=(exp(-6.*d)*.27+exp(-30.*d)*.4)*(1.-smoothstep(.53,1.,d));
    c=mix(c*.84,c+vec3(.15,.18,.21),core);
    a*=min(1.,core+halo)*edge;
  }
  // In the post pass the resolved scene's alpha still records the actors.
  // Keep the cut on the target, behind the resting hero.
  if(uGuard.z>0. && all(lessThan(abs(pos-uGuard.xy),uGuard.zw))){
    float mask=texelFetch(uActors,ivec2(gl_FragCoord.xy),0).a;
    a*=1.-smoothstep(.03,.88,mask);
  }
  if(a<.002)discard;
  frag=vec4(c*a,a);
}`;
