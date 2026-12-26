// Two hinged, slightly cambered pairs of wings. Each wing has a narrow
// rigid root, a bending tip and a small phase lag on the trailing edge.
// Positions are in screen fractions measured downwards from the top left.
import { program } from '../gl.js';

const cells = 12;
const wingVS = `
out vec2 vUV;
out float vLight;
uniform vec4 uPlane;
uniform vec4 uFlight;
void main(){
 const vec2 vertex[6]=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1));
 int cell=gl_VertexID/6;
 vec2 st=(vec2(cell%24,cell/24)+vertex[gl_VertexID%6])/vec2(24.,12.);
 vUV=vec2(st.x,1.-st.y);
 float u=st.x-.5,v=st.y-.505;
 float span=max(abs(u)-.018,0.);
 float a=uFlight.x-.24*span-uFlight.w*(v+.12)*span;
 vec3 q=vec3(sign(u)*(min(.018,abs(u))+span*cos(a)),v,span*sin(a));
 q.y+=q.z*.27;
 float ca=cos(uFlight.y),sa=sin(uFlight.y);
 q.xz=mat2(ca,sa,-sa,ca)*q.xz;
 ca=cos(uFlight.z);sa=sin(uFlight.z);
 q.xy=mat2(ca,sa,-sa,ca)*q.xy;
 vLight=clamp(1.+q.z*.53+span*.1, .7,1.3);
 vec2 p=uPlane.xy+uPlane.zw*q.xy*(1.+.12*q.z);
 gl_Position=vec4(2.*p.x-1.,1.-2.*p.y,0.,1.);
}`;
const wingFS = `
in vec2 vUV;in float vLight;out vec4 o;
uniform sampler2D uWing;uniform vec3 uAmount;
void main(){
 vec4 s=texture(uWing,vUV);
 if(s.a<.02)discard;
 if(uAmount.z>.5){
  // The last page is drawn into the HDR scene, before display gamma.
  // Keep its cool ink and the thin ochre veins against the white sky.
  float a=uAmount.x*s.a;
  vec3 c=clamp(s.rgb*pow(max(s.a,.025),-2.15),0.,1.);
  float ochre=smoothstep(.02,.24,c.r-c.b);
  c*=mix(vec3(.13,.32,.44),vec3(.68,.4,.14),ochre);
  o=vec4(c*vLight*a,a);
  return;
 }
 vec3 c=pow(max(s.rgb,vec3(0.)),vec3(1./2.2));
 float a=uAmount.x*s.a;
 c=c/max(.025,s.a);
 c=c*vec3(.87,1.,1.03)*vLight+vec3(.17,.55,.56)*uAmount.y;
 o=vec4(c*a,a);
}`;

export function wing(r, x, y, size, phase, angle, bank = 0, amount = 1, gleam = 0, land = false, linear = false) {
  const tex = r.tex['opening/wing'];
  if (!tex || amount < 0.01 || size < 2) return;
  const gl = r.gl;
  const shader = (r.wingShader ??= program(gl, wingVS, wingFS, 'opening wings'));
  const a = land ? 0.46 + 0.25 * Math.sin(phase) : 0.54 + 0.71 * Math.sin(phase);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindVertexArray(r.empty);
  shader.use({
    uPlane: [x, y, size / r.W, size / r.H],
    uFlight: [a, bank, angle, Math.cos(phase)],
    uWing: tex.tex,
    uAmount: [amount, gleam, linear ? 1 : 0],
  });
  gl.drawArrays(gl.TRIANGLES, 0, 2 * cells * cells * 6);
}
