// Real-time pigment, gilded wing veins, fine cut lines and flecks. Uses the game's
// triangle buffer layout. No video playback, frame sequence or fullscreen bitmap.
export const vertex = `
layout(location=0)in vec4 aP;
layout(location=1)in vec2 aU;
layout(location=2)in vec4 aC;
layout(location=3)in vec2 aM;
uniform vec4 uCam;
uniform vec2 uRes;
uniform vec3 uLake;
out vec2 uv;
out vec2 pos;
out vec2 n;
out vec4 color;
flat out int mode;
out float phase;
void main() {
  pos=aP.xy;
  if(uLake.y>.5){
    float depth=(pos.y-uLake.x)*.265;
    pos.y=uLake.x-depth;
    pos.x+=(2.7+max(depth,0.)*.035)*sin(depth*.51+uLake.z*5.5);
  }
  vec2 q=(pos-uCam.xy)*uCam.z;
  float c=cos(uCam.w),s=sin(uCam.w);
  gl_Position=vec4(vec2(c*q.x-s*q.y,s*q.x+c*q.y)/uRes,0.,1.);
  n=aP.zw;uv=aU;color=aC;mode=int(aM.x+.5);phase=aM.y;
}`;

export const fragment = `
in vec2 uv;
in vec2 pos;
in vec2 n;
uniform sampler2D uActors,uBristles,uSplash;
uniform vec3 uLake;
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
  if(uLake.y>.5 && (mode==2 || pos.y>uLake.x))discard;
  if(uLake.y<-.5 && pos.y<uLake.x && mode!=2)discard;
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
    float shore=1.-smoothstep(-51.,39.,pos.y-uLake.x);
    c=mix(c,vec3(.006,.066,.10),shore);
    a*=1.-.227*shore;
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
  // A dry-edged swath of light. The wider shoulder sits behind the tip.
  else if(mode==9||mode==10){
    float k=clamp(.5+.5*u,0.,1.);
    float bristle=noise(vec2(k*8.,v*45.+n.x))*.56+noise(vec2(k*28.,v*122.))*.44;
    float fiber=noise(vec2(k*4.,v*312.+n.x));
    float width=pow(max(.00001,sin(3.14159*k)),.58)*(.40+.66*smoothstep(.14,.84,k));
    float tooth=(noise(vec2(k*5.,n.x))-.5)*.12;
    float curve=sin(k*6.28318+n.x)*width*.12;
    float d=abs(v+curve+tooth)/max(.001,width);
    float wet=1.-smoothstep(.09,.86,d+(bristle-.5)*.47);
    float air=smoothstep(.13,.52,bristle*.74+fiber*.37-.17*d);
    float shed=smoothstep(.92,.999,bristle+.25*fiber)*ridge(d-.74,.04,.29);
    float core=ridge(v+.045*curve,.01,.11*width+.004);
    float base=clamp(wet*air+.82*shed+.87*core,0.,1.);
    if(mode==9){
      c=mix(vec3(.012,.147,.22),c,clamp(1.-d+.35*fiber,0.,1.));
      c=mix(c,cream,min(1.,.88*core+.17*smoothstep(.5,.98,bristle)));
      a*=clamp(base+.14*exp(-3.*d),0.,1.);
    }else{
      c*=.74+.3*bristle;
      a*=base;
    }
  }
  else if(mode==11){
    float n0=noise(uv*3.8+n.x);
    float d=length(uv*vec2(1.02,1.04));
    float wet=1.-smoothstep(.58,.87,d+.49*(n0-.48));
    a*=wet*(.85+.15*noise(uv*6.));
  }
  else if(mode>=12 && mode<=15){
    // Transparent wet-brush plates. The actual bristles supply both the
    // outline and the reflective paint, with a moving highlight along the fibers.
    int id=mode==15?0:mode-12;
    vec2 bounds=id==0?vec2(45.,327.):(id==1?vec2(331.,585.):vec2(590.,883.));
    vec2 at=vec2((22.+1738.*u)/1774.,1.-mix(bounds.y,bounds.x,.5+.5*v)/887.);
    vec4 src=texture(uBristles,at);
    vec3 dye=src.rgb/max(.006,src.a);
    float ink=dot(dye,vec3(.25,.63,.12));
    float w=noise(vec2(24.*u,62.*v));
    float glint=ridge(u-phase+.02*w,.008,.143);
    float grain=noise(vec2(u*43.,v*188.));
    float dry=.52+.48*smoothstep(.16,.52,w*.78+grain*.27);
    float light=1.-texture(uBristles,at+vec2(0.,.007)).a;
    float bristle=pow(clamp(src.a,0.,1.),.7);
    float taper=smoothstep(.0,.25,u)*(1.-smoothstep(.82,1.,u));
    a*=bristle*dry*smoothstep(.0,.075,u);
    if(mode!=14)a*=.045+.955*taper;
    if(mode==14){
      c=mix(dye,dye*c*1.35,.42)*(.82+.23*grain);
      a*=.78+.22*grain;
    }else if(mode==15){
      c=vec3(1.,.988,.925);a*=.70+.30*grain;
    }else{
      c=mix(c*(.39+ink*.79),dye*1.18,.29);
      c=mix(c,cream,clamp(.23*light+.12*grain+.42*glint,0.,1.));
      float hot=pow(max(0.,1.-abs((v-n.x)+.07*sin(9.*u+w*.55))),5.);
      float gleam=(.3+.68*glint)*hot;
      c+=vec3(.13,.22,.27)*glint+gleam*vec3(.27,.22,.13);
      a*=clamp(.56+ink*.54+glint*.42+light*.37,0.,1.);
    }
  }
  else if(mode==16){
    // Light at the mouth of the scabbard: hot diamond in the middle, rapidly tapering rays.
    vec2 q=abs(uv);float d=length(uv);
    float halo=exp(-6.*d)*.83;
    float ray1=exp(-q.y*(12.+q.x*99.))*exp(-q.x*3.2);
    float ray2=exp(-q.x*(32.+q.y*116.))*exp(-q.y*4.2);
    float center=exp(-26.*(q.x+q.y));
    c=mix(c,vec3(1.,.996,.94),clamp(1.6*ray1+1.5*ray2+center,0.,1.));
    a*=smoothstep(.0,.23,1.-d)*clamp(halo+2.5*ray1+2.3*ray2+center,0.,1.);
  }
  else if(mode==17){
    vec4 s=texture(uSplash,.5+.5*uv);
    vec3 pigment=s.rgb/max(.01,s.a);
    float bloom=noise(uv*7.+n.x)*.34+noise(uv*19.)*.15;
    float dist=length((uv-vec2(-.40,0.))*vec2(.64,1.06));
    float reveal=1.-smoothstep(.03,.23,dist-phase*1.60+bloom*.42);
    float dry=1.-smoothstep(.66,1.,phase+bloom*.28-dist*.20);
    c=mix(c,pigment,.86);
    a*=s.a*reveal*dry;
  }
  if(uLake.y>.5){
    float depth=max(0.,uLake.x-pos.y);
    float wave=noise(vec2(pos.x*.021,depth*.92+uLake.z*5.));
    float gleam=smoothstep(.72,.95,wave);
    c=mix(c*vec3(.5,.95,1.04),vec3(.8,1.,.93),gleam*.77);
    a*=clamp(.08+wave*.99+gleam*.42,0.,.86)*exp(-depth*.003);
  }
  // In the post pass the resolved scene's alpha still records the actors.
  // Keep the cut on the target, behind the resting hero.
  if(mode!=16 && uGuard.z>0. && all(lessThan(abs(pos-uGuard.xy),uGuard.zw))){
    float mask=texelFetch(uActors,ivec2(gl_FragCoord.xy),0).a;
    vec2 q=abs(pos-uGuard.xy)/uGuard.zw;
    a*=1.-smoothstep(.03,.88,mask)*(1.-smoothstep(.67,1.,max(q.x,q.y)));
  }
  if(a<.002)discard;
  float lightPass=mode==12||mode==13?.27:mode==16?.19:0.;
  frag=vec4(c*a,a*(1.-lightPass));
}`;
