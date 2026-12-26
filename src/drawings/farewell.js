// 铜门. The centre of the mask, not the margin of a card, is the fixed point.
// The two views share a portrait, a world-space light and four hand poses.
import { program } from '../gl.js';
import { NOISE, SH } from '../shaders.js';
import { smooth, lerp } from '../util.js';

const tips = [
  [891, 109, 0, 255],
  [892, 304, 256, 511],
  [939, 642, 512, 766],
  [947, 919, 769, 1023],
];

export function gesture(scene, t) {
  if (scene === 'brow') {
    const press = t >= 1.32 && t < 2.22;
    const reach = smooth(0.23, 1.29, t),
      brush = smooth(1.66, 2.12, t),
      leave = smooth(2.14, 3.22, t);
    const x = lerp(1088, 625, reach) + leave * 449 - 33 * brush;
    const y = lerp(501, 313, reach) - Math.sin(reach * Math.PI) * 35 + brush * 15 + leave * 145;
    return {
      pose: press ? 1 : 0,
      x,
      y,
      angle: (press ? -0.18 : 0.083) + 0.19 * (1 - reach) + 0.12 * leave - 0.028 * brush,
      alpha: (0.987 - 0.09 * brush) * (1 - smooth(2.35, 3.17, t)),
      snow: 1 - smooth(1.7, 1.97, t),
      heat: smooth(1.31, 1.67, t) * (1 - smooth(1.97, 2.71, t)),
    };
  }
  const reach = smooth(0.16, 1.43, t),
    drop = smooth(1.41, 1.84, t),
    leave = smooth(1.87, 3.12, t);
  return {
    pose: t < 1.76 ? 2 : 3,
    x: lerp(1048, 546, reach) + 8 * drop + leave * 372,
    y: lerp(575, 793, reach) + 45 * drop - 42 * Math.sin(Math.PI * reach) - 100 * leave,
    angle: (t < 1.76 ? -0.195 : -0.26) - 0.09 * reach + 0.18 * leave,
    alpha: 0.96 * (1 - 0.97 * smooth(1.77, 2.92, t)),
    snow: 0,
    heat: smooth(1.72, 2.01, t) * (0.95 + 0.05 * Math.sin(t * 11)),
  };
}

const plateFS = `
in vec2 vUv;
out vec4 o;
uniform sampler2D uStage,uPlate;
uniform vec4 uClock,uTip,uHand,uGlow;
${NOISE}
vec4 pigment(vec2 p){
 vec4 c=texture(uPlate,vec2(p.x/1536.,1.-p.y/1024.));
 c.rgb=min(vec3(c.a),c.rgb*pow(max(c.a,.02),-1.17));
 return c;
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
 float h=brow?574.-smoothstep(.15,2.6,t)*34.:440.-smoothstep(0.,2.7,t)*20.;
 float w=min(brow?1124.:964.,aspect*h);
 float pan=smoothstep(.0,2.95,t);
 vec2 aim=brow?vec2(620.-16.*pan,347.+13.*pan):vec2(544.+14.*pan,772.+21.*pan);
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
 vec2 portrait=p;
 // The mask stays rigid. Only the loose ends behind the ear and the tips
 // of the two red cords have a pendular response.
 float tail=(1.-smoothstep(119.,317.,p.x))*smoothstep(203.,464.,p.y)*(1.-smoothstep(525.,612.,p.y));
 portrait.xy+=tail*vec2(sin(p.x*.012+t*1.6)*3.,sin(p.x*.011+t*1.78)*6.);
 float cord=bell((p-vec2(417,510))*vec2(2.,1.),85.)*smoothstep(389.,556.,p.y);
 portrait.x+=cord*(sin(t*3.)*2.5+uGlow.y*4.);
 vec4 die=pigment(portrait)*step(p.x,792.)*step(0.,p.x)*step(0.,p.y)*step(p.y,1023.9);
 die.rgb*=vec3(.97,.985,1.02);
 vec3 gold=vec3(1.,.50,.16);
 vec2 snow=vec2(618.,315.);
 vec2 d=p-snow;
 float contact=uGlow.y;
 if(brow){
   die.rgb+=die.a*(gold*contact*(.10*bell(d,86.)+.30*bell(d,19.)));
   float frost=ice(d/9.4)*.86+ice((d-vec2(-8.,-5.))/4.)*.93+ice((d-vec2(-12.,4.))/3.)*.8;
   die.rgb=mix(die.rgb,vec3(.73,.87,1.)*1.3,clamp(frost,0.,1.)*uGlow.x);
   die.rgb+=vec3(.31,.48,.71)*bell(d,11.)*.37*uGlow.x;
 }
 vec3 base=die.rgb+bg*(1.-die.a);
 vec2 tip=uHand.xy;
 float angle=uHand.z;
 vec2 v=p-tip;
 // Motion comes from the elbow. The two finger silhouettes meet at a
 // common fingertip rather than dissolving into a double hand.
 float c=cos(angle),s=sin(angle);
 vec2 q=vec2(c*v.x+s*v.y,-s*v.x+c*v.y)/(brow?.964:.905)+uTip.xy;
 float cloth=smoothstep(1220.,1460.,q.x);
 q.y+=cloth*(7.*sin(2.2*t+q.x*.012)+3.*sin(q.x*.018-t*4.));
 vec4 hand=pigment(q);
 hand*=step(830.,q.x)*step(q.x,1535.)*step(uTip.z,q.y)*step(q.y,uTip.w);
 hand.rgb=mix(hand.rgb,vec3(.99,.67,.36)*hand.a,.13);
 hand.rgb+=hand.a*vec3(.42,.20,.05)*bell(v,94.);
 float translucent=uHand.w*(1.-.15*cloth);
 vec2 wick=tip+vec2(-1.,0.);
 if(!brow){
   float fall=smoothstep(1.40,1.94,t);
   wick=mix(wick,vec2(548.,877.),fall);
   // The lapel edge follows the painted braid. The ember slips behind its
   // front fold. Only then is the reflected light visible on the jaw.
   float ey=p.y-780.;
   float lip=570.-.237*ey-.00123*ey*ey;
   float front=smoothstep(lip-1.,lip+1.,p.x)*smoothstep(723.,766.,p.y)*die.a;
   float rest=(.73+.27*sin(t*19.))*contact;
   base+=die.a*gold*rest*(.37*bell(p-vec2(546.,862.),73.)+.090*bell(p-vec2(520.,583.),106.));
   base+=amber(p-wick)*(1.-front)*.79;
   translucent*=1.-front*smoothstep(1.45,1.7,t)*(1.-smoothstep(1.76,2.,t))*smoothstep(851.,897.,p.y);
 }
 float shadow=bell(p-tip-vec2(7.,15.),48.)*(brow?1.:.58);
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
   result+=amber(p-wick)*.64*(1.-smoothstep(1.6,1.83,t));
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
    uTip: tips[k.pose],
    uHand: [k.x, k.y, k.angle, k.alpha],
    uGlow: [k.snow, k.heat, 0, 0],
  });
}
