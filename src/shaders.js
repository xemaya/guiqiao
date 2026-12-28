import { SHEETS } from './figure.js';
import { threads } from './drawings/thread-shader.js';
import { stroke } from './drawings/stroke.js';

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
`;
const VIEW = `
uniform vec4 uCam; // x y zoom roll
uniform vec2 uRes; // half width, half height in world units at zoom 1
vec2 project(vec2 w){vec2 p=(w-uCam.xy)*uCam.z;float c=cos(uCam.w),s=sin(uCam.w);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);return p/uRes;}
vec2 unproject(vec2 n){vec2 p=n*uRes;float c=cos(-uCam.w),s=sin(-uCam.w);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);return p/uCam.z+uCam.xy;}
`;
const FULL = `out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0,1);}`;

export const SH = {};
SH.sky = [
  FULL,
  `in vec2 vUv;out vec4 o;uniform sampler2D uA,uB;uniform float uMix,uT,uPan,uAsp,uZoom,uY;uniform vec4 uTint;uniform vec2 uARa;uniform float uStar;${NOISE}
vec3 plate(sampler2D t,vec2 uv,float ar){float s=uAsp/ar;vec2 q=vec2((uv.x-.5)*s/uZoom+uPan+.5,(uv.y-.5)/uZoom+.5+uY);
 float c=fbm(vec2(q.x*5.-uT*.02,q.y*9.));q.x+=(c-.5)*.006*smoothstep(.45,.9,q.y);return texture(t,q).rgb;}
void main(){vec3 a=plate(uA,vUv,uARa.x);if(uMix>.001){vec3 b=plate(uB,vUv,uARa.y);float n=fbm(vUv*vec2(6.,3.)+3.);float m=smoothstep(0.,1.,(uMix*1.5-.25)+(n-.5)*.9);a=mix(a,b,m);}
 a*=uTint.rgb;
 float st=step(.9975,h21(floor(vUv*vec2(420.*uAsp,420.))))*smoothstep(.5,1.,vUv.y)*uStar*(.5+.5*sin(uT*3.+vUv.x*900.));a+=st;
 o=vec4(a,0.);}`,
];
SH.sprite = [
  `uniform vec4 uRect;uniform vec4 uCamP;uniform vec2 uRes;uniform vec4 uUV;uniform float uFlip;out vec2 vUv;out vec2 vQ;
 void main(){vec2 q=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1))[gl_VertexID];vQ=q;vec2 t=q;if(uFlip>.5)t.x=1.-t.x;vUv=mix(uUV.xy,uUV.zw,t);
 vec2 w=uRect.xy+q*uRect.zw;vec2 p=(w-uCamP.xy)*uCamP.z;float c=cos(uCamP.w),s=sin(uCamP.w);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);gl_Position=vec4(p/uRes,0,1);}`,
  `in vec2 vUv,vQ;out vec4 o;uniform sampler2D uTex;uniform vec4 uTint,uFog;uniform float uT,uSway,uBias,uAlpha,uBase,uEdge,uSeed,uGlow;${NOISE}
void main(){vec2 uv=vUv;float h=vQ.y;uv.x+=uSway*(sin(uT*.9+uSeed+h*2.)*.012*h*h+(vn(vQ*vec2(26.,20.)+uT*vec2(1.3,.6)+uSeed)-.5)*.0075*smoothstep(.25,.7,h));
 uv.y+=uSway*(vn(vQ*vec2(22.,24.)-uT*vec2(.9,1.1)+uSeed)-.5)*.005*smoothstep(.25,.7,h);
 // The scale painting tiles horizontally, but both tips belong to
 // one arch. Keep the gold edge and lose the underside in a thin wash.
 float flank=1., haze=0.;
 if(uEdge<0.){
   float d=1.-h;
   uv.x=1.-abs(mod(uv.x,2.)-1.);
   uv.y*=.52+.48*h;
   float tip=clamp(min(vQ.x,1.-vQ.x)*6.,0.,1.);
   float rim=.032+.97*sqrt(tip*(2.-tip));
   vec2 p=vQ*vec2(32.,3.);
   float curl=(vn(p)-.5)*.24+(vn(p*4.)-.5)*.055;
   float k=rim-d+curl*smoothstep(.03,.45,d);
   haze=smoothstep(.18,1.,d-curl)*.71;
   flank=smoothstep(-.012,.036+.13*d,k)*(1.-smoothstep(.54,1.,d-curl*.8))*
     smoothstep(0.,.0014,min(vQ.x,1.-vQ.x))*smoothstep(0.,.06,h);
 }
 vec4 c=texture(uTex,uv,uBias);c.rgb*=pow(max(c.a,.004),-1.2);c.rgb=min(c.rgb,vec3(c.a));float lum=dot(c.rgb,vec3(.3,.6,.1));
 c.rgb*=uTint.rgb;c.rgb+=c.rgb*uGlow*smoothstep(.45,.9,lum);
 float f=clamp(uFog.a+uBase*pow(1.-h,1.8)+haze,0.,1.);c.rgb=mix(c.rgb,uFog.rgb*c.a,f);
 float a=uAlpha*flank;if(uEdge>0.){vec2 q=min(vQ,1.-vQ);a*=smoothstep(0.,uEdge,q.x)*smoothstep(0.,uEdge,vQ.y);}o=vec4(c.rgb*a,c.a*a);}`,
];
SH.mist = [
  `uniform vec4 uRect;uniform vec4 uCamP;uniform vec2 uRes;out vec2 vQ;out vec2 vW;
 void main(){vec2 q=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1))[gl_VertexID];vQ=q;vec2 w=uRect.xy+q*uRect.zw;vW=w;vec2 p=(w-uCamP.xy)*uCamP.z;float c=cos(uCamP.w),s=sin(uCamP.w);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);gl_Position=vec4(p/uRes,0,1);}`,
  `in vec2 vQ,vW;out vec4 o;uniform vec4 uCol;uniform float uT,uScale;${NOISE}
void main(){vec2 p=vW*uScale;float n=fbm(p+vec2(uT*.05,0.)+fbm(p*1.7-uT*.03)*.8);float g=smoothstep(0.,.35,vQ.y)*smoothstep(1.,.45,vQ.y);float a=clamp(g*smoothstep(.28,.8,n)*uCol.a,0.,1.);o=vec4(uCol.rgb*a,a);}`,
];
SH.rays = [
  FULL,
  `in vec2 vUv;out vec4 o;uniform vec2 uSun;uniform vec4 uCol;uniform float uT,uAsp;${NOISE}
void main(){vec2 d=vUv-uSun;d.x*=uAsp;float r=length(d),a=atan(d.y,d.x);vec2 dir=d/max(r,.001);float n=vn(dir*4.+uT*.05)*.6+vn(dir*9.-uT*.04+7.)*.4;
 float ray=smoothstep(.42,.86,n)*exp(-r*1.3)*smoothstep(.02,.3,r);float halo=exp(-r*r*7.)*.35+exp(-r*2.6)*.25;o=vec4(uCol.rgb*uCol.a*(ray*.9+halo),0.);}`,
];
SH.blit = [
  FULL,
  `in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform float uMul;void main(){o=vec4(texture(uTex,vUv).rgb*uMul,0.);}`,
];
SH.water = [
  FULL,
  `in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform float uWL,uT,uRip,uSunX;uniform vec3 uWake;uniform vec4 uDeep,uKey;${VIEW}${NOISE}
void main(){vec2 w=unproject(vUv*2.-1.);float d=uWL-w.y;if(d<0.)discard;
 float persp=1./(1.+d*.012);vec2 q=vec2(w.x*.012*persp+uT*.05,d*.055*persp-uT*.12);
 float n1=vn(q*vec2(2.,3.))-.5,n2=vn(q*vec2(5.,9.)+uT*.35)-.5;float amp=uRip*(3.+d*.16);
 vec2 m=vec2(w.x+(n1+n2*.6)*amp*2.2,uWL+d*1.02+(n1*.7+n2)*amp*1.6);
 float wake=0.;
 if(uWake.z>0.){
   float ring=length(vec2(w.x-uWake.x,(d-4.)*4.1))-uWake.y+n1*7.;
   float wave=sin(ring*.116)*exp(-abs(ring)*.016)*uWake.z;
   m.y+=wave*(26.+d*.13);
   wake=smoothstep(.06,.67,abs(wave))*(.4+n2*.43);
 }
 vec2 s=project(m)*.5+.5;s.y=min(s.y,.995);vec3 c=texture(uTex,s).rgb*.55+texture(uTex,s+vec2(.004,.004)).rgb*.45;
 float fr=exp(-d*.0042);c=mix(uDeep.rgb,c*uDeep.a,.28+.6*fr);
 float gl=smoothstep(.72,.98,vn(vec2(w.x*.03+uT*.3,d*.22-uT*.7))*.6+vn(vec2(w.x*.011-uT*.2,d*.5))*.45);
 float sx=exp(-pow((w.x-uSunX)*.0035,2.));c+=uKey.rgb*gl*(.18+.95*sx)*uKey.a*(.35+fr);
 float line=smoothstep(3.5,0.,abs(d-1.5+n2*3.));c+=uKey.rgb*line*.35+vec3(.64,.9,1.)*wake;o=vec4(c,0.);}`,
];
SH.batch = [
  `layout(location=0)in vec4 aP;layout(location=1)in vec2 aU;layout(location=2)in vec4 aC;layout(location=3)in vec2 aM;
uniform float uFlipY,uT;${VIEW}out vec2 vN,vU,vW;out vec4 vC;flat out int vM;out float vE;
void main(){vec2 w=aP.xy;vN=aP.zw;vW=w;if(uFlipY>-9000.){w.y=2.*uFlipY-w.y;float d=uFlipY-w.y;w.x+=sin(w.y*.11+uT*2.6)*(1.2+max(d,0.)*.018)+sin(w.y*.047-uT*1.7)*(max(d,0.)*.022);vN.y=-vN.y;}
 vU=aU;vC=aC;vM=int(floor(aM.x+.5));vE=aM.y;vW=w;gl_Position=vec4(project(w),0,1);}`,
  `in vec2 vN,vU,vW;in vec4 vC;flat in int vM;in float vE;out vec4 o;
uniform vec3 uSun,uKeyC,uSkyC,uGndC,uRimC;uniform float uT,uFlipY,uInk;uniform vec2 uLose,uPaint;uniform sampler2D ${SHEETS.map((_, i) => 'uA' + i)};${NOISE}
uniform int uBrush,uStrike,uRelic;
vec4 art(int k,vec2 u,vec2 x,vec2 y){return ${SHEETS.map((_, i) => `${i < SHEETS.length - 1 ? `k==${i}?` : ''}textureGrad(uA${i},u,x,y)`).join(':')};}
${stroke}
${threads}
vec3 pal(float t){return .5+.5*cos(6.2831*(t+vec3(.0,.18,.42)));}
vec3 lit(vec3 base,float rimk){float r2=min(dot(vN,vN),1.);vec3 N=vec3(vN,sqrt(1.-r2));float d=max(dot(N,uSun),0.);vec3 amb=mix(uGndC,uSkyC,N.y*.5+.5);
 float e=length(vN);float s=dot(vN/max(e,.001),uSun.xy);float rim=smoothstep(.52,1.,e)*smoothstep(-.25,.75,s);
 return base*(amb+uKeyC*d*.75)+uKeyC*rim*rimk+uRimC*smoothstep(.7,1.,e)*.16*rimk;}
void main(){
 vec2 ux=dFdx(vU),uy=dFdy(vU);float px=max(length(dFdx(vW)),1e-4);
 if(uFlipY>-9000.&&vW.y>uFlipY)discard;
 vec4 c=vC;vec3 col=c.rgb;float a=c.a,add=0.;float red=smoothstep(.45,.75,c.r-max(c.g,c.b))*step(.6,c.r); // red = a warning; it must never burn out to white, nor vanish on paper
 if(vM==-7||vM==-8){
   float aa=min(.35,.58*(abs(ux.y)+abs(uy.y)));
   float opacity=c.a*(uFlipY>-9000.?.4:1.);
   o=vM==-7?silkThread(vU,vN,vE,opacity,aa):inkFall(vU,vN,vE,opacity,aa);return;
 }
 if(vM<=-5){
   int plate=vM==-9?uRelic:uStrike;
   if(plate<0){o=vM==-5?returnMark(vN,vE,max(length(dFdx(vN)),length(dFdy(vN)))):vec4(0.);return;}
   // Alpha is premultiplied on upload. Preserve the dark lining of a
   // silver edge on pale water. Only the brightest pigment takes bloom.
   vec4 s=art(plate,vU,ux*.84,uy*.84);
   if(s.a<.012)discard;
   float k=smoothstep(.46,.97,dot(s.rgb,vec3(.26,.61,.13))/s.a);
   float a=c.a*(uFlipY>-9000.?.45:1.);
   o=vec4(s.rgb*c.rgb*(1.+k*vE)*a,s.a*a);return;
 }
 if(vM<0){o=brushed(vU,vN,vC,vE,ux,uy);return;}
 if(vM>15){ // a painted figure. vN.x = how much of the lamp (or of the wing's own light) sits here, vN.y = how red the lamp burns, e = struck
  int k=((vM-16)>>3)*4+(vM&3);vec4 s=art(k,vU,ux*uPaint.y,uy*uPaint.y);if(s.a<.004)discard;vec3 p=s.rgb/s.a;a=s.a*c.a;
  if(k==0&&uLose.x+uLose.y>.001){float l=dot(p,vec3(.3,.59,.11)),rd=smoothstep(1.7,2.6,p.r/max(max(p.g,p.b),.004))*uLose.x,bl=smoothstep(1.0,1.35,p.b/max(p.r,.004))*uLose.y;p=mix(p,vec3(pow(l*2.6,.8))*vec3(.62,.6,.57),rd);p=mix(p,vec3(l*1.25)*vec3(1.,.985,.96),bl);} // what the doors took: first the red, then the blue
  if((vM&4)!=0){col=c.rgb*(1.+vE);add=clamp(vE*.3,0.,.8);}
  else{vec3 L=uSkyC*.9+uKeyC*.7+uGndC*.25;L/=max(dot(L,vec3(.3,.59,.11)),.05);float lum=dot(p,vec3(.3,.59,.11));
   vec2 t=(ux*uSun.x+uy*uSun.y)/px;float r1=s.a-art(k,vU+t*2.2,ux,uy).a,r2=s.a-art(k,vU+t*5.,ux,uy).a;float rim=clamp(r1*.6+r2*.6,0.,1.);
   if(k==${SHEETS.indexOf('people')}){rim*=.10;p*=.89;}else rim*=uPaint.x; // cream robes and paper lamps retain their painted detail
   col=p*c.rgb*mix(vec3(1.),min(L,vec3(2.2)),.38)*1.12+(uKeyC*.75+uRimC*.35)*rim*(.3+p*1.2);
   if(k==1||k==4||k==${SHEETS.indexOf('valley')}){float m=vN.x*smoothstep(.12,.55,lum);col=mix(col,p*mix(vec3(1.5,1.05,.6),vec3(2.4,.24,.12),vN.y)*(1.+.08*sin(uT*13.)),m);}
   if(k==2){float g=smoothstep(.04,.3,min(p.b,p.g*1.3)-p.r*.72)*vN.x;col+=p*g*1.3;}
   col=mix(col,vec3(1.5,1.4,1.25),clamp(vE,0.,1.)*.85);}
  if(uFlipY>-9000.){float d=uFlipY-vW.y;col*=.62;a*=.78*exp(-d*.0035);}
  o=vec4(col*a,a*(1.-add));return;}
 if(vM==0){float g=fbm(vW*.09);col=lit(c.rgb*(.8+.5*g),1.)+c.rgb*vE;}
 else if(vM==1){if(uInk>.5&&vE>.6){float q=min(1.,c.a);vec3 ic=mix(mix(vec3(.012,.016,.024),c.rgb*.5,.25),vec3(.72,.02,.02),red);o=vec4(ic*q,q);return;}col=c.rgb*(1.+vE*(1.-.45*red));add=clamp(vE*.25,0.,.8);}
 else if(vM==2){ // butterfly wing: u root→tip, v across, e = how open/lit
  float u=vU.x,v=vU.y;float vein=1e3;for(int i=-3;i<=3;i++){float k=float(i)*.3;vein=min(vein,abs(v-k*(.25+u*1.15)-sin(u*5.+k*4.)*.03)*(.4+u));}
  float vl=smoothstep(.055,.012,vein);float edge=smoothstep(.72,.97,abs(v))+smoothstep(.86,1.,u);edge=clamp(edge,0.,1.);
  float cell=vn(vec2(u*9.,v*4.));float eye=smoothstep(.17,.13,length(vec2((u-.72)*1.5,v*.75-.12)));float eyeR=smoothstep(.03,.0,abs(length(vec2((u-.72)*1.5,v*.75-.12))-.19));
  vec3 iri=mix(vec3(.04,.42,.62),vec3(.25,.75,.85),pal(u*.55+v*.12+uT*.05).x);iri=mix(iri,vec3(.62,.34,.85),smoothstep(.45,1.,u+cell*.25));
  vec3 dark=c.rgb;float lo=smoothstep(.02,.3,u);vec3 fill=mix(dark,iri*(.55+.6*cell),vE*lo*(1.-edge*.85));
  fill=mix(fill,vec3(1.,.86,.5)*1.3,vl*(1.-edge)*(.12+vE*.6)*lo);fill=mix(fill,vec3(.95,.98,1.)*1.6,eye*vE);fill+=vec3(1.,.8,.4)*eyeR*vE;
  float dots=smoothstep(.09,.05,length(vec2(fract(u*8.)-.5,(abs(v)-.86)*4.)))*step(.3,u);fill+=vec3(.7,.95,1.)*dots*vE*1.2;
  col=lit(fill,.85)+fill*vE*.85;a*=mix(1.,.93,vE);}
 else if(vM==3){float v=vU.y;float g=smoothstep(-.2,.9,v);col=mix(vec3(.06,.08,.1),vec3(.75,.88,.95),g)*(uSkyC*.7+uKeyC*.45+.25)+vec3(.8,.95,1.)*smoothstep(.55,1.,v)*(.35+vE)+c.rgb*vE;}
 else if(vM==4){float r2=min(dot(vN,vN),1.);float s=dot(vN,uSun.xy);col=c.rgb*(.62+.3*(1.-r2)+.35*max(s,0.)+vE)*mix(vec3(1.),uKeyC*.5+.6,.45);}
 else if(vM==5){float d=length(vU);float f=exp(-d*d*4.5)*smoothstep(1.,.6,d);if(uInk>.5&&red>.5){float q=min(1.,vE*.7)*f*c.a;o=vec4(vec3(.62,.03,.02)*q,q);return;}col=c.rgb*vE*f;add=1.;a=c.a*f;}
 else if(vM==6){vec2 q=vU;q.y/=max(abs(cos(vN.x)),.12);float r=length(q*vec2(1.,1.35+.5*q.x));if(r>1.)discard;float notch=smoothstep(.16,.0,length(q-vec2(.98,0.)));if(notch>.5)discard;
  col=c.rgb*(.6+.55*uSkyC+uKeyC*.35)*(1.-.35*smoothstep(.0,.9,-q.x))*(.8+.35*cos(vN.x))+c.rgb*vE;}
 else if(vM==8){ // the seam a dash leaves in the world
  float u=vU.x,v=vU.y,len=vN.y;float w=pow(sin(3.14159*clamp(u,0.,1.)),.35);float br=vn(vec2(u*len*.05,v*3.+vN.x))*.5+vn(vec2(u*len*.17+uT*1.5,vN.x))*.5;
  float d=abs(v)/max(w,.001);float core=smoothstep(.30,.10,d);float halo=exp(-d*d*3.2)*smoothstep(1.,.75,d);
  if(uInk>.5){float q=smoothstep(.98,.62,d+(br-.45)*.55)*c.a;float hot=smoothstep(.34,.12,d);vec3 ic=mix(vec3(.012,.016,.024),c.rgb*(1.+vE*.5),hot);o=vec4(ic*q,q);return;}
  col=(mix(c.rgb,vec3(1.),.85-.72*red)*core*(1.6+vE)+c.rgb*halo*(.55+.6*br+vE*.6))*c.a;a=clamp(core*.9,0.,1.)*c.a;o=vec4(col,a);return;}
 else if(vM==9){ // butterfly sprite: nx flap angle, ny hue shift
  vec2 q=vU;float fl=max(abs(cos(vN.x)),.1);q.x/=fl;float ax=abs(q.x);vec2 p1=vec2(ax-.42,q.y-.28);float c1=cos(.65),s1=sin(.65);p1=vec2(p1.x*c1+p1.y*s1,-p1.x*s1+p1.y*c1);
  float w1=length(p1*vec2(1.65,2.9))-.75*(1.+.12*sin(atan(p1.y,p1.x)*3.));vec2 p2=vec2(ax-.27,q.y+.34);p2=vec2(p2.x*c1-p2.y*s1,p2.x*s1+p2.y*c1);float w2=length(p2*vec2(2.3,3.1))-.75;float w=min(w1,w2);
  float body=smoothstep(.05,.03,length(vec2(vU.x*1.6,max(abs(vU.y)-.3,0.))));float in1=smoothstep(.03,-.03,w);if(in1+body<.02)discard;
  float vein=smoothstep(.08,.0,abs(sin(atan(q.y,ax)*7.))*length(q));float rimw=smoothstep(-.22,-.02,w);
  vec3 wc=c.rgb*(.75+.5*fl);wc=mix(wc,vec3(1.)*.9+c.rgb*.4,vein*.5);wc=mix(wc,c.rgb*.12,rimw*.8);wc+=vec3(1.)*smoothstep(.1,.05,length(vec2(ax-.5,q.y-.36)))*.8;
  col=mix(wc,vec3(.03),body*(1.-in1*.2))*(1.+vE);a=c.a*max(in1,body);}
 else if(vM==10){float d=length(vU);float n=fbm(vU*2.3+vN.x*9.);float f=smoothstep(.0,.16,(1.-d)-(n-.35)*.75);if(f<.01)discard;col=c.rgb;a=c.a*f;}
 else if(vM==11){float g=vn(vW*.12)*.5+vn(vW*.5)*.5;col=lit(c.rgb*(.82+.3*g),.75)+c.rgb*vE*(.8+.2*g);}
 else if(vM==12){ // silk: flat cloth, light comes from the folds, not from roundness
  float u=vU.x,v=vU.y,e=length(vN);vec2 ac=e>.02?vN/e:vec2(0.);float ph=v*6.2+sin(u*8.)*1.5+u*6.;float f=.5+.5*sin(ph),sl=cos(ph)*(v<0.?-1.:1.);
  vec3 N=normalize(vec3(ac*sl*.62+vN*.12,.8));float d=max(dot(N,uSun),0.);float weave=.94+.12*vn(vW*vec2(.5,.35));vec3 b=c.rgb*weave*(.62+.42*f);
  float hem=smoothstep(.80,.85,abs(v))*step(abs(v),.95),tip=smoothstep(.022,.0,abs(u-.94));float cl=smoothstep(.35,.2,abs(length(vec2(fract(u*7.)-.5,(abs(v)-.5)*1.2))-.3)*4.)*step(.35,u);
  b=mix(b,b*1.25+vec3(.10,.06,.02),cl*.35);b=mix(b,vec3(1.,.7,.28)*.62,max(hem,tip)*.85);
  col=b*(mix(uGndC,uSkyC,N.y*.5+.55)+uKeyC*(d*.85+.16))+uKeyC*b*smoothstep(.55,.95,f)*.25+b*vE;a*=.97;}
 else if(vM==13){float d=length(vU);float w=.09+.1*(1.-vN.x);float r=smoothstep(w,0.,abs(d-.86))*(.6+.6*vn(vec2(atan(vU.y,vU.x)*5.,vN.x*3.)));if(uInk>.5){float q=clamp(r*vE,0.,1.)*c.a;vec3 ic=mix(vec3(.012,.016,.024),vec3(.7,.02,.02),red);o=vec4(ic*q,q);return;}col=c.rgb*vE*r*c.a;o=vec4(col,red*.5*r*c.a);return;}
 else if(vM==14){float u=vU.x;col=c.rgb*(.12+u*u*1.05)*(uSkyC*.8+uKeyC*.6)+uKeyC*u*u*u*.22*(1.-abs(vU.y))+c.rgb*vE*u;}
 else {float d=length(vU*vec2(1.6,1.));float n=fbm(vU*vec2(2.,1.4)-vec2(0.,uT*2.4)+vN.x*7.);float f=smoothstep(.95,.1,d+n*.7*(vU.y*.5+.6));col=mix(c.rgb,vec3(1.,.95,.7),f*f)*f*vE;o=vec4(col*c.a,f*.2*c.a);return;}
 if(uFlipY>-9000.){float d=uFlipY-vW.y;col*=.62;a*=.78*exp(-d*.0035);}
 o=vec4(col*a,a*(1.-add));if(vM==5)o=vec4(col*c.a,0.);}`,
];
SH.down = [
  FULL,
  `in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uThr;
void main(){vec3 s=texture(uTex,vUv).rgb*4.;s+=texture(uTex,vUv+uPx*vec2(1,1)).rgb+texture(uTex,vUv+uPx*vec2(-1,1)).rgb+texture(uTex,vUv+uPx*vec2(1,-1)).rgb+texture(uTex,vUv+uPx*vec2(-1,-1)).rgb;
 s+=texture(uTex,vUv+uPx*vec2(2,0)).rgb+texture(uTex,vUv+uPx*vec2(-2,0)).rgb+texture(uTex,vUv+uPx*vec2(0,2)).rgb+texture(uTex,vUv+uPx*vec2(0,-2)).rgb;s/=12.;
 if(uThr>0.){float l=max(s.r,max(s.g,s.b));s*=smoothstep(uThr,uThr+.9,l);s=min(s,vec3(12.));}o=vec4(s,1.);}`,
];
SH.up = [
  FULL,
  `in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uMul;
void main(){vec3 s=texture(uTex,vUv).rgb*4.;for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 d=vec2(cos(a),sin(a));s+=texture(uTex,vUv+uPx*d*1.4).rgb*2.;s+=texture(uTex,vUv+uPx*vec2(d.x-d.y,d.x+d.y)).rgb;}o=vec4(s/16.*uMul,1.);}`,
];
// a page of writing (words.js): red = stroke, green = when it is written, blue = the wet rim
SH.page = [
  `uniform vec4 uRect;uniform vec4 uCamP;uniform vec2 uRes;out vec2 vQ;
 void main(){vec2 q=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1))[gl_VertexID];vQ=q;vec2 w=uRect.xy+q*uRect.zw;vec2 p=(w-uCamP.xy)*uCamP.z;float c=cos(uCamP.w),s=sin(uCamP.w);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);gl_Position=vec4(p/uRes,0,1);}`,
  `in vec2 vQ;out vec4 o;uniform sampler2D uTex;uniform vec4 uRect,uMist;uniform float uRev,uAlpha,uSeed;uniform vec3 uCol;${NOISE}
void main(){vec2 p=vQ*uRect.zw*.022+uSeed;if(uMist.a>.001){vec2 e=(vQ-.5)*2.;e*=1.+(fbm(p*.35)-.5)*.7;float m=smoothstep(1.,.15,length(e))*uMist.a*uRev*uAlpha*(.75+.5*fbm(p*.6+3.));o=vec4(uMist.rgb*m,m);return;}float n=fbm(p*1.5),f=vn(p*6.)*.6+vn(p*13.)*.4;vec3 s=texture(uTex,vQ+(f-.5)*2.4/uRect.zw).rgb;
 float k=clamp((uRev*1.14-s.g)/.14,0.,1.);float wet=smoothstep(mix(.95,.3,k),mix(1.05,.62,k),s.b+(n-.5)*.4);
 float body=s.r*mix(.72,1.,smoothstep(.32,.62,vn(p*vec2(17.,3.5))+s.b*.25));float a=mix(wet*smoothstep(0.,.25,k),body,smoothstep(.35,1.,k))*smoothstep(0.,.12,k);
 a=max(a,s.b*.17*smoothstep(.2,1.,k)*(.6+n));o=vec4(uCol*a*uAlpha,a*uAlpha);}`,
];
SH.post = [
  FULL,
  `in vec2 vUv;out vec4 o;uniform sampler2D uTex,uBloom;uniform vec2 uFinish;uniform float uT,uInk,uFlash,uAb,uAsp,uSat,uExp,uVig,uHurt,uFade,uDark;uniform vec3 uFlashC,uLift,uGain;uniform vec2 uFocus;uniform vec3 uHull[10];uniform int uHullN;uniform float uHullA,uPaper,uWaterline;${VIEW}${NOISE}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 uv=vUv;vec2 d=uv-uFocus;vec4 s;
 if(uAb>.001){vec2 k=d*uAb;s=texture(uTex,uv);vec3 m=vec3(0.);float w=0.;for(int i=0;i<7;i++){float t=float(i)/6.;vec3 c=texture(uTex,uv-k*t*.09).rgb;vec3 f=vec3(smoothstep(.9,.0,t),1.-abs(t-.5)*1.4,smoothstep(.1,1.,t))+.12;m+=c*f;}s.rgb=mix(s.rgb,m/vec3(4.0,4.1,4.0),.85);}
 else s=texture(uTex,uv);
 // Narrow the veil on painted surfaces. Keep bright effects and water luminous.
 float pigment=clamp(s.a,0.,1.)*(1.-smoothstep(1.,1.9,max(max(s.r,s.g),s.b)));
 vec3 c=s.rgb+texture(uBloom,uv).rgb*mix(.55,uFinish.x,pigment);
 // the hull: the piece of the world three seams have cut out
 float inside=0.,hd=1e5;vec2 wp=unproject(uv*2.-1.);if(uHullN>2){for(int i=0;i<uHullN;i++)hd=min(hd,dot(wp,uHull[i].xy)-uHull[i].z);hd+=(fbm(wp*.03+uT)-.5)*22.;inside=smoothstep(-1.5,1.5,hd);}
 float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,uSat);
 if(uInk<.999&&uHullN>2){float e=smoothstep(14.,0.,abs(hd));vec3 v=mix(c*vec3(.35,.5,.62)+vec3(.0,.05,.08),c,.35);c=mix(c,v,inside*uHullA*.75);c+=vec3(.55,.95,1.1)*e*uHullA*.5;}
 c*=uExp*uGain;c+=uLift*.02;c=aces(c);c=pow(c,vec3(1./2.2));
 if(uInk>.001||uPaper>.001){
  float fib=fbm(uv*vec2(uAsp,1.)*vec2(90.,220.))*.5+fbm(uv*vec2(uAsp,1.)*14.)*.5;vec3 paper=vec3(.945,.915,.85)*(.92+.13*fib);
  float l=pow(clamp(g*uExp,0.,1.),.6);float wash=smoothstep(.75,.05,l+(fbm(wp*.012)-.5)*.3);
  // Grain belongs at the boundary of a silhouette, not across a
  // translucent wing. A reflection below the waterline is a soft wash.
  float edge=smoothstep(.035,.22,fwidth(s.a));
  float m=wp.y<uWaterline ? smoothstep(.15,.85,s.a)
    : smoothstep(.25,.75,s.a+(vn(uv*vec2(uAsp,1.)*260.)-.5)*.25*edge);
  vec3 ink=mix(paper,vec3(.30,.31,.34),wash*.42);ink=mix(ink,vec3(.045,.04,.05),m);
  vec2 cp=wp/42.,ci=floor(cp),r2=fract(sin(vec2(dot(ci,vec2(127.1,311.7)),dot(ci,vec2(269.5,183.3))))*43758.5453);float st=smoothstep(.02+.07*r2.x*r2.y,0.,length(fract(cp)-.15-.7*r2))*step(.35,r2.y);
  vec3 night=vec3(.03,.035,.06)+vec3(.7,.85,1.)*st*(.55+.45*sin(uT*9.+r2.x*40.))+vec3(.05,.09,.14)*fbm(wp*.006+uT*.1);night=mix(night,vec3(.95,.93,.88),m);
  ink=mix(ink,night,inside);float r=length((uv-uFocus)*vec2(uAsp,1.));float nw=(fbm(uv*7.)-.5)*.5;float wipe=smoothstep(-.12,.12,uInk*2.4-r-nw),white=smoothstep(-.1,.1,r+nw*.8-(1.-uPaper)*2.1+.34)*step(.001,uPaper);
  ink=mix(ink,paper,(1.-m)*smoothstep(.55,1.,uPaper)*.8);c=mix(c,ink,max(wipe*step(.001,uInk),white));}
 c=mix(c,uFlashC,uFlash);
 vec2 q=(uv-.5)*vec2(1.,.9);float vg=smoothstep(.35,.85,length(q));c*=1.-vg*uVig*(1.-max(uInk,uPaper)*.75);c=mix(c,vec3(.55,.02,.03),vg*uHurt);
 c*=1.-uDark;c+=(h21(uv*vec2(1920.,1080.)+fract(uT)*61.)-.5)*uFinish.y;c=mix(c,vec3(0.),uFade);o=vec4(c,1.);}`,
];
// The sheath is laid over the finished paper, with the same brush plate as
// the swings. Leave the mask, grip and brass fitting clear of passing marks.
SH.over = [
  `layout(location=0)in vec4 aP;layout(location=1)in vec2 aU;layout(location=2)in vec4 aC;layout(location=3)in vec2 aM;
  ${VIEW}
  out vec2 vN,vU,vW;out vec4 vC;out float vE;
  void main(){vN=aP.zw;vW=aP.xy;vU=aU;vC=aC;vE=aM.y;gl_Position=vec4(project(aP.xy),0,1);}`,
  `in vec2 vN,vU,vW;in vec4 vC;in float vE;
  out vec4 o;uniform sampler2D uBristles;uniform vec4 uGuard;${NOISE}
  void main(){
    float u=clamp(vU.x,0.,1.), v=vU.y;
    if (vE>1.5) {
      float sliver=smoothstep(0.,.53,u)*(1.-smoothstep(.53,1.,u));
      float k=sliver*(1.-smoothstep(.0,.72,abs(v)))*vC.a;
      o=vec4(vC.rgb*k,k);return;
    }
    float red=step(.5,vE);
    float grain=vn(vec2(u*vN.y*.032+vN.x,v*11.+vN.x));
    float tide=sin(u*11.2+vN.x*.91)*.054;
    float bend=(grain-.5)*.08+tide;
    float p=mix(222.-96.*u,748.-102.*u,red)-(v+bend)*156.;
    vec4 src=texture(uBristles,vec2(.029+.951*u,1.-p/887.));
    float bound=smoothstep(3.,22.,min(p-mix(41.,590.,red),mix(324.,882.,red)-p));
    float streak=src.a*bound;
    float value=dot(src.rgb,vec3(.39,.53,.08))/max(src.a,.035);
    float d=abs(v+tide*.5);
    float ink=smoothstep(0.,.17,u)*(1.-smoothstep(.54,1.,u));
    float w=(.09+.16*grain)*ink;
    float core=1.-smoothstep(w*.18,w+.04,d);
    float mask=smoothstep(0.,.055,u)*(1.-smoothstep(.85,1.,u))*(1.-smoothstep(.86,1.,abs(v)));
    float guard=min(length((vW-uGuard.xy)*vec2(.76,.94)),length(vW-uGuard.zw));
    float clear=smoothstep(17.,58.,guard);
    vec3 shade=mix(vec3(.027,.134,.154),vec3(.145,.016,.014),red);
    float inked=clamp(.24+.41*value+.45*core+.25*grain,0.,1.);
    vec3 c=mix(shade,vC.rgb,inked);
    vec3 foil=mix(vec3(1.,.995,.914),vec3(.96,.225,.067),red);
    c=mix(c,foil,(1.-smoothstep(.01,.145,d))*ink*grain);
    float a=max(streak,core*ink*(.5+.45*grain))*vC.a*mask*mix(.05,1.,clear);
    o=vec4(c*a,a);
  }`,
];
export { VIEW, NOISE };
