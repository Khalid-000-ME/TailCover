import { exampleLiquidity } from "./curve";

/**
 * Draws the curve as a body of light behind reeded glass. The bend is one
 * continuous wave, so the light ripples from reed to reed and never breaks.
 */
const SAMPLES = 96;

/** The curve with its corners eased out, so the light falls in one sweep. */
const soft = (t: number) => {
  let sum = 0, weight = 0;
  for (let d = -0.12; d <= 0.1201; d += 0.01) {
    const g = Math.exp(-((d / 0.05) ** 2));
    sum += g * exampleLiquidity(Math.min(1, Math.max(0, t + d)));
    weight += g;
  }
  return sum / weight;
};

const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform vec2 res; uniform float t, shown, fade, dpr; uniform float curve[${SAMPLES}];
uniform vec3 ink, brand, glow;

float level(float x){
  float f = clamp(x, 0., 1.) * ${SAMPLES - 1}.;
  int i = int(f);
  return mix(curve[i], curve[min(i + 1, ${SAMPLES - 1})], fract(f));
}
float noise(vec2 q){ return fract(52.9829189 * fract(dot(q, vec2(.06711056, .00583715)))); }

void main(){
  /* Reeds keep one width on every screen. */
  float w = 34. * dpr / res.x;
  float phase = uv.x / w * 6.2831853;
  float x = uv.x + sin(phase) * w * .02;
  float y = uv.y;

  /* Liquidity not reached yet lies low, and the front is soft. */
  float on = smoothstep(.12, -.06, x - shown);
  float h = level(x) * .86 * on + .006 * sin(t * .7 + x * 9.) * on;
  float d = h - y;

  float body = smoothstep(-.015, .05, d);
  float crest = exp(-pow((d - .03) / .07, 2.));
  float bloom = exp(-max(-d, 0.) * 9.) * .3 * on;
  float deep = clamp(d / max(h, .12), 0., 1.);

  /* Light moving slowly inside the water. */
  float drift = .5 + .5 * sin(x * 5.2 - t * .32 + sin(y * 4. + t * .21) * 1.3);
  vec3 low = mix(ink, brand, .16);
  vec3 c = mix(brand * 1.04, low, smoothstep(.05, .95, deep - .16 * drift));
  c = mix(c, glow, crest * (.5 + .4 * drift));
  vec3 col = mix(ink, c, body * on);
  col += brand * bloom * (1. - body);

  /* Rounded reeds: light on one shoulder, shade on the other, no edges. */
  float round = cos(phase + .9);
  col *= 1. + .13 * round;
  col += pow(max(round, 0.), 6.) * .035 * mix(brand, glow, .5) * (.25 + body);

  col = mix(ink, col, fade);
  col += (noise(gl_FragCoord.xy) - .5) / 70.;
  o = vec4(col, 1.);
}`;

export type Frame = { time: number; shown: number; fade: number };

/** Returns a draw function, or null where WebGL 2 isn't available. */
export function createGlass(canvas: HTMLCanvasElement, colors: Record<"ink" | "brand" | "glow", number[]>) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(gl.getAttribLocation(program, "p"));
  gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);

  const u = (n: string) => gl.getUniformLocation(program, n);
  gl.uniform1fv(u("curve"), Float32Array.from({ length: SAMPLES }, (_, i) => soft(i / (SAMPLES - 1))));
  for (const [n, c] of Object.entries(colors)) gl.uniform3fv(u(n), c.map((x) => x / 255));
  const at = { res: u("res"), t: u("t"), shown: u("shown"), fade: u("fade"), dpr: u("dpr") };

  return (f: Frame) => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) (canvas.width = w), (canvas.height = h);
    gl.viewport(0, 0, w, h);
    gl.uniform2f(at.res, w, h);
    gl.uniform1f(at.dpr, dpr);
    gl.uniform1f(at.t, f.time);
    gl.uniform1f(at.shown, f.shown);
    gl.uniform1f(at.fade, f.fade);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
