import { EXTRA, FRAGMENT, LAYERS, VERTEX } from './shaders';

// The texture is 200 dots wide, so the coarse file is its first 50 rows.
export const SIDE = 200;
export const COARSE = 10000;
export const ALL = SIDE * SIDE;

const UNIFORMS = [
  'uCloud', 'uKind', 'uMix', 'uFrom', 'uTo', 'uView', 'uRatio', 'uTime',
  'uGain', 'uTilt', 'uPointer', 'uJoint', 'uScroll', 'uStep', 'uSide', 'uCells', 'uBit', 'uPictures',
  'uLayer', 'uPairs', 'uOdd', 'uMemory', 'uPoke', 'uAgents', 'uEdit', 'uNod',
];

// Chips from before 2017 or so. They manage, but not with everything.
const WEAK = /Adreno \(TM\) ([34]\d\d|50\d|51\d)|Mali-(4|T)\d|PowerVR (SGX|Rogue G6|Rogue GE8)|HD Graphics( [2-5]\d{3})?(?! ?\d)|VideoCore|GMA /i;
const chipOf = (gl) => {
  const name = String(gl.getParameter(gl.RENDERER));
  const more = name === 'WebKit WebGL' && gl.getExtension('WEBGL_debug_renderer_info');
  return more ? String(gl.getParameter(more.UNMASKED_RENDERER_WEBGL)) : name;
};

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
};

/**
 * The renderer: one program, one texture, one draw call. Null without WebGL 2,
 * and where the processor would have to draw: every new scene would hold the
 * whole browser up for a second.
 */
export const createDots = (canvas, onReady) => {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;

  // Each is { made, at }. `own` draws one scene from the numbers of the code view.
  let main = null;
  let own = null;
  let used = null;
  let coming = null;
  let texture = null;
  let album = null;
  let memory = null;
  let live = false;
  let parallel = null;
  const parts = [];
  const pictures = [];

  const upload = (bytes, first) => {
    gl.texSubImage2D(
      gl.TEXTURE_2D, 0, 0, first / SIDE, SIDE, bytes.length / 4 / SIDE,
      gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, bytes
    );
  };

  const uploadPicture = (data, layer) => {
    gl.activeTexture(gl.TEXTURE1);
    gl.texSubImage3D(
      gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, SIDE, SIDE, 1,
      gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, data
    );
    gl.activeTexture(gl.TEXTURE0);
  };

  const newTexture = (target) => {
    const made = gl.createTexture();
    gl.bindTexture(target, made);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return made;
  };

  const start = (vertex) => {
    const made = gl.createProgram();
    const shaders = [compile(gl, gl.VERTEX_SHADER, vertex), compile(gl, gl.FRAGMENT_SHADER, FRAGMENT)];
    shaders.forEach((shader) => gl.attachShader(made, shader));
    gl.linkProgram(made);
    return { made, shaders };
  };
  const finish = ({ made, shaders }) => {
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
      const reason = [gl.getProgramInfoLog(made), ...shaders.map((s) => gl.getShaderInfoLog(s))];
      if (gl.isContextLost()) return null;
      throw new Error(`dots: ${reason.filter(Boolean).join(' ')}`);
    }
    shaders.forEach((shader) => gl.deleteShader(shader));
    const at = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(made, n)]));
    choose({ made, at });
    gl.uniform1i(at.uCloud, 0);
    gl.uniform1i(at.uPictures, 1);
    gl.uniform1i(at.uMemory, 2);
    return used;
  };
  const choose = (next) => {
    if (used === next) return;
    used = next;
    gl.useProgram(next.made);
  };
  const compiled = ({ made }) =>
    !parallel || gl.isContextLost() || gl.getProgramParameter(made, parallel.COMPLETION_STATUS_KHR);

  const build = () => {
    main = null;
    used = null;
    // Lost with the context, so it is asked for again.
    parallel = gl.getExtension('KHR_parallel_shader_compile');
    coming = start(VERTEX);
    if (own) own = { ...own, ready: null, coming: start(own.vertex) };

    gl.activeTexture(gl.TEXTURE1);
    album = newTexture(gl.TEXTURE_2D_ARRAY);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8UI, SIDE, SIDE, LAYERS);
    gl.activeTexture(gl.TEXTURE2);
    memory = newTexture(gl.TEXTURE_2D);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, 22, 32);
    gl.activeTexture(gl.TEXTURE0);
    texture = newTexture(gl.TEXTURE_2D);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8UI, SIDE, SIDE);
    pictures.forEach(uploadPicture);
    onReady?.();
    parts.forEach(([bytes, first]) => upload(bytes, first));

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    live = true;
  };

  build();

  const onLost = (event) => {
    event.preventDefault();
    live = false;
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', build);

  return {
    weak: WEAK.test(chipOf(gl)),

    add(bytes, first) {
      parts.push([bytes, first]);
      if (live) upload(bytes, first);
    },

    picture(data, layer) {
      pictures[layer] = data;
      if (live) uploadPicture(data, layer);
    },

    /** A shader for one scene alone, with numbers that change. Without one there is none. */
    own(kind, vertex, numbers) {
      if (own && live) gl.deleteProgram((own.coming ?? own.ready).made);
      own = vertex ? { kind, vertex, numbers, ready: null, coming: live ? start(vertex) : null } : null;
    },

    resize(width, height, ratio) {
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    },

    /** False until the program is compiled, which the page doesn't wait for. */
    ready() {
      if (!live) return false;
      if (coming && compiled(coming)) {
        main = finish(coming);
        coming = null;
      }
      if (own?.coming && compiled(own.coming)) {
        own.ready = finish(own.coming);
        own.coming = null;
      }
      return Boolean(main);
    },

    draw(f) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      const alone = own?.ready && f.from.kind === own.kind && f.to.kind === own.kind;
      choose(alone ? own.ready : main);
      const { at } = used;
      if (alone) gl.uniform4fv(at.uEdit, own.numbers);
      gl.uniform2i(at.uKind, f.from.kind, f.to.kind);
      gl.uniform1f(at.uMix, f.mix);
      gl.uniform4f(at.uFrom, ...f.from.at);
      gl.uniform4f(at.uTo, ...f.to.at);
      gl.uniform2f(at.uView, f.width, f.height);
      gl.uniform1f(at.uRatio, f.ratio);
      gl.uniform1f(at.uTime, f.time);
      gl.uniform1f(at.uGain, Math.sqrt(ALL / Math.max(1, f.count)));
      gl.uniform2f(at.uTilt, f.tilt[0], f.tilt[1]);
      gl.uniform4f(at.uPointer, ...f.pointer);
      gl.uniform1f(at.uScroll, f.scroll);
      gl.uniform2f(at.uStep, f.from.step, f.to.step);
      gl.uniform2i(at.uLayer, f.from.layer, f.to.layer);
      gl.uniform1i(at.uSide, f.side);
      gl.uniform1i(at.uPairs, f.pairs);
      gl.uniform1f(at.uOdd, f.odd);
      gl.uniform1f(at.uPoke, f.poke);
      gl.uniform2f(at.uNod, ...f.nod);
      gl.uniform2f(at.uAgents, ...f.agents);
      if (f.memory.changed) {
        f.memory.changed = false;
        gl.activeTexture(gl.TEXTURE2);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 22, 32, gl.RED, gl.UNSIGNED_BYTE, f.memory.cells);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.uniform4f(at.uCells, ...f.cells);
      gl.uniform1fv(at.uBit, f.bits);
      gl.uniform2fv(at.uJoint, f.joints);
      gl.drawArrays(gl.POINTS, 0, EXTRA + f.count);
    },

    destroy() {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', build);
      // The context stays alive: the same canvas may be started again.
      live = false;
      gl.deleteTexture(texture);
      gl.deleteTexture(album);
      gl.deleteTexture(memory);
      [main?.made, coming?.made, own?.ready?.made, own?.coming?.made].forEach((made) => made && gl.deleteProgram(made));
    },
  };
};
