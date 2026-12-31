import { DICE, FRAGMENT, SKY } from '../engine/shaders';
import { PATHS } from './places';

const RING = 26; // squares around the page that is pointed at
const STREAM = 110; // squares on the way from its name to its star

const VERTEX = `#version 300 es
precision highp float;
precision highp int;

uniform int uPart;        // galaxy, pages, stream
uniform vec2 uView;       // css px
uniform float uRatio;     // device px per css px
uniform float uTime;
uniform float uGain;
uniform vec3 uAt;         // centre and scale in css px
uniform float uForm;      // 0 scattered, 1 a galaxy
uniform float uFly;       // 0 in front of it, 1 through it
uniform float uLight;
uniform vec3 uPage[${PATHS.length}]; // x, y in css px, how much it is lit
uniform vec4 uPath;       // from, bend
uniform vec2 uEnd;        // to
uniform vec2 uFlow;       // how far the stream has come, strength

out float vLight;
out vec3 vInk;
out float vSize;

${DICE}
${SKY}

const vec3 LIT = vec3(0.96, 0.77, 0.26);

void main() {
  uint s = uint(gl_VertexID);
  vec2 p;
  float e;
  vInk = vec3(1.0);

  if (uPart == 0) {
    vec4 q = sky(gl_VertexID);
    // Each star comes in at its own moment, on a curve.
    float late = dice(s, 31u) * 0.42;
    float k = clamp((uForm - late) / 0.58, 0.0, 1.0);
    float rest = pow(1.0 - k, 3.0);
    float turn = -rest * (0.9 + 0.9 * dice(s, 33u));
    q.xy = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q.xy;
    q.xyz = q.xyz * (1.0 + rest * (1.4 + 2.4 * dice(s, 32u))) + rest * 0.5 * (vec3(dice(s, 34u), dice(s, 35u), dice(s, 36u)) - 0.5);
    // The camera stands 1.8 before the middle and flies on to the other side.
    float ahead = 1.818 - q.z - uFly * 3.0;
    float near = 1.818 / max(ahead, 0.06);
    p = uAt.xy + q.xy * uAt.z * near;
    e = q.w * 3.0 * uGain * near * smoothstep(0.0, 0.35, k) * uLight;
    // The disc is flat, so all stars pass at once. They fade before they do, or
    // the screen would flash.
    e = min(e, 6.0) * smoothstep(0.06, 0.95, ahead);
  } else if (uPart == 1) {
    int i = gl_VertexID;
    if (i < ${PATHS.length}) {
      vec3 at = uPage[i];
      p = at.xy;
      e = mix(2.0, 4.2 + 0.5 * sin(uTime * 3.0), at.z) * uLight;
      vInk = mix(vec3(1.0), LIT, at.z);
    } else {
      // A ring of squares turns around the lit one.
      int n = i - ${PATHS.length};
      vec3 at = uPage[n / ${RING}];
      float a = dice(s, 41u) * TAU + uTime * (0.5 + 0.5 * dice(s, 42u));
      float r = 11.0 + 15.0 * dice(s, 43u) + 40.0 * (1.0 - at.z);
      p = at.xy + vec2(cos(a), 0.62 * sin(a)) * r;
      e = (0.6 + 0.8 * dice(s, 44u)) * at.z * uLight;
      vInk = LIT;
    }
  } else {
    float t = fract(dice(s, 51u) + uTime * 0.16);
    vec2 bend = uPath.zw;
    p = mix(mix(uPath.xy, bend, t), mix(bend, uEnd, t), t);
    float spread = 26.0 * sin(t * 3.14159);
    p += (vec2(dice(s, 52u), dice(s, 53u)) - 0.5) * spread;
    e = (0.7 + 0.9 * dice(s, 54u)) * smoothstep(0.0, 0.12, t) * smoothstep(0.0, 0.1, uFlow.x - t) * uFlow.y * uLight;
    vInk = mix(vec3(1.0), LIT, step(0.8, dice(s, 55u)));
  }

  float radius = clamp(e, 0.56, 6.0);
  vLight = min(1.0, e / radius);
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
  float wide = radius * 1.78 * uRatio;
  vSize = sqrt(wide * wide + 0.33);
  gl_PointSize = vSize + 1.0;
  if (vLight < 0.012) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const UNIFORMS = [
  'uPart', 'uView', 'uRatio', 'uTime', 'uGain', 'uAt', 'uForm', 'uFly', 'uLight', 'uPage', 'uPath', 'uEnd', 'uFlow',
];

/** Draws the galaxy between two pages and behind the menu. Null where dots.js has none either. */
export const createGalaxy = (canvas) => {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;

  let program = null;
  let at = {};
  let coming = null;
  let parallel = null;

  const start = () => {
    program = null;
    parallel = gl.getExtension('KHR_parallel_shader_compile');
    coming = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([type, source]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(coming, shader);
    });
    gl.linkProgram(coming);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };

  /** False while the program is still being compiled. */
  const ready = () => {
    if (program) return true;
    if (!coming || gl.isContextLost()) return false;
    if (parallel && !gl.getProgramParameter(coming, parallel.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(coming, gl.LINK_STATUS)) {
      const reason = gl.getAttachedShaders(coming).map((shader) => gl.getShaderInfoLog(shader));
      coming = null;
      throw new Error(`galaxy: ${reason.join(' ')}`);
    }
    program = coming;
    gl.useProgram(program);
    at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]));
    return true;
  };

  start();
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', start);

  return {
    ready,
    draw(f) {
      if (!ready()) return false;
      const w = Math.round(f.width * f.ratio);
      const h = Math.round(f.height * f.ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(at.uView, f.width, f.height);
      gl.uniform1f(at.uRatio, f.ratio);
      gl.uniform1f(at.uTime, f.time);
      gl.uniform1f(at.uGain, Math.sqrt(40000 / f.count));
      gl.uniform3f(at.uAt, ...f.at);
      gl.uniform1f(at.uForm, f.form);
      gl.uniform1f(at.uFly, f.fly);
      gl.uniform1f(at.uLight, f.light);
      gl.uniform1i(at.uPart, 0);
      gl.drawArrays(gl.POINTS, 0, f.count);
      if (f.map > 0.01) {
        gl.uniform1f(at.uLight, f.map * f.light);
        gl.uniform3fv(at.uPage, f.pages);
        gl.uniform1i(at.uPart, 1);
        gl.drawArrays(gl.POINTS, 0, PATHS.length * (1 + RING));
        if (f.path && f.flow[1] > 0.01) {
          gl.uniform4f(at.uPath, ...f.path);
          gl.uniform2f(at.uEnd, ...f.end);
          gl.uniform2f(at.uFlow, ...f.flow);
          gl.uniform1i(at.uPart, 2);
          gl.drawArrays(gl.POINTS, 0, STREAM);
        }
      }
      return true;
    },
    /** Gives the memory of a full screen back until the next time. */
    rest() {
      canvas.width = 1;
      canvas.height = 1;
    },
  };
};
