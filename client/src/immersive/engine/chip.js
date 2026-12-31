// What draws. Shared by the engine and the galaxy, which runs in a worker.

// The processor instead of a graphics chip. Every new scene would hold the
// whole browser up for a second.
const SOFTWARE = /SwiftShader|llvmpipe|softpipe|Basic Render|Software/i;
// Chips from before 2017 or so. They manage, but not with everything.
const WEAK =
  /Adreno \(TM\) ([34]\d\d|50\d|51\d)|Mali-(4|T)\d|PowerVR (SGX|Rogue G6|Rogue GE8)|HD Graphics( [2-5]\d{3})?(?! ?\d)|VideoCore|GMA /i;

const nameOf = (gl) => {
  const name = String(gl.getParameter(gl.RENDERER));
  const more = name === 'WebKit WebGL' && gl.getExtension('WEBGL_debug_renderer_info');
  return more ? String(gl.getParameter(more.UNMASKED_RENDERER_WEBGL)) : name;
};

export const isSoftware = (name) => SOFTWARE.test(name);
export const isWeak = (name) => WEAK.test(name);

/** A WebGL 2 context and the name of its chip. Null where the page is better off without one. */
export const contextOf = (canvas, options) => {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    failIfMajorPerformanceCaveat: true,
    ...options,
  });
  if (!gl) return null;
  const chip = nameOf(gl);
  return isSoftware(chip) ? null : { gl, chip };
};
