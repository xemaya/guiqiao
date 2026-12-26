// The only owner of the sword while she takes it from the shoal.
// Measurements are in the original plates, top-left origin. The third
// pose has a closed fist at (677,512). It is the lift pivot for both pieces.
import { program } from '../gl.js';
import { smooth } from '../util.js';
import { SWORD } from '../dreams/learn/place.js';
import { pieces } from '../dreams/haoliang/layout.js';

const poses = [
  { box: [83, 77, 595, 335], pin: [437, 399], scale: 0.317 },
  { box: [891, 0, 666, 412], pin: [1280, 399], scale: 0.342 },
  { box: [88, 414, 629, 527], pin: [454, 926], scale: 70 / 223 },
  { box: [894, 413, 496, 528], pin: [1252, 927], scale: 0.318 },
];
const VS = `
uniform vec4 uCrop,uPivot,uCam;
uniform vec2 uPlace,uHalf;
out vec2 vPx,vQ;
void main(){
 vec2 p=vec2[6](vec2(0.,0.),vec2(1.,0.),vec2(1.,1.),vec2(0.,0.),vec2(1.,1.),vec2(0.,1.))[gl_VertexID];
 vQ=p;
 vPx=uCrop.xy+p*uCrop.zw;
 float a=uPivot.w,c=cos(a),s=sin(a);
 vec2 d=(vPx-uPivot.xy)*vec2(1.,-1.)*uPivot.z;
 vec2 w=uPlace+mat2(c,s,-s,c)*d;
 vec2 xy=(w-uCam.xy)*uCam.z;
 float C=cos(uCam.w),S=sin(uCam.w);
 gl_Position=vec4(mat2(C,S,-S,C)*xy/uHalf,0.,1.);
}`;
const FS = `
uniform sampler2D uTex;
uniform vec2 uPlate;
uniform float uBorn;
uniform int uPart;
in vec2 vPx,vQ;out vec4 o;
float grain(vec2 p){return fract(sin(dot(p,vec2(18.4,92.26)))*4137.24);}
void main(){
  vec2 uv=vPx/uPlate;
  vec4 c=texture(uTex,vec2(uv.x,1.-uv.y),-.32);
  if(c.a<.01) discard;
  c.rgb=min(c.rgb*pow(c.a,-1.18),vec3(c.a));
  if(uPart==1){
    // Six rings, kept on the same wood when the blade turns.
    float b=(vPx.y-648.)/35.5, k=floor(b+.5);
    if(k>=0.&&k<6.){
      float a=1.-smoothstep(.07,.18,abs(k-b));
      c.rgb=mix(c.rgb,vec3(.9,.57,.2)*c.a,a*.91);
    }
  }else if(uPart==2){
    // The fingers come over the front of the scabbard.
    float d1=length((vPx-vec2(1244.,628.))/vec2(28.,15.));
    float d2=length((vPx-vec2(1294.,633.))/vec2(22.,15.));
    c*=1.-smoothstep(.6,1.,min(d1,d2));
  }else if(uBorn<1.){
    // Hand-painted contour revealed from the ground up, without moving it.
    float p=.9-vQ.y+.24*abs(vQ.x-.7)+.084*sin(vQ.x*11.+vQ.y*5.);
    float veil=smoothstep(p-.032,p+.062,uBorn*1.39-.16);
    c.rgb+=vec3(.23,.65,.68)*c.a*(1.-veil)*1.35;
    c*=veil;
  }
  o=c;
}`;
export function drawArrival(r, scene) {
  if (!scene.shaped || scene.close >= 0.999) return;
  const gl = r.gl,
    cam = r.cam,
    p = scene.g.player;
  const program_ = (r.arrivalShader ??= program(gl, VS, FS, 'receive the blade'));
  const dt = scene.sinceBirth;
  const rest = scene.n > 1;
  const i = rest ? 3 : dt < 0.374 ? 0 : dt < 0.657 ? 1 : 2;
  const body = poses[i];
  const blade = 'haoliang/sword';
  const place = (key, box, pin, scale, x, y, a, part) => {
    const pat = r.tex[key];
    if (!pat) return;
    program_.use({
      uTex: pat.tex,
      uCrop: box,
      uPlate: [pat.w, pat.h],
      uPivot: [...pin, scale, a],
      uCam: [cam.x, cam.y, cam.zoom, cam.roll],
      uPlace: [x, y],
      uHalf: [r.halfW, r.halfH],
      uPart: part,
      uBorn: smooth(0.005, 0.25, dt),
    });
    gl.bindVertexArray(r.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };
  const drawBody = (layer = 0) => place('opening/receive', body.box, body.pin, body.scale, p.x, p.y, 0, layer);
  if (rest) {
    drawBody();
    place(blade, pieces.sword.box, [362, 317], 0.064, p.x + 16, p.y + 93, -1.41, 1);
    drawBody(2);
    return;
  }
  const lift = smooth(0.71, 1.07, dt);
  const [, , w, h] = pieces.sword.box,
    scale = 17.6 / w;
  // Keep the hilt planted until the fist closes. The wrist and sword
  // lift together about the shoulder. No second sword on the belt.
  const y = 130 + lift * 12,
    angle = lift * 0.164;
  const x = SWORD - lift * 3;
  place(blade, pieces.sword.box, [362, 40 + h - 130 / scale], scale, x, p.y + y, -lift * 0.17, 1);
  if (i === 2) {
    place('opening/receive', body.box, [677, 512], body.scale, x, p.y + y, angle * 0.29, 0);
  } else drawBody();
}
