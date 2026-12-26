// Keep the approved portrait intact. The sun on the brass mouth, the
// distant mist and the butterflies run in real time, separately from the ink.
import { program } from '../gl.js';
import { SH } from '../shaders.js';
import { smooth } from '../util.js';
import { wing } from './wings.js';

const paint = `
in vec2 vUv;out vec4 o;
uniform sampler2D uPortrait;
uniform float uTime,uAspect,uLeave;
uniform vec4 uFrame;
vec3 art(vec2 p){return texture(uPortrait,vec2(p.x,1.-p.y)).rgb;}
float glint(vec2 at){
  vec2 z=abs(at);
  return .85*exp(-730.*length(z))+.22*exp(-z.x*39.-z.y*813.)+.21*exp(-z.x*728.-z.y*88.);
}
void main(){
 vec2 q=vec2(vUv.x,1.-vUv.y);
 vec2 p=q*uFrame.zw+uFrame.xy;
 vec3 col=art(clamp(p,.0001,.9999));
 vec3 paper=art(vec2(.12+.16*q.x,.09+.26*q.y));
 if(uAspect<1.12)col=mix(col,paper,smoothstep(.73,1.,p.y));
 if(uAspect>2.03)col=mix(paper,col,smoothstep(-.006,.16,p.x));
 // Thin gold returning across the half-inch of exposed steel.
 vec2 mouth=(p-vec2(.565,.815))*vec2(1.77778,1.);
 float sweep=sin(uTime*.81-1.35);
 float fire=.13+.87*pow(max(sweep,0.),6.);
 col+=glint(mouth)*fire*vec3(1.,.82,.51);
 // Low warm haze moving over the small bridge within the sleeve.
 vec2 mist=p-vec2(.74+.029*sin(.49*uTime),.613);
 col+=vec3(.086,.092,.083)*exp(-dot(mist*vec2(8.,31.),mist*vec2(8.,31.)))*(.67+.33*sin(.82*uTime));
 vec2 edge=abs(q-.5)*2.;
 col*=1.-.05*dot(edge,edge);
 float fade=smoothstep(.0,.38,uLeave);
 if(fade>0.){
   vec2 u=(q-vec2(.24,.54))*vec2(uAspect,1.);
   float ink=length(u)+.068*sin(21.*u.y+sin(u.x*8.))+.042*sin(19.*u.x-u.y*14.);
   col=mix(col,paper,smoothstep(ink-.14,ink+.44,uLeave*max(1.25,uAspect)*1.28)*fade);
 }
 o=vec4(pow(max(col,vec3(0)),vec3(1./2.2)),1.);
}`;

// [source left, top, width, height], also used for the insect positions.
export function portraitFrame(a, t, leave = 0) {
  const ratio = 1672 / 941;
  if (a < 1.12) {
    const h = 1 / 0.598,
      w = Math.min(1, (a * h) / ratio);
    return [Math.min(1 - w, 0.604 - w * 0.36), 0, w, h];
  }
  const scale = 1.012 + 0.007 * Math.sin(t * 0.34) + leave * 0.032,
    h = Math.min(1, ratio / Math.min(2.03, a)) / scale,
    w = (a * h) / ratio;
  return [(1 - w) * (w > 1 ? 1 : 0.613), (1 - h) * 0.46, w, h];
}

export function front(g) {
  const r = g.r,
    plate = r.tex['opening/portrait'];
  if (g.mode !== 'title' || g.book.end || !plate) return false;
  const gl = r.gl,
    screen = g.ui.titleScreen;
  const t = screen?.reduced ? 0 : g.t - (screen?.since || 0);
  const exit = screen?.leaving !== undefined ? smooth(0, 0.52, g.t - screen.leaving) : 0;
  const frame = portraitFrame(r.asp, t, exit);
  r.to(null);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  r.full((r.frontShader ??= program(gl, SH.blit[0], paint, 'opening portrait')), {
    uPortrait: plate.tex,
    uTime: t,
    uAspect: r.asp,
    uFrame: frame,
    uLeave: exit,
  });
  if (!screen?.reduced) {
    const [x0, y0, w, h] = frame;
    const land = (x, y, s, spin, tilt, bank, alpha = 1) =>
      wing(r, (x - x0) / w, (y - y0) / h, (s * r.W) / w, spin, tilt, bank, alpha * (1 - exit), 0.014);
    const a = t * 0.51;
    land(
      0.467 + 0.024 * Math.sin(a * 0.87),
      0.406 + 0.019 * Math.sin(a * 1.48) + 0.008 * Math.cos(t * 2.8),
      0.023,
      7 * t,
      0.68 + 0.2 * Math.cos(a),
      0.58,
    );
    land(
      0.888 + 0.026 * Math.sin(a + 0.6),
      0.703 + 0.018 * Math.sin(a * 2.5) + 0.01 * Math.cos(t * 1.7),
      0.019,
      9 * t + 1.6,
      -0.43 + 0.4 * Math.sin(a),
      -0.41,
      0.89,
    );
    land(
      0.081 + 0.017 * Math.cos(a),
      0.661 + 0.018 * Math.sin(a * 1.1) + Math.sin(t * 2.3) * 0.006,
      0.016,
      t * 8 + 0.5,
      0.48 + 0.34 * Math.sin(t),
      0.21,
      0.82,
    );
  }
  return true;
}
