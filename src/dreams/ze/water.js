// 涸辙泽. Paint onto the bed once, after the sand and before the fighters.
// All distances are in world units. The camera may pan, lean, or zoom during
// the shot. Sample only the finished background, never the active target.
import { program } from '../../gl.js';
import { SH, VIEW, NOISE } from '../../shaders.js';
import { frameOf, sizeOf } from '../../figure.js';
import { clamp } from '../../util.js';

function paint(r, key, fs, rect, uniforms) {
  const { gl, cam } = r;
  if (Math.abs(rect[0] + rect[2] * 0.5 - cam.x) > rect[2] * 0.5 + r.halfW / cam.zoom + 90) return;
  const q = (r.P[key] ??= program(gl, SH.mist[0], fs, key));
  q.use({ uCamP: r.camP(1), uRes: [r.halfW, r.halfH], uRect: rect, uSky: r.bg.tex, uTime: r.t, ...uniforms });
  gl.bindVertexArray(r.empty);
  // Keep source alpha for the colour blend. The sea, wet mud and flood
  // are scenery, not silhouettes in the ink pass. Restore the actor mask
  // even if the draw aborts. Normal frames keep the original bloom input.
  if (!r.inkPass) return gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.colorMask(true, true, true, false);
  try {
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  } finally {
    gl.colorMask(true, true, true, true);
  }
}

const sheet = `
${VIEW.replaceAll('uCam', 'uCamP')}
in vec2 vW,vQ;
out vec4 outColor;
uniform float uTime;
uniform sampler2D uSky;
${NOISE}
float sat(float x) { return clamp(x,0.,1.); }
float thin(float x,float w) {
  return 1.-smoothstep(w*.16,w,abs(x));
}
vec3 reflected(vec2 p){
  vec2 uv=project(p)*.5+.5;
  return texture(uSky,clamp(uv,vec2(.001),vec2(.999))).rgb;
}
// Long flecks of broken light; advection moves the short waves, while
// the long waves stay put. This keeps the shore from crawling.
vec3 current(vec2 p, float t) {
  vec2 q=p*vec2(.018,.163);
  float a=vn(q*.62+vec2(.18*t,-.4*t))-.5;
  float b=vn(q*vec2(2.1,1.83)+vec2(-t*.65,.87*t)+a*.7)-.5;
  float c=vn(q*vec2(.75,4.3)+vec2(t*.25,-t*.73)+b)-.5;
  return vec3(a,b,c);
}
`;

// The wet sand of a cracked vein and the running water under the sluice
// have the same sky. The advancing bank, speed and depth are different.
const shallows =
  sheet +
  `
uniform vec4 uPatch;  // centre x, waterline y, half length, depth
uniform vec3 uFlow;   // coverage, integrated current, opening radius
uniform vec2 uPosts;
uniform vec4 uStone;
uniform sampler2D uDelta;
void main() {
  vec2 p=vW-uPatch.xy;
  float w=uPatch.z, h=uPatch.w;
  float k=uFlow.x;
  float running=step(.001,uFlow.y);
  float t=uTime;
  vec2 s=vec2(mix(p.x,vW.x-uPosts.x,running)+uFlow.y,-p.y);
  vec3 wave=current(s,t);
  float bank=vn(vW*vec2(.031,.18))-.5;
  float seam=vn(vW*vec2(.012,.061)+8.4)-.5;
  float u=p.x/w;
  float endRun=smoothstep(0.,.16,1.-abs(u));
  float span=mix(sqrt(max(0.,1.-u*u)),endRun,running);
  float edge=span*(h*(.86+seam*.46+.22*bank)+wave.y*1.8);
  float d=-p.y+2.1*wave.x+wave.z+seam*2.;
  float behind=d + span*(2.+running*(3.+k*8.))+.8*wave.z;
  float shore=min(behind,edge-d);
  float cover=smoothstep(-2.,.8,shore)*smoothstep(.0,.07,span);
  float damp=smoothstep(-7.,0.,shore)*smoothstep(.0,.1,span);
  float z=sat(d/h);
  vec3 sky=reflected(vec2(vW.x+wave.y*9.,uPatch.y+abs(d)*2.5+wave.x*16.));
  vec3 colour=mix(vec3(.053,.24,.29),vec3(.008,.084,.111),z);
  colour=mix(colour,sky*vec3(.43,.78,.77),.21+.31*exp(-z*6.));
  // The pillars meet their mirrors where the stream passes the lock.
  if(running>.5 && d>0.){
    float dx=vW.x-uPosts.x, drift=(wave.x+wave.z*.6)*(4.+d*.27);
    bool slot=abs(dx)<220.;
    float u=(slot?(abs(dx+drift)-96.)/66.:(vW.x-uPosts.y+drift)/56.);
    float v=slot?(700.-2.6*d+6.*wave.y)/774.:(189.-1.84*d+6.*wave.y)/231.;
    if(abs(u)<.5 && v>0. && v<1.){
      vec4 post=textureLod(uDelta,uStone.xy+vec2(u+.5,v)*uStone.zw,.84);
      vec3 image=post.rgb*vec3(.56,.69,.79);
      colour=mix(colour,image,post.a*(1.-smoothstep(.04,1.,z))*.64);
    }
  }
  float l=wave.x*.6+wave.y*.62+wave.z*.27;
  colour+=vec3(.052,.106,.10)*l;
  float white=smoothstep(.27,.55,l)*(.41+.57*wave.y)+thin(behind-.6,1.8)*(.45+.41*wave.y);
  float foam=thin(edge-d-1.2,1.9)*(.24+.45*bank);
  float pulse=length(vec2(p.x,(p.y+h*.3)*3.))-uFlow.z;
  white+=thin(pulse,2.)*.42*sat(1.-uFlow.z/w);
  colour+=vec3(.57,.76,.74)*(white+foam);
  float alpha=sat(k*(cover*.61+damp*.36));
  vec3 c=mix(vec3(.053,.069,.057),max(colour,vec3(.001)),cover);
  outColor=vec4(c*alpha,alpha);
}`;

export function wetSand(r, x, y, half, depth, coverage, age) {
  if (coverage < 0.01) return;
  const w = half * (0.52 + 0.48 * clamp(age * 3.2));
  paint(r, 'wetSand', shallows, [x - w - 2, y - depth * 1.65 - 10, w * 2 + 4, depth * 1.65 + 22], {
    uPatch: [x, y, w, depth],
    uFlow: [coverage, 0, Math.min(half, age * 250)],
    uDelta: r.cast('delta'),
  });
}

export function spillway(r, gate) {
  const { x, flow: k } = gate;
  if (k < 0.005) return;
  const left = gate.front,
    right = x + 1100,
    h = 20 + 77 * k;
  paint(r, 'wetSand', shallows, [left, -h * 1.6 - 12, right - left, h * 1.6 + 46], {
    uPatch: [(right + left) * 0.5, 2 + 3 * k, (right - left) * 0.5, h],
    uFlow: [clamp(k * 5), gate.stream, (right - left) * 0.5],
    uPosts: [gate.x, gate.pier],
    uDelta: r.cast('delta'),
    uStone: region('delta', 'lock.post'),
  });
}

// 幻海. The sand remains visible as the water rises. Shafts and the foam
// comb are behind his body, even when he is aiming the red attack.
const depth =
  sheet +
  `
uniform vec3 uSea;
void main(){
  float x=vW.x-uSea.x,t=uTime;
  float crest=uSea.y+sin(x*.008+t*1.31)*10.+sin(x*.023-t*1.71)*4.;
  float d=crest-vW.y;
  if(d < -11.)discard;
  float f=vn(vec2(x*.017-t*.5,d*.056+t*.2))-.5;
  d+=f*6.;
  float mask=smoothstep(-1.6,1.6,d);
  float z=smoothstep(0.,725.,d);
  float floorMix=1.-smoothstep(-68.,3.,vW.y);
  vec3 c=mix(vec3(.12,.48,.50),vec3(.003,.046,.096),z);
  vec2 pencil=vec2((x-d*.28)*.008+.34*sin(vW.y*.004+t*.37),t*.13+vW.y*.0007);
  float beam=vn(pencil)*.61+vn(2.2*pencil+2.)*.26+vn(4.7*pencil)*.13;
  c+=vec3(.30,.59,.61)*smoothstep(.32,.91,beam)*(1.-z*.88);
  float a=(.31+z*.19+floorMix*.25)*mask;
  // Refraction makes a net on the pale bed. It disappears into the depths.
  if(vW.y<15.){
    vec2 sand=vec2(x*.013,vW.y*.034);
    float w=vn(sand+vec2(t*.27,0.));
    float h=vn(sand*1.36+vec2(0.,t*.31)+w*1.35);
    float lattice=thin(w-.5,.076)*.73+thin(h-.44,.052)*.36;
    c+=vec3(.11,.28,.25)*lattice*exp(-abs(vW.y)*.008);
    c=mix(c,vec3(.008,.093,.125),floorMix*.45);
  }
  if(d<110.){
    vec3 n=current(vec2(x,d),t);
    float curl=thin(d-2.-n.z*4.,3.8)*(.43+.54*n.y);
    float foam=thin(d-7.-f*11.,6.)*smoothstep(-.2,.41,n.y+n.z*.41);
    float gold=smoothstep(.13,.52,n.x+n.y*.56)*exp(-max(d,0.)*.041);
    c+=vec3(.68,1.,.95)*(curl+foam+gold*.9);
    a+=.58*sat(curl+foam+gold)+.22*exp(-abs(d)*.12);
  }
  float opacity=sat(a)*smoothstep(.01,.35,uSea.z);
  outColor=vec4(c*opacity,opacity);
}`;
export function phantomSea(r, boss) {
  if (boss.sea < 0.01) return;
  const [a, b] = boss.lock,
    level = -40 + 600 * boss.sea;
  paint(r, 'phantomSea', depth, [a - 1250, -1200, b - a + 2500, level + 1240], { uSea: [boss.mid, level, boss.sea] });
}

// Atlas positions can differ between the two builds.
function region(sheet, pose) {
  const [w, h] = sizeOf(sheet),
    [a, b, c, d] = frameOf(sheet, pose).r;
  return [a / w, 1 - b / h, c / w, -d / h];
}

// The three notes travel through the same field as the rain. A disturbance
// bends the sky, the lamp and the borrowed face at once.
const mirror =
  sheet +
  `
uniform vec4 uBasin; // centre, reach, presence of the reflection, rainfall
uniform vec3 uLamp,uTaps;
uniform sampler2D uMan;
uniform vec4 uPose;
vec2 drop(vec2 p,float t){
  // Each impact has time to die out before the next one falls.
  vec2 tile=vec2(124.,49.);
  vec2 cell=floor(p/tile);
  float seed=h21(cell+1.75);
  float phase=fract(t*(.41+.19*seed)+h21(cell+14.34));
  vec2 impact=(vec2(seed,h21(cell+37.))-.5)*vec2(45.,26.);
  vec2 v=(fract(p/tile)-.5)*tile-impact;
  float r=length(v*vec2(1.,3.85+1.5*seed));
  float age=phase*1.72;
  float front=r-sqrt(age)*(23.+10.*seed);
  float ring=thin(front,2.8)-.52*thin(front+3.2,3.3)+.43*thin(front+7.,2.7);
  float fade=sat(1.-age)*smoothstep(0.,.07,age);
  float bead=thin(r,4.)*sat(1.-age*13.);
  float arc=.38+.61*abs(v.y)*4./(2.+r);
  return vec2((thin(front,2.25)+.26*thin(front+6.,2.25))*fade*arc+bead,ring*fade);
}
vec2 knock(vec2 p, float age, float volume){
  float a=sat(age/1.48);
  vec2 v=(p-vec2(-63.,65.))*vec2(1.,3.45);
  float d=length(v)-(18.+285.*a*(1.38-a*.42));
  float fade=(1.-a)*(1.-a)*volume;
  float turn=sin(d*.39)*exp(-abs(d)*.048);
  float arc=thin(d,4.2)+.44*thin(d+10.,3.)+.22*thin(d+27.,5.);
  return vec2(arc*.68,turn*2.1)*fade;
}
void main(){
  float t=uTime;
  vec2 p=vec2(vW.x-uBasin.x,-vW.y);
  float k=uBasin.y,person=uBasin.z;
  float d=max(p.y,0.);
  vec3 n=current(p,t);
  // Islands of pale sand intrude from both edges. The far edge is always
  // attached to the walking surface; wet soil darkens ahead of the water.
  float drift=vn(p*vec2(.01,.034)+4.)-.5;
  float grain=vn(p*vec2(.044,.184))-.5;
  float curl=drift*84.+grain*17.+7.*n.x;
  float back=p.y+1.1+1.4*n.y+drift*.9;
  float left=195.+1.52*d+65.*sin(d*.043-1.5)+38.*sin(d*.094)+86.*thin(d-109.,99.);
  float right=264.+1.29*d+52.*sin(d*.068+.25)-34.*cos(d*.108);
  float bank=min(p.x+left*k,right*k-p.x)+curl;
  bank=min(bank,(440.*k-d)*1.48+drift*56.);
  // The depression around the fish fills before the last pool.
  float river=smoothstep(535.,960.,-p.x+drift*122.+grain*43.)*(1.-smoothstep(2610.,3180.,-p.x));
  if(river>.01)bank=max(bank,river*(105.+232.*uBasin.w)-d+curl-82.*(1.-river));
  // The first drops bead on the flats, then fill the low ground.
  float flats=vn(p*vec2(.0026,.009)+56.);
  float outlying=(drift*.70+grain*.24+flats*.46-.34)*100.;
  float side=max(bank,outlying);
  float wet=smoothstep(-24.,4.,side)*smoothstep(-1.,.5,back);
  float edge=min(side*.29,back);
  float coverage=smoothstep(-1.35,1.6,edge);
  float soil=(.70+.14*flats)*uBasin.w*smoothstep(-.9,1.,p.y);
  float strata=vn(p*vec2(.032,.36)+.7*drift);
  vec3 earth=mix(vec3(.12,.135,.135),vec3(.39,.35,.267),flats*.5+.38*strata+.21*grain);
  earth*=1.-.47*wet;
  if(edge < -2.){
    float a=soil+wet*.14*uBasin.w;
    outColor=vec4(earth*a,a);
    return;
  }
  vec2 drops=drop(p+21.,t)+drop(p*.78+71.,t*.86+4.)*.43;
  vec2 ripples=knock(p,uTaps.x,.68)+knock(p,uTaps.y,.73)+knock(p,uTaps.z,1.13);
  vec2 surface=drops*uBasin.w+ripples;
  float wave=n.x+.51*n.y+.31*n.z;
  float spread=.61+.73*smoothstep(0.,240.,d);
  vec2 warp=(vec2(wave*5.,(n.x+.6*n.z)*2.1)+surface.y*vec2(4.9,3.7))*spread;
  vec2 s=vec2(vW.x,d*1.36)+warp*(2.4+1.6*river);
  vec3 sky=reflected(s);
  float z=smoothstep(0.,330.,d);
  vec3 pool=mix(vec3(.077,.22,.235),vec3(.012,.075,.092),z);
  float lens=.19+.48*exp(-d*.014)+.27*river;
  vec3 water=mix(pool,sky*vec3(.78,.94,.88),lens)+vec3(.035,.057,.05)*wave;
  water+=vec3(.036,.076,.064)*(drift*.55+n.x*.22);
  float shallow=1.-smoothstep(0.,47.,side);
  water=mix(water,vec3(.27,.30,.24)+drift*.08,shallow*.44);
  // The man has no counterpart above the water. He is a reflection, upside
  // down and facing the arrival bank. Use the same bowl and hand as in court.
  vec2 q=(p+warp-vec2(9.,15.))/vec2(245.,180.);
  vec2 uv=vec2(.5-q.x,1.-q.y);
  if(person>.001 && min(uv.x,uv.y)>0. && max(uv.x,uv.y)<1.){
    vec4 man=textureLod(uMan,uPose.xy+uv*uPose.zw,max(0.,log2(abs(uPose.z)*float(textureSize(uMan,0).x)/278.)));
    vec3 pigment=man.rgb/max(.006,man.a);
    float l=dot(pigment,vec3(.31,.58,.11));
    float ink=smoothstep(.10,.94,person*1.31+drift*.30+n.y*.4);
    vec3 image=mix(vec3(.003,.014,.023),vec3(.59,.76,.75),sat(l*1.13));
    image+=.42*max(vec3(0),pigment-l);
    float brush=.74+.23*n.y-.30*abs(surface.y)-.084*thin(n.z-.02,.1);
    water=mix(water,image,ink*man.a*sat(brush));
  }
  // Only a single trembling amber spark is left of 宵烛.
  vec2 lamp=p+warp-uLamp.xy;
  float spot=length(lamp*vec2(.77,1.));
  float glow=exp(-spot*.065)*.42+exp(-spot*.39)*1.9;
  glow+=.38*thin(lamp.x,12.+n.x*10.)*thin(lamp.y,56.)*smoothstep(.1,.45,wave);
  water+=vec3(1.,.55,.17)*glow*uLamp.z;
  float silk=smoothstep(.36,.73,wave*.62+n.z*.65)*(.32+.32*drift);
  float lip=thin(back-1.,1.95)*(.25+.22*n.z);
  float sand=thin(edge-2.,1.42)*smoothstep(-.12,.35,n.x+grain);
  water+=vec3(.59,.81,.81)*(silk+lip+.25*sand+surface.x*(.41+n.x*.33));
  float opacity=mix(soil+.14*wet*uBasin.w,(.986-shallow*.18)*uBasin.w,coverage);
  outColor=vec4(max(mix(earth,water,coverage),vec3(0.))*opacity,opacity);
}`;
export function rainWater(r, pool) {
  const { x, k, rain, form, taps, lamp } = pool;
  if (rain < 0.005 && k < 0.005) return;
  const [lx, ly] = lamp?.lamp() || [x, 82];
  const reach = r.halfW / r.cam.zoom + 100,
    below = Math.max(500, r.halfH / r.cam.zoom - r.cam.y + 120);
  paint(r, 'rainWater', mirror, [r.cam.x - reach, -below, reach * 2, below + 10], {
    uBasin: [x, k, form, rain],
    uLamp: [clamp(lx - x, -333, 292), clamp(ly * 0.73, 72, 118), (lamp?.alpha || 0) * k],
    uTaps: taps,
    uMan: r.cast('people'),
    uPose: region('people', pool.beat > 0.34 ? 'yin.sit1' : 'yin.sit0'),
  });
  const bank = { alpha: rain * k, sway: 0.33, tint: [0.71, 0.8, 0.82, 1] };
  r.sprite('marsh_bank', x - 555, -14, 412, 87, 1, bank);
  r.sprite('marsh_shoal', x + 231, -9, 380, 52, 1, bank);
  r.sprite('marsh_shoal', x - 619, -164, 323, 46, 1, { ...bank, flip: true, alpha: k * 0.91 });
  r.sprite('marsh_bank', x + 196, -238, 386, 90, 1, { ...bank, flip: true, tint: [0.38, 0.49, 0.52, 1] });
}
