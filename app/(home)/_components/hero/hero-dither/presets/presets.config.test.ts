import assert from "node:assert/strict";
import test from "node:test";
import { composeDitherShader } from "../hero-dither.shader";
import { heroDitherPresets } from "./presets.config";

test("presets have unique identifiers and labels", () => {
  assert.ok(heroDitherPresets.length > 0);
  for (const key of ["id", "label"] as const) assert.equal(new Set(heroDitherPresets.map((preset) => preset[key])).size, heroDitherPresets.length);
});

test("every preset defines the mark function the base shader calls exactly once", () => {
  for (const preset of heroDitherPresets) {
    const shader = composeDitherShader(preset.shader);
    assert.equal(shader.match(/void mark\(vec2 pixel, out float on, out vec3 low, out vec3 high\)/g)?.length, 1);
    assert.ok(shader.indexOf("void mark(") < shader.indexOf("void main()"));
  }
});

test("every preset resolves a complete, bounded tone", () => {
  for (const { tone } of heroDitherPresets) {
    assert.ok(tone.cell >= 1);
    for (const value of [tone.depth, tone.strength, tone.tide.amount]) assert.ok(value >= 0 && value <= 1);
    assert.ok(tone.contrast > 0 && tone.tide.speed > 0);
  }
});

test("preset uniforms are finite numbers whether or not motion runs", () => {
  for (const preset of heroDitherPresets) for (const moving of [true, false]) for (const value of Object.values(preset.uniforms(moving))) assert.ok(Number.isFinite(value));
});
