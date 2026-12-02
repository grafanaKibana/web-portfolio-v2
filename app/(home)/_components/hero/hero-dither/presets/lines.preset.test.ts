import assert from "node:assert/strict";
import test from "node:test";
import { LinesPreset } from "./lines.preset";

test("line angles map degrees to radians and name the preset by angle", () => {
  for (const angle of [0, 45, 90, 135]) {
    const preset = new LinesPreset(angle);
    assert.ok(Math.abs(preset.uniforms().u_lineAngle - angle * Math.PI / 180) < 1e-12);
    assert.equal(preset.id === "lines", angle === 90);
  }
});
