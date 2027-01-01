import{a as e,r as t,s as n,t as r}from"./shaders-D4-C3vBr.js";import{n as i,t as a}from"./places-7YyW_yFp.js";import{r as o,t as s}from"./numbers-DU5j5fWT.js";var c=110,l=`#version 300 es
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

${r}
${e}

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
`,u=[`uPart`,`uView`,`uRatio`,`uTime`,`uGain`,`uAt`,`uForm`,`uFly`,`uLight`,`uPage`,`uPath`,`uEnd`,`uFlow`],d=e=>{let r=n(e)?.gl;if(!r)return null;let i=null,o={},s=null,d=null,f=()=>{i=null,d=r.getExtension(`KHR_parallel_shader_compile`),s=r.createProgram(),[[r.VERTEX_SHADER,l],[r.FRAGMENT_SHADER,t]].forEach(([e,t])=>{let n=r.createShader(e);r.shaderSource(n,t),r.compileShader(n),r.attachShader(s,n)}),r.linkProgram(s),r.enable(r.BLEND),r.blendFunc(r.ONE,r.ONE_MINUS_SRC_ALPHA)},p=()=>{if(i)return!0;if(!s||r.isContextLost()||d&&!r.getProgramParameter(s,d.COMPLETION_STATUS_KHR))return!1;if(!r.getProgramParameter(s,r.LINK_STATUS)){let e=r.getAttachedShaders(s).map(e=>r.getShaderInfoLog(e));throw s=null,Error(`galaxy: ${e.join(` `)}`)}return i=s,r.useProgram(i),o=Object.fromEntries(u.map(e=>[e,r.getUniformLocation(i,e)])),!0};return f(),e.addEventListener(`webglcontextlost`,e=>e.preventDefault()),e.addEventListener(`webglcontextrestored`,f),{ready:p,draw(t){if(!p())return!1;let n=Math.round(t.width*t.ratio),i=Math.round(t.height*t.ratio);return(e.width!==n||e.height!==i)&&(e.width=n,e.height=i),r.viewport(0,0,n,i),r.clear(r.COLOR_BUFFER_BIT),r.uniform2f(o.uView,t.width,t.height),r.uniform1f(o.uRatio,t.ratio),r.uniform1f(o.uTime,t.time),r.uniform1f(o.uGain,Math.sqrt(4e4/t.count)),r.uniform3f(o.uAt,...t.at),r.uniform1f(o.uForm,t.form),r.uniform1f(o.uFly,t.fly),r.uniform1f(o.uLight,t.light),r.uniform1i(o.uPart,0),r.drawArrays(r.POINTS,0,t.count),t.map>.01&&(r.uniform1f(o.uLight,t.map*t.light),r.uniform3fv(o.uPage,t.pages),r.uniform1i(o.uPart,1),r.drawArrays(r.POINTS,0,a.length*27),t.path&&t.flow[1]>.01&&(r.uniform4f(o.uPath,...t.path),r.uniform2f(o.uEnd,...t.end),r.uniform2f(o.uFlow,...t.flow),r.uniform1i(o.uPart,2),r.drawArrays(r.POINTS,0,c))),!0},rest(){e.width=1,e.height=1}}},f=24,p=(e,t,n)=>{let r=d(e);if(!r)return null;let c=()=>performance.timeOrigin+performance.now()-t,l=globalThis.requestAnimationFrame?.bind(globalThis)??(e=>setTimeout(e,16)),u={form:0,fly:0,light:0,map:0},p={form:0,fly:0,light:0,map:0},m={},h={x:0,y:0,vx:0,vy:0},g=new Float32Array(a.length),_=new Float32Array(a.length*3),v={width:1,height:1,ratio:1,count:1e4},y=0,b=0,x=-1,S=null,C=0,w=0,T=null,E=[],D=(e,t)=>{let n=m[e];if(!n)return!1;let r=s((t-n.start)/n.ms),i=r*r*(3-2*r);return u[e]=s(n.from+(n.to-n.from)*i+n.push*n.ms*r*(1-r)**2),p[e]=(n.to-n.from)*6*r*(1-r)/n.ms+n.push*(1-r)*(1-3*r),r<1||(p[e]=0,delete m[e],!1)},O=()=>{y=0;let e=c(),t=Math.min(e-b,50)/1e3;b<e&&E.push(e-b),b=e;let n=!1;Object.keys(u).forEach(t=>{n=D(t,e)||n});let{width:s,height:d}=v,p=Math.max(s,d),k=e/1e3+f*(u.form-1)+5*u.fly,A=s>d,j=d<=(A?520:600),M=x<0?[0,0]:i(x,k).map(e=>-e*.9);[`x`,`y`].forEach((e,n)=>{let r=`v${e}`;h[r]+=((M[n]-h[e])*26-h[r]*10.2)*t,h[e]+=h[r]*t});let N=u.map,P=o(p*.6,A?Math.min(p*.62,d*1.15):Math.min(s*(j?.68:.8),d*.55),N),F=[o(s/2,s*(A?j?.74:.7:.5),N)+h.x*P*N,o(d/2,d*(A?j?.4:.46:j?.19:.23),N)+h.y*P*N,P];a.forEach((e,n)=>{g[n]+=(+(n===x)-g[n])*(1-Math.exp(-t*7));let[r,a]=i(n,k);_.set([F[0]+r*P,F[1]+a*P,g[n]],n*3)}),w+=((S&&x>=0?1:0)-w)*(1-Math.exp(-t*8)),C=Math.min(1.12,C+t*1.5);let I=x<0?[0,0]:[_[x*3],_[x*3+1]],L=u.light*o(1,(P<900?P/900:Math.max(1,P/1200))**.6,N);if(r.draw({...v,...u,light:L,at:F,time:k,pages:_,path:S&&[...S,o(S[0],I[0],.55),S[1]+(I[1]-S[1])*.05],end:I,flow:[C,w]})||(Object.values(m).forEach(e=>e.start+=t*1e3),E=[]),!n&&T){let e=T;T=null,e()}u.light>0||n?y||=l(O):y||r.rest()},k=(e,t)=>{let n=c();Object.entries(e).forEach(([e,r])=>{m[e]={from:u[e],push:p[e],to:r,ms:t,start:n}}),y||=(b=n,l(O))};return{size(e){v=e},gather(e){E=[],T=()=>{let e=E.slice(1).sort((e,t)=>e-t);n?.(e.length>4?e[e.length>>1]:0)},u.light===0&&Object.assign(u,{form:0,fly:0,map:0}),k({form:1,fly:0,light:1},e)},through(e){k({form:1,fly:1,light:0},e),T=()=>Object.assign(u,{form:0,fly:0,map:0})},settle(e){x=-1,S=null,k({form:1,fly:0,map:0},u.map?e:1),T=()=>k({light:0},420)},map(e,t){e||(S=null),k({map:+!!e},t)},point(e,t){e!==x&&(C=0),x=e,S=t}}};export{p as createFlight};