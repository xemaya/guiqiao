// Three details of the last page. The beats own time, dialogue and every
// sound. These drawings can be removed or redrawn without firing an event.
import { program } from '../../gl.js';
import { SH } from '../../shaders.js';
import { lerp, smooth } from '../../util.js';
import { MOUTH } from './place.js';
import { gloveSource } from '../../drawings/knocks.js';

export function paperDetail(g, key, duration) {
  const room = g.scn;
  let struck = null;
  const shot = {
    key, begin: g.t, duration,
    draw: (r, t) => draw(r, key, t, duration, struck, room.page),
    touch: () => { struck = g.t - shot.begin; },
    end: () => { if (room.insert === shot) room.insert = null; },
  };
  if (!g.fast && g.mode === 'play') room.insert = shot;
  return shot;
}

export function bearing(t, at) {
  const q = at === null ? 0 : Math.max(0, t - at);
  const load = at === null ? smooth(0, 0.24, t) : 1;
  const shock = Math.exp(-10 * q) * Math.sin(34 * q);
  // The guard bears down on the gold crease. The silver remains exposed.
  return [92 * (1 - load), 13 * shock, lerp(36, 74, smooth(0.12, 0.41, q)), load * Math.exp(-1.7 * q)];
}

export function lastInch(t, at) {
  // Even on a slow frame the two plates can meet only after the click.
  if (at === null) return [lerp(29, 5, smooth(0, 0.26, t)), 0, 0, 0];
  const q = Math.max(0, t - at);
  const impact = Math.exp(-14 * q);
  return [0, impact * Math.sin(q * 86) * 7, Math.exp(-5 * q), q];
}

export function searching(t) {
  const reach = smooth(0, 0.58, t), settle = smooth(0.56, 0.84, t), away = smooth(0.99, 1.48, t);
  return [lerp(267, 549, reach) - 181 * away, 858 + 106 * (1 - reach) + 9 * settle + 116 * away,
    0.56 + 0.21 * (1 - reach) - 0.09 * settle, 18 * (1 - reach) + 27 * away];
}

const base = `
in vec2 vUv;
out vec4 o;
uniform vec4 uClock,uAction;
uniform sampler2D uPalm,uGrip,uSword,uStage;
mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float glow(vec2 d,float r){return exp(-dot(d,d)/(r*r));}
vec4 pigment(vec4 c){c.rgb=min(c.rgb*pow(max(.012,c.a),-1.18),vec3(c.a));return c;}
vec4 hand(vec2 p,bool lower){
 vec4 c=pigment(texture(uGrip,vec2(p.x/1536.,1.-p.y/1024.),-.28));
 float inside=step(12.,p.x)*step(p.x,1523.)*step(1.,p.y)*step(p.y,1022.);
 return c*inside*(lower?step(512.,p.y):step(p.y,486.));
}
vec3 paper(vec2 p){
 vec2 uv=vec2(p.x/1672.,1.-p.y/941.);
 return texture(uPalm,clamp(uv,.002,.998)).rgb;
}
vec3 through(vec3 bg,vec4 plate){return plate.rgb+bg*(1.-plate.a);}
vec3 outOfFocus(vec2 uv){
 vec3 c=vec3(0.);
 for(int j=0;j<8;j++){
  float a=float(j)*2.39996;
  c+=texture(uStage,.08+.84*uv+.012*sqrt(float(j))*vec2(cos(a),sin(a))).rgb;
 }
 return c/8.;
}
`;

const palm = base + `
void main(){
 float t=uClock.x,aspect=uClock.y,alpha=uClock.z;
 bool loose=uClock.w>.5;
 vec2 screen=vec2(vUv.x,1.-vUv.y)-.5;
 float pan=smoothstep(.0,loose?1.02:1.97,t);
 float span=min(1490.-pan*93.,aspect*810.);
 vec2 p=vec2(833.+32.*pan,453.)+screen*vec2(span,span/aspect);
 // A shared pressure point. Her glove and the brass are a separate layer.
 vec2 pin=vec2(824.,482.);
 float roll=loose?mix(-.077,.027,pan):-.023+.01*pan;
 vec2 q=rotate(roll)*(p-pin)+pin-vec2(0.,uAction.y);
 float sleeve=smoothstep(1340.,1660.,q.x);
 q.y+=sleeve*sin(t*3.6+.019*q.x)*4.;
 vec3 color=paper(q);
 float line=482.-.00086*pow(abs(q.x-812.),2.)-.059*(q.x-812.);
 float band=smoothstep(681.,748.,q.x)*(1.-smoothstep(966.,1024.,q.x));
 float along=clamp((q.x-700.)/300.,0.,1.);
 float hot=loose?(1.-smoothstep(.13,.82,t-along*.23)):uAction.w;
 vec2 d=q-pin;
 vec3 gold=vec3(1.,.53,.14);
 color+=gold*hot*(glow(d,99.)*.21+band*exp(-abs(q.y-line)*.22)*.48);
 if(!loose){
  vec2 v=rotate(.053)*(q-pin+vec2(0.,uAction.x))/.91;
  float gap=uAction.z;
  vec2 left=v+vec2(1102.,456.);
  vec4 steel=hand(left,false);
  steel*=step(left.x,1142.+gap+4.);
  vec2 wood=vec2(362.+(left.y-333.)*.79,550.+(left.x-1142.-gap)*.79);
  vec4 scabbard=pigment(texture(uSword,vec2(wood.x/724.,1.-wood.y/2172.),-.32));
  scabbard*=step(549.,wood.y)*step(240.,wood.x)*step(wood.x,484.);
  color*=1.-.26*glow((v-vec2(0.,-22.))*vec2(.15,1.),45.);
  color=through(through(color,steel),scabbard);
  color+=gold*glow(v,29.)*(.12+.7*hot);
  color+=vec3(.45,.69,1.)*glow(left-vec2(1143.+gap*.65,331.),27.)*.26;
 }
 color*=1.-.14*smoothstep(.2,.76,length(screen));
 o=vec4(color*alpha,alpha);
}`;

const close = base + `
uniform vec2 uAnchor;
void main(){
 float t=uClock.x,aspect=uClock.y,alpha=uClock.z;
 vec2 screen=vec2(vUv.x,1.-vUv.y)-.5;
 // The wide shot centres the brass just left of the lens. Keep that
 // point fixed through the cut and let the approach stop with the click.
 float span=min(1436.,aspect*788.)-42.*smoothstep(.03,.29,t);
 vec2 q=rotate(-.017*(1.-smoothstep(.01,.28,t)))*((screen+.5-uAnchor)*vec2(span,span/aspect));
 q+=vec2(uAction.y*.36,uAction.y);
 vec2 l=q+vec2(1142.+uAction.x,333.);
 vec2 r=q+vec2(42.,814.);
 // He has already opened his bare hand. The other glove in the prologue
 // painting starts at x=509. Continue the wood grain to the edge instead.
 r.x=482.-abs(r.x-482.);
 vec4 hilt=hand(l,false);
 vec4 sheath=hand(r,true);
 vec3 color=mix(vec3(.72,.72,.69),outOfFocus(vUv),.38);
 color=through(through(color,hilt),sheath);
 float light=uAction.z;
 color+=vec3(.72,.88,1.)*glow(q-vec2(0.,-22.),11.)*.32*smoothstep(0.,1.,uAction.x);
 color+=vec3(1.,.64,.29)*light*(1.6*glow(q,49.)+.55*glow(q*vec2(.28,1.),95.));
 color+=vec3(1.,.91,.62)*light*glow(q*vec2(.014,1.),3.);
 color*=1.-.17*smoothstep(.25,.75,length(screen));
 o=vec4(color*alpha,alpha);
}`;

const collar = base + `
uniform vec4 uFinger;
uniform sampler2D uHand,uRobe;
` + gloveSource + `
void main(){
 float t=uClock.x,aspect=uClock.y,alpha=uClock.z;
 vec2 screen=vec2(vUv.x,1.-vUv.y)-.5;
 float span=min(864.,aspect*483.);
 vec2 p=vec2(482.-18.*sin(2.*t),771.)+screen*vec2(span,span/aspect);
 vec2 q=p;
 float breath=sin(3.2*t);
 // The two silk ties move with the breeze, the mask stays put.
 float cord=glow((p-vec2(422.,528.))*vec2(1.6,1.),79.)*smoothstep(359.,533.,p.y);
 q.x+=cord*(8.*breath-4.);
 float pressure=smoothstep(.45,.62,t)*(1.-smoothstep(.9,1.14,t));
 q.x+=4.*pressure*glow(p-uFinger.xy,53.);
 vec4 robe=pigment(texture(uRobe,vec2(q.x/1536.,1.-q.y/1024.),-.23));
 robe*=step(0.,q.x)*step(q.x,790.)*step(0.,q.y)*step(q.y,1023.);
 vec3 bg=outOfFocus(vUv);
 vec3 color=through(bg,robe);
 vec2 d=p-uFinger.xy;
 color*=1.-pressure*.27*glow(d-vec2(-12.,17.),49.);
 vec4 fingers=glove(d*vec2(-1.78,1.78)+uFinger.xy,t);
 color=through(color,fingers);
 color+=vec3(1.,.67,.38)*(.11+.04*breath)*glow(p-vec2(690.,589.),258.);
 o=vec4(color*alpha,alpha);
}`;

function draw(r, key, t, duration, at, page) {
  const tex = r.tex;
  const lapel = key === 'empty-lapel', shut = key === 'home', open = key === 'release';
  const robe = tex['close/farewell'], grip = tex['opening/grip'], sword = tex['haoliang/sword'];
  if (!tex.insert_palm || !grip || !sword || (lapel && (!robe || !tex.insert_tassel))) return;
  const which = lapel ? 'collar' : shut ? 'close' : 'palm';
  const shaders = (r.paperDetails ??= {});
  const shader = (shaders[which] ??= program(r.gl, SH.blit[0], lapel ? collar : shut ? close : palm, which));
  const alpha = smooth(0, 0.13, t) * (1 - smooth(duration - 0.21, duration, t));
  const anchor = shut && page ? r.cam.project(r, MOUTH, page.at(MOUTH)) : null;
  r.full(shader, {
    uAnchor: anchor ? [anchor[0], 1 - anchor[1]] : [0.5, 0.5],
    uClock: [t, r.asp, alpha, open ? 1 : 0],
    uAction: open ? [0, 0, 0, 0] : shut ? lastInch(t, at) : bearing(t, at),
    uPalm: tex.insert_palm.tex,
    uStage: r.bg.tex,
    uSword: sword.tex,
    uGrip: grip.tex,
    uRobe: robe?.tex,
    uHand: tex.insert_tassel?.tex,
    uFinger: searching(t),
  });
}
