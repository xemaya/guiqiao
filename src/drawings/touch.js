// 涸辙泽 / 罔两城. Coordinates on the transparent 1536 x 1024 touch plate.
// Down is positive. The room script owns the contact sound and the skip.
import { program } from '../gl.js';
import { SH } from '../shaders.js';
import { clamp, smooth, lerp } from '../util.js';

const STROKE = 0.7, LET_GO = 1.63, CATCH = 0.68;
const N = 8, LINK = 29;
const { sin, cos, exp } = Math;

// The cord is hinged at the upper ring. Run the stroke down an inextensible
// braid. The force reaches the ends later than the root, then gravity takes
// over. Evaluate from shot time so dropped frames never leave a loose end.
function swing(t, frequency, drag) {
  return exp(-drag * t) * (cos(frequency * t) + (drag / frequency) * sin(frequency * t));
}

function hanging(t, aspect, stroke) {
  const angle = 0.009 * sin(3.8 * t) + 0.048 * smooth(0.87, 1.59, t) * swing(Math.max(0, t - LET_GO), 5.4, 2);
  const lamp = [-Math.min(172, 98 * aspect) + 35 * smooth(1.9, 2.26, aspect), -237, angle];
  // Upper ring (247,110), sill (248,544), pendant pin (248,614).
  let x = lamp[0] + 260.4 * sin(angle), y = lamp[1] + 260.4 * cos(angle);
  const silk = new Float32Array((N + 1) * 4);
  const along = N * lerp(0.25, 0.83, stroke);
  let tipX, tipY;
  for (let i = 0; i <= N; ++i) {
    const u = i / N;
    const pull = smooth(0.72 + u * 0.56, 1.5 + u * 0.26, t);
    const free = Math.max(0, t - LET_GO - u * 0.18);
    const a = (0.68 - u * 0.48) * pull * swing(free, 7.8, 3.25)
      + 0.047 * sin(t * 5.1 - u * 2.4) - 0.18 * smooth(0.57, 1, u) * (1 - pull);
    const dx = sin(a), dy = cos(a);
    silk.set([x, y, dx, dy], i * 4);
    if (Math.floor(along) === i) {
      tipX = x + dx * LINK * (along - i);
      tipY = y + dy * LINK * (along - i);
    }
    x += dx * LINK;
    y += dy * LINK;
  }
  return { lamp, silk, tipX, tipY };
}

export function tasselPose(t, aspect = 16 / 9) {
  const reach = smooth(0.03, STROKE, t), stroke = smooth(STROKE, LET_GO, t);
  const retreat = smooth(LET_GO, 2.52, t);
  const pressure = smooth(STROKE, 0.92, t) * (1 - smooth(1.42, LET_GO, t));
  const chain = hanging(t, aspect, stroke);
  // After release the fingers follow through. Only the silk swings back.
  const { tipX, tipY } = t > LET_GO ? hanging(LET_GO, aspect, 1) : chain;
  const gap = 291 * (1 - reach) + 29 * smooth(1.55, 1.83, t) + 239 * retreat;
  const glove = [
    tipX + 20.2 - pressure * 36 + gap,
    tipY - 73 * (1 - reach) - 32 * sin(Math.PI * reach) - 94 * retreat,
    0.221 - 0.205 * stroke + 0.19 * retreat + 0.2 * (1 - reach),
  ];
  const heat = t < STROKE ? 0 : (0.072 + 0.928 * smooth(STROKE, 0.89, t)) * (1 - 0.29 * smooth(0.95, 1.91, t));
  return { lamp: chain.lamp, silk: chain.silk, glove, pressure, heat };
}

export function bondPose(t) {
  // The cool hand is already falling as the gloved palm rises under it.
  // From the first touch on, both share the same point bearing the weight.
  const reach = smooth(0.135, CATCH, t), dt = Math.max(0, t - CATCH);
  const sink = 23 * sin(14 * dt) * exp(-6 * dt);
  const lift = smooth(0.83, 1.38, t);
  const close = smooth(CATCH + 0.045, 1.12, t);
  const seatX = 75 + 14 * lift, seatY = 111 + sink - 12 * lift;
  const glove = [
    seatX + 246 * (1 - reach),
    seatY + 186 * (1 - reach) + 18 * sin(reach * Math.PI),
    0.19 - 0.17 * (1 - reach) + 0.024 * close,
  ];
  const skin = [
    seatX - 84 * (1 - reach),
    seatY - 112 * Math.max(0, 1 - (t / CATCH) ** 2),
    0.032 + 0.09 * reach + 0.025 * lift,
  ];
  return { glove, skin, close };
}

const shared = `
in vec2 vUv;
out vec4 o;
uniform sampler2D uStage,uPlate;
uniform vec4 uClock,uGlove;
uniform vec2 uView,uLag;
mat2 turn(float a){
 float s=sin(a), c=cos(a);
 return mat2(c,s,-s,c);
}
float spot(vec2 d,float r){return exp(-dot(d,d)/(r*r));}
vec4 pigment(vec2 q,vec4 box){
 vec4 c=texture(uPlate,vec2(q.x/1536.,1.-q.y/1024.),-.31);
 if(any(lessThan(q,box.xy))||any(greaterThan(q,box.zw)))return vec4(0.);
 c.rgb=min(vec3(c.a),c.rgb*pow(max(c.a,.01),-1.17));
 return c;
}
vec3 behind(vec2 screen, bool marsh){
 vec2 uv=vec2(.17)+vUv*.66+vec2(.008*uClock.x,0.);
 vec3 c=vec3(0.);
 for(int i=0;i<8;++i){
   float j=float(i),a=j*2.39996;
   c+=texture(uStage,uv+.016*sqrt(j)*vec2(cos(a),sin(a))).rgb*.125;
 }
 vec3 fog=marsh?vec3(.76,.61,.48):vec3(.48,.59,.72);
 return mix(c,fog,marsh?.32:.48)+.08*spot(screen,.48);
}
void finish(vec3 color,vec2 screen){
 float shade=1.-.24*smoothstep(.24,.76,length(screen));
 o=vec4(color*shade,1.)*uClock.z;
}
`;

const lantern = shared + `
uniform vec3 uLamp;
uniform vec4 uSilk[${N + 1}];
vec2 braid(vec2 p){
 // Project between successive joint normals, so there are neither breaks
 // nor doubled-up fibres on the inside of a bend.
 vec4 a=uSilk[0];
 float da=dot(p-a.xy,a.zw);
 for(int i=0;i<${N};++i){
   vec4 b=uSilk[i+1];
   float db=dot(p-b.xy,b.zw);
   if(db<=0.||i==${N - 1}){
     float u=da/max(.1,da-db);
     vec2 n=normalize(mix(a.zw,b.zw,u));
     float x=dot(p-mix(a.xy,b.xy,u),vec2(n.y,-n.x));
     return vec2(248.,614.)+vec2(x/0.61,(float(i)+u)*47.5);
   }
   a=b;
   da=db;
 }
 return vec2(0.);
}
void main(){
 float t=uClock.x,lit=uClock.w,press=uGlove.w;
 vec2 screen=vec2(vUv.x,1.-vUv.y)-.5;
 vec2 p=screen*uView;
 vec3 bg=behind(screen,true);
 vec2 glass=turn(uLamp.z)*(p-uLamp.xy)/.6+vec2(247.,110.);
 vec2 fire=glass-vec2(248.,366.);
 vec4 box=vec4(75.,0.,418.,567.);
 vec4 lamp=pigment(glass,box);
 // Restore unlit silk from the neighbouring panel beneath the painted fire.
 vec4 panel=pigment(glass+vec2(27.,0.),box);
 float flame=1.-smoothstep(10.,17.,length((fire+vec2(0.,10.))*vec2(1.,.42)));
 lamp=mix(lamp,panel,flame*(1.-smoothstep(0.,.7,lit)));
 vec3 gold=vec3(1.,.53,.14);
 float heat=lit*(1.+.04*sin(t*21.)+.032*sin(t*31.));
 vec3 dusk=lamp.rgb*vec3(.27,.375,.48)+vec3(.042,.059,.092)*lamp.a;
 lamp.rgb=mix(dusk,lamp.rgb,lit);
 lamp.rgb+=heat*lamp.a*gold*(.4*spot(fire,93.)+.12*spot(fire,181.));
 vec3 base=bg*(1.-lamp.a)+lamp.rgb;
 base+=heat*gold*(.11*spot(fire,280.)+.15*spot(fire*vec2(1.,.5),13.));
 vec2 q=braid(p);
 vec4 thread=pigment(q,vec4(155.,588.,337.,1018.));
 thread.rgb*=vec3(.89,.81,.85)+gold*heat*spot(q-vec2(248.,618.),251.)*.36;
 vec2 d=p-uGlove.xy;
 float size=.93+.035*smoothstep(1.90,2.26,uClock.y);
 vec2 g=turn(-uGlove.z)*d/size+vec2(594.,274.);
 // Perspective increases toward the hanging hem at the front of the lens.
 float hem=max(0.,g.y-194.);
 g.y-=smoothstep(1020.,1090.,g.x)*hem*(1.-1./(1.+.0047*hem));
 float fabric=smoothstep(1060.,1380.,g.x);
 g.y+=fabric*(uLag.x+3.*sin(.014*g.x-5.*t)+3.*sin(6.*t+g.x*.007));
 vec4 hand=pigment(g,vec4(559.,0.,1464.,326.));
 hand.rgb+=hand.a*gold*heat*(.093*spot(fire,421.)+.032*spot(d,111.));
 thread.rgb*=1.-.46*press*spot(d-vec2(9.,12.),26.);
 base=base*(1.-thread.a)+thread.rgb;
 base=base*(1.-hand.a)+hand.rgb;
 // A few near strands pass over the low finger, the body of the braid behind it.
 float edge=1.-smoothstep(.45,1.6,abs(q.x-243.+4.*sin(q.y*.032)+6.*smoothstep(-9.,18.,d.y)));
 float front=press*edge*spot(d,42.)*hand.a;
 base=mix(base,base*(1.-thread.a)+thread.rgb,front);
 finish(base,screen);
}`;

const hands = shared + `
uniform vec3 uSkin;
void main(){
 float t=uClock.x, close=uGlove.w;
 vec2 screen=vec2(vUv.x,1.-vUv.y)-.5;
 vec2 p=screen*uView;
 vec3 bg=behind(screen,false);
 vec2 q=turn(-uGlove.z)*(p-uGlove.xy)/1.12+vec2(862.,578.);
 // The near fingers curl from their knuckles. The far thumb opens at
 // the base of the palm, leaving room for the other hand to come in.
 vec2 knuckle=vec2(716.,582.);
 float fingers=1.-smoothstep(714.,815.,q.x);
 fingers*=1.-smoothstep(505.,596.,q.y);
 q=mix(q,turn(.32*(1.-close))*(q-knuckle)+knuckle,fingers);
 vec2 joint=vec2(853.,461.);
 float thumb=smoothstep(687.,735.,q.x)*(1.-smoothstep(407.,484.,q.y));
 q=mix(q,turn(-.15*(1.-close))*(q-joint)+joint,thumb);
 float cuff=smoothstep(1068.,1370.,q.x);
 float hem=max(0.,q.y-568.);
 q.y-=smoothstep(1004.,1060.,q.x)*hem*(1.-1./(1.+.0052*hem));
 float drag=sin((q.x-1100.)*.014-6.*t);
 q.y+=cuff*(uLag.x+drag*3.+sin(.009*q.x-3.5*t)*2.);
 vec4 glove=pigment(q,vec4(529.,340.,1473.,672.));
 // The silk sleeve follows the wrist. Its loose, almost transparent
 // lower folds have more travel than the seam at her wrist.
 vec2 v=turn(-uSkin.z)*(p-uSkin.xy)/.877+vec2(1341.,995.);
 float cloth=1.-smoothstep(476.,820.,v.x);
 v.y+=cloth*(uLag.y+3.*sin(.014*v.x+5.*t)+3.*sin(.008*v.x+2.*t));
 vec4 skinRect=vec4(431.,677.,1408.,1021.);
 vec4 pale=pigment(v,skinRect);
 pale*=.959-.26*cloth;
 pale.rgb*=vec3(.87,.97,1.09);
 float rim=724.+.32*(q.y-494.)+.67*max(0.,q.y-545.);
 float front=(1.-smoothstep(rim-2.,rim+1.,q.x))*smoothstep(442.,449.,q.y);
 // Pressure darkens the glove along the exact contour of her fingertips.
 float shadow=smoothstep(${CATCH},.76,t);
 float edge=pigment(v-vec2(2.,5.),skinRect).a*.67+pigment(v-vec2(5.,9.),skinRect).a*.33;
 glove.rgb*=1.-(.2+.46*edge)*spot(q-vec2(841.,565.),109.)*shadow;
 pale.rgb*=1.-.35*spot(vec2(q.x-rim-4.,q.y-535.),36.)*close;
 vec3 rear=bg*(1.-glove.a)+glove.rgb;
 float coverage=1.-front*glove.a;
 vec3 color=rear*(1.-pale.a*coverage)+pale.rgb*coverage;
 finish(color,screen);
}`;

// Delay the loose cuffs relative to the wrist, including the arc swept by
// the forearm. This is sampled in shot time, not from a preceding render.
function lag([x, y, angle], [x0, y0, a0], arm) {
  const travel = (y - y0) * cos(angle) - (x - x0) * sin(angle) + arm * sin(angle - a0);
  return clamp(travel * 0.32, -12, 12);
}

function draw(r, t, duration, name, source, width, pose) {
  const atlas = r.tex['close/touch'];
  if (!atlas) return;
  const values = pose(t, r.asp), before = pose(Math.max(0, t - 0.13), r.asp);
  const fade = smooth(0, 0.22, t) * smooth(0, 0.28, duration - t);
  const framing = width * (1 - 0.046 * smooth(0, duration, t));
  r.full((r[name] ??= program(r.gl, SH.blit[0], source, name)), {
    uStage: r.bg.tex,
    uPlate: atlas.tex,
    uClock: [t, r.asp, fade, values.heat || 0],
    uView: [framing, framing / r.asp],
    uLag: [
      lag(values.glove, before.glove, values.skin ? 350 : 590),
      values.skin ? lag(values.skin, before.skin, -570) : 0,
    ],
    uGlove: [...values.glove, values.pressure ?? values.close],
    uLamp: values.lamp,
    uSilk: values.silk,
    uSkin: values.skin,
  });
}

export function tassel(r, t, duration) {
  draw(r, t, duration, 'lampThread', lantern, Math.min(1308, 575 * r.asp), tasselPose);
}

export function bond(r, t, duration) {
  draw(r, t, duration, 'heldHands', hands, Math.min(1140, Math.max(512, 564 * r.asp)), bondPose);
}
