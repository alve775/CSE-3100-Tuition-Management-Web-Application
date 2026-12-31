// Draws the curtains while they open. There are two pictures, one with the curtains closed and
// one with them open. Each is laid on a net that is fixed to the rings. The rings slide along the
// rod, and every fold changes from the closed picture to the open one while it is pushed together.

// Where the seven rings of a curtain are, counted from the wall end of the curtain. A picture is
// 960 of these units wide, and the wall end is 54 from its side. Below the rings, the open
// curtains get wider. These numbers belong to the pictures, so new pictures need new numbers.
const PICTURE = 960;
const WALL_END = 54;
const CLOSED = [11.5, 76.5, 141.5, 206.5, 271.5, 336.5, 401.5];
const OPEN = [8.5, 19.2, 28, 38.3, 47, 56.8, 65.9];
const OPEN_BELOW = [11.6, 25.2, 36.4, 49.5, 60.5, 73, 84.5];
const LAST = CLOSED.length - 1;

// These parts are never stretched: the rings, and the hems beside the first and the last one.
const HALF_RING = 4;
const WALL_HEM = 10;
const LEADING_HEM = 24.5;

const HEM = 0.947; // the lowest point of the cloth, from 0 (the top of the picture) to 1
const ROWS = 16;

// In milliseconds: the curtains hang still, are pulled open, and swing to rest.
const WAIT = 250;
const PULL = 1450;
const REST = 600;
export const OPENING_TIME = WAIT + PULL + REST;

const clamp = (x) => Math.min(1, Math.max(0, x));

// The hand that pulls: a slow start, and a slower stop.
function pulled(time) {
  const x = clamp((time - WAIT) / PULL) ** 0.85;
  return x * x * x * (x * (6 * x - 15) + 10);
}

// Says how far the top and the hem of the cloth are, from 0 (closed) to 1 (open). The hem hangs
// from the top as if on a spring: it comes a little later, and swings a little at the end.
export function movement() {
  let hem = 0;
  let speed = 0;
  let simulated = 0;

  // The times have to come in order.
  return (time) => {
    for (; simulated < time; simulated += 4) {
      speed += ((pulled(simulated) - hem) * 90 - speed * 9) * 0.004;
      hem += speed * 0.004;
    }
    return [pulled(time), hem];
  };
}

// A ring hangs still until the folds in front of it are pushed against it. Then it joins in.
const joinsAt = CLOSED.map((x, i) => {
  const free = CLOSED[LAST] - x - (OPEN[LAST] - OPEN[i]);
  return Math.max(0, (0.75 * free) / (CLOSED[LAST] - OPEN[LAST]));
});

// How far a ring is on its way, from 0 (closed) to 1 (open), when the edge is at "progress".
const ringProgress = (progress, i) =>
  Math.max(0, (progress - joinsAt[i]) / (1 - joinsAt[i])) ** 1.3;

// One row of the net, at height y. Each point has its place now, its place in the closed and in
// the open picture, how much to show of the open picture, and if the closed one is there at all.
function netRow(y, progress, belowHem) {
  const fall = clamp((y - 0.05) * 2.4);
  const below = fall * fall * (3 - 2 * fall);
  const open = OPEN.map((x, i) => x + (OPEN_BELOW[i] - x) * below);
  const now = CLOSED.map((x, i) => x + (open[i] - x) * ringProgress(progress, i));

  // How far the cloth before each ring is pushed together, and last the cloth after them.
  const gathered = now.map((x, i) => {
    if (i === 0) return clamp(ringProgress(progress, 0));
    const wide = CLOSED[i] - CLOSED[i - 1];
    return clamp((wide - (x - now[i - 1])) / (wide - (open[i] - open[i - 1])));
  });
  gathered.push(gathered[LAST]);

  const point = (i, beside, mix, closed = 1) => [now[i] + beside, CLOSED[i] + beside, open[i] + beside, mix, closed];
  const cloth = CLOSED.flatMap((_, i) => [
    point(i, i === 0 ? -WALL_HEM : -HALF_RING, gathered[i]),
    point(i, i === LAST ? LEADING_HEM : HALF_RING, gathered[i + 1]),
  ]);

  // Beside the open curtain is the shadow it throws on the wall. The shadow of the closed one is
  // only on the shelf, below the hem, and it gets lighter towards the middle.
  const lighter = Math.min(24, CLOSED[LAST] - now[LAST]);
  const shadow = [
    point(LAST, LEADING_HEM, gathered[LAST], belowHem ? 1 : 0),
    point(LAST, LEADING_HEM + lighter, gathered[LAST], 0),
    point(LAST, PICTURE / 2 - WALL_END - open[LAST], gathered[LAST], 0),
  ];

  return { y, shadow, cloth: [[-WALL_END, -WALL_END, -WALL_END, gathered[0], 1], ...cloth] };
}

// The triangles for one moment, when the two ends of the cloth are this far.
// Each corner has six numbers: its place, its place in the closed and in the open picture, and
// how much to show of the open picture and of the closed one.
export function net(top, hem) {
  // The cloth bends most near the hem, so the edges are curves and not straight lines.
  const row = (y, belowHem = false) => netRow(y, top + (hem - top) * y ** 2.4, belowHem);
  const rows = Array.from({ length: ROWS + 1 }, (_, i) => row((HEM * i) / ROWS));
  rows.push(row(HEM, true), row(1, true));

  const numbers = [];
  for (const part of ["shadow", "cloth"]) {
    for (const side of [1, -1]) {
      const add = (r, i) => {
        const [now, closed, open, ...look] = rows[r][part][i];
        const across = (x) => 0.5 + side * ((x + WALL_END) / PICTURE - 0.5);
        numbers.push(across(now), rows[r].y, across(closed), across(open), ...look);
      };
      for (let r = 1; r < rows.length; r++) {
        for (let i = 1; i < rows[r][part].length; i++) {
          add(r - 1, i - 1); add(r - 1, i); add(r, i - 1);
          add(r, i - 1); add(r - 1, i); add(r, i);
        }
      }
    }
  }
  return new Float32Array(numbers);
}

const vertexCode = `#version 300 es
  in vec2 place; in vec2 pictures; in vec2 look;
  out vec3 at; out vec2 how;
  void main() {
    at = vec3(pictures, place.y);
    how = look;
    gl_Position = vec4(place.x * 2.0 - 1.0, 1.0 - place.y * 2.0, 0.0, 1.0);
  }`;

const fragmentCode = `#version 300 es
  precision highp float;
  uniform sampler2D closedPicture, openPicture;
  in vec3 at; in vec2 how;
  out vec4 color;
  // Shadows cover less than half of what is behind them, and cloth covers more.
  bool isCloth(sampler2D picture, float x, float y) {
    return textureLod(picture, vec2(x, y), 0.0).a > 0.5;
  }

  // How low the cloth hangs in one column of a picture. Only the lowest part needs to know.
  float hemOf(sampler2D picture, float x) {
    float cloth = ${HEM - 0.05}, air = ${HEM + 0.01};
    if (at.z < 0.75 || !isCloth(picture, x, cloth)) return ${HEM};
    for (int i = 0; i < 8; i++) {
      float y = (cloth + air) / 2.0;
      if (isCloth(picture, x, y)) cloth = y; else air = y;
    }
    return cloth;
  }

  // A picture with its hem moved to another height. The shadow below the hem stays in its place.
  vec4 look(sampler2D picture, float x, float own, float hem) {
    float y = at.z + (own - hem) * smoothstep(0.75, 0.93, at.z);
    vec4 cloth = texture(picture, vec2(x, y), -0.5);
    vec4 shadow = texture(picture, vec2(x, max(at.z, own + 0.004)), -0.5);
    return mix(cloth, shadow, smoothstep(hem, hem + 0.004, at.z));
  }

  void main() {
    // The same place of the hem hangs lower in one picture than in the other. They meet on the way.
    float closedHem = hemOf(closedPicture, at.x), openHem = hemOf(openPicture, at.y);
    float hem = mix(closedHem, openHem, how.x);
    vec4 closed = look(closedPicture, at.x, closedHem, hem) * how.y;
    vec4 open = look(openPicture, at.y, openHem, hem);
    color = mix(closed, open, how.x);

    // The top edge between two rings changes as well, but only a little. It does that quickly,
    // because a slow change would look like glass.
    if (at.z < 0.08 && how.y > 0.5) {
      color *= mix(closed.a, open.a, smoothstep(0.28, 0.33, how.x)) / max(color.a, 0.001);
    }
  }`;

function setUp(gl, pictures) {
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertexCode], [gl.FRAGMENT_SHADER, fragmentCode]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  ["place", "pictures", "look"].forEach((name, i) => {
    const attribute = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 24, i * 8);
  });

  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  ["closedPicture", "openPicture"].forEach((name, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pictures[i]);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, name), i);
  });

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return true;
}

// Starts the drawing and returns a function that stops it. Without WebGL it does nothing, and
// curtains.css fades from one picture to the other instead.
export function drawOpening(canvas, closedPicture, openPicture) {
  const gl = window.WebGL2RenderingContext && canvas.getContext("webgl2");
  if (!gl || !closedPicture.naturalWidth || !openPicture.naturalWidth) return undefined;

  const sharpness = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * sharpness);
  canvas.height = Math.round(canvas.clientHeight * sharpness);
  gl.viewport(0, 0, canvas.width, canvas.height);
  if (!setUp(gl, [closedPicture, openPicture])) return undefined;

  const at = movement();
  const start = performance.now();
  let frame = 0;

  function draw() {
    const time = Math.min(performance.now() - start, OPENING_TIME);
    const triangles = net(...at(time));
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER, triangles, gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, triangles.length / 6);
    if (time < OPENING_TIME) frame = requestAnimationFrame(draw);
  }

  draw();
  canvas.dataset.drawing = "";
  return () => {
    cancelAnimationFrame(frame);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
