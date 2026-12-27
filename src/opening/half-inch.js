// Close-up in the same frame as the shore. The two hands are independent
// transparent illustrations on a single plate. One rigid axis goes through
// the guard, exposed steel and throat, even during impact and recoil.
import { program } from '../gl.js';
import { SH } from '../shaders.js';
import { clamp, lerp, smooth } from '../util.js';

export const CONTACT = 0.18,
  REST = 57;
export function stroke(n, t) {
  if (n === 0) return { gap: lerp(132, 252, smooth(0.94, 1.32, t)), kick: 0, heat: 0 };
  // Accelerate into the wooden stop. The rebound starts at the sound,
  // without easing to a halt just before the two edges meet.
  const u = clamp(t / CONTACT);
  const approach = u * u * (1.8 - 0.8 * u);
  const dt = Math.max(0, t - CONTACT),
    stop = n === 1 ? 33 : 27;
  const kick = Math.exp(-dt * 17) * Math.sin(dt * 97);
  const back = smooth(0.01, 0.15, dt);
  const gap = lerp(lerp(n === 1 ? 252 : REST, stop, approach), REST, back) + kick * 4.5;
  return { gap, kick, heat: t < CONTACT ? 0 : Math.exp(-dt * 7.6) };
}

const macroFS = `
in vec2 vUv;
out vec4 o;
uniform sampler2D uHands,uFar,uBank,uReed;
uniform vec4 uMotion; // distance in plate pixels, shock, intensity, opacity
uniform vec4 uTime;   // world time, aspect ratio, stroke seconds, stroke number

vec4 getLayer(vec2 p,float bottom) {
  vec4 c=texture(uHands,vec2(p.x/1536.,1.-p.y/1024.));
  float mask=step(13.,p.x)*step(p.x,1523.)*step(1.,p.y)*step(p.y,1022.);
  mask*=bottom<.5?step(p.y,486.):step(512.,p.y);
  c.rgb=pow(max(c.rgb,vec3(0.)),vec3(1./2.2));
  c.rgb=min(c.rgb,vec3(c.a));
  return c*mask;
}
float flare(vec2 v){
  return exp(-length(v)*.071)+.86*exp(-abs(v.x)*.009-abs(v.y)*.55)+.62*exp(-abs(v.y)*.014-abs(v.x)*.75);
}
void main(){
  float gap=uMotion.x,kick=uMotion.y,heat=uMotion.z,T=uTime.x,aspect=uTime.y;
  vec2 uv=vec2(vUv.x,1.-vUv.y);
  float span=clamp(1880.+(aspect-1.778)*330.,1450.,1935.);
  float a=.119+.009*sin(T*1.4);
  vec2 q=(uv-vec2(.494,.482))*vec2(1.,1./aspect)*span;
  vec2 v=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
  v+=vec2(kick*5.,4.*sin(T*2.15)-kick*7.);
  // Steadying hand moves much less than the one on the hilt.
  float throat=25.+(gap-57.)*.23;
  vec2 right=v-vec2(throat,0.);
  vec2 left=right+vec2(gap,0.);
  vec4 hand=getLayer(left+vec2(1142.,333.),0.);
  vec4 scabbard=getLayer(right+vec2(32.,814.),1.);
  // The far hills and fingers have different focal planes.
  float radius=length((uv-vec2(.5,.5))*vec2(1.,.85));
  float drift=.011*sin(T*.66);
  vec2 farUV=vec2(.041+.797*uv.x+drift,.98-uv.y*.79);
  vec3 far=texture(uFar,farUV,.94).rgb;
  vec3 rgb=mix(vec3(.14,.31,.35),vec3(.93,.932,.87),smoothstep(.11,.89,far.g));
  rgb*=mix(1.,.54,smoothstep(.45,.87,uv.y));
  vec2 shore=vec2(.057+uv.x*.88+drift*.62, .94-uv.y*.81);
  vec4 ink=texture(uBank,shore,2.28);
  rgb=mix(rgb,vec3(.17,.31,.33)+.25*ink.rgb,smoothstep(.04,.97,ink.a)*.54);
  vec2 grass=vec2(uv.x*.93-drift,.88-uv.y*.77);
  vec4 reed=texture(uReed,grass,2.26);
  rgb=mix(rgb,.24+reed.rgb*.39,.51*reed.a);
  rgb=mix(rgb,vec3(.025,.087,.127),smoothstep(.47,1.,uv.y)*.90);
  rgb*=1.-.29*smoothstep(.19,.70,radius);
  // Six engraved bands follow the same moving wooden cylinder. Gold is
  // brightest on the upper plane, fading to burnished ochre in the shade.
  vec2 z=right;
  float bandY=(z.y+2.)/53.;
  float roundness=sqrt(max(0.,1.-bandY*bandY));
  float bandX=z.x-(1.-roundness)*6.-130.;
  float band=floor(bandX/18.+.5);
  float edge=abs(bandX-18.*band);
  float contour=step(0.,band)*step(band,5.)*(1.-smoothstep(.95,1.,abs(bandY)));
  float mark=(1.-smoothstep(1.95,3.35,edge))*contour;
  float glow=heat*exp(-abs((uTime.z-.18)*36.-band)*.53);
  float spec=exp(-abs(bandY+.48)*6.);
  vec3 gold=vec3(1.,.69,.29)*(.4+.40*roundness+.02*bandY)+vec3(1.,.85,.58)*(.49*spec+.3*glow);
  gold*=1.-smoothstep(1.25,3.,edge)*.4;
  scabbard.rgb=mix(scabbard.rgb,gold,mark*scabbard.a);
  // The steel is occluded by the lip, never drawn on top of the wood.
  rgb=rgb*(1.-hand.a)+hand.rgb;
  rgb=rgb*(1.-scabbard.a)+scabbard.rgb;
  float silver=step(0.,left.x)*step(right.x,0.)*(1.-smoothstep(29.,34.,abs(v.y)));
  rgb+=silver*(.07+.22*heat)*vec3(.74,.94,1.);
  float glimmer=.10+.08*(1.+sin(T*4.));
  rgb+=vec3(.86,.97,1.)*flare(vec2(right.x+4.,v.y+27.))*(glimmer+.83*heat);
  rgb+=vec3(1.,.72,.38)*max(0.,heat)*exp(-length(vec2(right.x-22.,v.y+7.))*.006)*.4;
  rgb+=vec3(1.,.75,.38)*.56*glow*contour*exp(-abs(bandY+.48)*4.);
  rgb*=1.-.22*smoothstep(.44,.75,radius);
  float alpha=uMotion.w;
  o=vec4(rgb*alpha,alpha);
}`;
export function closeBlade(r, scene) {
  // Keep the axis change short: a long dissolve shows a second sword.
  const alpha = scene.reduced ? scene.close : smooth(0.26, 0.74, scene.close);
  if (alpha <= 0.001 || !r.tex['opening/grip'] || !r.tex['haoliang/dawn']) return;
  const gl = r.gl;
  const { gap, kick, heat } = stroke(scene.n, scene.t);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  r.full((r.gripShader ??= program(gl, SH.blit[0], macroFS, 'half inch')), {
    uHands: r.tex['opening/grip'].tex,
    uFar: r.tex['haoliang/dawn'].tex,
    uBank: r.tex['haoliang/bank'].tex,
    uReed: r.tex['haoliang/plumes'].tex,
    uMotion: [gap, scene.reduced ? 0 : kick, scene.reduced ? heat * 0.45 : heat, clamp(alpha)],
    uTime: [scene.age, r.asp, scene.t, scene.n],
  });
}
