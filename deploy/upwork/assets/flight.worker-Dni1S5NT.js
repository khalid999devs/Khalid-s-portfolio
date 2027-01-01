{let e=/SwiftShader|llvmpipe|softpipe|Basic Render|Software/i,t=e=>{let t=String(e.getParameter(e.RENDERER)),n=t===`WebKit WebGL`&&e.getExtension(`WEBGL_debug_renderer_info`);return n?String(e.getParameter(n.UNMASKED_RENDERER_WEBGL)):t},n=t=>e.test(t),r=(e,r)=>{let i=e.getContext(`webgl2`,{alpha:!0,antialias:!1,depth:!1,stencil:!1,failIfMajorPerformanceCaveat:!0,...r});if(!i)return null;let a=t(i);return n(a)?null:{gl:i,chip:a}},i={"/":{r:0,arm:0},"/projects":{r:.4,arm:0},"/about-me":{r:.52,arm:1},"/blog":{r:.66,arm:0},"/coding-lab":{r:.78,arm:1},"/contact":{r:.94,arm:0}};[`/blog`,`/contact`].forEach(e=>delete i[e]);let a=Object.keys(i),o=(e,t)=>{let{r:n,arm:r}=i[a[e]],o=r*Math.PI+3.7*Math.log(n+.1)+t*.04,s=Math.cos(o)*n,c=Math.sin(o)*n,l=c*.36,u=1/(1-.55*c*.93);return[(.95*s-.31*l)*u,(.31*s+.95*l)*u]},s=`#version 300 es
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
uniform vec3 uPage[${a.length}]; // x, y in css px, how much it is lit
uniform vec4 uPath;       // from, bend
uniform vec2 uEnd;        // to
uniform vec2 uFlow;       // how far the stream has come, strength

out float vLight;
out vec3 vInk;
out float vSize;

const float TAU = 6.2831853;

uint hash(uint x) {
  x ^= x >> 16; x *= 0x7feb352du;
  x ^= x >> 15; x *= 0x846ca68bu;
  return x ^ (x >> 16);
}
float dice(uint id, uint salt) {
  return float(hash(id * 4u + salt * 0x9e3779b9u) >> 8) / 16777216.0;
}
// A galaxy with two arms and a bright core. The core turns faster the closer it
// is, the arms turn as one. Otherwise they would wind up within minutes.
vec4 sky(int id) {
  uint u = uint(id);
  float pick = dice(u, 1u);
  float a = dice(u, 2u) * TAU;
  float bright = pow(dice(u, 3u), 22.0);
  bool core = pick < 0.26;
  float r = core ? 0.24 * pow(dice(u, 4u), 1.15) : 0.08 + 0.98 * pow(dice(u, 4u), 0.70);
  float arm = core ? a : floor(dice(u, 5u) * 2.0) * 3.14159 + 3.7 * log(r + 0.10);
  float loose = (dice(u, 6u) + dice(u, 7u) + dice(u, 8u) - 1.5) * (0.72 - 0.22 * r);
  // A lane of dust on the inside of each arm.
  float dust = core ? 1.0 : 1.0 - 0.86 * smoothstep(-0.42, -0.24, loose) * smoothstep(-0.02, -0.16, loose);
  float t = arm + loose + uTime * (core ? 0.030 / (0.22 + r) : 0.040);
  float lift = 2.0 * dice(u, 9u) - 1.0;
  float ring = core ? sqrt(1.0 - lift * lift) : 1.0;
  float thick = core ? r * lift * 0.62 : (lift + dice(u, 10u) - 0.5) * 0.022;
  vec3 q = vec3(cos(t) * r * ring, sin(t) * r * ring, thick);
  // The disc lies back and leans to one side.
  q = vec3(q.x, q.y * 0.36 - q.z * 0.93, q.y * 0.93 + q.z * 0.36);
  q.xy = mat2(0.95, 0.31, -0.31, 0.95) * q.xy;
  float glow = core ? 0.17 : 0.12 * (1.15 - 0.75 * r);
  return vec4(q, (glow * (0.45 + dice(u, 11u)) + 0.55 * bright) * dust);
}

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
    if (i < ${a.length}) {
      vec3 at = uPage[i];
      p = at.xy;
      e = mix(2.0, 4.2 + 0.5 * sin(uTime * 3.0), at.z) * uLight;
      vInk = mix(vec3(1.0), LIT, at.z);
    } else {
      // A ring of squares turns around the lit one.
      int n = i - ${a.length};
      vec3 at = uPage[n / 26];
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
`,c=[`uPart`,`uView`,`uRatio`,`uTime`,`uGain`,`uAt`,`uForm`,`uFly`,`uLight`,`uPage`,`uPath`,`uEnd`,`uFlow`],l=e=>{let t=r(e)?.gl;if(!t)return null;let n=null,i={},o=null,l=null,u=()=>{n=null,l=t.getExtension(`KHR_parallel_shader_compile`),o=t.createProgram(),[[t.VERTEX_SHADER,s],[t.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in float vLight;
in vec3 vInk;
in float vSize;
out vec4 colour;
void main() {
  // Side by side, not the nearest edge: so a square is as bright on two pixels
  // as on one, and nothing glitters while it moves.
  vec2 d = abs(gl_PointCoord - 0.5) * (vSize + 1.0);
  vec2 c = clamp(0.5 * vSize - d + 0.5, 0.0, 1.0);
  float a = c.x * c.y * vLight;
  colour = vec4(vInk * a, a);
}
`]].forEach(([e,n])=>{let r=t.createShader(e);t.shaderSource(r,n),t.compileShader(r),t.attachShader(o,r)}),t.linkProgram(o),t.enable(t.BLEND),t.blendFunc(t.ONE,t.ONE_MINUS_SRC_ALPHA)},d=()=>{if(n)return!0;if(!o||t.isContextLost()||l&&!t.getProgramParameter(o,l.COMPLETION_STATUS_KHR))return!1;if(!t.getProgramParameter(o,t.LINK_STATUS)){let e=t.getAttachedShaders(o).map(e=>t.getShaderInfoLog(e));throw o=null,Error(`galaxy: ${e.join(` `)}`)}return n=o,t.useProgram(n),i=Object.fromEntries(c.map(e=>[e,t.getUniformLocation(n,e)])),!0};return u(),e.addEventListener(`webglcontextlost`,e=>e.preventDefault()),e.addEventListener(`webglcontextrestored`,u),{ready:d,draw(n){if(!d())return!1;let r=Math.round(n.width*n.ratio),o=Math.round(n.height*n.ratio);return(e.width!==r||e.height!==o)&&(e.width=r,e.height=o),t.viewport(0,0,r,o),t.clear(t.COLOR_BUFFER_BIT),t.uniform2f(i.uView,n.width,n.height),t.uniform1f(i.uRatio,n.ratio),t.uniform1f(i.uTime,n.time),t.uniform1f(i.uGain,Math.sqrt(4e4/n.count)),t.uniform3f(i.uAt,...n.at),t.uniform1f(i.uForm,n.form),t.uniform1f(i.uFly,n.fly),t.uniform1f(i.uLight,n.light),t.uniform1i(i.uPart,0),t.drawArrays(t.POINTS,0,n.count),n.map>.01&&(t.uniform1f(i.uLight,n.map*n.light),t.uniform3fv(i.uPage,n.pages),t.uniform1i(i.uPart,1),t.drawArrays(t.POINTS,0,a.length*27),n.path&&n.flow[1]>.01&&(t.uniform4f(i.uPath,...n.path),t.uniform2f(i.uEnd,...n.end),t.uniform2f(i.uFlow,...n.flow),t.uniform1i(i.uPart,2),t.drawArrays(t.POINTS,0,110))),!0},rest(){e.width=1,e.height=1}}},u=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),d=(e,t,n)=>e+(t-e)*n,f=(e,t,n)=>{let r=l(e);if(!r)return null;let i=()=>performance.timeOrigin+performance.now()-t,s=globalThis.requestAnimationFrame?.bind(globalThis)??(e=>setTimeout(e,16)),c={form:0,fly:0,light:0,map:0},f={form:0,fly:0,light:0,map:0},p={},m={x:0,y:0,vx:0,vy:0},h=new Float32Array(a.length),g=new Float32Array(a.length*3),_={width:1,height:1,ratio:1,count:1e4},v=0,y=0,b=-1,x=null,S=0,C=0,w=null,T=[],E=(e,t)=>{let n=p[e];if(!n)return!1;let r=u((t-n.start)/n.ms),i=r*r*(3-2*r);return c[e]=u(n.from+(n.to-n.from)*i+n.push*n.ms*r*(1-r)**2),f[e]=(n.to-n.from)*6*r*(1-r)/n.ms+n.push*(1-r)*(1-3*r),r<1||(f[e]=0,delete p[e],!1)},D=()=>{v=0;let e=i(),t=Math.min(e-y,50)/1e3;y<e&&T.push(e-y),y=e;let n=!1;Object.keys(c).forEach(t=>{n=E(t,e)||n});let{width:l,height:u}=_,f=Math.max(l,u),O=e/1e3+24*(c.form-1)+5*c.fly,k=l>u,A=u<=(k?520:600),j=b<0?[0,0]:o(b,O).map(e=>-e*.9);[`x`,`y`].forEach((e,n)=>{let r=`v${e}`;m[r]+=((j[n]-m[e])*26-m[r]*10.2)*t,m[e]+=m[r]*t});let M=c.map,N=d(f*.6,k?Math.min(f*.62,u*1.15):Math.min(l*(A?.68:.8),u*.55),M),P=[d(l/2,l*(k?A?.74:.7:.5),M)+m.x*N*M,d(u/2,u*(k?A?.4:.46:A?.19:.23),M)+m.y*N*M,N];a.forEach((e,n)=>{h[n]+=(+(n===b)-h[n])*(1-Math.exp(-t*7));let[r,i]=o(n,O);g.set([P[0]+r*N,P[1]+i*N,h[n]],n*3)}),C+=((x&&b>=0?1:0)-C)*(1-Math.exp(-t*8)),S=Math.min(1.12,S+t*1.5);let F=b<0?[0,0]:[g[b*3],g[b*3+1]],I=c.light*d(1,(N<900?N/900:Math.max(1,N/1200))**.6,M);if(r.draw({..._,...c,light:I,at:P,time:O,pages:g,path:x&&[...x,d(x[0],F[0],.55),x[1]+(F[1]-x[1])*.05],end:F,flow:[S,C]})||(Object.values(p).forEach(e=>e.start+=t*1e3),T=[]),!n&&w){let e=w;w=null,e()}c.light>0||n?v||=s(D):v||r.rest()},O=(e,t)=>{let n=i();Object.entries(e).forEach(([e,r])=>{p[e]={from:c[e],push:f[e],to:r,ms:t,start:n}}),v||=(y=n,s(D))};return{size(e){_=e},gather(e){T=[],w=()=>{let e=T.slice(1).sort((e,t)=>e-t);n?.(e.length>4?e[e.length>>1]:0)},c.light===0&&Object.assign(c,{form:0,fly:0,map:0}),O({form:1,fly:0,light:1},e)},through(e){O({form:1,fly:1,light:0},e),w=()=>Object.assign(c,{form:0,fly:0,map:0})},settle(e){b=-1,x=null,O({form:1,fly:0,map:0},c.map?e:1),w=()=>O({light:0},420)},map(e,t){e||(x=null),O({map:+!!e},t)},point(e,t){e!==b&&(S=0),b=e,x=t}}},p=null;onmessage=({data:[e,...t]})=>{e===`start`?(p=f(...t,e=>postMessage(e)),postMessage(!!p)):p?.[e](...t)}}