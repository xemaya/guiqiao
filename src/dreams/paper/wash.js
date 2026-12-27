// Paint held in the fibres of 齐物纸. The buildings remain in their own
// parallax layers. Only the wet boundary travels in the plane of the hand.
import { program } from '../../gl.js';
import { NOISE, SH } from '../../shaders.js';
import { PAINT, solid } from '../../figure.js';
import { M, STRIDE } from '../../batch.js';
import { hash, smooth } from '../../util.js';

const wash = `
in vec2 vQ,vUv;
out vec4 o;
uniform sampler2D uArt;
uniform vec4 uRect,uCamP,uView,uStain,uCut,uFeet;
uniform vec3 uHue;
uniform float uWet;
${NOISE}

float reserve(vec2 d){
  d/=vec2(125.,173.);
  return exp(-dot(d,d));
}
void main(){
  vec2 local=(uRect.xy+vQ*uRect.zw-uCamP.xy)*uCamP.z;
  float a=uCamP.w-uView.w;
  vec2 p=uView.xy+mat2(cos(a),sin(a),-sin(a),cos(a))*local/uView.z;
  vec2 grain=p*vec2(.009,.026);
  float fold=vn(grain)*.66+vn(grain*2.69)*.34-.5;
  float fibre=vn(p*vec2(.042,.31))-.5;
  vec4 paint=texture(uArt,vUv);
  if(paint.a<.006)discard;
  vec3 rgb=min(vec3(1.),paint.rgb*pow(max(.015,paint.a),-2.2));
  float lum=dot(rgb,vec3(.32,.56,.12));
  vec2 edge=min(vQ,1.-vQ);
  float mask=smoothstep(0.,.09+fold*.08,min(edge.x,edge.y));
  float alpha=uStain.w;
  if(uStain.z<0.){
    // The underside of the old arch dissolves into the same shallows as the feet.
    mask*=smoothstep(-19.,45.,p.y+fold*33.+fibre*6.);
    alpha*=.92-.64*uWet;
  }else{
    vec2 d=abs(p-uStain.xy);
    // A brush pulls along the tear first. Colour soaks upward more slowly.
    float arrive=d.x*.00052+d.y*.00104-.12*fold-.03*fibre;
    float age=uStain.z-arrive;
    float spread=smoothstep(-.045,.22,age);
    float ink=1.-smoothstep(.035,.14,abs(age-.09));
    mask*=spread;
    alpha*=1.+.16*ink;
    if(uCut.z>=0.){
      vec2 fault=abs(p-uCut.xy);
      float dry=uCut.z-.00037*fault.x-.00051*fault.y+fold*.084+fibre*.022;
      mask*=1.-smoothstep(-.02,.14,dry);
    }
    float height=p.y+fold*61.+fibre*9.;
    mask*=smoothstep(-25.,66.,height)*(1.-smoothstep(247.,403.,height));
    // Preserve pale breathing room around both silhouettes and the blade.
    float clear=max(reserve(p-uFeet.xy),reserve(p-uFeet.zw));
    mask*=1.-.74*clear;
  }
  float opacity=clamp(alpha*mask*paint.a,0.,1.);
  vec3 col=mix(vec3(lum),rgb,.74)*uHue+vec3(.028,.031,.033);
  o=vec4(col*opacity,opacity);
}`;

const hues = {
  tai: [1.02, 0.82, 0.68], deng: [0.65, 0.8, 0.91], yun: [0.63, 0.78, 0.83],
  sha: [0.91, 0.7, 0.52], yu: [0.6, 0.78, 0.7], cheng: [0.76, 0.57, 0.49],
};

export function imprint(r, page, name, rect, depth, alpha, id, flip, uv) {
  const image = r.tex[name], stain = page.stains[id], cut = stain?.cut;
  if (!image || alpha < 0.01 || (id && !stain) || (cut && page.t - cut.at > 0.92)) return;
  const cam = r.cam, cp = r.camP(depth), [x, y, w, h] = rect;
  if (Math.abs(x + w / 2 - cp[0]) > w / 2 + 1.08 * r.halfW / cp[2]) return;
  const p = page.g.player, b = page.opponent;
  const gl = r.gl;
  const pass = (r.paperInk ??= program(gl, SH.sprite[0], wash, 'paper memories'));
  pass.use({
    uRect: [x, cp[1] + (y - cam.y) * cam.zoom / cp[2], w, h],
    uCamP: cp,
    uRes: [r.halfW, r.halfH],
    uUV: uv || [0, 0, 1, 1],
    uFlip: flip ? 1 : 0,
    uArt: image.tex,
    uView: [cam.x, cam.y, cam.zoom, cam.roll],
    uStain: stain ? [stain.x, stain.y, page.t - stain.began, alpha] : [0, 0, -1, alpha],
    uCut: cut ? [cut.x, cut.y, page.t - cut.at, 0] : [0, 0, -1, 0],
    uFeet: [p.x, p.cy, b.x, b.cy],
    uWet: page.wet,
    uHue: hues[id] || [0.52, 0.59, 0.62],
  });
  gl.bindVertexArray(r.empty);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
}

// Borrow only the silhouette of the actual drawn poses. No second rig
// update, duplicate trail, weapon flash or access to the gameplay RNG.
export function reflection(back, actors, t, wet, player, foe) {
  const d = actors.d, color = [0.068, 0.096, 0.11, 0];
  for (let i = 0; i < actors.n * STRIDE; i += STRIDE * 3) {
    const m = d[i + 10];
    if (m !== PAINT.hero && m !== PAINT.last) continue;
    if (Math.min(d[i + 1], d[i + 1 + STRIDE], d[i + 1 + 2 * STRIDE]) > 132) continue;
    if (back.n + 3 > back.max) break;
    for (let j = i; j < i + 3 * STRIDE; j += STRIDE) {
      const y = Math.max(0, d[j + 1]);
      const drift = Math.sin(y * 0.24 - t * 2.7) * (0.3 + y * 0.036);
      color[3] = d[j + 9] * (0.068 + wet * 0.154) * (1 - smooth(8, 132, y));
      back.v(d[j] + drift, -2 - y * 0.74, 0, 0, d[j + 4], d[j + 5], color, solid(m), 0);
    }
  }
  if (wet < 0.02) return;
  for (let i = 0; i < 13; ++i) {
    const y = -5 - 80 * hash(i + 145);
    const x = i % 2 ? player.x : foe.x;
    back.quad(x + hash(i * 9.7) * 226 - 113, y, 82 + hash(i + 16) * 83, 1.1 + hash(i + 51) * 2.4,
      0.006, [0.93, 0.95, 0.94, 0.52 * wet], M.INK, 0, i * 2.6);
  }
}
