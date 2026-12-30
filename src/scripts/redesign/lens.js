import { GAP } from "./pictures.js";

// The in-between pictures of the films (pictures.js), drawn by the graphics
// chip. Both pictures slide along the map of their motion to the same moment,
// and are mixed there. One small canvas off the page serves every film. This is
// a script of its own because it comes after the first pictures.
const VERTEX = `
attribute vec2 q;
varying vec2 p;
void main() {
  p = vec2(q.x, 1.0 - q.y);
  gl_Position = vec4(q * 2.0 - 1.0, 0.0, 1.0);
}`;
// `row`: where this pair's map starts and how tall it is in the stack, half
// a cell of it, and whether there's a map yet. See motion.py for the colours.
// `steps`: how many pictures lie from one to the other. Each step has its map:
// the way is first added up on the spot, then once more along itself.
const FRAGMENT = `
precision highp float;
varying vec2 p;
uniform sampler2D a, b, map;
uniform vec4 row;
uniform float part, steps;
vec2 along(vec2 q, float k) {
  float y = clamp(q.y, row.z, 1.0 - row.z);
  vec3 m = texture2D(map, vec2(q.x, row.x + (k + y) * row.y)).rgb * 255.0;
  return (m.rg - 127.0) / 127.0 * m.b / 1000.0 * row.w;
}
void main() {
  vec2 way = along(p, 0.0);
  if (steps > 1.5) {
    vec2 rough = way;
    for (int k = 1; k < ${GAP}; k++)
      if (float(k) < steps) rough += along(p, float(k));
    way = vec2(0.0);
    for (int k = 0; k < ${GAP}; k++)
      if (float(k) < steps)
        way += along(p + rough * ((float(k) + 0.5) / steps - part), float(k));
  }
  gl_FragColor = mix(
    texture2D(a, p - way * part),
    texture2D(b, p + way * (1.0 - part)),
    part
  );
}`;

/**
 * Start the chip. Returns what finishes it a little later, or null when there's
 * no chip to use. `lost()` is called if the browser takes it away.
 */
export function makeLens(lost) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    depth: false,
    antialias: false,
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  // Some browsers stand in for a missing chip with a program, and don't say
  // so: that's slower than drawing no in-between pictures at all.
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const chip = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(chip))
    return null;
  canvas.addEventListener("webglcontextlost", lost);
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return () => finishLens(gl, canvas, program);
}

function finishLens(gl, canvas, program) {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const corners = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
  gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(
    gl.getAttribLocation(program, "q"),
    2,
    gl.FLOAT,
    false,
    0,
    0,
  );
  const at = (name) => gl.getUniformLocation(program, name);
  ["a", "b", "map"].forEach((name, unit) => gl.uniform1i(at(name), unit));
  const row = at("row");
  const part = at("part");
  const steps = at("steps");

  const fill = (texture, image) => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  };
  const texture = (image) => {
    const made = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3);
    fill(made, image);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return made;
  };
  // The last few pictures stay on the chip: each is sent there once.
  const sent = new Map();
  const use = (unit, image) => {
    let made = sent.get(image);
    if (made) sent.delete(image);
    else if (sent.size > 4) {
      const [oldest] = sent.keys();
      made = sent.get(oldest);
      sent.delete(oldest);
      gl.activeTexture(gl.TEXTURE3);
      fill(made, image);
    } else made = texture(image);
    sent.set(image, made);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, made);
  };

  return {
    texture,
    between(pick, width) {
      const { set, a, b, i } = pick;
      const w = Math.round(width);
      const h = Math.round((width * a.height) / a.width);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      use(0, a);
      use(1, b);
      const map = set.motionMap();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, map);
      const tall = 1 / set.last;
      gl.uniform4f(row, i * tall, tall, 0.5 / (set.mapRows ?? 1), map ? 1 : 0);
      gl.uniform1f(part, pick.part);
      gl.uniform1f(steps, pick.n);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return canvas;
    },
  };
}
