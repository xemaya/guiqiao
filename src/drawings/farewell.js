// Copper gate. The mask is rigid. The same painted wrist follows the index
// finger to the snow, then the pinch opens on the lip of the robe.
import { program } from '../gl.js';
import { NOISE, SH } from '../shaders.js';
import { smooth, lerp } from '../util.js';

// Anchors and bounds, in pixels of the 1536 x 1024 close/farewell painting.
const reachHand = [891, 109, 0, 255],
  wickHand = [939, 641, 512, 766];

export function gesture(scene, t) {
  if (scene === 'brow') {
    const reach = smooth(0.09, 1.29, t),
      pressure = smooth(1.17, 1.62, t) * (1 - smooth(1.93, 2.43, t)),
      brush = smooth(1.68, 2.09, t),
      leave = smooth(2.09, 3.25, t);
    return {
      pose: pressure > 0.2 ? 1 : 0,
      x: lerp(1088, 620, reach) + leave * 451 - 23 * brush,
      y: lerp(512, 315, reach) - Math.sin(reach * Math.PI) * 47 + brush * 17 +
        leave * 175 - Math.sin(leave * Math.PI) * 26,
      angle: 0.061 + 0.22 * (1 - reach) - 0.082 * pressure + 0.17 * leave,
      flex: 0.196 * pressure,
      trail: smooth(1.32, 1.89, t) - smooth(2.07, 2.62, t),
      alpha: 0.987 * (1 - smooth(2.6, 3.22, t)),
      snow: 1 - smooth(1.7, 1.85, t),
      heat: smooth(1.3, 1.69, t) * (1 - smooth(1.97, 2.74, t)),
    };
  }
  const reach = smooth(0.11, 1.39, t),
    tuck = smooth(1.29, 1.76, t),
    open = smooth(1.72, 2.13, t),
    leave = smooth(2.01, 3.16, t);
  return {
    pose: open > 0 ? 3 : 2,
    x: lerp(1048, 550, reach) + 6 * tuck + leave * 411,
    y: lerp(575, 790, reach) + 52 * tuck - 38 * Math.sin(Math.PI * reach) -
      119 * leave - 28 * Math.sin(Math.PI * leave),
    angle: -0.18 - 0.13 * reach + 0.099 * open + 0.127 * leave,
    flex: 0.34 * open - 0.12 * leave,
    trail: smooth(1.39, 1.83, t) - smooth(2.1, 2.79, t),
    alpha: 0.97 * (1 - smooth(2.13, 3.04, t)),
    snow: 0,
    heat: smooth(1.72, 1.99, t) * (0.97 + 0.03 * Math.sin(t * 11)),
  };
}

const plateFS = `
in vec2 vUv;
out vec4 o;
uniform sampler2D uStage,uPlate;
uniform vec4 uClock,uTip,uHand,uGlow;
${NOISE}
vec4 pigment(vec2 p){
 vec4 c=textureLod(uPlate,vec2(p.x/1536.,1.-p.y/1024.),0.);
 c.rgb=min(vec3(c.a),c.rgb*pow(max(c.a,.02),-1.17));
 return c;
}
vec2 pivot(vec2 q,vec2 joint,float angle){
 float c=cos(angle),s=sin(angle);
 return joint+mat2(c,s,-s,c)*(q-joint);
}
// The thumb crosses the two curled fingers. Trace that edge in the source
// painting and expose the background between the moving fingers.
float upper(vec2 q){
 float edge=624.+19.*(1.-smoothstep(937.,962.,q.x))-7.*smoothstep(973.,1003.,q.x);
 return 1.-smoothstep(edge-.6,edge+.6,q.y);
}
vec4 fingers(vec2 q,bool brow){
 float flex=uGlow.z;
 if(brow){
   // The distal joint lifts as the wrist settles onto the mask.
   float pad=(1.-smoothstep(960.,987.,q.x))*(1.-smoothstep(125.,134.,q.y));
   q=pivot(q,vec2(974.,116.),-flex*pad);
   float curl=(1.-smoothstep(1018.,1036.,q.x))*smoothstep(129.,152.,q.y);
   q=pivot(q,vec2(1009.,145.),.18*uGlow.w*curl);
   return pigment(q);
 }
 if(q.x>1033.||flex<.001)return pigment(q);
 float hinge=1.-smoothstep(990.,1033.,q.x);
 vec2 a=pivot(q,vec2(994.,576.),-flex*hinge);
 vec2 b=pivot(q,vec2(1024.,642.),flex*.38*hinge);
 return pigment(a)*upper(a)+pigment(b)*(1.-upper(b));
}
float bell(vec2 p,float width){return exp(-dot(p,p)/(width*width));}
float halo(vec2 p,float width){return exp(-length(p)/width);}
vec3 backdrop(vec2 uv){
 vec3 c=vec3(0.);
 for(int i=0;i<10;++i){
   float a=2.39996*float(i);
   c+=texture(uStage,uv+vec2(cos(a),sin(a))*.014*sqrt(float(i))).rgb;
 }
 c=mix(vec3(.04,.037,.047),c*.10*vec3(.55,.56,.79),.8);
 return c;
}
float ice(vec2 d){
 float angle=atan(d.y,d.x);
 float petal=.72+.28*pow(.5+.5*cos(6.*angle),2.);
 float radius=length(d);
 return 1.-smoothstep(petal*.75,petal+.09,radius);
}
vec3 amber(vec2 d){
 return vec3(1.,.35,.077)*halo(d,46.)*.72+vec3(1.,.76,.33)*(halo(d,12.)*.87+bell(d*vec2(1.,.45),4.)*1.5);
}
void main(){
 float t=uClock.x,aspect=uClock.y,fade=uClock.z;
 bool brow=uClock.w<.5;
 vec2 screen=vec2(vUv.x,1.-vUv.y);
 float h=brow?626.-smoothstep(.15,2.6,t)*30.:440.-smoothstep(0.,2.7,t)*20.;
 float w=min(brow?1124.:964.,aspect*h);
 float pan=smoothstep(.0,2.95,t);
 vec2 aim=brow?vec2(620.-16.*pan,369.+11.*pan):vec2(544.+14.*pan,772.+21.*pan);
 vec2 p=(screen-.5)*vec2(w,w/aspect)+aim;
 vec2 uv=vec2(.16,.14)+vUv*.68+vec2(.021*pan,0.);
 vec3 bg=backdrop(uv);
 float haze=smoothstep(.10,.87,screen.x)*(.6+.4*screen.y);
 bg=mix(bg,vec3(.043,.065,.081),haze*.64);
 bg+=vec3(1.,.44,.17)*(.10*bell(screen-vec2(.84,.43),.42));
 // Distant, out-of-focus lights beyond the hand. The snow in this city
 // remains suspended until the pillar falls.
 for(int i=0;i<14;i++){
   float j=float(i);
   vec2 C=vec2(.59+h21(vec2(j,3.))*.51,h21(vec2(j,41.)));
   float v=length((screen-C+vec2(.011*pan,0.))*vec2(aspect,1.));
   float z=.003+.018*h21(vec2(j,6.1));
   bg+=mix(vec3(.72,.9,1.),vec3(1.,.52,.19),step(.5,h21(C)))*(1.-smoothstep(z*.3,z*1.5,v))*.28;
 }
 // Local response to the touch, about the base of the neck. The tassel
 // and the free end of the ribbon catch up after the head has stopped.
 float nod=brow?.021*uGlow.y-.0055*uGlow.w:0.;
 vec2 neck=vec2(419.,593.);
 vec2 shift=vec2(-2.2*uGlow.y,1.65*sin(2.26*t)+3.*uGlow.y);
 vec2 portrait=pivot(p-shift,neck,nod);
 // The mask stays rigid. Only the loose ends behind the ear and the tips
 // of the two red cords have a pendular response.
 float tail=(1.-smoothstep(119.,317.,p.x))*smoothstep(203.,464.,p.y)*(1.-smoothstep(525.,612.,p.y));
 portrait.xy+=tail*vec2(sin(p.x*.012+t*1.6)*3.+5.*uGlow.w,sin(p.x*.011+t*1.78)*6.);
 float cord=bell((p-vec2(417,510))*vec2(2.,1.),85.)*smoothstep(389.,556.,p.y);
 portrait.x+=cord*(sin(t*3.)*2.5+uGlow.w*7.);
 if(!brow){
  vec2 stitch=portrait-vec2(556.,842.);
  portrait-=vec2(4.,6.)*uGlow.w*bell(stitch*vec2(1.4,.95),54.);
 }
 vec4 die=pigment(portrait)*step(portrait.x,792.)*step(0.,portrait.x)*step(0.,portrait.y)*step(portrait.y,1023.9);
 die.rgb*=vec3(.97,.985,1.02);
 vec3 gold=vec3(1.,.50,.16);
 vec2 snow=pivot(vec2(620.,315.),neck,-nod)+shift;
 vec2 d=p-snow;
 float contact=uGlow.y;
 if(brow){
   die.rgb+=die.a*(gold*contact*(.10*bell(d,86.)+.30*bell(d,19.)));
   float frost=ice(d/9.4)*.86+ice((d-vec2(-8.,-5.))/4.)*.93+ice((d-vec2(-12.,4.))/3.)*.8;
   die.rgb=mix(die.rgb,vec3(.73,.87,1.)*1.3,clamp(frost,0.,1.)*uGlow.x);
   die.rgb+=vec3(.31,.48,.71)*bell(d,11.)*.37*uGlow.x;
 }
 vec3 base=die.rgb+bg*(1.-die.a);
 vec2 tip=pivot(uHand.xy,neck,-nod)+shift;
 float angle=uHand.z;
 vec2 v=p-tip;
 // Motion comes from the elbow. The two finger silhouettes meet at a
 // common fingertip rather than dissolving into a double hand.
 float c=cos(angle),s=sin(angle);
 vec2 origin=brow?pivot(uTip.xy,vec2(974.,116.),uGlow.z):uTip.xy;
 vec2 q=vec2(c*v.x+s*v.y,-s*v.x+c*v.y)/(brow?.964:.905)+origin;
 float cloth=smoothstep(1220.,1460.,q.x);
 q.y+=cloth*(7.*sin(2.2*t+q.x*.012)+3.*sin(q.x*.018-t*4.)-11.*uGlow.w);
 vec4 hand=fingers(q,brow);
 hand*=step(830.,q.x)*step(q.x,1535.)*step(uTip.z,q.y)*step(q.y,uTip.w);
 hand.rgb=mix(hand.rgb,vec3(.99,.67,.36)*hand.a,.13);
 hand.rgb+=hand.a*vec3(.42,.20,.05)*bell(v,94.);
 float translucent=uHand.w*(1.-.15*cloth);
 vec2 wick=tip+vec2(-1.,0.);
 if(!brow){
   float fall=pow(clamp((t-1.72)/.263,0.,1.),2.);
   wick=mix(wick,vec2(548.,877.),fall);
   // The lapel edge follows the painted braid. The ember slips behind its
   // front fold. Only then is the reflected light visible on the jaw.
   float ey=portrait.y-780.;
   float lip=570.-.237*ey-.00123*ey*ey;
   float front=smoothstep(lip-1.,lip+1.,portrait.x)*smoothstep(723.,766.,portrait.y)*die.a;
   float rest=(.73+.27*sin(t*19.))*contact;
   base+=die.a*gold*rest*(.37*bell(p-vec2(546.,862.),73.)+.090*bell(p-vec2(520.,583.),106.));
   base+=amber(p-wick)*(1.-front)*.79;
   // A narrow front fold covers the pinch until both fingers lift away.
   translucent*=1.-front*smoothstep(1.50,1.73,t)*(1.-smoothstep(1.78,2.07,t))*smoothstep(826.,856.,portrait.y);
 }
 float shadow=bell(p-tip-vec2(-4.,9.),30.)*(brow?.75+.85*contact:.65+.84*uGlow.w);
 base*=1.-die.a*translucent*shadow*.23;
 vec3 result=mix(base,base*(1.-hand.a)+hand.rgb,translucent);
 if(brow){
  float dt=max(t-1.7,0.);
  for(int i=0;i<9;i++){
   float j=float(i);
   vec2 drift=vec2((h21(vec2(j,2.))-.27)*156.,-32.-h21(vec2(j,7.))*84.);
   vec2 place=d-dt*drift-vec2(0.,667.*dt*dt);
   result+=vec3(.83,.94,1.)*ice(place/(1.4+3.8*h21(vec2(j,6.))))*smoothstep(0.,.074,dt)*(1.-smoothstep(.29,.79,dt));
  }
  result+=vec3(.98,.70,.44)*bell(d,14.)*.18*contact;
 }else{
   result+=amber(p-wick)*.64*(1.-smoothstep(1.72,1.98,t));
   result+=gold*contact*bell(p-vec2(550.,861.),33.)*.20;
 }
 float vignette=1.-.28*smoothstep(.25,.78,length(screen-.5));
 o=vec4(max(result,vec3(0.))*vignette*fade,fade);
}`;

export function farewell(r, scene, t, duration) {
  const atlas = r.tex['close/farewell'];
  if (!atlas) return;
  const k = gesture(scene, t);
  const p = (r.farewellShader ??= program(r.gl, SH.blit[0], plateFS, 'gate contact'));
  r.full(p, {
    uPlate: atlas.tex,
    uStage: r.bg.tex,
    uClock: [t, r.asp, smooth(0, 0.23, t) * smooth(0, 0.29, duration - t), scene === 'brow' ? 0 : 1],
    uTip: k.pose < 2 ? reachHand : wickHand,
    uHand: [k.x, k.y, k.angle, k.alpha],
    uGlow: [k.snow, k.heat, k.flex, k.trail],
  });
}
