// Every dot is drawn from its index alone: no vertex buffers. A cloud is a
// texture, the sky and the body are formulas, and a frame blends two of them.

export const KIND = { sky: 0, cloud: 1, body: 2, pairs: 3, bits: 4, picture: 5, robot: 6, memory: 7, agents: 8, letter: 9 };

// Dots beside the 40,000 of a shape: distant stars, then loose squares.
const STARS = 2200;
export const EXTRA = 5900;

// Layers of the texture that holds three pictures, the robot and the sheet.
export const ROBOT = 3;
export const SHEET = 5;
export const LAYERS = 6;

export const DICE = `const float TAU = 6.2831853;

uint hash(uint x) {
  x ^= x >> 16; x *= 0x7feb352du;
  x ^= x >> 15; x *= 0x846ca68bu;
  return x ^ (x >> 16);
}
float dice(uint id, uint salt) {
  return float(hash(id * 4u + salt * 0x9e3779b9u) >> 8) / 16777216.0;
}`;

export const SKY = `// A galaxy with two arms and a bright core. The core turns faster the closer it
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
}`;

export const VERTEX = `#version 300 es
precision highp float;
precision highp int;
precision highp usampler2D;
precision highp usampler2DArray;

uniform usampler2D uCloud;
uniform ivec2 uKind;      // from, to
uniform float uMix;       // 0 shows from, 1 shows to
uniform vec4 uFrom;       // centre x, y and scale in css px, opacity
uniform vec4 uTo;
uniform vec2 uView;       // css px
uniform float uRatio;     // device px per css px
uniform float uTime;
uniform float uGain;      // makes up for the dots whose file has not arrived
uniform vec2 uTilt;       // radians
uniform vec4 uPointer;    // x, y in css px, reach, strength
uniform vec2 uJoint[33];
uniform float uScroll;     // screens scrolled
uniform vec2 uStep;       // how far each of the two scenes has come
uniform int uSide;        // dots along one side of a full square
uniform float uOdd;        // pairs: how wrong the one number is, 0 when it fits
uniform int uPairs;       // pairs: numbers drawn, and as many sources
uniform sampler2D uMemory; // memory: 22 by 32 cells, 0 to 1
uniform vec2 uAgents;     // agents: share of wrong steps, check
uniform float uPoke;      // robot: seconds since it was touched
uniform vec2 uNod;        // robot: turns its head apart from the pointer
uniform vec4 uCells;      // bits: columns, rows, then by the width of a cell its height and the gap between numbers
uniform float uBit[66];
uniform usampler2DArray uPictures;
uniform ivec2 uLayer;     // the picture of each of the two scenes

out float vLight;
out vec3 vInk;
out float vSize;

${DICE}

// My photo as dots. Each one has a place, a depth and a brightness.
vec4 cloud(int id) {
  uvec4 t = texelFetch(uCloud, ivec2(id % 200, id / 200), 0);
  vec2 p = vec2(float(t.r | ((t.g & 15u) << 8)), float((t.g >> 4) | (t.b << 4))) / 4095.0;
  // The photo is flat. Two soft hills give it something to turn, and they end
  // flat at the outline, so no edge of the head folds over.
  vec2 h = (p - vec2(0.485, 0.36)) / vec2(0.30, 0.40);
  vec2 c = (p - vec2(0.5, 1.05)) / vec2(0.70, 0.52);
  float head = max(0.0, 1.0 - dot(h, h));
  float chest = max(0.0, 1.0 - dot(c, c));
  // One lamp, and the reader moves it. The far side of the face stays dark.
  vec2 lamp = vec2(0.62, -0.40) + uTilt * vec2(3.0, 3.0);
  vec2 form = mix((p - vec2(0.5, 1.12)) / vec2(0.775, 0.525), (p - vec2(0.485, 0.40)) / vec2(0.27, 0.38), smoothstep(0.88, 0.56, p.y));
  float shade = mix(0.26, 0.88, smoothstep(-0.80, 0.30, dot(form, lamp)));
  // One shoulder is already turning into space. The name stands there.
  float gone = smoothstep(0.60, 0.76, p.x) * smoothstep(0.56, 0.68, p.y);
  float light = float(t.a) / 255.0;
  return vec4(p - 0.5, 0.17 * head + 0.11 * chest, light * shade * (1.0 - 0.88 * gone) * smoothstep(0.98, 0.78, p.y) * smoothstep(0.0, 0.16, p.x));
}

// Squares that leave the outline of the portrait, drift off as two streams and
// start again. The path is a formula of the time, so it never runs out.
vec4 loose(uint u) {
  float way = dice(u, 11u) < 0.34 ? -1.0 : 1.0;
  vec4 q = cloud(int(dice(u, 13u) * 9999.0));
  // The outermost of three, so most of them start at an edge.
  for (uint i = 0u; i < 2u; i++) {
    vec4 other = cloud(int(dice(u, 51u + i) * 9999.0));
    if (way * other.x > way * q.x && other.y < 0.30) q = other;
  }
  float edge = smoothstep(0.05, 0.24, way * q.x);
  float life = fract(uTime * (0.030 + 0.045 * dice(u, 14u)) + dice(u, 15u));
  float away = life * life;
  float wide = dice(u, 16u);
  q.x += away * way * mix(0.30, 1.0, wide);
  q.y += away * (-0.36 + 0.42 * dice(u, 17u)) + 0.06 * away * sin(life * 6.0 + q.y * 9.0 + 2.0 * wide);
  q.z += 0.6 * away * dice(u, 18u);
  // As grey as the portrait where they start, brighter once they are free.
  q.w = (0.34 + 1.15 * pow(dice(u, 12u), 5.0)) * smoothstep(0.0, 0.12, life) * (1.0 - life) * edge * mix(0.6, 1.0, smoothstep(0.02, 0.22, away));
  return q;
}

${SKY}

struct Limb { int a; int b; float ra; float rb; float share; };
const int LIMBS = 15;
Limb limb(int n) {
  if (n == 0) return Limb(-1, 0, 0.0, 0.090, 34.0);   // chest
  if (n == 1) return Limb(-2, 0, 0.0, 0.112, 15.0);   // head
  if (n == 2) return Limb(-3, 0, 0.062, 0.052, 3.0);  // neck
  if (n == 3) return Limb(11, 13, 0.050, 0.040, 7.0);
  if (n == 4) return Limb(12, 14, 0.050, 0.040, 7.0);
  if (n == 5) return Limb(13, 15, 0.040, 0.028, 6.0);
  if (n == 6) return Limb(14, 16, 0.040, 0.028, 6.0);
  if (n == 7) return Limb(15, 19, 0.030, 0.022, 2.4);
  if (n == 8) return Limb(16, 20, 0.030, 0.022, 2.4);
  if (n == 9) return Limb(23, 25, 0.088, 0.055, 14.0);
  if (n == 10) return Limb(24, 26, 0.088, 0.055, 14.0);
  if (n == 11) return Limb(25, 27, 0.058, 0.034, 10.0);
  if (n == 12) return Limb(26, 28, 0.058, 0.034, 10.0);
  if (n == 13) return Limb(29, 31, 0.034, 0.026, 3.0);
  return Limb(30, 32, 0.034, 0.026, 3.0);
}

// Round limbs with the light on the upper left, so the body has a form.
const vec2 SUN = vec2(-0.62, -0.78);
float lit(vec2 normal, float seed) {
  float front = sqrt(max(0.0, 1.0 - dot(normal, normal)));
  float side = max(0.0, dot(normal, SUN));
  return (0.035 + 0.05 * front + 0.34 * side * side) * (0.55 + 0.9 * seed);
}

// A body made of 15 round limbs between 33 joints. The jump moves the joints.
vec4 body(int id) {
  uint s = uint(id);
  float pick = dice(s, 5u) * 137.8;
  int n = 0;
  for (int i = 0; i < LIMBS - 1; i++) {
    float share = limb(i).share;
    if (pick <= share) break;
    pick -= share;
    n = i + 1;
  }
  Limb l = limb(n);
  float u = dice(s, 6u);
  float w = 2.0 * dice(s, 7u) - 1.0;
  float rim = sign(w) * pow(abs(w), 0.72);
  float seed = dice(s, 8u);
  vec2 face = 0.5 * (uJoint[7] + uJoint[8]);

  if (l.a == -2) {
    vec2 d = sqrt(dice(s, 7u)) * vec2(cos(u * TAU), sin(u * TAU));
    return vec4(face + vec2(0.022, -0.012) + d * l.rb * vec2(0.88, 1.12), 0.05, lit(d, seed));
  }
  if (l.a == -1) {
    vec2 left = mix(uJoint[12], uJoint[24], u);
    vec2 right = mix(uJoint[11], uJoint[23], u);
    float k = 0.5 + 0.5 * rim * (1.30 - 0.26 * sin(3.14159 * u));
    vec2 across = normalize(right - left + vec2(1e-4, 0.0));
    return vec4(mix(left, right, k), 0.05 * (1.0 - rim * rim), lit(across * rim, seed));
  }
  vec2 p = l.a == -3 ? 0.5 * (uJoint[11] + uJoint[12]) : uJoint[l.a];
  vec2 e = l.a == -3 ? face : uJoint[l.b];
  float size = max(distance(p, e), 1e-4);
  vec2 along = (e - p) / size;
  vec2 across = vec2(-along.y, along.x);
  // Along the limb, with a round cap at each end.
  float t = u * (size + l.ra + l.rb) - l.ra;
  float cap = t < 0.0 ? t / l.ra : t > size ? (t - size) / l.rb : 0.0;
  float wide = mix(l.ra, l.rb, clamp(t / size, 0.0, 1.0)) * sqrt(max(0.0, 1.0 - cap * cap));
  return vec4(p + along * t + across * wide * rim, 0.0, lit(across * rim + along * cap, seed));
}

// A network of numbers on the left and their sources on the right, uPairs each.
// The number that is wrong, first of its kind and right below the middle.
int oddOne(int n) { return n / 16 * 8; }
// Set right, it turns white from its own end to the source. 1 is still wrong.
float healed() { return clamp(log2(max(abs(uOdd), 1e-6) / 0.0005) / 4.0, 0.0, 1.0); }

// A call on its way along a thread, bright in front with a tail behind.
float comet(float ahead) { return ahead > 0.0 ? exp(-ahead * 14.0) : exp(ahead * 90.0); }
// A square of 63 dots around the place where the wrong number belongs.
vec2 frame(int dot) {
  float t = 4.0 * float(dot) / 63.0;
  float e = fract(t) - 0.5;
  return t < 1.0 ? vec2(e, -0.5) : t < 2.0 ? vec2(0.5, e) : t < 3.0 ? vec2(-e, 0.5) : vec2(-0.5, -e);
}
mat2 turned(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

// Where on its thread a dot sits. Shuffled, so a thread is whole from the start
// and only gets denser while more dots join.
float along(int id, int first, int many) {
  int dots = (uSide * uSide - first) / many;
  int step = (id - first) / many;
  // The two threads that end up as one fill each other's gaps.
  float shift = float((id - first) % many / uPairs % 2) / 2.0;
  return step < dots ? (float(step * 101 % dots) + 0.25 + shift) / float(dots) : 2.0;
}

// Where a node stands. First anywhere on its side, then next to its own kind.
vec3 node(int i, float side, int n, vec2 when) {
  vec3 h = 2.0 * fract(float(i) * vec3(0.0, 0.6180340, 0.7548777) + 0.31 * side + 0.5) - 1.0;
  h.x = 2.0 * dice(uint(i), side > 0.0 ? 28u : 29u) - 1.0;
  float slim = sqrt(1.0 - 0.75 * h.y * h.y);
  vec3 home = vec3(0.39 * side + 0.11 * h.x * slim, 0.49 * h.y, 0.34 * h.z * slim);
  if (when.x == 0.0) return home;
  float kinds = float(n / 8);
  float g = float(i / 8);
  float k = float(i % 8);
  float y = (g + 0.5) / kinds - 0.5;
  // The sources turn into the same order as their numbers.
  float a = k * 2.4 + g + (1.0 + side) * 1.2 * (1.0 - when.y);
  vec3 kin = vec3(side * (0.40 + 0.045 * cos(g * 2.6)), y * 0.98, 0.17 * sin(g * 2.6));
  kin.xy += 0.27 / kinds * sqrt((k + 0.5) / 8.0) * vec2(cos(a), sin(a));
  // In the end everybody has a row, with a free lane in the middle.
  vec3 row = vec3(side * (0.40 + 0.012 * cos(k * 3.14159)), y * 0.70 + 0.15 * sign(y) + (k - 3.5) * 0.55 / float(n), 0.06 * sin(g * 2.6));
  vec3 place = mix(kin, row, when.y);
  if (i == oddOne(n)) place = mix(place, vec3(side * 0.30, 0.0, 0.30), when.y);
  return mix(home, place, when.x);
}

// First a sheet with one square for each pair. It turns into a network, where
// every number on the left reaches for many sources on the right. Threads
// between two kinds let go, and in the end each number keeps one.
vec4 pairs(int id, float q) {
  int n = uPairs;
  int odd = oddOne(n);
  int nodes = 16 * n;
  int first = nodes + 64;
  // The sheet turns from left to right, each dot in its own short time.
  vec2 g = vec2(texelFetch(uPictures, ivec3(id % 200, id / 200, ${SHEET}), 0).rg) / float(uSide - 1) - 0.5;
  float k = clamp((q - 0.05 - 0.16 * (g.x + 0.5)) / 0.12, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  float sort = smoothstep(0.58, 0.74, q);
  vec2 when = vec2(sort, smoothstep(0.77, 0.86, q));
  float last = smoothstep(0.86, 0.92, q);
  float wrong = uOdd + sign(uOdd) * 0.10 * smoothstep(0.0, 0.008, abs(uOdd));
  vec3 miss = vec3(-0.20 * abs(wrong), -0.36 * wrong, 0.0) * last;
  vec3 p = vec3(0.0);
  float light = 0.0;

  if (k == 0.0) {
    // Still a square of the sheet.
  } else if (id < first) {
    // Eight squares lie on each other in every node.
    int i = id % n;
    float side = id / n % 2 == 0 ? -1.0 : 1.0;
    bool lost = id >= nodes;
    if (lost) {
      i = odd;
      side = 1.0;
    }
    p = node(i, side, n, when);
    // A number lights up when it calls, and its source when the call arrives.
    float beat = fract(uTime * 0.07 + dice(uint(i), 30u)) - (side > 0.0 ? 0.18 : 0.0);
    light = 2.0 + 1.6 * exp(-beat * beat * 3000.0);
    if (i == odd) light = mix(light, 3.4, last);
    else light *= 1.0 - 0.35 * last;
    if (id == nodes) p += miss;
    else if (lost) {
      p.xy += 0.056 * frame(id - nodes);
      light = 0.5;
    }
    if (lost) light *= last;
    light /= uGain;
  } else {
    int many = n * 5;
    int t = (id - first) % many;
    int i = t % n;
    int c = t / n;
    float u = along(id, first, many);
    bool spare = u > 1.0;
    u = min(u, 1.0);
    uint s = uint(t);
    float line = smoothstep(0.0, 1.0, (q - 0.77 - 0.03 * dice(uint(i), 33u)) / 0.07);
    float drop = 0.0;
    int j = i;
    if (c > 1) {
      j = (i + 8 + int(dice(s, 31u) * float(n - 15))) % n;
      drop = clamp((q - 0.52 - 0.09 * dice(s, 32u)) / 0.08, 0.0, 1.0);
    } else if (c > 0) j = i / 8 * 8 + (i + 3) % 8;

    vec3 a = node(i, -1.0, n, when);
    vec3 b = node(j, 1.0, n, when);
    if (j != i && line > 0.0 && c < 2) b = mix(b, node(i, 1.0, n, when), line);
    if (i == odd) b += miss;
    p = mix(a, b, u);
    p.yz = mix(a.yz, b.yz, u * u * (3.0 - 2.0 * u));
    // Like nerves the threads swing out on their way. The last ones are calm.
    float bow = sin(3.14159 * u) * (1.0 - 0.55 * sort) * (1.0 - line);
    p.yz += bow * (vec2(dice(s, 34u), dice(s, 35u)) - 0.5) * vec2(0.24, 0.50);

    // The call of a number runs along all of its threads at once.
    float beat = fract(uTime * 0.07 + dice(uint(i), 30u)) / 0.18 - u;
    float pulse = comet(beat);
    light = 0.22 + 0.14 * line;
    light *= 1.0 - 0.45 * last;
    if (i == odd) light = mix(light, 0.75 / uGain, last);
    if (i == odd && c < 2) {
      // It snaps in with one more call, and from then on calls more often.
      float heal = healed();
      float near = u - 1.0 + 1.1 * heal;
      pulse = max(pulse, exp(-near * near * 160.0) * 4.0 * heal * (1.0 - heal) * last);
      beat = fract(uTime * 0.25) * 2.0 - u;
      pulse = max(pulse, comet(beat) * last * (1.0 - heal));
    }
    light += 0.60 * pulse;
    // Without a match a thread falls apart.
    float fall = drop * drop;
    p += fall * vec3(dice(uint(id), 36u) - 0.5, 0.35 + 0.5 * dice(uint(id), 37u), dice(uint(id), 38u) - 0.5) * 0.5;
    light *= spare ? 0.0 : 1.0 - drop;
  }
  light *= max(0.3, 1.0 + 2.2 * p.z);

  // A little out of line, or the rows draw stripes on a coarse screen.
  g += (vec2(dice(uint(id), 39u), dice(uint(id), 40u)) - 0.5) * 0.4 / float(uSide);
  p = mix(vec3(g * 0.95, 0.10 * sin(3.14159 * k)), p, k);
  // The squares of the sheet shrink with it, those of the network stay visible.
  float size = (uKind.x == ${KIND.pairs} ? uFrom : uTo).z;
  float fine = 0.0042 * size / (0.83 + 0.0029 * size);
  light = id < nodes ? mix(0.80 * fine / uGain, light, k * k * k) : mix(0.34 * fine, light, k);
  // The sheet lies back. The network is seen a little from the side.
  float up = smoothstep(0.05, 0.32, q);
  float yaw = mix(mix(0.0, -0.34, up), -0.10, sort) + 0.07 * up * sin(uTime * 0.21);
  float tip = mix(mix(0.72, 0.16, up), 0.05, sort);
  float roll = mix(-0.36, 0.0, up);
  p.xz = turned(yaw) * p.xz;
  p.yz = turned(tip) * p.yz;
  p.xy = turned(roll) * p.xy;
  return vec4(p, light);
}
// The wrong number is yellow, with its thread.
float oddPair(int id, float q) {
  int n = uPairs;
  int nodes = 16 * n;
  int first = nodes + 64;
  int t = (id - first) % (n * 5);
  float u = 0.0;
  if (id == nodes) u = 1.0;
  else if (id < nodes ? id % (2 * n) != oddOne(n) : id < first || t % n != oddOne(n) || t >= 2 * n) return 0.0;
  else if (id >= first) u = along(id, first, n * 5);
  return smoothstep(0.86, 0.92, q) * smoothstep(0.0, 0.1, healed() * 1.1 - 1.0 + u);
}

// 704 bits. One that is off is a single small square, one that is on is full.
vec4 memory(int id) {
  uint s = uint(id);
  int cell = id % 704;
  ivec2 at = ivec2(cell % 22, cell / 22);
  float many = float(uSide * uSide) / 704.0;
  float wide = floor(sqrt(many));
  float high = floor(many / wide);
  float n = float(id / 704);
  if (n >= wide * high) return vec4(0.0);
  float on = texelFetch(uMemory, at, 0).r;
  float k = smoothstep(0.0, 1.0, (on - 0.35 * dice(s, 48u)) / 0.65);
  vec2 full = ((vec2(mod(n, wide), floor(n / wide)) + 0.5) / vec2(wide, high) - 0.5) * 0.86;
  vec2 q = full * mix(0.04, 1.0, k);
  q += sin(k * 3.14159) * (vec2(dice(s, 49u), dice(s, 50u)) - 0.5) * 1.6;
  float pixel = 0.86 / wide * 0.47 / uGain;
  // Off, the dots lie on each other, so only one of them is drawn.
  float light = n < 1.0 ? mix(0.75, 1.0, k) : k;
  return vec4((vec2(at) + 0.5 + q - vec2(11.0, 16.0)) / 22.0, 0.0, pixel * light);
}

// A bit that is off is an outline. When it turns on its squares fill the cell.
vec4 bits(int id) {
  uint s = uint(id);
  int cell = id % 66;
  int cols = int(uCells.x);
  vec2 at = vec2(float(cell % cols), float(cell / cols));
  vec2 inner = vec2(0.72, 0.80);
  // Set like pixels.
  float many = float(uSide * uSide) / 66.0;
  float wide = floor(sqrt(many * inner.x / (inner.y * uCells.z)));
  float high = floor(many / wide);
  float n = float(id / 66);
  if (n >= wide * high) return vec4(0.0);
  vec2 full = (vec2(mod(n, wide), floor(n / wide)) + 0.5) / vec2(wide, high) - 0.5;
  float t = 4.0 * n / (wide * high);
  float e = fract(t) - 0.5;
  vec2 edge = t < 1.0 ? vec2(e, -0.5) : t < 2.0 ? vec2(0.5, e) : t < 3.0 ? vec2(-e, 0.5) : vec2(-0.5, -e);
  float k = smoothstep(0.0, 1.0, (uBit[cell] - 0.4 * dice(s, 44u)) / 0.6);
  vec2 q = mix(edge, full, k) * inner;
  q += sin(k * 3.14159) * (vec2(dice(s, 45u), dice(s, 46u)) - 0.5) * 0.9;
  vec2 size = vec2(1.0, uCells.z) / uCells.x;
  // They overlap a little. With gaps the screen would show a pattern of its own.
  float pixel = inner.x / wide * 0.62 / uGain;
  vec2 place = (at + 0.5 + q - 0.5 * uCells.xy) * size;
  int number = cell / 22;
  place.y += uCells.w * float(number - 1) / uCells.x;
  // Nobody can switch the answer, so its empty cells are quieter.
  return vec4(place, 0.0, pixel * mix(number == 2 ? 0.17 : 0.32, 1.0, k));
}

// One pixel of a picture. The dots are sorted by brightness, so the next
// picture is built from the squares of the one before.
ivec2 raster() {
  float n = float(uSide * uSide);
  float wide = floor(sqrt(n / 0.75));
  return ivec2(int(wide), int(floor(n / wide)));
}
vec4 picture(int id, int layer) {
  ivec2 grid = raster();
  if (id >= grid.x * grid.y) return vec4(0.0);
  uvec4 t = texelFetch(uPictures, ivec3(id % 200, id / 200, layer), 0);
  vec2 g = (vec2(t.rg) + 0.5) / vec2(grid) - 0.5;
  return vec4(g * vec2(1.0, 0.75), 0.0, 0.54 / float(grid.x) / uGain);
}
vec3 inkOf(int kind, int id, int layer) {
  if (kind == ${KIND.cloud}) return vec3(0.92); // a face is not as white as a word
  if (kind != ${KIND.picture}) return vec3(1.0);
  uvec4 t = texelFetch(uPictures, ivec3(id % 200, id / 200, layer), 0);
  uint c = (t.b << 8) | t.a;
  return vec3(float(c >> 11), float((c >> 5) & 63u), float(c & 31u)) / vec3(31.0, 63.0, 31.0);
}

// The robot in three dimensions. Each dot has a place, a direction and a part.
vec4 robot(int id) {
  uvec4 a = texelFetch(uPictures, ivec3(id % 200, id / 200, ${ROBOT}), 0);
  uvec4 b = texelFetch(uPictures, ivec3(id % 200, id / 200, ${ROBOT + 1}), 0);
  uint part = b.r >> 4;
  if (b.a == 0u) return vec4(0.0);
  vec3 p = vec3(float(a.r | ((a.g & 15u) << 8)), float((a.g >> 4) | (a.b << 4)), float(a.a | ((b.r & 15u) << 8))) / 4095.0 - 0.5;
  vec3 n = vec3(vec2(b.gb) / 127.5 - 1.0, 0.0);
  n.z = sqrt(max(0.0, 1.0 - dot(n.xy, n.xy)));
  float light = float(b.a) / 255.0;

  bool head = part == 1u;
  if (part == 2u || part == 3u) {
    float s = part == 2u ? 1.0 : -1.0;
    vec2 hinge = vec2(0.252 * s, -0.13);
    float f = s * (0.10 + 0.14 * sin(uTime * 4.2));
    p.xy = hinge + mat2(cos(f), sin(f), -sin(f), cos(f)) * (p.xy - hinge);
  }
  float eyes = 0.0;
  if (head && p.z > 0.1) {
    // It looks at the pointer and blinks now and then.
    vec2 look = (uTilt + uNod) * vec2(0.09, 0.12);
    vec2 e = p.xy - vec2(0.058, 0.090) - look;
    e.x = abs(e.x) - 0.075;
    float open = smoothstep(0.0, 0.06, abs(fract(uTime * 0.23) - 0.5));
    float calm = step(max(abs(e.x) / 0.026, abs(e.y) / (0.050 * open + 0.003)), 1.0);
    float smile = step(abs(e.x), 0.042) * step(abs(e.y - 0.016 + abs(e.x) * 0.95), 0.013);
    eyes = uPoke > 0.15 && uPoke < 3.2 ? smile : calm;
  }

  vec2 t = (uTilt + uNod) * (head ? vec2(1.7, 1.6) : vec2(0.8, 0.5));
  vec3 hinge = vec3(0.0, -0.108, 0.035);
  mat3 turn = mat3(cos(t.x), 0.0, -sin(t.x), 0.0, 1.0, 0.0, sin(t.x), 0.0, cos(t.x))
    * mat3(1.0, 0.0, 0.0, 0.0, cos(t.y), -sin(t.y), 0.0, sin(t.y), cos(t.y));
  p = hinge + turn * (p - hinge);
  n = turn * n;

  // Touched, it bursts into its squares and pulls itself together again.
  float burst = uPoke < 0.16 ? uPoke / 0.16 : exp(-(uPoke - 0.16) * 3.4);
  p += n * burst * (0.05 + 0.50 * pow(dice(uint(id), 51u), 3.0));

  float lamp = max(0.0, dot(n, normalize(vec3(-0.55, 0.65, 0.55))));
  float rim = pow(1.0 - max(0.0, n.z), 3.0);
  light = light * (0.10 + 1.05 * lamp) + 0.16 * rim;
  light *= smoothstep(-0.05, 0.12, n.z);
  light = mix(light, 1.15, eyes);
  p.y += 0.012 * sin(uTime * 1.4) + (uPoke < 1.4 ? 0.10 * sin(uPoke / 1.4 * 3.14159) * exp(-uPoke) : 0.0);
  return vec4(p.x, -p.y, p.z, light);
}

// The words of a letter, a dot on each piece of ink. The robot lends a third of
// its own, or all of them when it is not on the screen.
vec4 letter(int id, int all) {
  if (all == 0 && id % 3 != 0) return robot(id);
  uvec4 t = texelFetch(uPictures, ivec3(id % 200, id / 200, 0), 0);
  vec2 p = vec2(float(t.r | ((t.g & 15u) << 8)), float((t.g >> 4) | (t.b << 4))) / 4095.0 * uView;
  return vec4((p - uFrom.xy) / uFrom.z, 0.0, float(t.a) / 255.0 * 3.0 / (uFrom.z * 0.0032));
}

// How far the stream runs past its rings: on a wide screen to both edges.
float past(int standing) {
  float size = (uKind.x == ${KIND.agents} ? uFrom : uTo).z;
  return standing == 1 ? 1.0 : clamp(uView.x / size * 6.2 - 5.5, 1.0, 4.0);
}

// A stream of runs through ten rings, one ring for each agent. A wrong step
// turns yellow and falls out, so the stream gets thinner. With the check it
// goes back over the ring and tries that step again.
vec4 agents(int id, int standing) {
  uint s = uint(id);
  const float STEPS = 10.0;
  const float RING = 0.052;
  float tall = standing == 1 ? 1.7 : 1.0; // a phone is narrow, the stream runs down
  int all = uSide * uSide;
  if (id % 14 == 0) {
    float gate = float((id / 14) % 10);
    float many = float(all) / 140.0;
    float a = (float(id / 140) + 0.5) / many * TAU;
    vec2 g = vec2((gate + 0.5) / STEPS - 0.5 + cos(a) * 0.0058, sin(a) * RING * tall);
    float thick = max(1.7 / uFrom.z, 3.6 * RING * tall / many);
    // The near half of a ring is brighter than the far one.
    return vec4(standing == 1 ? g.yx : g, 0.0, thick / 1.78 / uGain * (cos(a) > 0.0 ? 1.0 : 0.45));
  }
  int run = id - id / 14 - 1;
  float most = standing == 1 ? 8000.0 : 15000.0;
  int many = min(int(most), all - all / 14 - 1);
  if (run >= many) return vec4(0.0);
  // Loose, as a stream is, and the near ones pass a little faster.
  float near = dice(s, 61u);
  float walk = uTime * mix(0.021, 0.031, near) + dice(s, 62u);
  uint trip = s + uint(int(floor(walk))) * 40009u;
  float more = past(standing);
  float x = fract(walk) * (STEPS + 1.6 * more) - 0.8 * more;

  float end = 99.0;
  float again = -99.0;
  for (int i = 0; i < 10; i++) {
    float gate = float(i) + 0.5;
    if (gate > x) break;
    if (dice(trip, 70u + uint(i)) >= uAgents.x) continue;
    if (dice(trip, 90u + uint(i)) < uAgents.y * (1.0 - uAgents.x)) again = gate;
    else {
      end = gate;
      break;
    }
  }
  // The stream breathes out between two agents and is narrow inside each.
  float open = cos(3.14159 * clamp(x, 0.0, STEPS));
  float side = (dice(s, 63u) + dice(s, 64u)) - 1.0;
  float y = side * mix(0.033, 0.078, open * open) + 0.006 * open * open * sin(x * 2.1 + uTime * 0.7);
  float light = mix(0.55, 1.2, near);
  light *= smoothstep(-0.78 * more, -0.2 * more, x) * (1.0 - smoothstep(STEPS + 0.2 * more, STEPS + 0.78 * more, x));
  bool wrong = false;

  float after = x - end;
  float back = (x - again) / 0.46;
  if (after > 0.0) {
    // It drops out in a thin fall that ends above the number.
    wrong = true;
    y = side * 0.030 * mix(1.0, 0.42, smoothstep(0.0, 0.5, after)) + 0.016 * after + 0.098 * after * after;
    x = end + after * 0.46;
    light *= 1.25 * (1.0 - smoothstep(0.55, 1.08, after));
  } else if (back < 1.0) {
    // The check sends it over the ring and through the same agent once more.
    wrong = back < 0.78;
    x += 0.30 * sin(back * TAU);
    float up = 0.5 - 0.5 * cos(back * TAU);
    y = mix(side * 0.030, side * 0.012 - 0.088, up);
    light *= 1.1;
  }
  vec2 g = vec2(x / STEPS - 0.5, y * tall);
  light *= 0.00090 * (standing == 1 ? 1.5 : 1.0) * sqrt(most / float(many)) / uGain;
  // The sign of the light carries the colour.
  return vec4(standing == 1 ? vec2(-g.y, g.x) : g, 0.0, wrong ? -light : light);
}

vec4 shape(int kind, int id, float q, int layer) {
  if (kind == ${KIND.agents}) return agents(id, layer);
  if (kind == ${KIND.robot}) return robot(id);
  if (kind == ${KIND.letter}) return letter(id, layer);
  if (kind == ${KIND.memory}) return memory(id);
  if (kind == ${KIND.picture}) return picture(id, layer);
  if (kind == ${KIND.cloud}) return cloud(id);
  if (kind == ${KIND.body}) return body(id);
  if (kind == ${KIND.pairs}) return pairs(id, q);
  if (kind == ${KIND.bits}) return bits(id);
  return sky(id);
}

// to css px around the middle of the screen, with a little perspective
vec3 stand(vec4 p, vec4 at, float turn, float lens) {
  vec2 t = uTilt * turn;
  float x = p.x * cos(t.x) + p.z * sin(t.x);
  float z = p.z * cos(t.x) - p.x * sin(t.x);
  float y = p.y * cos(t.y) + z * sin(t.y);
  z = z * cos(t.y) - p.y * sin(t.y);
  float near = 1.0 / max(0.25, 1.0 - lens * z);
  return vec3(at.xy + vec2(x, y) * at.z * near, near);
}

float tone(int kind, vec4 at) {
  if (kind == ${KIND.cloud}) return at.z * 0.0032;
  if (kind == ${KIND.pairs}) return 0.83 + at.z * 0.0029;
  if (kind == ${KIND.bits}) return at.z / uCells.x;
  if (kind == ${KIND.memory}) return at.z / 22.0;
  if (kind == ${KIND.picture}) return at.z;
  if (kind == ${KIND.robot} || kind == ${KIND.letter}) return at.z * 0.0032;
  // On a phone the same dots share a smaller body, so each one gives less light.
  if (kind == ${KIND.body}) return 3.4 * min(1.3, pow(at.z / 245.0, 1.5));
  return kind == ${KIND.sky} ? 3.0 : at.z;
}
// How much a shape turns with the pointer.
float turns(int kind) {
  if (kind == ${KIND.cloud}) return 0.6;
  if (kind == ${KIND.agents} || kind == ${KIND.picture} || kind == ${KIND.robot} || kind == ${KIND.memory} || kind == ${KIND.letter}) return 0.0;
  return kind == ${KIND.body} ? 0.35  : kind == ${KIND.bits} ? 0.0 : kind == ${KIND.pairs} ? 0.7 : 1.0;
}

void main() {
  int id = gl_VertexID - ${EXTRA};
  uint s = uint(gl_VertexID);
  vec3 p;
  float e;
  float warm = 0.0;
  vec3 ink = vec3(1.0);

  if (gl_VertexID < ${STARS}) {
    // The same stars stand behind every scene, the near ones move more.
    float deep = 0.15 + 0.85 * pow(dice(s, 21u), 2.0);
    vec2 q = vec2(dice(s, 22u), dice(s, 23u)) - uScroll * vec2(0.0, 0.16 * deep);
    q = fract(q + uTilt * vec2(0.05, 0.05) * deep);
    p = vec3((q * 1.06 - 0.03) * uView, 1.0);
    float blink = 0.72 + 0.28 * sin(uTime * (0.5 + dice(s, 24u)) + 40.0 * dice(s, 25u));
    e = (0.10 + 0.95 * pow(dice(s, 26u), 5.0)) * (0.4 + 0.6 * deep) * blink;
  } else if (id < 0) {
    // Loose squares exist only while the portrait is there.
    float there = (uKind.x == ${KIND.cloud} ? 1.0 - uMix : 0.0) + (uKind.y == ${KIND.cloud} ? uMix : 0.0);
    vec4 at = uKind.x == ${KIND.cloud} ? uFrom : uTo;
    vec4 q = loose(s);
    p = stand(q, at, 1.0, 0.32);
    e = q.w * at.w * at.z * 0.0040 * p.z * there * there;
  } else {
    // Each dot leaves and lands at its own moment.
    s = uint(id);
    bool builds = uKind.y != ${KIND.sky} && uKind.y != ${KIND.cloud};
    float spread = builds ? 0.20 : 0.38;
    float k = clamp((uMix - dice(s, 9u) * spread) / (1.0 - spread), 0.0, 1.0);
    if (!builds) k = k * k * (3.0 - 2.0 * k);

    vec4 a = k < 1.0 ? shape(uKind.x, id, uStep.x, uLayer.x) : vec4(0.0);
    vec4 b = k > 0.0 ? shape(uKind.y, id, uStep.y, uLayer.y) : vec4(0.0);
    vec3 pa = stand(a, uFrom, turns(uKind.x), uKind.x == ${KIND.sky} ? 0.55 : 0.32);
    vec3 pb = stand(b, uTo, turns(uKind.y), uKind.y == ${KIND.sky} ? 0.55 : 0.32);
    float adrift = 0.0;
    if (builds) {
      // The dots let go and hang in space, each at a place of its own that does
      // not move with the page. Then the new shape pulls them in: slowly at
      // first, faster on the way, first loosely around it and then tight.
      float go = smoothstep(0.0, 0.45, k);
      float t = clamp((k - 0.26) / 0.74, 0.0, 1.0);
      float pull = pow(smoothstep(0.0, 0.80, t), 1.5);
      float hold = 1.0 - smoothstep(0.50, 1.0, t);
      vec2 space = (vec2(dice(s, 31u), dice(s, 32u)) * 1.16 - 0.08) * uView;
      float way = dice(s, 34u) * TAU + uTime * 0.25;
      space += vec2(cos(way), sin(way)) * 14.0;
      vec2 loose = vec2(cos(way * 1.7), sin(way * 1.3)) * (0.015 + 0.055 * dice(s, 35u)) * min(uView.x, uView.y);
      // A dot without a part in one of the two shapes comes or goes out here.
      if (a.w == 0.0) pa = vec3(space, 1.0);
      if (b.w == 0.0) pb = vec3(space, 1.0);
      p = mix(mix(pa, vec3(space, 1.0), go), pb + vec3(loose * hold, 0.0), pull);
      adrift = go * (1.0 - pull);
      k = pull;
    } else p = mix(pa, pb, k);

    // On the way the dots follow one current, so they move as streams.
    float swing = builds ? 0.0 : sin(k * 3.14159);
    vec2 c = p.xy * 0.0062;
    vec2 current = vec2(
      sin(c.y * 1.7 + uTime * 0.21) + 0.6 * sin(c.y * 3.1 - c.x * 1.3),
      cos(c.x * 1.5 - uTime * 0.17) + 0.6 * cos(c.x * 2.7 + c.y * 1.1)
    );
    p.xy += swing * current * (34.0 + 96.0 * dice(s, 19u));

    float spoiled = max(a.w < 0.0 ? 1.0 - k : 0.0, b.w < 0.0 ? k : 0.0);
    a.w = abs(a.w);
    b.w = abs(b.w);
    float ea = a.w * uFrom.w * tone(uKind.x, uFrom);
    float eb = b.w * uTo.w * tone(uKind.y, uTo);
    e = mix(ea, eb, k) * uGain * p.z;
    // Adrift they are as small as stars, so the words stay easy to read.
    e = mix(e, 0.12 + 0.75 * pow(dice(s, 33u), 4.0), adrift);
    // A dot is yellow only while it stands in its thread.
    float odd = uKind.x == ${KIND.pairs} ? smoothstep(0.75, 1.0, 1.0 - k) * oddPair(id, uStep.x) : uKind.y == ${KIND.pairs} ? smoothstep(0.75, 1.0, k) * oddPair(id, uStep.y) : 0.0;
    warm = max(odd, spoiled);
    ink = mix(inkOf(uKind.x, id, uLayer.x), inkOf(uKind.y, id, uLayer.y), k);
  }

  // The pointer pushes dots aside and lifts them towards the reader.
  vec2 away = p.xy - uPointer.xy;
  float reach = max(uPointer.z, 1.0);
  float near = exp(-dot(away, away) / (reach * reach)) * uPointer.w;
  p.xy += normalize(away + 0.001) * near * reach * 0.42;
  e *= 1.0 + near * 0.9;

  // Tone is the size of a square, as in print. Small ones fade instead.
  float radius = clamp(e, 0.56, 4.6);
  vLight = min(1.0, e / radius);
  vInk = mix(ink, vec3(1.0, 0.77, 0.26), warm);

  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
  // A square with the area of a round dot, plus a pixel for its soft edge.
  float wide = radius * 1.78 * uRatio;
  vSize = sqrt(wide * wide + 0.33);
  gl_PointSize = vSize + 1.0;
  if (vLight < 0.012) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const FRAGMENT = `#version 300 es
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
`;
