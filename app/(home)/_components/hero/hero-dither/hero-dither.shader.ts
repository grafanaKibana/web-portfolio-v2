import { fadeBranches } from "../hero-background.shader";

/** Vertex shader for the full-frame dither triangle. */
export const heroDitherVertexShader = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * Builds the fragment shader that redraws the hero field through one preset's marks.
 * @param mark - Preset GLSL defining `mark(pixel, on, low, high)`.
 * @returns A complete GLSL ES 3.00 fragment shader.
 */
export function composeDitherShader(mark: string) {
  return `#version 300 es
precision highp float;
precision highp int;

uniform vec2 u_resolution;
uniform vec2 u_crop;
uniform sampler2D u_field;
uniform vec3 u_ramp[6];
uniform vec3 u_pageColor;
uniform vec3 u_veilColor;
uniform float u_veil;
uniform float u_lumaNear;
uniform float u_lumaFar;
uniform float u_fieldBias;
uniform int u_thin;
uniform float u_cell;
uniform float u_depth;
uniform float u_contrast;
uniform float u_bias;
uniform float u_strength;
uniform float u_time;
uniform float u_tide;
uniform float u_patternEnd;
uniform float u_arrival;
out vec4 color;

float fadeOpacity(float position) {
  ${fadeBranches}
  return 1.0;
}

// The pattern finishes dissolving into the smooth field at the hero's end, where the next section begins.
float patternFade(float y) { return fadeOpacity(clamp(y / u_patternEnd, 0.0, 1.0)); }

// A coarser mip level smooths the field's baked grain, which would otherwise read as noise between marks; the bias follows the decoded width.
vec3 fieldAt(vec2 uv) {
  vec2 sampleUv = clamp((uv - 0.5) * u_crop + 0.5, 0.0, 1.0);
  return mix(texture(u_field, sampleUv, u_fieldBias).rgb, u_veilColor, u_veil);
}

vec3 rampAt(float tone) {
  float x = clamp(tone, 0.0, 1.0) * 5.0;
  int index = int(min(floor(x), 4.0));
  return mix(u_ramp[index], u_ramp[index + 1], x - float(index));
}

float bayer(ivec2 cell) {
  int value = 0;
  int x = cell.x ^ cell.y;
  for (int bit = 0; bit < 3; bit++) value = (value << 2) | (((x >> bit) & 1) << 1) | ((cell.y >> bit) & 1);
  return (float(value) + 0.5) / 64.0;
}

float hash(vec2 point) { return fract(sin(dot(point, vec2(12.9898, 78.233))) * 43758.5453); }
float gradientNoise(vec2 point) { return fract(52.9829189 * fract(dot(point, vec2(0.06711056, 0.00583715)))); }

float inkAt(vec2 pixel) {
  vec2 uv = pixel / u_resolution;
  float luma = dot(fieldAt(uv), vec3(0.2126, 0.7152, 0.0722));
  float ink = clamp((luma - u_lumaNear) / (u_lumaFar - u_lumaNear), 0.0, 1.0);
  float swell = 0.5 * sin(u_time * 0.5 + uv.x * 3.1 + uv.y * 1.7)
    + 0.3 * sin(u_time * 0.31 - uv.x * 1.9 + uv.y * 4.3 + 1.7)
    + 0.2 * sin(u_time * 0.73 + uv.x * 5.3 - uv.y * 2.9 + 4.1);
  ink += u_tide * 0.1 * swell * (0.35 + 2.6 * ink * (1.0 - ink));
  ink = clamp((ink - 0.5) * u_contrast + 0.5 + u_bias, 0.0, 1.0);
  if (u_thin == 1) ink *= 1.0 - patternFade(uv.y);
  return ink;
}

// Share of a cell to mark, compressed away from the extremes and fading out entirely in the palest field.
float coverageOf(float ink) { return (0.5 + (ink - 0.5) * 0.7) * smoothstep(0.0, 0.1, ink); }

${mark}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y);
  vec2 uv = pixel / u_resolution;
  vec3 settled = mix(fieldAt(uv), u_pageColor, fadeOpacity(uv.y));
  float fade = patternFade(uv.y);
  float on;
  vec3 low;
  vec3 high;
  mark(pixel, on, low, high);
  if (u_thin == 1) low = mix(low, settled, fade);
  vec3 dithered = mix(low, high, on);
  if (u_thin == 0) dithered = mix(dithered, settled, fade);
  vec3 result = mix(settled, dithered, u_strength);
  // While arriving, the marks develop cell by cell, starting where the ink is densest; the still field beneath shows through the cells yet to come. The order is independent of the marks' own thresholds: following them would draw every inked cell before any gap and swing the field's brightness.
  float shown = 1.0;
  if (u_arrival < 1.0) {
    ivec2 cell = ivec2(floor(pixel / u_cell));
    float lead = inkAt((vec2(cell) + 0.5) * u_cell);
    shown = step(hash(vec2(cell)), u_arrival * 2.0 - 1.0 + sqrt(lead));
  }
  color = vec4(result * shown, shown);
}`;
}
