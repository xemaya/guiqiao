// A small stage for scenes that are played, not filmed: large painted pictures hung in real depth, a camera that can walk between them,
// cloth and hair that move along drawn lines, snow, sparks and light. One picture of each figure, moved; never a second one that looks different.
import { program, target, texture } from '../gl.js';
import { SH } from '../shaders.js';
import { clamp, lerp } from '../util.js';

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
`;
const FULL = `out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0,1);}`;

// The wave of light: everything nearer to the lamp than uWave.w is lit, a bright front runs along its edge.
const WAVE = `uniform vec4 uWave;uniform float uFront;
vec2 wave(vec3 P){float d=length(P-uWave.xyz)-uWave.w+(vn(P.xz*.35)+vn(P.zy*.5)-1.)*1.6;return vec2(smoothstep(.6,-1.4,d),exp(-d*d*uFront));}`;

// One picture in one-point perspective is unfolded into a street: floor, two walls, far end. The camera can then really walk in it.
const ROOM = [
  FULL,
  `in vec2 vUv;out vec4 o;uniform sampler2D uLit,uDark;uniform vec3 uEye;uniform mat3 uRot;uniform vec2 uLens;uniform vec4 uPic;uniform vec4 uBox;uniform float uT,uGlow,uDim,uFogA,uSpark,uShift;uniform vec3 uFogC,uFrontC,uDarkC;${NOISE}${WAVE}
void main(){vec2 n=vUv*2.-1.;vec3 d=uRot*vec3(n*uLens,-1.);float t=1e5;int k=3;
 if(d.y<0.){float q=(-uBox.x-uEye.y)/d.y;if(q<t){t=q;k=0;}}
 if(d.x<0.){float q=(-uBox.y-uEye.x)/d.x;if(q<t){t=q;k=1;}}else{float q=(uBox.y-uEye.x)/max(d.x,1e-5);if(q<t){t=q;k=2;}}
 float qz=(-uBox.z-uEye.z)/min(d.z,-1e-4);if(qz<t){t=qz;k=3;}
 vec3 P=uEye+d*t;float z=max(-P.z,.02);vec2 s=P.xy/z/uPic.xy+uPic.zw;
 if(k==0){float r=vn(vec2(P.x*3.,P.z*1.2-uT*.25))-.5,r2=vn(vec2(P.x*9.,P.z*3.+uT*.4))-.5;s.x+=(r*.006+r2*.003)*uSpark;s.y+=r2*.004*uSpark;}
 vec2 uv=s*.5+.5;vec2 e=vec2(smoothstep(-.12,.02,uv.x)*smoothstep(1.12,.98,uv.x),1.);uv=1.-abs(1.-abs(uv));
 vec3 l=texture(uLit,uv).rgb,b=texture(uDark,uv).rgb*uDarkC;float m=max(l.r,max(l.g,l.b));
 vec2 cell=floor(vec2(P.z*1.7,P.y*2.3+P.x));float tw=.86+.14*sin(uT*(5.+4.*h21(cell))+h21(cell+7.)*40.);
 float hot=smoothstep(.28,.85,l.r)*smoothstep(.02,.35,l.r-l.b);vec3 L=l*(1.+uGlow*hot*tw*(k==0?.5:1.)*vec3(1.25,.8,.55));
 vec2 w=wave(P+vec3(0.,0.,uShift));w.y*=smoothstep(.03,.09,m);vec3 c=mix(b,L,w.x)+(L*.8+uFrontC*m*.45)*w.y;
 if(k==0){vec3 g=texture(uDark,uv).rgb;float gl=dot(g,vec3(.3,.59,.11)),ice=1.-smoothstep(.10,.34,gl);
  vec3 base=mix(g*uDarkC,g*vec3(1.75,1.05,.72),w.x)+g*uFrontC*.5*w.y;vec3 R=vec3(0.);
  float a=(vn(vec2(P.x*2.2,P.z*.9-uT*.15))-.5)*.05+(vn(vec2(P.x*7.,P.z*2.6+uT*.2))-.5)*.022;
  for(int i=0;i<7;i++){vec3 q=normalize(vec3(d.x+a*(.4+.1*float(i)),-d.y*(.82+.07*float(i))+a*.3,d.z));
   float tt=(-uBox.z-P.z)/min(q.z,-1e-4);if(q.x<0.){tt=min(tt,(-uBox.y-P.x)/q.x);}else{tt=min(tt,(uBox.y-P.x)/max(q.x,1e-5));}
   vec3 H=P+q*tt;vec2 h=(H.xy/max(-H.z,.02)/uPic.xy+uPic.zw)*.5+.5;float in_=smoothstep(-.02,.1,h.x)*smoothstep(1.02,.9,h.x)*smoothstep(1.02,.8,h.y);h=clamp(h,.003,.997);
   vec3 hl=textureLod(uLit,h,2.6).rgb,hd=textureLod(uDark,h,2.6).rgb*uDarkC;float hh=smoothstep(.28,.85,hl.r)*smoothstep(.02,.35,hl.r-hl.b);
   vec2 hw=wave(H+vec3(0.,0.,uShift));R+=(mix(hd,hl*(1.+uGlow*hh*vec3(1.,.6,.4)),hw.x)+uFrontC*hh*.3*hw.y)*in_;}
  R/=7.;float fr=.34+.5*pow(1.-clamp(-d.y/length(d),0.,1.),3.);c=base+R*ice*fr*1.15+R*(1.-ice)*.12;}
 float f=1.-exp(-min(t,40.)*uFogA);c=mix(c,uFogC,f);o=vec4(c*uDim*e.x*e.y,1.);}`,
];

// A painted picture on a grid that bends.
const CARD = [
  `layout(location=0)in vec2 aP;layout(location=1)in vec2 aU;layout(location=2)in float aZ;uniform mat4 uVP,uM;out vec2 vU;out vec3 vW;void main(){vec4 w=uM*vec4(aP,aZ,1.);vW=w.xyz;vU=aU;gl_Position=uVP*w;}`,
  `in vec2 vU;in vec3 vW;out vec4 o;uniform sampler2D uTex,uAlt,uSay;uniform vec4 uLips;uniform float uTalk;uniform vec3 uTint,uFogC,uRimC,uLampC;uniform vec4 uLamp,uEyes,uEyeR;uniform vec2 uRimD;uniform float uFog,uAlpha,uBias,uT,uLid,uGlow,uEat,uFade,uAltK,uRound;uniform vec4 uBorn;${NOISE}${WAVE}
// Follow the arc of each lid independently. The travelling lash comes
// from the closed drawing. The iris remains fixed behind it.
vec4 blink(vec4 base,vec4 eye){
 if(eye.z<=0.)return base;
 vec2 q=(vU-eye.xy)/eye.zw;
 q.y-=q.x*.31;
 float m=1.-smoothstep(.76,1.02,length(q));
 float open=1.-uLid;
 float lower=-.36+.23*q.x*q.x;
 float shift=open*.87*(1.-.46*q.x*q.x);
 vec2 uv=vU-vec2(0.,shift*eye.w);
 float cover=smoothstep(lower+shift-.17,lower+shift-.05,q.y);
 float k=mix(cover,1.,smoothstep(.72,1.,uLid))*smoothstep(0.,.14,uLid);
 return mix(base,texture(uAlt,uv,uBias),m*k);
}
void main(){vec4 c=texture(uTex,vU,uBias);
 if(uAltK>.001){vec4 b=texture(uAlt,vU,uBias);c=mix(c,b,uAltK);}
 if(uLid>.001)c=blink(blink(c,uEyes),uEyeR);
 if(uTalk>.001){
  vec2 q=(vU-uLips.xy)/uLips.zw;
  float mask=1.-smoothstep(.7,1.,length(q));
  // Keep the upper lip in place and lift the lower lip as the jaw closes.
  // Only one set of teeth should be visible between spoken syllables.
  float jaw=1.-smoothstep(-.013,.011,vU.y-uLips.y-.21*(vU.x-uLips.x));
  vec2 uv=vU-vec2(0.,.019*(1.-uTalk)*jaw*mask);
  c=mix(c,texture(uSay,uv,uBias),mask*smoothstep(.02,.19,uTalk));
 }
 if(c.a<.003)discard;vec3 em=vec3(0.);
 if(uBorn.w>0.){vec2 q=(vU-uBorn.xy)*vec2(uBorn.w,1.);float g=uBorn.z-length(q)-(fbm(vU*vec2(11.,14.)+vec2(0.,-uT*.5))-.5)*.34;if(g<0.)discard;em=vec3(5.,2.5,.8)*exp(-g*g*900.)+vec3(1.5,.62,.16)*exp(-g*14.);}
 vec3 p=c.rgb/c.a;float a=c.a,l=dot(p,vec3(.3,.59,.11));
 vec2 px=1./vec2(textureSize(uTex,0));float r=a-texture(uTex,vU+uRimD*px*7.,uBias+1.).a;float r2=a-texture(uTex,vU+uRimD*px*20.,uBias+2.).a;
 float d=length(vW-uLamp.xyz)/uLamp.w;vec2 w=wave(vW);
 float sh=1.,li=1.;if(uRound>.001){vec2 e=vec2(.016,.012);float b=uBias+4.2;vec2 g=vec2(texture(uTex,vU+vec2(e.x,0.),b).a-texture(uTex,vU-vec2(e.x,0.),b).a,texture(uTex,vU+vec2(0.,e.y),b).a-texture(uTex,vU-vec2(0.,e.y),b).a);
  vec3 y=vec3(.3,.59,.11);b=uBias+2.6;vec2 f=vec2(dot(texture(uTex,vU+vec2(e.x*.4,0.),b).rgb-texture(uTex,vU-vec2(e.x*.4,0.),b).rgb,y),dot(texture(uTex,vU+vec2(0.,e.y*.4),b).rgb-texture(uTex,vU-vec2(0.,e.y*.4),b).rgb,y));
  vec3 N=normalize(vec3(-g*2.6-f*1.8,.75)),D=normalize(uLamp.xyz+vec3(0.,0.,.3*uLamp.w)-vW);li=mix(1.,pow(clamp(dot(N,D)*.62+.38,0.,1.),1.6)*2.1,uRound);sh=mix(1.,.62+.38*clamp(N.z*1.15+N.y*.25,0.,1.),uRound);}
 vec3 k=uTint*sh+uLampC*li/(1.+d*d*4.);vec3 col=p*k+uRimC*clamp(r*.8+r2*.5,0.,1.)*(.25+l)+p*vec3(1.,.62,.26)*w.y*1.5;
 col+=p*uGlow*smoothstep(.45,.95,l);
 if(uEat>.001){float n=fbm(vU*vec2(9.,6.))+vn(vU*70.)*.18;float g=uEat*1.35-n;if(g>0.)discard;col+=vec3(2.6,1.3,.35)*smoothstep(-.09,0.,g);}
 col+=em;col=mix(col,uFogC,uFog);a*=uAlpha*(uFade>0.?smoothstep(0.,uFade,vU.y):1.);o=vec4(col*a,a);}`,
];

// Snow, sparks, halos: a soft streak each.
const DUST = [
  `layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;out vec2 vQ;out vec4 vC;void main(){vQ=aP.zw;vC=aC;gl_Position=vec4(aP.xy,0.,1.);}`,
  `in vec2 vQ;in vec4 vC;out vec4 o;void main(){float d=length(vQ);float a=exp(-d*d*3.6)*smoothstep(1.,.65,d);o=vec4(vC.rgb*a,vC.a*a);}`,
];

// A snowstorm: a box of flakes that travels with the eye. Where each of them is follows from its number and the time, so the card works it out alone.
const SNOW = [
  `uniform mat4 uView;uniform vec2 uLens;uniform vec3 uEye,uBox,uWind,uCold;uniform vec4 uLamp;uniform float uT,uSeed,uSize,uAsp,uPx;out vec2 vQ;out vec4 vC;
float hh(uint n){n=(n^61u)^(n>>16);n*=9u;n^=n>>4;n*=0x27d4eb2du;n^=n>>15;return float(n&0xffffffu)/16777216.;}
float wr(float p,float L,float o){return o+mod(p-o,L)-L*.5;}
void main(){uint i=uint(gl_VertexID/6);int c=gl_VertexID%6;uint k=i*4u+uint(uSeed)*7919u;float a=hh(k),b=hh(k+1u),d=hh(k+2u),e=hh(k+3u),v=.7+.6*e;
 vec3 P=vec3(wr(a*uBox.x+uWind.x*v*uT+sin(uT*1.7+a*40.)*.4,uBox.x,uEye.x),wr(b*uBox.y+uWind.y*v*uT+sin(uT*2.1+b*40.)*.3,uBox.y,uEye.y),uEye.z-.3-mod(d*uBox.z-uWind.z*v*uT,uBox.z));
 float near=uEye.z-P.z,fade=smoothstep(.3,1.2,near)*(1.-smoothstep(uBox.z*.6,uBox.z,near)),r=uSize*(.45+.8*e)*(1.+1.1/near);
 vec3 col=uCold;if(uLamp.w>0.){vec3 q=P-uLamp.xyz;col+=vec3(1.6,.85,.32)*uLamp.w/(.25+dot(q,q));}
 vec3 p=(uView*vec4(P,1.)).xyz,p2=(uView*vec4(P+uWind*v*.022,1.)).xyz;float z=-p.z;vec2 s=p.xy/(z*uLens),u=vec2(1.,0.);float ay=r/(z*uLens.y),lg=ay;
 if(-p2.z>.1){vec2 g=(p2.xy/(-p2.z*uLens)-s)*vec2(uAsp,1.);float l=length(g);if(l>1e-5){u=g/l;lg=ay+l*.5;}}
 vec2 w=vec2(c==0||c==3||c==5?-1.:1.,c<2||c==3?-1.:1.);float thin=max(ay,uPx),k2=fade*.8*min(1.,ay/uPx);
 vec2 X=u*lg*w.x+vec2(-u.y,u.x)*thin*w.y;vQ=w;vC=vec4(col,.55)*k2;gl_Position=z<.12||k2<.002?vec4(2.,2.,0.,1.):vec4(s+X/vec2(uAsp,1.),0.,1.);}`,
  DUST[1],
];

// A board of the bridge of light: lacquered wood, gold at the edges, still glowing when it has just been laid.
const BOARD = [
  `layout(location=0)in vec2 aP;layout(location=1)in vec2 aU;uniform mat4 uVP,uM;out vec2 vU;out vec3 vW;void main(){vec4 w=uM*vec4(aP,0.,1.);vW=w.xyz;vU=aU;gl_Position=uVP*w;}`,
  `in vec2 vU;in vec3 vW;out vec4 o;uniform sampler2D uTex;uniform float uHeat,uAlpha,uSeed,uT;uniform vec3 uTint;
void main(){vec3 c=texture(uTex,vec2(vU.x,uSeed+vU.y*.185)).rgb*uTint;vec2 q=min(vU,1.-vU);float e=max(smoothstep(.02,.0,q.x),smoothstep(.10,.0,q.y));
 vec3 g=vec3(2.4,1.25,.38);c+=g*e*(.12+uHeat*.9)+g*uHeat*uHeat*.7;o=vec4(c*uAlpha,uAlpha);}`,
];

// a frame of a take: colour on the left, cover on the right, first line on top -> one picture with holes, as every other picture is kept
const UNPACK = [
  FULL,
  `out vec4 o;uniform sampler2D uTex;uniform vec2 uWH;void main(){ivec2 p=ivec2(gl_FragCoord.x,uWH.y-gl_FragCoord.y);float a=clamp((texelFetch(uTex,p+ivec2(uWH.x,0),0).g-.03)/.94,0.,1.);vec3 c=texelFetch(uTex,p,0).rgb*a;
 o=vec4(mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)),a);}`,
];

const LAST = [
  FULL,
  `in vec2 vUv;out vec4 o;uniform sampler2D uTex,uBloom,uHold;uniform float uT,uAsp,uExp,uVig,uFade,uFlash,uCut,uSlide,uBloomK,uSat;uniform vec3 uFlashC,uLift;uniform vec4 uSeam;uniform vec2 uFit;${NOISE}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 live(vec2 uv){uv=(uv-.5)*uFit+.5;if(uv!=clamp(uv,0.,1.))return vec3(0.);vec3 c=texture(uTex,uv).rgb+texture(uBloom,uv).rgb*uBloomK;c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,uSat);c=aces(c*uExp+uLift*.02);c=pow(c,vec3(1./2.2));
 vec2 q=(uv-.5)*vec2(1.,.9);c*=1.-smoothstep(.35,.85,length(q))*uVig;float fl=clamp(uFlash*(1.+1.1*(1.-uFlash)*(1.-length(q)*1.7)),0.,1.);c=1.-(1.-min(c*(1.+fl*2.2),1.))*(1.-fl*fl*uFlashC*vec3(1.,mix(.72,1.,fl),mix(.4,1.,fl*fl)));return c*(1.-uFade);}
void main(){vec2 uv=vUv;vec3 c=live(uv);
 if(uCut>.001){vec2 p=(uv-.5)*vec2(uAsp,1.);vec2 n=uSeam.xy,t=vec2(n.y,-n.x);float s=dot(p,n)-uSeam.z;float side=s>0.?1.:-1.;
  vec2 q=p-n*side*uSlide-t*side*uSlide*.35;float s2=dot(q,n)-uSeam.z;vec2 hv=q/vec2(uAsp,1.)+.5;bool in1=s2*side>0.;hv=1.-abs(1.-abs(hv));
  float along=dot(p,t);float run=smoothstep(0.,.02,uCut*2.6-1.3-along);
  if(in1){c=texture(uHold,hv).rgb;float e=abs(s2);float rag=(vn(vec2(along*60.,3.))-.5)*.004;c=mix(c,vec3(.03,.03,.04),smoothstep(.007,.002,e+rag)*run*step(.0015,uSlide));}
  float g=abs(s);c+=vec3(.9,.97,1.)*run*(smoothstep(.0035,.0,g)*1.4+exp(-g*70.)*.4)*(1.-smoothstep(0.,.05,uSlide));}
 c+=(h21(uv*vec2(1920.,1080.)+fract(uT)*61.)-.5)*.02;o=vec4(c,1.);}`,
];

// ---- small matrices (columns first)
const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const turn = (yaw, pitch, roll) => {
  const a = Math.cos(yaw),
    b = Math.sin(yaw),
    c = Math.cos(pitch),
    d = Math.sin(pitch),
    e = Math.cos(roll),
    f = Math.sin(roll);
  // Ry * Rx * Rz, columns
  return [a * e + b * d * f, c * f, -b * e + a * d * f, -a * f + b * d * e, c * e, b * f + a * d * e, b * c, -d, a * c];
};
export const place = (x, y, z, { yaw = 0, pitch = 0, roll = 0, s = 1 } = {}) => {
  const r = turn(yaw, pitch, roll);
  return new Float32Array([
    r[0] * s, r[1] * s, r[2] * s, 0, r[3] * s, r[4] * s, r[5] * s, 0, r[6] * s, r[7] * s, r[8] * s, 0, x, y, z, 1,
  ]);
};
export const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// ---- a figure: one picture and the lines along which its cloth and hair hang
// strands: { path: [[x, y], …] from root to tip in parts of the picture (y down), wide, amp, speed, len, late }
// joints:  { at: [x, y], reach: [rx, ry], turn(t) } a soft hinge: head on neck, lamp on its ring
export class Figure {
  constructor(st, name, { h = 1.7, foot = [0.5, 1], strands = [], joints = [], nx = 40, ny = 54, deep = null } = {}) {
    const im = st.tex[name],
      asp = im.w / im.h;
    Object.assign(this, { st, name, h, w: h * asp, foot, strands, joints, nx, ny });
    const n = (nx + 1) * (ny + 1);
    this.rest = new Float32Array(n * 2);
    this.uv = new Float32Array(n * 2);
    this.pos = new Float32Array(n * 2);
    this.pull = strands.map(() => new Float32Array(n * 4)); // weight, way along, normal x, normal y
    for (let j = 0, i = 0; j <= ny; j++)
      for (let k = 0; k <= nx; k++, i++) {
        const u = k / nx,
          v = j / ny; // v down
        this.uv[i * 2] = u;
        this.uv[i * 2 + 1] = 1 - v;
        this.rest[i * 2] = (u - foot[0]) * this.w;
        this.rest[i * 2 + 1] = (foot[1] - v) * h;
        strands.forEach((s, q) => {
          let best = 1e9,
            at = 0,
            nrm = [0, 1],
            run = 0,
            total = 0;
          for (let a = 1; a < s.path.length; a++)
            total += Math.hypot((s.path[a][0] - s.path[a - 1][0]) * asp, s.path[a][1] - s.path[a - 1][1]);
          for (let a = 1; a < s.path.length; a++) {
            const [x0, y0] = s.path[a - 1],
              [x1, y1] = s.path[a],
              dx = (x1 - x0) * asp,
              dy = y1 - y0,
              L = Math.hypot(dx, dy),
              px = (u - x0) * asp,
              py = v - y0;
            let m = (px * dx + py * dy) / (L * L);
            m = a === s.path.length - 1 ? Math.max(0, m) : clamp(m);
            if (a === 1) m = Math.min(1, m);
            const d = Math.hypot(px - dx * m, py - dy * m);
            if (d < best) {
              best = d;
              at = (run + L * m) / total;
              nrm = [-dy / L, dx / L];
            }
            run += L;
          }
          const wide = s.wide * (1 + (s.fan || 0) * Math.min(at, 1)),
            g = clamp(1.25 - best / wide);
          this.pull[q].set([g * g * (3 - 2 * g), Math.min(at, 1.25), nrm[0], -nrm[1]], i * 4);
        });
      }
    const ix = [];
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nx; k++) {
        const a = j * (nx + 1) + k,
          b = a + nx + 1;
        ix.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const gl = st.gl;
    this.count = ix.length;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bufferData(gl.ARRAY_BUFFER, this.pos.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ub = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ub);
    gl.bufferData(gl.ARRAY_BUFFER, this.uv, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    this.deep = deep;
    if (deep) {
      // how far this part of her is from the plane of the picture: what is near grows when she comes near
      const z = new Float32Array(n);
      for (let i = 0; i < n; i++) z[i] = deep(this.uv[i * 2], 1 - this.uv[i * 2 + 1]);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, z, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
    }
    const eb = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  // where a point of the picture (parts, y down) is now, in the figure's own units
  spot(u, v) {
    // Interpolate on the same triangle as the GPU, including at the edges.
    const x = clamp(u) * this.nx, y = clamp(v) * this.ny;
    const k = Math.min(Math.floor(x), this.nx - 1), j = Math.min(Math.floor(y), this.ny - 1);
    const a = j * (this.nx + 1) + k, b = a + this.nx + 1;
    const dx = x - k, dy = y - j, q = dx + dy - 1;
    const sample = (n) => {
      const at = (i) => this.pos[2 * i + n];
      return q <= 0
        ? at(a) * -q + at(a + 1) * dx + at(b) * dy
        : at(b + 1) * q + at(a + 1) * (1 - dy) + at(b) * (1 - dx);
    };
    return [sample(0), sample(1)];
  }

  // the same point in the world, when the figure is put down with the matrix m
  world(m, u, v) {
    const [x, y] = this.spot(u, v),
      z = this.deep ? this.deep(u, v) : 0;
    return [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
  }

  bend(t, wind = 1) {
    const { pos, rest, strands, pull, joints, h } = this;
    pos.set(rest);
    const gust = 0.75 + 0.25 * Math.sin(t * 0.9) + 0.2 * Math.sin(t * 2.3 + 1);
    strands.forEach((s, q) => {
      const P = pull[q],
        A = s.amp * h * wind,
        w = s.speed || 3.2,
        L = s.len || 5.5,
        f = s.late || q * 1.7;
      for (let i = 0; i < pos.length / 2; i++) {
        const g = P[i * 4];
        if (g < 0.004) continue;
        const a = P[i * 4 + 1],
          e = a * Math.sqrt(a),
          y =
            (Math.sin(a * L - t * w + f) * 0.62 + Math.sin(a * L * 1.9 - t * w * 1.63 + f * 2.1) * 0.24) * gust +
            Math.sin(t * 0.7 + f) * 0.35;
        pos[i * 2] += P[i * 4 + 2] * y * A * e * g;
        pos[i * 2 + 1] += P[i * 4 + 3] * y * A * e * g;
      }
    });
    for (const J of joints) {
      const a = J.turn ? J.turn(t) : 0,
        cx = (J.at[0] - this.foot[0]) * this.w,
        cy = (this.foot[1] - J.at[1]) * h,
        ox = ((J.mid ? J.mid[0] : J.at[0]) - this.foot[0]) * this.w,
        oy = (this.foot[1] - (J.mid ? J.mid[1] : J.at[1])) * h,
        mv = J.move ? J.move(t) : [0, 0];
      for (let i = 0; i < pos.length / 2; i++) {
        const d = Math.hypot((rest[i * 2] - ox) / (J.reach[0] * h), (rest[i * 2 + 1] - oy) / (J.reach[1] * h));
        if (d > 1.25) continue;
        const g0 = clamp((1.25 - d) / (J.soft || 0.45)),
          g = g0 * g0 * (3 - 2 * g0),
          c = Math.cos(a * g),
          s = Math.sin(a * g),
          x = pos[i * 2] - cx,
          y = pos[i * 2 + 1] - cy;
        pos[i * 2] = cx + x * c - y * s + mv[0] * g * h;
        pos[i * 2 + 1] = cy + x * s + y * c + mv[1] * g * h;
      }
    }
    return this;
  }

  draw(m, o = {}) {
    const gl = this.st.gl;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pos);
    this.st.card(this.name, m, o);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
  }
}

// ---- a drawn take: one figure that really moves, loose from its ground (tools/take.py). The file is H.264, colour on the left and cover on the right.
// A frame has a number that goes on counting through the loops; only the few that come next are kept open.
const AHEAD = 4;
export class Take {
  constructor(st, name) {
    Object.assign(this, { st, name, open: new Map(), due: [], at: -1, goal: 0, fed: -1 });
  }

  async load(src) {
    return this.read(await (await fetch(src)).arrayBuffer());
  }

  async read(b) {
    const n = new DataView(b).getUint32(0, true),
      head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
    Object.assign(this, head); // fps, w, h, codec, first, keys[], size[], lamp[]
    let at = 4 + n;
    this.parts = head.size.map((z) => new Uint8Array(b, (at += z) - z, z));
    this.n = this.parts.length;
    this.how = {
      codec: head.codec,
      codedWidth: head.w * 2,
      codedHeight: head.h,
      description: Uint8Array.from(atob(head.first), (c) => c.charCodeAt(0)),
      optimizeForLatency: true,
    };
    if (!globalThis.VideoDecoder || !(await VideoDecoder.isConfigSupported(this.how)).supported) throw new Error('cannot decode ' + name);
    this.dec = new VideoDecoder({ output: (f) => this.came(f), error: (e) => (this.bad = e || new Error('decoder')) });
    this.dec.configure(this.how);
    this.tex = this.st.tex[this.name] = this.st.sheet(this.w, this.h);
    this.seek(0);
    await this.settle();
    this.show();
    return this;
  }

  // A shot can light the scenery from the same point that will be drawn.
  // A slow decoder may be showing the last frame instead of the requested one.
  position(s, x, y, z, { h = 1.7, foot = [0.5, 1], loop = false, roll = 0, lampOffset = [0, 0] } = {}) {
    this.warm(s, loop);
    this.show();
    const i = this.at >= 0 ? this.at % this.n : this.frame(s, loop),
      w = (h * this.w) / this.h,
      m = place(x, y, z, { roll }),
      at = (u, v) => {
        const a = (u - foot[0]) * w,
          b = (foot[1] - v) * h;
        return [m[0] * a + m[4] * b + x, m[1] * a + m[5] * b + y, z];
      };
    const p = at(0.5, 1);
    const lamp = this.lamp?.[i].map((v, j) => v + lampOffset[j]);
    const light = lamp ? at(...lamp) : null;
    for (let q = 0; q < 3; q++) (m[q] *= w), (m[4 + q] *= h);
    m.set(p, 12);
    return { m, lamp, light };
  }

  draw(s, x, y, z, o) {
    return this.drawAt(this.position(s, x, y, z, o), o);
  }

  drawAt({ m, lamp, light }, { near = 1, ...o } = {}) {
    const st = this.st;
    if (light) o.lamp = [...light, near];
    if (o.born !== undefined) o.born = o.born === null || !light ? undefined : [lamp[0], 1 - lamp[1], o.born, this.w / this.h];
    st.card(this.name, m, o);
    st.gl.bindVertexArray(st.sq);
    st.gl.drawArrays(st.gl.TRIANGLES, 0, 6);
    return light;
  }

  // the number of the frame at second s; loops when asked to
  frame(s, loop) {
    const i = Math.floor(s * this.fps + 1e-4);
    return loop ? ((i % this.n) + this.n) % this.n : clamp(i, 0, this.n - 1);
  }

  // the moment s is wanted now, or soon: a shot calls this a little before it begins, so that nobody sees the frame before
  warm(s, loop = false) {
    const i = Math.max(0, Math.floor(s * this.fps + 1e-4));
    this.loop = loop;
    this.seek(loop ? i : Math.min(i, this.n - 1));
  }

  seek(i) {
    if (this.bad) return; // the last frame stays
    const first = this.due.length ? this.due[0] : this.fed + 1; // what comes out next
    this.goal = i;
    if (!(this.at === i || this.open.has(i) || (i >= first && i <= this.fed + 16))) {
      // too far from where it is: begin again at the key frame before it
      for (const f of this.open.values()) f.close();
      this.open.clear();
      this.due = [];
      this.dec.reset();
      this.dec.configure(this.how);
      const k = i % this.n;
      this.fed = i - k + this.keys.findLast((q) => q <= k) - 1;
    }
    for (const [k, f] of this.open)
      if (k < i && (this.open.has(i) || k + 1 < i)) {
        f.close();
        this.open.delete(k);
      }
    while (this.fed < i + AHEAD && (this.loop || this.fed < this.n - 1)) {
      const k = ++this.fed % this.n;
      this.due.push(this.fed);
      this.dec.decode(new EncodedVideoChunk({ type: this.keys.includes(k) ? 'key' : 'delta', timestamp: this.fed * 1000, data: this.parts[k] }));
    }
  }

  came(f) {
    const i = this.due.shift();
    if (i === undefined || i < this.goal - 1) f.close();
    else {
      this.open.get(i)?.close();
      this.open.set(i, f);
    }
    if (this.go && i >= this.goal) this.go();
  }

  // resolves when the wanted frame is here. For what is drawn slower or faster than it plays
  async settle() {
    while (this.at !== this.goal && !this.open.has(this.goal)) {
      if (this.bad) throw this.bad;
      await new Promise((r) => {
        this.go = r;
        setTimeout(r, 200);
      });
    }
  }

  show() {
    const i = this.open.has(this.goal) ? this.goal : Math.max(-1, ...[...this.open.keys()].filter((k) => k < this.goal)),
      f = this.open.get(i);
    if (!f || i === this.at) return; // not here yet: the frame before stays
    this.st.unpack(f, this.tex);
    this.at = i;
  }

  free() {
    for (const f of this.open.values()) f.close();
    this.open.clear();
    if (this.dec && this.dec.state !== 'closed') this.dec.close();
  }
}

export class Stage {
  constructor(gl) {
    this.gl = gl;
    this.tex = {};
    this.P = {
      room: program(gl, ...ROOM, 'room'),
      card: program(gl, ...CARD, 'card'),
      dust: program(gl, ...DUST, 'dust'),
      snow: program(gl, ...SNOW, 'snow'),
      unpack: program(gl, ...UNPACK, 'unpack'),
      board: program(gl, ...BOARD, 'board'),
      down: program(gl, ...SH.down, 'down'),
      up: program(gl, ...SH.up, 'up'),
      last: program(gl, ...LAST, 'last'),
    };
    this.empty = gl.createVertexArray();
    this.max = 9000;
    this.dust = new Float32Array(this.max * 6 * 8);
    this.nd = 0;
    this.dvao = gl.createVertexArray();
    this.dvb = gl.createBuffer();
    gl.bindVertexArray(this.dvao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dvb);
    gl.bufferData(gl.ARRAY_BUFFER, this.dust.byteLength, gl.STREAM_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
    }
    // a plain square, for boards and still pictures: x −.5….5, y 0…1
    this.sq = gl.createVertexArray();
    gl.bindVertexArray(this.sq);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-0.5, 0, 0, 0, 0.5, 0, 1, 0, 0.5, 1, 1, 1, -0.5, 0, 0, 0, 0.5, 1, 1, 1, -0.5, 1, 0, 1]),
      gl.STATIC_DRAW,
    );
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 16, i * 8);
    }
    gl.bindVertexArray(null);
    this.wave = [0, 0, 0, -99];
    this.front = 0.25;
  }

  async load(list) {
    await Promise.all(
      Object.entries(list).map(async ([n, src]) => {
        const im = new Image();
        await new Promise((r, no) => {
          im.onload = r;
          im.onerror = () => no(new Error('no picture ' + src));
          im.src = src;
        });
        this.tex[n] = texture(this.gl, im);
      }),
    );
  }

  // an empty picture that can be drawn into
  sheet(w, h) {
    const gl = this.gl,
      T = { tex: gl.createTexture(), fbo: gl.createFramebuffer(), w, h };
    gl.bindTexture(gl.TEXTURE_2D, T.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(w, h))), gl.SRGB8_ALPHA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return T;
  }

  unpack(frame, T) {
    const gl = this.gl;
    if (!this.reel) {
      this.reel = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.reel);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    }
    this.flush();
    const was = this.on;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.reel);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, frame);
    gl.disable(gl.BLEND);
    this.to(T);
    this.full(this.P.unpack, { uTex: this.reel, uWH: [T.w, T.h] });
    gl.bindTexture(gl.TEXTURE_2D, T.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.enable(gl.BLEND);
    if (was) this.to(was);
  }

  // the picture is W x H, in the middle of a screen of OW x OH
  size(W, H, OW = W, OH = H) {
    this.screen = [OW, OH];
    if (this.W === W && this.H === H) return;
    this.W = W;
    this.H = H;
    for (const t of [this.sc, ...(this.bl || [])]) t && t.free();
    this.sc = target(this.gl, W, H);
    this.bl = [];
    for (let i = 0, w = W >> 1, h = H >> 1; i < 7 && Math.min(w, h) > 8; i++, w >>= 1, h >>= 1)
      this.bl.push(target(this.gl, w, h));
  }

  full(P, v) {
    P.use(v);
    this.gl.bindVertexArray(this.empty);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  to(t) {
    const gl = this.gl;
    this.on = t;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.viewport(0, 0, ...(t ? [t.w, t.h] : this.screen));
  }

  // cam: { x, y, z, yaw, pitch, roll, k } k = tan of half the height of view
  begin(cam, t) {
    const gl = this.gl,
      k = cam.k,
      a = this.W / this.H;
    this.cam = cam;
    this.t = t;
    this.nd = 0;
    this.lens = [k * a, k];
    const r = (this.rot = turn(cam.yaw || 0, cam.pitch || 0, cam.roll || 0));
    const { x, y, z } = cam;
    this.view = new Float32Array([
      r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0,
      -(r[0] * x + r[1] * y + r[2] * z), -(r[3] * x + r[4] * y + r[5] * z), -(r[6] * x + r[7] * y + r[8] * z), 1,
    ]);
    const near = 0.05,
      far = 400;
    this.vp = mul(
      new Float32Array([
        1 / (k * a), 0, 0, 0, 0, 1 / k, 0, 0, 0, 0, -(far + near) / (far - near), -1, 0, 0, (-2 * far * near) / (far - near), 0,
      ]),
      this.view,
    );
    this.to(this.sc);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  room(o) {
    const { lit, dark, pic, box } = o;
    this.full(this.P.room, {
      uLit: this.tex[lit].tex,
      uDark: this.tex[dark].tex,
      uEye: [this.cam.x, this.cam.y, this.cam.z - (o.shift || 0)],
      uShift: o.shift || 0,
      uRot: this.rot,
      uLens: this.lens,
      uPic: pic,
      uBox: box,
      uT: this.t,
      uGlow: o.glow ?? 2.2,
      uDim: o.dim ?? 1,
      uSpark: o.spark ?? 1,
      uFogA: o.fog ?? 0,
      uFogC: o.fogC || [0, 0, 0],
      uDarkC: o.darkC || [1, 1, 1],
      uFrontC: [2.2, 1.1, 0.34],
      uWave: this.wave,
      uFront: this.front,
    });
  }

  card(name, m, o = {}) {
    const T = this.tex[name];
    this.P.card.use({
      uTex: T.tex,
      uAlt: (this.tex[o.alt] || T).tex,
      uAltK: o.altK || 0,
      uLid: o.lid || 0,
      uSay: (this.tex[o.say] || T).tex,
      uTalk: o.talk || 0,
      uLips: o.lips || [0, 0, 1, 1],
      uEyes: o.eyes || [0, 0, 1, 1],
      uEyeR: o.eyeR || [0, 0, 0, 0],
      uVP: this.vp,
      uM: m,
      uTint: o.tint || [1, 1, 1],
      uFog: o.fog || 0,
      uFogC: o.fogC || [0, 0, 0],
      uRimC: o.rim || [0, 0, 0],
      uRimD: o.rimD || [0, 1],
      uLamp: o.lamp || [0, 0, 0, 1],
      uLampC: o.lampC || [0, 0, 0],
      uAlpha: o.alpha ?? 1,
      uBias: (o.blur || 0) - 0.4,
      uGlow: o.glow || 0,
      uEat: o.eat || 0,
      uRound: o.round || 0,
      uBorn: o.born || [0, 0, 0, 0], // [lamp in the picture x, y (up), how far the light has run, width / height]
      uFade: o.fade || 0,
      uT: this.t,
      uWave: this.wave,
      uFront: this.front,
    });
  }

  // a still picture, foot at the middle of its lower edge
  hang(name, x, y, z, h, o = {}) {
    const T = this.tex[name],
      m = place(x, y, z, o),
      w = (h * T.w) / T.h * (o.flip ? -1 : 1);
    for (let i = 0; i < 3; i++) (m[i] *= w), (m[4 + i] *= h);
    this.card(name, m, o);
    this.gl.bindVertexArray(this.sq);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 6);
  }

  board(name, m, o) {
    this.P.board.use({ uTex: this.tex[name].tex, uVP: this.vp, uM: m, uHeat: o.heat, uAlpha: o.alpha ?? 1, uSeed: o.seed, uTint: o.tint, uT: this.t });
    this.gl.bindVertexArray(this.sq);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 6);
  }

  // where a point of the world is on the screen: [x, y (−1…1), distance]
  see(x, y, z) {
    const v = this.view,
      a = v[0] * x + v[4] * y + v[8] * z + v[12],
      b = v[1] * x + v[5] * y + v[9] * z + v[13],
      c = -(v[2] * x + v[6] * y + v[10] * z + v[14]);
    return [a / (c * this.lens[0]), b / (c * this.lens[1]), c];
  }

  // a soft dot of size r at p; with v it is drawn out along that way; cover 1 = hides what is behind, 0 = only light
  dot(x, y, z, r, col, a, cover = 0, vx = 0, vy = 0, vz = 0) {
    if (this.nd >= this.max) return;
    const p = this.see(x, y, z);
    if (p[2] < 0.12) return;
    const ay = r / (p[2] * this.lens[1]),
      asp = this.W / this.H;
    let ux = 1,
      uy = 0,
      long = ay;
    if (vx || vy || vz) {
      const q = this.see(x + vx, y + vy, z + vz),
        dx = (q[0] - p[0]) * asp,
        dy = q[1] - p[1],
        l = Math.hypot(dx, dy);
      if (q[2] > 0.1 && l > 1e-5) {
        ux = dx / l;
        uy = dy / l;
        long = ay + l * 0.5;
      }
    }
    if (Math.abs(p[0]) > 1 + long / asp || Math.abs(p[1]) > 1 + long) return;
    const D = this.dust,
      px = 1.1 / this.H,
      thin = Math.max(ay, px),
      e = a * Math.min(1, ay / px);
    let i = this.nd++ * 48;
    for (const [s, w] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const X = ux * long * s - uy * thin * w,
        Y = uy * long * s + ux * thin * w;
      D[i++] = p[0] + X / asp;
      D[i++] = p[1] + Y;
      D[i++] = s;
      D[i++] = w;
      D[i++] = col[0] * e;
      D[i++] = col[1] * e;
      D[i++] = col[2] * e;
      D[i++] = cover * e;
    }
  }

  flush() {
    if (!this.nd) return;
    const gl = this.gl;
    gl.bindVertexArray(this.dvao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dvb);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.dust, 0, this.nd * 48);
    this.P.dust.use();
    gl.drawArrays(gl.TRIANGLES, 0, this.nd * 6);
    this.nd = 0;
  }

  // n flakes carried by the wind through a box round the eye. warm = how much of the light is on them; lamp = [x, y, z, how strong]
  snow({ n = 2600, wind = [7, -2.2, 1.2], cold = 1, warm = 0, box = [26, 14, 26], size = 0.02, seed = 0, lamp = null } = {}) {
    this.flush();
    this.P.snow.use({
      uView: this.view,
      uLens: this.lens,
      uEye: [this.cam.x, this.cam.y, this.cam.z],
      uBox: box,
      uWind: wind,
      uCold: [0.42 * cold + 1.15 * warm, 0.55 * cold + 0.66 * warm, 0.86 * cold + 0.32 * warm],
      uLamp: lamp || [0, 0, 0, 0],
      uT: this.t,
      uSeed: seed,
      uSize: size,
      uAsp: this.W / this.H,
      uPx: 1.1 / this.H,
    });
    this.gl.bindVertexArray(this.empty);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, n * 6);
  }

  // keep what is on the screen now: the next scene is seen when it is cut open. It has to be called right after that picture was drawn
  keep() {
    const gl = this.gl;
    this.hold(() => gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, ...this.screen, 0));
  }

  // or any other picture; into: puts it into the texture that is bound
  hold(into) {
    const gl = this.gl;
    this.drop();
    this.held = gl.createTexture();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.held);
    into(gl);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
  }

  drop() {
    if (this.held) this.gl.deleteTexture(this.held);
    this.held = null;
  }

  // everything big is given back
  free() {
    const gl = this.gl;
    this.drop();
    for (const t of Object.values(this.takes || {})) t.free();
    for (const t of Object.values(this.tex)) {
      gl.deleteTexture(t.tex);
      if (t.fbo) gl.deleteFramebuffer(t.fbo);
    }
    if (this.reel) gl.deleteTexture(this.reel);
    for (const t of [this.sc, ...(this.bl || [])]) if (t) t.free();
    for (const k in this.P) gl.deleteProgram(this.P[k].p);
    gl.deleteBuffer(this.dvb);
    this.tex = {};
  }

  end(x = {}) {
    this.flush();
    const gl = this.gl;
    gl.disable(gl.BLEND);
    let src = this.sc;
    this.bl.forEach((t, i) => {
      this.to(t);
      this.full(this.P.down, { uTex: src.tex, uPx: [1 / src.w, 1 / src.h], uThr: i ? 0 : x.thr || 0.7 });
      src = t;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.bl.length - 1; i > 0; i--) {
      this.to(this.bl[i - 1]);
      this.full(this.P.up, { uTex: this.bl[i].tex, uPx: [1 / this.bl[i].w, 1 / this.bl[i].h], uMul: 0.85 });
    }
    gl.disable(gl.BLEND);
    this.to(null);
    this.full(this.P.last, {
      uTex: this.sc.tex,
      uBloom: this.bl[0].tex,
      uHold: this.held || this.bl[0].tex,
      uT: this.t,
      uAsp: this.screen[0] / this.screen[1],
      uExp: x.exp ?? 1,
      uVig: x.vig ?? 0.5,
      uFade: x.fade || 0,
      uFlash: x.flash || 0,
      uFlashC: x.flashC || [1, 0.9, 0.7],
      uLift: x.lift || [0, 0, 0],
      uBloomK: x.bloom ?? 0.5,
      uSat: x.sat ?? 1,
      uCut: x.cut || 0,
      uSlide: x.slide || 0,
      uSeam: x.seam || [0, 1, 0, 0],
      uFit: [this.screen[0] / this.W, this.screen[1] / this.H],
    });
  }
}
