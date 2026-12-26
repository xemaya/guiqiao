// The blade has one owner. The shoulder, cuff and gripping fingers are
// measured in the original painting, from the top left. Both feet stay put.
import { program } from '../gl.js';
import { smooth } from '../util.js';
import { pieces } from '../dreams/haoliang/layout.js';
import { elbowAt } from '../drawings/standing.js';

export const GRAB = 0.66, DISTANCE = 70;
const knee = { box: [891, 0, 666, 412], joint: [1317, 122], fingers: [1497, 64], sole: 399, scale: 0.31 };
const up = { box: [88, 414, 629, 527], joint: [516, 543], fingers: [677, 512], sole: 926, scale: 130 / 414 };
const blade = 'haoliang/sword';
const grip = [DISTANCE, 130];
const size = 17.6 / pieces.sword.box[2];
const handle = [362, 2130 - grip[1] / size];

// Solve the shoulder position backwards from the hilt at contact. The two
// poses meet at the same grip and front toe. Only the arm lifts the blade.
export function taking(t) {
  const standing = t >= GRAB;
  const pose = standing ? up : knee;
  const { joint, fingers, sole, scale } = pose;
  const dx = (fingers[0] - joint[0]) * scale, dy = (joint[1] - fingers[1]) * scale;
  const y = (sole - joint[1]) * scale, rise = grip[1] - y;
  const across = Math.sqrt(dx * dx + dy * dy - rise * rise);
  const x = grip[0] - across;
  const lift = smooth(GRAB + 0.04, 1.045, t);
  if (!standing) {
    // Start with a bent arm. A sweep of a straight arm would put the whole
    // forearm through the wooden scabbard halfway through the reach.
    const reach = smooth(0.15, GRAB - 0.015, t);
    const hand = [grip[0] - (1 - reach) * 22, grip[1] - (1 - reach) * 41];
    const elbow = [1415, 108];
    const a = (elbow[0] - joint[0]) * scale, b = (joint[1] - elbow[1]) * scale;
    const [ex, ey] = elbowAt([x, y], hand, Math.hypot(a, b), Math.hypot(dx - a, dy - b));
    const angle = Math.atan2(ey - y, ex - x) - Math.atan2(b, a);
    const bend = Math.atan2(hand[1] - ey, hand[0] - ex) - Math.atan2(dy - b, dx - a);
    return { pose, standing, x, y, hand, angle, forearm: { elbow, ex, ey, bend }, hilt: grip, tilt: 0 };
  }
  const angle = Math.atan2(rise, across) - Math.atan2(dy, dx) + lift * 0.23;
  const c = Math.cos(angle), s = Math.sin(angle);
  const hand = [x + dx * c - dy * s, y + dx * s + dy * c];
  return { pose, standing, x, y, hand, angle, hilt: hand, tilt: lift * 0.21 };
}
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
  }else{
    float x=vPx.x,y=vPx.y;
    bool kneel=uPart<4||uPart==6;
    bool sleeve=uPart==3||uPart==5||uPart==6;
    float edge=kneel ? 1320.-.8*max(0.,y-150.) : 519.-.39*clamp(y-572.,0.,43.)+.60*max(0.,y-643.);
    float cap=1.-smoothstep(9.,41.,abs(y-(kneel?122.:543.)));
    bool arm=x>edge+(sleeve?-5.*cap:4.+5.*cap) && (kneel ? (y>=96.||x>1350.)&&y<209. : (y>=517.||x>551.)&&y<678.);
    if(arm!=sleeve) discard;
    if(uPart==6 && !(x>1404.-.72*(y-108.) && y<128. && (y<117.||x<1421.-1.5*(y-119.)))) discard;
    if(uPart==3 && x>1421. && y<122. && length(vPx-vec2(1415.,108.))>13.) discard;
    if(sleeve && y>(kneel?146.:581.)) {
      // The inside edge of the gauze was painted across the bodice.
      // Feather off those few dark edge pixels when the sleeve lifts.
      c*=smoothstep(0.,8.,x-edge);
      c*=1.-smoothstep(kneel?201.:665.,kneel?209.:678.,y);
    }
  }
  if(uPart!=1&&uBorn<1.){
    // Hand-painted contour revealed from the ground up, without moving it.
    float p=.9-vQ.y+.24*abs(vQ.x-.7)+.084*sin(vQ.x*11.+vQ.y*5.);
    float veil=smoothstep(p-.032,p+.062,uBorn*1.39-.16);
    c.rgb+=vec3(.23,.65,.68)*c.a*(1.-veil)*1.35;
    c*=veil;
  }
  o=c;
}`;
export function drawArrival(r, scene) {
  if (!scene.shaped || scene.close >= 0.999 || scene.n > 1) return;
  const gl = r.gl,
    cam = r.cam,
    p = scene.g.player;
  const program_ = (r.arrivalShader ??= program(gl, VS, FS, 'receive the blade'));
  const dt = scene.sinceBirth;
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
      uBorn: smooth(0.005, 0.31, dt),
    });
    gl.bindVertexArray(r.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };
  const { pose, standing, x, y, angle, forearm, hilt, tilt } = taking(dt);
  const body = (part, a) => place('opening/receive', pose.box, pose.joint, pose.scale, p.x + x, p.y + y, a, part);
  place(blade, pieces.sword.box, handle, size, p.x + hilt[0], p.y + hilt[1], tilt, 1);
  if (forearm) {
    const { elbow, ex, ey, bend } = forearm;
    place('opening/receive', pose.box, elbow, pose.scale, p.x + ex, p.y + ey, bend, 6);
  }
  body(standing ? 5 : 3, angle);
  body(standing ? 4 : 2, 0);
}
