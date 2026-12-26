// 风崖: she gives the three knocks herself. 白纸崖口: his stick touches
// the basin and the wood at her side answers, without a hand on it.
import { smooth } from '../util.js';
import { program } from '../gl.js';
import { SH } from '../shaders.js';
import { frameOf } from '../figure.js';

const WIND = { at: [0.9, 1.26, 1.62], length: 2.62 };
const BANK = { at: [0.32, 0.78, 1.24], length: 2.02 };
// In the last morning the metal has finally gone home. No gold rings
// are left on the wood and there is no second full-sheath sound.
const MORNING = { at: [0.5, 0.84, 1.46], length: 2.86 };
const ECHO = 0.1;
const HOLD = 0.052; // even at the largest game step, one frame of contact

export function* knocks(g, yin, morning = false) {
  const room = g.scn;
  const phrase = morning ? MORNING : yin ? BANK : WIND;
  const shot = (room.insert = {
    key: morning ? 'morning' : yin ? 'reply' : 'knock', begin: g.t, duration: phrase.length, timed: true, skipped: false,
    draw: (r, t) => drawKnocks(r, t, !!yin, morning),
  });
  let hit = 0, answered = 0;
  g.ui.el.classList.add('closeView');
  try {
    while (g.scn === room && !shot.skipped) {
      const t = g.t - shot.begin;
      if (t >= shot.duration) break;
      if (yin && hit < 3 && t >= phrase.at[hit]) {
        yin.k = hit++ === 2 ? 1 : 0.6;
        g.sfx('pot', yin.k);
      }
      if (answered < 3 && t >= phrase.at[answered] + (yin ? ECHO : 0)) {
        const strong = answered++ === 2 ? 1 : 0;
        if (morning) {
          g.sfx('wood');
          if (strong) g.sfx('pot');
        } else {
          g.sfx('click', strong);
          const color = yin ? [0.4, 0.5, 0.6, 1] : [0.8, 0.95, 1, 1];
          g.fx.ring(g.player.x - 24, g.player.y + 74, 14 + strong * 14, color, yin ? 0.5 : 0.7, 0.25);
        }
      }
      yield 1 / 120;
    }
  } finally {
    if (room.insert === shot) room.insert = null;
    if (room === g.scn) g.ui.el.classList.remove('closeView');
  }
}

// Measured on the 399 x 333 Yin painting (also packed at twice the density).
// Solve the terminal angle from the tip at (332,182) and the rim at y=201.
const impact = Math.asin(39 / Math.hypot(77, 20)) - Math.atan2(20, 77);
export function knockPose(t, answer, morning = false) {
  const { at } = morning ? MORNING : answer ? BANK : WIND;
  let lift = 0, bend = 0, heat = 0, bowl = 0, flex = 0, contact = 0;
  for (const [i, when] of at.entries()) {
    const strong = i === 2;
    const s = t - when, q = s - (answer ? ECHO : 0);
    const strength = strong ? 1 : 0.5;
    const down = smooth(strong ? -0.18 : -0.13, 0, s) * (1 - smooth(HOLD, strong ? 0.29 : 0.19, s));
    const windup = smooth(-0.23, -0.15, s) * (1 - smooth(-0.15, -0.035, s));
    contact += down;
    lift += (strong ? 37 : 13) * windup;
    bend += impact * down - (strong ? 0.11 : 0.045) * windup;
    if (s >= 0) bowl += strength * Math.exp(-s * 10);
    if (q >= 0) {
      heat += strength * Math.exp(-q * 9);
      flex += strength * Math.sin(55 * q) * Math.exp(-q * 12);
    }
  }
  // Move the wrist in an arc. At impact the lowest fingertip, not the
  // centre of the hand sprite, rests exactly on the vibrating upper edge.
  const away = 1 - smooth(0.04, morning ? 0.35 : 0.61, t) + smooth(1.95, 2.56, t);
  const gap = (1 - contact) * (53 + lift + 68 * away);
  const tilt = 0.175 + 0.009 * flex;
  const x = -62, y = (answer ? 158 : 83) + 5.5 * flex;
  return {
    x, y, tilt, heat, bowl, bend, gap,
    hand: [x + gap * (0.18 + 0.64 * away), y - gap, tilt - 0.157 + 0.0022 * gap],
  };
}

const portrait = `
in vec2 vUv;
out vec4 o;
uniform sampler2D uStage,uSword,uHand,uYin,uGrip;
uniform bool uHeld;
uniform vec4 uTiming,uWood,uFinger,uYinRect;
uniform vec2 uBasin;

mat2 rotate(float a){
 float c=cos(a),s=sin(a);
 return mat2(c,s,-s,c);
}
float spot(vec2 q,float r){return exp(-dot(q,q)/(r*r));}
vec4 paper(vec4 c){
 c.rgb=min(vec3(c.a),c.rgb*pow(max(c.a,.002),-1.17));
 return c;
}
vec4 figure(vec2 q){
 if(q.x<0.||q.x>=399.||q.y<0.||q.y>=333.)return vec4(0.);
 vec2 uv=(uYinRect.xy+q*uYinRect.zw/vec2(399.,333.))/vec2(textureSize(uYin,0));
 return paper(texture(uYin,vec2(uv.x,1.-uv.y),-.31));
}
float forearm(vec2 q){
 float seam=254.-.35*(q.y-162.);
 return smoothstep(seam-2.,seam+2.,q.x)*smoothstep(145.,149.,q.y)*(1.-smoothstep(187.,192.,q.y));
}
vec3 master(vec3 bg,vec2 p){
 vec2 q=(p-vec2(161.,-82.))*vec2(-1.,1.)/1.26+vec2(200.,166.);
 vec4 coat=figure(q);
 float edge=forearm(q);
 // The area under the raised hand belongs to the inside of his sleeve.
 vec4 inner=figure(vec2(250.,177.))*(1.-smoothstep(258.,281.,q.x))*smoothstep(164.,179.,q.y);
 coat=mix(coat,inner,edge);
 vec2 elbow=vec2(255.,162.);
 vec2 z=rotate(-uBasin.x)*(q-elbow)+elbow;
 vec4 arm=figure(z)*forearm(z);
 vec2 rim=q-vec2(324.,201.);
 coat.rgb+=vec3(.86,.44,.17)*uBasin.y*spot(rim,15.)*coat.a;
 vec4 man=arm+coat*(1.-arm.a);
 float ink=spot((q-vec2(195.,318.))*vec2(.112,1.),22.);
 return bg*(1.-.31*ink)*(1.-man.a)+man.rgb;
}
`;
export const gloveSource = `
vec4 glove(vec2 p,float t){
 // Only the indigo glove and cuff on the right of the tassel painting.
 // Keep the warm paper and the red thread beyond the fingertips out.
 vec2 q=rotate(-uFinger.z)*(p-uFinger.xy)+vec2(739.5,698.5);
 // The fingertips have a longer stroke than the wrist. Both rotations
 // meet at the knuckle. At contact the original silhouette is intact.
 vec2 pivot=vec2(964.,569.);
 q=mix(q,rotate(uFinger.w*.00135)*(q-pivot)+pivot,smoothstep(932.,993.,q.x));
 float cloth=smoothstep(1300.,1650.,q.x);
 q.y+=cloth*(5.*sin(t*5.8+q.x*.018)+3.*sin(t*10.6+q.x*.013));
 if(q.y>938.)q+=vec2(-.38,-1.6)*(q.y-938.);
 // Calculate texture derivatives before the per-pixel crop. Otherwise a
 // neighbouring discarded fragment can leave a thin coloured edge.
 vec3 c=texture(uHand,vec2(q.x/1672.,1.-q.y/941.),-.4).rgb;
 if(q.x<704.||q.x>=1672.||q.y<295.||(q.x<1160.&&q.y<476.)||(q.x<751.&&q.y<636.))return vec4(0.);
 float a=1.-smoothstep(.28,.52,dot(c,vec3(.42,.4,.18)));
 // Only the outer cuts meet the vermilion silk. Warm edge lighting
 // between the fingers belongs to the glove and must remain opaque.
 if(q.y>624.&&q.x<858.){
  float edge=674.-.62*(q.x-710.);
  float top=1.-smoothstep(edge,edge+3.,q.y);
  float lower=smoothstep(673.+.62*clamp(q.x-711.,0.,31.),679.+.62*clamp(q.x-711.,0.,31.),q.y);
  float red=smoothstep(2.04,3.12,c.r/max(.014,c.b));
  a*=1.-red*max(top,lower);
 }
 if(q.x<1228.)a*=1.-smoothstep(703.,707.,q.y);
 vec3 light=vec3(.85,.9,1.32)+vec3(.12,.16,.21)*cloth;
 c*=light;
 return vec4(c*a,a);
}
`;
const fs = portrait + gloveSource + `
void main(){
 float t=uTiming.x,aspect=uTiming.y,alpha=uTiming.z;
 bool answer=uTiming.w==1.,morning=uTiming.w==2.;
 vec2 screen=vec2(vUv.x,1.-vUv.y)-.5;
 float h=mix(691.,638.,smoothstep(0.,2.,t));
 vec2 p=screen*vec2(aspect,1.)*min(h,1440./aspect);
 vec2 offset=vec2(-.014*t,.008*sin(1.7*t));
 vec3 bg=vec3(0.);
 for(int i=0;i<7;i++){
   float a=float(i)*2.39996;
   vec2 uv=vec2(.18)+vUv*.64+offset+vec2(cos(a),sin(a))*.012*sqrt(float(i));
   bg+=texture(uStage,uv).rgb/7.;
 }
 if(answer){
  bg=mix(bg,vec3(.72,.75,.76),.76);
  bg=master(bg,p);
 }else if(morning){
  bg=mix(bg,vec3(.66,.77,.76),.25);
  bg+=vec3(.29,.16,.08)*spot(screen-vec2(.33,-.25),.48);
 }else{
  bg=mix(bg*vec3(.52,.59,.84),vec3(.039,.066,.145),.21);
  // A gust passes behind her wrist, in the same direction as the wind
  // that blocks the road. Narrow glints take the edge of the wood.
  for(int i=0;i<8;i++){
   float j=float(i), speed=.78+.41*fract(j*.713);
   vec2 d=screen-vec2(1.75*(.5-fract(t*speed+j*.323)),fract(j*.729+.21)-.5);
   d.y+=d.x*.036+.014*sin(j*1.8+t*4.+screen.x*4.);
   float thread=spot(d*vec2(1.,34.+j*5.),.073+.003*j);
   bg+=vec3(.48,.62,.78)*thread*.19;
  }
 }
 vec2 wood=rotate(-uWood.z)*(p-uWood.xy);
 // The wood spans source columns 320..403. The rotation and the local
 // light use the same contact coordinates, in both directions.
 vec2 st=vec2(320.5+wood.y,924.+wood.x);
 vec2 uv=st/vec2(724.,-2172.)+vec2(0.,1.);
 // The mouth begins on row 552. Bring the guard over the last exposed
 // steel. Keep the original gradients across this change of source row.
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 if(morning&&st.y<552.)uv.y+=45./2172.;
 vec4 blade=paper(textureGrad(uSword,uv,dx*.84,dy*.84));
 if(st.x<239.||st.x>485.||st.y<40.||st.y>2130.)blade=vec4(0.);
 float heat=uWood.w;
 vec2 sound=wood+vec2(answer?129.:0.,0.);
 float edge=spot((sound-vec2(0.,12.))*vec2(.36,1.),22.);
 vec3 gold=vec3(.91,.59,.23);
 // Four pillars have fallen at the first cliff. At the second none remain.
 if(!answer&&!morning){
  float d=min(abs(st.y-657.),abs(st.y-691.));
  float band=1.-smoothstep(1.7,3.2,d);
  blade.rgb=mix(blade.rgb,gold*(.44+.63*spot(vec2(0.,wood.y-16.),17.))*blade.a,band);
 }else if(answer&&uHeld){
  // The lower half of the prologue plate already has the hand resting on
  // the wood. Hold it still through all three replies, on the same axis.
  vec2 grip=vec2(32.+(wood.x+374.)/.78,814.+(wood.y-42.)/.78);
  vec4 steady=paper(texture(uGrip,vec2(grip.x/1536.,1.-grip.y/1024.),-.33));
  if(grip.x<12.||grip.x>1524.||grip.y<512.||grip.y>=1023.)steady=vec4(0.);
  blade=steady+blade*(1.-steady.a);
 }
 vec3 cool=morning?vec3(.98,.71,.32):vec3(.24,.58,.99);
 float pulse=spot(vec2(abs(sound.x)-160.*(1.-heat),sound.y-15.),30.);
 blade.rgb+=blade.a*heat*(cool*(.62*edge+.26*pulse)+vec3(.065,.084,.12)*spot(sound,307.));
 if(!answer)blade.rgb*=1.-.45*spot(wood*vec2(.48,1.),27.)*exp(-uFinger.w*.023);
 vec3 color=bg*(1.-blade.a)+blade.rgb;
 if(!answer){
   vec4 hand=glove(p,t);
   hand.rgb+=hand.a*(cool*.86*heat*spot(p-uFinger.xy,58.));
   color=color*(1.-hand.a)+hand.rgb;
 }
 color+=cool*heat*(spot(sound,10.)*.82+spot(sound,66.)*.14);
 color*=1.-.19*smoothstep(.27,.77,length(screen));
 o=vec4(color*alpha,alpha);
}`;

export function drawKnocks(r, t, answer, morning = false) {
  const sword = r.tex['haoliang/sword'];
  const hand = r.tex.insert_tassel;
  const yin = r.tex.cast_people;
  if (!sword || !yin || (!answer && !hand)) return;
  const q = knockPose(t, answer, morning);
  const duration = (morning ? MORNING : answer ? BANK : WIND).length;
  const alpha = smooth(0, 0.19, t) * (1 - smooth(duration - 0.29, duration, t));
  r.full((r.knockShader ??= program(r.gl, SH.blit[0], fs, 'three knocks')), {
    uStage: r.bg.tex,
    uSword: sword.tex,
    uHand: hand?.tex || sword.tex,
    uGrip: r.tex['opening/grip']?.tex || sword.tex,
    uHeld: !!r.tex['opening/grip'],
    uYin: yin.tex,
    uYinRect: frameOf('people', 'yin.sit0').r,
    uTiming: [t, r.asp, alpha, morning ? 2 : answer ? 1 : 0],
    uWood: [q.x, q.y, q.tilt, q.heat],
    uFinger: [...q.hand, q.gap],
    uBasin: [q.bend, q.bowl],
  });
}
